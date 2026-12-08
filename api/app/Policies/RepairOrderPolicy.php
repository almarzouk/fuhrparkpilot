<?php

namespace App\Policies;

use App\Enums\Role;
use App\Models\RepairOrder;
use App\Models\User;

class RepairOrderPolicy
{
    public function view(User $user, RepairOrder $order): bool
    {
        return $user->hasRole(Role::Admin, Role::Disponent, Role::Controlling)
            || ($user->hasRole(Role::Pruefer) && $order->assigned_to === $user->id);
    }

    public function work(User $user, RepairOrder $order): bool
    {
        return $user->isStaff() || ($user->hasRole(Role::Pruefer) && $order->assigned_to === $user->id);
    }
}
