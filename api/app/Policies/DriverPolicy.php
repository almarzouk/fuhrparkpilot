<?php

namespace App\Policies;

use App\Enums\Role;
use App\Models\Driver;
use App\Models\User;

class DriverPolicy
{
    public function view(User $user, Driver $driver): bool
    {
        return $user->hasRole(Role::Admin, Role::Disponent, Role::Controlling) || $driver->user_id === $user->id;
    }

    public function manage(User $user): bool
    {
        return $user->isStaff();
    }

    /** Offboarding, data export and anonymisation are fleet-manager decisions. */
    public function administer(User $user): bool
    {
        return $user->hasRole(Role::Admin);
    }
}
