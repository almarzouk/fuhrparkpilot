<?php

namespace App\Http\Controllers\Api;

use App\Actions\ImportFuelCsv;
use App\Domain\Audit;
use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Models\CostEntry;
use App\Models\FuelImport;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CostController extends Controller
{
    public const CATEGORIES = ['fuel', 'repair', 'leasing', 'insurance', 'tax', 'tyres', 'maintenance', 'other'];

    public function index(Request $request): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::Admin, Role::Disponent, Role::Controlling), 403);
        $q = CostEntry::with('vehicle:id,plate,make,model')
            ->when($request->query('category'), fn ($q, $c) => $q->where('category', $c))
            ->when($request->query('vehicle_id'), fn ($q, $v) => $q->where('vehicle_id', $v))
            ->when($request->query('from'), fn ($q, $f) => $q->whereDate('booked_on', '>=', $f))
            ->when($request->query('to'), fn ($q, $t) => $q->whereDate('booked_on', '<=', $t));
        $sum = (int) (clone $q)->sum('amount_cents');
        $sort = $request->query('sort', '-booked_on');
        $q->orderBy(ltrim($sort, '-') === 'amount_cents' ? 'amount_cents' : 'booked_on', str_starts_with($sort, '-') ? 'desc' : 'asc')->orderByDesc('id');
        $page = $q->paginate(min(100, (int) $request->query('per_page', 25)));

        return response()->json([
            'data' => collect($page->items())->map(fn ($e) => [
                'id' => $e->id, 'category' => $e->category, 'amount_cents' => $e->amount_cents, 'booked_on' => $e->booked_on->toDateString(),
                'description' => $e->description, 'vehicle' => ['id' => $e->vehicle->id, 'plate' => $e->vehicle->plate, 'name' => $e->vehicle->make.' '.$e->vehicle->model],
            ]),
            'meta' => ['page' => $page->currentPage(), 'per_page' => $page->perPage(), 'total' => $page->total(), 'last_page' => $page->lastPage(), 'sum_cents' => $sum],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        abort_unless($request->user()->isStaff(), 403);
        $data = $request->validate([
            'vehicle_id' => ['required', Rule::exists('vehicles', 'id')->where('tenant_id', $request->user()->tenant_id)],
            'category' => ['required', Rule::in(self::CATEGORIES)],
            'amount_cents' => ['required', 'integer', 'not_in:0', 'between:-10000000,10000000'],
            'booked_on' => ['required', 'date'],
            'description' => ['required', 'string', 'max:255'],
        ]);
        $e = CostEntry::create([...$data, 'created_by' => $request->user()->id]);
        Audit::log('cost.created', $e, $data);

        return response()->json(['data' => ['id' => $e->id]], 201);
    }

    public function destroy(Request $request, CostEntry $cost): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::Admin), 403);
        abort_if($cost->source_type !== null, 409, 'Automatisch erzeugte Kosten werden an ihrer Quelle korrigiert.');
        Audit::log('cost.deleted', $cost, $cost->only(['vehicle_id', 'category', 'amount_cents', 'booked_on']));
        $cost->delete();

        return response()->json(null, 204);
    }

    public function imports(Request $request): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::Admin, Role::Disponent, Role::Controlling), 403);

        return response()->json(['data' => FuelImport::with('importer:id,name')->orderByDesc('id')->limit(50)->get()->map(fn ($i) => [
            'id' => $i->id, 'filename' => $i->filename, 'rows_total' => $i->rows_total, 'rows_imported' => $i->rows_imported,
            'rows_failed' => $i->rows_failed, 'errors' => $i->errors, 'by' => $i->importer?->name, 'created_at' => $i->created_at?->toIso8601String(),
        ])]);
    }

    public function import(Request $request): JsonResponse
    {
        abort_unless($request->user()->isStaff(), 403);
        $request->validate(['file' => ['required', 'file', 'mimes:csv,txt', 'max:2048']]);
        $file = $request->file('file');
        $import = ImportFuelCsv::handle($file->getRealPath(), $file->getClientOriginalName(), $request->user());

        return response()->json(['data' => [
            'id' => $import->id, 'rows_total' => $import->rows_total, 'rows_imported' => $import->rows_imported,
            'rows_failed' => $import->rows_failed, 'errors' => $import->errors,
        ]], 201);
    }
}
