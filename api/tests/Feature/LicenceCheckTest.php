<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\LicenceCheck;
use App\Models\VehicleAssignment;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LicenceCheckTest extends TestCase
{
    use RefreshDatabase;

    public function test_assignment_waits_for_a_licence_check_and_is_released_by_it(): void
    {
        $t = $this->tenant();
        $admin = $this->user($t, Role::Admin);
        $disponent = $this->user($t, Role::Disponent);
        $vehicle = $this->vehicle($t, ['usage_type' => 'assigned']);
        $this->actingAs($admin);

        $driverId = $this->postJson('/api/v1/drivers', [
            'personnel_no' => 'N-1', 'first_name' => 'Nina', 'last_name' => 'Neu',
            'licence' => ['document_type' => 'card', 'issued_on' => '2016-04-01', 'expires_on' => '2031-04-01', 'classes' => [['class' => 'B']]],
        ])->assertCreated()->json('data.id');

        $this->postJson("/api/v1/vehicles/{$vehicle->id}/assignments", ['driver_id' => $driverId, 'starts_on' => today()->toDateString()])
            ->assertCreated()->assertJsonPath('data.status', 'pending_check');
        $check = LicenceCheck::where('driver_id', $driverId)->where('status', 'open')->firstOrFail();

        $this->actingAs($disponent)->postJson("/api/v1/licence-checks/{$check->id}/complete", [
            'original_seen' => true, 'result' => 'passed', 'classes_seen' => ['B'], 'expires_on_seen' => '2031-04-01',
        ])->assertOk()->assertJsonPath('data.status', 'passed');

        $this->assertSame('active', VehicleAssignment::where('driver_id', $driverId)->value('status'));
        $next = LicenceCheck::where('driver_id', $driverId)->where('status', 'open')->firstOrFail();
        $this->assertSame(today()->addMonths(6)->toDateString(), $next->due_on->toDateString());
    }

    public function test_nobody_checks_their_own_licence(): void
    {
        $t = $this->tenant();
        $disponent = $this->user($t, Role::Disponent);
        $driver = $this->driver($t, $disponent, checked: false);
        $check = LicenceCheck::create(['tenant_id' => $t->id, 'driver_id' => $driver->id, 'due_on' => today(), 'status' => 'open']);
        $this->actingAs($disponent)->postJson("/api/v1/licence-checks/{$check->id}/complete", ['original_seen' => true, 'result' => 'passed', 'classes_seen' => ['B']])
            ->assertForbidden()->assertJsonPath('code', 'self_check');
    }

    public function test_failed_check_needs_a_reason_and_original_must_be_seen(): void
    {
        $t = $this->tenant();
        $driver = $this->driver($t, checked: false);
        $check = LicenceCheck::create(['tenant_id' => $t->id, 'driver_id' => $driver->id, 'due_on' => today(), 'status' => 'open']);
        $this->actingAs($this->user($t, Role::Disponent));
        $this->postJson("/api/v1/licence-checks/{$check->id}/complete", ['original_seen' => true, 'result' => 'failed', 'classes_seen' => ['B']])->assertStatus(422);
        // Without seeing the original the check can never pass.
        $this->postJson("/api/v1/licence-checks/{$check->id}/complete", ['original_seen' => false, 'result' => 'passed', 'classes_seen' => ['B']])
            ->assertOk()->assertJsonPath('data.status', 'failed');
    }

    public function test_class_not_covered_blocks_assignment(): void
    {
        $t = $this->tenant();
        $truck = $this->vehicle($t, ['usage_type' => 'assigned', 'vehicle_type' => 'lkw', 'required_licence_class' => 'C1']);
        $driver = $this->driver($t);
        $this->actingAs($this->user($t, Role::Admin))
            ->postJson("/api/v1/vehicles/{$truck->id}/assignments", ['driver_id' => $driver->id, 'starts_on' => today()->toDateString()])
            ->assertStatus(422)->assertJsonPath('code', 'class_not_covered');
    }

    public function test_daily_job_reminds_and_escalates_once(): void
    {
        $t = $this->tenant();
        $this->user($t, Role::Admin);
        $driver = $this->driver($t, checked: false);
        LicenceCheck::create(['tenant_id' => $t->id, 'driver_id' => $driver->id, 'due_on' => today()->subDays(10), 'status' => 'open']);
        $this->artisan('fleet:daily')->assertSuccessful();
        $this->artisan('fleet:daily')->assertSuccessful();
        $check = LicenceCheck::where('driver_id', $driver->id)->first();
        $this->assertNotNull($check->reminded_at);
        $this->assertNotNull($check->escalated_at);
        $this->assertSame(1, $check->events()->where('type', 'escalated')->count());
        $this->assertDatabaseHas('mail_outbox', ['tenant_id' => $t->id, 'to_email' => $driver->email]);
    }
}
