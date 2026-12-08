# Betrieb

## Voraussetzungen auf dem Server

- Docker mit Compose
- Gemeinsamer Caddy (HTTPS) und MySQL 8.4 im externen Docker-Netz `edge`
- Eine eigene Datenbank und ein eigener Datenbanknutzer nur für FuhrparkPilot

## Erstinstallation

```bash
# Quellcode auf den Server kopieren, dann:
cp deploy/.env.example deploy/.env && chmod 600 deploy/.env   # Werte eintragen
docker compose -f deploy/compose.yml build
docker compose -f deploy/compose.yml run --rm api php artisan key:generate --show   # in .env als APP_KEY
docker compose -f deploy/compose.yml run --rm api php artisan migrate --force
docker compose -f deploy/compose.yml run --rm api php artisan db:seed --force      # nur Demo
docker compose -f deploy/compose.yml up -d
# deploy/fuhrparkpilot.caddy mit echtem Hostnamen in die Caddy-Sites legen und Caddy neu laden
```

## Aktualisieren

```bash
docker compose -f deploy/compose.yml build
docker compose -f deploy/compose.yml run --rm api php artisan migrate --force
docker compose -f deploy/compose.yml up -d
```

## Demo-Modus

`DEMO_MODE=true` und `NEXT_PUBLIC_DEMO_MODE=true`: Demo-Konten sind schreibgeschützt (403 `demo_read_only`), ein Hinweisbanner wird angezeigt und der Scheduler setzt die Daten jede Nacht um 04:10 Uhr zurück.

## Sicherung

Die Datenbank wird mit dem täglichen MySQL-Dump des Servers gesichert. Hochgeladene Dateien (Schadenfotos, Fahrzeugdokumente) liegen im Volume `fuhrparkpilot_storage`.

## Speicher

| Dienst | Limit |
| --- | --- |
| api | 384 MB |
| queue | 256 MB |
| scheduler | 256 MB |
| web | 384 MB |
