#!/bin/bash
# Restore a dump from the backup directory, or one brought from another host.
#   docker compose -f docker/compose.yaml run --rm db-restore FILE
# It is restored beside the current database and only then takes its name; the current one stays as NAME_before_TIME.
# Stop everything that uses the database first. Needs room for both.
set -euo pipefail
FILE=${1:?name of a file in the backup directory}; cd /backups; [ -r "$FILE" ] || { echo "no such file: $FILE" >&2; exit 1; }
DB=${DB_NAME:-abyssal}; NEW="${DB}_restore"; OLD="${DB}_before_$(date -u +%Y%m%d_%H%M%S)"
ADMIN_PASSWORD=${PGPASSWORD:?}; APP_PASSWORD=${DB_PASSWORD:?}
sql() { psql -X -q -v ON_ERROR_STOP=1 -v db="$DB" -v new="$NEW" -v old="$OLD" -d "$@"; }
busy() { psql -XAtd postgres -v db="$DB" <<<"SELECT count(*) FROM pg_stat_activity WHERE datname = :'db'"; }
[ "$(busy)" = 0 ] || { echo "$DB is in use: stop the API, the manager and the syncs first" >&2; exit 1; }
sql postgres <<'S'
DROP DATABASE IF EXISTS :"new";
CREATE DATABASE :"new" OWNER abyssal_user TEMPLATE template0;
REVOKE CONNECT ON DATABASE :"new" FROM PUBLIC;
S
# The superuser adds the extensions on this list. The dump itself is run by the application's account, in a connection of its
# own: a file from elsewhere can do no more than the application could.
pg_restore -l "$FILE" | sed -nE 's/^[0-9]+; [0-9]+ [0-9]+ EXTENSION - ([a-z_]+) *$/\1/p' | while read -r ext; do
    case "$ext" in
        postgis|pg_trgm) echo "CREATE EXTENSION \"$ext\" SCHEMA public;" ;;
        *) echo "the dump wants the extension $ext, which is not on the list in restore.sh" >&2; exit 1 ;;
    esac
done | sql "$NEW"
# PostGIS brings its table of coordinate systems itself, and it belongs to the superuser.
LIST=$(mktemp); pg_restore -l "$FILE" | grep -v ' TABLE DATA public spatial_ref_sys ' > "$LIST"
export PGPASSWORD=$APP_PASSWORD
pg_restore -L "$LIST" -U abyssal_user --exit-on-error --no-owner --no-acl --no-comments -j "${RESTORE_JOBS:-4}" -d "$NEW" "$FILE"
echo 'ANALYZE;' | sql "$NEW" -U abyssal_user 2>/dev/null        # its warnings are about the extensions' own tables
export PGPASSWORD=$ADMIN_PASSWORD
sql postgres <<'S'
BEGIN;
ALTER DATABASE :"db" RENAME TO :"old";
ALTER DATABASE :"new" RENAME TO :"db";
COMMIT;
S
echo "restored $FILE into $DB; the previous database is $OLD (remove it with: DROP DATABASE \"$OLD\")"
