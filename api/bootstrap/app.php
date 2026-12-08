<?php

use App\Domain\DomainException;
use App\Http\Middleware\BlockDemoWrites;
use App\Http\Middleware\EnsureRole;
use App\Http\Middleware\SetLocale;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

$problem = function (int $status, string $title, ?string $detail = null, array $extra = []) {
    return response()->json(array_filter([
        'type' => 'about:blank',
        'title' => $title,
        'status' => $status,
        'detail' => $detail,
        ...$extra,
    ], fn ($v) => $v !== null), $status, ['Content-Type' => 'application/problem+json']);
};

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        api: __DIR__.'/../routes/api.php',
        apiPrefix: 'api/v1',
        commands: __DIR__.'/../routes/console.php',
        health: '/api/health',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->statefulApi();
        $middleware->trustProxies(at: env('TRUSTED_PROXIES', '127.0.0.1'));
        $middleware->alias(['role' => EnsureRole::class]);
        $middleware->api(append: [SetLocale::class, BlockDemoWrites::class]);
        $middleware->redirectGuestsTo(fn () => null);
    })
    ->withExceptions(function (Exceptions $exceptions) use ($problem): void {
        $exceptions->shouldRenderJsonWhen(fn (Request $request) => $request->is('api/*') || $request->expectsJson());

        // Every API error is an RFC 9457 problem document.
        $exceptions->render(function (DomainException $e) use ($problem) {
            return $problem($e->status, $e->getMessage(), null, ['code' => $e->errorCode, 'reasons' => $e->reasons ?: null]);
        });
        $exceptions->render(function (ValidationException $e, Request $request) use ($problem) {
            if (! $request->is('api/*')) {
                return null;
            }

            return $problem($e->status, $e->status === 429 ? 'Zu viele Anfragen.' : 'Die Eingaben sind ungültig.', $e->getMessage(), ['code' => 'validation', 'errors' => $e->errors()]);
        });
        $exceptions->render(function (AuthenticationException $e, Request $request) use ($problem) {
            return $problem(401, 'Nicht angemeldet.', 'Bitte melden Sie sich an.', ['code' => 'unauthenticated']);
        });
        $exceptions->render(function (AuthorizationException $e, Request $request) use ($problem) {
            return $problem(403, 'Keine Berechtigung.', $e->getMessage() ?: null, ['code' => 'forbidden']);
        });
        $exceptions->render(function (ModelNotFoundException $e, Request $request) use ($problem) {
            return $problem(404, 'Nicht gefunden.', null, ['code' => 'not_found']);
        });
        $exceptions->render(function (ThrottleRequestsException $e, Request $request) use ($problem) {
            return $problem(429, 'Zu viele Anfragen.', 'Bitte warten Sie einen Moment und versuchen Sie es erneut.', ['code' => 'throttled']);
        });
        $exceptions->render(function (HttpExceptionInterface $e, Request $request) use ($problem) {
            if (! $request->is('api/*')) {
                return null;
            }
            $status = $e->getStatusCode();
            $titles = [403 => 'Keine Berechtigung.', 404 => 'Nicht gefunden.', 405 => 'Methode nicht erlaubt.', 409 => 'Konflikt.', 413 => 'Datei zu groß.', 419 => 'Sitzung abgelaufen.'];

            return $problem($status, $titles[$status] ?? 'Fehler.', $e->getMessage() ?: null, ['code' => $status === 403 ? 'forbidden' : 'http_'.$status]);
        });
    })->create();
