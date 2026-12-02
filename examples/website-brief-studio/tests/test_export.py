import io
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from zipfile import ZipFile

from server.exporter import BLUEPRINT_FILES, build_site_zip, preview_html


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
