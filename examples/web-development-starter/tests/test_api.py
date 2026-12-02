from concurrent.futures import ThreadPoolExecutor
import http.client
import json
from pathlib import Path
import socket
import tempfile
from threading import Thread
import unittest
from urllib.parse import urlencode

from server.database import initialize
from server.http import LocalServer


class TaskApiTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        root = Path(directory.name)
        web = root / "web"
        web.mkdir()
        (web / "index.html").write_text("<title>테스트</title>", encoding="utf-8")
        db = root / "tasks.db"
        initialize(db)
        self.server = LocalServer(0, db, web)
        thread = Thread(target=self.server.serve_forever, kwargs={"poll_interval": 0.01}, daemon=True)
        thread.start()
        self.addCleanup(thread.join)
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)

    def request(self, method, path="/api/tasks", payload=None, *, raw=None, headers=None):
        headers = dict(headers or {})
        if payload is not None:
            raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            headers.setdefault("Content-Type", "application/json")
        conn = http.client.HTTPConnection(*self.server.server_address, timeout=4)
        try:
            conn.request(method, path, body=raw, headers=headers)
            response = conn.getresponse()
            data = response.read()
            if data and response.getheader("Content-Type", "").startswith("application/json"):
                data = json.loads(data)
            return response.status, dict(response.getheaders()), data
        finally:
            conn.close()

    def test_crud_and_defaults(self):
        status, headers, result = self.request("POST", payload={"title": "  검색 화면  "})
        self.assertEqual(status, 201)
        task = result["task"]
        self.assertEqual((task["title"], task["description"], task["status"], task["priority"]),
                         ("검색 화면", "", "todo", "normal"))
        path = headers["Location"]
        self.assertEqual(self.request("GET", path)[2], result)
        update = {"title": "화면 확인", "description": " 새 설명 ", "status": "done", "priority": "high"}
        status, _, result = self.request("PUT", path, update)
        self.assertEqual(status, 200)
        self.assertEqual(result["task"]["description"], "새 설명")
        self.assertEqual(result["task"]["created_at"], task["created_at"])
        self.assertEqual(self.request("DELETE", path)[::2], (204, b""))
        self.assertEqual(self.request("GET", path)[0], 404)
        self.assertEqual(self.request("DELETE", path)[0], 404)

    def test_search_and_combined_filters(self):
        for priority in ("normal", "high"):
            result = self.request("POST", payload={"title": "버튼", "description": "100% UI_확인",
                                                  "status": "doing", "priority": priority})
            self.assertEqual(result[0], 201)
        query = urlencode({"q": "ui_", "status": "doing", "priority": "high"})
        status, _, result = self.request("GET", "/api/tasks?" + query)
        self.assertEqual(status, 200)
        self.assertEqual([task["title"] for task in result["tasks"]], ["버튼"])
        for term in ["%", "_", "' OR 1=1 --"]:
            _, _, result = self.request("GET", "/api/tasks?" + urlencode({"q": term}))
            self.assertEqual(len(result["tasks"]), 0 if term.startswith("'") else 2)
        _, _, result = self.request("GET", "/api/tasks?q=&priority=&status=")
        ids = [task["id"] for task in result["tasks"]]
        self.assertEqual(ids, sorted(ids, reverse=True))
        self.assertEqual(len(ids), 8)

    def test_invalid_inputs_do_not_write(self):
        for payload in [
            {}, {"title": "  "}, {"title": 2}, {"title": "가" * 121},
            {"title": "제목", "description": "a" * 2001}, {"title": "제목", "status": "other"},
            {"title": "제목", "priority": []}, {"title": "제목", "id": 999}, [],
        ]:
            with self.subTest(payload_type=type(payload)):
                status, _, result = self.request("POST", payload=payload)
                self.assertEqual(status, 400)
                self.assertIsInstance(result["error"], str)
        self.assertEqual(self.request("PUT", "/api/tasks/1", {"title": "부분 수정"})[0], 400)
        for query in ["q=x&q=y", "other=z", "priority=none", "status=other", "q=" + "x" * 121]:
            self.assertEqual(self.request("GET", "/api/tasks?" + query)[0], 400)
        self.assertEqual(len(self.request("GET")[2]["tasks"]), 6)

    def test_json_format_and_size(self):
        headers = {"Content-Type": "application/json"}
        for raw in [b"{broken", b"\xff", b'{"title":"\\ud800"}']:
            self.assertEqual(self.request("POST", raw=raw, headers=headers)[0], 400)
        self.assertEqual(self.request("POST", raw=b"x" * 32769, headers=headers)[0], 413)
        self.assertEqual(self.request("POST", raw=b"{}", headers={"Content-Type": "text/plain"})[0], 415)

    def test_stale_edit_and_delete(self):
        path = "/api/tasks/1"
        before = self.request("GET", path)[1]["ETag"]
        update = {"title": "다른 창에서 수정", "description": "", "status": "doing", "priority": "high"}
        first = self.request("PUT", path, update, headers={"If-Match": before})
        self.assertEqual(first[0], 200)
        self.assertNotEqual(first[1]["ETag"], before)
        self.assertEqual(self.request("PUT", path, update, headers={"If-Match": before})[0], 412)
        self.assertEqual(self.request("DELETE", path, headers={"If-Match": before})[0], 412)
        self.assertEqual(self.request("GET", path)[2], first[2])
        self.assertEqual(self.request("DELETE", path, headers={"If-Match": first[1]["ETag"]})[0], 204)

    def test_concurrent_writes(self):
        def add(number):
            return self.request("POST", payload={"title": f"병렬 {number}"})
        with ThreadPoolExecutor(max_workers=4) as pool:
            results = list(pool.map(add, range(12)))
        self.assertEqual({r[0] for r in results}, {201})
        self.assertEqual(len({r[2]["task"]["id"] for r in results}), 12)
        self.assertEqual(len(self.request("GET")[2]["tasks"]), 18)

    def test_local_origin_and_request_methods(self):
        local = f"http://127.0.0.1:{self.server.server_port}"
        self.assertEqual(self.request("GET", headers={"Origin": local})[0], 200)
        # Host/Origin 문자열만 바꾼 로컬 요청.
        for headers in [{"Host": "other.invalid"}, {"Origin": "null"}, {"Origin": local + "0"}]:
            self.assertEqual(self.request("DELETE", "/api/tasks/1", headers=headers)[0], 403)
        status, headers, _ = self.request("PATCH", "/api/tasks/1")
        self.assertEqual(status, 405)
        self.assertIn("PUT", headers["Allow"])
        self.assertEqual(self.request("GET", "/api/tasks/9223372036854775808")[0], 404)
        self.assertEqual(self.request("GET", "/api/tasks/1")[0], 200)

    def test_files_and_security_headers(self):
        status, headers, html = self.request("GET", "/")
        self.assertEqual(status, 200)
        self.assertIn("테스트", html.decode("utf-8"))
        self.assertIn("connect-src 'self'", headers["Content-Security-Policy"])
        self.assertEqual(headers["X-Content-Type-Options"], "nosniff")
        self.assertNotIn("Access-Control-Allow-Origin", headers)
        for path in ["/../config.ini", "/%2e%2e%5ctasks.db", "/server/schema.sql", "/tasks.db", "/absent.js"]:
            self.assertEqual(self.request("GET", path)[0], 404)
        self.assertEqual(self.request("HEAD", "/")[::2], (200, b""))

    def test_malformed_request_does_not_break_server(self):
        with self.assertLogs("taskboard", level="WARNING"):
            with socket.create_connection(self.server.server_address, timeout=3) as conn:
                conn.sendall(b"invalid request syntax here\r\n\r\n")
                self.assertTrue(conn.recv(1024))
        self.assertEqual(self.request("GET")[0], 200)
