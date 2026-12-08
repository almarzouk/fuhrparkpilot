<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DamagePhoto extends Model
{
    use BelongsToTenant;

    protected $table = 'damage_photos';

    protected $guarded = ['id'];

    public function damage(): BelongsTo
    {
        return $this->belongsTo(Damage::class);
    }
}
