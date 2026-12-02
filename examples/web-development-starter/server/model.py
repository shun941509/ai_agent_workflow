"""작업 입력과 검색 조건의 공개 계약."""
from datetime import datetime, timedelta, timezone

STATUSES = ("todo", "doing", "done")
PRIORITIES = ("low", "normal", "high")
FIELDS = {"title", "description", "status", "priority"}


class RequestError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status


def checked_text(value, maximum, label):
    if not isinstance(value, str):
        raise RequestError(400, f"{label}은(는) 문자열이어야 합니다.")
    value = value.strip()
    if len(value) > maximum:
        raise RequestError(400, f"{label}은(는) {maximum}자 이내로 입력하세요.")
    if any(ord(ch) < 32 and ch not in "\n\r\t" for ch in value):
        raise RequestError(400, f"{label}에 사용할 수 없는 문자가 있습니다.")
    try:
        value.encode("utf-8")
    except UnicodeEncodeError:
        raise RequestError(400, f"{label}에 올바르지 않은 유니코드 문자가 있습니다.") from None
    return value


def choice(value, choices, label):
    if value not in choices:
        raise RequestError(400, f"{label} 값은 {', '.join(choices)} 중에서 선택하세요.")
    return value


def task_values(payload, *, creating):
    if not isinstance(payload, dict) or payload.keys() - FIELDS:
        raise RequestError(400, "지원하는 작업 필드로 JSON 객체를 작성하세요.")
    required = {"title"} if creating else FIELDS
    if not required.issubset(payload):
        raise RequestError(400, "필수 작업 필드가 누락되었습니다.")
    title = checked_text(payload["title"], 120, "제목")
    if not title:
        raise RequestError(400, "제목을 입력하세요.")
    description = checked_text(payload.get("description", ""), 2000, "설명")
    status = choice(payload.get("status", "todo"), STATUSES, "상태")
    priority = choice(payload.get("priority", "normal"), PRIORITIES, "우선순위")
    return title, description, status, priority


def filter_values(params):
    if params.keys() - {"q", "status", "priority"} or any(len(v) != 1 for v in params.values()):
        raise RequestError(400, "검색 조건은 q, status, priority를 하나씩 사용할 수 있습니다.")
    query = checked_text(params.get("q", [""])[0], 120, "검색어")
    status = choice(params.get("status", [""])[0], ("", *STATUSES), "상태")
    priority = choice(params.get("priority", [""])[0], ("", *PRIORITIES), "우선순위")
    return query, status, priority


def timestamp(after=None):
    now = datetime.now(timezone.utc)
    if after is not None:
        # 시계 정밀도나 시간 보정으로 두 판의 ETag가 같아지지 않게 한다.
        previous = datetime.fromisoformat(after)
        now = max(now, previous + timedelta(microseconds=1))
    return now.isoformat(timespec="microseconds").replace("+00:00", "Z")
