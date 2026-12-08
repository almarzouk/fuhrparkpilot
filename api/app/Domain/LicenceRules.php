<?php

namespace App\Domain;

use App\Models\Driver;
use App\Models\LicenceCheck;
use App\Models\TenantSetting;
use App\Models\Vehicle;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;

/**
 * Pure rules around driving licences (§ 21 StVG Halterhaftung, § 23 FeV, Pflichtumtausch).
 * Kept free of HTTP and persistence details so they are easy to unit-test.
 */
final class LicenceRules
{
    /** Holding the key class implies these classes (simplified German class system). */
    private const IMPLIES = [
        'CE' => ['C', 'C1E', 'C1', 'BE', 'B'],
        'C' => ['C1', 'B'],
        'C1E' => ['C1', 'BE', 'B'],
        'C1' => ['B'],
        'BE' => ['B'],
        'B' => [],
    ];

    public const CLASSES = ['B', 'BE', 'C1', 'C1E', 'C', 'CE'];

    /**
     * @param  array<int, array{class: string, valid_until?: ?CarbonInterface}>  $held
     * @return list<string>
     */
    public static function effectiveClasses(array $held, CarbonInterface $on): array
    {
        $result = [];
        foreach ($held as $row) {
            $validUntil = $row['valid_until'] ?? null;
            if ($validUntil !== null && $validUntil->lt($on->startOfDay())) {
                continue; // e.g. C/CE not renewed after 5 years
            }
            $result[] = $row['class'];
            foreach (self::IMPLIES[$row['class']] ?? [] as $implied) {
                $result[] = $implied;
            }
        }

        return array_values(array_unique($result));
    }

    public static function covers(array $effectiveClasses, string $required): bool
    {
        return in_array($required, $effectiveClasses, true);
    }

    /**
     * Deadline for the mandatory exchange of old licences (Pflichtumtausch, Anlage 8e FeV).
     * Paper licences issued before 1999 depend on the holder's birth year, which this system
     * deliberately does not store; they are flagged for a manual check instead (null + flag).
     */
    public static function exchangeDeadline(string $documentType, CarbonInterface $issuedOn): ?CarbonImmutable
    {
        $year = (int) $issuedOn->format('Y');
        if ($documentType === 'paper' || $year < 1999) {
            return null;
        }
        if ($issuedOn->gte(CarbonImmutable::create(2013, 1, 19))) {
            return null; // new cards carry their own 15-year validity (expires_on)
        }
        $deadlineYear = match (true) {
            $year <= 2001 => 2026,
            $year <= 2004 => 2027,
            $year <= 2007 => 2028,
            $year === 2008 => 2029,
            $year === 2009 => 2030,
            $year === 2010 => 2031,
            $year === 2011 => 2032,
            default => 2033,
        };

        return CarbonImmutable::create($deadlineYear, 1, 19);
    }

    /** Returns the warning state of the exchange obligation: none, soon (< 12 months), overdue, manual. */
    public static function exchangeStatus(string $documentType, CarbonInterface $issuedOn, CarbonInterface $today): string
    {
        if ($documentType === 'paper' || (int) $issuedOn->format('Y') < 1999) {
            return 'manual';
        }
        $deadline = self::exchangeDeadline($documentType, $issuedOn);
        if ($deadline === null) {
            return 'none';
        }
        if ($deadline->lt($today)) {
            return 'overdue';
        }

        return $deadline->lte($today->copy()->addMonths(12)) ? 'soon' : 'none';
    }

    public static function lastPassedCheck(Driver $driver): ?LicenceCheck
    {
        return $driver->licenceChecks()->where('status', 'passed')->latest('performed_at')->first();
    }

    /**
     * Why a driver may not drive a vehicle right now. Empty list = allowed.
     * This is the single gate for assignments, booking confirmation and pickup.
     *
     * @return list<string> machine-readable reason codes
     */
    public static function blockers(Driver $driver, ?Vehicle $vehicle, TenantSetting $settings, ?CarbonInterface $on = null): array
    {
        $on = $on ? CarbonImmutable::instance($on) : CarbonImmutable::today();
        $reasons = [];

        if ($driver->status !== 'active') {
            $reasons[] = 'driver_inactive';
        }

        $licence = $driver->licence()->with('classes')->first();
        if (! $licence) {
            return [...$reasons, 'no_licence'];
        }
        if ($licence->expires_on && $licence->expires_on->lt($on)) {
            $reasons[] = 'licence_expired';
        }
        if (self::exchangeStatus($licence->document_type, $licence->issued_on, $on) === 'overdue') {
            $reasons[] = 'exchange_overdue';
        }

        $last = self::lastPassedCheck($driver);
        if (! $last || $last->performed_at->lt($on->subMonths($settings->licence_check_interval_months))) {
            $reasons[] = 'check_missing';
        }
        if ($driver->licenceChecks()->where('status', 'open')->whereDate('due_on', '<', $on)->exists()) {
            $reasons[] = 'check_overdue';
        }

        if ($vehicle) {
            $held = $licence->classes->map(fn ($c) => ['class' => $c->class, 'valid_until' => $c->valid_until])->all();
            if (! self::covers(self::effectiveClasses($held, $on), $vehicle->required_licence_class)) {
                $reasons[] = 'class_not_covered';
            }
        }

        return array_values(array_unique($reasons));
    }
}
