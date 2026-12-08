<?php

namespace Tests\Feature;

use App\Actions\BookingActions;
use App\Domain\DomainException;
use App\Enums\Role;
use Carbon\CarbonImmutable;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * Concurrency: while one transaction holds the vehicle row lock (booking in progress), a second
 * booking for the same vehicle must wait; it cannot slip in between the overlap check and the insert.
 * Uses a second real database connection and committed data (no wrapping test transaction).
 */
class BookingLockTest extends TestCase
{
    use DatabaseMigrations;

    public function test_second_booking_waits_for_the_vehicle_lock_and_then_sees_the_overlap(): void
    {
        $t = $this->tenant();
        $u = $this->user($t, Role::Fahrer);
        $driver = $this->driver($t, $u);
        $v = $this->vehicle($t);
        $start = CarbonImmutable::now()->addHour()->startOfMinute();

        config(['database.connections.second' => config('database.connections.mysql')]);
        $second = DB::connection('second');
        $second->statement('SET SESSION innodb_lock_wait_timeout = 1');

        DB::beginTransaction();
        try {
            BookingActions::create($v, $driver, $start, $start->addHours(2), 'A', null, $u); // holds the lock until commit
        } catch (DomainException $e) {
            $this->fail(json_encode($e->reasons));
        }

        $second->beginTransaction();
        try {
            $second->table('vehicles')->where('id', $v->id)->lockForUpdate()->first();
            $this->fail('The second transaction should have waited for the row lock.');
        } catch (QueryException $e) {
            $this->assertStringContainsString('Lock wait timeout', $e->getMessage());
        } finally {
            $second->rollBack();
        }
        DB::commit();

        $this->expectException(DomainException::class);
        BookingActions::create($v, $driver, $start->addMinutes(30), $start->addHours(3), 'B', null, $u);
    }
}
