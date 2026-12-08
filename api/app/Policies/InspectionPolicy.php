<?php

namespace App\Policies;

use App\Enums\Role;
use App\Models\Inspection;
use App\Models\User;

class InspectionPolicy
{
    public function view(User $user, Inspection $inspection): bool
    {
        return $user->hasRole(Role::Admin, Role::Disponent, Role::Controlling)
            || ($user->hasRole(Role::Pruefer) && $inspection->inspector_id === $user->id);
    }

    /** Only the assigned inspector (a qualified person, "Sachkundiger") records the result. */
    public function perform(User $user, Inspection $inspection): bool
    {
        return $user->hasRole(Role::Pruefer) && $inspection->inspector_id === $user->id
            || $user->hasRole(Role::Admin);
    }
}
