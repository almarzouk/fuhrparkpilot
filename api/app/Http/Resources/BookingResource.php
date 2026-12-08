<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class BookingResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'vehicle' => $this->whenLoaded('vehicle', fn () => ['id' => $this->vehicle->id, 'plate' => $this->vehicle->plate, 'name' => $this->vehicle->make.' '.$this->vehicle->model, 'odometer_km' => $this->vehicle->odometer_km]),
            'driver' => $this->whenLoaded('driver', fn () => ['id' => $this->driver->id, 'name' => $this->driver->full_name]),
            'starts_at' => $this->starts_at->toIso8601String(),
            'ends_at' => $this->ends_at->toIso8601String(),
            'purpose' => $this->purpose,
            'destination' => $this->destination,
            'status' => $this->status,
            'start_km' => $this->start_km,
            'end_km' => $this->end_km,
            'driven_km' => $this->end_km !== null && $this->start_km !== null ? $this->end_km - $this->start_km : null,
            'protocols' => $this->whenLoaded('protocols', fn () => $this->protocols->map(fn ($p) => [
                'type' => $p->type, 'km' => $p->km, 'fuel_level' => $p->fuel_level, 'clean' => $p->clean,
                'damage_noted' => $p->damage_noted, 'notes' => $p->notes, 'recorded_at' => $p->recorded_at->toIso8601String(),
            ])),
            'events' => $this->whenLoaded('events', fn () => $this->events->map(fn ($e) => ['type' => $e->type, 'at' => $e->created_at?->toIso8601String(), 'actor' => $e->actor?->name])),
        ];
    }
}
