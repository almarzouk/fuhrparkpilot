<?php

namespace App\Http\Controllers\Api;

use App\Domain\Leasing;
use App\Domain\LicenceRules;
use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Models\CostEntry;
use App\Models\Damage;
use App\Models\Driver;
use App\Models\Instruction;
use App\Models\LeasingContract;
use App\Models\Vehicle;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Reports as JSON, or as CSV (semicolon, UTF-8 BOM for Excel) with ?format=csv. */
class ReportController extends Controller
{
    /** Licence compliance per driver — Admin/Disponent only (personal data). */
    public function licenceCompliance(Request $request): JsonResponse|StreamedResponse
    {
        abort_unless($request->user()->role->seesLicenceData(), 403);
        $today = CarbonImmutable::today();
        $rows = Driver::with(['licence', 'location', 'licenceChecks' => fn ($q) => $q->whereIn('status', ['open', 'passed'])])
            ->where('status', 'active')->orderBy('last_name')->get()->map(function (Driver $d) use ($today) {
                $open = $d->licenceChecks->firstWhere('status', 'open');
                $last = $d->licenceChecks->where('status', 'passed')->sortByDesc('performed_at')->first();
                $exchange = $d->licence ? LicenceRules::exchangeStatus($d->licence->document_type, $d->licence->issued_on, $today) : 'none';

                return [
                    'personnel_no' => $d->personnel_no,
                    'name' => $d->full_name,
                    'location' => $d->location?->name,
                    'last_check' => $last?->performed_at?->toDateString(),
                    'next_due' => $open?->due_on->toDateString(),
                    'status' => ! $open ? 'ok' : ($open->due_on->lt($today) ? 'overdue' : ($open->due_on->lte($today->addDays(14)) ? 'due_soon' : 'ok')),
                    'exchange' => $exchange,
                ];
            });
        $summary = ['total' => $rows->count(), 'ok' => $rows->where('status', 'ok')->count(), 'due_soon' => $rows->where('status', 'due_soon')->count(), 'overdue' => $rows->where('status', 'overdue')->count()];

        return $this->respond($request, 'fuehrerscheinkontrolle', ['Personalnr.', 'Name', 'Standort', 'Letzte Prüfung', 'Nächste Fälligkeit', 'Status', 'Pflichtumtausch'], $rows, $summary);
    }

    /** Total cost of ownership per vehicle for a period, including cost per km. */
    public function tco(Request $request): JsonResponse|StreamedResponse
    {
        abort_unless($request->user()->hasRole(Role::Admin, Role::Disponent, Role::Controlling), 403);
        $from = CarbonImmutable::parse($request->query('from', today()->subYear()->toDateString()));
        $to = CarbonImmutable::parse($request->query('to', today()->toDateString()));
        $costs = CostEntry::selectRaw('vehicle_id, category, SUM(amount_cents) as cents')->whereBetween('booked_on', [$from, $to])
            ->groupBy('vehicle_id', 'category')->get()->groupBy('vehicle_id');
        $rows = Vehicle::with('costCenter')->where('status', '!=', 'decommissioned')->orderBy('plate')->get()->map(function (Vehicle $v) use ($costs, $from, $to) {
            $c = ($costs->get($v->id) ?? collect())->pluck('cents', 'category')->map(fn ($x) => (int) $x);
            $total = (int) $c->sum();
            $kmEnd = (int) $v->odometerReadings()->where('read_at', '<=', $to->endOfDay())->max('km');
            $kmStart = (int) ($v->odometerReadings()->where('read_at', '<', $from)->max('km') ?? $v->odometerReadings()->min('km'));
            $km = max(0, $kmEnd - $kmStart);

            return [
                'plate' => $v->plate,
                'vehicle' => $v->make.' '.$v->model,
                'cost_center' => $v->costCenter?->code,
                'fuel_cents' => $c['fuel'] ?? 0,
                'repair_cents' => $c['repair'] ?? 0,
                'leasing_cents' => $c['leasing'] ?? 0,
                'other_cents' => $total - ($c['fuel'] ?? 0) - ($c['repair'] ?? 0) - ($c['leasing'] ?? 0),
                'total_cents' => $total,
                'km' => $km,
                'cents_per_km' => $km > 0 ? round($total / $km, 1) : null,
            ];
        });
        $summary = ['from' => $from->toDateString(), 'to' => $to->toDateString(), 'total_cents' => $rows->sum('total_cents'), 'km' => $rows->sum('km')];

        return $this->respond($request, 'tco', ['Kennzeichen', 'Fahrzeug', 'Kostenstelle', 'Kraftstoff (ct)', 'Reparatur (ct)', 'Leasing (ct)', 'Sonstiges (ct)', 'Gesamt (ct)', 'km', 'ct/km'], $rows, $summary);
    }

    public function leasing(Request $request): JsonResponse|StreamedResponse
    {
        abort_unless($request->user()->hasRole(Role::Admin, Role::Disponent, Role::Controlling), 403);
        $rows = LeasingContract::with('vehicle')->orderBy('end_date')->get()->map(function (LeasingContract $c) {
            $f = Leasing::forecast($c, $c->vehicle->odometer_km);

            return [
                'plate' => $c->vehicle->plate,
                'lessor' => $c->lessor,
                'end_date' => $c->end_date->toDateString(),
                'months_left' => max(0, (int) floor(today()->diffInMonths($c->end_date, false))),
                'included_km' => $c->included_km,
                'forecast_km' => $f['forecast_km'],
                'over_km' => $f['over_km'],
                'extra_cost_cents' => $f['extra_cost_cents'],
            ];
        });

        return $this->respond($request, 'leasing', ['Kennzeichen', 'Leasinggeber', 'Vertragsende', 'Restmonate', 'Inklusiv-km', 'Prognose km', 'Mehr-km', 'Mehrkosten (ct)'], $rows, [
            'ending_6_months' => $rows->where('months_left', '<=', 6)->count(),
            'over_limit' => $rows->where('over_km', '>', 0)->count(),
        ]);
    }

    public function damages(Request $request): JsonResponse|StreamedResponse
    {
        abort_unless($request->user()->hasRole(Role::Admin, Role::Disponent, Role::Controlling), 403);
        $from = CarbonImmutable::parse($request->query('from', today()->subYear()->toDateString()));
        $rows = Damage::with('vehicle')->where('occurred_at', '>=', $from)->orderByDesc('occurred_at')->get()->map(fn (Damage $d) => [
            'date' => $d->occurred_at->toDateString(),
            'plate' => $d->vehicle->plate,
            'severity' => $d->severity,
            'status' => $d->status,
            'third_party' => $d->third_party ? 'ja' : 'nein',
            'cost_cents' => $d->cost_cents ?? 0,
        ]);

        return $this->respond($request, 'schaeden', ['Datum', 'Kennzeichen', 'Schwere', 'Status', 'Fremdbeteiligung', 'Kosten (ct)'], $rows, [
            'count' => $rows->count(), 'cost_cents' => $rows->sum('cost_cents'), 'open' => $rows->whereNotIn('status', ['repaired', 'closed'])->count(),
        ]);
    }

    public function instructions(Request $request): JsonResponse|StreamedResponse
    {
        abort_unless($request->user()->hasRole(Role::Admin, Role::Disponent, Role::Controlling), 403);
        $drivers = Driver::where('status', 'active')->count();
        $rows = Instruction::withCount('confirmations')->whereNotNull('published_at')->orderByDesc('year')->get()->map(fn ($i) => [
            'title' => $i->title, 'year' => $i->year, 'due_on' => $i->due_on->toDateString(),
            'confirmed' => $i->confirmations_count, 'missing' => max(0, $drivers - $i->confirmations_count),
        ]);

        return $this->respond($request, 'unterweisungen', ['Titel', 'Jahr', 'Fällig', 'Bestätigt', 'Offen'], $rows, ['drivers' => $drivers]);
    }

    private function respond(Request $request, string $name, array $header, $rows, array $summary): JsonResponse|StreamedResponse
    {
        if ($request->query('format') !== 'csv') {
            return response()->json(['data' => $rows->values(), 'summary' => $summary]);
        }

        return response()->streamDownload(function () use ($header, $rows) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, $header, ';', '"', '');
            foreach ($rows as $row) {
                // Neutralise spreadsheet formulas (CSV injection).
                fputcsv($out, array_map(fn ($v) => is_string($v) && preg_match('/^[=+\-@\t\r]/', $v) ? "'".$v : $v, array_values($row)), ';', '"', '');
            }
            fclose($out);
        }, $name.'-'.today()->format('Y-m-d').'.csv', ['Content-Type' => 'text/csv; charset=utf-8']);
    }
}
