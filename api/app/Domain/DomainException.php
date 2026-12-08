<?php

namespace App\Domain;

use RuntimeException;

/** A business rule was violated. Rendered as RFC 9457 problem (422) with a stable code. */
class DomainException extends RuntimeException
{
    /** @param list<string> $reasons */
    public function __construct(public readonly string $errorCode, string $message, public readonly array $reasons = [], public readonly int $status = 422)
    {
        parent::__construct($message);
    }
}
