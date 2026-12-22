<?php

namespace App\Http\Controllers\Api;

use App\Actions\Settings;
use App\Domain\LicenceRules;
use App\Http\Controllers\Controller;
use App\Http\Resources\DriverResource;
use App\Models\Instruction;
use App\Models\PoolBooking;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** The driver portal's overview: my vehicle, my licence check, my next bookings, open instructions. */
class MeController extends Controller
{
    public function overview(Request $request): JsonResponse
    {
        $driver = $request->user()->driver;
        abort_unless($driver, 404, 'Ihrem Konto ist kein Fahrerprofil zugeordnet.');
        $driver->load(['licence.classes', 'licenceChecks', 'location']);
        $assignment = $driver->assignments()->with('vehicle.deadlines')->whereIn('status', ['active', 'pending_check'])->latest('starts_on')->first();

        return response()->json(['data' => [
            'driver' => (new DriverResource($driver))->resolve($request),
            'blockers' => LicenceRules::blockers($driver, null, Settings::for($driver->tenant_id)),
            'vehicle' => $assignment ? [
                'id' => $assignment->vehicle->id,
                'plate' => $assignment->vehicle->plate,
                'name' => $assignment->vehicle->make.' '.$assignment->vehicle->model,
                'vehicle_type' => $assignment->vehicle->vehicle_type,
                'odometer_km' => $assignment->vehicle->odometer_km,
                'assignment_status' => $assignment->status,
                'deadlines' => $assignment->vehicle->deadlines->where('status', 'open')->sortBy('due_on')->take(4)
                    ->map(fn ($d) => ['type' => $d->type, 'due_on' => $d->due_on->toDateString(), 'overdue' => $d->due_on->lt(today())])->values(),
            ] : null,
            'next_bookings' => PoolBooking::with('vehicle')->where('driver_id', $driver->id)->whereIn('status', PoolBooking::BLOCKING)
                ->where('ends_at', '>=', now())->orderBy('starts_at')->limit(5)->get()
                ->map(fn ($b) => ['id' => $b->id, 'status' => $b->status, 'starts_at' => $b->starts_at->toIso8601String(), 'ends_at' => $b->ends_at->toIso8601String(), 'vehicle' => $b->vehicle->plate.' · '.$b->vehicle->make.' '.$b->vehicle->model]),
            'open_instructions' => Instruction::whereNotNull('published_at')
                ->whereDoesntHave('confirmations', fn ($c) => $c->where('driver_id', $driver->id))
                ->orderBy('due_on')->get(['id', 'title', 'due_on'])->map(fn ($i) => ['id' => $i->id, 'title' => $i->title, 'due_on' => $i->due_on->toDateString()]),
        ]]);
    }
}
