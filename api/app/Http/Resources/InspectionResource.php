<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class InspectionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'vehicle' => $this->whenLoaded('vehicle', fn () => ['id' => $this->vehicle->id, 'plate' => $this->vehicle->plate, 'name' => $this->vehicle->make.' '.$this->vehicle->model, 'vehicle_type' => $this->vehicle->vehicle_type, 'odometer_km' => $this->vehicle->odometer_km]),
            'template' => $this->whenLoaded('template', fn () => [
                'id' => $this->template->id,
                'name' => $this->template->name,
                'items' => $this->template->relationLoaded('items') ? $this->template->items->map(fn ($i) => ['id' => $i->id, 'category' => $i->category, 'label' => $i->label]) : null,
            ]),
            'inspector' => $this->whenLoaded('inspector', fn () => $this->inspector ? ['id' => $this->inspector->id, 'name' => $this->inspector->name] : null),
            'scheduled_on' => $this->scheduled_on->toDateString(),
            'performed_at' => $this->performed_at?->toIso8601String(),
            'status' => $this->status,
            'odometer_km' => $this->odometer_km,
            'notes' => $this->notes,
            'next_due_on' => $this->next_due_on?->toDateString(),
            'findings' => $this->whenLoaded('findings', fn () => $this->findings->map(fn ($f) => ['label' => $f->label, 'result' => $f->result, 'note' => $f->note])),
        ];
    }
}
