"""프로젝트 제작기의 실제 루프백 HTTP 서버와 격리 SQLite를 검증한다."""
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from http.client import HTTPConnection
from io import BytesIO
import json
from pathlib import Path
import sqlite3
import tempfile
from threading import Thread
import unittest
from urllib.parse import urlencode
from zipfile import ZipFile

from server import database
from server.http import LocalServer

ROOT = Path(__file__).resolve().parents[1]
EXAMPLE = {
    "name": "  문서 보관함  ",
    "fields": [
        {"label": "  문서명  ", "kind": "text", "required": True},
        {"label": "검토일", "kind": "date", "required": False},
    ],
}


class ServerTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.path = Path(directory.name) / "isolated.sqlite3"
        database.initialize(self.path)
        self.server = LocalServer(0, self.path, ROOT / "web")
        thread = Thread(target=self.server.serve_forever, kwargs={"poll_interval": 0.01}, daemon=True)
        thread.start()
        self.addCleanup(thread.join)
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)

    def request(self, method="GET", path="/api/projects", data=None, headers=None, raw=None):
        headers = dict(headers or {})
        if data is not None:
            raw = json.dumps(data).encode()
            headers.setdefault("Content-Type", "application/json")
        with closing(HTTPConnection(*self.server.server_address, timeout=5)) as conn:
            conn.request(method, path, raw, headers)
            response = conn.getresponse()
            body = response.read()
            if response.getheader("Content-Type", "").startswith("application/json") and body:
                body = json.loads(body)
            return response.status, dict(response.getheaders()), body

    def test_seed_and_idempotent_init(self):
        projects = self.request()[2]["projects"]
        self.assertEqual([p["name"] for p in projects], ["비품 대장", "독서 기록"])
        self.assertEqual([f["label"] for f in projects[0]["fields"]], ["비품명", "수량", "점검일"])
        self.assertIs(projects[0]["fields"][2]["required"], False)
        for item in projects:
            self.request("DELETE", f'/api/projects/{item["id"]}', headers={"If-Match": '"1"'})
        database.initialize(self.path)
        self.assertEqual(self.request()[2], {"projects": []})
        with closing(sqlite3.connect(self.path)) as db:
            self.assertEqual(db.execute("SELECT count(*) FROM project_fields").fetchone()[0], 0)

    def test_crud_order_revisions_and_persistence(self):
        status, headers, body = self.request("POST", data=EXAMPLE)
        project = body["project"]
        url = headers["Location"]
        self.assertEqual((status, headers["ETag"], project["revision"]), (201, '"1"', 1))
        self.assertEqual(project["name"], "문서 보관함")
        self.assertEqual(project["fields"][0]["label"], "문서명")
        self.assertTrue(project["updated_at"].endswith("Z"))
        self.assertEqual(self.request("GET", url)[2], body)
        changed = {"name": "자료", "fields": list(reversed(project["fields"]))}
        status, headers, body = self.request("PUT", url, changed, {"If-Match": '"1"'})
        self.assertEqual((status, headers["ETag"], body["project"]["revision"]), (200, '"2"', 2))
        self.assertEqual(body["project"]["fields"], changed["fields"])
        database.initialize(self.path)
        self.assertEqual(self.request("GET", url)[2], body)
        self.assertEqual(self.request("DELETE", url, headers={"If-Match": '"2"'})[::2], (204, b""))
        self.assertEqual(self.request("GET", url)[0], 404)

    def test_text_and_kind_filters_match_whole_project(self):
        self.request("POST", data={"name": "100% 시험", "fields": [
            {"label": "_PART", "kind": "text", "required": True},
            {"label": "개수", "kind": "number", "required": True},
        ]})
        for term in ("_part", "%"):
            path = "/api/projects?" + urlencode({"q": term, "kind": "number"})
            result = self.request("GET", path)[2]["projects"]
            self.assertEqual([p["name"] for p in result], ["100% 시험"])
            self.assertEqual(len(result[0]["fields"]), 2)
        self.assertEqual(self.request("GET", "/api/projects?q=unused")[2], {"projects": []})
        for query in ("kind=unknown", "kind=text&kind=date", "unknown=value", "q=" + "x" * 121):
            self.assertEqual(self.request("GET", "/api/projects?" + query)[0], 400)

    def test_invalid_designs_and_atomic_replacement(self):
        item = EXAMPLE["fields"][0]
        for invalid in [
            {}, {"name": "  "}, {"name": "a" * 61}, {"name": "두\n줄"}, {"name": "\ud800"},
            {"fields": []}, {"fields": [item] * 9}, {"fields": [{"label": "누락"}]},
            {"fields": [item, dict(item, label="문서명")]}, {"fields": [dict(item, kind="time")]},
            {"fields": [dict(item, required=1)]}, {"fields": [dict(item, label="x" * 31)]},
            {"name": "업무", "extra": "제외 필드"},
        ]:
            payload = dict(EXAMPLE, **invalid) if invalid else {}
            with self.subTest(invalid=invalid):
                self.assertEqual(self.request("POST", data=payload)[0], 400)
                self.assertEqual(self.request("PUT", "/api/projects/1", payload, {"If-Match": '"1"'})[0], 400)
        project = self.request("GET", "/api/projects/1")[2]["project"]
        self.assertEqual((project["name"], project["revision"]), ("비품 대장", 1))
        self.assertEqual(len(self.request()[2]["projects"]), 2)

    def test_same_revision_has_only_one_writer(self):
        url = "/api/projects/1"
        self.assertEqual(self.request("PUT", url, EXAMPLE)[0], 428)
        self.assertEqual(self.request("DELETE", url)[0], 428)
        def write(number):
            return self.request("PUT", url, dict(EXAMPLE, name=f"새 한도 {number}"), {"If-Match": '"1"'})[0]
        with ThreadPoolExecutor(max_workers=2) as pool:
            self.assertEqual(sorted(pool.map(write, [1, 2])), [200, 412])
        self.assertEqual(self.request("DELETE", url, headers={"If-Match": '"1"'})[0], 412)
        self.assertEqual(self.request("GET", url)[1]["ETag"], '"2"')

    def test_unrelated_database_is_untouched(self):
        path = self.path.with_name("other.sqlite3")
        with closing(sqlite3.connect(path)) as db:
            db.execute("CREATE TABLE notes (title TEXT)")
            db.execute("INSERT INTO notes VALUES ('보존')")
            db.commit()
        with self.assertRaises(ValueError):
            database.initialize(path)
        with closing(sqlite3.connect(path)) as db:
            self.assertEqual(db.execute("SELECT title FROM notes").fetchone(), ("보존",))

    def test_local_only_static_root_and_headers(self):
        status, headers, body = self.request("GET", "/")
        self.assertEqual(status, 200)
        self.assertIn("html", body.decode("utf-8").lower())
        self.assertIn("connect-src 'self'", headers["Content-Security-Policy"])
        self.assertEqual(headers["X-Content-Type-Options"], "nosniff")
        for path in ["/config.ini", "/data/projects.sqlite3", "/server/model.py"]:
            self.assertEqual(self.request("GET", path)[0], 404)
        for headers in ({"Host": "elsewhere.invalid"}, {"Origin": "null"}):
            self.assertEqual(self.request("GET", headers=headers)[0], 403)
        self.assertEqual(self.request("PATCH", "/api/projects/1")[0], 405)

    def test_json_body_errors(self):
        self.assertEqual(self.request("POST", raw=b"{}")[0], 415)
        for raw, expected in [(b"[", 400), (b" " * 32769, 413), (b"\xff", 400)]:
            self.assertEqual(self.request("POST", raw=raw, headers={"Content-Type": "application/json"})[0], expected)

    def test_zip_is_returned_for_saved_revision(self):
        path = "/api/projects/1/download.zip"
        self.assertEqual(self.request("GET", path, headers={"If-Match": '"9"'})[0], 412)
        status, headers, data = self.request("GET", path, headers={"If-Match": '"1"'})
        self.assertEqual((status, headers["Content-Type"], headers["ETag"]), (200, "application/zip", '"1"'))
        self.assertIn('"web-project-1.zip"', headers["Content-Disposition"])
        with ZipFile(BytesIO(data)) as archive:
            self.assertIsNone(archive.testzip())
            self.assertTrue(any(name.endswith("README.md") for name in archive.namelist()))
        self.assertEqual(self.request("GET", "/api/projects/99/download.zip")[0], 404)
