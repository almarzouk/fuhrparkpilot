<?php

namespace App\Actions;

use App\Domain\Audit;
use App\Domain\DomainException;
use App\Domain\LicenceRules;
use App\Models\Driver;
use App\Models\HandoverProtocol;
use App\Models\User;
use App\Models\Vehicle;
use App\Models\VehicleAssignment;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * Assigning a company car. No handover without a valid licence check: if the driver is not cleared,
 * the assignment waits in pending_check and a check due today is opened.
 */
final class AssignVehicle
{
    public static function handle(Vehicle $vehicle, Driver $driver, CarbonImmutable $startsOn, User $by): VehicleAssignment
    {
        if ($vehicle->usage_type !== 'assigned') {
            throw new DomainException('pool_vehicle', 'Poolfahrzeuge werden gebucht, nicht fest zugeordnet.');
        }
        if ($driver->status !== 'active') {
            throw new DomainException('driver_inactive', 'Der Fahrer ist nicht aktiv.');
        }

        return DB::transaction(function () use ($vehicle, $driver, $startsOn, $by) {
            Vehicle::whereKey($vehicle->id)->lockForUpdate()->first();
            if ($vehicle->assignments()->whereIn('status', ['active', 'pending_check'])->exists()) {
                throw new DomainException('already_assigned', 'Das Fahrzeug ist bereits zugeordnet. Beenden Sie zuerst die bestehende Zuordnung.', status: 409);
            }
            $blockers = LicenceRules::blockers($driver, $vehicle, Settings::for($vehicle->tenant_id), $startsOn);
            if (in_array('class_not_covered', $blockers, true)) {
                throw new DomainException('class_not_covered', "Die Führerscheinklasse des Fahrers deckt die Klasse {$vehicle->required_licence_class} nicht ab.", $blockers);
            }
            $assignment = $vehicle->assignments()->create([
                'tenant_id' => $vehicle->tenant_id,
                'driver_id' => $driver->id,
                'starts_on' => $startsOn,
                'status' => 'pending_check',
                'created_by' => $by->id,
            ]);
            if ($blockers === []) {
                self::activate($assignment);
            } else {
                LicenceCheckActions::open($driver, CarbonImmutable::today(), 'first_handover', $by);
            }
            Audit::log('assignment.created', $assignment, ['vehicle_id' => $vehicle->id, 'driver_id' => $driver->id, 'blockers' => $blockers]);

            return $assignment->fresh();
        });
    }

    public static function activate(VehicleAssignment $assignment): void
    {
        $assignment->update(['status' => 'active']);
    }

    public static function end(VehicleAssignment $assignment, CarbonImmutable $endsOn, ?int $km, User $by): VehicleAssignment
    {
        if ($assignment->status === 'ended') {
            throw new DomainException('assignment_ended', 'Die Zuordnung ist bereits beendet.');
        }

        return DB::transaction(function () use ($assignment, $endsOn, $km, $by) {
            if ($km !== null) {
                RecordOdometer::handle($assignment->vehicle, $km, 'return', $by);
                $assignment->vehicle->refresh();
                HandoverProtocol::create([
                    'tenant_id' => $assignment->tenant_id,
                    'vehicle_id' => $assignment->vehicle_id,
                    'vehicle_assignment_id' => $assignment->id,
                    'type' => 'return',
                    'km' => $km,
                    'fuel_level' => 8,
                    'recorded_by' => $by->id,
                    'recorded_at' => now(),
                ]);
            }
            $assignment->update(['status' => 'ended', 'ends_on' => $endsOn]);
            Audit::log('assignment.ended', $assignment);

            return $assignment;
        });
    }
}
