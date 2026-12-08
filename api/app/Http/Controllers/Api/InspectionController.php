<?php

namespace App\Http\Controllers\Api;

use App\Actions\CompleteInspection;
use App\Domain\Audit;
use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Requests\CompleteInspectionRequest;
use App\Http\Resources\InspectionResource;
use App\Models\Inspection;
use App\Models\InspectionTemplate;
use App\Models\User;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class InspectionController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless($user->hasRole(Role::Admin, Role::Disponent, Role::Controlling, Role::Pruefer), 403);
        $q = Inspection::with(['vehicle', 'inspector', 'template'])
            ->when($user->hasRole(Role::Pruefer), fn ($q) => $q->where('inspector_id', $user->id))
            ->when($request->query('status'), fn ($q, $s) => $s === 'done' ? $q->where('status', '!=', 'scheduled') : $q->where('status', $s))
            ->when($request->query('vehicle_id'), fn ($q, $v) => $q->where('vehicle_id', $v));

        return $this->paginate($request, $q, InspectionResource::class, ['scheduled_on', 'performed_at'], $request->query('status') === 'scheduled' ? 'scheduled_on' : '-scheduled_on');
    }

    public function templates(): JsonResponse
    {
        return response()->json(['data' => InspectionTemplate::with('items')->get()->map(fn ($t) => [
            'id' => $t->id, 'name' => $t->name, 'vehicle_type' => $t->vehicle_type,
            'items' => $t->items->sortBy('position')->values()->map->only(['id', 'category', 'label']),
        ])]);
    }

    public function inspectors(): JsonResponse
    {
        return response()->json(['data' => User::where('role', Role::Pruefer->value)->where('is_active', true)->orderBy('name')->get(['id', 'name'])]);
    }

    public function store(Request $request): JsonResponse
    {
        abort_unless($request->user()->isStaff(), 403);
        $tenant = $request->user()->tenant_id;
        $data = $request->validate([
            'vehicle_id' => ['required', Rule::exists('vehicles', 'id')->where('tenant_id', $tenant)],
            'inspection_template_id' => ['required', Rule::exists('inspection_templates', 'id')->where('tenant_id', $tenant)],
            'inspector_id' => ['required', Rule::exists('users', 'id')->where('tenant_id', $tenant)->where('role', 'pruefer')],
            'scheduled_on' => ['required', 'date', 'after_or_equal:today'],
        ]);
        $i = Inspection::create($data);
        Audit::log('inspection.scheduled', $i);

        return response()->json(['data' => ['id' => $i->id]], 201);
    }

    public function show(Inspection $inspection): JsonResponse
    {
        Gate::authorize('view', $inspection);

        return response()->json(['data' => new InspectionResource($inspection->load(['vehicle', 'inspector', 'template.items', 'findings']))]);
    }

    public function complete(CompleteInspectionRequest $request, Inspection $inspection): JsonResponse
    {
        Gate::authorize('perform', $inspection);
        $d = $request->validated();
        $i = CompleteInspection::handle($inspection, $request->user(), $d['findings'], $d['odometer_km'] ?? null, $d['notes'] ?? null);

        return response()->json(['data' => new InspectionResource($i->load(['vehicle', 'inspector', 'findings']))]);
    }

    /** Written report kept until the next inspection (DGUV Vorschrift 70). */
    public function pdf(Inspection $inspection): Response
    {
        Gate::authorize('view', $inspection);
        abort_if($inspection->status === 'scheduled', 409, 'Der Bericht ist erst nach der Prüfung verfügbar.');
        $inspection->load(['vehicle', 'inspector', 'findings', 'template', 'tenant']);

        return Pdf::loadView('pdf.inspection', ['i' => $inspection])->setPaper('a4')
            ->download('UVV-Bericht-'.$inspection->vehicle->plate.'-'.$inspection->performed_at->format('Y-m-d').'.pdf');
    }
}
