<?php

namespace App\Http\Controllers\Api;

use App\Actions\LicenceCheckActions;
use App\Http\Controllers\Controller;
use App\Http\Requests\CompleteLicenceCheckRequest;
use App\Http\Resources\LicenceCheckResource;
use App\Models\Driver;
use App\Models\LicenceCheck;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Admin and Disponent only (route middleware). */
class LicenceCheckController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $q = LicenceCheck::with(['driver.location', 'performer'])
            ->whereHas('driver', fn ($d) => $d->where('status', 'active'));
        match ($request->query('filter', 'open')) {
            'overdue' => $q->where('status', 'open')->whereDate('due_on', '<', today()),
            'due' => $q->where('status', 'open')->whereDate('due_on', '<=', today()->addDays(14)),
            'done' => $q->whereIn('status', ['passed', 'failed']),
            'all' => $q,
            default => $q->where('status', 'open'),
        };
        if ($term = $request->query('q')) {
            $q->whereHas('driver', fn ($d) => $this->search($d, $term, ['first_name', 'last_name', 'personnel_no']));
        }

        return $this->paginate($request, $q, LicenceCheckResource::class, ['due_on', 'performed_at'], $request->query('filter') === 'done' ? '-performed_at' : 'due_on');
    }

    public function show(LicenceCheck $licenceCheck): JsonResponse
    {
        $licenceCheck->load(['driver.licence.classes', 'driver.location', 'performer', 'events.actor']);
        $data = (new LicenceCheckResource($licenceCheck))->resolve(request());
        $l = $licenceCheck->driver->licence;
        $data['licence_on_file'] = $l ? [
            'document_type' => $l->document_type, 'issued_on' => $l->issued_on->toDateString(), 'expires_on' => $l->expires_on?->toDateString(),
            'restrictions' => $l->restrictions, 'classes' => $l->classes->pluck('class'),
        ] : null;
        $data['self_check'] = $licenceCheck->driver->user_id === request()->user()->id;

        return response()->json(['data' => $data]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'driver_id' => ['required', Rule::exists('drivers', 'id')->where('tenant_id', $request->user()->tenant_id)],
            'due_on' => ['required', 'date', 'after_or_equal:today'],
        ]);
        $check = LicenceCheckActions::open(Driver::findOrFail($data['driver_id']), CarbonImmutable::parse($data['due_on']), 'manual', $request->user());

        return response()->json(['data' => ['id' => $check->id]], 201);
    }

    public function complete(CompleteLicenceCheckRequest $request, LicenceCheck $licenceCheck): JsonResponse
    {
        $check = LicenceCheckActions::complete($licenceCheck, $request->user(), $request->validated());

        return (new LicenceCheckResource($check->load('driver', 'performer')))->response();
    }
}
