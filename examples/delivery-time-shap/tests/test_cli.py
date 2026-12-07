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


def file_digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


class DeliveryTimeShapCliTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory(prefix="배송 검증 & 시험 ")
        self.addCleanup(temporary.cleanup)
        self.workspace = Path(temporary.name)
        self.train_file = self.workspace / "학습 & 입력.csv"
        self.eval_file = self.workspace / "평가 & 입력.csv"
        self.model = self.workspace / "고정 모델.json"
        self.explanations = self.workspace / "설명 결과.json"
        self.output = self.workspace / "완료 결과.zip"
        self.train_file.write_bytes((ROOT / "sample-train-deliveries.csv").read_bytes())

    def cli(self, *args):
        return subprocess.run(
            [sys.executable, "-B", "-X", "utf8", str(ROOT / "generate_for_agent.py"), *args],
            cwd=self.workspace, capture_output=True, encoding="utf-8", timeout=90,
        )

    def success(self, result):
        self.assertEqual(result.returncode, 0, result.stderr)
        return json.loads(result.stdout)

    def train(self):
        return self.cli("train", "--train", str(self.train_file), "--model", str(self.model))

    def explain(self, digest):
        return self.cli("explain", "--model", str(self.model), "--model-sha256", digest,
                        "--evaluation", str(self.eval_file), "--explanations", str(self.explanations))

    def verify(self, model_digest, explanation_digest):
        return self.cli("verify", "--model", str(self.model), "--model-sha256", model_digest,
                        "--evaluation", str(self.eval_file), "--explanations", str(self.explanations),
                        "--explanations-sha256", explanation_digest, "--output", str(self.output))

    def load_sample(self):
        data = (ROOT / "sample-evaluation-deliveries.csv").read_bytes()
        self.eval_file.write_bytes(data)
        return data

    def test_shap_reconstructs_predictions_and_reports_independent_holdout_errors(self):
        self.assertFalse(self.eval_file.exists())
        trained = self.success(self.train())
        self.assertEqual(trained["training_rows"], 40)
        self.assertEqual(trained["model_sha256"], file_digest(self.model))
        self.assertEqual(self.train_file.read_bytes(), (ROOT / "sample-train-deliveries.csv").read_bytes())
        self.train_file.unlink()

        original = self.load_sample()
        explained = self.success(self.explain(trained["model_sha256"]))
        self.assertEqual(explained["orders"], 4)
        self.assertEqual(explained["explanations_sha256"], file_digest(self.explanations))
        self.assertFalse(self.output.exists())
        verified = self.success(self.verify(trained["model_sha256"], explained["explanations_sha256"]))
        self.assertEqual(verified["model_sha256"], trained["model_sha256"])
        self.assertEqual(self.eval_file.read_bytes(), original)
        summary = verified["summary"]
        self.assertEqual(summary["training"], {"rows": 40})
        self.assertEqual(summary["evaluation"], {"rows": 4})
        self.assertAlmostEqual(summary["mean_absolute_error_minutes"], 2.5)
        self.assertAlmostEqual(summary["max_additivity_error_minutes"], 0.0)
        sample = summary["sample"]
        self.assertEqual(sample["order_id"], "A-017")
        self.assertEqual(sample["queued_orders"], 5)
        for name, expected in (("distance_km", 2), ("base_minutes", 35), ("predicted_minutes", 40),
                               ("actual_minutes", 43), ("absolute_error_minutes", 3)):
            self.assertAlmostEqual(sample[name], expected)
        self.assertAlmostEqual(sample["contributions"]["distance_km"], -5)
        self.assertAlmostEqual(sample["contributions"]["queued_orders"], 10)
        with ZipFile(self.output) as archive:
            self.assertEqual(set(archive.namelist()), {"predictions.csv", "contributions.csv", "validation.md", "summary.json"})
            self.assertEqual(json.loads(archive.read("summary.json")), summary)
            self.assertIn("2.5분", archive.read("validation.md").decode("utf-8"))
            rows = self.csv_rows(archive, "predictions.csv")
            self.assertEqual([row["source_row"] for row in rows], ["2", "3", "4", "5"])
            self.assertEqual([float(row["predicted_minutes"]) for row in rows], [20, 40, 30, 50])
            items = [row for row in self.csv_rows(archive, "contributions.csv") if row["order_id"] == "A-017"]
            self.assertEqual([row["feature"] for row in items], ["distance_km", "queued_orders"])
            self.assertAlmostEqual(float(items[0]["contribution_minutes"]), -5)
            self.assertAlmostEqual(float(items[1]["contribution_minutes"]), 10)

    def csv_rows(self, archive, name):
        return list(csv.DictReader(io.StringIO(archive.read(name).decode("utf-8-sig"), newline="")))

    def test_overlapping_and_duplicate_order_ids_reject_without_explanation_or_result(self):
        trained = self.success(self.train())
        header = "order_id,distance_km,queued_orders,delivery_minutes\n"
        for rows, hint in (("T-001,2,5,43\n", "학습 CSV와 겹칩니다"),
                           ("A-017,2,5,43\nA-017,8,1,32\n", "중복된 주문 ID")):
            with self.subTest(hint=hint):
                self.eval_file.write_text(header + rows, encoding="utf-8")
                result = self.explain(trained["model_sha256"])
                self.assertNotEqual(result.returncode, 0)
                self.assertIn(hint, result.stderr)
                self.assertFalse(self.explanations.exists())
                self.assertFalse(self.output.exists())

    def test_changed_evaluation_or_explanation_is_rejected_and_previous_zip_survives(self):
        trained = self.success(self.train())
        original = self.load_sample()
        model_digest = trained["model_sha256"]
        explained = self.success(self.explain(model_digest))
        explanation_digest = explained["explanations_sha256"]
        self.output.write_bytes(b"existing ZIP")
        self.eval_file.write_bytes(original.replace(b"2,5,43", b"2,5,45"))
        changed_csv = self.verify(model_digest, explanation_digest)
        self.assertNotEqual(changed_csv.returncode, 0)
        self.assertIn("평가 CSV", changed_csv.stderr)
        self.eval_file.write_bytes(original)

        explanation = json.loads(self.explanations.read_text(encoding="utf-8"))
        explanation["rows"][1]["contributions"]["distance_km"] *= -1
        self.explanations.write_text(json.dumps(explanation), encoding="utf-8")
        bad_digest = self.verify(model_digest, explanation_digest)
        self.assertNotEqual(bad_digest.returncode, 0)
        self.assertIn("고정한 결과", bad_digest.stderr)
        bad_sum = self.verify(model_digest, file_digest(self.explanations))
        self.assertNotEqual(bad_sum.returncode, 0)
        self.assertIn("기여도 합", bad_sum.stderr)
        self.assertEqual(self.output.read_bytes(), b"existing ZIP")

    def test_actual_values_are_checked_only_in_verification_and_original_rows_survive(self):
        model_digest = self.success(self.train())["model_sha256"]
        evaluation = ('distance_km,queued_orders,order_id,delivery_minutes,notes\r\n'
                      '2,5,"한글 주문 & A",미확정,"메모 한 줄\r\n메모 두 줄"\r\n'
                      '\r\n8,5,별도 주문,47,검토\r\n')
        self.eval_file.write_bytes(evaluation.encode("utf-8-sig"))
        explained = self.success(self.explain(model_digest))
        unlabeled_rows = json.loads(self.explanations.read_text(encoding="utf-8"))["rows"]
        invalid_actual = self.verify(model_digest, explained["explanations_sha256"])
        self.assertNotEqual(invalid_actual.returncode, 0)
        self.assertIn("delivery_minutes", invalid_actual.stderr)
        self.assertFalse(self.output.exists())

        self.eval_file.write_bytes(evaluation.replace("미확정", "43").encode("utf-8-sig"))
        explained = self.success(self.explain(model_digest))
        self.assertEqual(json.loads(self.explanations.read_text(encoding="utf-8"))["rows"], unlabeled_rows)
        self.success(self.verify(model_digest, explained["explanations_sha256"]))
        with ZipFile(self.output) as archive:
            rows = self.csv_rows(archive, "predictions.csv")
            self.assertEqual([row["source_row"] for row in rows], ["2", "5"])
            self.assertEqual(rows[0]["order_id"], "한글 주문 & A")
            self.assertEqual([float(row["base_minutes"]) for row in rows], [35, 35])
            self.assertEqual([float(row["predicted_minutes"]) for row in rows], [40, 50])


if __name__ == "__main__":
    unittest.main()
