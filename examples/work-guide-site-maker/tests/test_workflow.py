"""Exercise the same HTTP interfaces used by the maker and the exported site."""
from contextlib import contextmanager
from io import BytesIO
import json
from pathlib import Path
from shutil import copytree, ignore_patterns
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parents[1]


@contextmanager
def running(path, storage):
    command = [sys.executable, "-X", "utf8", str(path / "run.py"), "--port", "0", "--db", str(storage)]
    with subprocess.Popen(command, stdout=subprocess.PIPE, encoding="utf-8") as server:
        try:
            line = server.stdout.readline().split()
            if len(line) < 2:
                raise RuntimeError(f"테스트 서버가 시작하지 못했습니다. {path}")
            address = line[1]
            yield address
        finally:
            if server.poll() is None:
                server.terminate()


def read(address, route):
    with urlopen(address + route, timeout=5) as result:
        return result.read()


def submit(address, route, data):
    request = Request(address + route, json.dumps(data).encode(), {"Content-Type": "application/json"})
    with urlopen(request, timeout=5) as result:
        return json.load(result)


class WorkGuideTests(unittest.TestCase):
    def test_agent_exports_sample_and_local_markdown(self):
        with TemporaryDirectory() as folder:
            folder = Path(folder)
            template = folder / "제작기 사본"
            copytree(ROOT, template, ignore=ignore_patterns("data", "output", "__pycache__"))
            command = [sys.executable, "-X", "utf8", "generate_for_agent.py"]
            result = subprocess.run(command, cwd=template, capture_output=True, encoding="utf-8", check=True)
            output = template / "output" / "work-guide-site.zip"
            declaration = "generated-work-guide/guide.json"
            receipt = result.stdout.splitlines()[-1]
            self.assertTrue(receipt.startswith("output="))
            self.assertEqual(Path(receipt.removeprefix("output=")).resolve(), output.resolve())
            with ZipFile(output) as archive:
                self.assertIsNone(archive.testzip())
                self.assertEqual(json.loads(archive.read(declaration))["title"], "사내 장비 반납 업무 가이드")
                self.assertIn("generated-work-guide/start.cmd", archive.namelist())

            source = folder / "시설 점검.md"
            source.write_text("# 시설 점검\n\n담당 부서: 안전팀\n\n## 접수\n신청 양식을 확인하세요.", encoding="utf-8-sig")
            result = subprocess.run([*command, str(source)], cwd=template, capture_output=True, encoding="utf-8", check=True)
            self.assertIn("review=기한, 연락처", result.stdout)
            with ZipFile(output) as archive:
                guide = json.loads(archive.read(declaration))
                self.assertEqual(guide["department"], "안전팀")
                self.assertEqual(guide["chapters"][0]["title"], "접수")

            last_success = output.read_bytes()
            source.write_bytes(b"not utf-8: \xff")
            result = subprocess.run([*command, str(source)], cwd=template, capture_output=True, encoding="utf-8")
            self.assertNotEqual(result.returncode, 0)
            self.assertNotIn("output=", result.stdout)
            self.assertEqual(output.read_bytes(), last_success)

    def test_saved_guide_searches_in_independent_zip(self):
        with TemporaryDirectory(prefix="업무 가이드 ") as folder:
            folder = Path(folder)
            with running(ROOT, folder / "maker.sqlite3") as maker:
                saved = json.loads(read(maker, "/api/guide"))
                self.assertEqual(saved["guide"]["title"], "사내 장비 반납 업무 가이드")
                saved["guide"]["title"] = "우리 부서의 장비 반납 안내"
                saved["guide"]["chapters"].reverse()
                submit(maker, "/api/guide", saved)
                search = "?" + urlencode({"q": "충전기"})
                preview = read(maker, "/preview" + search)
                self.assertIn("검색 결과 2건".encode(), preview)
                archive = read(maker, "/site.zip")
                with ZipFile(BytesIO(archive)) as output:
                    self.assertIsNone(output.testzip())
                    self.assertNotIn("generated-work-guide/data/guide.sqlite3", output.namelist())
                    for name in ["사본 1", "사본 2"]:
                        output.extractall(folder / name)

            for name in ["사본 1", "사본 2"]:
                directory = folder / name / "generated-work-guide"
                self.assertTrue((directory / "start.cmd").exists())
                with running(directory, directory / "site.sqlite3") as viewer:
                    self.assertEqual(preview, read(viewer, "/" + search))
                    self.assertIn("검색 결과 0건".encode(), read(viewer, "/?" + urlencode({"q": "없는단어"})))
                    self.assertEqual(json.loads(read(viewer, "/api/checks")), {"checked": []})
                    self.assertEqual(submit(viewer, "/api/checks", {"id": "check-1", "checked": True}), {"checked": ["check-1"]})
                with running(directory, directory / "site.sqlite3") as viewer:
                    self.assertEqual(json.loads(read(viewer, "/api/checks")), {"checked": ["check-1"]})

    def test_import_derives_outline_and_rejects_unsafe_saved_links(self):
        with TemporaryDirectory() as folder, running(ROOT, Path(folder) / "maker.sqlite3") as maker:
            source = "# 시설 안내\n\n담당 부서:\n작업 자료\n\n## 접수\n신청 양식을 여세요.\n\n## 확인\n회신을 확인하세요."
            draft = submit(maker, "/api/outline", {"source": source})
            self.assertEqual(draft["guide"]["title"], "시설 안내")
            self.assertEqual([chapter["title"] for chapter in draft["guide"]["chapters"]], ["접수", "확인"])
            self.assertIn("담당 부서", draft["review"])
            saved = json.loads(read(maker, "/api/guide"))
            saved["guide"]["chapters"][0]["body"] = "[위험한 링크](javascript:alert(1))"
            with self.assertRaises(HTTPError) as failure:
                submit(maker, "/api/guide", saved)
            self.assertEqual(failure.exception.code, 400)
            failure.exception.close()
            self.assertEqual(json.loads(read(maker, "/api/guide"))["revision"], saved["revision"])
            saved["guide"]["chapters"][0]["body"] = "<script>alert(1)</script>"
            submit(maker, "/api/guide", saved)
            self.assertIn(b"&lt;script&gt;", read(maker, "/preview"))

    def test_maker_package_is_reproducible(self):
        with TemporaryDirectory() as folder:
            folder = Path(folder)
            first, second = folder / "first.zip", folder / "second.zip"
            for target in (first, second):
                subprocess.run([sys.executable, str(ROOT / "package_project.py"), str(target)], check=True, capture_output=True)
            self.assertEqual(first.read_bytes(), second.read_bytes())
            expected = (ROOT / "release-files.txt").read_text(encoding="utf-8").splitlines()
            with ZipFile(first) as output:
                self.assertIsNone(output.testzip())
                expected.extend([
                    ".opencode/agents/project-builder.md", ".opencode/commands/work-guide-site.md", "opencode.json",
                    "project-skill.json", "project-skill-runner.mjs", "project_skill_package.py", "skill-action.mjs",
                ])
                self.assertEqual(output.namelist(), [f"work-guide-site-maker/{name}" for name in sorted(expected)])
                self.assertTrue(all(not name.endswith((".sqlite3", ".pyc")) for name in output.namelist()))


if __name__ == "__main__":
    unittest.main()
