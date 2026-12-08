<?php

namespace App\Http\Controllers\Api;

use App\Actions\AssignVehicle;
use App\Actions\RecordOdometer;
use App\Domain\Audit;
use App\Domain\Leasing;
use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Requests\VehicleRequest;
use App\Http\Resources\DeadlineResource;
use App\Http\Resources\VehicleResource;
use App\Models\Deadline;
use App\Models\Driver;
use App\Models\Vehicle;
use App\Models\VehicleAssignment;
use App\Models\VehicleDocument;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

class VehicleController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $q = Vehicle::with(['location', 'costCenter', 'activeAssignment.driver', 'deadlines' => fn ($d) => $d->where('status', 'open')]);
        if ($user->hasRole(Role::Fahrer)) {
            $driverId = $user->driver?->id ?? 0;
            $q->where(fn ($w) => $w->where('usage_type', 'pool')
                ->orWhereHas('assignments', fn ($a) => $a->where('driver_id', $driverId)->whereIn('status', ['active', 'pending_check'])));
        }
        $q->when($request->query('status'), fn ($q, $s) => $q->where('status', $s))
            ->when($request->query('usage_type'), fn ($q, $u) => $q->where('usage_type', $u))
            ->when($request->query('vehicle_type'), fn ($q, $t) => $q->where('vehicle_type', $t))
            ->when($request->query('location_id'), fn ($q, $l) => $q->where('location_id', $l));
        $this->search($q, $request->query('q'), ['plate', 'make', 'model', 'vin']);

        return $this->paginate($request, $q, VehicleResource::class, ['plate', 'make', 'odometer_km', 'first_registration', 'status'], 'plate');
    }

    public function store(VehicleRequest $request): JsonResponse
    {
        $data = $request->validated();
        $vehicle = DB::transaction(function () use ($data, $request) {
            $vehicle = Vehicle::create(collect($data)->except(['hu_due_on', 'uvv_due_on'])->all());
            $vehicle->odometerReadings()->create(['tenant_id' => $vehicle->tenant_id, 'km' => $vehicle->odometer_km, 'read_at' => now(), 'source' => 'manual', 'recorded_by' => $request->user()->id, 'note' => 'Erfassung']);
            foreach (['hu' => $data['hu_due_on'] ?? null, 'uvv' => $data['uvv_due_on'] ?? null] as $type => $due) {
                if ($due) {
                    $vehicle->deadlines()->create(['tenant_id' => $vehicle->tenant_id, 'type' => $type, 'due_on' => $due]);
                }
            }
            Audit::log('vehicle.created', $vehicle);

            return $vehicle;
        });

        return (new VehicleResource($vehicle->load('location', 'costCenter')))->response()->setStatusCode(201);
    }

    public function show(Vehicle $vehicle): JsonResponse
    {
        Gate::authorize('view', $vehicle);
        $vehicle->load(['location', 'costCenter', 'activeAssignment.driver', 'deadlines' => fn ($d) => $d->where('status', 'open')]);
        $data = (new VehicleResource($vehicle))->additional(['detailed' => true])->resolve(request());
        $data['leasing'] = null;
        if (request()->user()->hasRole(Role::Admin, Role::Disponent, Role::Controlling) && $vehicle->leasingContract) {
            $c = $vehicle->leasingContract;
            $data['leasing'] = [
                'lessor' => $c->lessor, 'contract_no' => $c->contract_no, 'start_date' => $c->start_date->toDateString(),
                'end_date' => $c->end_date->toDateString(), 'start_km' => $c->start_km, 'included_km' => $c->included_km,
                'monthly_rate_cents' => $c->monthly_rate_cents, 'extra_km_cents' => $c->extra_km_cents,
                'forecast' => Leasing::forecast($c, $vehicle->odometer_km),
            ];
        }

        return response()->json(['data' => $data]);
    }

    public function update(VehicleRequest $request, Vehicle $vehicle): JsonResponse
    {
        $data = collect($request->validated())->except(['hu_due_on', 'uvv_due_on'])->all();
        $vehicle->fill($data);
        $changes = $vehicle->getDirty();
        $vehicle->save();
        Audit::log('vehicle.updated', $vehicle, $changes);

        return (new VehicleResource($vehicle->load('location', 'costCenter')))->response();
    }

    public function destroy(Vehicle $vehicle): JsonResponse
    {
        Gate::authorize('delete', Vehicle::class);
        abort_if($vehicle->assignments()->where('status', 'active')->exists(), 409, 'Das Fahrzeug ist noch einem Fahrer zugeordnet.');
        $vehicle->update(['status' => 'decommissioned']);
        Audit::log('vehicle.decommissioned', $vehicle);

        return response()->json(null, 204);
    }

    public function odometer(Vehicle $vehicle): JsonResponse
    {
        Gate::authorize('view', $vehicle);

        return response()->json(['data' => $vehicle->odometerReadings()->with('recorder:id,name')->orderByDesc('read_at')->limit(100)->get()
            ->map(fn ($r) => ['id' => $r->id, 'km' => $r->km, 'read_at' => $r->read_at->toIso8601String(), 'source' => $r->source, 'note' => $r->note, 'by' => $r->recorder?->name])]);
    }

    public function storeOdometer(Request $request, Vehicle $vehicle): JsonResponse
    {
        Gate::authorize('view', $vehicle);
        $data = $request->validate([
            'km' => ['required', 'integer', 'min:0', 'max:2000000'],
            'correction' => ['sometimes', 'boolean'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);
        $reading = RecordOdometer::handle($vehicle, $data['km'], ($data['correction'] ?? false) ? 'correction' : 'manual', $request->user(), $data['note'] ?? null);

        return response()->json(['data' => ['id' => $reading->id, 'km' => $reading->km]], 201);
    }

    public function assignments(Vehicle $vehicle): JsonResponse
    {
        Gate::authorize('view', $vehicle);

        return response()->json(['data' => $vehicle->assignments()->with('driver')->orderByDesc('starts_on')->get()->map(fn (VehicleAssignment $a) => [
            'id' => $a->id, 'status' => $a->status, 'starts_on' => $a->starts_on->toDateString(), 'ends_on' => $a->ends_on?->toDateString(),
            'driver' => ['id' => $a->driver->id, 'name' => $a->driver->full_name],
        ])]);
    }

    public function assign(Request $request, Vehicle $vehicle): JsonResponse
    {
        Gate::authorize('manage', Vehicle::class);
        $data = $request->validate([
            'driver_id' => ['required', Rule::exists('drivers', 'id')->where('tenant_id', $request->user()->tenant_id)],
            'starts_on' => ['required', 'date', 'after_or_equal:today'],
        ]);
        $a = AssignVehicle::handle($vehicle, Driver::findOrFail($data['driver_id']), CarbonImmutable::parse($data['starts_on']), $request->user());

        return response()->json(['data' => ['id' => $a->id, 'status' => $a->status]], 201);
    }

    public function endAssignment(Request $request, VehicleAssignment $assignment): JsonResponse
    {
        Gate::authorize('manage', Vehicle::class);
        $data = $request->validate(['ends_on' => ['required', 'date'], 'km' => ['nullable', 'integer', 'min:0']]);
        $a = AssignVehicle::end($assignment, CarbonImmutable::parse($data['ends_on']), $data['km'] ?? null, $request->user());

        return response()->json(['data' => ['id' => $a->id, 'status' => $a->status]]);
    }

    public function costs(Request $request, Vehicle $vehicle): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::Admin, Role::Disponent, Role::Controlling), 403);
        $from = CarbonImmutable::parse($request->query('from', today()->subYear()->toDateString()));
        $entries = $vehicle->costEntries()->where('booked_on', '>=', $from)->orderByDesc('booked_on')->get();
        $km = (int) $vehicle->odometerReadings()->where('read_at', '>=', $from)->max('km') - (int) ($vehicle->odometerReadings()->where('read_at', '<', $from)->max('km') ?? $vehicle->odometerReadings()->min('km'));
        $total = (int) $entries->sum('amount_cents');

        return response()->json(['data' => [
            'from' => $from->toDateString(),
            'total_cents' => $total,
            'km' => max(0, $km),
            'cents_per_km' => $km > 0 ? round($total / $km, 1) : null,
            'by_category' => $entries->groupBy('category')->map(fn ($g) => (int) $g->sum('amount_cents')),
            'entries' => $entries->take(100)->map(fn ($e) => ['id' => $e->id, 'category' => $e->category, 'amount_cents' => $e->amount_cents, 'booked_on' => $e->booked_on->toDateString(), 'description' => $e->description])->values(),
        ]]);
    }

    public function tyres(Vehicle $vehicle): JsonResponse
    {
        Gate::authorize('view', $vehicle);

        return response()->json(['data' => $vehicle->tyreSets()->orderByDesc('mounted')->get()]);
    }

    public function storeTyres(Request $request, Vehicle $vehicle): JsonResponse
    {
        Gate::authorize('manage', Vehicle::class);
        $data = $request->validate([
            'season' => ['required', Rule::in(['sommer', 'winter', 'ganzjahr'])],
            'size' => ['required', 'string', 'max:30'],
            'dot' => ['nullable', 'regex:/^\d{4}$/'],
            'tread_mm' => ['nullable', 'numeric', 'between:0,12'],
            'mounted' => ['sometimes', 'boolean'],
            'storage_location' => ['nullable', 'string', 'max:120'],
        ]);
        $set = DB::transaction(function () use ($vehicle, $data) {
            if ($data['mounted'] ?? false) {
                $vehicle->tyreSets()->update(['mounted' => false]);
            }

            return $vehicle->tyreSets()->create([...$data, 'tenant_id' => $vehicle->tenant_id]);
        });

        return response()->json(['data' => $set], 201);
    }

    public function insurance(Vehicle $vehicle): JsonResponse
    {
        abort_unless(request()->user()->hasRole(Role::Admin, Role::Disponent, Role::Controlling), 403);

        return response()->json(['data' => $vehicle->insurancePolicies()->orderByDesc('valid_until')->get()]);
    }

    public function deadlines(Vehicle $vehicle): JsonResponse
    {
        Gate::authorize('view', $vehicle);

        return response()->json(['data' => DeadlineResource::collection($vehicle->deadlines()->orderByDesc('due_on')->limit(50)->get())]);
    }

    public function documents(Vehicle $vehicle): JsonResponse
    {
        abort_unless(request()->user()->hasRole(Role::Admin, Role::Disponent, Role::Controlling, Role::Pruefer), 403);

        return response()->json(['data' => $vehicle->documents()->orderByDesc('id')->get()->map(fn (VehicleDocument $d) => [
            'id' => $d->id, 'type' => $d->type, 'title' => $d->title, 'size' => $d->size, 'created_at' => $d->created_at?->toIso8601String(),
            'url' => $d->path ? URL::temporarySignedRoute('files.vehicle-document', now()->addMinutes(10), ['document' => $d->id], absolute: false) : null,
        ])]);
    }

    public function storeDocument(Request $request, Vehicle $vehicle): JsonResponse
    {
        Gate::authorize('manage', Vehicle::class);
        $data = $request->validate([
            'type' => ['required', Rule::in(['zulassung', 'leasing', 'versicherung', 'gutachten', 'sonstiges'])],
            'title' => ['required', 'string', 'max:120'],
            'file' => ['required', 'file', 'mimetypes:application/pdf,image/jpeg,image/png', 'max:'.config('fuhrpark.upload_max_kb')],
        ]);
        $file = $request->file('file');
        $path = $file->store("tenant-{$vehicle->tenant_id}/vehicles/{$vehicle->id}", 'local');
        $doc = $vehicle->documents()->create([
            'tenant_id' => $vehicle->tenant_id, 'type' => $data['type'], 'title' => $data['title'], 'path' => $path,
            'mime' => $file->getMimeType(), 'size' => $file->getSize(), 'uploaded_by' => $request->user()->id,
        ]);
        Audit::log('vehicle.document_uploaded', $doc);

        return response()->json(['data' => ['id' => $doc->id]], 201);
    }

    /** Signed, short-lived download; the route also checks the tenant via the scoped model binding. */
    public function downloadDocument(Request $request, VehicleDocument $document): StreamedResponse
    {
        abort_unless($request->user()->hasRole(Role::Admin, Role::Disponent, Role::Controlling, Role::Pruefer), 403);
        abort_unless($document->path && Storage::disk('local')->exists($document->path), 404);

        return Storage::disk('local')->response($document->path, basename($document->title), ['Content-Type' => $document->mime, 'X-Content-Type-Options' => 'nosniff']);
    }

    public function storeDeadline(Request $request, Vehicle $vehicle): JsonResponse
    {
        Gate::authorize('manage', Vehicle::class);
        $data = $request->validate([
            'type' => ['required', Rule::in(['hu', 'uvv', 'service', 'tyres', 'leasing_end', 'insurance'])],
            'due_on' => ['required', 'date'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);
        $d = Deadline::create([...$data, 'vehicle_id' => $vehicle->id]);
        Audit::log('deadline.created', $d);

        return response()->json(['data' => ['id' => $d->id]], 201);
    }
}
