<?php

namespace Database\Seeders;

use App\Enums\Role;
use App\Models\Tenant;
use Carbon\CarbonImmutable;
use Faker\Factory as Faker;
use Faker\Generator;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use RuntimeException;

/**
 * Synthetic demo data for two companies with two years of history. All names, plates and numbers are
 * generated (fixed random seed), dates are relative to "today" so the demo always looks current.
 * Large tables are written with bulk inserts so the nightly reset takes seconds, not minutes.
 */
class DatabaseSeeder extends Seeder
{
    private Generator $faker;

    private CarbonImmutable $today;

    private string $demoHash;

    private string $privateHash;

    private string $lockedHash;

    private const VEHICLES = [
        // make, model, type, class, fuel
        ['VW', 'Golf Variant', 'pkw', 'B', 'diesel'], ['VW', 'Passat Variant', 'pkw', 'B', 'diesel'],
        ['Škoda', 'Octavia Combi', 'pkw', 'B', 'diesel'], ['BMW', '320d Touring', 'pkw', 'B', 'diesel'],
        ['Audi', 'A4 Avant', 'pkw', 'B', 'benzin'], ['Opel', 'Astra Sports Tourer', 'pkw', 'B', 'benzin'],
        ['Ford', 'Focus Turnier', 'pkw', 'B', 'benzin'], ['VW', 'ID.3', 'pkw', 'B', 'elektro'],
        ['Škoda', 'Enyaq', 'pkw', 'B', 'elektro'], ['Toyota', 'Corolla Touring Sports', 'pkw', 'B', 'hybrid'],
        ['VW', 'Caddy Cargo', 'transporter', 'B', 'diesel'], ['Mercedes-Benz', 'Sprinter 315 CDI', 'transporter', 'B', 'diesel'],
        ['Ford', 'Transit Custom', 'transporter', 'B', 'diesel'], ['VW', 'Crafter 35', 'transporter', 'B', 'diesel'],
        ['Renault', 'Trafic', 'transporter', 'B', 'diesel'], ['Mercedes-Benz', 'eVito', 'transporter', 'B', 'elektro'],
    ];

    private const TRUCKS = [['Mercedes-Benz', 'Atego 818', 'lkw', 'C1', 'diesel'], ['MAN', 'TGL 8.190', 'lkw', 'C1', 'diesel']];

    public function run(): void
    {
        $privatePassword = config('fuhrpark.seed_private_password');
        if (! is_string($privatePassword) || strlen($privatePassword) < 12) {
            throw new RuntimeException('SEED_PRIVATE_PASSWORD (mind. 12 Zeichen) muss gesetzt sein.');
        }
        mt_srand(2026);
        $this->faker = Faker::create('de_DE');
        $this->faker->seed(2026);
        $this->today = CarbonImmutable::today();
        $this->demoHash = Hash::make(config('fuhrpark.demo_password'));
        $this->privateHash = Hash::make($privatePassword);
        $this->lockedHash = Hash::make(bin2hex(random_bytes(24))); // driver logins nobody knows

        DB::disableQueryLog();
        $this->company([
            'name' => 'Nordlicht Technik Service GmbH', 'slug' => 'nordlicht', 'city' => 'Hamburg', 'domain' => 'nordlicht.example',
            'locations' => [['Hamburg-Billbrook', 'Billbrookdeich 112', '22113', 'Hamburg', 'HH'], ['Bremen', 'Ludwig-Erhard-Straße 7', '28197', 'Bremen', 'HB'], ['Hannover', 'Lister Meile 40', '30161', 'Hannover', 'H']],
            'vehicles' => 70, 'pool' => 18, 'trucks' => 4, 'drivers' => 95, 'staff' => true,
        ]);
        $this->company([
            'name' => 'Bauer Haustechnik GmbH', 'slug' => 'bauer-haustechnik', 'city' => 'Münster', 'domain' => 'bauer-haustechnik.example',
            'locations' => [['Münster', 'Hafenweg 18', '48155', 'Münster', 'MS']],
            'vehicles' => 25, 'pool' => 7, 'trucks' => 0, 'drivers' => 30, 'staff' => false,
        ]);
    }

    private function company(array $c): void
    {
        $now = now();
        $tenant = Tenant::create(['name' => $c['name'], 'slug' => $c['slug'], 'city' => $c['city']]);
        $t = $tenant->id;
        DB::table('tenant_settings')->insert(['tenant_id' => $t, 'created_at' => $now, 'updated_at' => $now]);

        $locations = [];
        foreach ($c['locations'] as [$name, $street, $zip, $city, $prefix]) {
            $locations[] = ['id' => DB::table('locations')->insertGetId(['tenant_id' => $t, 'name' => $name, 'street' => $street, 'zip' => $zip, 'city' => $city, 'created_at' => $now, 'updated_at' => $now]), 'prefix' => $prefix];
        }
        $costCenters = [];
        foreach ([['1000', 'Geschäftsführung'], ['2100', 'Kundendienst'], ['2200', 'Montage'], ['3000', 'Vertrieb'], ['4000', 'Verwaltung']] as [$code, $name]) {
            $costCenters[] = DB::table('cost_centers')->insertGetId(['tenant_id' => $t, 'code' => $code, 'name' => $name, 'created_at' => $now, 'updated_at' => $now]);
        }

        // --- Staff accounts: private (writable, secret password) and demo (read-only, public password)
        $d = $c['domain'];
        $staff = [];
        $roles = $c['staff']
            ? [['admin', 'Jana Petersen'], ['disponent', 'Malte Hinrichs'], ['pruefer', 'Okan Demir'], ['controlling', 'Birte Sommer']]
            : [['admin', 'Stefan Bauer'], ['disponent', 'Heike Lüdtke'], ['pruefer', 'Werkstatt Schulte']];
        foreach ($roles as [$role, $name]) {
            $staff[$role] = $this->user($t, $name, "{$role}@{$d}", $role, false);
            $staff['demo_'.$role] = $this->user($t, $name.' (Demo)', "demo.{$role}@{$d}", $role, true);
        }
        if ($c['staff']) {
            $staff['pruefer2'] = $this->user($t, 'Kfz-Meisterbetrieb Ahrens', "werkstatt@{$d}", 'pruefer', false);
        }

        // --- Vehicles
        $vehicles = $this->vehicles($t, $c, $locations, $costCenters);

        // --- Drivers (each with a login of role fahrer; only the named ones have a known password)
        $drivers = $this->drivers($t, $c, $locations, $costCenters, $vehicles, $staff);

        $this->licenceChecks($t, $drivers, $staff);
        $this->assignments($t, $vehicles, $drivers, $staff);
        $this->history($t, $vehicles, $drivers, $staff);
        $this->inspections($t, $vehicles, $staff);
        $this->instructions($t, $drivers, $staff);
        $this->damages($t, $vehicles, $drivers, $staff);
        $this->bookings($t, $vehicles, $drivers, $staff);
        $this->outbox($t, $staff, $d);
    }

    private function user(int $tenant, string $name, string $email, string $role, bool $demo, ?string $hash = null): int
    {
        return DB::table('users')->insertGetId([
            'tenant_id' => $tenant, 'name' => $name, 'email' => $email, 'role' => $role, 'locale' => 'de',
            'is_demo' => $demo, 'is_active' => true,
            'password' => $hash ?? ($demo ? $this->demoHash : $this->privateHash),
            'created_at' => now(), 'updated_at' => now(),
        ]);
    }

    private function vehicles(int $t, array $c, array $locations, array $costCenters): array
    {
        $now = now();
        $result = [];
        $usedPlates = [];
        for ($i = 0; $i < $c['vehicles']; $i++) {
            $isTruck = $i < $c['trucks'];
            $isPool = ! $isTruck && $i >= $c['vehicles'] - $c['pool'];
            $spec = $isTruck ? self::TRUCKS[$i % 2] : self::VEHICLES[mt_rand(0, $isPool ? 9 : count(self::VEHICLES) - 1)];
            if ($isPool && $i % 5 === 0) {
                $spec = self::VEHICLES[mt_rand(10, 14)]; // some pool vans
            }
            $loc = $locations[$i % count($locations)];
            do {
                $letters = $c['slug'] === 'nordlicht' ? 'NL' : 'BH';
                $plate = $loc['prefix'].'-'.$letters.' '.mt_rand(100, 9999).($spec[4] === 'elektro' ? 'E' : '');
            } while (isset($usedPlates[$plate]));
            $usedPlates[$plate] = true;
            $firstReg = $this->today->subDays(mt_rand(120, 365 * 6));
            $ageYears = $firstReg->diffInDays($this->today) / 365;
            $kmPerYear = $spec[2] === 'pkw' ? mt_rand(18000, 42000) : mt_rand(22000, 48000);
            $km = (int) ($kmPerYear * $ageYears) + mt_rand(0, 900);
            $id = DB::table('vehicles')->insertGetId([
                'tenant_id' => $t, 'location_id' => $loc['id'], 'cost_center_id' => $costCenters[mt_rand(1, count($costCenters) - 1)],
                'plate' => $plate, 'make' => $spec[0], 'model' => $spec[1], 'vin' => $this->vin(), 'vehicle_type' => $spec[2],
                'usage_type' => $isPool ? 'pool' : 'assigned', 'required_licence_class' => $spec[3], 'fuel_type' => $spec[4],
                'first_registration' => $firstReg, 'odometer_km' => $km, 'status' => 'active', 'created_at' => $now, 'updated_at' => $now,
            ]);
            $result[] = ['id' => $id, 'plate' => $plate, 'type' => $spec[2], 'class' => $spec[3], 'fuel' => $spec[4], 'pool' => $isPool,
                'first_reg' => $firstReg, 'km' => $km, 'km_per_year' => $kmPerYear, 'location' => $loc['id'], 'name' => $spec[0].' '.$spec[1]];
        }

        return $result;
    }

    private function drivers(int $t, array $c, array $locations, array $costCenters, array $vehicles, array &$staff): array
    {
        $now = now();
        $drivers = [];
        $rows = [];
        $truckSlots = $c['trucks'] + 2;
        for ($i = 0; $i < $c['drivers']; $i++) {
            $first = $this->faker->firstName();
            $last = $this->faker->lastName();
            $named = null;
            if ($i === 0) {
                [$first, $last, $named] = $c['staff'] ? ['Lena', 'Krüger', 'fahrer'] : ['Tim', 'Wessels', null];
            } elseif ($i === 1 && $c['staff']) {
                [$first, $last, $named] = ['Paul', 'Brandt', 'demo_fahrer'];
            }
            $email = $named === 'fahrer' ? "fahrer@{$c['domain']}" : ($named === 'demo_fahrer' ? "demo.fahrer@{$c['domain']}" : $this->mail($first, $last, $i, $c['domain']));
            $userId = $this->user($t, "$first $last", $email, Role::Fahrer->value, $named === 'demo_fahrer', $named ? null : $this->lockedHash);
            if ($named) {
                $staff[$named] = $userId;
            }
            $driverId = DB::table('drivers')->insertGetId([
                'tenant_id' => $t, 'user_id' => $userId, 'location_id' => $locations[$i % count($locations)]['id'],
                'cost_center_id' => $costCenters[mt_rand(1, count($costCenters) - 1)], 'personnel_no' => sprintf('%s%04d', strtoupper(substr($c['slug'], 0, 2)), 1001 + $i),
                'first_name' => $first, 'last_name' => $last, 'email' => $email, 'phone' => '+49 '.mt_rand(151, 179).' '.mt_rand(1000000, 9999999),
                'status' => 'active', 'created_at' => $now, 'updated_at' => $now,
            ]);

            // Licence: issue year; old cards (before 2002) were exchanged → new card issued 2022–2025.
            $issueYear = mt_rand(1985, 2023);
            if ($i === 2) {
                $issueYear = 2003; // prepared case: Pflichtumtausch due 19.01.2027
            }
            if ($issueYear < 2002) {
                $issued = CarbonImmutable::create(mt_rand(2022, 2025), mt_rand(1, 12), mt_rand(1, 28));
            } else {
                $issued = CarbonImmutable::create($issueYear, mt_rand(1, 12), mt_rand(1, 28));
            }
            if ($issued->gt($this->today)) {
                $issued = $this->today->subYear();
            }
            $expires = $issued->gte(CarbonImmutable::create(2013, 1, 19)) ? $issued->addYears(15) : null;
            $licenceId = DB::table('driver_licences')->insertGetId([
                'tenant_id' => $t, 'driver_id' => $driverId, 'document_type' => 'card', 'issued_on' => $issued, 'expires_on' => $expires,
                'issuing_country' => 'DE', 'restrictions' => mt_rand(1, 6) === 1 ? '01.06' : null, 'created_at' => $now, 'updated_at' => $now,
            ]);
            $classes = [['B', null]];
            if (mt_rand(1, 3) === 1) {
                $classes[] = ['BE', null];
            }
            $truck = $i >= 3 && $i < 3 + $truckSlots;
            if ($truck) {
                $classes[] = ['C1', $this->today->addMonths(mt_rand(6, 50))];
                if (mt_rand(0, 1)) {
                    $classes[] = ['C1E', $this->today->addMonths(mt_rand(6, 50))];
                }
            }
            foreach ($classes as [$cl, $valid]) {
                DB::table('driver_licence_classes')->insert(['driver_licence_id' => $licenceId, 'class' => $cl, 'valid_until' => $valid]);
            }
            $drivers[] = ['id' => $driverId, 'user' => $userId, 'name' => "$first $last", 'truck' => $truck, 'named' => $named, 'email' => $email, 'index' => $i];
        }

        return $drivers;
    }

    private function licenceChecks(int $t, array &$drivers, array $staff): void
    {
        $rows = [];
        $performers = [$staff['admin'], $staff['disponent']];
        foreach ($drivers as $k => $d) {
            // Prepared case: driver #4 (index 3 in Nordlicht) and every ~12th driver is overdue.
            $overdue = $d['named'] === null && ($d['index'] === 4 || $d['index'] % 12 === 7);
            $last = $overdue ? $this->today->subMonths(6)->subDays(mt_rand(10, 60)) : $this->today->subDays(mt_rand(5, 170));
            if ($d['named']) {
                $last = $this->today->subDays(20 + $d['index']);
            }
            $drivers[$k]['blocked'] = $overdue;
            for ($n = 3; $n >= 0; $n--) {
                $at = $last->subMonths(6 * $n)->setTime(mt_rand(8, 16), mt_rand(0, 59));
                $rows[] = ['tenant_id' => $t, 'driver_id' => $d['id'], 'due_on' => $at->toDateString(), 'status' => 'passed', 'reason' => $n === 3 ? 'first_handover' : 'periodic',
                    'performed_at' => $at, 'performed_by' => $performers[mt_rand(0, 1)], 'original_seen' => true, 'classes_seen' => json_encode(['B']),
                    'expires_on_seen' => null, 'restrictions_seen' => null, 'note' => null, 'reminded_at' => null, 'escalated_at' => null, 'created_at' => $at, 'updated_at' => $at];
            }
            $due = $last->addMonths(6);
            $rows[] = ['tenant_id' => $t, 'driver_id' => $d['id'], 'due_on' => $due->toDateString(), 'status' => 'open', 'reason' => 'periodic',
                'performed_at' => null, 'performed_by' => null, 'original_seen' => false, 'classes_seen' => null, 'expires_on_seen' => null,
                'restrictions_seen' => null, 'note' => null,
                'reminded_at' => $due->lte($this->today->addDays(14)) ? $due->subDays(14) : null,
                'escalated_at' => $due->lt($this->today->subDays(7)) ? $due->addDays(7) : null,
                'created_at' => $last, 'updated_at' => $last];
        }
        foreach (array_chunk($rows, 500) as $chunk) {
            DB::table('licence_checks')->insert($chunk);
        }
    }

    private function assignments(int $t, array $vehicles, array &$drivers, array $staff): void
    {
        $now = now();
        $assigned = array_values(array_filter($vehicles, fn ($v) => ! $v['pool']));
        $truckDrivers = array_values(array_filter($drivers, fn ($d) => $d['truck'] && ! $d['blocked']));
        $carDrivers = array_values(array_filter($drivers, fn ($d) => ! $d['truck'] && $d['named'] !== null || (! $d['truck'] && ! $d['blocked'])));
        $ti = $ci = 0;
        foreach ($assigned as $v) {
            $driver = $v['class'] === 'C1' ? ($truckDrivers[$ti++] ?? null) : ($carDrivers[$ci++] ?? null);
            if (! $driver) {
                continue;
            }
            $start = $this->today->subDays(mt_rand(30, 700));
            DB::table('vehicle_assignments')->insert(['tenant_id' => $t, 'vehicle_id' => $v['id'], 'driver_id' => $driver['id'], 'starts_on' => $start,
                'status' => 'active', 'created_by' => $staff['admin'], 'created_at' => $start, 'updated_at' => $now]);
            // an earlier, ended assignment for history
            if (mt_rand(0, 2) === 0) {
                $prev = $drivers[mt_rand(0, count($drivers) - 1)];
                DB::table('vehicle_assignments')->insert(['tenant_id' => $t, 'vehicle_id' => $v['id'], 'driver_id' => $prev['id'], 'starts_on' => $start->subMonths(mt_rand(8, 20)),
                    'ends_on' => $start->subDay(), 'status' => 'ended', 'created_by' => $staff['admin'], 'created_at' => $start->subYear(), 'updated_at' => $start]);
            }
        }
    }

    /** Odometer, deadlines, leasing, insurance and two years of costs incl. fuel transactions. */
    private function history(int $t, array $vehicles, array $drivers, array $staff): void
    {
        $odo = $costs = $fuel = $deadlines = $leasing = $insurance = $tyres = [];
        $insurers = ['HDI Versicherung', 'Allianz Versicherungs-AG', 'R+V Allgemeine', 'HUK-COBURG'];
        $lessors = ['ALD AutoLeasing D', 'Volkswagen Leasing', 'Arval Deutschland', 'LeasePlan Deutschland', 'Santander Leasing'];
        $stations = ['Aral', 'Shell', 'Esso', 'TotalEnergies', 'JET', 'Star', 'bft'];
        foreach ($vehicles as $idx => $v) {
            $from = max($v['first_reg'], $this->today->subMonths(24));
            $months = (int) $from->diffInMonths($this->today);
            $kmPerMonth = (int) ($v['km_per_year'] / 12);
            for ($m = $months; $m >= 1; $m--) {
                $at = $this->today->subMonths($m)->setTime(17, 0);
                $odo[] = ['tenant_id' => $t, 'vehicle_id' => $v['id'], 'km' => max(0, $v['km'] - $m * $kmPerMonth), 'read_at' => $at, 'source' => 'fuel', 'recorded_by' => null, 'note' => null, 'created_at' => $at, 'updated_at' => $at];
            }
            $odo[] = ['tenant_id' => $t, 'vehicle_id' => $v['id'], 'km' => $v['km'], 'read_at' => $this->today->subDays(2)->setTime(8, 0), 'source' => 'manual', 'recorded_by' => $staff['disponent'], 'note' => null, 'created_at' => now(), 'updated_at' => now()];

            // Fuel: about every 10 days for combustion engines; charging costs for EVs as "fuel" category too.
            for ($day = (int) $from->diffInDays($this->today); $day > 0; $day -= mt_rand(8, 14)) {
                $at = $this->today->subDays($day)->setTime(mt_rand(6, 20), mt_rand(0, 59));
                $litres = $v['fuel'] === 'elektro' ? 0 : round(mt_rand(3500, 7000) / 100, 2);
                $price = $v['fuel'] === 'diesel' ? mt_rand(158, 182) : mt_rand(168, 192);
                $amount = $v['fuel'] === 'elektro' ? mt_rand(1800, 4200) : (int) round($litres * $price);
                if ($v['fuel'] !== 'elektro') {
                    $fuel[] = ['tenant_id' => $t, 'fuel_import_id' => null, 'vehicle_id' => $v['id'], 'driver_id' => null, 'refuelled_at' => $at, 'litres' => $litres, 'amount_cents' => $amount,
                        'km' => null, 'station' => $stations[mt_rand(0, count($stations) - 1)].' '.$this->faker->city(), 'created_at' => $at, 'updated_at' => $at];
                }
                $costs[] = $this->cost($t, $v['id'], 'fuel', $amount, $at, $v['fuel'] === 'elektro' ? 'Ladevorgang' : 'Tankung '.number_format($litres, 2, ',', '.').' l');
            }

            // Leasing for ~60 %, otherwise owned (tax + maintenance)
            if ($idx % 5 < 3) {
                $start = $this->today->subMonths(mt_rand(4, 34))->startOfMonth();
                if ($idx % 11 === 0) {
                    $start = $this->today->subMonths(32)->startOfMonth(); // ends within ~4 months
                }
                $rate = $v['type'] === 'pkw' ? mt_rand(289, 649) * 100 : mt_rand(399, 799) * 100;
                $included = ($idx % 7 === 0 ? 20000 : 30000) * 3;
                $startKm = max(0, $v['km'] - (int) ($start->diffInDays($this->today) / 365 * $v['km_per_year']));
                $leasing[] = ['tenant_id' => $t, 'vehicle_id' => $v['id'], 'lessor' => $lessors[$idx % count($lessors)], 'contract_no' => 'LV-'.mt_rand(100000, 999999),
                    'start_date' => $start, 'end_date' => $start->addMonths(36)->subDay(), 'start_km' => $startKm, 'included_km' => $included,
                    'monthly_rate_cents' => $rate, 'extra_km_cents' => mt_rand(6, 12), 'created_at' => now(), 'updated_at' => now()];
                $deadlines[] = $this->deadline($t, $v['id'], 'leasing_end', $start->addMonths(36)->subDay());
                for ($m = 0, $mm = min(24, (int) $start->diffInMonths($this->today)); $m <= $mm; $m++) {
                    $costs[] = $this->cost($t, $v['id'], 'leasing', $rate, $this->today->subMonths($m)->startOfMonth(), 'Leasingrate '.$this->today->subMonths($m)->format('m/Y'));
                }
            } else {
                foreach ([0, 1] as $y) {
                    $costs[] = $this->cost($t, $v['id'], 'tax', mt_rand(120, 480) * 100, $this->today->subYears($y)->startOfYear()->addDays(40), 'Kfz-Steuer '.$this->today->subYears($y)->year);
                    $costs[] = $this->cost($t, $v['id'], 'maintenance', mt_rand(280, 1100) * 100, $this->today->subYears($y)->subDays(mt_rand(10, 300)), 'Inspektion laut Herstellervorgabe');
                }
            }
            $premium = mt_rand(650, 1900) * 100;
            $insurance[] = ['tenant_id' => $t, 'vehicle_id' => $v['id'], 'insurer' => $insurers[$idx % 4], 'policy_no' => 'KF-'.mt_rand(1000000, 9999999),
                'coverage' => $idx % 3 === 0 ? 'teilkasko' : 'vollkasko', 'annual_premium_cents' => $premium, 'valid_until' => $this->today->endOfYear(), 'created_at' => now(), 'updated_at' => now()];
            foreach ([0, 1] as $y) {
                $costs[] = $this->cost($t, $v['id'], 'insurance', $premium, $this->today->subYears($y)->startOfYear()->addDays(2), 'Kfz-Versicherung '.$this->today->subYears($y)->year);
            }
            $costs[] = $this->cost($t, $v['id'], 'tyres', mt_rand(60, 140) * 100, $this->today->subMonths(mt_rand(1, 3)), 'Räderwechsel und Einlagerung');

            // Deadlines: HU every 24 months (first after 36), service yearly, tyre change in spring
            $hu = $v['first_reg']->addMonths(36);
            while ($hu->lt($this->today->subMonths(1))) {
                $hu = $hu->addMonths(24);
            }
            $deadlines[] = $this->deadline($t, $v['id'], 'hu', $hu);
            $deadlines[] = $this->deadline($t, $v['id'], 'service', $this->today->addDays(mt_rand(-5, 330)));
            $deadlines[] = $this->deadline($t, $v['id'], 'tyres', CarbonImmutable::create($this->today->month >= 4 && $this->today->month < 10 ? $this->today->year : $this->today->year + ($this->today->month >= 10 ? 1 : 0), 4, 15));
            $deadlines[] = $this->deadline($t, $v['id'], 'insurance', $this->today->endOfYear());

            $tyres[] = ['tenant_id' => $t, 'vehicle_id' => $v['id'], 'season' => 'winter', 'size' => $v['type'] === 'pkw' ? '205/55 R16' : '235/65 R16C', 'dot' => sprintf('%02d%02d', mt_rand(1, 52), mt_rand(21, 25)),
                'tread_mm' => mt_rand(45, 80) / 10, 'mounted' => true, 'storage_location' => null, 'created_at' => now(), 'updated_at' => now()];
            $tyres[] = ['tenant_id' => $t, 'vehicle_id' => $v['id'], 'season' => 'sommer', 'size' => $v['type'] === 'pkw' ? '205/55 R16' : '235/65 R16C', 'dot' => sprintf('%02d%02d', mt_rand(1, 52), mt_rand(21, 25)),
                'tread_mm' => mt_rand(30, 75) / 10, 'mounted' => false, 'storage_location' => 'Reifenhotel Regal '.mt_rand(1, 40), 'created_at' => now(), 'updated_at' => now()];
        }
        foreach (['odometer_readings' => $odo, 'cost_entries' => $costs, 'fuel_transactions' => $fuel, 'deadlines' => $deadlines,
            'leasing_contracts' => $leasing, 'insurance_policies' => $insurance, 'tyre_sets' => $tyres] as $table => $rows) {
            foreach (array_chunk($rows, 1000) as $chunk) {
                DB::table($table)->insert($chunk);
            }
        }
    }

    private function inspections(int $t, array $vehicles, array $staff): void
    {
        $now = now();
        $templates = [];
        $items = [
            'pkw' => [['Beleuchtung', 'Scheinwerfer, Blinker, Bremsleuchten'], ['Bremsen', 'Betriebs- und Feststellbremse'], ['Reifen', 'Profiltiefe und Beschädigungen'],
                ['Sicht', 'Scheiben, Wischer, Spiegel'], ['Sicherheit', 'Warndreieck, Warnweste, Verbandkasten'], ['Lenkung', 'Spiel und Leichtgängigkeit'],
                ['Karosserie', 'Scharfe Kanten, Korrosion'], ['Sicherheit', 'Sicherheitsgurte und Airbag-Kontrollleuchte'], ['Flüssigkeiten', 'Öl, Kühlmittel, Bremsflüssigkeit'], ['Dokumente', 'Fahrzeugschein und Prüfplakette']],
            'transporter' => [['Beleuchtung', 'Scheinwerfer, Blinker, Bremsleuchten'], ['Bremsen', 'Betriebs- und Feststellbremse'], ['Reifen', 'Profiltiefe und Beschädigungen'],
                ['Ladung', 'Zurrpunkte und Ladungssicherungsmittel'], ['Ladung', 'Trennwand und Laderaumbeleuchtung'], ['Sicherheit', 'Warndreieck, Warnweste, Verbandkasten, Feuerlöscher'],
                ['Sicht', 'Scheiben, Wischer, Spiegel'], ['Aufbau', 'Türen, Scharniere, Verriegelung'], ['Lenkung', 'Spiel und Leichtgängigkeit'], ['Flüssigkeiten', 'Öl, Kühlmittel, Bremsflüssigkeit'],
                ['Anhängerkupplung', 'Kupplung und Steckdose'], ['Dokumente', 'Fahrzeugschein und Prüfplakette']],
        ];
        foreach ($items as $type => $list) {
            $id = DB::table('inspection_templates')->insertGetId(['tenant_id' => $t, 'name' => $type === 'pkw' ? 'UVV-Prüfung Pkw' : 'UVV-Prüfung Transporter/Lkw', 'vehicle_type' => $type === 'pkw' ? 'pkw' : 'transporter', 'created_at' => $now, 'updated_at' => $now]);
            $itemIds = [];
            foreach ($list as $pos => [$cat, $label]) {
                $itemIds[] = ['id' => DB::table('inspection_template_items')->insertGetId(['inspection_template_id' => $id, 'position' => $pos + 1, 'category' => $cat, 'label' => $label]), 'label' => $label];
            }
            $templates[$type] = ['id' => $id, 'items' => $itemIds];
        }
        $inspectors = array_values(array_filter([$staff['pruefer'], $staff['pruefer2'] ?? null]));
        $findings = [];
        $deadlines = [];
        foreach ($vehicles as $i => $v) {
            $tpl = $templates[$v['type'] === 'pkw' ? 'pkw' : 'transporter'];
            $lastAt = $this->today->subDays(mt_rand(20, 340))->setTime(mt_rand(8, 15), 0);
            if ($i === count($vehicles) - 2) {
                $lastAt = $this->today->subDays(380)->setTime(10, 0); // prepared case: UVV overdue on a pool car
            }
            foreach ([1, 0] as $back) {
                $at = $lastAt->subYears($back);
                if ($at->lt($v['first_reg'])) {
                    continue;
                }
                $status = mt_rand(1, 6) === 1 ? 'passed_with_defects' : 'passed';
                $insId = DB::table('inspections')->insertGetId(['tenant_id' => $t, 'vehicle_id' => $v['id'], 'inspection_template_id' => $tpl['id'], 'inspector_id' => $inspectors[$i % count($inspectors)],
                    'scheduled_on' => $at->toDateString(), 'performed_at' => $at, 'status' => $status, 'odometer_km' => max(0, $v['km'] - (int) ($at->diffInDays($this->today) / 365 * $v['km_per_year'])),
                    'notes' => null, 'next_due_on' => $at->addYear()->toDateString(), 'created_at' => $at, 'updated_at' => $at]);
                $defect = $status === 'passed_with_defects' ? mt_rand(0, count($tpl['items']) - 1) : -1;
                foreach ($tpl['items'] as $k => $item) {
                    $findings[] = ['tenant_id' => $t, 'inspection_id' => $insId, 'inspection_template_item_id' => $item['id'], 'label' => $item['label'],
                        'result' => $k === $defect ? 'defect' : 'ok', 'note' => $k === $defect ? 'Nachbesserung bis zur nächsten Wartung' : null];
                }
            }
            $deadlines[] = $this->deadline($t, $v['id'], 'uvv', $lastAt->addYear());
            // Upcoming UVV within 45 days gets a scheduled inspection for an inspector (also visible to the demo inspector).
            if ($lastAt->addYear()->lte($this->today->addDays(45))) {
                DB::table('inspections')->insert(['tenant_id' => $t, 'vehicle_id' => $v['id'], 'inspection_template_id' => $tpl['id'],
                    'inspector_id' => $i % 3 === 0 && isset($staff['demo_pruefer']) ? $staff['demo_pruefer'] : $inspectors[$i % count($inspectors)],
                    'scheduled_on' => ($lastAt->addYear()->subDays(5)->lt($this->today) ? $this->today : $lastAt->addYear()->subDays(5))->toDateString(), 'status' => 'scheduled', 'created_at' => $now, 'updated_at' => $now]);
            }
        }
        foreach (array_chunk($findings, 1000) as $chunk) {
            DB::table('inspection_findings')->insert($chunk);
        }
        DB::table('deadlines')->insert($deadlines);
    }

    private function instructions(int $t, array $drivers, array $staff): void
    {
        $now = now();
        $body = "Jährliche Fahrerunterweisung nach § 12 ArbSchG und DGUV Vorschrift 1.\n\n"
            ."1. Vor Fahrtantritt: Sichtprüfung von Reifen, Beleuchtung und Ladungssicherung.\n"
            ."2. Führerschein: Verlust, Entzug oder Fahrverbot sind sofort der Fuhrparkleitung zu melden.\n"
            ."3. Alkohol, Drogen und Medikamente: Es gilt 0,0 Promille während der Arbeitszeit.\n"
            ."4. Smartphone: Nutzung während der Fahrt nur über die Freisprecheinrichtung.\n"
            ."5. Unfall oder Schaden: Unfallstelle sichern, Polizei bei Personenschaden, Schaden noch am selben Tag in FuhrparkPilot melden.\n"
            ."6. Ladungssicherung: Ladung formschlüssig sichern, zulässiges Gesamtgewicht beachten.\n"
            .'7. Pausen und Lenkzeiten einhalten, bei Müdigkeit anhalten.';
        $years = [[$this->today->year - 1, 1.0], [$this->today->year, 0.72]];
        $rows = [];
        foreach ($years as [$year, $share]) {
            $published = CarbonImmutable::create($year, 2, 1, 9);
            $id = DB::table('instructions')->insertGetId(['tenant_id' => $t, 'title' => "Fahrerunterweisung {$year}", 'body' => $body, 'year' => $year,
                'due_on' => CarbonImmutable::create($year, 12, 31), 'published_at' => $published, 'created_by' => $staff['admin'], 'created_at' => $published, 'updated_at' => $published]);
            foreach ($drivers as $d) {
                $skip = $year === $this->today->year && ($d['named'] === 'demo_fahrer' || ($d['named'] === null && mt_rand(1, 100) > $share * 100));
                if ($share < 1.0 && $d['named'] === 'fahrer') {
                    $skip = true; // the private driver account has an open instruction for the E2E journey
                }
                if (! $skip) {
                    $rows[] = ['tenant_id' => $t, 'instruction_id' => $id, 'driver_id' => $d['id'], 'confirmed_at' => $published->addDays(mt_rand(1, 200))->min($this->today)];
                }
            }
        }
        DB::table('instructions')->insert(['tenant_id' => $t, 'title' => 'Fahrerunterweisung '.($this->today->year + 1).' (Entwurf)', 'body' => $body, 'year' => $this->today->year + 1,
            'due_on' => CarbonImmutable::create($this->today->year + 1, 12, 31), 'published_at' => null, 'created_by' => $staff['admin'], 'created_at' => $now, 'updated_at' => $now]);
        foreach (array_chunk($rows, 500) as $chunk) {
            DB::table('instruction_confirmations')->insert($chunk);
        }
    }

    private function damages(int $t, array $vehicles, array $drivers, array $staff): void
    {
        $descriptions = [
            ['Beim Rangieren auf dem Kundenparkplatz Poller touchiert, Stoßfänger hinten links eingedrückt.', 'minor'],
            ['Steinschlag in der Windschutzscheibe im Sichtfeld des Fahrers, ca. 1 cm.', 'medium'],
            ['Seitenspiegel rechts beim Vorbeifahren eines Lkw abgerissen.', 'medium'],
            ['Kratzer an der Fahrertür, Verursacher unbekannt (Parkplatz).', 'minor'],
            ['Auffahrunfall an der Ampel, Frontschaden, Kühler undicht. Fahrzeug nicht fahrbereit.', 'not_roadworthy'],
            ['Delle in der Schiebetür nach Ladevorgang.', 'minor'],
            ['Reifen vorne rechts durch Bordstein beschädigt, Flanke aufgerissen.', 'medium'],
            ['Wildunfall (Reh) auf der B 75, Kühlergrill und Scheinwerfer beschädigt.', 'medium'],
            ['Heckklappe schließt nicht mehr, Schloss defekt.', 'minor'],
            ['Kollision beim Einparken mit Fremdfahrzeug, Kotflügel vorne links.', 'medium'],
        ];
        $workshops = ['Autohaus Nord GmbH', 'Karosserie Meyer', 'Carglass', 'Kfz-Meisterbetrieb Ahrens', 'Reifen Helms'];
        $count = (int) round(count($vehicles) * 0.6);
        $driverByVehicle = DB::table('vehicle_assignments')->where('tenant_id', $t)->where('status', 'active')->pluck('driver_id', 'vehicle_id');
        for ($i = 0; $i < $count; $i++) {
            $v = $vehicles[mt_rand(0, count($vehicles) - 1)];
            [$text, $severity] = $descriptions[mt_rand(0, count($descriptions) - 1)];
            if ($severity === 'not_roadworthy') {
                $severity = 'medium';
            }
            $age = $i < 8 ? mt_rand(1, 25) : mt_rand(30, 700);
            $at = $this->today->subDays($age)->setTime(mt_rand(7, 18), mt_rand(0, 59));
            $status = match (true) {
                $age < 6 => 'reported', $age < 14 => 'assessment', $age < 26 => 'workshop', $age < 60 => 'repaired', default => 'closed'
            };
            $driverId = $driverByVehicle[$v['id']] ?? $drivers[mt_rand(0, count($drivers) - 1)]['id'];
            $this->damage($t, $v, $driverId, $staff, $at, $text, $severity, $status, $workshops);
        }
        // Prepared case: a pool car that is not roadworthy after an accident.
        $pool = array_values(array_filter($vehicles, fn ($v) => $v['pool']));
        $this->damage($t, $pool[1], $drivers[5]['id'], $staff, $this->today->subDays(3)->setTime(16, 40), $descriptions[4][0], 'not_roadworthy', 'assessment', $workshops);
    }

    private function damage(int $t, array $v, int $driverId, array $staff, CarbonImmutable $at, string $text, string $severity, string $status, array $workshops): void
    {
        $chain = ['reported', 'assessment', 'workshop', 'repaired', 'closed'];
        $cost = in_array($status, ['repaired', 'closed', 'workshop'], true) ? mt_rand(180, 4200) * 100 : null;
        $damageId = DB::table('damages')->insertGetId(['tenant_id' => $t, 'vehicle_id' => $v['id'], 'driver_id' => $driverId, 'reported_by' => $staff['disponent'], 'occurred_at' => $at,
            'location_text' => $this->faker->streetName().', '.$this->faker->city(), 'description' => $text, 'severity' => $severity, 'status' => $status,
            'third_party' => mt_rand(1, 4) === 1, 'insurance_ref' => mt_rand(1, 3) === 1 ? 'SCH-'.mt_rand(10000, 99999) : null,
            'cost_cents' => in_array($status, ['repaired', 'closed'], true) ? $cost : null, 'created_at' => $at, 'updated_at' => $at]);
        $events = [['tenant_id' => $t, 'damage_id' => $damageId, 'type' => 'reported', 'from_status' => null, 'to_status' => 'reported', 'actor_id' => $staff['disponent'], 'note' => null, 'created_at' => $at]];
        $pos = array_search($status, $chain, true);
        for ($k = 1; $k <= $pos; $k++) {
            $events[] = ['tenant_id' => $t, 'damage_id' => $damageId, 'type' => 'status', 'from_status' => $chain[$k - 1], 'to_status' => $chain[$k], 'actor_id' => $staff['disponent'], 'note' => null, 'created_at' => $at->addDays($k * 3)];
        }
        DB::table('damage_events')->insert($events);
        if ($pos >= 2) {
            $done = $pos >= 3;
            $orderId = DB::table('repair_orders')->insertGetId(['tenant_id' => $t, 'vehicle_id' => $v['id'], 'damage_id' => $damageId,
                'assigned_to' => isset($staff['pruefer2']) && mt_rand(0, 1) ? $staff['pruefer2'] : $staff['pruefer'],
                'workshop_name' => $workshops[mt_rand(0, count($workshops) - 1)], 'description' => 'Instandsetzung laut Schadenmeldung', 'status' => $done ? 'done' : 'in_progress',
                'estimated_cost_cents' => $cost, 'final_cost_cents' => $done ? $cost : null, 'completed_at' => $done ? $at->addDays(9) : null,
                'created_by' => $staff['disponent'], 'created_at' => $at->addDays(6), 'updated_at' => $at->addDays(9)]);
            if ($done) {
                DB::table('cost_entries')->insert($this->cost($t, $v['id'], 'repair', $cost, $at->addDays(9), 'Reparatur Schaden #'.$damageId, 'App\\Models\\RepairOrder', $orderId));
            }
        }
    }

    private function bookings(int $t, array $vehicles, array $drivers, array $staff): void
    {
        $pool = array_values(array_filter($vehicles, fn ($v) => $v['pool']));
        $eligible = array_values(array_filter($drivers, fn ($d) => ! $d['blocked']));
        $purposes = ['Kundentermin', 'Baustellenbesuch', 'Schulung', 'Messe', 'Materialabholung', 'Wartungseinsatz', 'Angebotsbesichtigung', 'Behördengang'];
        $bookings = $events = $protocols = [];
        $nextId = (int) DB::table('pool_bookings')->max('id') + 1;
        foreach ($pool as $pi => $v) {
            $km = max(0, $v['km'] - (int) (2 * $v['km_per_year']));
            // Past: roughly one trip a week over two years
            for ($w = 104; $w >= 1; $w--) {
                if (mt_rand(1, 10) > 7) {
                    continue;
                }
                $start = $this->today->subWeeks($w)->addDays(mt_rand(0, 4))->setTime(mt_rand(7, 10), 0);
                $end = $start->addHours(mt_rand(3, 30));
                $driven = mt_rand(40, 480);
                $d = $eligible[mt_rand(0, count($eligible) - 1)];
                $status = mt_rand(1, 20) === 1 ? 'cancelled' : 'returned';
                $id = $nextId++;
                $bookings[] = $this->booking($id, $t, $v['id'], $d, $start, $end, $purposes, $status, $status === 'returned' ? $km : null, $status === 'returned' ? $km + $driven : null, $staff);
                $events[] = ['tenant_id' => $t, 'pool_booking_id' => $id, 'type' => 'created', 'actor_id' => $d['user'], 'payload' => null, 'created_at' => $start->subDays(3)];
                if ($status === 'returned') {
                    $protocols[] = $this->protocol($t, $v['id'], $id, 'pickup', $km, $start, $d['user']);
                    $protocols[] = $this->protocol($t, $v['id'], $id, 'return', $km + $driven, $end, $d['user']);
                    $events[] = ['tenant_id' => $t, 'pool_booking_id' => $id, 'type' => 'returned', 'actor_id' => $d['user'], 'payload' => json_encode(['driven_km' => $driven]), 'created_at' => $end];
                    $km += $driven;
                }
            }
            // Future: confirmed bookings in the next two weeks (not on the unavailable cars)
            if ($pi === 1 || $pi === count($pool) - 2) {
                continue;
            }
            $cursor = $this->today->addDays(1)->setTime(8, 0);
            for ($n = 0; $n < 3; $n++) {
                $start = $cursor->addDays(mt_rand(0, 4))->setTime(mt_rand(7, 13), 0);
                $end = $start->addHours(mt_rand(3, 10));
                $cursor = $end->addDay();
                $d = $eligible[mt_rand(0, count($eligible) - 1)];
                $id = $nextId++;
                $bookings[] = $this->booking($id, $t, $v['id'], $d, $start, $end, $purposes, mt_rand(1, 6) === 1 ? 'requested' : 'confirmed', null, null, $staff);
                $events[] = ['tenant_id' => $t, 'pool_booking_id' => $id, 'type' => 'created', 'actor_id' => $d['user'], 'payload' => null, 'created_at' => now()];
            }
        }
        // The prepared driver accounts each get an upcoming booking.
        foreach ($drivers as $d) {
            if ($d['named'] !== null) {
                $v = $pool[count($pool) - 1];
                $start = $this->today->addDays(20 + $d['index'])->setTime(9, 0);
                $id = $nextId++;
                $bookings[] = $this->booking($id, $t, $v['id'], $d, $start, $start->addHours(6), $purposes, 'confirmed', null, null, $staff);
            }
        }
        foreach (['pool_bookings' => $bookings, 'booking_events' => $events, 'handover_protocols' => $protocols] as $table => $rows) {
            foreach (array_chunk($rows, 1000) as $chunk) {
                DB::table($table)->insert($chunk);
            }
        }
    }

    private function booking(int $id, int $t, int $vehicle, array $d, CarbonImmutable $start, CarbonImmutable $end, array $purposes, string $status, ?int $startKm, ?int $endKm, array $staff): array
    {
        return ['id' => $id, 'tenant_id' => $t, 'vehicle_id' => $vehicle, 'driver_id' => $d['id'], 'starts_at' => $start, 'ends_at' => $end,
            'purpose' => $purposes[mt_rand(0, count($purposes) - 1)], 'destination' => $this->faker->city(), 'status' => $status,
            'start_km' => $startKm, 'end_km' => $endKm, 'created_by' => $d['user'], 'created_at' => $start->subDays(3), 'updated_at' => $end];
    }

    private function protocol(int $t, int $vehicle, int $booking, string $type, int $km, CarbonImmutable $at, int $user): array
    {
        return ['tenant_id' => $t, 'vehicle_id' => $vehicle, 'pool_booking_id' => $booking, 'vehicle_assignment_id' => null, 'type' => $type, 'km' => $km,
            'fuel_level' => mt_rand(3, 8), 'clean' => mt_rand(1, 8) > 1, 'damage_noted' => false, 'notes' => null, 'recorded_by' => $user, 'recorded_at' => $at];
    }

    private function outbox(int $t, array $staff, string $domain): void
    {
        $rows = [];
        foreach (range(1, 6) as $i) {
            $rows[] = ['tenant_id' => $t, 'to_email' => "admin@{$domain}", 'subject' => 'Eskalation: Führerscheinkontrolle überfällig', 'body' => 'Beispielnachricht aus dem täglichen Lauf (Demo).', 'created_at' => $this->today->subDays($i)->setTime(5, 30)];
        }
        DB::table('mail_outbox')->insert($rows);
        DB::table('audit_logs')->insert([
            ['tenant_id' => $t, 'user_id' => $staff['admin'], 'action' => 'settings.updated', 'subject_type' => 'TenantSetting', 'subject_id' => null, 'changes' => json_encode(['licence_check_interval_months' => 6]), 'ip' => '10.0.0.0', 'created_at' => $this->today->subDays(40)],
            ['tenant_id' => $t, 'user_id' => $staff['disponent'], 'action' => 'licence_check.passed', 'subject_type' => 'LicenceCheck', 'subject_id' => 1, 'changes' => null, 'ip' => '10.0.0.0', 'created_at' => $this->today->subDays(2)],
        ]);
    }

    private function cost(int $t, int $vehicle, string $category, int $cents, CarbonImmutable $on, string $text, ?string $sourceType = null, ?int $sourceId = null): array
    {
        return ['tenant_id' => $t, 'vehicle_id' => $vehicle, 'category' => $category, 'amount_cents' => $cents, 'booked_on' => $on->toDateString(), 'description' => $text,
            'source_type' => $sourceType, 'source_id' => $sourceId, 'created_by' => null, 'created_at' => $on, 'updated_at' => $on];
    }

    private function deadline(int $t, int $vehicle, string $type, CarbonImmutable $due): array
    {
        return ['tenant_id' => $t, 'vehicle_id' => $vehicle, 'type' => $type, 'due_on' => $due->toDateString(), 'status' => 'open', 'done_at' => null, 'done_by' => null, 'note' => null,
            'reminded_at' => null, 'created_at' => now(), 'updated_at' => now()];
    }

    private function vin(): string
    {
        $chars = 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789';
        $vin = 'W';
        for ($i = 0; $i < 16; $i++) {
            $vin .= $chars[mt_rand(0, strlen($chars) - 1)];
        }

        return $vin;
    }

    private function mail(string $first, string $last, int $i, string $domain): string
    {
        $slug = fn ($s) => preg_replace('/[^a-z]/', '', strtr(mb_strtolower($s), ['ä' => 'ae', 'ö' => 'oe', 'ü' => 'ue', 'ß' => 'ss']));

        return $slug($first).'.'.$slug($last).($i > 0 ? $i : '').'@'.$domain;
    }
}
