<?php

namespace App\Policies;

use App\Enums\Role;
use App\Models\PoolBooking;
use App\Models\User;

class PoolBookingPolicy
{
    public function view(User $user, PoolBooking $booking): bool
    {
        return $user->hasRole(Role::Admin, Role::Disponent, Role::Controlling) || $this->own($user, $booking);
    }

    /** Pickup, return and cancel: fleet staff or the booking driver. */
    public function operate(User $user, PoolBooking $booking): bool
    {
        return $user->isStaff() || $this->own($user, $booking);
    }

    public function approve(User $user): bool
    {
        return $user->isStaff();
    }

    private function own(User $user, PoolBooking $booking): bool
    {
        return $user->hasRole(Role::Fahrer) && $user->driver && $booking->driver_id === $user->driver->id;
    }
}
