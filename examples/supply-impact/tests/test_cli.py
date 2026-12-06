import csv
import io
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parents[1]
HEADER = "구성품ID,구성품명,상위항목ID,상위항목명,상위항목유형\n"


class SupplyImpactCliTests(unittest.TestCase):
    def setUp(self):
        workspace = tempfile.TemporaryDirectory(prefix="공급 영향 & 시험 ")
        self.addCleanup(workspace.cleanup)
        self.project = Path(workspace.name) / "공급 영향 예제"
        shutil.copytree(ROOT, self.project, ignore=shutil.ignore_patterns("output", "__pycache__"))
        self.output = self.project / "output" / "supply-impact-results.zip"

    def run_cli(self, *arguments):
        return subprocess.run(
            [sys.executable, "-B", "-X", "utf8", "generate_for_agent.py", *arguments],
            cwd=self.project, capture_output=True, encoding="utf-8", timeout=15,
        )

    def report(self, *arguments):
        result = self.run_cli(*arguments)
        self.assertEqual(result.returncode, 0, result.stderr)
        lines = result.stdout.splitlines()
        self.assertTrue(lines[-1].startswith("output="))
        self.assertEqual(Path(lines[-1][7:]), self.output)
        summary = json.loads(next(line[8:] for line in lines if line.startswith("summary=")))
        tables = {}
        with ZipFile(self.output) as archive:
            self.assertEqual(set(archive.namelist()), {"impact-products.csv", "impact-paths.csv", "input-issues.csv"})
            for name in archive.namelist():
                contents = archive.read(name).decode("utf-8-sig")
                tables[name] = list(csv.DictReader(io.StringIO(contents, newline="")))
        return summary, tables["impact-products.csv"], tables["impact-paths.csv"], tables["input-issues.csv"]

    def source(self, text, *, bom=False):
        source = self.project.parent / "한국어 원본 & 입력.csv"
        source.write_bytes(text.encode("utf-8-sig" if bom else "utf-8"))
        return source

    def test_sample_shows_direct_and_indirect_products_with_original_rows(self):
        summary, products, paths, issues = self.report()

        self.assertEqual((summary["status"], summary["partId"], summary["partName"]), ("complete", "CELL-01", "배터리 셀"))
        self.assertEqual((summary["directCount"], summary["indirectCount"], summary["reviewCount"]), (1, 1, 0))
        self.assertEqual([(row["완제품ID"], row["영향구분"], row["단계수"], row["연결경로"], row["원본행"]) for row in products], [
            ("LIGHT-01", "직접", "1", "배터리 셀 → 휴대 조명", "4"),
            ("SENSOR-01", "간접", "2", "배터리 셀 → 배터리 팩 → 휴대 센서", "2 → 3"),
        ])
        self.assertEqual([(row["완제품ID"], row["단계"], row["구성품ID"], row["상위항목ID"], row["원본행"]) for row in paths], [
            ("LIGHT-01", "1", "CELL-01", "LIGHT-01", "4"),
            ("SENSOR-01", "1", "CELL-01", "PACK-01", "2"),
            ("SENSOR-01", "2", "PACK-01", "SENSOR-01", "3"),
        ])
        self.assertEqual(summary["products"][1]["sourceRows"], products[1]["원본행"])
        self.assertEqual(issues, [])

    def test_selecting_another_part_uses_the_sample_again_without_old_results(self):
        self.report()
        summary, products, _, _ = self.report("CABLE-01")

        self.assertEqual((summary["directCount"], summary["indirectCount"]), (1, 0))
        self.assertEqual([(row["완제품ID"], row["원본행"]) for row in products], [("CHARGER-01", "5")])

    def test_shortest_paths_and_ties_keep_physical_input_order_and_duplicate_evidence(self):
        source = self.source(
            HEADER + 'BASE,"원본\n부품",LEFT,왼쪽 조립품,조립품\n'
            'BASE,"원본\n부품",RIGHT,오른쪽 조립품,조립품\n\n'
            "RIGHT,오른쪽 조립품,UNIT,제품,완제품\n"
            "LEFT,왼쪽 조립품,UNIT,제품,완제품\n"
            'BASE,"원본\n부품",LEFT,왼쪽 조립품,조립품\n'
            "LEFT,왼쪽 조립품,FAST,직접 제품,완제품\n"
            'BASE,"원본\n부품",FAST,직접 제품,완제품\n'
            'BASE,"원본\n부품",END,말단 조립품,조립품\n', bom=True,
        )
        original = source.read_bytes()
        summary, products, paths, _ = self.report("BASE", str(source))

        self.assertEqual(summary["status"], "complete")
        self.assertEqual([(row["완제품ID"], row["영향구분"], row["원본행"]) for row in products], [
            ("FAST", "직접", "12-13"),
            ("UNIT", "간접", "2-3, 9-10 → 8"),
        ])
        self.assertEqual([row["원본행"] for row in paths], ["12-13", "2-3, 9-10", "8"])
        self.assertEqual(source.read_bytes(), original)

    def test_reachable_cycles_hold_the_result_with_cycle_rows(self):
        source = self.source(HEADER + "A,부품,B,팩,조립품\nB,팩,C,제품,완제품\nC,제품,B,팩,조립품\n")
        summary, products, paths, issues = self.report("A", str(source))

        self.assertEqual((summary["status"], summary["directCount"], summary["indirectCount"]), ("hold", 0, 0))
        self.assertEqual((products, paths), ([], []))
        self.assertEqual([(row["유형"], row["원본행"]) for row in issues], [("순환 관계", "3 → 4")])
        self.assertIn("팩 → 제품 → 팩", issues[0]["내용"])

    def test_unreachable_cycles_do_not_change_current_result(self):
        source = self.source(HEADER + "START,기준 부품,BOX,제품,완제품\nOTHER,다른 조립품,OTHER,다른 조립품,조립품\n")
        summary, products, _, issues = self.report("START", str(source))

        self.assertEqual(summary["status"], "complete")
        self.assertEqual([(row["완제품ID"], row["원본행"]) for row in products], [("BOX", "2")])
        self.assertEqual(issues, [])

    def test_conflicting_item_data_and_malformed_rows_hold_with_evidence(self):
        source = self.source(HEADER + "A,부품,B,팩,조립품\nB,다른 이름,C,제품,완제품\nA,부품,B,팩,완제품\nC,제품,D\n")
        summary, products, paths, issues = self.report("A", str(source))

        self.assertEqual(summary["status"], "hold")
        self.assertEqual((products, paths), ([], []))
        self.assertEqual([(row["유형"], row["원본행"]) for row in issues], [
            ("품목명 충돌", "2, 3"),
            ("항목 유형 충돌", "2, 4"),
            ("열 수 불일치", "5"),
        ])

    def test_unknown_part_does_not_replace_an_existing_result(self):
        self.report()
        saved = self.output.read_bytes()

        result = self.run_cli("UNKNOWN-99")

        self.assertNotEqual(result.returncode, 0)
        self.assertIn("UNKNOWN-99", result.stderr)
        self.assertEqual(self.output.read_bytes(), saved)


if __name__ == "__main__":
    unittest.main()
