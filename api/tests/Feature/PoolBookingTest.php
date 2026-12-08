<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Damage;
use App\Models\Deadline;
use App\Models\LicenceCheck;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PoolBookingTest extends TestCase
{
    use RefreshDatabase;

    private function book(array $over = [])
    {
        return $this->postJson('/api/v1/pool/bookings', [
            'vehicle_id' => $over['vehicle_id'], 'starts_at' => now()->addHour()->format('Y-m-d H:i'),
            'ends_at' => now()->addHours(4)->format('Y-m-d H:i'), 'purpose' => 'Kundentermin', ...$over,
        ]);
    }

    public function test_driver_books_picks_up_and_returns(): void
    {
        $t = $this->tenant();
        $u = $this->user($t, Role::Fahrer);
        $this->driver($t, $u);
        $v = $this->vehicle($t);
        $this->actingAs($u);
        $id = $this->book(['vehicle_id' => $v->id])->assertCreated()->assertJsonPath('data.status', 'confirmed')->json('data.id');
        $this->postJson("/api/v1/pool/bookings/{$id}/pickup", ['km' => 9000, 'fuel_level' => 8])->assertStatus(422)->assertJsonPath('code', 'odometer_backwards');
        $this->postJson("/api/v1/pool/bookings/{$id}/pickup", ['km' => 10010, 'fuel_level' => 8])->assertOk()->assertJsonPath('data.status', 'picked_up');
        $this->postJson("/api/v1/pool/bookings/{$id}/return", ['km' => 10000, 'fuel_level' => 6])->assertStatus(422);
        $this->postJson("/api/v1/pool/bookings/{$id}/return", ['km' => 10180, 'fuel_level' => 6])->assertOk()->assertJsonPath('data.driven_km', 170);
        $this->assertSame(10180, $v->fresh()->odometer_km);
    }

    public function test_overlapping_booking_is_rejected(): void
    {
        $t = $this->tenant();
        $u = $this->user($t, Role::Fahrer);
        $this->driver($t, $u);
        $v = $this->vehicle($t);
        $this->actingAs($u);
        $this->book(['vehicle_id' => $v->id])->assertCreated();
        $this->book(['vehicle_id' => $v->id, 'starts_at' => now()->addHours(3)->format('Y-m-d H:i'), 'ends_at' => now()->addHours(6)->format('Y-m-d H:i')])
            ->assertStatus(409)->assertJsonPath('code', 'overlap');
        // directly adjacent is fine
        $this->book(['vehicle_id' => $v->id, 'starts_at' => now()->addHours(4)->format('Y-m-d H:i'), 'ends_at' => now()->addHours(6)->format('Y-m-d H:i')])->assertCreated();
    }

    public function test_overdue_licence_check_blocks_booking(): void
    {
        $t = $this->tenant();
        $u = $this->user($t, Role::Fahrer);
        $d = $this->driver($t, $u);
        LicenceCheck::where('driver_id', $d->id)->where('status', 'open')->update(['due_on' => today()->subDay()]);
        $v = $this->vehicle($t);
        $this->actingAs($u);
        $this->book(['vehicle_id' => $v->id])->assertStatus(422)->assertJsonPath('code', 'driver_blocked')->assertJsonPath('reasons', ['check_overdue']);
    }

    public function test_unsafe_or_uninspected_vehicle_cannot_be_booked(): void
    {
        $t = $this->tenant();
        $u = $this->user($t, Role::Fahrer);
        $this->driver($t, $u);
        $broken = $this->vehicle($t);
        Damage::create(['tenant_id' => $t->id, 'vehicle_id' => $broken->id, 'occurred_at' => now(), 'description' => 'Kühler undicht', 'severity' => 'not_roadworthy', 'status' => 'reported']);
        $uvv = $this->vehicle($t);
        Deadline::create(['tenant_id' => $t->id, 'vehicle_id' => $uvv->id, 'type' => 'uvv', 'due_on' => today()->subDay()]);
        $this->actingAs($u);
        $this->book(['vehicle_id' => $broken->id])->assertStatus(422)->assertJsonPath('reasons', ['not_roadworthy']);
        $this->book(['vehicle_id' => $uvv->id])->assertStatus(422)->assertJsonPath('reasons', ['uvv_overdue']);
    }

    public function test_driver_cannot_book_for_someone_else(): void
    {
        $t = $this->tenant();
        $u = $this->user($t, Role::Fahrer);
        $this->driver($t, $u);
        $other = $this->driver($t);
        $v = $this->vehicle($t);
        $this->actingAs($u);
        $this->book(['vehicle_id' => $v->id, 'driver_id' => $other->id])->assertStatus(422)->assertJsonValidationErrors(['driver_id'], 'errors');
    }

    public function test_approval_flow_when_enabled(): void
    {
        $t = $this->tenant();
        $t->settings()->update(['booking_requires_approval' => true]);
        $u = $this->user($t, Role::Fahrer);
        $this->driver($t, $u);
        $v = $this->vehicle($t);
        $id = $this->actingAs($u)->book(['vehicle_id' => $v->id])->assertJsonPath('data.status', 'requested')->json('data.id');
        $this->postJson("/api/v1/pool/bookings/{$id}/approve", ['approve' => true])->assertForbidden();
        $this->actingAs($this->user($t, Role::Disponent))->postJson("/api/v1/pool/bookings/{$id}/approve", ['approve' => true])->assertJsonPath('data.status', 'confirmed');
    }
}
