<?php

namespace App\Http\Controllers\Api;

use App\Actions\DamageActions;
use App\Domain\Audit;
use App\Domain\DomainException;
use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Requests\DamageRequest;
use App\Http\Resources\DamageResource;
use App\Http\Resources\RepairOrderResource;
use App\Models\Damage;
use App\Models\DamagePhoto;
use App\Models\RepairOrder;
use App\Models\Vehicle;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

class DamageController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $q = Damage::with(['vehicle', 'driver'])
            ->when($request->query('status'), fn ($q, $s) => $s === 'open' ? $q->whereNotIn('status', ['repaired', 'closed']) : $q->where('status', $s))
            ->when($request->query('severity'), fn ($q, $s) => $q->where('severity', $s))
            ->when($request->query('vehicle_id'), fn ($q, $v) => $q->where('vehicle_id', $v));
        if ($user->hasRole(Role::Fahrer)) {
            $q->where(fn ($w) => $w->where('reported_by', $user->id)->orWhere('driver_id', $user->driver?->id ?? 0));
        } elseif ($user->hasRole(Role::Pruefer)) {
            $q->whereHas('repairOrders', fn ($r) => $r->where('assigned_to', $user->id));
        }

        return $this->paginate($request, $q, DamageResource::class, ['occurred_at', 'status', 'severity'], '-occurred_at');
    }

    public function store(DamageRequest $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validated();
        $vehicle = Vehicle::findOrFail($data['vehicle_id']);
        Gate::authorize('view', $vehicle);
        if ($user->hasRole(Role::Fahrer)) {
            $data['driver_id'] = $user->driver?->id; // drivers report for themselves
        } elseif (! $user->isStaff()) {
            throw new DomainException('forbidden', 'Schäden melden Fahrer, Disposition und Fuhrparkleitung.', status: 403);
        }

        $damage = DB::transaction(function () use ($data, $vehicle, $user, $request) {
            $damage = Damage::create([
                'vehicle_id' => $vehicle->id,
                'driver_id' => $data['driver_id'] ?? null,
                'reported_by' => $user->id,
                'occurred_at' => $data['occurred_at'],
                'location_text' => $data['location_text'] ?? null,
                'description' => $data['description'],
                'severity' => $data['severity'],
                'third_party' => $data['third_party'] ?? false,
                'status' => 'reported',
            ]);
            $damage->events()->create(['tenant_id' => $damage->tenant_id, 'type' => 'reported', 'to_status' => 'reported', 'actor_id' => $user->id, 'created_at' => now()]);
            foreach ($request->file('photos', []) as $photo) {
                $path = $photo->store("tenant-{$damage->tenant_id}/damages/{$damage->id}", 'local');
                $damage->photos()->create(['tenant_id' => $damage->tenant_id, 'path' => $path, 'mime' => $photo->getMimeType(), 'size' => $photo->getSize()]);
            }
            Audit::log('damage.reported', $damage);

            return $damage;
        });

        return (new DamageResource($damage->load('vehicle', 'driver', 'photos')))->response()->setStatusCode(201);
    }

    public function show(Damage $damage): JsonResponse
    {
        Gate::authorize('view', $damage);

        return response()->json(['data' => new DamageResource($damage->load(['vehicle', 'driver', 'reporter', 'photos', 'events.actor', 'repairOrders.assignee']))]);
    }

    public function update(Request $request, Damage $damage): JsonResponse
    {
        Gate::authorize('manage', Damage::class);
        $data = $request->validate([
            'severity' => ['sometimes', Rule::in(['minor', 'medium', 'not_roadworthy'])],
            'insurance_ref' => ['nullable', 'string', 'max:40'],
            'third_party' => ['sometimes', 'boolean'],
        ]);
        $damage->update($data);
        Audit::log('damage.updated', $damage, $data);

        return response()->json(['data' => new DamageResource($damage->load('vehicle', 'driver'))]);
    }

    public function transition(Request $request, Damage $damage): JsonResponse
    {
        Gate::authorize('manage', Damage::class);
        $data = $request->validate(['status' => ['required', 'string'], 'note' => ['nullable', 'string', 'max:255']]);
        DamageActions::transition($damage, $data['status'], $request->user(), $data['note'] ?? null);

        return response()->json(['data' => new DamageResource($damage->fresh(['vehicle', 'driver', 'events.actor', 'repairOrders']))]);
    }

    public function storeRepairOrder(Request $request, Damage $damage): JsonResponse
    {
        Gate::authorize('manage', Damage::class);
        $data = $request->validate([
            'workshop_name' => ['required', 'string', 'max:120'],
            'description' => ['required', 'string', 'max:2000'],
            'assigned_to' => ['nullable', Rule::exists('users', 'id')->where('tenant_id', $request->user()->tenant_id)->where('role', 'pruefer')],
            'estimated_cost_cents' => ['nullable', 'integer', 'min:0', 'max:100000000'],
        ]);
        $order = DamageActions::createRepairOrder($damage, $data, $request->user());

        return (new RepairOrderResource($order))->response()->setStatusCode(201);
    }

    public function photo(Request $request, DamagePhoto $photo): StreamedResponse
    {
        Gate::authorize('view', $photo->damage);
        abort_unless(Storage::disk('local')->exists($photo->path), 404);

        return Storage::disk('local')->response($photo->path, null, ['Content-Type' => $photo->mime, 'X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, max-age=600']);
    }

    public function repairOrders(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless($user->hasRole(Role::Admin, Role::Disponent, Role::Controlling, Role::Pruefer), 403);
        $q = RepairOrder::with(['vehicle', 'assignee'])
            ->when($user->hasRole(Role::Pruefer), fn ($q) => $q->where('assigned_to', $user->id))
            ->when($request->query('status'), fn ($q, $s) => $q->where('status', $s));

        return $this->paginate($request, $q, RepairOrderResource::class, ['created_at', 'status'], '-created_at');
    }

    public function updateRepairOrder(Request $request, RepairOrder $repairOrder): JsonResponse
    {
        Gate::authorize('work', $repairOrder);
        $data = $request->validate([
            'status' => ['sometimes', Rule::in(['open', 'in_progress'])],
            'estimated_cost_cents' => ['sometimes', 'nullable', 'integer', 'min:0'],
            'final_cost_cents' => ['sometimes', 'integer', 'min:0', 'max:100000000'],
        ]);
        abort_if($repairOrder->status === 'done' && isset($data['status']), 409, 'Der Auftrag ist abgeschlossen.');
        if (array_key_exists('final_cost_cents', $data)) {
            if (! $request->user()->isStaff()) {
                throw new DomainException('cost_forbidden', 'Kosten erfassen nur Fuhrparkleitung und Disposition.', status: 403);
            }
            DamageActions::setCost($repairOrder, $data['final_cost_cents'], $request->user());
            unset($data['final_cost_cents']);
        }
        $repairOrder->update($data);

        return response()->json(['data' => new RepairOrderResource($repairOrder->load('vehicle', 'assignee'))]);
    }

    public function completeRepairOrder(Request $request, RepairOrder $repairOrder): JsonResponse
    {
        Gate::authorize('work', $repairOrder);
        $data = $request->validate([
            'final_cost_cents' => ['nullable', 'integer', 'min:0', 'max:100000000'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);
        $order = DamageActions::completeRepairOrder($repairOrder, $request->user(), $data['final_cost_cents'] ?? null, $data['note'] ?? null);

        return response()->json(['data' => new RepairOrderResource($order->load('vehicle', 'assignee'))]);
    }
}
