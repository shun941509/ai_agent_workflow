from io import BytesIO
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import zipfile

from generate_for_agent import generate
from server.exporter import BLUEPRINT_FILES, build_project_zip
from server.model import RequestError


class ExportTests(unittest.TestCase):
    def test_skill_generates_sample_and_user_fields_with_no_partial_write(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory).resolve()
            destination = root / "output" / "generated-web-app.zip"
            self.assertEqual(generate(destination=destination), destination)
            with zipfile.ZipFile(destination) as archive:
                spec = json.loads(archive.read("generated-web-app/project.json"))
                self.assertEqual(spec["name"], "비품 대장")
            source = root / "나의 설계.json"
            definition = {
                "name": "작업 기록",
                "fields": [
                    {"label": "작업명", "kind": "text", "required": True},
                    {"label": "완료일", "kind": "date", "required": False},
                ],
            }
            source.write_text(json.dumps(definition, ensure_ascii=False), encoding="utf-8-sig")
            generate(source, destination)
            with zipfile.ZipFile(destination) as archive:
                self.assertIsNone(archive.testzip())
                self.assertEqual(json.loads(archive.read("generated-web-app/project.json")), definition)
            self.assertEqual(json.loads(source.read_text(encoding="utf-8-sig")), definition)
            first = destination.read_bytes()
            source.write_text('{"name":"잘못된 설계","fields":[]}', encoding="utf-8")
            with self.assertRaises(RequestError):
                generate(source, destination)
            self.assertEqual(destination.read_bytes(), first)

    def project(self):
        return {"id": 12, "revision": 3, "updated_at": "2026-12-02T00:00:00Z", "name": '견적 "가" <A>',
                "fields": [{"label": "비품/이름", "kind": "text", "required": True},
                           {"label": "수량", "kind": "number", "required": False},
                           {"label": "입고일", "kind": "date", "required": True}]}

    def test_only_definition_depends_on_user_input(self):
        source = self.project()
        first = build_project_zip(source)
        self.assertEqual(first, build_project_zip(source))
        source["name"] = "내 두 번째 대장"
        source["fields"][0]["label"] = "가격"
        second = build_project_zip(source)
        with zipfile.ZipFile(BytesIO(first)) as one, zipfile.ZipFile(BytesIO(second)) as two:
            names = ["generated-web-app/" + n for n in sorted((*BLUEPRINT_FILES, "project.json"))]
            self.assertEqual(one.namelist(), names)
            self.assertIsNone(one.testzip())
            changed = [name for name in names if one.read(name) != two.read(name)]
            self.assertEqual(changed, ["generated-web-app/project.json"])
            spec = json.loads(two.read(changed[0]))
            self.assertEqual(set(spec), {"name", "fields"})
            self.assertEqual(spec["fields"][0]["label"], "가격")

    def test_extracted_project_passes_own_tests_and_initializes(self):
        with tempfile.TemporaryDirectory() as folder:
            with zipfile.ZipFile(BytesIO(build_project_zip(self.project()))) as archive:
                archive.extractall(folder)
            root = Path(folder) / "generated-web-app"
            for args in (["-m", "unittest", "discover", "-s", "tests"],
                         ["run.py", "--init-only", "--db", "data/first.sqlite3"]):
                result = subprocess.run([sys.executable, *args], cwd=root, capture_output=True, timeout=30)
                self.assertEqual(result.returncode, 0, result.stderr.decode(errors="replace"))
            self.assertTrue((root / "data/first.sqlite3").is_file())
