<?php

namespace App\Support;

use Illuminate\Support\Facades\Auth;

final class CurrentTenant
{
    private static ?int $override = null;

    public static function id(): ?int
    {
        if (self::$override !== null) {
            return self::$override;
        }
        // Avoid resolving the user while the User model itself is being booted/queried for auth.
        $guard = Auth::guard('web');

        return $guard->hasUser() ? $guard->user()->tenant_id : null;
    }

    /** Runs a callback as if the given tenant were signed in (used by scheduler jobs). */
    public static function run(int $tenantId, callable $callback): mixed
    {
        $previous = self::$override;
        self::$override = $tenantId;
        try {
            return $callback();
        } finally {
            self::$override = $previous;
        }
    }
}
