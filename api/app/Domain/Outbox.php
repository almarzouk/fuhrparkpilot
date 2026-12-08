<?php

namespace App\Domain;

use App\Models\MailOutbox;

/**
 * Every mail of the system goes through here. In this portfolio build mails are only written to the
 * in-app mailbox (no real delivery), so synthetic addresses never leave the server.
 */
final class Outbox
{
    public static function send(int $tenantId, string $to, string $subject, string $body): void
    {
        MailOutbox::create([
            'tenant_id' => $tenantId,
            'to_email' => $to,
            'subject' => $subject,
            'body' => $body,
            'created_at' => now(),
        ]);
    }
}
