"""프로젝트 이름과 순서가 있는 입력 항목의 규칙."""
import unicodedata

KINDS = ("text", "number", "date")


class RequestError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status


def line(value, maximum, label, *, optional=False):
    if not isinstance(value, str):
        raise RequestError(400, f"{label}은(는) 문자열이어야 합니다.")
    if any(unicodedata.category(ch) in ("Cc", "Cs", "Zl", "Zp") for ch in value):
        raise RequestError(400, f"{label}에 한 줄 텍스트를 입력하세요.")
    value = value.strip()
    if not value and not optional:
        raise RequestError(400, f"{label}을(를) 입력하세요.")
    if len(value) > maximum:
        raise RequestError(400, f"{label}은(는) {maximum}자 이하로 입력하세요.")
    return value


def project_values(payload):
    if not isinstance(payload, dict) or payload.keys() != {"name", "fields"}:
        raise RequestError(400, "프로젝트 이름과 입력 항목을 보내세요.")
    name = line(payload["name"], 60, "프로젝트 이름")
    fields = payload["fields"]
    if not isinstance(fields, list) or not 1 <= len(fields) <= 8:
        raise RequestError(400, "입력 항목은 1~8개로 구성하세요.")
    result, labels = [], set()
    for field in fields:
        if not isinstance(field, dict) or field.keys() != {"label", "kind", "required"}:
            raise RequestError(400, "각 항목에 이름, 형식, 필수 여부를 지정하세요.")
        label = line(field["label"], 30, "항목 이름")
        if label in labels:
            raise RequestError(400, "입력 항목 이름은 서로 달라야 합니다.")
        if field["kind"] not in KINDS or not isinstance(field["required"], bool):
            raise RequestError(400, "항목 형식이나 필수 여부를 확인하세요.")
        labels.add(label)
        result.append({"label": label, "kind": field["kind"], "required": field["required"]})
    return name, result


def filter_values(params):
    if params.keys() - {"q", "kind"} or any(len(values) != 1 for values in params.values()):
        raise RequestError(400, "검색 조건 q와 kind는 각각 한 번 지정하세요.")
    query = line(params.get("q", [""])[0], 120, "검색어", optional=True)
    kind = params.get("kind", [""])[0]
    if kind and kind not in KINDS:
        raise RequestError(400, "형식 필터는 text, number, date 중 하나입니다.")
    return query, kind
