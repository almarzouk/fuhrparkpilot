<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Damage;
use App\Models\PoolBooking;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Unauthorised access: every rule is enforced by the API, independent of the UI. */
class AccessTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_gets_problem_json_401(): void
    {
        $this->getJson('/api/v1/vehicles')->assertStatus(401)->assertHeader('Content-Type', 'application/problem+json')->assertJsonPath('code', 'unauthenticated');
    }

    public function test_login_and_wrong_password(): void
    {
        $t = $this->tenant();
        $u = $this->user($t, Role::Admin);
        $this->withHeader('Referer', 'http://localhost/')->postJson('/api/v1/auth/login', ['email' => $u->email, 'password' => 'wrong'])->assertStatus(422);
        $this->withHeader('Referer', 'http://localhost/')->postJson('/api/v1/auth/login', ['email' => $u->email, 'password' => 'Secret-Password-123'])->assertOk()->assertJsonPath('data.role', 'admin');
    }

    public function test_login_is_rate_limited(): void
    {
        $t = $this->tenant();
        $u = $this->user($t, Role::Admin);
        foreach (range(1, 5) as $i) {
            $this->withHeader('Referer', 'http://localhost/')->postJson('/api/v1/auth/login', ['email' => $u->email, 'password' => 'wrong'])->assertStatus(422);
        }
        $this->withHeader('Referer', 'http://localhost/')->postJson('/api/v1/auth/login', ['email' => $u->email, 'password' => 'Secret-Password-123'])->assertStatus(429);
    }

    public function test_tenants_are_isolated(): void
    {
        $a = $this->tenant('Firma A');
        $b = $this->tenant('Firma B');
        $vehicleB = $this->vehicle($b);
        $driverB = $this->driver($b);
        $this->actingAs($this->user($a, Role::Admin));
        $this->getJson("/api/v1/vehicles/{$vehicleB->id}")->assertNotFound();
        $this->getJson("/api/v1/drivers/{$driverB->id}")->assertNotFound();
        $this->getJson('/api/v1/vehicles')->assertJsonPath('meta.total', 0);
        $this->postJson('/api/v1/pool/bookings', ['vehicle_id' => $vehicleB->id, 'driver_id' => $driverB->id, 'starts_at' => now()->addDay(), 'ends_at' => now()->addDay()->addHours(2), 'purpose' => 'x'])
            ->assertStatus(422)->assertJsonValidationErrors(['vehicle_id', 'driver_id'], 'errors');
    }

    public function test_demo_accounts_cannot_write(): void
    {
        $t = $this->tenant();
        $this->actingAs($this->user($t, Role::Admin, demo: true));
        $this->getJson('/api/v1/vehicles')->assertOk();
        $this->postJson('/api/v1/locations', ['name' => 'Neu'])->assertForbidden()->assertJsonPath('code', 'demo_read_only');
        $this->putJson('/api/v1/settings', [])->assertForbidden()->assertJsonPath('code', 'demo_read_only');
        $this->withHeader('Referer', 'http://localhost/')->postJson('/api/v1/auth/logout')->assertNoContent();
    }

    public function test_controlling_never_receives_licence_data(): void
    {
        $t = $this->tenant();
        $d = $this->driver($t);
        $this->actingAs($this->user($t, Role::Controlling));
        $this->getJson('/api/v1/licence-checks')->assertForbidden();
        $this->getJson('/api/v1/reports/licence-compliance')->assertForbidden();
        $res = $this->getJson("/api/v1/drivers/{$d->id}")->assertOk();
        $this->assertArrayNotHasKey('licence', $res->json('data'));
        $this->assertArrayNotHasKey('checks', $res->json('data'));
        $this->assertArrayNotHasKey('email', $res->json('data'));
        $this->getJson('/api/v1/reports/tco')->assertOk();
    }

    public function test_driver_cannot_open_another_drivers_file_or_booking(): void
    {
        $t = $this->tenant();
        $me = $this->user($t, Role::Fahrer);
        $mine = $this->driver($t, $me);
        $other = $this->driver($t);
        $this->actingAs($me);
        $this->getJson("/api/v1/drivers/{$mine->id}")->assertOk();
        $this->getJson("/api/v1/drivers/{$other->id}")->assertForbidden();
        $this->getJson('/api/v1/drivers')->assertForbidden();
        $this->getJson('/api/v1/licence-checks')->assertForbidden();
        $v = $this->vehicle($t);
        $foreign = PoolBooking::create(['tenant_id' => $t->id, 'vehicle_id' => $v->id, 'driver_id' => $other->id, 'starts_at' => now()->addDay(), 'ends_at' => now()->addDay()->addHour(), 'purpose' => 'x', 'status' => 'confirmed']);
        $this->getJson("/api/v1/pool/bookings/{$foreign->id}")->assertForbidden();
        $this->postJson("/api/v1/pool/bookings/{$foreign->id}/cancel")->assertForbidden();
    }

    public function test_driver_does_not_see_assigned_cars_of_others(): void
    {
        $t = $this->tenant();
        $me = $this->user($t, Role::Fahrer);
        $this->driver($t, $me);
        $company = $this->vehicle($t, ['usage_type' => 'assigned']);
        $this->actingAs($me);
        $this->getJson("/api/v1/vehicles/{$company->id}")->assertForbidden();
        $this->getJson('/api/v1/vehicles')->assertJsonPath('meta.total', 0);
    }

    public function test_inspector_sees_only_own_orders_and_cannot_set_costs(): void
    {
        $t = $this->tenant();
        $p1 = $this->user($t, Role::Pruefer);
        $p2 = $this->user($t, Role::Pruefer);
        $v = $this->vehicle($t);
        $damage = Damage::create(['tenant_id' => $t->id, 'vehicle_id' => $v->id, 'occurred_at' => now(), 'description' => 'Delle in der Tür', 'severity' => 'minor', 'status' => 'workshop']);
        $order = $damage->repairOrders()->create(['tenant_id' => $t->id, 'vehicle_id' => $v->id, 'assigned_to' => $p1->id, 'workshop_name' => 'W', 'description' => 'd']);
        $this->actingAs($p2)->getJson('/api/v1/repair-orders')->assertJsonPath('meta.total', 0);
        $this->actingAs($p2)->postJson("/api/v1/repair-orders/{$order->id}/complete")->assertForbidden();
        $this->actingAs($p1)->postJson("/api/v1/repair-orders/{$order->id}/complete", ['final_cost_cents' => 5000])->assertForbidden()->assertJsonPath('code', 'cost_forbidden');
        $this->actingAs($p1)->postJson("/api/v1/repair-orders/{$order->id}/complete")->assertOk();
        $this->assertSame('repaired', $damage->fresh()->status);
    }

    public function test_only_admin_manages_users_and_settings(): void
    {
        $t = $this->tenant();
        $this->actingAs($this->user($t, Role::Disponent));
        $this->getJson('/api/v1/users')->assertForbidden();
        $this->getJson('/api/v1/audit-logs')->assertForbidden();
        $this->postJson('/api/v1/vehicles', [])->assertStatus(422);
    }
}
