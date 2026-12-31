# Backend in containers

One image, one container per role. The API and three small services stay up; every data sync runs in a container that
works only while it has something to do. This is how the backend of
[something-rare.com](https://something-rare.com) runs. Everything is in one file, [`compose.yaml`](compose.yaml).

**To build it yourself, go to [Step by step on a new host](#step-by-step-on-a-new-host).**

```mermaid
flowchart LR
  proxy["reverse proxy"] --> api["<b>sr-api</b><br/>FastAPI, map tiles"]
  proxy -. "only while sr-api is replaced" .-> standby["sr-api-standby"]
  api <--> db[("PostgreSQL + PostGIS")]
  manager["<b>sr-manager</b><br/>decides what is due"] <--> db
  manager -- "start / state" --> gate["<b>sr-gate</b><br/>the only one with<br/>the Docker socket"]
  gate -- starts --> sync["<b>sr-sync</b><br/>44 light jobs,<br/>one at a time"]
  gate -- starts --> heavy["<b>7 heavy imports</b><br/>OBIS, GLODAP, SOCAT, Argo,<br/>WOD, plankton, VME model"]
  sources["data providers"] --> sync & heavy
  sync & heavy --> db
  house["sr-housekeeping<br/>usage totals, retention"] --> db
```

## Why it is built this way

- **A sync cannot take the site down.** Each container has its own memory limit, and under pressure the kernel ends an
  import before the API.
- **The schedule is a table.** `sync_requests` holds the queue and the history. The manager compares the last run of each
  job (`backend/jobs.py`) with its interval, so a restart neither loses nor repeats work.
- **Little power.** Containers run without root and without Linux capabilities, on a read-only file system. The manager cannot
  use Docker itself: it asks the gate (`backend/docker_gate.py`), which can only report the state of, or start, eight named
  containers.
- **No gap when the API is replaced.** Schema migration first, while the old version still serves; then a standby on a second
  port; then the new API; then the standby stops. The proxy needs the standby listed as a backup upstream.
- **No secrets in the image.** Settings, data and the GeoIP files are mounted at run time.

## Step by step on a new host

The result: the map in a browser, its API, a database and the data syncs, all on one machine. The commands are meant to be
copied in this order, from one shell.

### 1. What you need

- Linux with [Docker Engine](https://docs.docker.com/engine/install/), its Compose plugin, `git` and `openssl`; your
  account in the group `docker`, and `sudo`. The containers use the host's network, so Docker Desktop is not covered.
- 4 GB of free memory to build the website and to look around; 16 GB to run every sync.
- About 15 GB of disk to start. With all layers the database holds about 50 GB, and the caches and downloads need more.
- Free ports 3000, 5432 and 8765 on 127.0.0.1. Nothing is opened to the outside until step 9.

### 2. Get the code

```bash
sudo install -d -o "$USER" /srv/something-rare
git clone https://github.com/ice13ball/something-rare-engine.git /srv/something-rare
cd /srv/something-rare
```

The paths in `docker/.env.example` assume this directory. If you choose another one, change them in the next step.

### 3. Settings

```bash
DB_PASSWORD=$(openssl rand -hex 16)
API_KEY=$(openssl rand -hex 24)

sed -e "s/^DB_PASSWORD=.*/DB_PASSWORD=$DB_PASSWORD/" \
    -e "s/^ABYSSAL_API_KEY=.*/ABYSSAL_API_KEY=$API_KEY/" \
    -e "s/^DOCKER_GID=.*/DOCKER_GID=$(getent group docker | cut -d: -f3)/" \
    docker/.env.example > docker/.env

cat > backend/.env <<EOF
DATABASE_URL=postgresql://abyssal:$DB_PASSWORD@127.0.0.1:5432/abyssal
ABYSSAL_API_KEY=$API_KEY
EOF
chmod 600 docker/.env backend/.env
```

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
```

`prepare-host.sh` creates the directories with the right owners and a random admin token. `db-init` starts PostgreSQL,
creates the role, PostGIS and every table, and ends with `schema_migrations recorded`.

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

### 9. Your own domain (optional)

Put a reverse proxy with a certificate in front of port 3000. With [Caddy](https://caddyserver.com) this is the whole
configuration:

```
map.example.org {
    reverse_proxy 127.0.0.1:3000
}
```

Set `CANONICAL_HOSTS=map.example.org` in `docker/.env` and run `dc --profile web up -d web` again. The API can stay on
loopback: the website passes on what the map needs. The name and the domain in the page texts are ours and reserved
([licence](../LICENSE-ADDITIONAL-TERMS.md)); replace them with yours.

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
dc --profile api up -d --force-recreate api
dc --profile web up -d web
dc --profile jobs create && dc up -d gate manager housekeeping      # only if you did step 10; interrupts a running sync
```

The API is away for a few seconds. To avoid that, start `api-standby` before `api`, wait for its `/health` on port 8769,
stop it afterwards, and name it in your proxy as a backup.

## Other cases

- **Your own PostgreSQL** (16+, PostGIS 3.4+): skip the profile `db`, point `DATABASE_URL` at it and run
  `dc run --rm --no-deps db-init` once, as a user who may create roles.
- **Moving an installation:** `pg_dump -Fc` on the old host, `pg_restore` on the new one instead of `db-init`, then
  `dc --profile api run --rm migrate`. The caches are rebuilt by the syncs.
- **Stopping everything:** `dc --profile api --profile web --profile db --profile jobs down`. The data stays in the volume
  `something-rare_db`; adding `-v` deletes it for good.

## Day to day

| | |
|---|---|
| What ran, and how it ended | `SELECT source, claimed_at, finished_at, error FROM sync_requests ORDER BY id DESC LIMIT 20` |
| Logs | `docker logs sr-api`, `docker logs sr-sync`, `docker logs sr-manager` |
| `Exited (0)` on a sync container | normal: it finished its work |
| `sr-manager` unhealthy | no sync is being started; the API is not affected |
| `/health` says `schema: stale` | run `dc --profile api run --rm migrate` |
| "permission denied" in a log | run `sudo docker/prepare-host.sh` again |
| A new light job | one entry in `backend/jobs.py` |
