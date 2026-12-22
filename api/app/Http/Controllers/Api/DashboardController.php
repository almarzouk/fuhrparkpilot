<?php

namespace App\Http\Controllers\Api;

use App\Domain\LicenceRules;
use App\Http\Controllers\Controller;
use App\Models\CostEntry;
use App\Models\Damage;
use App\Models\Deadline;
use App\Models\Driver;
use App\Models\DriverLicence;
use App\Models\Inspection;
use App\Models\LicenceCheck;
use App\Models\PoolBooking;
use App\Models\Vehicle;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Compliance overview for the admin portal (counts only; lists live in their own endpoints). */
class DashboardController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $user = $request->user();
        $today = today();
        $data = [
            'vehicles' => [
                'total' => Vehicle::where('status', '!=', 'decommissioned')->count(),
                'pool' => Vehicle::where('status', 'active')->where('usage_type', 'pool')->count(),
                'workshop' => Vehicle::where('status', 'workshop')->count(),
            ],
            'drivers' => Driver::where('status', 'active')->count(),
            'deadlines' => [
                'overdue' => Deadline::where('status', 'open')->whereDate('due_on', '<', $today)->count(),
                'next_30_days' => Deadline::where('status', 'open')->whereBetween('due_on', [$today, $today->copy()->addDays(30)])->count(),
            ],
            'damages_open' => Damage::whereNotIn('status', ['repaired', 'closed'])->count(),
            'bookings_today' => PoolBooking::whereIn('status', PoolBooking::BLOCKING)
                ->where('starts_at', '<', $today->copy()->addDay())->where('ends_at', '>', $today)->count(),
            'inspections_scheduled' => Inspection::where('status', 'scheduled')->count(),
            'costs_month_cents' => (int) CostEntry::whereBetween('booked_on', [$today->copy()->startOfMonth(), $today->copy()->endOfMonth()])->sum('amount_cents'),
        ];
        if ($user->role->seesLicenceData()) {
            $data['licence_checks'] = [
                'overdue' => LicenceCheck::where('status', 'open')->whereDate('due_on', '<', $today)->count(),
                'due_14_days' => LicenceCheck::where('status', 'open')->whereBetween('due_on', [$today, $today->copy()->addDays(14)])->count(),
                'escalated' => LicenceCheck::where('status', 'open')->whereNotNull('escalated_at')->count(),
            ];
            $data['exchange_soon'] = DriverLicence::whereHas('driver', fn ($q) => $q->where('status', 'active'))->get()
                ->filter(fn ($l) => in_array(LicenceRules::exchangeStatus($l->document_type, $l->issued_on, $today), ['soon', 'overdue'], true))->count();
        }
        $data['upcoming_deadlines'] = Deadline::with('vehicle')->where('status', 'open')->orderBy('due_on')->limit(6)->get()
            ->map(fn ($d) => ['id' => $d->id, 'type' => $d->type, 'due_on' => $d->due_on->toDateString(), 'overdue' => $d->due_on->lt($today), 'vehicle' => ['id' => $d->vehicle->id, 'plate' => $d->vehicle->plate]]);
        $data['costs_by_month'] = CostEntry::selectRaw("DATE_FORMAT(booked_on, '%Y-%m') as month, SUM(amount_cents) as cents")
            ->where('booked_on', '>=', $today->copy()->subMonths(11)->startOfMonth())
            ->groupBy('month')->orderBy('month')->get()->map(fn ($r) => ['month' => $r->month, 'cents' => (int) $r->cents]);

        return response()->json(['data' => $data]);
    }

    /**
     * Grouped figures for the charts: costs of the last 24 months and open deadlines of the next
     * twelve weeks (overdue ones included), each per location so the page can filter without asking again.
     */
    public function series(): JsonResponse
    {
        $today = today();
        $costs = CostEntry::query()->join('vehicles', 'vehicles.id', '=', 'cost_entries.vehicle_id')
            ->selectRaw("DATE_FORMAT(cost_entries.booked_on, '%Y-%m') as month, cost_entries.category, vehicles.location_id, SUM(cost_entries.amount_cents) as cents")
            ->where('cost_entries.booked_on', '>=', $today->copy()->startOfMonth()->subMonths(23))
            ->where('cost_entries.booked_on', '<=', $today)
            ->groupBy('month', 'cost_entries.category', 'vehicles.location_id')->orderBy('month')->toBase()->get()
            ->map(fn ($r) => ['month' => $r->month, 'category' => $r->category, 'location_id' => $r->location_id, 'cents' => (int) $r->cents]);
        $deadlines = Deadline::query()->join('vehicles', 'vehicles.id', '=', 'deadlines.vehicle_id')
            ->selectRaw('deadlines.due_on, deadlines.type, vehicles.location_id, COUNT(*) as total')
            ->where('deadlines.status', 'open')
            ->whereDate('deadlines.due_on', '<=', $today->copy()->addWeeks(12))
            ->groupBy('deadlines.due_on', 'deadlines.type', 'vehicles.location_id')->orderBy('deadlines.due_on')->toBase()->get()
            ->map(fn ($r) => ['due_on' => substr($r->due_on, 0, 10), 'type' => $r->type, 'location_id' => $r->location_id, 'count' => (int) $r->total]);

        // Insurance policies of a fleet renew on one day, which would hide everything else behind that date.
        $next = Deadline::query()->where('status', 'open')
            ->where(fn ($q) => $q->where('type', '!=', 'insurance')->orWhereDate('due_on', '<', $today))
            ->orderBy('due_on')->orderBy('id')->toBase()->get(['vehicle_id', 'type', 'due_on'])->unique('vehicle_id')->values()
            ->map(fn ($r) => ['vehicle_id' => $r->vehicle_id, 'type' => $r->type, 'due_on' => substr($r->due_on, 0, 10)]);

        return response()->json(['data' => ['costs' => $costs, 'deadlines' => $deadlines, 'next' => $next]]);
    }
}
