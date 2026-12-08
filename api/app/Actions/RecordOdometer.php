<?php

namespace App\Actions;

use App\Domain\Audit;
use App\Domain\DomainException;
use App\Enums\Role;
use App\Models\OdometerReading;
use App\Models\User;
use App\Models\Vehicle;

/** The odometer never goes backwards, except for a documented correction by the fleet manager. */
final class RecordOdometer
{
    public static function handle(Vehicle $vehicle, int $km, string $source, ?User $by, ?string $note = null): OdometerReading
    {
        if ($km < $vehicle->odometer_km) {
            if ($source !== 'correction') {
                throw new DomainException('odometer_backwards', "Der Kilometerstand ({$km} km) liegt unter dem letzten Stand ({$vehicle->odometer_km} km).");
            }
            if (! $by?->hasRole(Role::Admin) || ! $note) {
                throw new DomainException('correction_not_allowed', 'Korrekturen nach unten darf nur die Fuhrparkleitung mit Begründung vornehmen.', status: 403);
            }
        }
        $reading = $vehicle->odometerReadings()->create([
            'tenant_id' => $vehicle->tenant_id,
            'km' => $km,
            'read_at' => now(),
            'source' => $source,
            'recorded_by' => $by?->id,
            'note' => $note,
        ]);
        $old = $vehicle->odometer_km;
        if ($km > $vehicle->odometer_km || $source === 'correction') {
            $vehicle->update(['odometer_km' => $km]);
        }
        if ($source === 'correction') {
            Audit::log('odometer.corrected', $vehicle, ['from' => $old, 'to' => $km, 'note' => $note]);
        }

        return $reading;
    }
}
