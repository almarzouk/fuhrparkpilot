# FuhrparkPilot

Fuhrparkmanagement für mittelständische Unternehmen: Fahrzeuge und Fahrer, gesetzlich gebotene Führerscheinkontrolle, Fristen (HU, UVV, Inspektion, Leasingende), UVV-Prüfungen mit Prüfbericht, Fahrerunterweisungen, Poolfahrzeug-Buchung mit Übergabeprotokoll, Schadenmanagement mit Werkstattauftrag sowie Kosten, TCO und Leasing-Prognose.

**Live-Demo:** https://fuhrparkpilot.152-239-127-121.sslip.io (Demo-Umgebung, keine echten Daten, nächtlicher Reset um 04:10 Uhr)

| Rolle | E-Mail | Passwort |
| --- | --- | --- |
| Fuhrparkleitung | `demo.admin@nordlicht.example` | `FuhrparkPilot-Demo-2026` |
| Disposition | `demo.disponent@nordlicht.example` | `FuhrparkPilot-Demo-2026` |
| Fahrer/in | `demo.fahrer@nordlicht.example` | `FuhrparkPilot-Demo-2026` |
| Prüfer/Werkstatt | `demo.pruefer@nordlicht.example` | `FuhrparkPilot-Demo-2026` |
| Controlling | `demo.controlling@nordlicht.example` | `FuhrparkPilot-Demo-2026` |
| Fuhrparkleitung zweites Unternehmen | `demo.admin@bauer-haustechnik.example` | `FuhrparkPilot-Demo-2026` |

Demo-Zugänge können alles ansehen, aber nichts ändern; das erzwingt die API.

## Screenshots

| Desktop | |
| --- | --- |
| ![Übersicht](docs/screenshots/desktop-dashboard.png) | ![Fahrzeug im Detail](docs/screenshots/desktop-fahrzeug.png) |
| ![Führerscheinkontrolle](docs/screenshots/desktop-kontrollen.png) | ![Poolfahrzeug buchen](docs/screenshots/desktop-pool.png) |

| Mobil | | |
| --- | --- | --- |
| ![Mein Bereich](docs/screenshots/mobile-mein.png) | ![Schaden melden](docs/screenshots/mobile-schaden.png) | ![Startseite](docs/screenshots/mobile-start.png) |

## Funktionen

- **Führerscheinkontrolle (§ 21 StVG):** Turnus pro Unternehmen einstellbar, Kontrolle vor der ersten Übergabe, Erinnerung, Eskalation an die Fuhrparkleitung, Nachweis ohne Kopie des Führerscheins, keine Selbstprüfung. Pflichtumtausch alter Kartenführerscheine wird nach Ausstellungsjahr berechnet; Papierführerscheine werden zur manuellen Prüfung markiert, weil das System bewusst kein Geburtsdatum speichert.
- **Sperrlogik:** Ohne gültige Kontrolle, mit abgelaufener Klasse (z. B. C/CE nach fünf Jahren) oder fehlender Klasse wird keine Zuordnung aktiv und keine Übergabe erfasst. Fahrzeuge mit überfälliger HU/UVV oder „nicht verkehrssicher“ sind gesperrt.
- **Fristen:** HU, UVV, Inspektion, Reifen, Versicherung, Leasingende; iCal-Export; tägliche Erinnerungen.
- **UVV-Prüfung (DGUV Vorschrift 70):** Prüfaufträge an Sachkundige, Checkliste je Fahrzeugart, erheblicher Mangel sperrt das Fahrzeug, Prüfbericht als PDF, nächste Frist wird automatisch angelegt.
- **Poolbuchung:** Verfügbarkeit mit Sperrgründen, Doppelbuchungen per Datenbanksperre ausgeschlossen, optional Genehmigung, Übergabeprotokoll (km, Tank, Sauberkeit, Schaden) als PDF.
- **Schäden:** Meldung mit Fotos (auch mobil), Statusablauf, Werkstattauftrag, Kostenbuchung auf das Fahrzeug.
- **Kosten:** Tankkarten-CSV-Import mit Fehlerprotokoll, Kosten je Kilometer, TCO-Bericht, Leasing-Prognose für Mehrkilometer, CSV-Export (Excel-kompatibel, gegen Formel-Injection geschützt).
- **Unterweisungen (§ 12 ArbSchG):** jährliche Fahrerunterweisung mit Lesebestätigung und Liste der Fehlenden.
- **Datenschutz:** Rollen nach Need-to-know (Controlling sieht keine Führerscheindaten, Fahrer sehen bei fremden Buchungen nur „belegt“), Datenauskunft als JSON, Anonymisierung nach Löschfrist, Audit-Protokoll mit gekürzten IP-Adressen.
- **Mandantenfähig:** jede Tabelle trägt `tenant_id`, ein globaler Scope filtert jede Abfrage; fremde Datensätze liefern 404.

## Technik

| Bereich | Stack |
| --- | --- |
| API | Laravel 13 (PHP 8.4), MySQL 8.4, Sanctum (SPA-Session, httpOnly-Cookie), Policies, Datenbank-Queue und Scheduler, dompdf |
| Frontend | Next.js 16 (App Router), TypeScript, Tailwind CSS 4, TanStack Query, react-hook-form + zod, next-intl (Deutsch und Englisch) |
| Tests | PHPUnit (Feature- und Unit-Tests gegen MySQL, inkl. paralleler Buchung), Playwright (Hauptablauf über vier Rollen, Zugriffsschutz) mit axe (WCAG 2.1 AA) |
| Betrieb | Docker Compose (FrankenPHP, Node) hinter Caddy (HTTPS), GitHub Actions |

Mehr dazu: [Architektur](docs/architektur.md), [Betrieb](docs/betrieb.md).

## Lokal starten

Voraussetzungen: PHP 8.4 mit `pdo_mysql`, `gd`, `intl`; Composer; Node.js 24; MySQL 8.4 mit einer Datenbank `fuhrparkpilot` (und `fuhrparkpilot_test` für die Tests).

```bash
cd api
cp .env.example .env          # Datenbankzugang und SEED_PRIVATE_PASSWORD eintragen
composer install
php artisan key:generate
php artisan migrate:fresh --seed
php artisan serve --port=8860
```

```bash
cd frontend
npm ci
npm run dev                   # http://localhost:3860
```

Tests:

```bash
cd api && php artisan test
cd frontend && E2E_STAFF_PASSWORD=… npx playwright test
```

## Lizenz

MIT. Alle Personen, Unternehmen, Fahrzeuge und Kennzeichen in den Demodaten sind erfunden.
