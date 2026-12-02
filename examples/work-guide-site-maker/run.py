"""Start the guide maker or an independently extracted guide site."""
import argparse
from contextlib import contextmanager
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
import json
from pathlib import Path
import sqlite3
from urllib.parse import parse_qs, urlsplit
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from guide import outline, render, validate


ROOT = Path(__file__).resolve().parent
SITE_FOLDER = "generated-work-guide"
WEB_FILES = {
    "/favicon.png": ("favicon.png", "image/png"),
    "/guide.css": ("guide.css", "text/css; charset=utf-8"),
    "/vendor/astryx-base.css": ("vendor/astryx-base.css", "text/css; charset=utf-8"),
    "/vendor/astryx-neutral.css": ("vendor/astryx-neutral.css", "text/css; charset=utf-8"),
    "/reader.js": ("reader.js", "text/javascript; charset=utf-8"),
}
HTML = "text/html; charset=utf-8"
JSON = "application/json; charset=utf-8"


class StaleRevision(ValueError):
    pass


def encode(data):
    return json.dumps(data, ensure_ascii=False).encode()


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def site_zip(guide):
    output = BytesIO()
    files = {
        "run.py": ROOT / "run.py",
        "guide.py": ROOT / "guide.py",
        "start.cmd": ROOT / "start.cmd",
        "README.md": ROOT / "SITE_README.md",
        "web/guide.css": ROOT / "web/guide.css",
        "web/favicon.png": ROOT / "web/favicon.png",
        "web/reader.js": ROOT / "web/reader.js",
        "web/vendor/astryx-base.css": ROOT / "web/vendor/astryx-base.css",
        "web/vendor/astryx-neutral.css": ROOT / "web/vendor/astryx-neutral.css",
        "web/vendor/LICENSE-Astryx.txt": ROOT / "web/vendor/LICENSE-Astryx.txt",
    }
    with ZipFile(output, "w") as archive:
        for name in sorted((*files, "guide.json")):
            data = encode(guide) + b"\n" if name == "guide.json" else files[name].read_bytes()
            entry = ZipInfo(f"{SITE_FOLDER}/{name}", (1980, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, data, compress_type=ZIP_DEFLATED)
    return output.getvalue()


class LocalServer(ThreadingHTTPServer):
    def __init__(self, port, database):
        self.database = database
        self.frozen = (ROOT / "guide.json").is_file()
        self.database.parent.mkdir(parents=True, exist_ok=True)
        seed_path = ROOT / ("guide.json" if self.frozen else "sample-guide.json")
        seed = validate(read_json(seed_path))
        with self.storage() as connection:
            connection.execute("CREATE TABLE IF NOT EXISTS document (id INTEGER PRIMARY KEY, revision INTEGER NOT NULL, content TEXT NOT NULL)")
            connection.execute("CREATE TABLE IF NOT EXISTS checklist (id TEXT PRIMARY KEY)")
            connection.execute("INSERT OR IGNORE INTO document VALUES (1, 1, ?)", (encode(seed).decode(),))
        super().__init__(("127.0.0.1", port), Handler)

    @contextmanager
    def storage(self):
        connection = sqlite3.connect(self.database)
        try:
            with connection:
                yield connection
        finally:
            connection.close()

    def read(self, connection):
        revision, content = connection.execute("SELECT revision, content FROM document WHERE id = 1").fetchone()
        return {"revision": revision, "guide": json.loads(content)}

    def save(self, guide, revision):
        if type(revision) is not int:
            raise ValueError("저장된 판 번호를 확인하세요.")
        guide = validate(guide)
        with self.storage() as connection:
            result = connection.execute("UPDATE document SET revision = revision + 1, content = ? WHERE id = 1 AND revision = ?", (encode(guide).decode(), revision))
            if not result.rowcount:
                raise StaleRevision("다른 창에서 가이드를 저장했습니다. 변경 내용을 복사한 뒤 페이지를 다시 여세요.")
            self.clear_old_checks(connection, guide)
        return {"revision": revision + 1, "guide": guide}

    def clear_old_checks(self, connection, guide):
        active = {item["id"] for item in guide["checks"]}
        old = self.checks(connection) - active
        connection.executemany("DELETE FROM checklist WHERE id = ?", [(item,) for item in old])

    def checks(self, connection):
        return {row[0] for row in connection.execute("SELECT id FROM checklist")}

    def mark(self, identifier, checked):
        with self.storage() as connection:
            connection.execute("BEGIN IMMEDIATE")
            guide = self.read(connection)["guide"]
            if type(checked) is not bool or not any(item["id"] == identifier for item in guide["checks"]):
                raise ValueError("체크 항목을 확인하세요.")
            if checked:
                connection.execute("INSERT OR IGNORE INTO checklist (id) VALUES (?)", (identifier,))
            else:
                connection.execute("DELETE FROM checklist WHERE id = ?", (identifier,))
            return {"checked": sorted(self.checks(connection))}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, data, kind, status=HTTPStatus.OK, headers=None):
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; frame-src 'self'; frame-ancestors 'self'; form-action 'self'; base-uri 'none'")
        for name, value in (headers or {}).items():
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(data)

    def json_response(self, body, status=HTTPStatus.OK):
        self.reply(encode(body), JSON, status)

    def error(self, message, status):
        self.json_response({"error": message}, status)

    def valid_origin(self):
        host = f"127.0.0.1:{self.server.server_port}"
        if self.headers.get("Host") != host or self.headers.get("Origin") not in (None, f"http://{host}"):
            self.error("서버가 안내한 로컬 주소로 여세요.", HTTPStatus.FORBIDDEN)
            return False
        return True

    def do_GET(self):
        if not self.valid_origin():
            return
        url = urlsplit(self.path)
        path = url.path
        maker = not self.server.frozen
        static = dict(WEB_FILES)
        if maker:
            static.update({"/": ("index.html", HTML), "/maker.js": ("maker.js", "text/javascript; charset=utf-8")})
        if path in static:
            name, kind = static[path]
            self.reply((ROOT / "web" / name).read_bytes(), kind)
            return
        with self.server.storage() as connection:
            connection.execute("BEGIN")
            if maker and path == "/api/guide":
                self.json_response(self.server.read(connection))
            elif maker and path == "/api/sample":
                self.json_response({"guide": validate(read_json(ROOT / "sample-guide.json"))})
            elif maker and path == "/site.zip":
                data = site_zip(self.server.read(connection)["guide"])
                self.reply(data, "application/zip", headers={"Content-Disposition": 'attachment; filename="work-guide-site.zip"'})
            elif (maker and path == "/preview") or (not maker and path == "/"):
                query = parse_qs(url.query).get("q", [""])[0][:100]
                guide = self.server.read(connection)["guide"]
                self.reply(render(guide, self.server.checks(connection), query).encode(), HTML)
            elif path == "/api/checks":
                self.json_response({"checked": sorted(self.server.checks(connection))})
            else:
                self.error("요청한 페이지를 찾을 수 없습니다.", HTTPStatus.NOT_FOUND)

    def do_POST(self):
        if not self.valid_origin():
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if self.headers.get_content_type() != "application/json" or not 0 < length <= 1024 * 1024:
                raise ValueError("입력 형식과 크기를 확인하세요.")
            body = json.loads(self.rfile.read(length))
            if not isinstance(body, dict):
                raise ValueError("입력 내용을 확인하세요.")
            if self.path == "/api/checks":
                self.json_response(self.server.mark(body.get("id"), body.get("checked")))
            elif not self.server.frozen and self.path == "/api/outline":
                self.json_response(outline(body.get("source")))
            elif not self.server.frozen and self.path == "/api/guide":
                self.json_response(self.server.save(body.get("guide"), body.get("revision")))
            else:
                self.error("요청한 기능을 찾을 수 없습니다.", HTTPStatus.NOT_FOUND)
        except StaleRevision as error:
            self.error(str(error), HTTPStatus.CONFLICT)
        except (UnicodeError, json.JSONDecodeError):
            self.error("UTF-8 JSON 입력을 확인하세요.", HTTPStatus.BAD_REQUEST)
        except ValueError as error:
            self.error(str(error), HTTPStatus.BAD_REQUEST)


def main():
    parser = argparse.ArgumentParser(description="업무 가이드 사이트 로컬 서버")
    parser.add_argument("--port", type=int, default=8787 if (ROOT / "guide.json").is_file() else 8786)
    parser.add_argument("--db", type=Path, default=ROOT / "data/guide.sqlite3", help="로컬 저장소 경로")
    args = parser.parse_args()
    if not 0 <= args.port <= 65535:
        parser.error("포트는 0~65535 범위여야 합니다.")
    try:
        with LocalServer(args.port, args.db) as server:
            print(f"브라우저에서 http://127.0.0.1:{server.server_port} 을 여세요. 종료하려면 Ctrl+C를 누르세요.", flush=True)
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                pass
    except (OSError, ValueError, sqlite3.Error) as error:
        parser.exit(1, f"서버를 시작할 수 없습니다. 포트와 폴더 권한을 확인하세요. {error}\n")


if __name__ == "__main__":
    main()
