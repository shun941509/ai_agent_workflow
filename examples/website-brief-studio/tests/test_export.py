import io
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from zipfile import ZipFile

from generate_for_agent import generate
from server.exporter import BLUEPRINT_FILES, build_site_zip, preview_html
from server.model import RequestError


def example():
    return {
        "title": "<공방> 안내",
        "summary": "지역 작업실",
        "theme": "warm",
        "pages": [
            {"slug": "home", "title": "홈", "body": "", "items": []},
            {"slug": "faq", "title": "질문", "body": "", "items": [{"title": "재료", "body": "필요한 도구"}]},
            {"slug": "contact", "title": "문의", "body": "", "items": []},
        ],
        "features": {"search": True, "inquiries": True},
        "review": ["구성안에서 확인 필요"],
    }


class ExportTests(unittest.TestCase):
    def test_skill_generates_sample_and_custom_brief_with_no_partial_write(self):
        with TemporaryDirectory() as directory:
            root = Path(directory).resolve()
            destination = root / "output" / "generated-website.zip"
            self.assertEqual(generate(destination=destination), destination)
            with ZipFile(destination) as archive:
                self.assertEqual(json.loads(archive.read("generated-website/site.json"))["title"], "동네 공방")
            data = "사이트명: 우리 공방\n소개: 공방 수업을 안내합니다.\n페이지: 소개, FAQ\n기능: 검색\nFAQ: 재료 | 재료가 포함됩니다."
            source = root / "사이트 요구사항.txt"
            source.write_text(data, encoding="utf-8-sig")
            generate(source, destination)
            with ZipFile(destination) as archive:
                self.assertIsNone(archive.testzip())
                site = json.loads(archive.read("generated-website/site.json"))
                self.assertEqual(site["title"], "우리 공방")
                self.assertEqual(site["features"], {"search": True, "inquiries": False})
                self.assertEqual([page["slug"] for page in site["pages"]], ["home", "about", "faq"])
                self.assertIn("재료가 포함됩니다.", str(site["pages"][-1]["items"]))
            self.assertEqual(source.read_text(encoding="utf-8-sig"), data)
            first = destination.read_bytes()
            source.write_text(" ", encoding="utf-8")
            with self.assertRaises(RequestError):
                generate(source, destination)
            self.assertEqual(destination.read_bytes(), first)

    def test_zip_is_reproducible_and_excludes_review(self):
        plan = example()
        first = build_site_zip(plan)
        self.assertEqual(first, build_site_zip(plan))
        with ZipFile(io.BytesIO(first)) as archive:
            expected = ["generated-website/" + name for name in sorted((*BLUEPRINT_FILES, "site.json"))]
            self.assertEqual(archive.namelist(), expected)
            self.assertIsNone(archive.testzip())
            definition = json.loads(archive.read("generated-website/site.json"))
            self.assertEqual(definition, {key: value for key, value in plan.items() if key != "review"})

    def test_preview_uses_real_links_and_inert_contact(self):
        plan = example()
        path = "/api/projects/7/preview"
        html = preview_html(plan, "home", path).decode()
        self.assertIn("&lt;공방&gt; 안내", html)
        self.assertIn(path + "?page=faq", html)
        self.assertIn('action="' + path + '"', html)
        self.assertNotIn(">사이트 검색</h1>", html)
        search = preview_html(plan, "home", path, "도구").decode()
        self.assertIn("필요한 도구", search)
        contact = preview_html(plan, "contact", path).decode()
        self.assertIn("다운로드한 사이트에서 문의를 접수할 수 있습니다.", contact)
        self.assertIn('type="submit" disabled>문의 남기기', contact)
        self.assertNotIn("로컬 문의 내역", contact)

    def test_unpacked_website_initializes_independently(self):
        with TemporaryDirectory() as directory:
            with ZipFile(io.BytesIO(build_site_zip(example()))) as archive:
                archive.extractall(directory)
            website = Path(directory) / "generated-website"
            result = subprocess.run([sys.executable, "run.py", "--init-only"], cwd=website, timeout=15,
                                    capture_output=True, check=False)
            self.assertEqual(result.returncode, 0, result.stderr.decode(errors="replace"))
            self.assertTrue((website / "data" / "inquiries.sqlite3").is_file())
