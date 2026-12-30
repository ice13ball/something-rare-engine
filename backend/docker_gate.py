# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

"""The only process that touches the Docker socket. It knows two requests:

    GET  /<name>          state of one container (five fields, never its environment)
    POST /<name>/start    start it

and only for the names in GATE_CONTAINERS. Access to the Docker socket equals root on
the host, so whoever talks to this gate must not be able to create, change, stop, read
or enter a container, or even learn that others exist.

Standard library only: nothing here should need a security update of its own.
"""

from __future__ import annotations

import http.client
import json
import os
import re
import socket
import socketserver
from http.server import BaseHTTPRequestHandler

DOCKER_SOCKET = os.environ.get("DOCKER_SOCKET", "/var/run/docker.sock")
LISTEN = os.environ.get("GATE_SOCKET", "/run/gate/gate.sock")
ALLOWED = frozenset(filter(None, os.environ.get("GATE_CONTAINERS", "").split(",")))
_PATH = re.compile(r"/([a-z0-9][a-z0-9_-]{0,62})(/start)?")
_FIELDS = ("Running", "StartedAt", "FinishedAt", "ExitCode", "OOMKilled")


class _UnixConnection(http.client.HTTPConnection):
    def connect(self) -> None:
        self.sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        self.sock.settimeout(20)
        self.sock.connect(DOCKER_SOCKET)


def _docker(method: str, path: str) -> tuple[int, bytes]:
    conn = _UnixConnection("docker")
    try:
        conn.request(method, path)
        r = conn.getresponse()
        return r.status, r.read()
    finally:
        conn.close()


class Handler(BaseHTTPRequestHandler):
    def _name(self, start: bool) -> str | None:
        m = _PATH.fullmatch(self.path)
        ok = m and bool(m[2]) == start and m[1] in ALLOWED
        if not ok:
            self._reply(403, {"error": "not allowed"})
        return m[1] if ok else None

    def _reply(self, status: int, body: dict) -> None:
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self) -> None:
        if name := self._name(start=False):
            status, body = _docker("GET", f"/containers/{name}/json")
            state = json.loads(body).get("State", {}) if status == 200 else {}
            self._reply(status, {k: state.get(k) for k in _FIELDS} if state else {"error": "no state"})

    def do_POST(self) -> None:
        if name := self._name(start=True):
            status, _ = _docker("POST", f"/containers/{name}/start")
            print(f"start {name}: {status}", flush=True)
            self._reply(200 if status in (204, 304) else status, {"docker": status})

    def log_message(self, *args) -> None:
        pass

    def address_string(self) -> str:
        return "unix"


class Server(socketserver.ThreadingMixIn, socketserver.UnixStreamServer):
    daemon_threads = True


if __name__ == "__main__":
    if os.path.exists(LISTEN):
        os.unlink(LISTEN)
    with Server(LISTEN, Handler) as srv:
        os.chmod(LISTEN, 0o666)     # reachable only through the volume shared with the manager
        print(f"gate: {len(ALLOWED)} container(s) allowed", flush=True)
        srv.serve_forever()
