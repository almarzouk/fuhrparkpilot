<?php

namespace App\Domain;

use App\Models\AuditLog;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;

/** Append-only audit trail. IP addresses are truncated (last octet removed) for data minimisation. */
final class Audit
{
    public static function log(string $action, ?Model $subject = null, array $changes = [], ?int $tenantId = null): void
    {
        $user = Auth::user();
        AuditLog::create([
            'tenant_id' => $tenantId ?? $user?->tenant_id ?? $subject?->tenant_id,
            'user_id' => $user?->id,
            'action' => $action,
            'subject_type' => $subject ? class_basename($subject) : null,
            'subject_id' => $subject?->getKey(),
            'changes' => $changes ?: null,
            'ip' => self::maskIp(request()?->ip()),
            'created_at' => now(),
        ]);
    }

    public static function maskIp(?string $ip): ?string
    {
        if (! $ip) {
            return null;
        }
        if (str_contains($ip, ':')) {
            return implode(':', array_slice(explode(':', $ip), 0, 3)).'::';
        }
        $parts = explode('.', $ip);
        $parts[3] = '0';

        return implode('.', $parts);
    }
}
