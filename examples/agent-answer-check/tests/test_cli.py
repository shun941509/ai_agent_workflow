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


class ReportTest(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory(prefix="답변 검증 ")
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        for name in ("generate_for_agent.py", "answer_check.py", "report.css", "sample-cases.json"):
            if (ROOT / name).is_file():
                shutil.copyfile(ROOT / name, self.root / name)
        self.output = self.root / "output" / "agent-answer-check.zip"

    def run_checker(self, payload=None):
        args = [sys.executable, "-B", "-X", "utf8", "generate_for_agent.py"]
        if payload is not None:
            source = self.root / "내 답변 & 검증.json"
            raw = payload if isinstance(payload, str) else json.dumps(payload, ensure_ascii=False)
            source.write_text(raw, encoding="utf-8-sig")
            args.append(str(source))
        return subprocess.run(args, cwd=self.root, capture_output=True, text=True, encoding="utf-8")

    def report(self):
        with ZipFile(self.output) as archive:
            self.assertEqual(set(archive.namelist()), {"report.html", "failures.csv"})
            report = archive.read("report.html").decode("utf-8")
            failures = list(csv.DictReader(io.StringIO(archive.read("failures.csv").decode("utf-8-sig"))))
        return report, failures

    def test_sample_reports_a_regression_an_improvement_and_an_unchanged_pass(self):
        result = self.run_checker()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("rows=3", result.stdout)
        self.assertEqual(Path(result.stdout.splitlines()[-1].removeprefix("output=")), self.output.resolve())
        report, failures = self.report()
        for label in ("Agent 답변 변경 검증기", "새로 실패", "개선", "통과 유지"):
            self.assertIn(label, report)
        self.assertEqual([(row["사례 ID"], row["버전"], row["항목"]) for row in failures], [
            ("loan-limit", "후보판", "citation"),
            ("membership", "기준판", "required_document"),
        ])
        original = self.output.read_bytes()
        self.assertEqual(self.run_checker().returncode, 0)
        self.assertEqual(self.output.read_bytes(), original)

    def test_own_json_preserves_missing_side_and_escapes_report_and_csv_text(self):
        question = "=1+2 <script>문자열</script>"
        result = self.run_checker({"version": 1, "cases": [{
            "id": "내 사례",
            "question": question,
            "rules": [{"type": "equals", "field": "answer", "expected": 1}],
            "candidate": {"answer": True},
        }]})
        self.assertEqual(result.returncode, 0, result.stderr)
        report, failures = self.report()
        self.assertIn("&lt;script&gt;문자열&lt;/script&gt;", report)
        self.assertNotIn("<script>", report)
        self.assertEqual([(row["버전"], row["판정"], row["변경 판단"]) for row in failures], [
            ("기준판", "미검사", "미검사"),
            ("후보판", "실패", "미검사"),
        ])
        self.assertEqual(failures[0]["질문"], "'" + question)

    def test_unusable_input_does_not_replace_previous_report(self):
        item = {"id": "same", "question": "질문", "rules": [{"type": "required", "field": "answer"}]}
        self.assertEqual(self.run_checker().returncode, 0)
        published = self.output.read_bytes()
        for payload, message in (
            ({"version": 1, "cases": [item, item]}, "사례 ID가 중복"),
            ({"version": 1, "cases": [{**item, "id": " "}]}, "id와 question"),
            ('{"version":1,"version":2}', "JSON 키가 중복"),
            ('{"version":true,"cases":[]}', '"version": 1'),
        ):
            with self.subTest(payload=payload):
                result = self.run_checker(payload)
                self.assertNotEqual(result.returncode, 0)
                self.assertIn(message, result.stderr)
                self.assertEqual(self.output.read_bytes(), published)

    def test_exact_numeric_comparison_does_not_merge_distinct_decimals(self):
        result = self.run_checker('''{"version":1,"cases":[{
            "id":"threshold", "question":"기준 이상의 값인가요?",
            "rules":[{"type":"equals","field":"answer","expected":0}],
            "baseline":{"answer":0.0},"candidate":{"answer":1e-400}
        }]}''')
        self.assertEqual(result.returncode, 0, result.stderr)
        _, failures = self.report()
        self.assertEqual([(row["버전"], row["변경 판단"], row["실제값"]) for row in failures], [
            ("후보판", "새로 실패", "1E-400"),
        ])


if __name__ == "__main__":
    unittest.main()
