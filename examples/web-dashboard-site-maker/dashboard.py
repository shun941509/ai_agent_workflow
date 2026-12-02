"""CSV와 대시보드 설정을 제작기와 내려받은 사이트에서 검증한다."""

import csv
import io
import re
from datetime import date
from decimal import Decimal, InvalidOperation
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SCHEMA_VERSION = 1
MAX_CSV_BYTES = 2 * 1024 * 1024
MAX_ROWS = 5000
MAX_COLUMNS = 32
MAX_WIDGETS = 16
DEFAULT_MAPPING = {"date": "주문일", "branch": "지점", "status": "상태", "amount": "금액"}
FIELD_LABELS = dict(DEFAULT_MAPPING)
EMPTY_FILTERS = {"from": "", "to": "", "branch": ""}
DEFAULT_WIDGETS = [
    {"id": "order-count", "type": "kpi", "title": "주문 건수", "aggregate": "count", "group": "date", "exclude": "", "size": 1},
    {"id": "total-amount", "type": "kpi", "title": "취소 제외 주문액", "aggregate": "sum", "group": "date", "exclude": "취소", "size": 1},
    {"id": "daily-trend", "type": "line", "title": "일별 주문액 추이", "aggregate": "sum", "group": "date", "exclude": "취소", "size": 1},
    {"id": "status-counts", "type": "bar", "title": "상태별 주문 건수", "aggregate": "count", "group": "status", "exclude": "", "size": 1},
    {"id": "order-detail", "type": "table", "title": "주문 상세 표", "aggregate": "count", "group": "date", "exclude": "", "size": 2},
]
DATE_RE = re.compile(r"\d{4}-\d{2}-\d{2}")
ID_RE = re.compile(r"[a-zA-Z0-9-]{1,64}")
NUMBER_RE = re.compile(r"[+-]?[0-9]+(?:\.[0-9]+)?")
AMOUNT_RE = re.compile(r"[+-]?[0-9]{1,10}(?:\.[0-9]{1,2})?")


def csv_rows(text):
    if not isinstance(text, str) or len(text.encode("utf-8")) > MAX_CSV_BYTES:
        raise ValueError("CSV는 UTF-8 형식으로 2MB 이하 파일을 선택하세요.")
    if "\0" in text:
        raise ValueError("CSV에 읽을 수 없는 문자가 있습니다.")
    reader = csv.reader(io.StringIO(text.lstrip("\ufeff"), newline=""), strict=True)
    try:
        fields = next(reader, [])
        columns = [field.strip() for field in fields]
        if not columns or any(not column or len(column) > 80 for column in columns):
            raise ValueError("1행에 1~80자의 열 이름을 입력하세요.")
        if len(columns) != len(set(columns)):
            raise ValueError("1행에 중복 열 이름이 있습니다.")
        if len(columns) > MAX_COLUMNS:
            raise ValueError(f"열은 최대 {MAX_COLUMNS}개까지 사용할 수 있습니다.")
        entries = []
        row_start = reader.line_num + 1
        for fields in reader:
            if fields:
                if len(fields) != len(columns):
                    raise ValueError(f"{row_start}행의 열 수가 머리글과 다릅니다.")
                if len(entries) == MAX_ROWS:
                    raise ValueError(f"행은 머리글을 제외하고 최대 {MAX_ROWS:,}개까지 사용할 수 있습니다.")
                entries.append((row_start, dict(zip(columns, [cell.strip() for cell in fields]))))
            row_start = reader.line_num + 1
    except csv.Error as error:
        raise ValueError(f"{reader.line_num or 1}행의 CSV 따옴표 또는 구분자 형식을 확인하세요.") from error
    return columns, entries


def inspect_dataset(text):
    columns, entries = csv_rows(text)
    return {"columns": columns, "count": len(entries), "rows": [row for _, row in entries[:5]]}


def iso_date(value):
    if not isinstance(value, str) or not DATE_RE.fullmatch(value):
        raise ValueError("날짜는 YYYY-MM-DD 형식으로 입력하세요.")
    try:
        return date.fromisoformat(value).isoformat()
    except ValueError as error:
        raise ValueError("달력에 있는 날짜를 입력하세요.") from error


def amount(value):
    if not NUMBER_RE.fullmatch(value):
        raise ValueError("금액을 숫자로 입력하세요.")
    if not AMOUNT_RE.fullmatch(value):
        raise ValueError("금액은 정수 10자리, 소수점 이하 두 자리까지 입력하세요.")
    try:
        number = Decimal(value)
    except InvalidOperation as error:
        raise ValueError("금액을 숫자로 입력하세요.") from error
    return int(number) if number == int(number) else float(number)


def validate_dataset(name, text, mapping):
    columns, entries = csv_rows(text)
    if not isinstance(mapping, dict):
        raise ValueError("CSV의 날짜, 지점, 상태, 금액 열을 연결하세요.")
    clean = {}
    for role, label in FIELD_LABELS.items():
        column = mapping.get(role)
        if column not in columns:
            raise ValueError(f"'{label}'에 연결할 열이 없습니다.")
        clean[role] = column
    if len(set(clean.values())) != len(clean):
        raise ValueError("날짜, 지점, 상태, 금액에는 서로 다른 열을 연결하세요.")
    rows = []
    for line, entry in entries:
        for role in ("date", "branch", "status", "amount"):
            column = clean[role]
            try:
                if role == "date":
                    entry[column] = iso_date(entry[column])
                elif role == "amount":
                    entry[column] = amount(entry[column])
                elif not entry[column] or len(entry[column]) > 250:
                    raise ValueError("값을 1~250자로 입력하세요.")
            except ValueError as error:
                raise ValueError(f"{line}행 '{column}' 열: {error}") from error
        rows.append(entry)
    dates = [row[clean["date"]] for row in rows]
    filename = str(name or "data.csv").replace("\\", "/").rsplit("/", 1)[-1]
    return {
        "name": filename[:160], "text": text, "mapping": clean,
        "columns": columns, "rows": rows,
        "range": [min(dates), max(dates)] if dates else [],
    }


def bounded_text(value, label, length, *, required=False):
    if not isinstance(value, str):
        raise ValueError(f"{label}을 입력하세요.")
    value = value.strip()
    if len(value) > length or (required and not value):
        raise ValueError(f"{label}을 {length}자 이내로 입력하세요.")
    return value


def validate_filters(raw, dataset):
    if not isinstance(raw, dict):
        raise ValueError("기본 필터의 형식을 확인하세요.")
    start = iso_date(raw["from"]) if raw.get("from") else ""
    end = iso_date(raw["to"]) if raw.get("to") else ""
    if start and end and start > end:
        raise ValueError("시작일은 종료일보다 늦을 수 없습니다.")
    branch = bounded_text(raw.get("branch", ""), "지점", 250)
    if branch and not any(row[dataset["mapping"]["branch"]] == branch for row in dataset["rows"]):
        raise ValueError("현재 데이터에 있는 지점을 선택하세요.")
    return {"from": start, "to": end, "branch": branch}


def validate_widgets(widgets):
    if not isinstance(widgets, list) or not 1 <= len(widgets) <= MAX_WIDGETS:
        raise ValueError(f"화면 요소를 1~{MAX_WIDGETS}개 구성하세요.")
    validated = []
    ids = set()
    for item in widgets:
        if not isinstance(item, dict):
            raise ValueError("화면 요소의 형식을 확인하세요.")
        widget_id = item.get("id")
        if not isinstance(widget_id, str) or not ID_RE.fullmatch(widget_id) or widget_id in ids:
            raise ValueError("화면 요소의 식별자가 중복되거나 올바르지 않습니다.")
        ids.add(widget_id)
        if item.get("type") not in ("kpi", "line", "bar", "table"):
            raise ValueError("지원하는 화면 요소 종류를 선택하세요.")
        if item.get("aggregate") not in ("count", "sum", "average"):
            raise ValueError("건수, 합계, 평균 중 하나를 선택하세요.")
        if item.get("group") not in ("date", "branch", "status"):
            raise ValueError("날짜, 지점, 상태 중 묶음 기준을 선택하세요.")
        if type(item.get("size")) is not int or item["size"] not in (1, 2):
            raise ValueError("화면 요소의 너비를 확인하세요.")
        if type(item.get("height", 1)) is not int or item.get("height", 1) not in (1, 2):
            raise ValueError("화면 요소의 높이를 확인하세요.")
        validated.append({
            "id": widget_id, "type": item["type"], "aggregate": item["aggregate"],
            "title": bounded_text(item.get("title"), "화면 요소 제목", 80, required=True),
            "group": item["group"], "size": item["size"], "height": item.get("height", 1),
            "exclude": bounded_text(item.get("exclude", ""), "제외할 상태", 250),
        })
    return validated


def validate_project(raw):
    if not isinstance(raw, dict) or raw.get("version") != SCHEMA_VERSION:
        raise ValueError("지원하는 대시보드 설정 판을 선택하세요.")
    candidate = raw.get("dataset")
    if not isinstance(candidate, dict):
        raise ValueError("대시보드에 사용할 데이터를 선택하세요.")
    dataset = validate_dataset(candidate.get("name"), candidate.get("text"), candidate.get("mapping"))
    return {
        "version": SCHEMA_VERSION,
        "title": bounded_text(raw.get("title"), "대시보드 제목", 90, required=True),
        "dataset": dataset, "widgets": validate_widgets(raw.get("widgets")),
        "filters": validate_filters(raw.get("filters"), dataset),
    }


def compact_project(project):
    return {
        "version": project["version"], "revision": project["revision"], "title": project["title"],
        "dataset": {field: project["dataset"][field] for field in ("name", "text", "mapping")},
        "widgets": project["widgets"], "filters": project["filters"],
    }


def initial_project(root=ROOT):
    project = validate_project({
        "version": SCHEMA_VERSION,
        "title": "주간 주문 운영 현황", "widgets": DEFAULT_WIDGETS, "filters": EMPTY_FILTERS,
        "dataset": {
            "name": "sample-orders.csv",
            "text": (root / "sample-orders.csv").read_text(encoding="utf-8"),
            "mapping": DEFAULT_MAPPING,
        },
    })
    return {**project, "revision": 1}
