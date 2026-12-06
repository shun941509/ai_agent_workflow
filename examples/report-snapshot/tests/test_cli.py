import csv
import hashlib
import io
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
import warnings
from pathlib import Path
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parents[1]


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def read_archive(path):
    with ZipFile(path) as archive:
        return {name: archive.read(name) for name in archive.namelist()}


def write_archive(path, entries):
    with ZipFile(path, "w") as archive:
        for name, content in entries.items():
            archive.writestr(name, content)


def csv_rows(data):
    return list(csv.DictReader(io.StringIO(data.decode("utf-8-sig"), newline="")))


class ReportSnapshotCliTests(unittest.TestCase):
    def setUp(self):
        workspace = tempfile.TemporaryDirectory(prefix="주간 보고서 & 시험 ")
        self.addCleanup(workspace.cleanup)
        self.project = Path(workspace.name) / "보고서 판본 예제"
        shutil.copytree(ROOT, self.project, ignore=shutil.ignore_patterns("output", "__pycache__"))
        self.samples = self.project.parent / "내 자료 & 원본"
        self.samples.mkdir()

    def run_cli(self, *args):
        return subprocess.run(
            [sys.executable, "-B", "-X", "utf8", "generate_for_agent.py", "--", *map(str, args)],
            cwd=self.project, capture_output=True, encoding="utf-8", timeout=15,
        )

    def result(self, *args):
        run = self.run_cli(*args)
        self.assertEqual(run.returncode, 0, run.stderr)
        lines = run.stdout.splitlines()
        self.assertTrue(lines[-1].startswith("output="))
        output = Path(lines[-1][7:])
        self.assertEqual(output.parent, self.project / "output")
        self.assertTrue(output.is_file())
        summary = json.loads(next(line[8:] for line in lines if line.startswith("summary=")))
        return summary, output, read_archive(output)

    def test_sample_saves_original_bytes_hashes_and_deterministic_report(self):
        summary, output, entries = self.result()

        self.assertEqual(set(entries), {"input.csv", "rules.json", "report.csv", "manifest.json"})
        self.assertEqual(entries["input.csv"], (self.project / "sample-week.csv").read_bytes())
        self.assertEqual(entries["rules.json"], (self.project / "sample-rules.json").read_bytes())
        self.assertEqual(csv_rows(entries["report.csv"]), [
            {"지점": "부산", "건수": "1", "수량합계": "100"},
            {"지점": "서울", "건수": "2", "수량합계": "140"},
        ])
        manifest = json.loads(entries["manifest.json"])
        self.assertEqual((manifest["manifest_version"], manifest["calculation_version"]), (1, 1))
        self.assertEqual(manifest["sha256"], {name: sha256(entries[name]) for name in ("input.csv", "rules.json", "report.csv")})
        self.assertEqual((summary["mode"], summary["status"], summary["includedRows"], summary["excludedRows"], summary["totalQuantity"]),
                         ("save", "saved", 3, 1, 240))
        self.assertEqual(output.name, f"snapshot-{sha256(entries['manifest.json'])[:24]}.zip")

    def test_replay_only_reads_archive_even_after_the_working_source_changes(self):
        source = self.samples / "현장 출고.csv"
        rule_file = self.samples / "집계 설정.json"
        daily = (self.project / "sample-week.csv").read_bytes()
        source.write_bytes(daily)
        shutil.copyfile(self.project / "sample-rules.json", rule_file)
        _, snapshot, entries = self.result("save", source, rule_file)
        original_snapshot = snapshot.read_bytes()
        source.write_bytes(daily.replace(b",40", b",51"))
        current, newer, _ = self.result("save", source, rule_file)
        source.unlink()
        rule_file.unlink()
        summary, results, replayed = self.result("replay", snapshot)

        self.assertEqual(current["totalQuantity"], 251)
        self.assertNotEqual(newer, snapshot)
        self.assertEqual((summary["status"], summary["hashesMatch"], summary["resultMatches"], summary["totalQuantity"]),
                         ("matched", True, True, 240))
        self.assertEqual(summary["inputFile"], "현장 출고.csv")
        self.assertEqual(summary["rulesFile"], "집계 설정.json")
        self.assertEqual(replayed["recomputed.csv"], entries["report.csv"])
        self.assertEqual(results.name, f"replay-{sha256(original_snapshot)[:24]}.zip")
        self.assertEqual(snapshot.read_bytes(), original_snapshot)

    def test_hash_mismatch_keeps_tampered_input_archive_and_skips_recalculation(self):
        _, _, entries = self.result()
        edited = self.samples / "원본 교체.zip"
        entries["input.csv"] = entries["input.csv"].replace(b",40", b",51")
        write_archive(edited, entries)
        original = edited.read_bytes()

        summary, _, report = self.result("replay", edited)

        self.assertEqual((summary["status"], summary["hashesMatch"], summary["resultMatches"]), ("hash_mismatch", False, None))
        self.assertEqual(set(report), {"comparison.csv"})
        checks = {row["항목"]: row for row in csv_rows(report["comparison.csv"])}
        self.assertEqual(checks["input.csv"]["판정"], "불일치")
        self.assertNotEqual(checks["input.csv"]["저장SHA256"], checks["input.csv"]["실제SHA256"])
        self.assertEqual(edited.read_bytes(), original)

    def test_internally_consistent_wrong_report_does_not_pass_replay(self):
        _, _, entries = self.result()
        original_report = entries["report.csv"]
        changed_report = self.samples / "결과 교체.zip"
        entries["report.csv"] = original_report.replace(b",140", b",151")
        manifest = json.loads(entries["manifest.json"])
        manifest["sha256"]["report.csv"] = sha256(entries["report.csv"])
        entries["manifest.json"] = json.dumps(manifest, ensure_ascii=False).encode("utf-8")
        write_archive(changed_report, entries)

        summary, _, report = self.result("replay", changed_report)

        self.assertEqual((summary["status"], summary["hashesMatch"], summary["resultMatches"]), ("result_mismatch", True, False))
        self.assertEqual(report["recomputed.csv"], original_report)
        self.assertEqual(csv_rows(report["comparison.csv"])[-1]["판정"], "불일치")

    def test_unsupported_version_and_invalid_entries_are_diagnosed_without_recomputation(self):
        _, _, entries = self.result()
        newer = self.samples / "지원되지 않는 규칙.zip"
        manifest = json.loads(entries["manifest.json"])
        manifest["calculation_version"] = 3
        write_archive(newer, {**entries, "manifest.json": json.dumps(manifest).encode("utf-8")})
        extra = self.samples / "알 수 없는 구조.zip"
        write_archive(extra, {**entries, "unexpected.py": b"irrelevant"})
        duplicate = self.samples / "중복 원본.zip"
        write_archive(duplicate, entries)
        with ZipFile(duplicate, "a") as archive, warnings.catch_warnings():
            warnings.filterwarnings("ignore", message="Duplicate name: .*", category=UserWarning)
            archive.writestr("input.csv", entries["input.csv"])

        summary, _, report = self.result("replay", newer)
        self.assertEqual((summary["status"], summary["hashesMatch"], summary["resultMatches"]), ("unsupported_version", True, None))
        self.assertEqual(set(report), {"comparison.csv"})
        for invalid in (extra, duplicate):
            with self.subTest(invalid=invalid.name):
                summary, _, report = self.result("replay", invalid)
                self.assertEqual((summary["status"], summary["hashesMatch"], summary["resultMatches"]), ("invalid_snapshot", None, None))
                self.assertEqual(set(report), {"comparison.csv"})

    def test_invalid_rule_range_cannot_alter_an_existing_snapshot(self):
        _, snapshot, _ = self.result()
        saved = snapshot.read_bytes()
        bad_rules = self.samples / "뒤집힌 기간.json"
        bad_rules.write_text('{"version":1,"start_date":"2026-12-07","end_date":"2026-12-06"}', encoding="utf-8")

        result = self.run_cli("save", self.project / "sample-week.csv", bad_rules)

        self.assertNotEqual(result.returncode, 0)
        self.assertIn("시작일", result.stderr)
        self.assertEqual(list(snapshot.parent.glob("snapshot-*.zip")), [snapshot])
        self.assertEqual(snapshot.read_bytes(), saved)

    def test_save_reuses_same_archive_and_replay_cannot_overwrite_input(self):
        _, snapshot, _ = self.result("save")
        original = snapshot.read_bytes()
        previously_written = snapshot.stat().st_mtime_ns
        _, repeated, _ = self.result("save")
        self.assertEqual(repeated, snapshot)
        self.assertEqual(repeated.read_bytes(), original)
        self.assertEqual(repeated.stat().st_mtime_ns, previously_written)

        colliding = snapshot.parent / f"replay-{sha256(original)[:24]}.zip"
        colliding.write_bytes(original)
        result = self.run_cli("replay", colliding)

        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(colliding.read_bytes(), original)

        snapshot.write_bytes(b"unexpected bytes")
        result = self.run_cli("save")
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(snapshot.read_bytes(), b"unexpected bytes")


if __name__ == "__main__":
    unittest.main()
