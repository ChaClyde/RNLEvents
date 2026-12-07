<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Vercel's proxy often sets Referer to the Railway host. Sanctum then
 * ignores the browser Origin and never starts the session.
 */
class PreferFrontendOrigin
{
    public function handle(Request $request, Closure $next): Response
    {
        $stateful = array_map(
            'strtolower',
            array_filter(config('sanctum.stateful', [])),
        );

        $originHost = $this->host($request->headers->get('origin'));
        $refererHost = $this->host($request->headers->get('referer'));

        $originIsFrontend = $originHost !== null && in_array(strtolower($originHost), $stateful, true);
        $refererIsFrontend = $refererHost !== null && in_array(strtolower($refererHost), $stateful, true);

        if ($originIsFrontend && ! $refererIsFrontend) {
            $request->headers->remove('referer');
        }

        if (! $originIsFrontend && ! $refererIsFrontend && $refererHost === $request->getHost()) {
            $frontendHost = $this->host((string) config('app.frontend_url')) ?: 'rnl-events.vercel.app';
            $request->headers->set('origin', 'https://'.$frontendHost);
            $request->headers->remove('referer');
        }

        return $next($request);
    }

    private function host(?string $value): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }

        $host = parse_url($value, PHP_URL_HOST);

        return is_string($host) && $host !== '' ? $host : null;
    }
}
