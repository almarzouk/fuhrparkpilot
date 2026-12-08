<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class RepairOrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'vehicle' => $this->whenLoaded('vehicle', fn () => ['id' => $this->vehicle->id, 'plate' => $this->vehicle->plate, 'name' => $this->vehicle->make.' '.$this->vehicle->model]),
            'damage_id' => $this->damage_id,
            'assignee' => $this->whenLoaded('assignee', fn () => $this->assignee ? ['id' => $this->assignee->id, 'name' => $this->assignee->name] : null),
            'workshop_name' => $this->workshop_name,
            'description' => $this->description,
            'status' => $this->status,
            'estimated_cost_cents' => $this->estimated_cost_cents,
            'final_cost_cents' => $this->final_cost_cents,
            'completed_at' => $this->completed_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
