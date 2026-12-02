from http.client import HTTPConnection
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import unittest
from urllib.parse import urlencode

from runtime.http import LocalServer
from runtime.storage import find, initialize

WEB = Path(__file__).resolve().parents[1] / "web"
PLAN = {
    "title": "동네 공방",
    "summary": "함께 만드는 작업실",
    "theme": "warm",
    "pages": [
        {"slug": "home", "title": "홈", "body": "", "items": []},
        {"slug": "schedule", "title": "일정", "body": "", "items": [
            {"title": "토요일 도자기", "body": "오후 두 시"},
        ]},
        {"slug": "faq", "title": "FAQ", "body": "", "items": [
            {"title": "준비물이 있나요?", "body": "편한 옷을 입고 오세요."},
        ]},
        {"slug": "contact", "title": "문의", "body": "", "items": []},
    ],
    "features": {"search": True, "inquiries": True},
}


class SiteTests(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.db = Path(directory.name) / "site.sqlite3"
        initialize(self.db)
        self.server = LocalServer(0, self.db, WEB, PLAN)
        thread = Thread(target=self.server.serve_forever, kwargs={"poll_interval": .05}, daemon=True)
        thread.start()
        self.addCleanup(thread.join, 2)
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)

    def request(self, path="/", method="GET", payload=None, *, form=False, headers=None):
        args = dict(headers or {})
        body = None
        if payload is not None:
            args["Content-Type"] = ("application/x-www-form-urlencoded" if form else "application/json")
            body = (urlencode(payload) if form else json.dumps(payload, ensure_ascii=False)).encode("utf-8")
        conn = HTTPConnection("127.0.0.1", self.server.server_port, timeout=5)
        try:
            conn.request(method, path, body=body, headers=args)
            response = conn.getresponse()
            return response.status, dict(response.getheaders()), response.read().decode("utf-8")
        finally:
            conn.close()

    def test_pages_faq_and_local_assets(self):
        status, headers, html = self.request()
        self.assertEqual(status, 200)
        self.assertIn("동네 공방", html)
        self.assertIn("?page=schedule", html)
        self.assertIn("frame-ancestors 'none'", headers["Content-Security-Policy"])
        self.assertIn("<details>", self.request("/?page=faq")[2])
        self.assertIn("편한 옷을 입고 오세요.", self.request("/?page=faq")[2])
        self.assertEqual(self.request("/?page=missing")[0], 404)
        self.assertEqual(self.request("/site.css")[0], 200)
        self.assertEqual(self.request("/site.js")[0], 200)
        self.assertEqual(self.request("/config.ini")[0], 404)

    def test_search_finds_items_and_links_to_source(self):
        status, _, body = self.request("/?" + urlencode({"q": "도자기"}))
        self.assertEqual(status, 200)
        self.assertIn("토요일 도자기", body)
        self.assertIn('?page=schedule">토요일 도자기', body)
        self.assertIn("맞는 내용이 없습니다.", self.request("/?q=xyz")[2])
        self.assertIn("검색할 단어를 입력하세요.", self.request("/?q=")[2])

    def test_native_form_stores_and_redirects(self):
        status, headers, _ = self.request("/inquiries", "POST", {"name": "질문자", "message": "일정 문의"}, form=True)
        self.assertEqual(status, 303)
        self.assertIn("문의가 접수되었습니다.", self.request(headers["Location"])[2])
        initialize(self.db)
        self.assertEqual(find(self.db, 1)["message"], "일정 문의")
        self.assertIn("질문자", self.request("/inquiries")[2])
        self.assertEqual(self.request("/inquiries/1/status", "POST", {"status": "done"}, form=True)[0], 303)
        self.assertEqual(find(self.db, 1)["status"], "done")

    def test_rest_crud_and_search(self):
        status, _, body = self.request("/api/inquiries", "POST", {"name": "김", "contact": "", "message": "레코드 저장"})
        self.assertEqual(status, 201)
        record = json.loads(body)["inquiry"]
        location = f'/api/inquiries/{record["id"]}'
        self.assertEqual(self.request(location)[0], 200)
        self.assertEqual(self.request(location, "PATCH", {"status": "done"})[0], 200)
        query = "/api/inquiries?" + urlencode({"q": "저장", "status": "done"})
        self.assertEqual(len(json.loads(self.request(query)[2])["inquiries"]), 1)
        self.assertEqual(self.request(location, "DELETE")[0], 204)
        self.assertEqual(self.request(location)[0], 404)

    def test_input_and_origin_boundary(self):
        url = "/api/inquiries"
        request = {"name": "질문자", "message": "정상"}
        self.assertEqual(self.request(url, "POST", request, headers={"Origin": "http://unknown.invalid"})[0], 403)
        self.assertEqual(self.request(url, "POST", request, headers={"Host": "outside.invalid"})[0], 403)
        status, _, body = self.request(url, "POST", {"name": "질문자", "message": " "})
        self.assertEqual(status, 400)
        self.assertIn("문의 내용", json.loads(body)["error"])
        self.assertEqual(find(self.db, 1), None)

    def test_submitted_text_is_displayed_as_text(self):
        data = {"name": "<strong>질문</strong>", "message": "내용"}
        self.assertEqual(self.request("/api/inquiries", "POST", data)[0], 201)
        html = self.request("/inquiries")[2]
        self.assertIn("&lt;strong&gt;질문&lt;/strong&gt;", html)
        self.assertNotIn("<strong>질문</strong>", html)


if __name__ == "__main__":
    unittest.main()
