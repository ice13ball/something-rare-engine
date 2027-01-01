# Backend in containers

One image, one container per role. The API and three small services stay up; every data sync runs in a container that
works only while it has something to do. This is how the backend of
[something-rare.com](https://something-rare.com) runs; its PostgreSQL and nginx serve other products too and stay
outside Docker there, while a new installation gets both as containers. Everything is in one file, [`compose.yaml`](compose.yaml).

**To build it yourself, go to [Step by step on a new host](#step-by-step-on-a-new-host).**

```mermaid
flowchart LR
  proxy["<b>sr-proxy</b><br/>nginx, HTTPS"] --> api["<b>sr-api</b><br/>FastAPI, map tiles"]
  proxy -. "only while sr-api is replaced" .-> standby["sr-api-standby"]
  api <--> db[("PostgreSQL + PostGIS")]
  manager["<b>sr-manager</b><br/>decides what is due"] <--> db
  manager -- "start / state" --> gate["<b>sr-gate</b><br/>the only one with<br/>the Docker socket"]
  gate -- starts --> sync["<b>sr-sync</b><br/>44 light jobs,<br/>one at a time"]
  gate -- starts --> heavy["<b>7 heavy imports</b><br/>OBIS, GLODAP, SOCAT, Argo,<br/>WOD, plankton, VME model"]
  sources["data providers"] --> sync & heavy
  sync & heavy --> db
  house["sr-housekeeping<br/>usage totals, retention"] --> db
  db --> backup["sr-db-backup<br/>nightly dump"]
```

## Why it is built this way

- **A sync cannot take the site down.** Each container has its own memory limit, and under pressure the kernel ends an
  import before the API.
- **The schedule is a table.** `sync_requests` holds the queue and the history. The manager compares the last run of each
  job (`backend/jobs.py`) with its interval, so a restart neither loses nor repeats work.
- **Little power.** The backend containers run without root and without Linux capabilities, on a read-only file system. The manager cannot
  use Docker itself: it asks the gate (`backend/docker_gate.py`), which can only report the state of, or start, eight named
  containers.
- **No gap when the API is replaced.** Schema migration first, while the old version still serves; then a standby on a second
  port; then the new API; then the standby stops. The nginx in front knows both.
- **No secrets in the image.** Settings, data and the GeoIP files are mounted at run time.

## Step by step on a new host

The result: the map in a browser, its API, a database and the data syncs, all on one machine. The commands are meant to be
copied in this order, from one shell.

### 1. What you need

- Linux with [Docker Engine](https://docs.docker.com/engine/install/), its Compose plugin, `git` and `openssl`; your
  account in the group `docker`, and `sudo`. The containers use the host's network, so Docker Desktop is not covered.
- 4 GB of free memory to build the website and to look around; 16 GB to run every sync.
- About 15 GB of disk to start. With all layers the database holds about 50 GB, and the caches and downloads need more.
- Free ports 3000, 5432 and 8765 on 127.0.0.1. Nothing is opened to the outside until step 9, which needs 80 and 443.

### 2. Get the code

```bash
sudo install -d -o "$USER" /srv/something-rare
git clone https://github.com/ice13ball/something-rare-engine.git /srv/something-rare
cd /srv/something-rare
```

The paths in `docker/.env.example` assume this directory. If you choose another one, change them in the next step.

### 3. Settings

```bash
DB_PASSWORD=$(openssl rand -hex 16)           # the application
DB_ADMIN_PASSWORD=$(openssl rand -hex 16)     # the superuser, for restores
API_KEY=$(openssl rand -hex 24)

sed -e "s/^DB_PASSWORD=.*/DB_PASSWORD=$DB_PASSWORD/" \
    -e "s/^DB_ADMIN_PASSWORD=.*/DB_ADMIN_PASSWORD=$DB_ADMIN_PASSWORD/" \
    -e "s/^ABYSSAL_API_KEY=.*/ABYSSAL_API_KEY=$API_KEY/" \
    -e "s/^DOCKER_GID=.*/DOCKER_GID=$(getent group docker | cut -d: -f3)/" \
    docker/.env.example > docker/.env

cat > backend/.env <<EOF
DATABASE_URL=postgresql://abyssal_user:$DB_PASSWORD@127.0.0.1:5432/abyssal
ABYSSAL_API_KEY=$API_KEY
EOF
chmod 600 docker/.env backend/.env
```

`docker/.env` also holds the memory of the database. The defaults suit a small trial; for all layers on a 16 GB host use the
values in the comment there.

Some providers need a free account of your own (NASA FIRMS, OpenAQ, Copernicus Marine, Ocean Networks Canada and others).
Add their keys to `backend/.env` under the names from [`backend/.env.example`](../backend/.env.example); without a key only
that source is skipped. Do not copy that file whole: an empty line there would replace a default.

### 4. Build the two images

```bash
docker build -f docker/backend.Dockerfile --build-arg GIT_SHA=$(git rev-parse HEAD) -t something-rare-backend .
docker build -t something-rare-web frontend
```

### 5. Directories, database, schema

```bash
sudo docker/prepare-host.sh
dc() { docker compose -f docker/compose.yaml "$@"; }
dc --profile db run --rm db-init
dc --profile db up -d db-backup
```

`prepare-host.sh` creates the directories with the right owners and a random admin token. The database
container creates the application's own account, which is not a superuser; `db-init` creates every table and ends with
`schema_migrations recorded`. `db-backup` makes a dump now and then every night, in `/srv/something-rare/backups`, and keeps
the newest seven. They are on the same disk as the database, so copy them to another machine as well.

### 6. The API

```bash
dc --profile api up -d api
curl -s http://127.0.0.1:8765/health          # after a few seconds: {"status":"ok","schema":"ok"}
```

### 7. The first data

Two sources that need no account and take about ten seconds: hydrothermal vents, and the seabed contracts of the
International Seabed Authority.

```bash
TOKEN=$(sudo cat /var/lib/abyssal/admin-token)
for source in vents arcgis; do
    curl -s -X POST -H "X-Admin-Token: $TOKEN" http://127.0.0.1:8765/admin/sync/$source; echo   # puts it in the queue
    dc run --rm sync                                                                          # does the oldest entry
done
```

An unknown name in that address answers with the list of all sources. The scheduled jobs are listed by
`dc run --rm sync python run_job.py --list`, and `--job NAME` runs one of them.

### 8. The website

```bash
dc --profile web up -d web
```

Open <http://localhost:3000>. On a remote machine first run `ssh -L 3000:127.0.0.1:3000 HOST` on your own computer. The
vents and contracts are on the map; the API notices new data within a minute. Layers you have not synced yet are empty.

**The background map** comes from our tile server, which answers `localhost` and our own sites only; access to it is not part
of the licence. On your own domain open the site with `?basemap=legacy` (NASA GIBS and OpenFreeMap), or put the address of
your own tiles into `TILES_BASE` in `frontend/src/components/map3d/viewState.ts` and build the image again.

### 9. Your own domain with HTTPS (optional)

Point the domain at this host and open ports 80 and 443 in the firewall. Then, with your own names and address (setting
`LE_EMAIL` accepts the terms of [Let's Encrypt](https://letsencrypt.org/repository/)):

```bash
sed -i -e "s/^SITE_DOMAIN=.*/SITE_DOMAIN=map.example.org/" \
       -e "s/^LE_EMAIL=.*/LE_EMAIL=you@example.org/" \
       -e "s|^API_URL=.*|API_URL=http://127.0.0.1:8764|" docker/.env
dc --profile proxy up -d proxy certbot
dc --profile web up -d web
docker logs -f sr-certbot                     # until "Successfully received certificate"
```

nginx loads the certificate within half a minute, and every renewal the same way. It limits the requests of one visitor and
sends the map's requests to the standby API while the main one is replaced. `API_DOMAIN=api.example.org` publishes the API as
well, for people with a key; its administration stays closed there and is reached on `127.0.0.1:8765` only. To rehearse without
using up Let's Encrypt's limits, set `ACME_SERVER=https://acme-staging-v02.api.letsencrypt.org/directory`; before the real
certificate remove the trial one with `dc --profile proxy run --rm --entrypoint certbot certbot delete --cert-name abyssal`.

Do you already have a reverse proxy? Leave this profile out and send your domain to port 3000.

The name and the domain in the page texts are ours and reserved ([licence](../LICENSE-ADDITIONAL-TERMS.md)); replace them
with yours.

⚠️ **Replace our Google Analytics ID before you let visitors in.** `G-S5HR4WT0ZG` is in `frontend/index.html`,
`frontend/src/utils/analytics.ts` and `frontend/seo/consent-banner.js`; a visitor who accepts the banner would otherwise be
counted in our statistics. The privacy page describes our site, so write your own.

### 10. All syncs, on schedule

```bash
dc --profile jobs create
dc up -d gate manager housekeeping
```

⚠️ This starts downloading at once: every job is due on an empty database, and the largest import (OBIS) takes hours. To
leave a heavy import out, delete its line from `HEAVY_JOBS` in `backend/manager.py` before step 4.

## Update to a newer version

```bash
git pull
docker build -f docker/backend.Dockerfile --build-arg GIT_SHA=$(git rev-parse HEAD) -t something-rare-backend .
docker build -t something-rare-web frontend
dc --profile api run --rm migrate                          # the old API still serves
dc --profile api up -d --force-recreate --wait api-standby # takes over while the main one is replaced
dc --profile api up -d --force-recreate --wait api
dc --profile api stop api-standby
dc --profile web up -d web
dc --profile jobs create && dc up -d gate manager housekeeping      # only if you did step 10; interrupts a running sync
```

The standby helps only behind the nginx of step 9 or a proxy that knows both ports; otherwise the API is away for a few
seconds. A newer PostgreSQL within version 17 comes with `dc --profile db pull db && dc --profile db up -d db`. For a new main
version make a dump, and restore it into an empty volume.

## Backup, restore, moving to another host

```bash
dc --profile db run --rm db-backup once                    # a dump right now
sudo ls -lh /srv/something-rare/backups
```

Restore, or move: copy the dump into that directory with `sudo`, readable for the account 10001 (on a new host after step 5, without `db-init`, which is replaced by
`dc --profile db up -d db`), stop everything that uses the database, and name the file:

```bash
dc --profile api --profile jobs stop
dc run --rm db-restore FILE.dump
dc --profile api run --rm migrate
dc --profile api up -d api
```

The dump is restored beside the current database and takes its name only when it is complete; the previous one stays under
another name until you remove it. This needs room for both. The caches are not in the dump: the syncs rebuild them.

## Other cases

- **Your own PostgreSQL** (16+, PostGIS 3.4+): skip the profile `db`. Create the account and the database once with
  [`docker/db/app-role.sh`](db/app-role.sh) as a superuser, point `DATABASE_URL` at it and run
  `dc run --rm --no-deps db-init`.
- **Stopping everything:** `dc --profile api --profile web --profile proxy --profile db --profile jobs down`. The data stays in the volume
  `something-rare_db`; adding `-v` deletes it and the certificates for good.

## Day to day

| | |
|---|---|
| What ran, and how it ended | `SELECT source, claimed_at, finished_at, error FROM sync_requests ORDER BY id DESC LIMIT 20` |
| Logs | `docker logs sr-api`, `docker logs sr-sync`, `docker logs sr-manager` |
| `Exited (0)` on a sync container | normal: it finished its work |
| `sr-manager` unhealthy | no sync is being started; the API is not affected |
| `sr-db-backup` unhealthy | no dump for 26 hours: `docker logs sr-db-backup` |
| No certificate | `docker logs sr-certbot`; the domain has to reach port 80 of this host |
| `/health` says `schema: stale` | run `dc --profile api run --rm migrate` |
| "permission denied" in a log | run `sudo docker/prepare-host.sh` again |
| A new light job | one entry in `backend/jobs.py` |
