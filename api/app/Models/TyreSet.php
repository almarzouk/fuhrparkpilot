<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TyreSet extends Model
{
    use BelongsToTenant;

    protected $table = 'tyre_sets';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'mounted' => 'boolean',
            'tread_mm' => 'float',
        ];
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }
}
