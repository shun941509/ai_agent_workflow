import json
import subprocess
import sys
import tempfile
import unittest
from io import BytesIO
from pathlib import Path
from shutil import copytree, ignore_patterns
from zipfile import ZipFile

from dashboard import initial_project
from run import ProjectStore, ROOT, site_zip


class DashboardExportTest(unittest.TestCase):
    def test_agent_exports_sample_and_local_csv(self):
        with tempfile.TemporaryDirectory() as folder:
            folder = Path(folder)
            template = folder / "제작기 사본"
            copytree(ROOT, template, ignore=ignore_patterns("dashboard-state.json", "output", "__pycache__"))
            command = [sys.executable, "-X", "utf8", "generate_for_agent.py"]
            result = subprocess.run(command, cwd=template, capture_output=True, encoding="utf-8", check=True)
            output = template / "output" / "dashboard-site.zip"
            rows, receipt = result.stdout.splitlines()
            self.assertEqual(rows, "rows=6")
            self.assertTrue(receipt.startswith("output="))
            self.assertEqual(Path(receipt.removeprefix("output=")).resolve(), output.resolve())
            with ZipFile(output) as archive:
                self.assertIsNone(archive.testzip())
                self.assertIn("generated-dashboard-site/start.cmd", archive.namelist())

            source = folder / "자체 주문.csv"
            data = "amount,status,branch,order_date\r\n1000,출고,서울,2026-01-10\r\n"
            source.write_text(data, encoding="utf-8-sig", newline="")
            result = subprocess.run([*command, str(source)], cwd=template, capture_output=True, encoding="utf-8", check=True)
            self.assertIn("rows=1", result.stdout)
            with ZipFile(output) as archive:
                declaration = json.loads(archive.read("generated-dashboard-site/dashboard.json"))
                self.assertEqual(declaration["dataset"]["mapping"]["date"], "order_date")
                self.assertEqual(archive.read("generated-dashboard-site/data.csv").decode(), data)

            last_success = output.read_bytes()
            source.write_text(data.replace("2026-01-10", "2026-02-30"), encoding="utf-8", newline="")
            result = subprocess.run([*command, str(source)], cwd=template, capture_output=True, encoding="utf-8")
            self.assertNotEqual(result.returncode, 0)
            self.assertNotIn("output=", result.stdout)
            self.assertEqual(output.read_bytes(), last_success)

    def test_export_keeps_saved_default_filters_and_full_dataset(self):
        project = initial_project()
        project["filters"] = {"from": "2026-11-09", "to": "2026-11-15", "branch": "부산"}
        first = site_zip(project)
        self.assertEqual(first, site_zip(project))
        with ZipFile(BytesIO(first)) as archive:
            self.assertIsNone(archive.testzip())
            package = "generated-dashboard-site/"
            self.assertIn(package + "start.cmd", archive.namelist())
            self.assertIn(package + "web/dashboard.js", archive.namelist())
            self.assertNotIn(package + "web/editor.js", archive.namelist())
            definition = json.loads(archive.read(package + "dashboard.json"))
            self.assertEqual(definition["filters"]["branch"], "부산")
            csv = archive.read(package + "data.csv").decode("utf-8")
            self.assertEqual(len(csv.splitlines()), 7)
            self.assertIn("O-001", csv)

    def test_unpacked_sites_keep_valid_replacements_independently(self):
        zipped = site_zip(initial_project())
        with tempfile.TemporaryDirectory() as folder:
            copies = [Path(folder, name) for name in ("사본 1", "사본 2")]
            with ZipFile(BytesIO(zipped)) as archive:
                for copy in copies:
                    archive.extractall(copy)
            first, second = [ProjectStore(copy / "generated-dashboard-site") for copy in copies]
            valid = "주문 ID,주문일,지점,상태,금액\nNEW-1,2026-11-08,서울,출고,12300\n"
            updated = first.replace("new.csv", valid)
            self.assertEqual(updated["dataset"]["rows"][0]["주문 ID"], "NEW-1")
            with self.assertRaisesRegex(ValueError, "달력"):
                first.replace("bad.csv", valid.replace("2026-11-08", "2026-11-31"))
            self.assertEqual(ProjectStore(first.root).current["dataset"]["rows"][0]["금액"], 12300)
            self.assertEqual(len(second.current["dataset"]["rows"]), 6)

    def test_stale_editor_cannot_replace_a_newer_revision(self):
        with tempfile.TemporaryDirectory() as folder:
            store = ProjectStore(ROOT, state_path=Path(folder, "saved.json"))
            previous = store.current
            store.save({**previous, "title": "저장한 대시보드"})
            with self.assertRaisesRegex(ValueError, "다른 창"):
                store.save(previous)
            self.assertEqual(store.current["title"], "저장한 대시보드")

    def test_csv_column_order_survives_reopening_a_site(self):
        with tempfile.TemporaryDirectory() as folder:
            with ZipFile(BytesIO(site_zip(initial_project()))) as archive:
                archive.extractall(folder)
            root = Path(folder, "generated-dashboard-site")
            csv = "금액,상태,지점,주문일,주문 ID\n12300,출고,서울,2026-11-08,NEW-1\n"
            columns = ["금액", "상태", "지점", "주문일", "주문 ID"]
            updated = ProjectStore(root).replace("updates.csv", csv)
            self.assertEqual(updated["dataset"]["columns"], columns)
            self.assertEqual(ProjectStore(root).current["dataset"]["columns"], columns)
