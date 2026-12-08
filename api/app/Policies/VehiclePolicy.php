<?php

namespace App\Policies;

use App\Enums\Role;
use App\Models\User;
use App\Models\Vehicle;

class VehiclePolicy
{
    public function view(User $user, Vehicle $vehicle): bool
    {
        if ($user->hasRole(Role::Admin, Role::Disponent, Role::Controlling, Role::Pruefer)) {
            return true;
        }
        $driverId = $user->driver?->id;

        return $vehicle->usage_type === 'pool'
            || ($driverId && $vehicle->assignments()->where('driver_id', $driverId)->whereIn('status', ['active', 'pending_check'])->exists());
    }

    public function manage(User $user): bool
    {
        return $user->isStaff();
    }

    public function delete(User $user): bool
    {
        return $user->hasRole(Role::Admin);
    }
}
