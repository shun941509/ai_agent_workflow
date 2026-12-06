import csv
import io
import json
import shutil
import subprocess
import sys
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parents[1]


class ModelHandler(BaseHTTPRequestHandler):
    def do_POST(self):
        self.server.requests.append((self.path, json.loads(self.rfile.read(int(self.headers["Content-Length"])))))
        response = {"choices": [{"message": {"content": self.server.content}}]}
        data = json.dumps(response).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *args):
        pass


class GuidelineFlashcardsCliTests(unittest.TestCase):
    def setUp(self):
        workspace = tempfile.TemporaryDirectory(prefix="복습 카드 & 시험 ")
        self.addCleanup(workspace.cleanup)
        self.project = Path(workspace.name) / "템플릿"
        shutil.copytree(ROOT, self.project, ignore=shutil.ignore_patterns("output", "__pycache__"))
        self.output = self.project / "output" / "guideline-flashcards-results.zip"
        self.model = ThreadingHTTPServer(("127.0.0.1", 0), ModelHandler)
        self.model.requests = []
        thread = threading.Thread(target=self.model.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(self.model.server_close)
        self.addCleanup(thread.join)
        self.addCleanup(self.model.shutdown)
        self.model_url = f"http://127.0.0.1:{self.model.server_port}/v1"

    def run_cli(self, *arguments):
        return subprocess.run(
            [sys.executable, "-B", "-X", "utf8", "generate_for_agent.py", *arguments],
            cwd=self.project, capture_output=True, encoding="utf-8", timeout=15,
        )

    def model_reply(self, items):
        self.model.content = json.dumps({"items": items}, ensure_ascii=False)

    def tsv(self, name, reader=csv.reader):
        with ZipFile(self.output) as archive:
            self.assertEqual(set(archive.namelist()), {"cards.tsv", "evidence.tsv"})
            return list(reader(io.StringIO(archive.read(name).decode("utf-8"), newline=""), delimiter="\t"))

    def test_bundled_sample_only_makes_card_for_supported_rule(self):
        config = {
            "model": "workflow-local/test-model",
            "provider": {"workflow-local": {"options": {"baseURL": self.model_url}}},
        }
        (self.project / "opencode.json").write_text(json.dumps(config), encoding="utf-8")
        self.model_reply([
            {"id": 1, "status": "card", "question": "장비는 언제 재대여할 수 있나요?", "answer": "담당자 승인 후"},
            {"id": 2, "status": "card", "question": "담당자 부재 시 누가 승인하나요?"},
        ])

        result = self.run_cli()

        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout.splitlines(), ["rows=1", "review=1", f"output={self.output}"])
        answer = "검수가 완료되고 장비 담당자가 승인한 뒤 재대여할 수 있습니다."
        self.assertEqual(self.tsv("cards.tsv"), [["장비는 언제 재대여할 수 있나요?", answer]])
        card, review = self.tsv("evidence.tsv", reader=csv.DictReader)
        self.assertEqual(card["원문"], answer)
        self.assertEqual(card["절"], "재대여")
        self.assertEqual((card["시작 줄"], card["끝 줄"], card["판정"]), ("3", "3", "카드 생성"))
        self.assertEqual((review["시작 줄"], review["판정"], review["카드 번호"]), ("5", "확인 필요", ""))
        self.assertIn("별도 지침", review["사유"])
        [(path, request)] = self.model.requests
        self.assertEqual((path, request["model"]), ("/v1/chat/completions", "test-model"))
        guidance = json.loads(request["messages"][1]["content"])
        self.assertEqual(guidance["source"], "sample-guidelines.md")
        self.assertEqual([entry["id"] for entry in guidance["rules"]], [1, 2])

    def test_preserves_adjacent_exception_and_crlf_from_the_selected_file(self):
        source = self.project.parent / "재대여 & 우리 팀 지침.md"
        answer = (
            "검수 완료 뒤 담당자의 승인을 받습니다.\r\n\r\n"
            '다만, "예약"이 없는 경우\t안전 담당자가 추가 확인합니다.'
        )
        original = f"# 장비 반납\r\n\r\n{answer}\r\n".encode("utf-8-sig")
        source.write_bytes(original)
        self.model_reply([{"id": 1, "status": "card", "question": "장비를 재대여하려면 어떤 승인이 필요한가요?"}])

        result = self.run_cli(str(source), "--model-url", self.model_url, "--model", "test-model")

        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(source.read_bytes(), original)
        self.assertEqual(self.tsv("cards.tsv"), [["장비를 재대여하려면 어떤 승인이 필요한가요?", answer]])
        [card] = self.tsv("evidence.tsv", reader=csv.DictReader)
        self.assertEqual((card["원본 파일"], card["시작 줄"], card["끝 줄"], card["원문"]), (source.name, "3", "5", answer))

    def test_missing_model_item_and_unconfirmed_rule_both_remain_visible(self):
        source = self.project / "확인 항목.md"
        source.write_text("# 재대여\n\n승인 경로는 확인 중입니다.\n\n신청은 사내 양식으로 접수합니다.\n", encoding="utf-8")
        self.model_reply([
            {"id": 1, "status": "card", "question": "어디에서 승인받나요?"},
            {"id": 9, "status": "card", "question": "출력하면 안 되는 항목인가요?"},
        ])

        result = self.run_cli(str(source), "--model-url", self.model_url, "--model", "test-model")

        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.tsv("cards.tsv"), [])
        review = self.tsv("evidence.tsv", reader=csv.DictReader)
        self.assertEqual([(row["시작 줄"], row["판정"]) for row in review], [("3", "확인 필요"), ("5", "확인 필요")])

    def test_front_matter_is_skipped_and_exception_heading_stays_with_rule(self):
        source = self.project / "업무 지침.markdown"
        answer = "장비는 사내 창고에 반납합니다.\n\n## 예외\n\n냉장 장비는 물류팀에 직접 반납합니다."
        source.write_text(
            f"---\ntitle: 반납\n---\n# 장비 반납\n\n## 반납 장소\n\n{answer}\n",
            encoding="utf-8", newline="\n",
        )
        self.model_reply([{"id": 1, "status": "card", "question": "장비는 어디에 반납하나요?"}])

        result = self.run_cli(str(source), "--model-url", self.model_url, "--model", "test-model")

        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.tsv("cards.tsv"), [["장비는 어디에 반납하나요?", answer]])
        [card] = self.tsv("evidence.tsv", reader=csv.DictReader)
        self.assertEqual((card["시작 줄"], card["끝 줄"]), ("8", "12"))

    def test_failed_rerun_keeps_previous_zip_and_does_not_send_to_remote_url(self):
        self.model_reply([{"id": 1, "status": "card", "question": "언제 재대여할 수 있나요?"}])
        result = self.run_cli("--model-url", self.model_url, "--model", "test-model")
        self.assertEqual(result.returncode, 0, result.stderr)
        backup = self.output.read_bytes()

        self.model.content = "{invalid"
        malformed = self.run_cli("--model-url", self.model_url, "--model", "test-model")
        self.assertNotEqual(malformed.returncode, 0)
        self.assertIn("카드 후보 JSON", malformed.stderr)

        remote = self.run_cli("--model-url", "http://192.0.2.10:11200/v1", "--model", "test-model")
        self.assertNotEqual(remote.returncode, 0)
        self.assertIn("이 PC의 HTTP 주소", remote.stderr)
        self.assertEqual(len(self.model.requests), 2)
        self.assertEqual(self.output.read_bytes(), backup)


if __name__ == "__main__":
    unittest.main()
