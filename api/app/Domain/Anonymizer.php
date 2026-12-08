<?php

namespace App\Domain;

use App\Models\Driver;
use Illuminate\Support\Facades\DB;

final class Anonymizer
{
    public static function driver(Driver $driver): void
    {
        DB::transaction(function () use ($driver) {
            $driver->licence?->classes()->delete();
            $driver->licence()->delete();
            $driver->licenceChecks()->update(['classes_seen' => null, 'restrictions_seen' => null, 'note' => null, 'expires_on_seen' => null]);
            $driver->update([
                'first_name' => 'Anonymisiert',
                'last_name' => '#'.$driver->id,
                'email' => null,
                'phone' => null,
                'status' => 'anonymized',
                'anonymized_at' => now(),
            ]);
            if ($driver->user) {
                $driver->user->update(['name' => 'Anonymisiert #'.$driver->id, 'email' => 'anonym-'.$driver->id.'-'.bin2hex(random_bytes(4)).'@invalid.example', 'is_active' => false]);
            }
        });
    }
}
