<?php

namespace App\Http\Requests;

use App\Enums\Role;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class BookingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->hasRole(Role::Admin, Role::Disponent, Role::Fahrer);
    }

    public function rules(): array
    {
        $tenant = $this->user()->tenant_id;

        return [
            'vehicle_id' => ['required', Rule::exists('vehicles', 'id')->where('tenant_id', $tenant)],
            // Drivers always book for themselves; staff may book for any driver.
            'driver_id' => [$this->user()->isStaff() ? 'required' : 'prohibited', Rule::exists('drivers', 'id')->where('tenant_id', $tenant)],
            'starts_at' => ['required', 'date'],
            'ends_at' => ['required', 'date', 'after:starts_at'],
            'purpose' => ['required', 'string', 'max:255'],
            'destination' => ['nullable', 'string', 'max:255'],
        ];
    }
}
