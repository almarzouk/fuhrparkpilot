<?php

namespace App\Domain;

use App\Models\Vehicle;
use Carbon\CarbonImmutable;

/** A vehicle is not available when it is out of service, a legal inspection is overdue or it is unsafe. */
final class VehicleAvailability
{
    /** @return list<string> reason codes, empty = available */
    public static function blockers(Vehicle $vehicle, ?CarbonImmutable $on = null): array
    {
        $on ??= CarbonImmutable::today();
        $reasons = [];
        if ($vehicle->status !== 'active') {
            $reasons[] = 'vehicle_'.$vehicle->status;
        }
        $overdue = $vehicle->deadlines()->where('status', 'open')->whereIn('type', ['hu', 'uvv'])
            ->whereDate('due_on', '<', $on)->pluck('type')->unique();
        foreach ($overdue as $type) {
            $reasons[] = $type.'_overdue';
        }
        if ($vehicle->damages()->where('severity', 'not_roadworthy')->whereNotIn('status', ['repaired', 'closed'])->exists()) {
            $reasons[] = 'not_roadworthy';
        }
        $lastInspection = $vehicle->inspections()->whereNotNull('performed_at')->latest('performed_at')->first();
        if ($lastInspection && $lastInspection->status === 'failed') {
            $reasons[] = 'uvv_failed';
        }

        return $reasons;
    }
}
