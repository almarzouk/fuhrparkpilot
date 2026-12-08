#!/bin/sh
# Caches config, routes and views with the runtime environment, then runs the command
# (web server, queue worker or scheduler: see deploy/compose.yml).
set -e
php artisan config:cache >/dev/null
php artisan route:cache >/dev/null
php artisan view:cache >/dev/null
exec "$@"
