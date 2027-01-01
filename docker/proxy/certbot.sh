#!/bin/sh
# Gets the certificate and keeps it valid: asks twice a day, certbot renews it in the last third of its life.
set -u
: "${SITE_DOMAIN:?set SITE_DOMAIN in docker/.env}" "${LE_EMAIL:?set LE_EMAIL in docker/.env}"
trap 'exit 0' TERM INT
sleep 5                                     # nginx has to answer the challenge
while :; do
    if certbot certonly --non-interactive --agree-tos --email "$LE_EMAIL" --server "$ACME_SERVER" \
        --webroot -w /var/www/acme --cert-name abyssal --keep-until-expiring --renew-with-new-domains \
        -d "$SITE_DOMAIN" ${API_DOMAIN:+-d "$API_DOMAIN"}; then
        pause=43200
    else
        pause=3600                          # Let's Encrypt allows five failures an hour
    fi
    sleep "$pause" & wait $!
done
