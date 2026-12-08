<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class LicenceCheckResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'driver' => $this->whenLoaded('driver', fn () => ['id' => $this->driver->id, 'name' => $this->driver->full_name, 'personnel_no' => $this->driver->personnel_no, 'location' => $this->driver->location?->name]),
            'due_on' => $this->due_on->toDateString(),
            'status' => $this->status,
            'overdue' => $this->isOverdue(),
            'reason' => $this->reason,
            'performed_at' => $this->performed_at?->toIso8601String(),
            'performed_by' => $this->whenLoaded('performer', fn () => $this->performer?->name),
            'original_seen' => $this->original_seen,
            'classes_seen' => $this->classes_seen,
            'expires_on_seen' => $this->expires_on_seen?->toDateString(),
            'restrictions_seen' => $this->restrictions_seen,
            'note' => $this->note,
            'reminded_at' => $this->reminded_at?->toIso8601String(),
            'escalated_at' => $this->escalated_at?->toIso8601String(),
            'events' => $this->whenLoaded('events', fn () => $this->events->map(fn ($e) => ['type' => $e->type, 'at' => $e->created_at?->toIso8601String(), 'actor' => $e->actor?->name])),
        ];
    }
}
