from concurrent.futures import ThreadPoolExecutor
from http.client import HTTPConnection
from io import BytesIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import unittest
from urllib.parse import urlencode
from zipfile import ZipFile

from server import database
from server.analyzer import SAMPLE_BRIEF, analyze
from server.http import LocalServer
from server.model import RequestError, brief_value, plan_value


class AnalyzerTests(unittest.TestCase):
    def test_example_maps_written_content_without_inventing_facts(self):
        plan = analyze(SAMPLE_BRIEF)
        self.assertEqual(plan["title"], "동네 공방")
        self.assertEqual(plan["theme"], "warm")
        self.assertEqual(plan["features"], {"search": True, "inquiries": True})
        self.assertEqual([page["slug"] for page in plan["pages"]],
                         ["home", "about", "services", "schedule", "faq", "contact"])
        self.assertEqual(plan["pages"][2]["items"][0]["title"], "나무 트레이 만들기")
        self.assertEqual(plan["pages"][3]["items"][1], {"title": "일요일 오후 2시", "body": "손바느질 파우치"})
        self.assertEqual(plan["pages"][0]["body"], "")
        self.assertEqual(plan["review"], [])

    def test_natural_request_and_unsupported_function(self):
        plan = analyze("‘달빛 공방’이라는 이름의 웹사이트를 만들어 주세요. 프로그램, 운영 시간, FAQ가 있어야 합니다.\n"
                       "검색은 빼고 문의 접수를 추가해 주세요. 테마는 고대비로 해 주세요. 결제 기능도 필요해요.")
        self.assertEqual(plan["title"], "달빛 공방")
        self.assertEqual(plan["theme"], "contrast")
        self.assertEqual(plan["features"], {"search": False, "inquiries": True})
        self.assertEqual([page["slug"] for page in plan["pages"]], ["home", "services", "schedule", "faq", "contact"])
        self.assertTrue(any("결제" in note for note in plan["review"]))
        self.assertFalse(plan["pages"][2]["items"])

    def test_marked_contents_and_negative_page(self):
        plan = analyze("사이트명: 실험 스튜디오\n페이지: 소개, FAQ, 문의\n"
                       "기능: 검색, 문의 접수\nFAQ 페이지는 제외하고 일정 페이지는 추가해 주세요.\n"
                       "일정: 월요일 10:00 | 오전 수업\n특별 이벤트: 현장 사진을 넣고 싶어요.")
        self.assertNotIn("faq", [page["slug"] for page in plan["pages"]])
        self.assertEqual(plan["pages"][-1]["items"], [{"title": "월요일 10:00", "body": "오전 수업"}])
        self.assertTrue(any("특별 이벤트" in note for note in plan["review"]))

    def test_plan_validation_and_source_limits(self):
        with self.assertRaises(RequestError):
            brief_value({"brief": "하" * 4001})
        self.assertEqual(brief_value({"brief": "이름\r\n설명"}), "이름\n설명")
        plan = analyze(SAMPLE_BRIEF)
        plan["pages"] = plan["pages"][1:]
        with self.assertRaises(RequestError):
            plan_value(plan)
        plan = analyze(SAMPLE_BRIEF)
        plan["pages"].pop()
        with self.assertRaises(RequestError):
            plan_value(plan)

    def test_search_target_adds_faq_and_explicit_home_body_stays(self):
        plan = analyze("사이트명: 서울\t공방\n소개: 공방 소개\n홈: 신청 현황을 안내합니다.\n기능: FAQ 검색")
        self.assertEqual(plan["title"], "서울 공방")
        self.assertEqual(plan["pages"][0]["body"], "신청 현황을 안내합니다.")
        self.assertEqual(plan["pages"][1]["slug"], "faq")
        self.assertTrue(plan["features"]["search"])
        plan = analyze("FAQ를 검색할 수 있게 만들어 주세요.")
        self.assertEqual(plan["pages"][1]["slug"], "faq")

    def test_negative_coordinated_features_stay_disabled(self):
        plan = analyze("기능: 검색, 문의 접수\n검색과 문의 접수는 빼 주세요.")
        self.assertEqual(plan["features"], {"search": False, "inquiries": False})
        plan = analyze("기능: 검색과 문의 접수는 빼 주세요.\n페이지: 소개와 일정을 넣지 마세요.")
        self.assertEqual(plan["features"], {"search": False, "inquiries": False})
        self.assertEqual([page["slug"] for page in plan["pages"]], ["home"])

    def test_natural_request_preserves_quoted_page_content(self):
        plan = analyze("페이지: 소개와 문의\n일정 페이지에는 '목요일 오전 11시에 시작합니다.'라는 문구를 넣어 주세요.")
        self.assertEqual([page["slug"] for page in plan["pages"]], ["home", "about", "contact", "schedule"])
        self.assertEqual(plan["pages"][-1]["body"], "목요일 오전 11시에 시작합니다.")


class LocalServerTests(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        root = Path(directory.name)
        web = root / "web"
        web.mkdir()
        (web / "index.html").write_text("<!doctype html><title>Test</title>", encoding="utf-8")
        self.database = root / "projects.sqlite3"
        database.initialize(self.database)
        self.server = LocalServer(0, self.database, web)
        self.thread = Thread(target=self.server.serve_forever, kwargs={"poll_interval": .01}, daemon=True)
        self.thread.start()
        self.addCleanup(self.thread.join)
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)

    def request(self, method, path, body=None, headers=None):
        headers = dict(headers or {})
        if body is not None:
            body = json.dumps(body, ensure_ascii=False).encode()
            headers.setdefault("Content-Type", "application/json")
        with_connection = HTTPConnection("127.0.0.1", self.server.server_port, timeout=4)
        try:
            with_connection.request(method, path, body, headers)
            response = with_connection.getresponse()
            data = response.read()
            if data and response.getheader("Content-Type", "").startswith("application/json"):
                data = json.loads(data)
            return response.status, dict(response.getheaders()), data
        finally:
            with_connection.close()

    def test_sample_endpoint_and_analysis_leave_database_unchanged(self):
        self.assertEqual(self.request("GET", "/api/sample")[2]["brief"], SAMPLE_BRIEF)
        first = self.request("GET", "/api/projects")[2]["projects"]
        self.assertEqual(len(first), 1)
        result = self.request("POST", "/api/analyze", {"brief": "사이트명: 새 박물관"})
        self.assertEqual(result[0], 200)
        self.assertEqual(result[2]["plan"]["title"], "새 박물관")
        self.assertEqual(first, self.request("GET", "/api/projects")[2]["projects"])
        self.assertEqual(self.request("POST", "/api/analyze", {"brief": ""})[0], 400)

    def test_crud_filters_and_restart(self):
        brief = "사이트명: 옛길 여행\n분위기: 따뜻한\n페이지: 일정"
        payload = {"brief": brief, "plan": analyze(brief)}
        status, headers, created = self.request("POST", "/api/projects", payload)
        self.assertEqual(status, 201)
        self.assertEqual(headers["ETag"], '"1"')
        path = headers["Location"]
        identifier = created["project"]["id"]
        self.assertEqual(self.request("PUT", path, payload)[0], 428)
        payload["plan"]["title"] = "겨울 역사 기행"
        saved = self.request("PUT", path, payload, {"If-Match": '"1"'})
        self.assertEqual(saved[0], 200)
        self.assertEqual(saved[2]["project"]["revision"], 2)
        database.initialize(self.database)
        self.assertEqual(self.request("GET", path)[2], saved[2])
        query = urlencode({"q": "겨울", "theme": "warm"})
        self.assertEqual([p["id"] for p in self.request("GET", "/api/projects?" + query)[2]["projects"]],
                         [identifier])
        self.assertEqual(self.request("DELETE", path, headers={"If-Match": '"1"'})[0], 412)
        self.assertEqual(self.request("DELETE", path, headers={"If-Match": '"2"'})[0], 204)
        self.assertEqual(self.request("GET", path)[0], 404)

    def test_same_revision_prevents_concurrent_lost_update(self):
        path = "/api/projects/1"
        def update(title):
            plan = analyze(SAMPLE_BRIEF)
            plan["title"] = title
            return self.request("PUT", path, {"brief": SAMPLE_BRIEF, "plan": plan}, {"If-Match": '"1"'})[0]
        with ThreadPoolExecutor(max_workers=2) as pool:
            self.assertEqual(sorted(pool.map(update, ("봄 공방", "겨울 공방"))), [200, 412])

    def test_offline_boundary_and_body_validation(self):
        self.assertEqual(self.server.server_address[0], "127.0.0.1")
        self.assertEqual(self.request("GET", "/", headers={"Host": "other.invalid"})[0], 403)
        self.assertEqual(self.request("GET", "/", headers={"Origin": "null"})[0], 403)
        self.assertEqual(self.request("GET", "/../config.ini")[0], 404)
        self.assertNotIn("Access-Control-Allow-Origin", self.request("GET", "/")[1])
        self.assertEqual(self.request("GET", "/")[1]["X-Frame-Options"], "DENY")
        self.assertEqual(self.request("POST", "/api/analyze", {"brief": "x"},
                                      {"Content-Type": "text/plain"})[0], 415)
        self.assertEqual(self.request("POST", "/api/analyze", headers={"Content-Type": "application/json",
                                                                         "Content-Length": str(1024**2 + 1)})[0], 413)

    def test_saved_preview_and_zip(self):
        status, headers, html = self.request("GET", "/api/projects/1/preview?page=faq")
        self.assertEqual(status, 200)
        self.assertIn(b'<html', html)
        self.assertIn("준비물이 있나요?".encode(), html)
        self.assertEqual(headers["X-Frame-Options"], "SAMEORIGIN")
        self.assertIn("frame-ancestors 'self'", headers["Content-Security-Policy"])
        status, _, data = self.request("GET", "/api/projects/1/preview?" + urlencode({"q": "파우치"}))
        self.assertEqual(status, 200)
        self.assertIn("파우치".encode(), data)
        self.assertEqual(self.request("GET", "/api/projects/1/preview?page=missing")[0], 404)
        self.assertEqual(self.request("GET", "/site.css")[0], 200)
        status, headers, zipped = self.request("GET", "/api/projects/1/download.zip", headers={"If-Match": '"1"'})
        self.assertEqual(status, 200)
        self.assertEqual(headers["Content-Disposition"], 'attachment; filename="website-1.zip"')
        self.assertEqual(headers["Content-Type"], "application/zip")
        with ZipFile(BytesIO(zipped)) as archive:
            self.assertIsNone(archive.testzip())
            self.assertTrue(any(name.endswith("/run.py") for name in archive.namelist()))


if __name__ == "__main__":
    unittest.main()
