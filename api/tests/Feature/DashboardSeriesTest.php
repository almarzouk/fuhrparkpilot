<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\CostEntry;
use App\Models\Deadline;
use App\Models\Location;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DashboardSeriesTest extends TestCase
{
    use RefreshDatabase;

    public function test_figures_are_grouped_per_month_category_and_location_for_the_own_company_only(): void
    {
        $t = $this->tenant();
        $location = Location::create(['tenant_id' => $t->id, 'name' => 'Hamburg']);
        $v = $this->vehicle($t, ['location_id' => $location->id]);
        $cost = fn ($tenant, $vehicle, $category, $cents, $date) => CostEntry::create([
            'tenant_id' => $tenant->id, 'vehicle_id' => $vehicle->id, 'category' => $category,
            'amount_cents' => $cents, 'booked_on' => $date, 'description' => 'Test',
        ]);
        $cost($t, $v, 'fuel', 5000, today());
        $cost($t, $v, 'fuel', 2500, today());
        $cost($t, $v, 'leasing', 30000, today()->startOfMonth()->subMonths(23));
        $cost($t, $v, 'fuel', 9999, today()->startOfMonth()->subMonths(23)->subDay()); // before the window
        Deadline::create(['tenant_id' => $t->id, 'vehicle_id' => $v->id, 'type' => 'hu', 'due_on' => today()->subDays(3)]);
        Deadline::create(['tenant_id' => $t->id, 'vehicle_id' => $v->id, 'type' => 'hu', 'due_on' => today()->addWeeks(13)]); // after the window

        $other = $this->tenant('Andere GmbH');
        $foreign = $this->vehicle($other);
        $cost($other, $foreign, 'fuel', 777, today());
        Deadline::create(['tenant_id' => $other->id, 'vehicle_id' => $foreign->id, 'type' => 'uvv', 'due_on' => today()]);

        $data = $this->actingAs($this->user($t, Role::Controlling))->getJson('/api/v1/dashboard/series')->assertOk()->json('data');
        $this->assertSame([
            ['month' => today()->startOfMonth()->subMonths(23)->format('Y-m'), 'category' => 'leasing', 'location_id' => $location->id, 'cents' => 30000],
            ['month' => today()->format('Y-m'), 'category' => 'fuel', 'location_id' => $location->id, 'cents' => 7500],
        ], $data['costs']);
        $this->assertSame([['due_on' => today()->subDays(3)->toDateString(), 'type' => 'hu', 'location_id' => $location->id, 'count' => 1]], $data['deadlines']);
        $this->assertSame([['vehicle_id' => $v->id, 'type' => 'hu', 'due_on' => today()->subDays(3)->toDateString()]], $data['next']);
    }

    public function test_the_next_deadline_of_a_vehicle_leaves_out_the_insurance_until_it_is_overdue(): void
    {
        $t = $this->tenant();
        $v = $this->vehicle($t);
        $insurance = Deadline::create(['tenant_id' => $t->id, 'vehicle_id' => $v->id, 'type' => 'insurance', 'due_on' => today()->addDays(9)]);
        Deadline::create(['tenant_id' => $t->id, 'vehicle_id' => $v->id, 'type' => 'uvv', 'due_on' => today()->addDays(40)]);
        $next = fn () => $this->actingAs($this->user($t, Role::Disponent))->getJson('/api/v1/dashboard/series')->assertOk()->json('data.next.0.type');
        $this->assertSame('uvv', $next());
        $insurance->update(['due_on' => today()->subDay()]);
        $this->assertSame('insurance', $next());
    }

    public function test_drivers_and_inspectors_get_no_figures(): void
    {
        $t = $this->tenant();
        $this->actingAs($this->user($t, Role::Fahrer))->getJson('/api/v1/dashboard/series')->assertForbidden();
        $this->actingAs($this->user($t, Role::Pruefer))->getJson('/api/v1/dashboard/series')->assertForbidden();
    }
}
