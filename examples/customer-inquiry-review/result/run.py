"""로컬 문의 검토 화면과 결과 CSV를 제공한다."""

import argparse
import csv
import io
import json
import sqlite3
import sys
import webbrowser
from contextlib import closing
from hashlib import sha256
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit


ROOT = Path(__file__).resolve().parent
MAX_INQUIRIES = 5_000
MAX_ID_BYTES = 256
STATE_LABELS = {"pending": "검토 대기", "confirmed": "확정", "deferred": "보류"}
ACTION_LABELS = {"approve": "제안 승인", "correct": "수정 확정", "defer": "보류"}
STATIC_ASSETS = {
    "/": ("index.html", "text/html; charset=utf-8"),
    "/review.css": ("review.css", "text/css; charset=utf-8"),
    "/review.js": ("review.js", "text/javascript; charset=utf-8"),
}


class Conflict(ValueError):
    pass


def read_source(raw):
    data = json.loads(raw.decode("utf-8"))
    if not isinstance(data, dict) or data.get("version") != 1:
        raise ValueError("검토 자료의 형식이 맞지 않습니다.")
    categories = data.get("categories")
    if (not isinstance(categories, list) or not categories or
            not all(isinstance(value, str) and value.strip() for value in categories) or
            len(categories) != len(set(categories))):
        raise ValueError("검토 자료의 분류 목록을 확인하세요.")
    inquiries = data.get("inquiries")
    if not isinstance(inquiries, list) or not inquiries:
        raise ValueError("검토할 문의가 없습니다.")
    if len(inquiries) > MAX_INQUIRIES:
        raise ValueError(f"문의는 최대 {MAX_INQUIRIES:,}건까지 검토할 수 있습니다.")
    ids = set()
    for item in inquiries:
        if (not isinstance(item, dict) or not isinstance(item.get("id"), str) or not item["id"].strip() or
                not isinstance(item.get("text"), str) or not item["text"].strip() or item["id"] in ids):
            raise ValueError("검토 자료의 문의 ID와 원문을 확인하세요.")
        if len(item["id"].encode("utf-8")) > MAX_ID_BYTES:
            raise ValueError(f"문의 ID는 UTF-8 기준 {MAX_ID_BYTES}바이트 이하여야 합니다.")
        ids.add(item["id"])
        proposals = item.get("suggestions")
        if not isinstance(proposals, list) or any(
            not isinstance(proposal, dict) or proposal.get("category") not in categories or
            not isinstance(proposal.get("evidence"), str) or not proposal["evidence"].strip() or
            proposal["evidence"] not in item["text"] for proposal in proposals
        ):
            raise ValueError("분류 제안의 근거가 문의 원문과 일치하는지 확인하세요.")
        if len({proposal["category"] for proposal in proposals}) != len(proposals):
            raise ValueError("같은 문의에 분류 제안이 중복되었습니다.")
    return categories, inquiries


def current_item(row):
    if row is None:
        return {"state": "pending", "category": None, "revision": 0}
    return {"state": row["new_state"], "category": row["new_category"], "revision": row["sequence"]}


def protect_cell(value):
    text = "" if value is None else str(value)
    if text.startswith(("\t", "\r", "\n")) or text.lstrip().startswith(("=", "+", "-", "@", "＝", "＋", "－", "＠")):
        return "'" + text
    return text


def csv_output(headers, rows):
    stream = io.StringIO(newline="")
    writer = csv.writer(stream)
    writer.writerow(headers)
    writer.writerows([protect_cell(value) for value in row] for row in rows)
    return stream.getvalue().encode("utf-8-sig")


class ReviewStore:
    def __init__(self, root):
        data = (root / "review-data.json").read_bytes()
        self.categories, self.inquiries = read_source(data)
        self.by_id = {item["id"]: item for item in self.inquiries}
        self.database = root / f"review-{sha256(data).hexdigest()}.sqlite3"
        with closing(self.connect()) as connection, connection:
            connection.executescript("""
                CREATE TABLE IF NOT EXISTS decisions (
                    sequence INTEGER PRIMARY KEY,
                    inquiry_id TEXT NOT NULL,
                    action TEXT NOT NULL,
                    old_state TEXT NOT NULL,
                    old_category TEXT,
                    new_state TEXT NOT NULL,
                    new_category TEXT
                );
                CREATE INDEX IF NOT EXISTS decision_inquiry ON decisions(inquiry_id, sequence DESC);
            """)

    def connect(self):
        connection = sqlite3.connect(self.database)
        connection.row_factory = sqlite3.Row
        return connection

    def inbox(self):
        with closing(self.connect()) as connection:
            results = connection.execute("""
                SELECT * FROM decisions
                WHERE sequence IN (SELECT MAX(sequence) FROM decisions GROUP BY inquiry_id)
            """)
            states = {row["inquiry_id"]: current_item(row) for row in results}
        return {"categories": self.categories, "inquiries": [
            {**item, **states.get(item["id"], current_item(None))} for item in self.inquiries
        ]}

    def decide(self, payload):
        if not isinstance(payload, dict):
            raise ValueError("처리할 문의와 동작을 지정하세요.")
        inquiry_id, action = payload.get("id"), payload.get("action")
        revision, category = payload.get("revision"), payload.get("category")
        if not isinstance(inquiry_id, str) or inquiry_id not in self.by_id:
            raise ValueError("검토 목록에서 문의를 고르세요.")
        if not isinstance(action, str) or action not in ACTION_LABELS or type(revision) is not int or revision < 0:
            raise ValueError("검토 동작을 다시 선택하세요.")
        if action == "approve":
            proposals = self.by_id[inquiry_id]["suggestions"]
            if len(proposals) != 1:
                raise ValueError("제안이 없거나 여러 개입니다. 확정할 분류를 직접 고르세요.")
            category = proposals[0]["category"]
        elif action == "correct":
            if category not in self.categories:
                raise ValueError("확정할 분류를 고르세요.")
        else:
            category = None
        state = "deferred" if action == "defer" else "confirmed"
        with closing(self.connect()) as connection, connection:
            connection.execute("BEGIN IMMEDIATE")
            latest = connection.execute("""
                SELECT * FROM decisions WHERE inquiry_id = ? ORDER BY sequence DESC LIMIT 1
            """, (inquiry_id,)).fetchone()
            old = current_item(latest)
            if old["revision"] != revision:
                raise Conflict("다른 화면에서 이 문의가 변경됐습니다. 새 상태를 확인하고 다시 처리하세요.")
            sequence = connection.execute("""
                INSERT INTO decisions(inquiry_id, action, old_state, old_category, new_state, new_category)
                VALUES (?, ?, ?, ?, ?, ?)
            """, (inquiry_id, action, old["state"], old["category"], state, category)).lastrowid
        return {"id": inquiry_id, "state": state, "category": category, "revision": sequence}

    def confirmed_csv(self):
        rows = ((item["id"], item["text"], item["category"]) for item in self.inbox()["inquiries"]
                if item["state"] == "confirmed")
        return csv_output(("문의 ID", "문의 내용", "확정 분류"), rows)

    def history_csv(self):
        with closing(self.connect()) as connection:
            decisions = connection.execute("SELECT * FROM decisions ORDER BY sequence")
            rows = ((row["sequence"], row["inquiry_id"], ACTION_LABELS[row["action"]],
                     STATE_LABELS[row["old_state"]], row["old_category"],
                     STATE_LABELS[row["new_state"]], row["new_category"]) for row in decisions)
            return csv_output(("처리 순서", "문의 ID", "처리", "이전 상태", "이전 분류", "새 상태", "새 분류"), rows)


class ReviewServer(ThreadingHTTPServer):
    def __init__(self, port, store):
        self.store = store
        super().__init__(("127.0.0.1", port), Handler)
        self.hosts = {f"127.0.0.1:{self.server_port}", f"localhost:{self.server_port}"}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        return

    def send_data(self, status, body, content_type, download=None):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'self'; object-src 'none'; frame-ancestors 'none'")
        if download:
            self.send_header("Content-Disposition", f'attachment; filename="{download}"')
        self.end_headers()
        self.wfile.write(body)

    def send_json(self, status, data):
        self.send_data(status, json.dumps(data, ensure_ascii=False).encode("utf-8"), "application/json; charset=utf-8")

    def check_host(self):
        host = self.headers.get("Host", "")
        if host in self.server.hosts:
            return True
        self.send_json(403, {"error": "이 PC의 검토 화면 주소를 사용하세요."})
        return False

    def do_GET(self):
        if not self.check_host():
            return
        path = urlsplit(self.path).path
        try:
            if path in STATIC_ASSETS:
                name, content_type = STATIC_ASSETS[path]
                self.send_data(200, (ROOT / "web" / name).read_bytes(), content_type)
            elif path == "/api/review":
                self.send_json(200, self.server.store.inbox())
            elif path == "/exports/confirmed.csv":
                self.send_data(200, self.server.store.confirmed_csv(), "text/csv; charset=utf-8", "confirmed.csv")
            elif path == "/exports/history.csv":
                self.send_data(200, self.server.store.history_csv(), "text/csv; charset=utf-8", "history.csv")
            else:
                self.send_json(404, {"error": "요청한 화면이나 파일을 찾을 수 없습니다."})
        except (OSError, sqlite3.Error):
            self.send_json(500, {"error": "결과 파일을 읽을 수 없습니다. 압축을 모두 풀었는지 확인하세요."})

    def do_POST(self):
        if not self.check_host():
            return
        if self.path != "/api/decisions":
            self.send_json(404, {"error": "요청한 동작을 찾을 수 없습니다."})
            return
        origin = self.headers.get("Origin")
        if origin and origin != "http://" + self.headers["Host"]:
            self.send_json(403, {"error": "검토 화면에서만 수정할 수 있습니다."})
            return
        if self.headers.get_content_type() != "application/json":
            self.send_json(415, {"error": "JSON 형식의 검토 요청이 필요합니다."})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 16_384:
                raise ValueError("검토 요청의 크기를 확인하세요.")
            payload = json.loads(self.rfile.read(length).decode("utf-8"))
            result = self.server.store.decide(payload)
        except Conflict as error:
            self.send_json(409, {"error": str(error)})
        except (UnicodeDecodeError, json.JSONDecodeError, RecursionError):
            self.send_json(400, {"error": "검토 요청을 읽을 수 없습니다."})
        except ValueError as error:
            self.send_json(400, {"error": str(error)})
        except sqlite3.Error:
            self.send_json(500, {"error": "검토 결과를 저장할 수 없습니다. 폴더의 쓰기 권한을 확인하세요."})
        else:
            self.send_json(200, result)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8796)
    parser.add_argument("--open", action="store_true", help="기본 브라우저에서 검토 화면을 엽니다.")
    args = parser.parse_args()
    try:
        if not 0 <= args.port <= 65535:
            raise ValueError("포트 번호를 0부터 65535 사이로 지정하세요.")
        with ReviewServer(args.port, ReviewStore(ROOT)) as server:
            url = f"http://127.0.0.1:{server.server_port}"
            print(url, flush=True)
            if args.open:
                webbrowser.open(url)
            server.serve_forever()
    except KeyboardInterrupt:
        pass
    except (ValueError, OSError, sqlite3.Error) as error:
        print(f"검토 화면을 열 수 없습니다. {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
