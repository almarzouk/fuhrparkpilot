<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\Artisan;

/** Restores the demo data set. Refuses to run unless DEMO_MODE is on (protects real data). */
class DemoReset extends Command
{
    protected $signature = 'demo:reset {--force : Ohne Rückfrage}';

    protected $description = 'Setzt die Demo-Daten vollständig zurück (nur bei DEMO_MODE=true)';

    public function handle(): int
    {
        if (! config('fuhrpark.demo_mode')) {
            $this->error('DEMO_MODE ist aus – Abbruch.');

            return self::FAILURE;
        }
        if (! $this->option('force') && ! $this->confirm('Alle Daten werden gelöscht und neu erzeugt. Fortfahren?')) {
            return self::FAILURE;
        }
        $started = microtime(true);
        Artisan::call('migrate:fresh', ['--force' => true, '--seed' => true]);
        $this->info(sprintf('Demo-Daten neu erzeugt in %.1f s.', microtime(true) - $started));

        return self::SUCCESS;
    }
}
