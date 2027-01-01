#!/bin/bash
# Nightly dump of the database, made as the application's account; keeps the newest BACKUP_KEEP files.
#   backup.sh          stay and dump once a day after BACKUP_HOUR (UTC), and at once when there is no dump yet
#   backup.sh once     one dump now
#   backup.sh check    fails when the newest dump is older than 26 hours (health check)
set -u
cd /backups || exit 1
DB=${DB_NAME:-abyssal}; KEEP=${BACKUP_KEEP:-7}; HOUR=$((10#${BACKUP_HOUR:-2}))
umask 077
# The names carry the time, so the alphabetical order is the order of age.
dumps() { find . -maxdepth 1 -name "$DB-????-??-??T????.dump" -printf '%f\n' | sort -r; }

dump() {
    local out tmp last need free
    last=$(dumps | head -1)
    need=$(( (${last:+$(stat -c %s "$last")} + 0) * 3 / 2 + 1073741824 ))
    free=$(( $(df --output=avail -B1 . | tail -1) ))
    if [ "$free" -lt "$need" ]; then
        echo "backup: $((free >> 20)) MB free, $((need >> 20)) MB wanted; not started, so that the disk does not fill up" >&2
        return 1
    fi
    out="$DB-$(date -u +%FT%H%M).dump"; tmp=".$out.part"
    rm -f ."$DB"-*.part                                  # left by an interrupted run
    if pg_dump -Fc -Z zstd:3 -f "$tmp" -d "$DB" && pg_restore -l "$tmp" > /dev/null; then
        mv "$tmp" "$out"
        echo "backup: $out, $(($(stat -c %s "$out") >> 20)) MB"
        dumps | tail -n +$((KEEP + 1)) | while read -r old; do rm -f -- "$old" && echo "backup: removed $old"; done
    else
        rm -f "$tmp"; echo "backup: FAILED" >&2; return 1
    fi
}

case "${1:-}" in
    once)  dump ;;
    check) [ -n "$(find . -maxdepth 1 -name "$DB-*.dump" -mmin -1560 | head -1)" ] ;;
    *)  trap 'exit 0' TERM INT
        while :; do
            wait=600; last=$(dumps | head -1)
            if [ -z "$last" ] || { [ "$((10#$(date -u +%H)))" -ge "$HOUR" ] && [[ "$last" != "$DB-$(date -u +%F)"* ]]; }; then
                # An empty database is not worth a dump.
                if [ "$(psql -Atd "$DB" -c "SELECT pg_catalog.to_regclass('public.schema_migrations') IS NOT NULL" 2>/dev/null)" = t ]; then
                    dump || wait=3600
                else
                    wait=60
                fi
            fi
            sleep "$wait" & wait $!
        done ;;
esac
