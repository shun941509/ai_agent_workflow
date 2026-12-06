"""주문 CSV를 대시보드에 적용하기 전에 검사한다."""

import csv
import io
import re
from collections import Counter
from dataclasses import dataclass
from datetime import date
from pathlib import Path


MAX_CSV_BYTES = 2 * 1024 * 1024
MAX_ROWS = 5000
MAX_COLUMNS = 32
FIELDS = {
    "order_id": "주문번호",
    "date": "주문일",
    "branch": "지점",
    "status": "상태",
    "amount": "금액",
}
DATE = re.compile(r"\d{4}-\d{2}-\d{2}")
NUMBER = re.compile(r"[+-]?[0-9]+(?:\.[0-9]+)?")
AMOUNT = re.compile(r"[+-]?[0-9]{1,10}(?:\.[0-9]{1,2})?")


@dataclass
class CheckResult:
    source: bytes
    row_count: int
    issues: list[dict]


def match_columns(columns):
    if not columns or any(not column or len(column) > 80 for column in columns):
        raise ValueError("1행에 1~80자의 열 이름을 입력하세요.")
    if len(columns) != len(set(columns)):
        raise ValueError("1행에 중복 열 이름이 있습니다.")
    if len(columns) > MAX_COLUMNS:
        raise ValueError(f"열은 최대 {MAX_COLUMNS}개까지 사용할 수 있습니다.")

    positions = {}
    for role, label in FIELDS.items():
        options = [index for index, column in enumerate(columns) if column in (role, label)]
        if len(options) != 1:
            raise ValueError(f"1행에서 {label} 열을 하나만 지정하세요. 사용할 열 이름은 '{label}', '{role}'입니다.")
        positions[role] = options[0]
    return positions


def load_rows(text):
    if "\0" in text:
        raise ValueError("CSV에 읽을 수 없는 문자가 있습니다.")
    reader = csv.reader(io.StringIO(text, newline=""), strict=True)
    row_start = 1
    try:
        columns = [cell.strip() for cell in next(reader, [])]
        positions = match_columns(columns)
        rows = []
        row_start = reader.line_num + 1
        for fields in reader:
            if fields:
                if len(rows) == MAX_ROWS:
                    raise ValueError(f"{row_start}행부터 입력 한도인 {MAX_ROWS:,}행을 넘습니다.")
                rows.append((row_start, fields))
            row_start = reader.line_num + 1
    except csv.Error as error:
        raise ValueError(f"{row_start}행의 CSV 따옴표 또는 필드 길이를 확인하세요.") from error
    if not rows:
        raise ValueError("검수할 주문을 한 건 이상 입력하세요.")
    return columns, positions, rows


def check_field(role, value):
    if not value:
        return "missing", "필수값이 비어 있습니다."
    if role == "amount":
        if not NUMBER.fullmatch(value):
            return "amount", "금액은 쉼표, 통화 기호, 지수 표기 없이 숫자로 입력하세요."
        if not AMOUNT.fullmatch(value):
            return "amount", "금액은 정수 10자리와 소수점 이하 두 자리까지 입력하세요."
    if role == "date":
        if not DATE.fullmatch(value):
            return "format", "주문일을 YYYY-MM-DD 형식으로 입력하세요."
        try:
            date.fromisoformat(value)
        except ValueError:
            return "format", "달력에 있는 날짜를 입력하세요."
    if role in ("branch", "status") and len(value) > 250:
        return "format", "값을 250자 이내로 입력하세요."
    return None


def issue(line, field, order_id, value, problem):
    kind, reason = problem
    return {"line": line, "field": field, "order_id": order_id, "value": value, "reason": reason, "kind": kind}


def validate_orders(path: Path):
    if path.suffix.lower() != ".csv" or not path.is_file():
        raise ValueError("읽을 수 있는 로컬 CSV 파일 한 개를 지정하세요.")
    with path.open("rb") as stream:
        source = stream.read(MAX_CSV_BYTES + 1)
    if len(source) > MAX_CSV_BYTES:
        raise ValueError("2 MiB 이하의 CSV를 선택하세요.")

    columns, positions, rows = load_rows(source.decode("utf-8-sig"))
    order_position = positions["order_id"]
    counts = Counter(fields[order_position].strip() for _, fields in rows if order_position < len(fields))
    issues = []
    for line, fields in rows:
        order_id = fields[order_position].strip() if order_position < len(fields) else ""
        if len(fields) != len(columns):
            problem = "format", f"열은 {len(columns)}개가 필요합니다. 쉼표와 따옴표를 확인하세요."
            issues.append(issue(line, "열 수", order_id, str(len(fields)), problem))
        for role, index in positions.items():
            value = fields[index] if index < len(fields) else ""
            problem = check_field(role, value.strip())
            if problem:
                issues.append(issue(line, columns[index], order_id, value, problem))
            if role == "order_id" and order_id and counts[order_id] > 1:
                problem = "duplicate", f"주문번호가 중복되었습니다. 같은 번호가 {counts[order_id]}개 행에 있습니다."
                issues.append(issue(line, columns[index], order_id, value, problem))
    return CheckResult(source, len(rows), issues)
