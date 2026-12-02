"""같은 로컬 주소에서 정적 화면과 JSON API를 제공한다."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import logging
import re
import socketserver
import sqlite3
from urllib.parse import parse_qs, unquote, urlsplit

from . import database
from .analyzer import SAMPLE_BRIEF, analyze
from .model import RequestError, brief_value, filter_values, project_values, string

LOG = logging.getLogger("website-brief-studio")
MAX_BODY = 1024 * 1024
STATIC_TYPES = {
    ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml",
    ".png": "image/png", ".ico": "image/x-icon", ".woff2": "font/woff2",
}


class LocalServer(ThreadingHTTPServer):
    def __init__(self, port, database_path, web_root):
        self.database_path = database_path
        self.web_root = web_root.resolve()
        super().__init__(("127.0.0.1", port), Handler)

    def server_bind(self):
        socketserver.TCPServer.server_bind(self)
        self.server_name, self.server_port = self.server_address


class Handler(BaseHTTPRequestHandler):
    server_version = "WebsiteBriefStudio"
    sys_version = ""
    timeout = 10

    def log_request(self, code="-", size="-"):
        # 검색어·제목·설명은 로그에 남기지 않는다.
        area = "API" if getattr(self, "path", "").startswith("/api/") else "WEB"
        LOG.info("%s %s %s", ascii(getattr(self, "command", None)), area, code)

    def log_message(self, fmt, *args):
        LOG.warning("HTTP 요청을 처리할 수 없습니다.")

    def reply(self, status, body=b"", content_type=None, headers=None, *, preview=False):
        self.send_response(status)
        if content_type:
            self.send_header("Content-Type", content_type)
        if status != 204:
            self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("X-Frame-Options", "SAMEORIGIN" if preview else "DENY")
        parent = "'self'" if preview else "'none'"
        self.send_header("Content-Security-Policy", "default-src 'self'; object-src 'none'; "
                         f"base-uri 'none'; frame-ancestors {parent}; form-action 'self'; connect-src 'self'")
        for key, value in (headers or {}).items():
            self.send_header(key, value)
        self.end_headers()
        if self.command != "HEAD" and body:
            self.wfile.write(body)

    def json_reply(self, status, value, headers=None):
        data = json.dumps(value, ensure_ascii=False).encode("utf-8")
        self.reply(status, data, "application/json; charset=utf-8", headers)

    def guard_origin(self):
        port = self.server.server_port
        allowed = {f"{name}:{port}" for name in ("127.0.0.1", "localhost")}
        if port == 80:
            allowed.update(("127.0.0.1", "localhost"))
        host = self.headers.get("Host", "").lower()
        if len(self.headers.get_all("Host", [])) != 1 or host not in allowed:
            raise RequestError(403, "로컬 서버 주소로 요청하세요.")
        origins = self.headers.get_all("Origin", [])
        if origins and origins != ["http://" + host]:
            raise RequestError(403, "현재 로컬 주소에서만 요청할 수 있습니다.")

    def read_json(self):
        if self.headers.get_content_type() != "application/json":
            raise RequestError(415, "Content-Type을 application/json으로 지정하세요.")
        if self.headers.get("Transfer-Encoding") or len(self.headers.get_all("Content-Length", [])) != 1:
            raise RequestError(400, "본문 길이를 하나의 Content-Length로 지정하세요.")
        raw_length = self.headers["Content-Length"]
        if not re.fullmatch(r"[0-9]{1,12}", raw_length):
            raise RequestError(400, "본문 길이가 올바르지 않습니다.")
        length = int(raw_length)
        if length > MAX_BODY:
            raise RequestError(413, "요청 본문은 1 MiB 이내로 보내세요.")
        try:
            data = self.rfile.read(length)
            if len(data) != length:
                raise RequestError(400, "요청 본문이 완전하지 않습니다.")
            return json.loads(data.decode("utf-8"))
        except (ValueError, UnicodeError, RecursionError):
            raise RequestError(400, "UTF-8 JSON 본문을 확인하세요.") from None

    def static_file(self, path):
        name = "index.html" if path == "/" else path.removeprefix("/")
        # 정적 자산에는 ASCII 파일명과 일반 디렉터리만 허용한다.
        if not re.fullmatch(r"(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)+", name):
            raise RequestError(404, "파일을 찾을 수 없습니다.")
        root = self.server.web_root
        file = (root / name).resolve()
        content_type = STATIC_TYPES.get(file.suffix.lower())
        if not file.is_relative_to(root) or not content_type or not file.is_file():
            raise RequestError(404, "파일을 찾을 수 없습니다.")
        self.reply(200, file.read_bytes(), content_type)

    def allowed_method(self, methods):
        if self.command in methods:
            return True
        self.json_reply(405, {"error": "지원하지 않는 요청 방식입니다."}, {"Allow": ", ".join(methods)})
        return False

    def route(self):
        self.guard_origin()
        url = urlsplit(self.path)
        if url.scheme or url.netloc or not url.path.startswith("/"):
            raise RequestError(400, "로컬 경로를 지정하세요.")
        path = unquote(url.path, errors="strict")
        db = self.server.database_path
        if path == "/api/sample":
            if self.allowed_method(("GET",)):
                self.json_reply(200, {"brief": SAMPLE_BRIEF})
            return
        if path == "/api/analyze":
            if self.allowed_method(("POST",)):
                self.json_reply(200, {"plan": analyze(brief_value(self.read_json()))})
            return
        if path == "/api/projects":
            if not self.allowed_method(("GET", "POST")):
                return
            if self.command == "GET":
                params = parse_qs(url.query, keep_blank_values=True, errors="strict", max_num_fields=2)
                projects = database.list_projects(db, *filter_values(params))
                self.json_reply(200, {"projects": projects})
            else:
                project = database.create_project(db, *project_values(self.read_json()))
                self.project_reply(201, project)
            return
        if path.startswith("/api/"):
            match = re.fullmatch(r"/api/projects/([1-9][0-9]{0,18})(/download\.zip|/preview)?", path)
            if not match or int(match[1]) > 2**63 - 1:
                raise RequestError(404, "요청한 경로를 찾을 수 없습니다.")
            project_id = int(match[1])
            versions = self.headers.get_all("If-Match", [])
            if len(versions) > 1:
                raise RequestError(400, "If-Match는 한 번만 지정하세요.")
            version = versions[0] if versions else None
            if match[2] == "/download.zip":
                if self.allowed_method(("GET",)):
                    self.download(project_id, version)
                return
            if match[2] == "/preview":
                if self.allowed_method(("GET",)):
                    self.preview(project_id, path, url.query)
                return
            if not self.allowed_method(("GET", "PUT", "DELETE")):
                return
            if self.command == "DELETE":
                database.delete_project(db, project_id, version)
                self.reply(204)
                return
            if self.command == "PUT":
                values = project_values(self.read_json())
                project = database.update_project(db, project_id, version, *values)
            else:
                project = database.get_project(db, project_id)
            self.project_reply(200, project)
            return
        if self.allowed_method(("GET", "HEAD")):
            if path in ("/site.css", "/site.js"):
                self.preview_asset(path)
            else:
                self.static_file(path)

    def project_reply(self, code, project):
        headers = {"ETag": f'"{project["revision"]}"'}
        if code == 201:
            headers["Location"] = f'/api/projects/{project["id"]}'
        self.json_reply(code, {"project": project}, headers)

    def download(self, project_id, version):
        from .exporter import build_site_zip

        project = database.get_project(self.server.database_path, project_id)
        etag = database.check_revision(project, version)
        data = build_site_zip(project["plan"])
        self.reply(200, data, "application/zip", {
            "Content-Disposition": f'attachment; filename="website-{project_id}.zip"',
            "ETag": etag,
        })

    def preview(self, project_id, base, query):
        from .exporter import preview_html

        params = parse_qs(query, keep_blank_values=True, errors="strict", max_num_fields=2)
        if params.keys() - {"page", "q"} or any(len(values) != 1 for values in params.values()):
            raise RequestError(400, "미리보기에는 페이지와 검색어만 지정하세요.")
        plan = database.get_project(self.server.database_path, project_id)["plan"]
        page = params.get("page", ["home"])[0]
        if not any(item["slug"] == page for item in plan["pages"]):
            raise RequestError(404, "구성안에 없는 페이지입니다.")
        term = string(params["q"][0], 120, "검색어", optional=True) if "q" in params else None
        self.reply(200, preview_html(plan, page, base, term), "text/html; charset=utf-8", preview=True)

    def preview_asset(self, path):
        from .exporter import BLUEPRINT

        root = (BLUEPRINT / "web").resolve()
        asset = (root / path[1:]).resolve()
        if not asset.is_relative_to(root) or not asset.is_file():
            raise RequestError(404, "미리보기 파일을 찾을 수 없습니다.")
        self.reply(200, asset.read_bytes(), STATIC_TYPES[asset.suffix])

    def dispatch(self):
        try:
            self.route()
        except RequestError as error:
            self.json_reply(error.status, {"error": str(error)})
        except (ValueError, UnicodeError):
            self.json_reply(400, {"error": "요청 주소나 검색 조건을 확인하세요."})
        except sqlite3.OperationalError as error:
            if getattr(error, "sqlite_errorcode", None) in (sqlite3.SQLITE_LOCKED, sqlite3.SQLITE_BUSY):
                self.json_reply(503, {"error": "저장소를 사용 중입니다. 잠시 후 다시 시도하세요."})
            else:
                LOG.exception("저장소 접근 실패")
                self.json_reply(500, {"error": "저장소를 확인하세요."})
        except (BrokenPipeError, ConnectionResetError, TimeoutError):
            self.close_connection = True
        except (OSError, sqlite3.Error):
            LOG.exception("로컬 파일 처리 실패")
            self.json_reply(500, {"error": "로컬 파일을 처리할 수 없습니다."})

    do_GET = do_HEAD = do_POST = do_PUT = do_DELETE = do_PATCH = do_OPTIONS = dispatch
