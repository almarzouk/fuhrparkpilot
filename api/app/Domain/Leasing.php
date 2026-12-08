<?php

namespace App\Domain;

use App\Models\LeasingContract;
use Carbon\CarbonImmutable;

final class Leasing
{
    /**
     * Linear forecast of the mileage at contract end and the resulting extra-km cost.
     *
     * @return array{driven_km:int, forecast_km:int, included_km:int, over_km:int, extra_cost_cents:int, progress_percent:int}
     */
    public static function forecast(LeasingContract $c, int $currentKm, ?CarbonImmutable $today = null): array
    {
        $today ??= CarbonImmutable::today();
        $start = CarbonImmutable::instance($c->start_date);
        $end = CarbonImmutable::instance($c->end_date);
        $totalDays = max(1, $start->diffInDays($end));
        $elapsed = (int) min($totalDays, max(1, $start->diffInDays($today)));
        $driven = max(0, $currentKm - $c->start_km);
        $forecast = (int) round($driven / $elapsed * $totalDays);
        $over = max(0, $forecast - $c->included_km);

        return [
            'driven_km' => $driven,
            'forecast_km' => $forecast,
            'included_km' => $c->included_km,
            'over_km' => $over,
            'extra_cost_cents' => $over * $c->extra_km_cents,
            'progress_percent' => (int) round($elapsed / $totalDays * 100),
        ];
    }
}
