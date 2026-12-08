<?php

namespace App\Http\Requests;

use App\Domain\LicenceRules;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CompleteLicenceCheckRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->isStaff();
    }

    public function rules(): array
    {
        return [
            'original_seen' => ['required', 'boolean'],
            'result' => ['required', Rule::in(['passed', 'failed'])],
            'classes_seen' => ['required', 'array', 'min:1'],
            'classes_seen.*' => [Rule::in(LicenceRules::CLASSES), 'distinct'],
            'expires_on_seen' => ['nullable', 'date'],
            'restrictions_seen' => ['nullable', 'string', 'max:60'],
            'note' => ['nullable', 'string', 'max:255', 'required_if:result,failed'],
        ];
    }

    public function messages(): array
    {
        return ['note.required_if' => 'Bitte begründen Sie ein negatives Prüfergebnis.'];
    }
}
