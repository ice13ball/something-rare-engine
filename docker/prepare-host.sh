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
heavy=" abyssal-glodap abyssal-socat-points abyssal-argo-doxy abyssal-plankton "       # written only by the heavy imports
shared=" abyssal-socat-tiles abyssal-argo-tiles abyssal-plankton-tiles "              # written by an import, read by the API
for d in $(grep -oE 'CACHE_ROOT:-/var/cache\}/[a-z0-9-]+' compose.yaml | sed 's#.*/##' | sort -u); do
    case "$heavy$shared" in
        *" $d "*) install -d -m 2775 -o "$HEAVY_UID" -g "$RUN_GID" "$CACHE/$d" ;;
        *)        install -d -m 2775 -o "$RUN_UID" -g "$RUN_GID" "$CACHE/$d" ;;
    esac
done
for d in $heavy; do install -d -m 2775 -o "$HEAVY_UID" -g "$RUN_GID" "$CACHE/$d/tmp"; done
install -d -m 2775 -o "$RUN_UID" -g "$RUN_GID" "$CACHE/abyssal-vme/tmp" "$DATA_DIR" "$BLOG_IMAGES_DIR"
install -d -m 0750 -o "$RUN_UID" -g "$RUN_GID" "$STATE_DIR"
# The API does not start without a token for its /admin endpoints.
if [ ! -e "$STATE_DIR/admin-token" ]; then
    ( umask 077; head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n' > "$STATE_DIR/admin-token" )
    chown "$RUN_UID:$RUN_GID" "$STATE_DIR/admin-token"
fi
install -d -m 2775 -o "$HEAVY_UID" -g "$RUN_GID" "$WOD_ROOT/wod-download" "$WOD_ROOT/wod-tiles"
install -d -m 0755 "$NOTIFY_DIR" "$NOTIFY_CONF_DIR" "$GEOIP_DIR"
echo "ready"
