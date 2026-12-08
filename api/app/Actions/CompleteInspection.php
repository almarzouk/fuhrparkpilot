<?php

namespace App\Actions;

use App\Domain\Audit;
use App\Domain\DomainException;
use App\Models\Deadline;
use App\Models\Inspection;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * UVV inspection (DGUV Vorschrift 70 § 57): a severe defect makes the vehicle unavailable until a new
 * inspection passes. A pass closes the open UVV deadline and schedules the next one a year later.
 */
final class CompleteInspection
{
    /** @param list<array{item_id:?int,label:string,result:string,note:?string}> $findings */
    public static function handle(Inspection $inspection, User $by, array $findings, ?int $km, ?string $notes): Inspection
    {
        if ($inspection->status !== 'scheduled') {
            throw new DomainException('inspection_done', 'Diese Prüfung ist bereits abgeschlossen.', status: 409);
        }

        return DB::transaction(function () use ($inspection, $by, $findings, $km, $notes) {
            $results = array_column($findings, 'result');
            $status = in_array('severe', $results, true) ? 'failed' : (in_array('defect', $results, true) ? 'passed_with_defects' : 'passed');
            foreach ($findings as $f) {
                $inspection->findings()->create([
                    'tenant_id' => $inspection->tenant_id,
                    'inspection_template_item_id' => $f['item_id'] ?? null,
                    'label' => $f['label'],
                    'result' => $f['result'],
                    'note' => $f['note'] ?? null,
                ]);
            }
            $vehicle = $inspection->vehicle;
            if ($km !== null) {
                RecordOdometer::handle($vehicle, $km, 'inspection', $by);
            }
            $next = $status === 'failed' ? null : CarbonImmutable::today()->addYear();
            $inspection->update([
                'status' => $status,
                'performed_at' => now(),
                'inspector_id' => $inspection->inspector_id ?? $by->id,
                'odometer_km' => $km,
                'notes' => $notes,
                'next_due_on' => $next,
            ]);
            if ($next) {
                Deadline::where('vehicle_id', $vehicle->id)->where('type', 'uvv')->where('status', 'open')
                    ->update(['status' => 'done', 'done_at' => now(), 'done_by' => $by->id]);
                Deadline::create(['tenant_id' => $vehicle->tenant_id, 'vehicle_id' => $vehicle->id, 'type' => 'uvv', 'due_on' => $next, 'status' => 'open']);
            }
            Audit::log('inspection.'.$status, $inspection);

            return $inspection->fresh(['findings']);
        });
    }
}
