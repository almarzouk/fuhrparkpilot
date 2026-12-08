<?php

namespace App\Enums;

enum Role: string
{
    case Admin = 'admin';             // Fuhrparkleiter
    case Disponent = 'disponent';     // Fuhrpark-Sachbearbeitung
    case Fahrer = 'fahrer';
    case Pruefer = 'pruefer';         // Prüfer / Werkstatt
    case Controlling = 'controlling'; // read-only, no licence data

    /** Roles that may see personal licence data (DSGVO: need-to-know). */
    public function seesLicenceData(): bool
    {
        return in_array($this, [self::Admin, self::Disponent], true);
    }
}
