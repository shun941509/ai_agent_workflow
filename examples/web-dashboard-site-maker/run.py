"""Windows PC 안에서 대시보드 제작기 또는 내려받은 사이트를 실행한다."""

import argparse
import io
import json
import tempfile
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import RLock
from urllib.parse import parse_qs, urlsplit
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from dashboard import compact_project, initial_project, inspect_dataset, validate_dataset, validate_project

ROOT = Path(__file__).resolve().parent
MAX_REQUEST_BYTES = 8 * 1024 * 1024
ASSETS = {
    "/dashboard.js": "web/dashboard.js",
    "/editor.js": "web/editor.js",
    "/styles.css": "web/styles.css",
    "/vendor/astryx-base.css": "web/vendor/astryx-base.css",
    "/favicon.png": "web/favicon.png",
}
CONTENT_TYPES = {
    ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8", ".png": "image/png",
}
SITE_FILES = (
    "dashboard.py", "run.py", "start.cmd", "web/index.html",
    "web/dashboard.js", "web/styles.css", "web/favicon.png",
    "web/vendor/astryx-base.css", "web/vendor/LICENSE-Astryx.txt",
)


def json_bytes(value):
    return (json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False) + "\n").encode("utf-8")


def write_state(path, project):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as handle:
        pending = Path(handle.name)
        try:
            handle.write(json_bytes(compact_project(project)))
        except OSError:
            handle.close()
            pending.unlink(missing_ok=True)
            raise
    try:
        pending.replace(path)
    finally:
        pending.unlink(missing_ok=True)


def read_saved(raw):
    revision = raw.get("revision") if isinstance(raw, dict) else None
    if type(revision) is not int or revision < 1:
        raise ValueError("저장한 설정 판을 읽을 수 없습니다.")
    return {**validate_project(raw), "revision": revision}


class ProjectStore:
    def __init__(self, root, state_path=None):
        self.root = root
        self.path = state_path or root / "dashboard-state.json"
        definition = root / "dashboard.json"
        self.is_viewer = definition.exists()
        self.lock = RLock()
        self.default = self.load_site(definition) if self.is_viewer else initial_project(root)
        self.current = self.default
        if self.path.exists():
            self.current = read_saved(json.loads(self.path.read_text(encoding="utf-8")))

    def load_site(self, definition):
        raw = json.loads(definition.read_text(encoding="utf-8"))
        raw["dataset"]["text"] = (self.root / "data.csv").read_bytes().decode("utf-8")
        return read_saved(raw)

    def save(self, draft):
        candidate = validate_project(draft)
        with self.lock:
            if draft.get("revision") != self.current["revision"]:
                raise ValueError("다른 창에서 먼저 저장했습니다. 새로고침한 뒤 다시 편집하세요.")
            return self.commit(candidate)

    def commit(self, project):
        candidate = {**project, "revision": self.current["revision"] + 1}
        write_state(self.path, candidate)
        self.current = candidate
        return candidate

    def replace(self, name, text):
        with self.lock:
            original = self.default["dataset"]
            data = validate_dataset(name, text, original["mapping"])
            if set(data["columns"]) != set(original["columns"]):
                raise ValueError("ZIP에 포함된 CSV와 같은 열 이름을 사용하세요.")
            filters = self.default["filters"]
            if filters["branch"] and not any(
                row[data["mapping"]["branch"]] == filters["branch"] for row in data["rows"]
            ):
                filters = {**filters, "branch": ""}
            return self.commit({**self.default, "dataset": data, "filters": filters})


def archive_write(archive, name, data):
    entry = ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
    entry.create_system = 3
    entry.external_attr = 0o100644 << 16
    archive.writestr(entry, data, compress_type=ZIP_DEFLATED)


def site_zip(project, root=ROOT):
    prefix = "generated-dashboard-site/"
    definition = compact_project(project)
    csv_text = definition["dataset"].pop("text")
    payload = {
        "README.md": (root / "SITE_README.md").read_bytes(),
        "data.csv": csv_text.encode("utf-8"),
        "dashboard.json": json_bytes(definition),
        **{name: (root / name).read_bytes() for name in SITE_FILES},
    }
    buffer = io.BytesIO()
    with ZipFile(buffer, "w") as archive:
        for name, data in sorted(payload.items()):
            archive_write(archive, prefix + name, data)
    result = buffer.getvalue()
    with ZipFile(io.BytesIO(result)) as archive:
        if archive.testzip() is not None:
            raise OSError("완성 사이트 ZIP 무결성 검사를 통과하지 못했습니다.")
    return result


def handler_for(store):
    class DashboardHandler(BaseHTTPRequestHandler):
        def respond(self, status, content, mimetype, attachment=None):
            self.send_response(status)
            self.send_header("Content-Type", mimetype)
            self.send_header("Content-Length", str(len(content)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Content-Security-Policy", "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'; form-action 'self'")
            if attachment:
                self.send_header("Content-Disposition", f'attachment; filename="{attachment}"')
            self.end_headers()
            self.wfile.write(content)

        def send_json(self, payload, status=HTTPStatus.OK):
            self.respond(status, json_bytes(payload), "application/json; charset=utf-8")

        def valid_host(self):
            port = self.server.server_port
            return self.headers.get("Host") in (f"127.0.0.1:{port}", f"localhost:{port}")

        def do_GET(self):
            if not self.valid_host():
                self.send_json({"error": "로컬 주소(127.0.0.1)로 연결하세요."}, HTTPStatus.FORBIDDEN)
                return
            request_url = urlsplit(self.path)
            path = request_url.path
            try:
                if path == "/" or (path == "/preview" and not store.is_viewer):
                    mode = "viewer" if store.is_viewer else "preview" if path == "/preview" else "maker"
                    html = (store.root / "web/index.html").read_text(encoding="utf-8")
                    html = html.replace('data-mode="maker"', f'data-mode="{mode}"', 1)
                    self.respond(HTTPStatus.OK, html.encode("utf-8"), CONTENT_TYPES[".html"])
                elif path == "/api/project":
                    self.send_json(store.current)
                elif path == "/api/sample" and not store.is_viewer:
                    self.send_json(initial_project(store.root))
                elif path == "/api/export" and not store.is_viewer:
                    current = store.current
                    if parse_qs(request_url.query).get("revision") != [str(current["revision"])]:
                        self.send_json({"error": "저장한 판이 바뀌었습니다. 새로고침한 뒤 다시 내려받으세요."}, HTTPStatus.CONFLICT)
                        return
                    self.respond(HTTPStatus.OK, site_zip(current, store.root), "application/zip", "generated-dashboard-site.zip")
                elif path in ASSETS and not (store.is_viewer and path == "/editor.js"):
                    source = store.root / ASSETS[path]
                    self.respond(HTTPStatus.OK, source.read_bytes(), CONTENT_TYPES[source.suffix])
                else:
                    self.send_json({"error": "요청한 화면이 없습니다."}, HTTPStatus.NOT_FOUND)
            except OSError:
                self.send_json({"error": "로컬 파일을 읽거나 ZIP을 만들 수 없습니다."}, HTTPStatus.INTERNAL_SERVER_ERROR)

        def do_POST(self):
            host = self.headers.get("Host")
            if not self.valid_host() or self.headers.get("Origin", f"http://{host}") != f"http://{host}":
                self.send_json({"error": "현재 로컬 사이트에서 요청하세요."}, HTTPStatus.FORBIDDEN)
                return
            try:
                data = self.read_payload()
                if self.path == "/api/replace" and store.is_viewer:
                    self.send_json(store.replace(data.get("name"), data.get("text")))
                elif self.path == "/api/project" and not store.is_viewer:
                    self.send_json(store.save(data))
                elif self.path == "/api/inspect" and not store.is_viewer:
                    self.send_json(inspect_dataset(data.get("text")))
                elif self.path == "/api/validate-data" and not store.is_viewer:
                    self.send_json(validate_dataset(data.get("name"), data.get("text"), data.get("mapping")))
                else:
                    self.send_json({"error": "요청한 작업이 없습니다."}, HTTPStatus.NOT_FOUND)
            except ValueError as error:
                self.send_json({"error": str(error)}, HTTPStatus.BAD_REQUEST)
            except OSError:
                self.send_json({"error": "로컬 저장 파일을 쓸 수 없습니다."}, HTTPStatus.INTERNAL_SERVER_ERROR)

        def read_payload(self):
            if self.headers.get_content_type() != "application/json":
                raise ValueError("JSON 요청의 형식을 확인하세요.")
            try:
                size = int(self.headers.get("Content-Length", "0"))
                if not 0 < size <= MAX_REQUEST_BYTES:
                    raise ValueError
                payload = json.loads(self.rfile.read(size).decode("utf-8"))
                if not isinstance(payload, dict):
                    raise ValueError
            except (ValueError, UnicodeError) as error:
                raise ValueError("요청 내용이 비어 있거나 크기 또는 형식이 올바르지 않습니다.") from error
            return payload

    return DashboardHandler


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, help="로컬 실행 포트")
    parser.add_argument("launch_port", type=int, nargs="?", help=argparse.SUPPRESS)
    args = parser.parse_args()
    try:
        store = ProjectStore(ROOT)
        default_port = 8789 if store.is_viewer else 8788
        port = args.port if args.port is not None else args.launch_port
        port = default_port if port is None else port
        if not 0 <= port <= 65535:
            raise ValueError("포트는 0에서 65535까지 입력하세요.")
        with ThreadingHTTPServer(("127.0.0.1", port), handler_for(store)) as server:
            print(f"http://127.0.0.1:{server.server_port}", flush=True)
            server.serve_forever()
    except KeyboardInterrupt:
        return
    except (OSError, ValueError) as error:
        parser.exit(1, f"실행 실패: {error}\n")


if __name__ == "__main__":
    main()
