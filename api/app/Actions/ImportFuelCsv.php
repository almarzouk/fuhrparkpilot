<?php

namespace App\Actions;

use App\Domain\Audit;
use App\Models\CostEntry;
use App\Models\Driver;
use App\Models\FuelImport;
use App\Models\FuelTransaction;
use App\Models\User;
use App\Models\Vehicle;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * Imports fuel card transactions from a CSV in a documented sample format (semicolon separated, German
 * decimals): Datum;Kennzeichen;Personalnummer;Liter;Betrag;Kilometer;Tankstelle
 * Valid rows are imported, invalid rows are reported with line number; nothing is half-written per row.
 */
final class ImportFuelCsv
{
    public static function handle(string $path, string $filename, User $by): FuelImport
    {
        $handle = fopen($path, 'r');
        $import = FuelImport::create(['tenant_id' => $by->tenant_id, 'filename' => mb_substr($filename, 0, 200), 'imported_by' => $by->id]);
        $errors = [];
        $total = $ok = 0;
        $line = 0;
        $vehicles = Vehicle::pluck('id', 'plate');
        $drivers = Driver::pluck('id', 'personnel_no');

        DB::transaction(function () use ($handle, $import, &$errors, &$total, &$ok, &$line, $vehicles, $drivers, $by) {
            while (($row = fgetcsv($handle, 2000, ';', '"', '')) !== false) {
                $line++;
                if ($line === 1 && isset($row[0]) && str_contains(mb_strtolower($row[0]), 'datum')) {
                    continue;
                }
                if ($row === [null] || count(array_filter($row, fn ($v) => trim((string) $v) !== '')) === 0) {
                    continue;
                }
                $total++;
                if ($total > 5000) {
                    $errors[] = ['line' => $line, 'message' => 'Maximal 5000 Zeilen pro Datei.'];
                    break;
                }
                [$date, $plate, $pnr, $litres, $amount, $km, $station] = array_pad(array_map('trim', $row), 7, null);
                try {
                    $when = CarbonImmutable::createFromFormat('d.m.Y H:i', $date) ?: CarbonImmutable::createFromFormat('d.m.Y', $date);
                } catch (\Throwable) {
                    $when = false;
                }
                $vehicleId = $vehicles[$plate] ?? null;
                $l = self::num($litres);
                $a = self::num($amount);
                $message = match (true) {
                    ! $when => 'Ungültiges Datum (TT.MM.JJJJ).',
                    ! $vehicleId => "Unbekanntes Kennzeichen „{$plate}“.",
                    $l === null || $l <= 0 || $l > 1000 => 'Ungültige Literangabe.',
                    $a === null || $a <= 0 || $a > 100000 => 'Ungültiger Betrag.',
                    default => null,
                };
                if ($message) {
                    $errors[] = ['line' => $line, 'message' => $message];

                    continue;
                }
                $cents = (int) round($a * 100);
                $tx = FuelTransaction::create([
                    'tenant_id' => $by->tenant_id,
                    'fuel_import_id' => $import->id,
                    'vehicle_id' => $vehicleId,
                    'driver_id' => $pnr ? ($drivers[$pnr] ?? null) : null,
                    'refuelled_at' => $when,
                    'litres' => $l,
                    'amount_cents' => $cents,
                    'km' => is_numeric($km) ? (int) $km : null,
                    'station' => $station ? mb_substr($station, 0, 120) : null,
                ]);
                CostEntry::create([
                    'tenant_id' => $by->tenant_id,
                    'vehicle_id' => $vehicleId,
                    'category' => 'fuel',
                    'amount_cents' => $cents,
                    'booked_on' => $when->toDateString(),
                    'description' => 'Tankung '.number_format($l, 2, ',', '.').' l'.($station ? ' – '.mb_substr($station, 0, 80) : ''),
                    'source_type' => FuelTransaction::class,
                    'source_id' => $tx->id,
                    'created_by' => $by->id,
                ]);
                $ok++;
            }
        });
        fclose($handle);
        $import->update(['rows_total' => $total, 'rows_imported' => $ok, 'rows_failed' => count($errors), 'errors' => array_slice($errors, 0, 200)]);
        Audit::log('fuel.imported', $import, ['rows' => $ok]);

        return $import;
    }

    private static function num(?string $v): ?float
    {
        if ($v === null || $v === '') {
            return null;
        }
        $v = str_replace(['.', ','], ['', '.'], $v);

        return is_numeric($v) ? (float) $v : null;
    }
}
