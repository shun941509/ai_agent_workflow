import json
import tempfile
import unittest
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile

from dashboard import initial_project
from run import ProjectStore, ROOT, site_zip


class DashboardExportTest(unittest.TestCase):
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
