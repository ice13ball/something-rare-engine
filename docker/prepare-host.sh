#!/bin/bash
# Creates the directories the containers mount, with the owners set in docker/.env, and a random admin token.
#   sudo docker/prepare-host.sh
# Run it before the first start: Docker would create missing directories as root and the containers could not write.
# Safe to repeat: contents are left alone.
set -eu
cd "$(dirname "$0")"
[ -f .env ] || { echo "docker/.env is missing: copy .env.example first" >&2; exit 1; }
set -a; . ./.env; set +a
CACHE=${CACHE_ROOT:-/var/cache}
# Inside a directory a container account owns, work as that account: root would follow a link planted there.
as() { local uid=$1; shift; setpriv --reuid "$uid" --regid "$RUN_GID" --clear-groups "$@"; }
heavy=" abyssal-glodap abyssal-socat-points abyssal-argo-doxy abyssal-plankton "       # written only by the heavy imports
shared=" abyssal-socat-tiles abyssal-argo-tiles abyssal-plankton-tiles "              # written by an import, read by the API
for d in $(grep -oE 'CACHE_ROOT:-/var/cache\}/[a-z0-9-]+' compose.yaml | sed 's#.*/##' | sort -u); do
    case "$heavy$shared" in
        *" $d "*) install -d -m 2775 -o "$HEAVY_UID" -g "$RUN_GID" "$CACHE/$d" ;;
        *)        install -d -m 2775 -o "$RUN_UID" -g "$RUN_GID" "$CACHE/$d" ;;
    esac
done
for d in $heavy; do as "$HEAVY_UID" mkdir -p "$CACHE/$d/tmp"; done
as "$RUN_UID" mkdir -p "$CACHE/abyssal-vme/tmp"
install -d -m 2775 -o "$RUN_UID" -g "$RUN_GID" "$DATA_DIR" "$BLOG_IMAGES_DIR"
install -d -m 0750 -o "$RUN_UID" -g "$RUN_GID" "$STATE_DIR" "${BACKUP_DIR:-/srv/something-rare/backups}"
# The API does not start without a token for its /admin endpoints.
# shellcheck disable=SC2016
as "$RUN_UID" sh -c 'umask 077; set -C; [ -e "$1" ] || [ -L "$1" ] || od -An -N24 -tx1 /dev/urandom | tr -d " \n" > "$1"' \
    sh "$STATE_DIR/admin-token"
install -d -m 2775 -o "$HEAVY_UID" -g "$RUN_GID" "$WOD_ROOT/wod-download" "$WOD_ROOT/wod-tiles"
install -d -m 0755 "$NOTIFY_DIR" "$NOTIFY_CONF_DIR" "$GEOIP_DIR"
echo "ready"
