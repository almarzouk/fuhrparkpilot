<?php

namespace App\Http\Controllers\Api;

use App\Actions\BookingActions;
use App\Domain\VehicleAvailability;
use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Requests\BookingRequest;
use App\Http\Requests\HandoverRequest;
use App\Http\Resources\BookingResource;
use App\Models\Driver;
use App\Models\PoolBooking;
use App\Models\Vehicle;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

class PoolController extends Controller
{
    /** Pool vehicles with their bookings in a window, plus whether each is free for the requested slot. */
    public function availability(Request $request): JsonResponse
    {
        $data = $request->validate([
            'from' => ['required', 'date'],
            'to' => ['required', 'date', 'after:from'],
            'location_id' => ['nullable', 'integer'],
        ]);
        $from = CarbonImmutable::parse($data['from']);
        $to = CarbonImmutable::parse($data['to']);
        abort_if($from->diffInDays($to) > 31, 422, 'Zeitraum maximal 31 Tage.');
        $staff = $request->user()->isStaff() || $request->user()->hasRole(Role::Controlling);
        $myDriver = $request->user()->driver?->id;

        $vehicles = Vehicle::pool()->where('status', '!=', 'decommissioned')->with('location')
            ->when($data['location_id'] ?? null, fn ($q, $l) => $q->where('location_id', $l))
            ->orderBy('plate')->get();
        $bookings = PoolBooking::with('driver')->whereIn('vehicle_id', $vehicles->pluck('id'))
            ->whereIn('status', PoolBooking::BLOCKING)->where('starts_at', '<', $to)->where('ends_at', '>', $from)->get()->groupBy('vehicle_id');

        return response()->json(['data' => $vehicles->map(function (Vehicle $v) use ($bookings, $staff, $myDriver) {
            $own = $bookings->get($v->id, collect());
            $blockers = VehicleAvailability::blockers($v);

            return [
                'id' => $v->id, 'plate' => $v->plate, 'name' => $v->make.' '.$v->model, 'vehicle_type' => $v->vehicle_type,
                'required_licence_class' => $v->required_licence_class, 'fuel_type' => $v->fuel_type, 'location' => $v->location?->name,
                'blockers' => $blockers,
                'available' => $blockers === [] && $own->isEmpty(),
                // Drivers see that a slot is taken, not by whom (data minimisation).
                'bookings' => $own->map(fn ($b) => [
                    'id' => $b->id, 'starts_at' => $b->starts_at->toIso8601String(), 'ends_at' => $b->ends_at->toIso8601String(), 'status' => $b->status,
                    'driver' => $staff || $b->driver_id === $myDriver ? $b->driver->full_name : null,
                ])->values(),
            ];
        })]);
    }

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_if($user->hasRole(Role::Pruefer), 403);
        $q = PoolBooking::with(['vehicle', 'driver'])
            ->when($user->hasRole(Role::Fahrer), fn ($q) => $q->where('driver_id', $user->driver?->id ?? 0))
            ->when($request->query('status'), fn ($q, $s) => $q->whereIn('status', explode(',', $s)))
            ->when($request->query('vehicle_id'), fn ($q, $v) => $q->where('vehicle_id', $v))
            ->when($request->query('from'), fn ($q, $f) => $q->where('ends_at', '>=', $f))
            ->when($request->query('to'), fn ($q, $t) => $q->where('starts_at', '<=', $t));

        return $this->paginate($request, $q, BookingResource::class, ['starts_at', 'status'], $request->query('sort') ? null : '-starts_at');
    }

    public function store(BookingRequest $request): JsonResponse
    {
        $data = $request->validated();
        $user = $request->user();
        $driver = $user->isStaff() ? Driver::findOrFail($data['driver_id']) : $user->driver;
        abort_unless($driver, 403, 'Ihrem Konto ist kein Fahrerprofil zugeordnet.');
        $booking = BookingActions::create(
            Vehicle::findOrFail($data['vehicle_id']), $driver,
            CarbonImmutable::parse($data['starts_at']), CarbonImmutable::parse($data['ends_at']),
            $data['purpose'], $data['destination'] ?? null, $user
        );

        return (new BookingResource($booking->load('vehicle', 'driver')))->response()->setStatusCode(201);
    }

    public function show(PoolBooking $booking): JsonResponse
    {
        Gate::authorize('view', $booking);

        return response()->json(['data' => new BookingResource($booking->load(['vehicle', 'driver', 'protocols', 'events.actor']))]);
    }

    public function approve(Request $request, PoolBooking $booking): JsonResponse
    {
        Gate::authorize('approve', PoolBooking::class);
        $data = $request->validate(['approve' => ['required', 'boolean']]);

        return response()->json(['data' => new BookingResource(BookingActions::approve($booking, $request->user(), $data['approve'])->load('vehicle', 'driver'))]);
    }

    public function cancel(Request $request, PoolBooking $booking): JsonResponse
    {
        Gate::authorize('operate', $booking);

        return response()->json(['data' => new BookingResource(BookingActions::cancel($booking, $request->user())->load('vehicle', 'driver'))]);
    }

    public function pickup(HandoverRequest $request, PoolBooking $booking): JsonResponse
    {
        Gate::authorize('operate', $booking);

        return response()->json(['data' => new BookingResource(BookingActions::pickup($booking, $request->user(), $request->validated())->load('vehicle', 'driver', 'protocols'))]);
    }

    public function return(HandoverRequest $request, PoolBooking $booking): JsonResponse
    {
        Gate::authorize('operate', $booking);

        return response()->json(['data' => new BookingResource(BookingActions::return($booking, $request->user(), $request->validated())->load('vehicle', 'driver', 'protocols'))]);
    }

    public function protocolPdf(PoolBooking $booking): Response
    {
        Gate::authorize('view', $booking);
        abort_if($booking->protocols()->doesntExist(), 409, 'Noch kein Übergabeprotokoll vorhanden.');
        $booking->load(['vehicle', 'driver', 'protocols.recorder', 'tenant']);

        return Pdf::loadView('pdf.handover', ['b' => $booking])->setPaper('a4')->download('Uebergabeprotokoll-'.$booking->id.'.pdf');
    }
}
