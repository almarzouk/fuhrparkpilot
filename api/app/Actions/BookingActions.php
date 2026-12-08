<?php

namespace App\Actions;

use App\Domain\Audit;
use App\Domain\DomainException;
use App\Domain\LicenceRules;
use App\Domain\VehicleAvailability;
use App\Models\Driver;
use App\Models\HandoverProtocol;
use App\Models\PoolBooking;
use App\Models\User;
use App\Models\Vehicle;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * Pool car bookings. MySQL has no exclusion constraint, so double bookings are prevented by locking the
 * vehicle row (SELECT ... FOR UPDATE) and checking for overlaps inside the same transaction.
 */
final class BookingActions
{
    public static function create(Vehicle $vehicle, Driver $driver, CarbonImmutable $start, CarbonImmutable $end, string $purpose, ?string $destination, User $by): PoolBooking
    {
        if ($vehicle->usage_type !== 'pool') {
            throw new DomainException('not_pool', 'Nur Poolfahrzeuge können gebucht werden.');
        }
        if ($end->lte($start)) {
            throw new DomainException('invalid_range', 'Das Ende muss nach dem Beginn liegen.');
        }
        if ($start->lt(now()->subMinutes(15))) {
            throw new DomainException('in_past', 'Buchungen in der Vergangenheit sind nicht möglich.');
        }
        if ($start->diffInDays($end) > 14) {
            throw new DomainException('too_long', 'Eine Poolbuchung darf höchstens 14 Tage dauern.');
        }
        $settings = Settings::for($vehicle->tenant_id);

        // Driver rules: an overdue check blocks new bookings; class must cover the vehicle.
        $driverBlockers = LicenceRules::blockers($driver, $vehicle, $settings, $start);
        $hard = array_values(array_intersect($driverBlockers, ['check_overdue', 'class_not_covered', 'licence_expired', 'driver_inactive', 'no_licence', 'exchange_overdue']));
        if ($hard !== []) {
            throw new DomainException('driver_blocked', 'Der Fahrer darf dieses Fahrzeug derzeit nicht buchen.', $hard);
        }
        $vehicleBlockers = VehicleAvailability::blockers($vehicle, $start);
        if ($vehicleBlockers !== []) {
            throw new DomainException('vehicle_unavailable', 'Das Fahrzeug ist derzeit nicht verfügbar.', $vehicleBlockers);
        }

        return DB::transaction(function () use ($vehicle, $driver, $start, $end, $purpose, $destination, $by, $settings, $driverBlockers) {
            Vehicle::whereKey($vehicle->id)->lockForUpdate()->first();
            $overlap = PoolBooking::where('vehicle_id', $vehicle->id)
                ->whereIn('status', PoolBooking::BLOCKING)
                ->where('starts_at', '<', $end)
                ->where('ends_at', '>', $start)
                ->exists();
            if ($overlap) {
                throw new DomainException('overlap', 'Das Fahrzeug ist in diesem Zeitraum bereits gebucht.', status: 409);
            }
            // If only the periodic check is missing, the booking is accepted but pickup needs a check first.
            $status = $settings->booking_requires_approval && ! $by->isStaff() ? 'requested' : 'confirmed';
            $booking = PoolBooking::create([
                'tenant_id' => $vehicle->tenant_id,
                'vehicle_id' => $vehicle->id,
                'driver_id' => $driver->id,
                'starts_at' => $start,
                'ends_at' => $end,
                'purpose' => $purpose,
                'destination' => $destination,
                'status' => $status,
                'created_by' => $by->id,
            ]);
            self::event($booking, 'created', $by, ['status' => $status]);
            if (in_array('check_missing', $driverBlockers, true)) {
                LicenceCheckActions::open($driver, $start->startOfDay(), 'first_handover', $by);
            }

            return $booking;
        });
    }

    public static function approve(PoolBooking $booking, User $by, bool $approve): PoolBooking
    {
        self::expect($booking, ['requested']);
        $booking->update(['status' => $approve ? 'confirmed' : 'rejected']);
        self::event($booking, $approve ? 'approved' : 'rejected', $by);

        return $booking;
    }

    public static function cancel(PoolBooking $booking, User $by): PoolBooking
    {
        self::expect($booking, ['requested', 'confirmed']);
        $booking->update(['status' => 'cancelled']);
        self::event($booking, 'cancelled', $by);

        return $booking;
    }

    /** Pickup is the actual handover: the driver must be fully cleared now. */
    public static function pickup(PoolBooking $booking, User $by, array $protocol): PoolBooking
    {
        self::expect($booking, ['confirmed']);
        if (now()->lt($booking->starts_at->copy()->subHours(2))) {
            throw new DomainException('too_early', 'Die Abholung ist frühestens zwei Stunden vor Buchungsbeginn möglich.');
        }
        $vehicle = $booking->vehicle;
        $blockers = LicenceRules::blockers($booking->driver, $vehicle, Settings::for($booking->tenant_id));
        if ($blockers !== []) {
            throw new DomainException('driver_blocked', 'Übergabe nicht möglich: Für den Fahrer liegt keine gültige Führerscheinkontrolle vor.', $blockers);
        }
        $vehicleBlockers = VehicleAvailability::blockers($vehicle);
        if ($vehicleBlockers !== []) {
            throw new DomainException('vehicle_unavailable', 'Das Fahrzeug ist derzeit nicht verfügbar.', $vehicleBlockers);
        }

        return DB::transaction(function () use ($booking, $by, $protocol, $vehicle) {
            RecordOdometer::handle($vehicle, (int) $protocol['km'], 'pickup', $by);
            self::protocol($booking, 'pickup', $protocol, $by);
            $booking->update(['status' => 'picked_up', 'start_km' => (int) $protocol['km']]);
            self::event($booking, 'picked_up', $by, ['km' => (int) $protocol['km']]);

            return $booking;
        });
    }

    public static function return(PoolBooking $booking, User $by, array $protocol): PoolBooking
    {
        self::expect($booking, ['picked_up']);
        if ((int) $protocol['km'] < (int) $booking->start_km) {
            throw new DomainException('odometer_backwards', 'Der Kilometerstand bei Rückgabe liegt unter dem Stand bei Abholung.');
        }

        return DB::transaction(function () use ($booking, $by, $protocol) {
            RecordOdometer::handle($booking->vehicle, (int) $protocol['km'], 'return', $by);
            self::protocol($booking, 'return', $protocol, $by);
            $booking->update(['status' => 'returned', 'end_km' => (int) $protocol['km']]);
            self::event($booking, 'returned', $by, ['km' => (int) $protocol['km'], 'driven_km' => (int) $protocol['km'] - (int) $booking->start_km]);

            return $booking;
        });
    }

    private static function protocol(PoolBooking $booking, string $type, array $p, User $by): void
    {
        HandoverProtocol::create([
            'tenant_id' => $booking->tenant_id,
            'vehicle_id' => $booking->vehicle_id,
            'pool_booking_id' => $booking->id,
            'type' => $type,
            'km' => (int) $p['km'],
            'fuel_level' => (int) $p['fuel_level'],
            'clean' => (bool) ($p['clean'] ?? true),
            'damage_noted' => (bool) ($p['damage_noted'] ?? false),
            'notes' => $p['notes'] ?? null,
            'recorded_by' => $by->id,
            'recorded_at' => now(),
        ]);
    }

    private static function expect(PoolBooking $booking, array $states): void
    {
        if (! in_array($booking->status, $states, true)) {
            throw new DomainException('invalid_state', 'Diese Aktion ist im aktuellen Buchungsstatus nicht möglich.', status: 409);
        }
    }

    private static function event(PoolBooking $booking, string $type, ?User $by, array $payload = []): void
    {
        $booking->events()->create(['tenant_id' => $booking->tenant_id, 'type' => $type, 'actor_id' => $by?->id, 'payload' => $payload ?: null, 'created_at' => now()]);
        Audit::log('booking.'.$type, $booking);
    }
}
