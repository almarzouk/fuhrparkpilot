<?php

namespace App\Http\Controllers\Api;

use App\Actions\AssignVehicle;
use App\Actions\LicenceCheckActions;
use App\Actions\Settings;
use App\Domain\Anonymizer;
use App\Domain\Audit;
use App\Domain\DomainException;
use App\Domain\LicenceRules;
use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Requests\DriverRequest;
use App\Http\Resources\DriverResource;
use App\Http\Resources\LicenceCheckResource;
use App\Models\Damage;
use App\Models\Driver;
use App\Models\VehicleAssignment;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class DriverController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::Admin, Role::Disponent, Role::Controlling), 403);
        $q = Driver::with(['location', 'costCenter', 'licence.classes', 'licenceChecks' => fn ($c) => $c->whereIn('status', ['open', 'passed'])])
            ->when($request->query('status', 'active'), fn ($q, $s) => $s === 'all' ? $q : $q->where('status', $s))
            ->when($request->query('location_id'), fn ($q, $l) => $q->where('location_id', $l));
        if ($request->query('check') === 'overdue' && $request->user()->role->seesLicenceData()) {
            $q->whereHas('licenceChecks', fn ($c) => $c->where('status', 'open')->whereDate('due_on', '<', today()));
        }
        $this->search($q, $request->query('q'), ['first_name', 'last_name', 'personnel_no']);

        return $this->paginate($request, $q, DriverResource::class, ['last_name', 'personnel_no'], 'last_name');
    }

    public function store(DriverRequest $request): JsonResponse
    {
        $data = $request->validated();
        $driver = DB::transaction(function () use ($data, $request) {
            $driver = Driver::create([...collect($data)->except('licence')->all(), 'status' => 'active']);
            $this->saveLicence($driver, $data['licence']);
            // Every new driver needs a check before the first handover.
            LicenceCheckActions::open($driver, CarbonImmutable::today(), 'first_handover', $request->user());
            Audit::log('driver.created', $driver);

            return $driver;
        });

        return (new DriverResource($driver->load('licence.classes', 'licenceChecks')))->response()->setStatusCode(201);
    }

    public function show(Driver $driver): JsonResponse
    {
        Gate::authorize('view', $driver);
        $driver->load(['location', 'costCenter', 'licence.classes', 'licenceChecks']);
        $data = (new DriverResource($driver))->resolve(request());
        $user = request()->user();
        if ($user->role->seesLicenceData() || $driver->user_id === $user->id) {
            $data['blockers'] = LicenceRules::blockers($driver, null, Settings::for($driver->tenant_id));
            $data['checks'] = LicenceCheckResource::collection($driver->licenceChecks()->with('performer')->orderByDesc('due_on')->limit(20)->get())->resolve(request());
        }
        $data['assignments'] = $driver->assignments()->with('vehicle')->orderByDesc('starts_on')->get()->map(fn (VehicleAssignment $a) => [
            'id' => $a->id, 'status' => $a->status, 'starts_on' => $a->starts_on->toDateString(), 'ends_on' => $a->ends_on?->toDateString(),
            'vehicle' => ['id' => $a->vehicle->id, 'plate' => $a->vehicle->plate, 'name' => $a->vehicle->make.' '.$a->vehicle->model],
        ]);

        return response()->json(['data' => $data]);
    }

    public function update(DriverRequest $request, Driver $driver): JsonResponse
    {
        $data = $request->validated();
        DB::transaction(function () use ($driver, $data) {
            $driver->update(collect($data)->except('licence')->all());
            if (isset($data['licence'])) {
                $this->saveLicence($driver, $data['licence']);
            }
            Audit::log('driver.updated', $driver);
        });

        return (new DriverResource($driver->fresh(['licence.classes', 'licenceChecks'])))->response();
    }

    /** Offboarding: end all assignments, cancel future bookings, retain data until the retention period ends. */
    public function offboard(Request $request, Driver $driver): JsonResponse
    {
        Gate::authorize('administer', Driver::class);
        $data = $request->validate(['left_on' => ['required', 'date']]);
        if ($driver->status !== 'active') {
            throw new DomainException('driver_inactive', 'Der Fahrer ist bereits ausgeschieden.', status: 409);
        }
        DB::transaction(function () use ($driver, $data, $request) {
            foreach ($driver->assignments()->whereIn('status', ['active', 'pending_check'])->get() as $a) {
                AssignVehicle::end($a, CarbonImmutable::parse($data['left_on']), null, $request->user());
            }
            $driver->bookings()->whereIn('status', ['requested', 'confirmed'])->update(['status' => 'cancelled']);
            $driver->licenceChecks()->where('status', 'open')->delete();
            $driver->update(['status' => 'left', 'left_on' => $data['left_on']]);
            $driver->user?->update(['is_active' => false]);
            Audit::log('driver.offboarded', $driver);
        });

        return response()->json(['data' => ['status' => 'left']]);
    }

    /** DSGVO Art. 15: everything stored about the driver as JSON. */
    public function export(Request $request, Driver $driver): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::Admin) || $driver->user_id === $request->user()->id, 403);
        $driver->load(['licence.classes', 'licenceChecks', 'assignments.vehicle', 'bookings.vehicle', 'location', 'costCenter']);
        Audit::log('driver.data_export', $driver);

        return response()->json([
            'exported_at' => now()->toIso8601String(),
            'legal_basis' => '§ 26 BDSG, Art. 6 Abs. 1 lit. c DSGVO (Halterpflichten nach § 21 StVG)',
            'driver' => $driver->only(['personnel_no', 'first_name', 'last_name', 'email', 'phone', 'status', 'left_on', 'created_at']),
            'location' => $driver->location?->name,
            'licence' => $driver->licence ? [
                ...$driver->licence->only(['document_type', 'issued_on', 'expires_on', 'issuing_country', 'restrictions']),
                'classes' => $driver->licence->classes->map->only(['class', 'valid_until']),
            ] : null,
            'licence_checks' => $driver->licenceChecks->map->only(['due_on', 'status', 'performed_at', 'original_seen', 'classes_seen', 'note']),
            'assignments' => $driver->assignments->map(fn ($a) => ['vehicle' => $a->vehicle->plate, 'starts_on' => $a->starts_on, 'ends_on' => $a->ends_on, 'status' => $a->status]),
            'bookings' => $driver->bookings->map(fn ($b) => ['vehicle' => $b->vehicle->plate, 'starts_at' => $b->starts_at, 'ends_at' => $b->ends_at, 'purpose' => $b->purpose, 'status' => $b->status]),
            'damages' => Damage::where('driver_id', $driver->id)->get()->map->only(['occurred_at', 'description', 'severity', 'status']),
        ]);
    }

    /** DSGVO Art. 17 after the retention period: personal fields are removed, statistics remain. */
    public function anonymize(Request $request, Driver $driver): JsonResponse
    {
        Gate::authorize('administer', Driver::class);
        if ($driver->status !== 'left') {
            throw new DomainException('driver_active', 'Nur ausgeschiedene Fahrer können anonymisiert werden.', status: 409);
        }
        Anonymizer::driver($driver);
        Audit::log('driver.anonymized', $driver);

        return response()->json(['data' => ['status' => 'anonymized']]);
    }

    private function saveLicence(Driver $driver, array $l): void
    {
        $licence = $driver->licence()->updateOrCreate(['driver_id' => $driver->id], [
            'tenant_id' => $driver->tenant_id,
            'document_type' => $l['document_type'],
            'issued_on' => $l['issued_on'],
            'expires_on' => $l['expires_on'] ?? null,
            'issuing_country' => strtoupper($l['issuing_country'] ?? 'DE'),
            'restrictions' => $l['restrictions'] ?? null,
        ]);
        $licence->classes()->delete();
        foreach ($l['classes'] as $c) {
            $licence->classes()->create(['class' => $c['class'], 'valid_until' => $c['valid_until'] ?? null]);
        }
    }
}
