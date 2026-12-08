<?php

namespace App\Http\Resources;

use App\Domain\LicenceRules;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Licence data is personal data on a need-to-know basis: Controlling never receives it, not even
 * hidden in the payload. Only fleet staff and the driver themselves see it.
 */
class DriverResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $user = $request->user();
        $seesLicence = $user->role->seesLicenceData() || $this->user_id === $user->id;
        $licence = $this->relationLoaded('licence') ? $this->licence : null;

        return [
            'id' => $this->id,
            'personnel_no' => $this->personnel_no,
            'first_name' => $this->first_name,
            'last_name' => $this->last_name,
            'name' => $this->full_name,
            'email' => $this->when($seesLicence, $this->email),
            'phone' => $this->when($seesLicence, $this->phone),
            'status' => $this->status,
            'left_on' => $this->left_on?->toDateString(),
            'has_login' => $this->user_id !== null,
            'location' => $this->whenLoaded('location', fn () => $this->location ? ['id' => $this->location->id, 'name' => $this->location->name] : null),
            'cost_center' => $this->whenLoaded('costCenter', fn () => $this->costCenter ? ['id' => $this->costCenter->id, 'code' => $this->costCenter->code] : null),
            'licence' => $this->when($seesLicence && $licence !== null, fn () => [
                'document_type' => $licence->document_type,
                'issued_on' => $licence->issued_on->toDateString(),
                'expires_on' => $licence->expires_on?->toDateString(),
                'issuing_country' => $licence->issuing_country,
                'restrictions' => $licence->restrictions,
                'classes' => $licence->classes->map(fn ($c) => ['class' => $c->class, 'valid_until' => $c->valid_until?->toDateString()])->values(),
                'exchange_deadline' => LicenceRules::exchangeDeadline($licence->document_type, $licence->issued_on)?->toDateString(),
                'exchange_status' => LicenceRules::exchangeStatus($licence->document_type, $licence->issued_on, today()),
            ]),
            'check' => $this->when($seesLicence && $this->relationLoaded('licenceChecks'), function () {
                $open = $this->licenceChecks->firstWhere('status', 'open');
                $last = $this->licenceChecks->where('status', 'passed')->sortByDesc('performed_at')->first();

                return [
                    'next_due_on' => $open?->due_on->toDateString(),
                    'overdue' => $open ? $open->due_on->lt(today()) : false,
                    'last_passed_at' => $last?->performed_at?->toIso8601String(),
                ];
            }),
        ];
    }
}
