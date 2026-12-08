<?php

namespace Tests\Feature;

use App\Domain\VehicleAvailability;
use App\Enums\Role;
use App\Models\Inspection;
use App\Models\InspectionTemplate;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class DamageAndCostsTest extends TestCase
{
    use RefreshDatabase;

    public function test_damage_flow_from_report_to_vehicle_costs(): void
    {
        Storage::fake('local');
        $t = $this->tenant();
        $u = $this->user($t, Role::Fahrer);
        $this->driver($t, $u);
        $v = $this->vehicle($t);
        $this->actingAs($u);
        $damage = $this->post('/api/v1/damages', [
            'vehicle_id' => $v->id, 'occurred_at' => now()->subHour()->format('Y-m-d H:i'), 'severity' => 'medium',
            'description' => 'Spiegel rechts abgefahren', 'photos' => [UploadedFile::fake()->image('spiegel.jpg', 800, 600)],
        ], ['Accept' => 'application/json'])->assertCreated()->json('data');
        $this->assertCount(1, $damage['photos']);
        $this->get($damage['photos'][0]['url'])->assertOk();
        $this->get('/api/v1/files/damage-photos/1')->assertForbidden(); // unsigned

        $this->postJson("/api/v1/damages/{$damage['id']}/transition", ['status' => 'closed'])->assertForbidden();
        $disponent = $this->user($t, Role::Disponent);
        $this->actingAs($disponent);
        $this->postJson("/api/v1/damages/{$damage['id']}/transition", ['status' => 'repaired'])->assertStatus(409)->assertJsonPath('code', 'invalid_transition');
        $order = $this->postJson("/api/v1/damages/{$damage['id']}/repair-orders", ['workshop_name' => 'Autohaus Nord', 'description' => 'Spiegel ersetzen'])->assertCreated()->json('data.id');
        $this->postJson("/api/v1/repair-orders/{$order}/complete", ['final_cost_cents' => 34950])->assertOk();
        $this->getJson("/api/v1/damages/{$damage['id']}")->assertJsonPath('data.status', 'repaired')->assertJsonPath('data.cost_cents', 34950);
        $this->getJson("/api/v1/vehicles/{$v->id}/costs")->assertJsonPath('data.by_category.repair', 34950);
    }

    public function test_odometer_never_goes_backwards_without_documented_correction(): void
    {
        $t = $this->tenant();
        $v = $this->vehicle($t);
        $this->actingAs($this->user($t, Role::Disponent))->postJson("/api/v1/vehicles/{$v->id}/odometer", ['km' => 9000])->assertStatus(422);
        $this->postJson("/api/v1/vehicles/{$v->id}/odometer", ['km' => 9000, 'correction' => true, 'note' => 'Tippfehler'])->assertForbidden();
        $this->actingAs($this->user($t, Role::Admin))->postJson("/api/v1/vehicles/{$v->id}/odometer", ['km' => 9000, 'correction' => true, 'note' => 'Tippfehler'])->assertCreated();
        $this->assertSame(9000, $v->fresh()->odometer_km);
        $this->assertDatabaseHas('audit_logs', ['action' => 'odometer.corrected']);
    }

    public function test_severe_uvv_defect_blocks_the_vehicle(): void
    {
        $t = $this->tenant();
        $p = $this->user($t, Role::Pruefer);
        $v = $this->vehicle($t);
        $tpl = InspectionTemplate::create(['tenant_id' => $t->id, 'name' => 'UVV Pkw']);
        $i = Inspection::create(['tenant_id' => $t->id, 'vehicle_id' => $v->id, 'inspection_template_id' => $tpl->id, 'inspector_id' => $p->id, 'scheduled_on' => today()]);
        $this->actingAs($p)->postJson("/api/v1/inspections/{$i->id}/complete", ['findings' => [['label' => 'Bremsen', 'result' => 'severe']]])->assertStatus(422);
        $this->postJson("/api/v1/inspections/{$i->id}/complete", ['findings' => [['label' => 'Bremsen', 'result' => 'severe', 'note' => 'Bremsscheibe gerissen']]])
            ->assertOk()->assertJsonPath('data.status', 'failed');
        $this->assertContains('uvv_failed', VehicleAvailability::blockers($v));
        $this->get("/api/v1/inspections/{$i->id}/report.pdf")->assertOk()->assertHeader('Content-Type', 'application/pdf');
    }

    public function test_fuel_csv_import_reports_bad_rows(): void
    {
        $t = $this->tenant();
        $v = $this->vehicle($t, ['plate' => 'HH-FP 100']);
        $csv = "Datum;Kennzeichen;Personalnummer;Liter;Betrag;Kilometer;Tankstelle\n"
            ."01.12.2026 08:15;HH-FP 100;;45,20;79,10;12000;Aral Hamburg\n"
            ."02.12.2026;XX-YY 1;;40,00;70,00;;Shell\n"
            ."=cmd;HH-FP 100;;1;1;;x\n";
        $file = UploadedFile::fake()->createWithContent('tank.csv', $csv);
        $this->actingAs($this->user($t, Role::Disponent))->post('/api/v1/fuel-imports', ['file' => $file], ['Accept' => 'application/json'])
            ->assertCreated()->assertJsonPath('data.rows_imported', 1)->assertJsonPath('data.rows_failed', 2);
        $this->assertDatabaseHas('cost_entries', ['vehicle_id' => $v->id, 'category' => 'fuel', 'amount_cents' => 7910]);
    }

    public function test_dsgvo_export_and_offboarding(): void
    {
        $t = $this->tenant();
        $d = $this->driver($t);
        $this->actingAs($this->user($t, Role::Disponent))->getJson("/api/v1/drivers/{$d->id}/data-export")->assertForbidden();
        $this->actingAs($this->user($t, Role::Admin));
        $this->getJson("/api/v1/drivers/{$d->id}/data-export")->assertOk()->assertJsonPath('driver.last_name', 'Muster');
        $this->postJson("/api/v1/drivers/{$d->id}/anonymize")->assertStatus(409);
        $this->postJson("/api/v1/drivers/{$d->id}/offboard", ['left_on' => today()->toDateString()])->assertOk();
        $this->postJson("/api/v1/drivers/{$d->id}/anonymize")->assertOk();
        $this->assertSame('Anonymisiert', $d->fresh()->first_name);
        $this->assertNull($d->fresh()->licence);
    }
}
