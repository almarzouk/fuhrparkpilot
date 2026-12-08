<?php

namespace App\Actions;

use App\Domain\Audit;
use App\Domain\DomainException;
use App\Domain\LicenceRules;
use App\Models\Driver;
use App\Models\LicenceCheck;
use App\Models\User;
use App\Models\VehicleAssignment;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

final class LicenceCheckActions
{
    /** Opens a check unless the driver already has an open one. */
    public static function open(Driver $driver, CarbonImmutable $dueOn, string $reason, ?User $by = null): LicenceCheck
    {
        $existing = $driver->licenceChecks()->where('status', 'open')->first();
        if ($existing) {
            if ($dueOn->lt($existing->due_on)) {
                $existing->update(['due_on' => $dueOn, 'reason' => $reason]);
            }

            return $existing;
        }
        $check = $driver->licenceChecks()->create([
            'tenant_id' => $driver->tenant_id,
            'due_on' => $dueOn,
            'reason' => $reason,
            'status' => 'open',
        ]);
        $check->events()->create(['tenant_id' => $driver->tenant_id, 'type' => 'created', 'actor_id' => $by?->id, 'payload' => ['reason' => $reason], 'created_at' => now()]);

        return $check;
    }

    /**
     * Records the result of a check. Rules: a person never checks their own licence, the original must
     * have been seen, and only the result is stored (no copy of the licence: data minimisation).
     */
    public static function complete(LicenceCheck $check, User $by, array $data): LicenceCheck
    {
        if ($check->status !== 'open') {
            throw new DomainException('check_closed', 'Diese Prüfung ist bereits abgeschlossen.');
        }
        $driver = $check->driver;
        if ($driver->user_id !== null && $driver->user_id === $by->id) {
            throw new DomainException('self_check', 'Niemand darf den eigenen Führerschein prüfen.', status: 403);
        }

        return DB::transaction(function () use ($check, $by, $data, $driver) {
            $passed = (bool) $data['original_seen'] && $data['result'] === 'passed';
            $check->update([
                'status' => $passed ? 'passed' : 'failed',
                'performed_at' => now(),
                'performed_by' => $by->id,
                'original_seen' => (bool) $data['original_seen'],
                'classes_seen' => array_values($data['classes_seen']),
                'expires_on_seen' => $data['expires_on_seen'] ?? null,
                'restrictions_seen' => $data['restrictions_seen'] ?? null,
                'note' => $data['note'] ?? null,
            ]);
            $check->events()->create(['tenant_id' => $check->tenant_id, 'type' => $check->status, 'actor_id' => $by->id, 'created_at' => now()]);

            // Keep the licence master data in sync with what was seen on the original.
            $licence = $driver->licence;
            if ($licence && $passed) {
                $licence->update([
                    'expires_on' => $data['expires_on_seen'] ?? $licence->expires_on,
                    'restrictions' => $data['restrictions_seen'] ?? $licence->restrictions,
                ]);
                $existing = $licence->classes()->pluck('valid_until', 'class');
                $licence->classes()->delete();
                foreach ($data['classes_seen'] as $class) {
                    $licence->classes()->create(['class' => $class, 'valid_until' => $existing[$class] ?? null]);
                }
            }

            if ($passed) {
                $settings = Settings::for($check->tenant_id);
                // Next periodic check, and release assignments that were waiting for this check.
                self::open($driver, CarbonImmutable::today()->addMonths($settings->licence_check_interval_months), 'periodic', $by);
                VehicleAssignment::where('driver_id', $driver->id)->where('status', 'pending_check')->get()
                    ->each(function (VehicleAssignment $a) use ($settings, $driver) {
                        if (LicenceRules::blockers($driver, $a->vehicle, $settings) === []) {
                            AssignVehicle::activate($a);
                        }
                    });
            }
            Audit::log('licence_check.'.$check->status, $check, ['driver_id' => $driver->id]);

            return $check->fresh();
        });
    }
}
