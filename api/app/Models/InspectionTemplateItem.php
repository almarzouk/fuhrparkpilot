<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class InspectionTemplateItem extends Model
{
    protected $table = 'inspection_template_items';

    protected $guarded = ['id'];

    public $timestamps = false;
}
