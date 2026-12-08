<?php

namespace App\Http\Requests;

use App\Domain\LicenceRules;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class VehicleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->isStaff();
    }

    public function rules(): array
    {
        $id = $this->route('vehicle')?->id;
        $tenant = $this->user()->tenant_id;

        return [
            'plate' => ['required', 'string', 'max:15', 'regex:/^[A-ZÄÖÜ]{1,3}-[A-Z]{1,2} ?\d{1,4}[EH]?$/u',
                Rule::unique('vehicles')->where('tenant_id', $tenant)->ignore($id)],
            'make' => ['required', 'string', 'max:40'],
            'model' => ['required', 'string', 'max:60'],
            'vin' => ['nullable', 'string', 'size:17', 'regex:/^[A-HJ-NPR-Z0-9]{17}$/'],
            'vehicle_type' => ['required', Rule::in(['pkw', 'transporter', 'lkw'])],
            'usage_type' => ['required', Rule::in(['assigned', 'pool'])],
            'required_licence_class' => ['required', Rule::in(LicenceRules::CLASSES)],
            'fuel_type' => ['required', Rule::in(['diesel', 'benzin', 'elektro', 'hybrid'])],
            'first_registration' => ['nullable', 'date', 'before_or_equal:today'],
            'odometer_km' => [$id ? 'prohibited' : 'required', 'integer', 'min:0', 'max:2000000'],
            'location_id' => ['nullable', Rule::exists('locations', 'id')->where('tenant_id', $tenant)],
            'cost_center_id' => ['nullable', Rule::exists('cost_centers', 'id')->where('tenant_id', $tenant)],
            'status' => ['sometimes', Rule::in(['active', 'workshop', 'decommissioned'])],
            'notes' => ['nullable', 'string', 'max:2000'],
            'hu_due_on' => ['nullable', 'date'],
            'uvv_due_on' => ['nullable', 'date'],
        ];
    }

    public function messages(): array
    {
        return ['plate.regex' => 'Bitte ein deutsches Kennzeichen im Format „HH-AB 1234“ angeben.'];
    }
}
