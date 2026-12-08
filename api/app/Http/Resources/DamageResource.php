<?php

namespace App\Http\Resources;

use App\Models\Damage;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\URL;

class DamageResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $staff = $request->user()->isStaff();

        return [
            'id' => $this->id,
            'vehicle' => $this->whenLoaded('vehicle', fn () => ['id' => $this->vehicle->id, 'plate' => $this->vehicle->plate, 'name' => $this->vehicle->make.' '.$this->vehicle->model]),
            'driver' => $this->whenLoaded('driver', fn () => $this->driver ? ['id' => $this->driver->id, 'name' => $this->driver->full_name] : null),
            'reported_by' => $this->whenLoaded('reporter', fn () => $this->reporter?->name),
            'occurred_at' => $this->occurred_at->toIso8601String(),
            'location_text' => $this->location_text,
            'description' => $this->description,
            'severity' => $this->severity,
            'status' => $this->status,
            'third_party' => $this->third_party,
            'insurance_ref' => $this->insurance_ref,
            'cost_cents' => $this->cost_cents,
            'allowed_transitions' => $staff ? Damage::TRANSITIONS[$this->status] ?? [] : [],
            'created_at' => $this->created_at?->toIso8601String(),
            // Photos live in private storage and are served through short-lived signed URLs only.
            'photos' => $this->whenLoaded('photos', fn () => $this->photos->map(fn ($p) => [
                'id' => $p->id,
                'url' => URL::temporarySignedRoute('files.damage-photo', now()->addMinutes(10), ['photo' => $p->id], absolute: false),
            ])),
            'events' => $this->whenLoaded('events', fn () => $this->events->map(fn ($e) => ['from' => $e->from_status, 'to' => $e->to_status, 'type' => $e->type, 'note' => $e->note, 'at' => $e->created_at?->toIso8601String(), 'actor' => $e->actor?->name])),
            'repair_orders' => $this->whenLoaded('repairOrders', fn () => RepairOrderResource::collection($this->repairOrders)),
        ];
    }
}
