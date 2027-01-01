#!/bin/sh
# shellcheck disable=SC2016,SC2089,SC2090   # nginx variables and quotes are meant literally
# Writes the nginx configuration, starts nginx, and reloads it when the certificate appears or changes.
set -eu
: "${SITE_DOMAIN:?set SITE_DOMAIN in docker/.env}"
T=/templates; C=/etc/nginx/conf.d; CERT=/etc/letsencrypt/live/abyssal/fullchain.pem
if [ -f /proc/net/if_inet6 ]; then
    LISTEN6_HTTP="listen [::]:$HTTP_PORT;"; LISTEN6_HTTP_DEFAULT="listen [::]:$HTTP_PORT default_server;"
    LISTEN6_HTTPS="listen [::]:$HTTPS_PORT ssl;"; LISTEN6_HTTPS_DEFAULT="listen [::]:$HTTPS_PORT ssl default_server;"
else
    LISTEN6_HTTP=; LISTEN6_HTTP_DEFAULT=; LISTEN6_HTTPS=; LISTEN6_HTTPS_DEFAULT=
fi
export LISTEN6_HTTP LISTEN6_HTTP_DEFAULT LISTEN6_HTTPS LISTEN6_HTTPS_DEFAULT
VARS='${SITE_DOMAIN} ${API_DOMAIN} ${WEB_PORT} ${API_PORT} ${STANDBY_PORT} ${INTERNAL_PORT} ${HTTP_PORT} ${HTTPS_PORT}
${LISTEN6_HTTP} ${LISTEN6_HTTP_DEFAULT} ${LISTEN6_HTTPS} ${LISTEN6_HTTPS_DEFAULT} ${HTTP_ACTION}'

render() {
    rm -f "$C"/*.conf
    if [ -s "$CERT" ]; then
        HTTP_ACTION='return 301 https://$host$request_uri;'
        envsubst "$VARS" < "$T/tls.conf.template" > "$C/20-tls.conf"
        [ -z "${API_DOMAIN:-}" ] || envsubst "$VARS" < "$T/api.conf.template" > "$C/30-api.conf"
    else
        HTTP_ACTION='return 503 "No certificate yet: see docker logs sr-certbot\n";'
    fi
    export HTTP_ACTION
    envsubst "$VARS" < "$T/site.conf.template" > "$C/10-site.conf"
}
stamp() { sha256sum "$CERT" 2>/dev/null || echo none; }

render
nginx -t
(
    old=$(stamp)
    while sleep 30; do
        new=$(stamp)
        [ "$new" = "$old" ] && continue
        render
        if nginx -t 2>&1 && nginx -s reload; then old=$new; echo "proxy: certificate loaded"; fi
    done
) &
exec nginx -g 'daemon off;'
