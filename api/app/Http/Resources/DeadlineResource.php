<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class DeadlineResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'vehicle' => $this->whenLoaded('vehicle', fn () => ['id' => $this->vehicle->id, 'plate' => $this->vehicle->plate, 'name' => $this->vehicle->make.' '.$this->vehicle->model]),
            'type' => $this->type,
            'due_on' => $this->due_on->toDateString(),
            'status' => $this->status,
            'overdue' => $this->status === 'open' && $this->due_on->lt(today()),
            'done_at' => $this->done_at?->toIso8601String(),
            'note' => $this->note,
        ];
    }
}
