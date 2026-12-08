<?php

namespace App\Http\Requests;

use App\Domain\LicenceRules;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class DriverRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->isStaff();
    }

    public function rules(): array
    {
        $id = $this->route('driver')?->id;
        $tenant = $this->user()->tenant_id;
        $creating = $id === null;

        return [
            'personnel_no' => ['required', 'string', 'max:20', Rule::unique('drivers')->where('tenant_id', $tenant)->ignore($id)],
            'first_name' => ['required', 'string', 'max:60'],
            'last_name' => ['required', 'string', 'max:60'],
            'email' => ['nullable', 'email:rfc', 'max:120'],
            'phone' => ['nullable', 'string', 'max:40'],
            'location_id' => ['nullable', Rule::exists('locations', 'id')->where('tenant_id', $tenant)],
            'cost_center_id' => ['nullable', Rule::exists('cost_centers', 'id')->where('tenant_id', $tenant)],
            'licence' => [$creating ? 'required' : 'sometimes', 'array'],
            'licence.document_type' => ['required_with:licence', Rule::in(['card', 'paper'])],
            'licence.issued_on' => ['required_with:licence', 'date', 'before_or_equal:today'],
            'licence.expires_on' => ['nullable', 'date'],
            'licence.issuing_country' => ['nullable', 'string', 'size:2'],
            'licence.restrictions' => ['nullable', 'string', 'max:60'],
            'licence.classes' => ['required_with:licence', 'array', 'min:1'],
            'licence.classes.*.class' => ['required', Rule::in(LicenceRules::CLASSES), 'distinct'],
            'licence.classes.*.valid_until' => ['nullable', 'date'],
        ];
    }
}
