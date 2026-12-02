"""요구사항, 구성안, 검색 조건에 공통으로 적용하는 입력 규칙."""
import unicodedata

THEMES = ("calm", "warm", "contrast")
PAGES = {
    "home": "홈", "about": "소개", "services": "프로그램", "schedule": "일정",
    "faq": "자주 묻는 질문", "contact": "문의",
}
BRIEF_LIMIT = 4000


class RequestError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status


def string(value, length, label, *, optional=False, lines=False):
    if not isinstance(value, str):
        raise RequestError(400, f"{label}은(는) 문자열이어야 합니다.")
    value = value.replace("\r\n", "\n")
    if any(unicodedata.category(ch) in {"Cc", "Cs", "Zl", "Zp"}
           and not (lines and ch in "\n\t") for ch in value):
        raise RequestError(400, f"{label}에 입력할 수 없는 제어 문자가 있습니다.")
    value = value.strip()
    if len(value) > length or (not optional and not value):
        raise RequestError(400, f"{label}을(를) {'0' if optional else '1'}~{length}자로 입력하세요.")
    return value


def object_keys(value, keys, label):
    if not isinstance(value, dict) or set(value) != keys:
        raise RequestError(400, f"{label}의 입력 항목을 확인하세요.")
    return value


def collection(value, minimum, maximum, label):
    if not isinstance(value, list) or not minimum <= len(value) <= maximum:
        raise RequestError(400, f"{label}은(는) {minimum}~{maximum}개를 지정하세요.")
    return value


def brief_value(payload):
    object_keys(payload, {"brief"}, "요구사항")
    return string(payload["brief"], BRIEF_LIMIT, "요구사항", lines=True)


def plan_value(plan):
    object_keys(plan, {"title", "summary", "theme", "pages", "features", "review"}, "구성안")
    title = string(plan["title"], 80, "사이트 이름")
    summary = string(plan["summary"], 1500, "요약", optional=True, lines=True)
    if plan["theme"] not in THEMES:
        raise RequestError(400, "사이트 분위기를 선택하세요.")
    object_keys(plan["features"], {"search", "inquiries"}, "기능")
    if any(type(value) is not bool for value in plan["features"].values()):
        raise RequestError(400, "기능은 사용 또는 사용 안 함을 선택하세요.")
    pages, seen = [], set()
    for page in collection(plan["pages"], 1, 6, "페이지"):
        object_keys(page, {"slug", "title", "body", "items"}, "페이지")
        slug = page["slug"]
        if not isinstance(slug, str) or slug not in PAGES or slug in seen:
            raise RequestError(400, "허용된 페이지 유형을 하나씩 지정하세요.")
        seen.add(slug)
        items = []
        for item in collection(page["items"], 0, 12, "페이지 항목"):
            object_keys(item, {"title", "body"}, "페이지 항목")
            items.append({"title": string(item["title"], 120, "항목 제목"),
                          "body": string(item["body"], 800, "항목 본문", optional=True, lines=True)})
        pages.append({"slug": slug, "title": string(page["title"], 80, "페이지 이름"),
                      "body": string(page["body"], 1500, "페이지 본문", optional=True, lines=True), "items": items})
    if pages[0]["slug"] != "home":
        raise RequestError(400, "홈 페이지를 첫 번째에 두세요.")
    if plan["features"]["inquiries"] and "contact" not in seen:
        raise RequestError(400, "문의 접수를 사용하려면 문의 페이지를 추가하세요.")
    review = [string(note, 240, "확인할 내용") for note in collection(plan["review"], 0, 24, "확인할 내용")]
    return {"title": title, "summary": summary, "theme": plan["theme"], "pages": pages,
            "features": dict(plan["features"]), "review": review}


def project_values(payload):
    object_keys(payload, {"brief", "plan"}, "프로젝트")
    return string(payload["brief"], BRIEF_LIMIT, "요구사항", lines=True), plan_value(payload["plan"])


def filter_values(params):
    if params.keys() - {"q", "theme"} or any(len(values) != 1 for values in params.values()):
        raise RequestError(400, "검색 조건 q와 theme은 각각 한 번 지정하세요.")
    query = string(params.get("q", [""])[0], 120, "검색어", optional=True)
    theme = params.get("theme", [""])[0]
    if theme and theme not in THEMES:
        raise RequestError(400, "지원하는 사이트 분위기를 선택하세요.")
    return query, theme
