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
}
