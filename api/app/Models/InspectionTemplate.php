<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class InspectionTemplate extends Model
{
    use BelongsToTenant;

    protected $table = 'inspection_templates';

    protected $guarded = ['id'];

    public function items(): HasMany
    {
        return $this->hasMany(InspectionTemplateItem::class);
    }
}
