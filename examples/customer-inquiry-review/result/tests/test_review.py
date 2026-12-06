import csv
import io
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from queue import Queue
from threading import Thread
from urllib.error import HTTPError
from urllib.request import Request, urlopen


ROOT = Path(__file__).resolve().parents[1]
FIXTURE = {
    "version": 1,
    "categories": ["배송", "환불", "계정", "상품", "기타"],
    "inquiries": [
        {"id": "Q-001", "text": "배송이 언제 시작되나요?", "suggestions": [{"category": "배송", "evidence": "배송"}]},
        {"id": "Q-002", "text": "배송이 늦어서 환불도 문의합니다.", "suggestions": [
            {"category": "배송", "evidence": "배송"}, {"category": "환불", "evidence": "환불"}
        ]},
        {"id": "Q-003", "text": "=2+2", "suggestions": []},
    ],
}


class ReviewTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="review workspace ")
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        shutil.copy(ROOT / "run.py", self.root)
        shutil.copytree(ROOT / "web", self.root / "web")
        (self.root / "review-data.json").write_text(json.dumps(FIXTURE, ensure_ascii=False), encoding="utf-8")
        self.addCleanup(self.stop)
        self.start()

    def start(self):
        self.process = subprocess.Popen(
            [sys.executable, "-B", "-X", "utf8", "run.py", "--port", "0"], cwd=self.root,
            stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding="utf-8",
        )
        line = Queue()
        Thread(target=lambda: line.put(self.process.stdout.readline()), daemon=True).start()
        address = line.get(timeout=10).strip()
        self.assertRegex(address, r"^http://127\.0\.0\.1:\d+$")
        self.origin = address

    def stop(self):
        if getattr(self, "process", None) is not None:
            self.process.terminate()
            self.process.communicate(timeout=10)
            self.process = None

    def get(self, path):
        with urlopen(self.origin + path, timeout=5) as response:
            return response.read()

    def decide(self, id, action, revision=0, category=None):
        request = Request(self.origin + "/api/decisions", data=json.dumps({
            "id": id, "action": action, "revision": revision, "category": category,
        }).encode("utf-8"), headers={"Content-Type": "application/json"})
        with urlopen(request, timeout=5) as response:
            return json.load(response)

    def csv_rows(self, path):
        result = self.get(path)
        self.assertTrue(result.startswith(b"\xef\xbb\xbf"))
        return list(csv.DictReader(io.StringIO(result.decode("utf-8-sig"))))

    def test_confirming_one_proposal_exports_it_and_persists_after_restart(self):
        inbox = json.loads(self.get("/api/review"))["inquiries"]
        self.assertEqual((inbox[0]["state"], inbox[0]["suggestions"]), (
            "pending", [{"category": "배송", "evidence": "배송"}],
        ))
        self.assertEqual(self.csv_rows("/exports/confirmed.csv"), [])
        self.decide("Q-001", "approve")
        self.stop()
        self.start()
        confirmed = self.csv_rows("/exports/confirmed.csv")
        self.assertEqual([(row["문의 ID"], row["확정 분류"]) for row in confirmed], [("Q-001", "배송")])
        history = self.csv_rows("/exports/history.csv")
        self.assertEqual([(row["처리"], row["이전 상태"], row["새 상태"]) for row in history], [
            ("제안 승인", "검토 대기", "확정"),
        ])

    def test_mixed_proposals_require_a_human_choice_and_deferred_rows_stay_out_of_export(self):
        with self.assertRaises(HTTPError) as invalid:
            self.decide("Q-002", "approve")
        self.assertEqual(invalid.exception.code, 400)
        choice = self.decide("Q-002", "correct", category="환불")
        with self.assertRaises(HTTPError) as conflict:
            self.decide("Q-002", "defer")
        self.assertEqual(conflict.exception.code, 409)
        self.decide("Q-002", "defer", revision=choice["revision"])
        self.assertEqual(self.csv_rows("/exports/confirmed.csv"), [])
        self.decide("Q-003", "correct", category="기타")
        confirmed = self.csv_rows("/exports/confirmed.csv")
        self.assertEqual([(row["문의 ID"], row["문의 내용"], row["확정 분류"]) for row in confirmed], [
            ("Q-003", "'=2+2", "기타"),
        ])
        history = self.csv_rows("/exports/history.csv")
        self.assertEqual([(row["처리"], row["이전 분류"], row["새 분류"]) for row in history], [
            ("수정 확정", "", "환불"), ("보류", "환불", ""), ("수정 확정", "", "기타"),
        ])

    def test_another_input_reusing_an_id_does_not_inherit_previous_review(self):
        self.decide("Q-001", "approve")
        self.stop()
        source = self.root / "review-data.json"
        original = source.read_bytes()
        changed = json.loads(original)
        changed["inquiries"][0]["text"] = "배송 주소를 바꾸고 싶습니다."
        source.write_text(json.dumps(changed, ensure_ascii=False), encoding="utf-8")
        self.start()
        inbox = json.loads(self.get("/api/review"))["inquiries"]
        self.assertEqual((inbox[0]["id"], inbox[0]["state"]), ("Q-001", "pending"))
        self.assertEqual(self.csv_rows("/exports/history.csv"), [])
        self.stop()
        source.write_bytes(original)
        self.start()
        confirmed = self.csv_rows("/exports/confirmed.csv")
        self.assertEqual(confirmed[0]["확정 분류"], "배송")


if __name__ == "__main__":
    unittest.main()
