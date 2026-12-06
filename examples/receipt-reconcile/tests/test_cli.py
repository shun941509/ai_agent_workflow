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
ORDER_HEADER = "발주번호,발주항목번호,품목코드,발주수량\n"
RECEIPT_HEADER = "입고기록ID,발주번호,발주항목번호,입고수량\n"


class ReceiptReconcileCliTests(unittest.TestCase):
    def setUp(self):
        workspace = tempfile.TemporaryDirectory(prefix="발주 대조 & 시험 ")
        self.addCleanup(workspace.cleanup)
        self.project = Path(workspace.name) / "대조 예제"
        shutil.copytree(ROOT, self.project, ignore=shutil.ignore_patterns("output", "__pycache__"))
        self.output = self.project / "output" / "receipt-reconcile-results.zip"

    def run_cli(self, *arguments):
        return subprocess.run(
            [sys.executable, "-B", "-X", "utf8", "generate_for_agent.py", "--", *arguments],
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
            self.assertEqual(set(archive.namelist()), {"reconciliation.csv", "receipt-evidence.csv", "review.csv"})
            for name in archive.namelist():
                contents = archive.read(name)
                self.assertTrue(contents.startswith(b"\xef\xbb\xbf"), name)
                tables[name] = list(csv.DictReader(io.StringIO(contents.decode("utf-8-sig"), newline="")))
        return summary, tables["reconciliation.csv"], tables["receipt-evidence.csv"], tables["review.csv"]

    def sources(self, orders, receipts):
        order_path = self.project.parent / "발주 원본 & 입력.csv"
        receipt_path = self.project.parent / "입고 원본 & 입력.csv"
        order_path.write_bytes(orders.encode("utf-8-sig"))
        receipt_path.write_bytes(receipts.encode("utf-8-sig"))
        return order_path, receipt_path

    def test_sample_reconciles_partial_missing_excess_and_unmatched_lines(self):
        summary, result, evidence, review = self.report()

        self.assertEqual((summary["status"], summary["orderFile"], summary["receiptFile"]),
                         ("complete", "sample-orders.csv", "sample-receipts.csv"))
        self.assertEqual((summary["totalOutstanding"], summary["totalExcess"], summary["unmatchedCount"]), (7, 2, 1))
        self.assertEqual([(row["발주번호"], row["발주항목번호"], row["인정입고수량"], row["미입고수량"],
                           row["초과입고수량"], row["상태"], row["발주원본행"], row["입고원본행"]) for row in result], [
            ("PO-1001", "01", "8", "2", "0", "미입고", "2", "2, 3"),
            ("PO-1001", "02", "0", "5", "0", "미입고", "3", ""),
            ("PO-1002", "01", "6", "0", "2", "초과입고", "4", "4"),
        ])
        self.assertEqual([(row["처리"], row["입고원본행"], row["발주원본행"]) for row in evidence], [
            ("합산", "2", "2"), ("합산", "3", "2"), ("합산", "4", "4"), ("발주 없음", "5", ""),
        ])
        self.assertEqual([(row["유형"], row["입고기록ID"], row["입고원본행"]) for row in review], [
            ("미매칭 입고", "RC-1004", "5"),
        ])

    def test_reordered_columns_and_multiline_fields_preserve_text_keys_and_original_line_ranges(self):
        orders, receipts = self.sources(
            '메모,발주수량,품목코드,발주항목번호,발주번호\r\n"첫째 줄\r\n둘째 줄",10,ITEM-A,01,0001\r\n\r\n다른 항목,3,ITEM-B,1,0001\r\n',
            '입고수량,발주항목번호,입고기록ID,메모,발주번호\r\n\r\n4,01,R-01,"첫째 줄\r\n둘째 줄",0001\r\n',
        )
        original = orders.read_bytes(), receipts.read_bytes()
        _, result, evidence, _ = self.report(str(orders), str(receipts))

        self.assertEqual([(row["발주번호"], row["발주항목번호"], row["미입고수량"],
                           row["발주원본행"], row["입고원본행"]) for row in result], [
            ("0001", "01", "6", "2-3", "3-4"), ("0001", "1", "3", "5", ""),
        ])
        self.assertEqual((evidence[0]["발주파일명"], evidence[0]["입고파일명"]), (orders.name, receipts.name))
        self.assertEqual((orders.read_bytes(), receipts.read_bytes()), original)

    def test_identical_receipt_repeats_are_reported_without_double_counting(self):
        orders, receipts = self.sources(
            ORDER_HEADER + "P,01,A,10\n",
            RECEIPT_HEADER + "R-1,P,01,4\nR-2,P,01,3\nR-2,P,01,3\n",
        )
        summary, result, evidence, review = self.report(str(orders), str(receipts))

        self.assertEqual((summary["status"], summary["totalOutstanding"]), ("complete", 3))
        self.assertEqual((result[0]["인정입고수량"], result[0]["입고원본행"]), ("7", "2, 3"))
        self.assertEqual([row["처리"] for row in evidence], ["합산", "합산", "중복 제외"])
        self.assertEqual([(row["유형"], row["입고원본행"]) for row in review], [("중복 입고 제외", "3, 4")])

    def test_conflicting_receipt_id_and_duplicate_order_items_hold_only_affected_items(self):
        orders, receipts = self.sources(
            ORDER_HEADER + "P,01,A,5\nP,02,B,7\nP,03,C,9\nP,04,D,3\nP,04,E,6\n",
            RECEIPT_HEADER + "R-1,P,01,4\nR-1,P,02,3\nR-2,P,03,2\nR-3,P,04,4\n",
        )
        summary, result, evidence, review = self.report(str(orders), str(receipts))

        self.assertEqual((summary["status"], summary["holdCount"], summary["totalOutstanding"], summary["totalExcess"]),
                         ("partial", 3, 7, 0))
        self.assertEqual([(row["발주항목번호"], row["상태"], row["미입고수량"], row["발주원본행"]) for row in result], [
            ("01", "합계보류", "", "2"), ("02", "합계보류", "", "3"),
            ("03", "미입고", "7", "4"), ("04", "합계보류", "", "5, 6"),
        ])
        self.assertEqual([row["처리"] for row in evidence], ["충돌 보류", "충돌 보류", "합산", "합계 보류"])
        self.assertIn(("입고기록ID 충돌", "2, 3", "2, 3"), {(r["유형"], r["발주원본행"], r["입고원본행"]) for r in review})
        self.assertIn(("중복 발주 항목", "5, 6", ""), {(r["유형"], r["발주원본행"], r["입고원본행"]) for r in review})

    def test_invalid_linked_quantity_holds_that_item_and_preserves_valid_totals(self):
        orders, receipts = self.sources(
            ORDER_HEADER + "P,01,A,5\nP,02,B,7\n",
            RECEIPT_HEADER + "R-1,P,01,-1\nR-2,P,02,2\n",
        )
        summary, result, _, review = self.report(str(orders), str(receipts))

        self.assertEqual((summary["status"], summary["totalOutstanding"]), ("partial", 5))
        self.assertEqual([(r["미입고수량"], r["입고원본행"]) for r in result], [("", "2"), ("5", "3")])
        self.assertEqual([(r["유형"], r["입고원본행"], r["발주원본행"]) for r in review], [("입고수량 오류", "2", "2")])

    def test_unassignable_receipt_and_ambiguous_headers_do_not_report_false_shortage(self):
        orders, receipts = self.sources(ORDER_HEADER + "P,01,A,5\n", RECEIPT_HEADER + "R-1,P,,2\n")
        summary, result, _, review = self.report(str(orders), str(receipts))
        self.assertEqual((summary["status"], summary["reconciledCount"], result[0]["미입고수량"]), ("hold", 0, ""))
        self.assertEqual(review[0]["입고원본행"], "2")

        receipts.write_text(RECEIPT_HEADER.strip() + ",입고수량\nR-1,P,01,2,4\n", encoding="utf-8")
        summary, result, _, review = self.report(str(orders), str(receipts))
        self.assertEqual((summary["status"], summary["reconciledCount"], result[0]["미입고수량"]), ("hold", 0, ""))
        self.assertEqual(review[0]["입고원본행"], "1")

    def test_invalid_encoding_preserves_prior_result(self):
        self.report()
        saved = self.output.read_bytes()
        orders, receipts = self.sources(ORDER_HEADER + "P,01,A,5\n", RECEIPT_HEADER)
        receipts.write_bytes(b"\x80")
        result = self.run_cli(str(orders), str(receipts))

        self.assertNotEqual(result.returncode, 0)
        self.assertIn("UTF-8", result.stderr)
        self.assertEqual(self.output.read_bytes(), saved)


if __name__ == "__main__":
    unittest.main()
