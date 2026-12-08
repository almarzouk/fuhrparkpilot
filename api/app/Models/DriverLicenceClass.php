<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DriverLicenceClass extends Model
{
    protected $table = 'driver_licence_classes';

    protected $guarded = ['id'];

    public $timestamps = false;

    protected function casts(): array
    {
        return [
            'valid_until' => 'date',
        ];
    }

    public function licence(): BelongsTo
    {
        return $this->belongsTo(DriverLicence::class, 'driver_licence_id');
    }
}
