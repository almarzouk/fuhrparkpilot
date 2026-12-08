<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Damage extends Model
{
    use BelongsToTenant;

    /** Allowed status transitions (state machine). */
    public const TRANSITIONS = [
        'reported' => ['assessment', 'closed'],
        'assessment' => ['workshop', 'closed'],
        'workshop' => ['repaired'],
        'repaired' => ['closed'],
        'closed' => [],
    ];

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['occurred_at' => 'datetime', 'third_party' => 'boolean'];
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }

    public function driver(): BelongsTo
    {
        return $this->belongsTo(Driver::class);
    }

    public function reporter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reported_by');
    }

    public function photos(): HasMany
    {
        return $this->hasMany(DamagePhoto::class);
    }

    public function events(): HasMany
    {
        return $this->hasMany(DamageEvent::class);
    }

    public function repairOrders(): HasMany
    {
        return $this->hasMany(RepairOrder::class);
    }
}
