import csv
import io
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parents[1]


class OrderCsvCliTests(unittest.TestCase):
    def setUp(self):
        workspace = tempfile.TemporaryDirectory(prefix="주문 검수 & 시험 ")
        self.addCleanup(workspace.cleanup)
        self.project = Path(workspace.name) / "제작기"
        shutil.copytree(ROOT, self.project, ignore=shutil.ignore_patterns("output", "__pycache__"))
        self.zip = self.project / "output" / "order-csv-check.zip"

    def run_cli(self, *arguments):
        return subprocess.run(
            [sys.executable, "-B", "-X", "utf8", "generate_for_agent.py", *arguments],
            cwd=self.project, capture_output=True, encoding="utf-8", timeout=15,
        )

    def issues(self, archive):
        reader = csv.DictReader(io.StringIO(archive.read("errors.csv").decode("utf-8-sig"), newline=""))
        self.assertEqual(reader.fieldnames, ["원본 행", "주문번호", "항목", "값", "오류 사유"])
        return list(reader)

    def test_sample_reports_both_duplicate_rows_missing_value_and_bad_amount(self):
        result = self.run_cli()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("rows=5", result.stdout)
        with ZipFile(self.zip) as archive:
            self.assertEqual(set(archive.namelist()), {"errors.csv", "report.html"})
            issues = self.issues(archive)
            self.assertEqual([row["원본 행"] for row in issues], ["2", "3", "4", "5"])
            for reason, row in zip(("중복", "필수", "중복", "금액"), issues):
                self.assertIn(reason, row["오류 사유"])
            for value in ("ORD-1001", "지점", "12,000원"):
                self.assertIn(value, archive.read("report.html").decode("utf-8"))

    def test_reports_original_lines_after_multiline_fields_and_blank_lines(self):
        source = self.project.parent / "업무 주문 & 원본.csv"
        source.write_bytes(
            ("order_id,date,branch,status,amount,note\r\n"
             ' O-100 ,2026-12-01,,결제,10.001,"메모 한 줄\r\n메모 두 줄"\r\n'
             "\r\nO-100,2026-02-30,서울,결제,1e2,메모\r\n"
             "O-200,2026-12-01,서울\r\n").encode("utf-8-sig")
        )
        result = self.run_cli(str(source))
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("rows=3", result.stdout)
        with ZipFile(self.zip) as archive:
            issues = self.issues(archive)
        by_line = {}
        for row in issues:
            by_line.setdefault(row["원본 행"], set()).add(row["항목"])
        self.assertEqual(by_line, {
            "2": {"order_id", "branch", "amount"},
            "5": {"order_id", "date", "amount"},
            "6": {"열 수", "status", "amount"},
        })
        reasons = {row["원본 행"]: row["오류 사유"] for row in issues if row["항목"] == "amount"}
        self.assertIn("소수점 이하 두 자리", reasons["2"])
        self.assertIn("지수 표기 없이 숫자로", reasons["5"])

    def test_passes_bom_csv_with_signed_amounts_and_preserves_bytes(self):
        source = self.project.parent / "통과 & 기준 입력.csv"
        original = ("order_id,date,branch,status,amount\r\n"
                    "A-001,2024-02-29,서울,조정,-123.01\r\n"
                    "a-001,2024-03-01,부산,결제,+9999999999.99\r\n"
                    "A-002,2024-03-01,대전,결제,0\r\n").encode("utf-8-sig")
        source.write_bytes(original)
        result = self.run_cli(str(source))
        self.assertEqual(result.returncode, 0, result.stderr)
        with ZipFile(self.zip) as archive:
            self.assertEqual(set(archive.namelist()), {"errors.csv", "report.html", "checked-orders.csv"})
            self.assertEqual(self.issues(archive), [])
            self.assertEqual(archive.read("checked-orders.csv"), original)

    def test_input_errors_keep_previous_result(self):
        first = self.run_cli("sample-orders-checked.csv")
        self.assertEqual(first.returncode, 0, first.stderr)
        original_report = self.zip.read_bytes()
        source = self.project.parent / "형식 오류 & 원본.csv"
        for invalid, expected_hint in (
            (b"\x80", "UTF-8"),
            (b"order_id,date,branch,status\r\n", "1행"),
            (b'order_id,date,branch,status,amount\r\n"unclosed', "2행"),
        ):
            with self.subTest(expected_hint=expected_hint):
                source.write_bytes(invalid)
                result = self.run_cli(str(source))
                self.assertNotEqual(result.returncode, 0)
                self.assertIn(expected_hint, result.stderr)
                self.assertEqual(self.zip.read_bytes(), original_report)


if __name__ == "__main__":
    unittest.main()
