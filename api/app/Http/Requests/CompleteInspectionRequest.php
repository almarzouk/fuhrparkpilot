<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CompleteInspectionRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'findings' => ['required', 'array', 'min:1', 'max:100'],
            'findings.*.item_id' => ['nullable', 'integer'],
            'findings.*.label' => ['required', 'string', 'max:255'],
            'findings.*.result' => ['required', Rule::in(['ok', 'defect', 'severe'])],
            'findings.*.note' => ['nullable', 'string', 'max:255', 'required_if:findings.*.result,severe'],
            'odometer_km' => ['nullable', 'integer', 'min:0'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ];
    }
}
