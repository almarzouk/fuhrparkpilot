<?php

namespace App\Actions;

use App\Domain\Audit;
use App\Domain\DomainException;
use App\Enums\Role;
use App\Models\CostEntry;
use App\Models\Damage;
use App\Models\RepairOrder;
use App\Models\User;
use Illuminate\Support\Facades\DB;

final class DamageActions
{
    public static function transition(Damage $damage, string $to, User $by, ?string $note = null): Damage
    {
        $allowed = Damage::TRANSITIONS[$damage->status] ?? [];
        if (! in_array($to, $allowed, true)) {
            throw new DomainException('invalid_transition', "Statuswechsel von „{$damage->status}“ nach „{$to}“ ist nicht erlaubt.", status: 409);
        }
        $from = $damage->status;
        $damage->update(['status' => $to]);
        $damage->events()->create(['tenant_id' => $damage->tenant_id, 'type' => 'status', 'from_status' => $from, 'to_status' => $to, 'actor_id' => $by->id, 'note' => $note, 'created_at' => now()]);
        Audit::log('damage.status', $damage, ['from' => $from, 'to' => $to]);

        return $damage;
    }

    public static function createRepairOrder(Damage $damage, array $data, User $by): RepairOrder
    {
        if (in_array($damage->status, ['repaired', 'closed'], true)) {
            throw new DomainException('damage_closed', 'Für einen erledigten Schaden kann kein Werkstattauftrag mehr angelegt werden.', status: 409);
        }

        return DB::transaction(function () use ($damage, $data, $by) {
            $order = $damage->repairOrders()->create([
                'tenant_id' => $damage->tenant_id,
                'vehicle_id' => $damage->vehicle_id,
                'assigned_to' => $data['assigned_to'] ?? null,
                'workshop_name' => $data['workshop_name'],
                'description' => $data['description'],
                'estimated_cost_cents' => $data['estimated_cost_cents'] ?? null,
                'status' => 'open',
                'created_by' => $by->id,
            ]);
            if ($damage->status === 'reported') {
                self::transition($damage, 'assessment', $by);
            }
            if ($damage->status === 'assessment') {
                self::transition($damage, 'workshop', $by, 'Werkstattauftrag #'.$order->id);
            }

            return $order;
        });
    }

    /** Only fleet staff record costs. Final costs flow into the vehicle's cost ledger. */
    public static function completeRepairOrder(RepairOrder $order, User $by, ?int $finalCostCents, ?string $note): RepairOrder
    {
        if ($order->status === 'done') {
            throw new DomainException('order_done', 'Der Auftrag ist bereits abgeschlossen.', status: 409);
        }
        if ($finalCostCents !== null && ! $by->hasRole(Role::Admin, Role::Disponent)) {
            throw new DomainException('cost_forbidden', 'Kosten erfassen nur Fuhrparkleitung und Disposition.', status: 403);
        }

        return DB::transaction(function () use ($order, $by, $finalCostCents, $note) {
            $order->update(['status' => 'done', 'completed_at' => now(), 'final_cost_cents' => $finalCostCents ?? $order->final_cost_cents]);
            if ($finalCostCents !== null) {
                self::bookCost($order, $finalCostCents, $by);
            }
            $damage = $order->damage;
            if ($damage && $damage->status === 'workshop') {
                self::transition($damage, 'repaired', $by, $note);
            }

            return $order;
        });
    }

    public static function setCost(RepairOrder $order, int $cents, User $by): RepairOrder
    {
        $order->update(['final_cost_cents' => $cents]);
        self::bookCost($order, $cents, $by);

        return $order;
    }

    private static function bookCost(RepairOrder $order, int $cents, User $by): void
    {
        CostEntry::updateOrCreate(
            ['source_type' => RepairOrder::class, 'source_id' => $order->id],
            [
                'tenant_id' => $order->tenant_id,
                'vehicle_id' => $order->vehicle_id,
                'category' => 'repair',
                'amount_cents' => $cents,
                'booked_on' => today(),
                'description' => 'Reparatur: '.$order->workshop_name,
                'created_by' => $by->id,
            ]
        );
        $damage = $order->damage;
        if ($damage) {
            $damage->update(['cost_cents' => (int) $damage->repairOrders()->sum('final_cost_cents')]);
        }
        Audit::log('repair_order.cost', $order, ['cents' => $cents]);
    }
}
