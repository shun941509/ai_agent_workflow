"""같은 로컬 주소에서 생성 사이트와 문의 REST API를 제공한다."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import logging
import re
import socketserver
import sqlite3
import unicodedata
from urllib.parse import parse_qs, urlsplit

from . import storage
from .layout import render_inbox, render_site

LOG = logging.getLogger("generated-website")
STATIC = {"/site.css": "text/css; charset=utf-8", "/site.js": "text/javascript; charset=utf-8"}
BODY_LIMIT = 32 * 1024


class RequestError(Exception):
    def __init__(self, code, message):
        super().__init__(message)
        self.code = code


def checked_text(value, label, limit, *, required=False, multiline=False):
    if not isinstance(value, str) or any(
        unicodedata.category(ch) in {"Cc", "Cs", "Zl", "Zp"}
        and not (multiline and ch in "\r\n\t") for ch in value
    ):
        raise RequestError(400, f"{label}에 입력할 수 없는 문자가 있습니다.")
    value = value.strip()
    if required and not value:
        raise RequestError(400, f"{label}에 내용을 입력하세요.")
    if len(value) > limit:
        raise RequestError(400, f"{label}을(를) {limit:,}자 이하로 입력하세요.")
    return value


def inquiry_values(data):
    if not isinstance(data, dict) or data.keys() - {"name", "contact", "message"}:
        raise RequestError(400, "이름, 연락처, 문의 내용을 보내 주세요.")
    return (
        checked_text(data.get("name", ""), "이름", 60, required=True),
        checked_text(data.get("contact", ""), "연락처", 120),
        checked_text(data.get("message", ""), "문의 내용", 2000, required=True, multiline=True),
    )


def params(data, allowed):
    parsed = parse_qs(data, keep_blank_values=True, errors="strict", max_num_fields=len(allowed))
    if parsed.keys() - allowed or any(len(values) != 1 for values in parsed.values()):
        raise RequestError(400, "입력과 검색 조건을 확인하세요.")
    return {key: value[0] for key, value in parsed.items()}


class LocalServer(ThreadingHTTPServer):
    def __init__(self, port, database, web, plan):
        self.database = database
        self.web = web.resolve()
        self.plan = plan
        self.slugs = {page["slug"] for page in plan["pages"]}
        self.inquiries_enabled = plan["features"]["inquiries"] and "contact" in self.slugs
        super().__init__(("127.0.0.1", port), Handler)

    def server_bind(self):
        # 역방향 이름 조회 없이 실제 루프백 주소로만 수신한다.
        socketserver.TCPServer.server_bind(self)
        self.server_name, self.server_port = self.server_address


class Handler(BaseHTTPRequestHandler):
    server_version = "WebsitePreview"
    sys_version = ""
    timeout = 10

    def log_message(self, *_):
        pass

    def log_request(self, code="-", size="-"):
        method = self.command if self.command in {"GET", "HEAD", "POST", "PATCH", "DELETE"} else "OTHER"
        LOG.info("%s %s", method, code)

    def reply(self, status, body=b"", content_type=None, headers=None):
        self.send_response(status)
        if content_type:
            self.send_header("Content-Type", content_type)
        if status != 204:
            self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        # 브라우저의 같은 출처 POST 폼이 Origin을 보내도록 한다.
        self.send_header("Referrer-Policy", "same-origin")
        self.send_header("Content-Security-Policy",
                         "default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'")
        for key, value in (headers or {}).items():
            self.send_header(key, value)
        self.end_headers()
        if body and self.command != "HEAD":
            self.wfile.write(body)

    def serve_html(self, status, body):
        self.reply(status, body, "text/html; charset=utf-8")

    def serve_json(self, status, data):
        self.reply(status, json.dumps(data, ensure_ascii=False).encode("utf-8"),
                   "application/json; charset=utf-8")

    def redirect(self, location):
        self.reply(303, headers={"Location": location})

    def guard_origin(self):
        port = self.server.server_port
        allowed = {f"127.0.0.1:{port}", f"localhost:{port}"}
        if port == 80:
            allowed.update(("127.0.0.1", "localhost"))
        host = self.headers.get("Host", "").lower()
        if len(self.headers.get_all("Host", [])) != 1 or host not in allowed:
            raise RequestError(403, "로컬 사이트 주소에서 요청하세요.")
        origins = self.headers.get_all("Origin", [])
        if origins and origins != ["http://" + host]:
            raise RequestError(403, "현재 사이트 주소에서 요청하세요.")
        if self.headers.get("Sec-Fetch-Site") == "cross-site" and self.command not in {"GET", "HEAD"}:
            raise RequestError(403, "현재 사이트 주소에서 요청하세요.")

    def allowed(self, *methods):
        if self.command not in methods:
            self.reply(405, "지원하지 않는 메서드입니다.".encode(), "text/plain; charset=utf-8",
                       {"Allow": ", ".join(methods)})
            return False
        return True

    def read(self, content_type):
        if self.headers.get_content_type() != content_type:
            raise RequestError(415, "요청 본문 형식을 확인하세요.")
        lengths = self.headers.get_all("Content-Length", [])
        if self.headers.get("Transfer-Encoding") or len(lengths) != 1 or not re.fullmatch(r"[0-9]{1,10}", lengths[0]):
            raise RequestError(400, "요청 본문 길이를 확인하세요.")
        length = int(lengths[0])
        if length > BODY_LIMIT:
            raise RequestError(413, "요청 본문이 너무 큽니다.")
        raw = self.rfile.read(length)
        if len(raw) != length:
            raise RequestError(400, "요청 본문을 다시 보내세요.")
        return raw.decode("utf-8", errors="strict")

    def read_json(self):
        return json.loads(self.read("application/json"))

    def read_form(self, allowed):
        return params(self.read("application/x-www-form-urlencoded"), allowed)

    def send_page(self, parameters):
        plan = self.server.plan
        page = parameters.get("page", "home")
        query = parameters.get("q")
        if query is not None:
            if not plan["features"]["search"]:
                raise RequestError(404, "이 사이트에는 검색 기능이 없습니다.")
            query = checked_text(query, "검색어", 120)
        notice = ""
        confirmed = parameters.get("sent", "")
        if self.server.inquiries_enabled and page == "contact" and confirmed:
            if re.fullmatch(r"[1-9][0-9]{0,17}", confirmed) and storage.find(self.server.database, int(confirmed)):
                notice = "문의가 접수되었습니다."
        status = 200 if query is not None or page in self.server.slugs else 404
        self.serve_html(status, render_site(plan, page, "/", query, notice=notice))

    def inbox(self, query):
        if self.command in {"GET", "HEAD"}:
            conditions = params(query, {"q", "status"})
            term = checked_text(conditions.get("q", ""), "검색어", 120)
            status = conditions.get("status", "")
            if status not in ("", "new", "done"):
                raise RequestError(400, "문의 처리 상태를 확인하세요.")
            records = storage.listed(self.server.database, term, status)
            self.serve_html(200, render_inbox(self.server.plan, records, status, term))
        elif self.allowed("GET", "HEAD", "POST"):
            data = self.read_form({"name", "contact", "message"})
            try:
                record = storage.create(self.server.database, *inquiry_values(data))
            except RequestError as error:
                self.serve_html(error.code, render_site(self.server.plan, "contact", notice=str(error), form_values=data))
                return
            self.redirect(f'/?page=contact&sent={record["id"]}')

    def inbox_action(self, ident, action):
        if not self.allowed("POST"):
            return
        if action == "status":
            record = self.update_status(ident, self.read_form({"status"}))
        else:
            confirmation = self.read_form({"confirm"})
            if confirmation != {"confirm": "delete"}:
                raise RequestError(400, "삭제를 확인하세요.")
            record = storage.delete(self.server.database, ident)
        if not record:
            raise RequestError(404, "문의를 찾을 수 없습니다.")
        self.redirect("/inquiries")

    def update_status(self, ident, data):
        if not isinstance(data, dict) or data.keys() != {"status"} or data["status"] not in ("new", "done"):
            raise RequestError(400, "문의 처리 상태를 확인하세요.")
        return storage.set_status(self.server.database, ident, data["status"])

    def inquiry_api(self, ident, query):
        db = self.server.database
        if ident is None:
            if self.command == "GET":
                conditions = params(query, {"q", "status"})
                term = checked_text(conditions.get("q", ""), "검색어", 120)
                state = conditions.get("status", "")
                if state not in ("", "new", "done"):
                    raise RequestError(400, "문의 처리 상태를 확인하세요.")
                self.serve_json(200, {"inquiries": storage.listed(db, term, state)})
            elif self.allowed("GET", "POST"):
                self.serve_json(201, {"inquiry": storage.create(db, *inquiry_values(self.read_json()))})
            return
        if not self.allowed("GET", "PATCH", "DELETE"):
            return
        if self.command == "DELETE":
            if not storage.delete(db, ident):
                raise RequestError(404, "문의를 찾을 수 없습니다.")
            self.reply(204)
            return
        record = self.update_status(ident, self.read_json()) if self.command == "PATCH" else storage.find(db, ident)
        if not record:
            raise RequestError(404, "문의를 찾을 수 없습니다.")
        self.serve_json(200, {"inquiry": record})

    def route(self):
        self.guard_origin()
        path = urlsplit(self.path)
        if path.scheme or path.netloc or not path.path.startswith("/"):
            raise RequestError(400, "요청 주소를 확인하세요.")
        if path.path == "/":
            if self.allowed("GET", "HEAD"):
                self.send_page(params(path.query, {"page", "q", "sent"}))
            return
        if path.path in STATIC:
            if self.allowed("GET", "HEAD"):
                asset = (self.server.web / path.path[1:]).resolve()
                if not asset.is_relative_to(self.server.web):
                    raise RequestError(404, "파일을 찾을 수 없습니다.")
                self.reply(200, asset.read_bytes(), STATIC[path.path])
            return
        if self.server.inquiries_enabled:
            if path.path == "/inquiries":
                self.inbox(path.query)
                return
            action = re.fullmatch(r"/inquiries/([1-9][0-9]{0,17})/(status|delete)", path.path)
            if action:
                self.inbox_action(int(action[1]), action[2])
                return
            api = re.fullmatch(r"/api/inquiries(?:/([1-9][0-9]{0,17}))?", path.path)
            if api:
                self.inquiry_api(int(api[1]) if api[1] else None, path.query)
                return
        raise RequestError(404, "페이지를 찾을 수 없습니다.")

    def dispatch(self):
        try:
            self.route()
        except RequestError as error:
            self.error_response(error.code, str(error))
        except (ValueError, UnicodeError, RecursionError):
            self.error_response(400, "요청의 문자와 형식을 확인하세요.")
        except (BrokenPipeError, ConnectionResetError, TimeoutError):
            self.close_connection = True
        except (OSError, sqlite3.Error):
            LOG.exception("로컬 요청 처리 실패")
            self.error_response(500, "사이트 요청을 처리하지 못했습니다. 서버를 확인하세요.")

    def error_response(self, status, message):
        if self.path.startswith("/api/"):
            self.serve_json(status, {"error": message})
        else:
            self.reply(status, message.encode("utf-8"), "text/plain; charset=utf-8")

    do_GET = do_HEAD = do_POST = do_PATCH = do_DELETE = do_OPTIONS = dispatch
