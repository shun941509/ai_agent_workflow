import csv
import hashlib
import io
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parents[1]


class DefectEvaluationCliTests(unittest.TestCase):
    def setUp(self):
        workspace = tempfile.TemporaryDirectory(prefix="부품 검증 & 시험 ")
        self.addCleanup(workspace.cleanup)
        self.workspace = Path(workspace.name)
        self.train_file = self.workspace / "학습 & 입력.csv"
        self.eval_file = self.workspace / "평가 & 입력.csv"
        self.model = self.workspace / "고정 & 모델.json"
        self.output = self.workspace / "완료 & 결과.zip"

    def cli(self, *args):
        return subprocess.run(
            [sys.executable, "-B", "-X", "utf8", str(ROOT / "generate_for_agent.py"), *args],
            cwd=self.workspace, capture_output=True, encoding="utf-8", timeout=30,
        )

    def train(self):
        self.train_file.write_bytes((ROOT / "sample-train.csv").read_bytes())
        result = self.cli("train", "--train", str(self.train_file), "--model", str(self.model))
        self.assertEqual(result.returncode, 0, result.stderr)
        return json.loads(result.stdout)

    def evaluate(self, *options):
        return self.cli("evaluate", "--model", str(self.model), "--evaluation", str(self.eval_file),
                        "--output", str(self.output), *options)

    def test_sample_trains_without_evaluation_and_evaluates_frozen_model_without_train_file(self):
        self.assertFalse(self.eval_file.exists())
        trained = self.train()
        self.assertEqual(trained["status"], "trained")
        self.assertEqual(trained["training"], {"rows": 80, "normal": 72, "defective": 8, "lots": 4})
        self.assertEqual(self.train_file.read_bytes(), (ROOT / "sample-train.csv").read_bytes())
        self.assertEqual(trained["model_sha256"], hashlib.sha256(self.model.read_bytes()).hexdigest())
        self.train_file.unlink()
        original_evaluation = (ROOT / "sample-evaluation.csv").read_bytes()
        self.eval_file.write_bytes(original_evaluation)

        result = self.evaluate("--model-sha256", trained["model_sha256"])
        self.assertEqual(result.returncode, 0, result.stderr)
        assessed = json.loads(result.stdout)
        self.assertEqual(assessed["status"], "evaluated")
        self.assertEqual(assessed["model_sha256"], trained["model_sha256"])
        self.assertEqual(assessed["summary"], {
            "training": trained["training"],
            "evaluation": {"rows": 20, "normal": 18, "defective": 2, "lots": 2},
            "baseline": {"correct": 18, "accuracy": 0.9, "defects_found": 0, "missed_defects": 2, "false_positives": 0},
            "tree": {"correct": 18, "accuracy": 0.9, "defects_found": 2, "missed_defects": 0, "false_positives": 2},
        })
        with ZipFile(self.output) as archive:
            self.assertEqual(set(archive.namelist()), {"summary.json", "evaluation.md", "predictions.csv"})
            self.assertEqual(json.loads(archive.read("summary.json")), assessed["summary"])
            report = archive.read("evaluation.md").decode("utf-8")
            self.assertIn("90.00%", report)
            self.assertIn("0/2건", report)
            self.assertIn("2/2건", report)
            rows = list(csv.DictReader(io.StringIO(archive.read("predictions.csv").decode("utf-8-sig"))))
        self.assertEqual(len(rows), 20)
        self.assertEqual([row["source_row"] for row in rows if row["actual"] == row["tree_prediction"] == "1"], ["11", "21"])
        self.assertEqual([row["source_row"] for row in rows if row["actual"] == "0" and row["tree_prediction"] == "1"], ["10", "20"])
        self.assertEqual({row["baseline_prediction"] for row in rows}, {"0"})
        self.assertEqual(self.eval_file.read_bytes(), original_evaluation)

    def test_overlapping_lot_or_part_preserves_previous_output(self):
        self.train()
        self.output.write_bytes(b"existing output")
        header = "part_id,lot_id,temperature_c,vibration_mm_s,defective\n"
        for row, message in (("EVC-NEW,TRAIN-01,64,2.5,0", "제조 로트가"),
                             ("T1-01,NEW-EVAL-LOT,64,2.5,0", "부품 ID가")):
            with self.subTest(message=message):
                self.eval_file.write_text(header + row + "\n", encoding="utf-8")
                result = self.evaluate()
                self.assertNotEqual(result.returncode, 0)
                self.assertIn("2행", result.stderr)
                self.assertIn(message, result.stderr)
                self.assertEqual(self.output.read_bytes(), b"existing output")

    def test_invalid_training_values_preserve_existing_model(self):
        self.model.write_bytes(b"existing model")
        header = "part_id,lot_id,temperature_c,vibration_mm_s,defective\n"
        cases = (("A,L,64,NaN,0\n", "유한한 측정값"),
                 ("A,L,64,2.5,normal\n", "정상 0 또는 불량 1"),
                 ("A,L,64,2.5,0\nA,L,80,2.5,1\n", "부품 ID가 중복"),
                 ("A,L,64,2.5,0\n", "정상(0)과 불량(1)을 모두"))
        for rows, message in cases:
            with self.subTest(message=message):
                self.train_file.write_text(header + rows, encoding="utf-8")
                result = self.cli("train", "--train", str(self.train_file), "--model", str(self.model))
                self.assertNotEqual(result.returncode, 0)
                self.assertIn(message, result.stderr)
                self.assertEqual(self.model.read_bytes(), b"existing model")

    def test_mismatched_artifact_hash_and_invalid_tree_prevent_evaluation(self):
        trained = self.train()
        self.eval_file.write_bytes((ROOT / "sample-evaluation.csv").read_bytes())
        artifact = json.loads(self.model.read_text(encoding="utf-8"))
        artifact["tree"] = {"feature": 8, "threshold": 72.3, "left": 0, "right": 1}
        self.model.write_text(json.dumps(artifact), encoding="utf-8")
        for options, hint in ((("--model-sha256", trained["model_sha256"]), "이번 실행의 학습 결과"),
                              ((), "결정 트리 구조")):
            with self.subTest(hint=hint):
                result = self.evaluate(*options)
                self.assertNotEqual(result.returncode, 0)
                self.assertIn(hint, result.stderr)
                self.assertFalse(self.output.exists())

    def test_reports_original_lines_with_bom_and_extra_multiline_column(self):
        self.train()
        self.eval_file.write_bytes(
            ('lot_id,defective,part_id,temperature_c,vibration_mm_s,notes\r\n'
             'OTHER,0,"한글 부품 & A",64,2.5,"메모 한 줄\r\n메모 두 줄"\r\n'
             '\r\nOTHER,0,EV-B,82,2.5,검토\r\n').encode("utf-8-sig")
        )
        result = self.evaluate()
        self.assertEqual(result.returncode, 0, result.stderr)
        with ZipFile(self.output) as archive:
            rows = list(csv.DictReader(io.StringIO(archive.read("predictions.csv").decode("utf-8-sig"))))
            self.assertIn("평가 실제 불량 없음", archive.read("evaluation.md").decode("utf-8"))
        self.assertEqual([row["source_row"] for row in rows], ["2", "5"])
        self.assertEqual(rows[0]["part_id"], "한글 부품 & A")


if __name__ == "__main__":
    unittest.main()
