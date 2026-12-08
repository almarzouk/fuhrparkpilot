<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class SetLocale
{
    public function handle(Request $request, Closure $next): Response
    {
        $locale = $request->user()?->locale ?? $request->getPreferredLanguage(['de', 'en']) ?? 'de';
        app()->setLocale(in_array($locale, ['de', 'en'], true) ? $locale : 'de');

        return $next($request);
    }
}
