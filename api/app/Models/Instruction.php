<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Instruction extends Model
{
    use BelongsToTenant;

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['due_on' => 'date', 'published_at' => 'datetime'];
    }

    public function confirmations(): HasMany
    {
        return $this->hasMany(InstructionConfirmation::class);
    }
}
