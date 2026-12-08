<?php

use Illuminate\Support\Facades\Schedule;

Schedule::command('fleet:daily')->dailyAt('05:30')->timezone('Europe/Berlin')->withoutOverlapping();

// Nightly demo reset (other apps on the server use 03:20 and 03:40).
Schedule::command('demo:reset --force')->dailyAt(config('fuhrpark.demo_reset_at'))->timezone('Europe/Berlin')
    ->when(fn () => config('fuhrpark.demo_mode'))->withoutOverlapping();
