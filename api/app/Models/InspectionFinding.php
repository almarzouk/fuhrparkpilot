<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class InspectionFinding extends Model
{
    use BelongsToTenant;

    protected $table = 'inspection_findings';

    protected $guarded = ['id'];

    public $timestamps = false;

    public function inspection(): BelongsTo
    {
        return $this->belongsTo(Inspection::class);
    }
}
