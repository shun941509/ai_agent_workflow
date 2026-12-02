"""필드 정의와 레코드를 같은 규칙으로 검증한다."""
from datetime import date
import json
import math
import re
import unicodedata


class RequestError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status


def text_value(value, limit):
    if not isinstance(value, str) or len(value.strip()) > limit:
        raise ValueError("문자열 길이나 형식이 올바르지 않습니다.")
    value.encode("utf-8")
    if any(unicodedata.category(char) in {"Cc", "Cs", "Zl", "Zp"} for char in value):
        raise ValueError("표시할 수 없는 문자가 있습니다.")
    return value.strip()


def load_definition(path):
    spec = json.loads(path.read_text(encoding="utf-8"))
    name = text_value(spec["name"], 60)
    fields = spec["fields"]
    if not name or not isinstance(fields, list) or not 1 <= len(fields) <= 8:
        raise ValueError("프로젝트명과 1~8개의 항목이 필요합니다.")
    normalized = []
    labels = set()
    for i, field in enumerate(fields, 1):
        label = text_value(field["label"], 30)
        kind = field["kind"]
        if not label or label in labels or kind not in ("text", "date", "number") or type(field["required"]) != bool:
            raise ValueError("항목 이름·형식·필수 여부를 확인하세요.")
        labels.add(label)
        normalized.append({"key": f"f{i}", "label": label, "kind": kind, "required": field["required"]})
    return {"name": name, "fields": normalized}


def record_values(definition, payload):
    if not isinstance(payload, dict) or set(payload) != {"values"} or not isinstance(payload["values"], dict):
        raise RequestError(400, "values 객체가 필요합니다.")
    raw = payload["values"]
    keys = {field["key"] for field in definition["fields"]}
    if raw.keys() - keys:
        raise RequestError(400, "정의에 없는 항목입니다.")
    result = {}
    for field in definition["fields"]:
        key = field["key"]
        value = raw.get(key)
        try:
            if isinstance(value, str):
                value = text_value(value, 200)
            if value is None or value == "":
                if field["required"]:
                    raise ValueError()
                value = None
            elif field["kind"] == "number":
                if type(value) not in (int, float) or not math.isfinite(value) or abs(value) > 10**12:
                    raise ValueError()
            elif field["kind"] == "date":
                if not isinstance(value, str) or not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", value):
                    raise ValueError()
                date.fromisoformat(value)
            elif not isinstance(value, str):
                raise ValueError()
        except (ValueError, OverflowError):
            raise RequestError(400, f"{field['label']} 입력값을 확인하세요.") from None
        result[key] = value
    return result


def samples(definition):
    for index in (1, 2):
        row = {}
        for field in definition["fields"]:
            value = {"text": f"{field['label']} 예시 {index}", "number": index, "date": f"2026-01-0{index}"}
            row[field["key"]] = value[field["kind"]]
        yield row
