<?php

namespace Tests\Unit;

use App\Domain\Leasing;
use App\Domain\LicenceRules;
use App\Models\LeasingContract;
use Carbon\CarbonImmutable;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class LicenceRulesTest extends TestCase
{
    public function test_higher_classes_imply_lower_ones(): void
    {
        $today = CarbonImmutable::parse('2026-12-08');
        $this->assertTrue(LicenceRules::covers(LicenceRules::effectiveClasses([['class' => 'CE']], $today), 'B'));
        $this->assertTrue(LicenceRules::covers(LicenceRules::effectiveClasses([['class' => 'C1E']], $today), 'C1'));
        $this->assertFalse(LicenceRules::covers(LicenceRules::effectiveClasses([['class' => 'B']], $today), 'C1'));
        $this->assertFalse(LicenceRules::covers(LicenceRules::effectiveClasses([['class' => 'BE']], $today), 'C1'));
    }

    public function test_expired_truck_class_no_longer_counts(): void
    {
        $today = CarbonImmutable::parse('2026-12-08');
        $classes = LicenceRules::effectiveClasses([['class' => 'B'], ['class' => 'C1', 'valid_until' => CarbonImmutable::parse('2026-12-01')]], $today);
        $this->assertFalse(LicenceRules::covers($classes, 'C1'));
        $this->assertTrue(LicenceRules::covers($classes, 'B'));
    }

    #[DataProvider('exchangeCases')]
    public function test_pflichtumtausch_deadline(string $issued, ?string $deadline): void
    {
        $this->assertSame($deadline, LicenceRules::exchangeDeadline('card', CarbonImmutable::parse($issued))?->toDateString());
    }

    public static function exchangeCases(): array
    {
        return [
            '1999–2001' => ['2000-06-01', '2026-01-19'],
            '2002–2004' => ['2003-03-10', '2027-01-19'],
            '2005–2007' => ['2007-12-31', '2028-01-19'],
            '2008' => ['2008-05-01', '2029-01-19'],
            '2012' => ['2012-05-01', '2033-01-19'],
            'new card' => ['2013-02-01', null],
        ];
    }

    public function test_exchange_status(): void
    {
        $today = CarbonImmutable::parse('2026-12-08');
        $this->assertSame('soon', LicenceRules::exchangeStatus('card', CarbonImmutable::parse('2003-01-01'), $today));
        $this->assertSame('overdue', LicenceRules::exchangeStatus('card', CarbonImmutable::parse('2000-01-01'), $today));
        $this->assertSame('none', LicenceRules::exchangeStatus('card', CarbonImmutable::parse('2010-01-01'), $today));
        $this->assertSame('manual', LicenceRules::exchangeStatus('paper', CarbonImmutable::parse('1990-01-01'), $today));
    }

    public function test_leasing_forecast_extrapolates_linearly(): void
    {
        $c = new LeasingContract(['start_date' => '2026-01-01', 'end_date' => '2028-12-31', 'start_km' => 10000, 'included_km' => 90000, 'extra_km_cents' => 10]);
        $f = Leasing::forecast($c, 50000, CarbonImmutable::parse('2026-12-31'));
        $this->assertSame(40000, $f['driven_km']);
        $this->assertEqualsWithDelta(120000, $f['forecast_km'], 500);
        $this->assertGreaterThan(29000, $f['over_km']);
        $this->assertSame($f['over_km'] * 10, $f['extra_cost_cents']);
    }
}
