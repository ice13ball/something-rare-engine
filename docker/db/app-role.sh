#!/bin/bash
# Runs once, when the database container starts with an empty volume: the application's database and its account.
# The application is the owner of its database and nothing more: no superuser, no new databases or roles.
# For a PostgreSQL of your own: PGHOST=… PGUSER=(superuser) DB_NAME=abyssal DB_PASSWORD=… docker/db/app-role.sh
set -eu
: "${DB_PASSWORD:?set DB_PASSWORD in docker/.env}"
PGUSER=${PGUSER:-${POSTGRES_USER:-postgres}}; export PGUSER
# The name abyssal_user is fixed: the schema gives its tables to it.
psql -v ON_ERROR_STOP=1 -d postgres -v pw="$DB_PASSWORD" -v db="${DB_NAME:-abyssal}" <<'SQL'
CREATE ROLE abyssal_user LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD :'pw';
CREATE DATABASE :"db" OWNER abyssal_user TEMPLATE template0;
REVOKE CONNECT ON DATABASE :"db" FROM PUBLIC;
\connect :"db"
CREATE EXTENSION postgis;
SQL
