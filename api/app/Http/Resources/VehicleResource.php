<?php

namespace App\Http\Resources;

use App\Domain\VehicleAvailability;
use App\Enums\Role;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class VehicleResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $detailed = $this->additional['detailed'] ?? false;

        return [
            'id' => $this->id,
            'plate' => $this->plate,
            'make' => $this->make,
            'model' => $this->model,
            'vin' => $this->when($request->user()->isStaff() || $request->user()->hasRole(Role::Pruefer), $this->vin),
            'vehicle_type' => $this->vehicle_type,
            'usage_type' => $this->usage_type,
            'required_licence_class' => $this->required_licence_class,
            'fuel_type' => $this->fuel_type,
            'first_registration' => $this->first_registration?->toDateString(),
            'odometer_km' => $this->odometer_km,
            'status' => $this->status,
            'notes' => $this->when($detailed, $this->notes),
            'location' => $this->whenLoaded('location', fn () => $this->location ? ['id' => $this->location->id, 'name' => $this->location->name] : null),
            'cost_center' => $this->whenLoaded('costCenter', fn () => $this->costCenter ? ['id' => $this->costCenter->id, 'code' => $this->costCenter->code, 'name' => $this->costCenter->name] : null),
            'driver' => $this->whenLoaded('activeAssignment', fn () => $this->activeAssignment?->driver ? [
                'id' => $this->activeAssignment->driver->id,
                'name' => $this->activeAssignment->driver->full_name,
            ] : null),
            'next_deadline' => $this->whenLoaded('deadlines', function () {
                $d = $this->deadlines->where('status', 'open')->sortBy('due_on')->first();

                return $d ? ['type' => $d->type, 'due_on' => $d->due_on->toDateString()] : null;
            }),
            'blockers' => $this->when($detailed || ($this->additional['with_blockers'] ?? false), fn () => VehicleAvailability::blockers($this->resource)),
        ];
    }
}
