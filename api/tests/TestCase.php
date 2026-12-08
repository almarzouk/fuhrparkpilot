<?php

namespace Tests;

use App\Enums\Role;
use App\Models\Driver;
use App\Models\LicenceCheck;
use App\Models\Tenant;
use App\Models\TenantSetting;
use App\Models\User;
use App\Models\Vehicle;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    protected function tenant(string $name = 'Testfirma GmbH'): Tenant
    {
        $t = Tenant::create(['name' => $name, 'slug' => str()->slug($name).'-'.str()->random(5)]);
        TenantSetting::create(['tenant_id' => $t->id]);

        return $t;
    }

    protected function user(Tenant $t, Role $role, bool $demo = false): User
    {
        return User::create([
            'tenant_id' => $t->id, 'name' => ucfirst($role->value).' Test', 'email' => $role->value.'-'.str()->random(8).'@test.example',
            'password' => 'Secret-Password-123', 'role' => $role, 'is_demo' => $demo,
        ]);
    }

    protected function vehicle(Tenant $t, array $attrs = []): Vehicle
    {
        return Vehicle::create([
            'tenant_id' => $t->id, 'plate' => 'HH-T '.random_int(1000, 9999), 'make' => 'VW', 'model' => 'Golf',
            'vehicle_type' => 'pkw', 'usage_type' => 'pool', 'required_licence_class' => 'B', 'fuel_type' => 'diesel',
            'odometer_km' => 10000, 'status' => 'active', ...$attrs,
        ]);
    }

    /** A driver with a B licence; $checked = a passed check yesterday plus the next open one. */
    protected function driver(Tenant $t, ?User $user = null, bool $checked = true, array $classes = ['B']): Driver
    {
        $d = Driver::create([
            'tenant_id' => $t->id, 'user_id' => $user?->id, 'personnel_no' => 'P'.random_int(10000, 99999),
            'first_name' => 'Erika', 'last_name' => 'Muster', 'status' => 'active', 'email' => 'erika'.random_int(1, 99999).'@test.example',
        ]);
        $l = $d->licence()->create(['tenant_id' => $t->id, 'issued_on' => '2015-05-05', 'expires_on' => '2030-05-05', 'document_type' => 'card']);
        foreach ($classes as $c) {
            $l->classes()->create(['class' => $c]);
        }
        if ($checked) {
            LicenceCheck::create(['tenant_id' => $t->id, 'driver_id' => $d->id, 'due_on' => today()->subDay(), 'status' => 'passed', 'performed_at' => now()->subDay(), 'original_seen' => true, 'classes_seen' => $classes]);
            LicenceCheck::create(['tenant_id' => $t->id, 'driver_id' => $d->id, 'due_on' => today()->addMonths(6), 'status' => 'open']);
        }

        return $d;
    }
}
