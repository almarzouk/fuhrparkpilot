# Architektur

## Überblick

```
Browser ──HTTPS──> Caddy ──/api/*──> FrankenPHP (Laravel API) ──> MySQL 8.4
                         └─────────> Next.js (Server Components + Client)
                                     Queue-Worker und Scheduler: gleiches Laravel-Image
```

Browser und API teilen sich eine Domain. Die Anmeldung ist eine Sanctum-SPA-Session: ein httpOnly-Cookie und ein CSRF-Token (`XSRF-TOKEN`), keine Tokens im JavaScript.

## Backend (api/)

| Ordner | Inhalt |
| --- | --- |
| `app/Domain` | Reine Fachregeln ohne HTTP: `LicenceRules` (Klassen, Pflichtumtausch, Sperrgründe), `VehicleAvailability`, `Leasing`, `Audit`, `Outbox`, `Anonymizer` |
| `app/Actions` | Anwendungsfälle mit Transaktionen: Buchung, Übergabe, Kontrolle abschließen, Zuordnung, Schaden, UVV-Prüfung, Tank-Import |
| `app/Http/Controllers/Api` | Dünne Controller: validieren, autorisieren, Action aufrufen, Resource zurückgeben |
| `app/Policies` | Rechte pro Datensatz (eigene Buchung, zugewiesener Prüfauftrag, eigener Schaden) |
| `app/Http/Middleware` | `EnsureRole` (Rollen je Routengruppe), `BlockDemoWrites` (Demo nur lesend), `SetLocale` |
| `app/Models/Concerns/BelongsToTenant` | Globaler Scope und automatisches Setzen von `tenant_id` |

Fehler kommen einheitlich als RFC 9457 (`application/problem+json`) mit `code`, `detail`, optional `errors` und `reasons` (z. B. Sperrgründe einer Buchung).

### Wichtige Regeln

- **Keine Doppelbuchung:** Die Buchung sperrt die Fahrzeugzeile (`SELECT … FOR UPDATE`) und prüft Überschneidungen in derselben Transaktion. Ein Test startet zwei Verbindungen gleichzeitig.
- **Kilometerstand nur aufwärts:** Korrekturen nach unten nur durch die Fuhrparkleitung mit Begründung, protokolliert.
- **Schaden-Status:** feste Übergänge (`reported → assessment → workshop → repaired → closed`).
- **Kontrolle:** Wer kontrolliert, darf nicht der eigene Fahrer sein. Eine bestandene Kontrolle aktiviert wartende Zuordnungen und legt die nächste fällige an.

### Zeitpläne

| Befehl | Zeit (Europe/Berlin) | Zweck |
| --- | --- | --- |
| `fleet:daily` | 05:30 | Erinnerungen und Eskalationen (Kontrollen, Fristen), Löschfristen |
| `demo:reset --force` | 04:10 | Nur mit `DEMO_MODE=true`: Datenbank neu aufsetzen |

## Frontend (frontend/)

Next.js App Router. Öffentliche Seiten (Start, Anmeldung, Impressum, Datenschutz, Barrierefreiheit) und der Bereich `/app` mit rollenabhängiger Navigation. Daten über TanStack Query, Filter im URL-Zustand, jede Liste mit Lade-, Fehler- und Leerzustand. Rechte im Frontend sind nur Komfort: die API entscheidet.
