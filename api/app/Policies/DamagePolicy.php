<?php

namespace App\Policies;

use App\Enums\Role;
use App\Models\Damage;
use App\Models\User;

class DamagePolicy
{
    public function view(User $user, Damage $damage): bool
    {
        if ($user->hasRole(Role::Admin, Role::Disponent, Role::Controlling)) {
            return true;
        }
        if ($user->hasRole(Role::Pruefer)) {
            return $damage->repairOrders()->where('assigned_to', $user->id)->exists();
        }

        return $damage->reported_by === $user->id || ($user->driver && $damage->driver_id === $user->driver->id);
    }

    public function manage(User $user): bool
    {
        return $user->isStaff();
    }
}
