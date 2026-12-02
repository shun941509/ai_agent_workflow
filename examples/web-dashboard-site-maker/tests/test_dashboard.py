import unittest

from dashboard import DEFAULT_MAPPING, initial_project, validate_dataset


class DashboardDataTest(unittest.TestCase):
    def test_sample_data_starts_with_six_orders(self):
        data = initial_project()["dataset"]
        self.assertEqual(data["name"], "sample-orders.csv")
        self.assertEqual(len(data["rows"]), 6)
        self.assertEqual(data["rows"][3]["주문 ID"], "O-004")
        self.assertEqual(data["rows"][3]["상태"], "취소")

    def test_accepts_bom_crlf_quoted_fields_and_numeric_amount(self):
        csv = '\ufeff주문 ID,주문일,지점,상태,금액\r\n"A, B",2026-11-12,부산,출고,15000\r\n'
        data = validate_dataset("orders.csv", csv, DEFAULT_MAPPING)
        self.assertEqual(data["rows"][0]["주문 ID"], "A, B")
        self.assertEqual(data["rows"][0]["금액"], 15000)

    def test_invalid_typed_cells_report_row_and_column(self):
        bad = "주문 ID,주문일,지점,상태,금액\nX,2026-02-31,부산,출고,40000\n"
        with self.assertRaisesRegex(ValueError, r"2행.*주문일"):
            validate_dataset("orders.csv", bad, DEFAULT_MAPPING)
        with self.assertRaisesRegex(ValueError, r"2행.*금액"):
            validate_dataset("orders.csv", bad.replace("2026-02-31", "2026-02-28").replace("40000", "오류"), DEFAULT_MAPPING)

    def test_duplicate_or_missing_headers_fail(self):
        with self.assertRaisesRegex(ValueError, "중복"):
            validate_dataset("orders.csv", "주문일,주문일,지점,상태,금액\n", DEFAULT_MAPPING)
        with self.assertRaisesRegex(ValueError, "금액"):
            validate_dataset("orders.csv", "주문일,지점,상태\n2026-11-02,부산,출고\n", DEFAULT_MAPPING)
