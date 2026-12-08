<?php

namespace App\Http\Controllers\Api;

use App\Domain\Audit;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

/** Session login for the SPA (Sanctum stateful): httpOnly session cookie, no token in the browser. */
class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string', 'max:200'],
        ]);
        // Only the first-party SPA (stateful, same origin) can sign in; there are no API tokens.
        abort_unless($request->hasSession(), 400, 'Anmeldung nur über die Weboberfläche möglich.');
        $key = 'login:'.mb_strtolower($data['email']).'|'.$request->ip();
        if (RateLimiter::tooManyAttempts($key, 5)) {
            $seconds = RateLimiter::availableIn($key);
            throw ValidationException::withMessages(['email' => "Zu viele Anmeldeversuche. Bitte in {$seconds} Sekunden erneut versuchen."])->status(429);
        }
        if (! Auth::attempt(['email' => $data['email'], 'password' => $data['password'], 'is_active' => true])) {
            RateLimiter::hit($key, 60);
            throw ValidationException::withMessages(['email' => 'E-Mail oder Passwort ist falsch.']);
        }
        RateLimiter::clear($key);
        $request->session()->regenerate();
        $user = $request->user();
        $user->forceFill(['last_login_at' => now()])->saveQuietly();
        Audit::log('auth.login', $user);

        return response()->json(['data' => $this->present($user)]);
    }

    public function logout(Request $request): JsonResponse
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json(null, 204);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->present($request->user())]);
    }

    public function updatePassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'current_password' => ['required', 'current_password'],
            'password' => ['required', 'confirmed', Password::min(12)->mixedCase()->numbers()],
        ]);
        $request->user()->update(['password' => Hash::make($data['password'])]);
        Audit::log('auth.password_changed', $request->user());

        return response()->json(null, 204);
    }

    public function updateLocale(Request $request): JsonResponse
    {
        // Allowed for demo accounts too? No: BlockDemoWrites rejects it; the UI keeps the choice in a cookie instead.
        $data = $request->validate(['locale' => ['required', 'in:de,en']]);
        $request->user()->update($data);

        return response()->json(['data' => $this->present($request->user())]);
    }

    private function present(User $user): array
    {
        $user->loadMissing('tenant', 'driver');

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role->value,
            'locale' => $user->locale,
            'is_demo' => $user->is_demo,
            'tenant' => ['id' => $user->tenant->id, 'name' => $user->tenant->name],
            'driver_id' => $user->driver?->id,
        ];
    }
}
