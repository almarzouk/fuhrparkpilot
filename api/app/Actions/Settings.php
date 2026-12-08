<?php

namespace App\Actions;

use App\Models\TenantSetting;

final class Settings
{
    public static function for(int $tenantId): TenantSetting
    {
        return TenantSetting::withoutGlobalScopes()->firstOrCreate(['tenant_id' => $tenantId]);
    }
}
