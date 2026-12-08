<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Route guard by role, e.g. ->middleware('role:admin,disponent'). Ownership checks live in policies. */
class EnsureRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();
        if (! $user || ! in_array($user->role->value, $roles, true)) {
            abort(403, 'Für diese Funktion fehlt die Berechtigung.');
        }

        return $next($request);
    }
}
