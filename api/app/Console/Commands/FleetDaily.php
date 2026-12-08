<?php

namespace App\Console\Commands;

use App\Actions\LicenceCheckActions;
use App\Actions\Settings;
use App\Domain\Anonymizer;
use App\Domain\Outbox;
use App\Enums\Role;
use App\Models\Deadline;
use App\Models\Driver;
use App\Models\LicenceCheck;
use App\Models\Reminder;
use App\Models\Tenant;
use App\Models\User;
use App\Support\CurrentTenant;
use Carbon\CarbonImmutable;
use Illuminate\Console\Command;

/**
 * Daily run: licence check reminders and escalations, deadline reminders, retention clean-up.
 * Idempotent: reminded_at / escalated_at make a second run on the same day a no-op.
 */
class FleetDaily extends Command
{
    protected $signature = 'fleet:daily';

    protected $description = 'Erinnerungen, Eskalationen und Löschfristen für alle Mandanten';

    public function handle(): int
    {
        $today = CarbonImmutable::today();
        foreach (Tenant::all() as $tenant) {
            CurrentTenant::run($tenant->id, function () use ($tenant, $today) {
                $s = Settings::for($tenant->id);
                $managers = User::where('role', Role::Admin->value)->where('is_active', true)->where('is_demo', false)->get();
                $stats = ['reminded' => 0, 'escalated' => 0, 'deadlines' => 0, 'anonymized' => 0];

                // Every active driver must have an open check (safety net for imported drivers).
                Driver::where('status', 'active')->whereDoesntHave('licenceChecks', fn ($q) => $q->where('status', 'open'))
                    ->each(fn ($d) => LicenceCheckActions::open($d, $today, 'periodic'));

                LicenceCheck::with('driver')->where('status', 'open')->whereNull('reminded_at')
                    ->whereDate('due_on', '<=', $today->addDays($s->licence_reminder_days))->each(function (LicenceCheck $c) use ($tenant, &$stats) {
                        if ($c->driver->email) {
                            Outbox::send($tenant->id, $c->driver->email, 'Führerscheinkontrolle fällig am '.$c->due_on->format('d.m.Y'),
                                "Hallo {$c->driver->first_name},\n\nbitte zeigen Sie Ihren Führerschein bis zum {$c->due_on->format('d.m.Y')} der Fuhrparkverwaltung vor. Ohne gültige Kontrolle sind keine neuen Poolbuchungen möglich.\n\nIhr Fuhrparkmanagement");
                        }
                        $c->update(['reminded_at' => now()]);
                        $c->events()->create(['tenant_id' => $c->tenant_id, 'type' => 'reminded', 'created_at' => now()]);
                        Reminder::create(['tenant_id' => $c->tenant_id, 'remindable_type' => LicenceCheck::class, 'remindable_id' => $c->id, 'kind' => 'reminder', 'sent_at' => now()]);
                        $stats['reminded']++;
                    });

                LicenceCheck::with('driver')->where('status', 'open')->whereNull('escalated_at')
                    ->whereDate('due_on', '<', $today->subDays($s->licence_escalation_days))->each(function (LicenceCheck $c) use ($tenant, $managers, &$stats) {
                        foreach ($managers as $m) {
                            Outbox::send($tenant->id, $m->email, 'Eskalation: Führerscheinkontrolle überfällig – '.$c->driver->full_name,
                                "Die Führerscheinkontrolle von {$c->driver->full_name} ({$c->driver->personnel_no}) war am {$c->due_on->format('d.m.Y')} fällig und ist nicht erfolgt. Der Fahrer ist für neue Poolbuchungen gesperrt.\n\nHinweis: Als Halter haften Sie nach § 21 StVG.");
                        }
                        $c->update(['escalated_at' => now()]);
                        $c->events()->create(['tenant_id' => $c->tenant_id, 'type' => 'escalated', 'created_at' => now()]);
                        $stats['escalated']++;
                    });

                Deadline::with('vehicle')->where('status', 'open')->whereNull('reminded_at')
                    ->whereDate('due_on', '<=', $today->addDays($s->deadline_reminder_days))->each(function (Deadline $d) use ($tenant, $managers, &$stats) {
                        foreach ($managers as $m) {
                            Outbox::send($tenant->id, $m->email, 'Frist '.strtoupper($d->type).' '.$d->vehicle->plate.' am '.$d->due_on->format('d.m.Y'),
                                "Für das Fahrzeug {$d->vehicle->plate} ({$d->vehicle->make} {$d->vehicle->model}) ist die Frist „{$d->type}“ am {$d->due_on->format('d.m.Y')} fällig.");
                        }
                        $d->update(['reminded_at' => now()]);
                        $stats['deadlines']++;
                    });

                // Retention: drivers who left longer ago than the configured period are anonymised.
                Driver::where('status', 'left')->whereDate('left_on', '<', $today->subMonths($s->driver_retention_months))
                    ->each(function (Driver $d) use (&$stats) {
                        Anonymizer::driver($d);
                        $stats['anonymized']++;
                    });
                // Licence check records older than the retention period are deleted.
                LicenceCheck::whereIn('status', ['passed', 'failed'])->where('performed_at', '<', $today->subYears($s->check_retention_years))->delete();

                $this->line($tenant->name.': '.json_encode($stats));
            });
        }

        return self::SUCCESS;
    }
}
