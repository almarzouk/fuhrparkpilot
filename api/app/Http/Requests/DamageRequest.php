<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class DamageRequest extends FormRequest
{
    public function rules(): array
    {
        $tenant = $this->user()->tenant_id;

        return [
            'vehicle_id' => ['required', Rule::exists('vehicles', 'id')->where('tenant_id', $tenant)],
            'driver_id' => ['nullable', Rule::exists('drivers', 'id')->where('tenant_id', $tenant)],
            'occurred_at' => ['required', 'date', 'before_or_equal:now'],
            'location_text' => ['nullable', 'string', 'max:255'],
            'description' => ['required', 'string', 'min:10', 'max:4000'],
            'severity' => ['required', Rule::in(['minor', 'medium', 'not_roadworthy'])],
            'third_party' => ['sometimes', 'boolean'],
            'photos' => ['sometimes', 'array', 'max:6'],
            'photos.*' => ['file', 'mimetypes:image/jpeg,image/png,image/webp', 'max:'.config('fuhrpark.upload_max_kb')],
        ];
    }
}
