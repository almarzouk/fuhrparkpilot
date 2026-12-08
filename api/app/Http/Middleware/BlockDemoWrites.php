<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Demo accounts are read-only, enforced here in the backend (not just hidden buttons in the UI).
 * Every non-safe request from a demo account is rejected, except signing out.
 */
class BlockDemoWrites
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        if ($user?->is_demo && ! $request->isMethodSafe() && ! $request->routeIs('auth.logout')) {
            return response()->json([
                'type' => 'https://fuhrparkpilot.example/problems/demo-read-only',
                'title' => 'Demo-Konto: nur Lesezugriff',
                'status' => 403,
                'detail' => 'Dieses Demo-Konto kann Daten ansehen, aber nicht ändern. Änderungen sind in der Demo deaktiviert.',
                'code' => 'demo_read_only',
            ], 403, ['Content-Type' => 'application/problem+json']);
        }

        return $next($request);
    }
}
