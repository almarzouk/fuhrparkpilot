<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Location extends Model
{
    use BelongsToTenant;

    protected $table = 'locations';

    protected $guarded = ['id'];

    public function vehicles(): HasMany
    {
        return $this->hasMany(Vehicle::class);
    }
}
