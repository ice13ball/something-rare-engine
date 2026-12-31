# syntax=docker/dockerfile:1
# Backend image: one image for the API, every sync container and housekeeping; the command decides.
# Build context is the repository root:
#   docker build -f docker/backend.Dockerfile --build-arg GIT_SHA=$(git rev-parse HEAD) -t something-rare-backend .
# No secrets and no GeoIP files inside: both are mounted at run time.

ARG PYTHON_VERSION=3.12

FROM python:${PYTHON_VERSION}-slim AS builder
ENV PIP_NO_CACHE_DIR=1 PIP_DISABLE_PIP_VERSION_CHECK=1
RUN python -m venv /opt/venv
COPY backend/requirements.txt /tmp/requirements.txt
RUN /opt/venv/bin/pip install --only-binary=:all: --no-binary=PyCO2SYS,elapid -r /tmp/requirements.txt

FROM python:${PYTHON_VERSION}-slim
# curl and ogr2ogr are called by the syncs; libexpat1 is linked by the rasterio wheel.
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl gdal-bin libexpat1 libgomp1 \
 && rm -rf /var/lib/apt/lists/* \
 && groupadd --gid 10001 app && useradd --uid 10001 --gid 10001 --create-home app
COPY --from=builder /opt/venv /opt/venv
ENV PATH=/opt/venv/bin:/usr/local/bin:/usr/bin:/bin PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /app/backend
COPY backend/ /app/backend/
# Created at import by the code; they must exist because the root file system is read-only.
RUN mkdir -p /app/backend/blog-images /app/backend/data /run/gate && chown app:app /run/gate
# Last, so a new commit does not rebuild the layers above. /health compares it with the schema.
ARG GIT_SHA=docker
ENV ABYSSAL_GIT_SHA=${GIT_SHA}
LABEL org.opencontainers.image.source=https://github.com/ice13ball/something-rare-engine \
      org.opencontainers.image.revision=${GIT_SHA} \
      org.opencontainers.image.licenses=AGPL-3.0-or-later
USER app
CMD ["python", "run_job.py"]
