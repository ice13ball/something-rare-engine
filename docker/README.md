# Backend in containers

One image, one container per role. The API and three small services stay up; every data sync runs in a container that
works only while it has something to do. This is how [something-rare.com](https://something-rare.com) runs.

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

## Set-up on a new host

Linux with Docker Engine and the Compose plugin. The containers use the host's network, so Docker Desktop is not covered.

```bash
cp docker/.env.example docker/.env            # paths, accounts, DB_PASSWORD; DOCKER_GID from: getent group docker
cat > backend/.env <<EOF                      # see the note below
DATABASE_URL=postgresql://abyssal:PASSWORD@127.0.0.1:5432/abyssal
ABYSSAL_API_KEY=$(openssl rand -hex 24)
EOF
docker build -f docker/backend.Dockerfile --build-arg GIT_SHA=$(git rev-parse HEAD) -t something-rare-backend .
sudo docker/prepare-host.sh                   # directories with the right owners, admin token

alias dc='docker compose -f docker/compose.yaml'
dc --profile db run --rm db-init              # starts the database, creates the schema
dc --profile api up -d api                    # http://127.0.0.1:8765/health
```

In `backend/.env` write only the lines you fill in, and take the other names (keys of the data providers) from
[`backend/.env.example`](../backend/.env.example). Do not copy that file whole: an empty line there would replace a default.

The API works from here on with an empty database; send the key as `X-API-Key`. The syncs are separate, because they start downloading at once (the
production database holds about 50 GB):

```bash
dc run --rm sync python run_job.py --list                          # what exists and how often it runs
dc run --rm sync python run_job.py --job usgs-earthquakes-sync     # one job by hand
dc --profile jobs create && dc up -d gate manager housekeeping     # all of them, on schedule
```

To use an existing PostgreSQL (16+, PostGIS 3.4+), skip the profile `db`, point `DATABASE_URL` at it and run
`dc run --rm --no-deps db-init` once. To move an installation, restore a database dump instead of running `db-init`, then
`dc run --rm migrate`. The caches are rebuilt by the syncs.

## Day to day

| | |
|---|---|
| What ran, and how it ended | `SELECT source, claimed_at, finished_at, error FROM sync_requests ORDER BY id DESC LIMIT 20` |
| Logs | `docker logs sr-api`, `docker logs sr-sync`, `docker logs sr-manager` |
| `Exited (0)` on a sync container | normal: it finished its work |
| `sr-manager` unhealthy | no sync is being started; the API is not affected |
| A new light job | one entry in `backend/jobs.py` |
