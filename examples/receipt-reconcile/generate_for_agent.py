"""두 로컬 CSV의 발주 항목과 입고 기록으로 미입고 수량을 계산한다."""

import argparse
import csv
import io
import json
import re
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path

from zip_files import publish_zip


ROOT = Path(__file__).resolve().parent
OUTPUT_NAME = "receipt-reconcile-results.zip"
ORDER_HEADER = ("발주번호", "발주항목번호", "품목코드", "발주수량")
RECEIPT_HEADER = ("입고기록ID", "발주번호", "발주항목번호", "입고수량")
EMPTY_KEY = ("", "")
SAFE_JSON_INTEGER = (1 << 53) - 1


@dataclass(frozen=True)
class Span:
    start: int
    end: int

    def __str__(self):
        return str(self.start) if self.start == self.end else f"{self.start}-{self.end}"


@dataclass(frozen=True)
class Row:
    values: dict[str, str]
    span: Span

    @property
    def key(self):
        return self.values["발주번호"], self.values["발주항목번호"]


@dataclass(frozen=True)
class Order:
    item: str
    quantity: int | None
    span: Span


@dataclass(frozen=True)
class Receipt:
    id: str
    key: tuple[str, str]
    quantity: int | None
    span: Span

    @property
    def valid(self):
        return bool(self.id and all(self.key) and self.quantity is not None)


@dataclass(frozen=True)
class Issue:
    kind: str
    message: str
    key: tuple[str, str] = EMPTY_KEY
    receipt_id: str = ""
    order_rows: str = ""
    receipt_rows: str = ""


def read_csv(source, required):
    rows = []
    problems = []
    try:
        with source.open(encoding="utf-8-sig", newline="") as stream:
            reader = csv.reader(stream, strict=True)
            while True:
                start = reader.line_num + 1
                try:
                    record = next(reader, None)
                except csv.Error:
                    problems.append(("CSV 형식", Span(start, max(start, reader.line_num)), "인용부호 또는 열 구분을 확인하세요."))
                    break
                if start == 1:
                    header = [name.strip() for name in record or ()]
                    missing = [name for name in required if name not in header]
                    if not all(header) or len(set(header)) != len(header):
                        problems.append(("헤더 오류", Span(1, reader.line_num), "첫 행의 열 이름을 비우거나 중복할 수 없습니다."))
                        break
                    if missing:
                        problems.append(("헤더 오류", Span(1, max(1, reader.line_num)), f"필수 열을 추가하세요. {', '.join(missing)}"))
                        break
                    continue
                if record is None:
                    break
                if not record or (len(record) == 1 and not record[0].strip()):
                    continue

                span = Span(start, reader.line_num)
                if len(record) != len(header):
                    problems.append(("열 수 불일치", span, f"헤더는 {len(header)}열이고 이 행은 {len(record)}열입니다."))
                    continue
                rows.append(Row(dict(zip(header, (value.strip() for value in record))), span))
    except UnicodeDecodeError as error:
        raise ValueError(f"'{source.name}' 파일을 UTF-8로 저장한 뒤 다시 실행하세요.") from error
    return rows, problems


def positive_integer(value):
    if not re.fullmatch(r"[0-9]+", value):
        return None
    try:
        return int(value) or None
    except ValueError:
        return None


def rows_for(records):
    spans = {record.span for record in records}
    return ", ".join(str(span) for span in sorted(spans, key=lambda span: span.start))


def inspect_orders(rows, issues):
    orders = defaultdict(list)
    invalid_keys = set()
    unassigned = False
    for row in rows:
        key = row.key
        item = row.values["품목코드"]
        quantity = positive_integer(row.values["발주수량"])
        location = str(row.span)
        if not all(key):
            issues.append(Issue("발주 키 누락", "발주번호와 발주항목번호를 모두 입력하세요.", key, order_rows=location))
            unassigned = True
            continue
        orders[key].append(Order(item, quantity, row.span))
        if not item:
            issues.append(Issue("품목코드 누락", "발주 항목의 품목코드를 입력하세요.", key, order_rows=location))
            invalid_keys.add(key)
        if quantity is None:
            issues.append(Issue("발주수량 오류", "발주수량을 양의 정수로 입력하세요.", key, order_rows=location))
            invalid_keys.add(key)

    for key, records in orders.items():
        if len(records) > 1:
            issues.append(Issue("중복 발주 항목", "발주번호와 발주항목번호의 조합을 한 행에만 사용하세요.", key, order_rows=rows_for(records)))
            invalid_keys.add(key)
    return orders, invalid_keys, unassigned


def inspect_receipts(rows, orders, issues):
    receipts = []
    invalid_keys = set()
    unassigned = False
    for row in rows:
        key = row.key
        receipt_id = row.values["입고기록ID"]
        quantity = positive_integer(row.values["입고수량"])
        receipt = Receipt(receipt_id, key, quantity, row.span)
        receipts.append(receipt)
        order_reference = rows_for(orders.get(key, ()))
        if not all(key):
            issues.append(Issue("입고 발주 키 누락", "입고 행에 발주번호와 발주항목번호를 모두 입력하세요.", key, receipt_id, order_reference, str(row.span)))
            unassigned = True
        if not receipt_id:
            issues.append(Issue("입고기록ID 누락", "각 입고 기록의 고유 ID를 입력하세요.", key, receipt_id, order_reference, str(row.span)))
        if quantity is None:
            issues.append(Issue("입고수량 오류", "입고수량을 양의 정수로 입력하세요.", key, receipt_id, order_reference, str(row.span)))
        if all(key) and not receipt.valid:
            invalid_keys.add(key)
    return receipts, invalid_keys, unassigned


def classify_receipts(receipts, orders, order_file_uncertain, blocked, issues):
    by_id = defaultdict(list)
    states = {}
    unmatched_count = 0
    for receipt in receipts:
        states[receipt.span] = "입력 오류"
        if receipt.id:
            by_id[receipt.id].append(receipt)

    for receipt_id, group in by_id.items():
        first = group[0]
        if len(group) > 1 and any(not record.valid or (record.key, record.quantity) != (first.key, first.quantity) for record in group):
            keys = {record.key for record in group if all(record.key)}
            blocked.update(keys)
            order_reference = rows_for(record for key in keys for record in orders.get(key, ()))
            issue_key = next(iter(keys)) if len(keys) == 1 else EMPTY_KEY
            issues.append(Issue("입고기록ID 충돌", "같은 입고기록ID의 발주 항목 또는 수량을 확인하세요.", issue_key, receipt_id, order_reference, rows_for(group)))
            for record in group:
                states[record.span] = "충돌 보류"
            continue
        if not first.valid:
            continue
        if len(group) > 1:
            issues.append(Issue("중복 입고 제외", "맨 처음 등장한 같은 입고 기록만 합산 대상으로 사용합니다.", first.key, receipt_id, rows_for(orders.get(first.key, ())), rows_for(group)))
            for record in group[1:]:
                states[record.span] = "중복 제외"
        if first.key not in orders and not order_file_uncertain:
            issues.append(Issue("미매칭 입고", "이 입고가 참조하는 발주 항목이 발주 CSV에 없습니다.", first.key, receipt_id, "", str(first.span)))
            states[first.span] = "발주 없음"
            unmatched_count += 1
        else:
            states[first.span] = "합산"
    return states, unmatched_count


@dataclass(frozen=True)
class Result:
    key: tuple[str, str]
    item: str
    ordered: int | None
    received: int | None
    outstanding: int | None
    excess: int | None
    status: str
    order_rows: str
    receipt_rows: str


def build_results(orders, receipts, states, blocked, global_hold):
    linked = defaultdict(list)
    counted = defaultdict(list)
    for receipt in receipts:
        linked[receipt.key].append(receipt)
        if states[receipt.span] == "합산":
            if global_hold or receipt.key in blocked:
                states[receipt.span] = "합계 보류"
            else:
                counted[receipt.key].append(receipt)

    for key, records in orders.items():
        if global_hold or key in blocked:
            unique = records[0] if len(records) == 1 else None
            yield Result(key, unique.item if unique else "", unique.quantity if unique else None,
                         None, None, None, "합계보류", rows_for(records), rows_for(linked[key]))
            continue

        order = records[0]
        received = sum(receipt.quantity for receipt in counted[key])
        difference = order.quantity - received
        status = "미입고" if difference > 0 else "초과입고" if difference < 0 else "입고완료"
        yield Result(key, order.item, order.quantity, received, max(difference, 0), max(-difference, 0),
                     status, str(order.span), rows_for(counted[key]))


def csv_bytes(header, rows):
    buffer = io.StringIO(newline="")
    writer = csv.writer(buffer)
    writer.writerow(header)
    writer.writerows(rows)
    return buffer.getvalue().encode("utf-8-sig")


def preview(value, limit=480):
    return value if len(value) <= limit else f"{value[:limit]} … (전체는 결과 ZIP)"


def safe_quantity(quantity):
    return str(quantity) if quantity is not None and quantity > SAFE_JSON_INTEGER else quantity


def save_report(order_source, receipt_source):
    order_input, order_problems = read_csv(order_source, ORDER_HEADER)
    receipt_input, receipt_problems = read_csv(receipt_source, RECEIPT_HEADER)
    issues = [Issue(kind, message, order_rows=str(span)) for kind, span, message in order_problems]
    issues += [Issue(kind, message, receipt_rows=str(span)) for kind, span, message in receipt_problems]
    orders, order_invalid, unassigned_orders = inspect_orders(order_input, issues)
    receipts, receipt_invalid, unassigned_receipts = inspect_receipts(receipt_input, orders, issues)
    order_file_uncertain = bool(order_problems or unassigned_orders)
    global_hold = order_file_uncertain or bool(receipt_problems or unassigned_receipts)
    blocked = order_invalid | receipt_invalid
    states, unmatched_count = classify_receipts(receipts, orders, order_file_uncertain, blocked, issues)
    results = list(build_results(orders, receipts, states, blocked, global_hold))

    order_file, receipt_file = order_source.name, receipt_source.name
    destination = ROOT / "output" / OUTPUT_NAME
    if not destination.parent.resolve().is_relative_to(ROOT):
        raise ValueError("output 폴더가 프로젝트 밖을 가리킵니다.")
    destination.parent.mkdir(exist_ok=True)
    publish_zip(destination, {
        "reconciliation.csv": csv_bytes(
            ("발주번호", "발주항목번호", "품목코드", "발주수량", "인정입고수량", "미입고수량", "초과입고수량", "상태",
             "발주파일명", "발주원본행", "입고파일명", "입고원본행"),
            ((*row.key, row.item, row.ordered, row.received, row.outstanding, row.excess, row.status,
              order_file, row.order_rows, receipt_file, row.receipt_rows) for row in results),
        ),
        "receipt-evidence.csv": csv_bytes(
            ("입고기록ID", "발주번호", "발주항목번호", "입고수량", "처리", "입고파일명", "입고원본행", "발주파일명", "발주원본행"),
            ((record.id, *record.key, record.quantity, states[record.span], receipt_file, str(record.span),
              order_file, rows_for(orders.get(record.key, ()))) for record in receipts),
        ),
        "review.csv": csv_bytes(
            ("유형", "발주번호", "발주항목번호", "입고기록ID", "발주파일명", "발주원본행", "입고파일명", "입고원본행", "내용"),
            ((item.kind, *item.key, item.receipt_id, order_file, item.order_rows, receipt_file,
              item.receipt_rows, item.message) for item in issues),
        ),
    })
    confirmed = [row for row in results if row.received is not None]
    hold_count = len(results) - len(confirmed)
    status = "complete"
    if global_hold or hold_count:
        status = "partial" if confirmed else "hold"
    summary = {
        "status": status,
        "orderFile": preview(order_file),
        "receiptFile": preview(receipt_file),
        "orderCount": len(results),
        "reconciledCount": len(confirmed),
        "holdCount": hold_count,
        "totalOutstanding": safe_quantity(sum(row.outstanding for row in confirmed)),
        "totalExcess": safe_quantity(sum(row.excess for row in confirmed)),
        "reviewCount": len(issues),
        "unmatchedCount": unmatched_count,
        "items": [{"orderId": preview(row.key[0]), "lineId": preview(row.key[1]), "itemCode": preview(row.item),
                   "ordered": safe_quantity(row.ordered), "received": safe_quantity(row.received),
                   "outstanding": safe_quantity(row.outstanding), "excess": safe_quantity(row.excess), "status": row.status,
                   "orderRows": preview(row.order_rows), "receiptRows": preview(row.receipt_rows)} for row in results[:8]],
        "issues": [{"type": item.kind, "orderId": preview(item.key[0]), "lineId": preview(item.key[1]),
                    "receiptId": preview(item.receipt_id), "orderRows": preview(item.order_rows),
                    "receiptRows": preview(item.receipt_rows), "message": preview(item.message)} for item in issues[:5]],
    }
    print(f"summary={json.dumps(summary, ensure_ascii=True, separators=(',', ':'))}")
    print(f"output={destination}")


def local_csv(value):
    if value.suffix.lower() != ".csv" or value.drive.startswith("\\\\"):
        raise ValueError("이 PC에 저장된 CSV 파일을 지정하세요.")
    path = value.resolve(strict=True)
    if path.drive.startswith("\\\\") or not path.is_file():
        raise ValueError("이 PC에 저장된 CSV 파일을 지정하세요.")
    return path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", type=Path, nargs="*")
    args = parser.parse_args()
    if len(args.csv) not in (0, 2):
        parser.error("발주 CSV와 입고 CSV를 순서대로 지정하거나 인수를 생략하세요.")

    try:
        orders, receipts = (local_csv(path) for path in (args.csv or [ROOT / "sample-orders.csv", ROOT / "sample-receipts.csv"]))
        if orders.samefile(receipts):
            raise ValueError("발주 CSV와 입고 CSV를 각각 지정하세요.")
        save_report(orders, receipts)
    except (OSError, ValueError) as error:
        parser.exit(1, f"대조를 완료하지 못했습니다. {error}\n")


if __name__ == "__main__":
    main()
