"""CSV 입력에서 독립 검토 프로젝트 ZIP을 만드는 공개 명령을 검증한다."""

import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parents[1]


class InquiryProjectTest(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory(prefix="고객 문의 검토 ")
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name) / "검토 제작기"
        shutil.copytree(ROOT, self.root, ignore=shutil.ignore_patterns("output", "__pycache__"))
        self.output = self.root / "output" / "customer-inquiry-review.zip"

    def create_review_project(self, csv_input=None):
        command = [sys.executable, "-B", "-X", "utf8", "generate_for_agent.py"]
        if csv_input is not None:
            source = self.root.parent / "내 문의 & 메모.csv"
            source.write_bytes(csv_input if isinstance(csv_input, bytes) else csv_input.encode("utf-8-sig"))
            command.append(str(source))
        return subprocess.run(command, cwd=self.root, capture_output=True, encoding="utf-8", text=True)

    def review_data(self):
        with ZipFile(self.output) as archive:
            for required in ("run.py", "start.cmd", "web/index.html"):
                self.assertIn(required, archive.namelist())
            return json.loads(archive.read("review-data.json"))

    def test_sample_keeps_ambiguous_and_unmatched_inquiries_for_review(self):
        result = self.create_review_project()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("rows=4", result.stdout)
        self.assertTrue(result.stdout.splitlines()[-1].startswith("output="))
        self.assertEqual(Path(result.stdout.splitlines()[-1].removeprefix("output=")), self.output.resolve())
        report = self.review_data()
        self.assertEqual(report["version"], 1)
        self.assertEqual(report["categories"], ["배송", "환불", "계정", "상품", "기타"])
        self.assertEqual([case["id"] for case in report["inquiries"]], ["Q-001", "Q-002", "Q-003", "Q-004"])
        self.assertEqual([case["suggestions"] for case in report["inquiries"]], [
            [{"category": "배송", "evidence": "배송"}],
            [{"category": "배송", "evidence": "배송"}, {"category": "환불", "evidence": "환불"}],
            [{"category": "계정", "evidence": "로그인"}],
            [],
        ])
        original = self.output.read_bytes()
        self.assertEqual(self.create_review_project().returncode, 0)
        self.assertEqual(self.output.read_bytes(), original)

    def test_utf8_bom_csv_with_quoted_comma_and_newline_preserves_evidence(self):
        content = "택배, 관련 문의입니다.\r\n결제 취소도 부탁합니다."
        result = self.create_review_project(f'id,inquiry,참고\r\n새 문의,"{content}",선택값\r\n')
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("rows=1", result.stdout)
        self.assertEqual(self.review_data()["inquiries"], [{
            "id": "새 문의",
            "text": content,
            "suggestions": [{"category": "배송", "evidence": "택배"}, {"category": "환불", "evidence": "결제 취소"}],
        }])

    def test_invalid_input_keeps_the_last_complete_zip(self):
        self.assertEqual(self.create_review_project().returncode, 0)
        original = self.output.read_bytes()
        for source, issue in (
            ("id,inquiry\r\n중복,배송\r\n 중복 ,환불\r\n", "문의 ID가 중복"),
            ("id,inquiry,문의 내용\r\nQ-1,배송,환불\r\n", "열이 각각 하나"),
            ("id,inquiry\r\nQ-1, \r\n", "문의 ID와 문의 내용을 입력"),
            (f"id,inquiry\r\n{'가' * 86},배송\r\n", "256바이트 이하"),
            ("id,inquiry\n" + "".join(f"Q-{index},배송\n" for index in range(5001)), "5,000건까지"),
            ("id,inquiry\r\nQ-1,배송,환불\r\n", "열 개수가 머리글과 다릅니다"),
            ('id,inquiry\r\nQ-1,"환불\r\n', "따옴표 또는 필드 길이"),
            (b"id,inquiry\r\nQ-1,\xff\r\n", "유효한 UTF-8"),
        ):
            with self.subTest(issue=issue):
                result = self.create_review_project(source)
                self.assertNotEqual(result.returncode, 0)
                self.assertIn(issue, result.stderr)
                self.assertEqual(self.output.read_bytes(), original)


if __name__ == "__main__":
    unittest.main()
