"""라벨이 있는 요구사항과 자주 쓰는 한국어 요청을 사이트 구성으로 바꾼다."""
import re

from .model import PAGES, plan_value

SAMPLE_BRIEF = """사이트명: 동네 공방
소개: 이웃과 함께 손으로 만드는 법을 배우는 동네 공방입니다.
페이지: 소개, 프로그램, 일정, FAQ, 문의
기능: 검색, 문의 접수
분위기: 따뜻하고 편안한 색
프로그램: 나무 트레이 만들기 | 기본 도구를 익히고 작은 트레이를 만듭니다.
프로그램: 손바느질 파우치 | 천을 골라 손바느질로 파우치를 만듭니다.
일정: 토요일 오전 11시 | 나무 트레이 만들기
일정: 일요일 오후 2시 | 손바느질 파우치
FAQ: 처음이어도 참여할 수 있나요? | 기본 도구 사용법부터 설명합니다.
FAQ: 준비물이 있나요? | 앞치마를 가져오면 좋습니다.
문의: 궁금한 점을 남겨 주세요."""

ALIASES = {
    "home": r"홈(?: 화면)?|첫 화면|메인",
    "about": r"소개(?: 페이지)?|회사 소개|공간 소개|about",
    "services": r"프로그램|서비스|메뉴|상품 목록|강좌|교육 과정|수업 목록|services",
    "schedule": r"운영 일정|수업 일정|행사 일정|운영\s*시간|영업\s*시간|일정|시간표|schedule",
    "faq": r"자주\s*묻는\s*질문|FAQ",
    "contact": r"연락처|오시는\s*길|문의처|문의|contact",
}
FEATURE_ALIASES = {
    "search": r"사이트\s*검색|검색(?: 기능| 창)?|search",
    "inquiries": r"문의\s*(?:접수|폼|양식|입력)|문의하기\s*(?:버튼|폼)?|문의(?:를|도)?\s*(?:남기|보내|받)[가-힣]*|contact form",
}
THEME_ALIASES = {
    "warm": r"따뜻|따듯|포근|따스|베이지|warm",
    "contrast": r"고\s*대비|선명|강한 대비|contrast",
    "calm": r"차분|정갈|깔끔|파란색|남색|calm",
}
LABEL = re.compile(r"^([^:\n：]{1,32})[:：]\s*(.*)$")
NEGATIVE = re.compile(r"(?:없이|제외|빼고|빼\s*주|빼\s*줘|빼\s*세요|빼\s*달|빼면|빼도|말고|넣지|추가하지|"
                      r"필요\s*없|필요하지\s*않|사용하지|사용\s*안|쓰지|생략|제거|금지)", re.I)
JOINED = re.compile(r"^\s*(?:과|와|및|또는|혹은|,|그리고|/|·|、)\s*$")
UNSUPPORTED = re.compile(
    r"결제|로그인|회원\s*가입|소셜\s*로그인|예약\s*(?:기능|시스템|관리|가능)|장바구니|채팅|챗봇|업로드|"
    r"카카오\s*지도|네이버\s*지도|구글\s*지도|지도\s*연동|이메일\s*(?:전송|발송|알림)|"
    r"권한\s*관리|외부\s*(?:API|연동)|댓글|다국어|실시간|관리자\s*페이지|갤러리", re.I)
LOOKUP = {key: re.compile(r"^(?:" + aliases + r")(?:\s*(?:페이지|화면|섹션))?$", re.I)
          for key, aliases in ALIASES.items()}
PAGE_MATCH = re.compile("|".join(f"(?P<{name}>{rule})" for name, rule in ALIASES.items()), re.I)
FEATURE_MATCH = re.compile("|".join(f"(?P<{name}>{rule})" for name, rule in FEATURE_ALIASES.items()), re.I)
FAQ_SEARCH = re.compile(r"(?:FAQ|자주\s*묻는\s*질문)(?:을|를|에서)?\s*(?:내용을\s*)?검색", re.I)
LIST_SPLIT = re.compile(r"\s*[,/·、;]\s*|\s+(?:및|그리고)\s+|(?<=[가-힣A-Za-z])(?:과|와)\s+")
BODY_REQUEST = re.compile(
    r"^(.{1,30}?)\s*(?:페이지|화면|섹션)\s*(?:에는|에)\s*"
    r"[\"'‘“「]([^\n\"'’”」]+)[\"'’”」]\s*(?:이?라는\s*문구(?:를|을)?|를|을)?\s*"
    r"(?:넣어|표시해|적어|써|실어)\s*(?:주[세시]요|주십시오|줘요?|주세요|달라)?[.!?]?$", re.I
)
SITE_WITH_NAME = (
    re.compile(r"(?:사이트명|(?:웹\s*사이트|사이트|홈페이지)\s*(?:이름|제목))(?:\s*[:：]|을|은|는)\s*"
               r"[\"'‘“「]?([^\n\"'’”」,.;!?]{1,80}?)(?=[\"'’”」]|(?:이?라고|으로|로\s*해|입니다|이다|이고)(?:\s|[,.!?]|$)|[.!?]?$)"),
    re.compile(r"[\"'‘“「]([^\n\"'’”」]{1,80})[\"'’”」]\s*(?:이?라는\s*(?:이름으?로|이름의)?|이름의)?\s*(?:웹\s*사이트|사이트|홈페이지)"),
    re.compile(r"^([가-힣a-zA-Z0-9][가-힣a-zA-Z0-9 \-]{0,39}?)\s+(?:웹\s*사이트|사이트|홈페이지)(?:를|을|가|은|는)?\s*(?:만들|제작|필요)", re.I),
)
DIRECTIVES = {
    "site": {"사이트명", "사이트 이름", "프로젝트명", "프로젝트 이름", "제목"},
    "summary": {"소개", "사이트 소개", "소개 문구", "사이트 설명", "한 줄 소개", "요약", "목적"},
    "pages": {"페이지", "페이지 구성", "메뉴 구성", "화면", "화면 구성", "탐색 메뉴"},
    "features": {"기능", "필요한 기능", "요청 기능", "사이트 기능"},
    "theme": {"분위기", "스타일", "테마", "색상", "디자인"},
}


def named_page(text):
    for slug, matcher in LOOKUP.items():
        if matcher.fullmatch(text):
            return slug
    return None


def page_label(slug, text):
    title = re.sub(r"\s*(?:페이지|화면|섹션)$", "", text).strip()
    if slug == "home" or title.casefold() in {"about", "faq", "services", "schedule", "contact"}:
        return PAGES[slug]
    return title


def theme_choice(text):
    for name, rule in THEME_ALIASES.items():
        match = re.search(rule, text, re.I)
        if match and not NEGATIVE.search(text[match.end():match.end() + 12]):
            return name
    return None


def mentions(pattern, text):
    matches = list(pattern.finditer(text))
    separators = [text[match.end():matches[index + 1].start() if index + 1 < len(matches) else None]
                  for index, match in enumerate(matches)]
    enabled = True
    result = []
    for match, following in reversed(list(zip(matches, separators))):
        if not JOINED.fullmatch(following):
            enabled = NEGATIVE.search(following) is None
        result.append((match.lastgroup, enabled))
    return reversed(result)


def add_note(notes, message, text=""):
    excerpt = " ".join(text.split())
    note = f"{message} — {excerpt[:175]}" if excerpt else message
    if note not in notes and len(notes) < 24:
        notes.append(note)


def find_title(text):
    for pattern in SITE_WITH_NAME:
        match = pattern.search(text)
        if match:
            return match.group(1).strip()
    return ""


def add_content(page, text, notes, *, allow_items=True):
    if not text:
        return
    title, separator, body = text.partition("|") if allow_items else (text, "", "")
    if not separator:
        content = "\n".join(filter(None, (page["body"], title.strip())))
        page["body"] = content[:1500]
        if len(content) > 1500:
            add_note(notes, "페이지 본문 1,500자를 넘는 내용은 원문에서 확인해 주세요", content[1500:])
        return
    title, body = title.strip(), body.strip()
    if not title or len(page["items"]) == 12:
        add_note(notes, "항목 제목 또는 12개 항목 한도를 확인해 주세요", text)
        return
    if len(title) > 120 or len(body) > 800:
        add_note(notes, "항목 제목 120자 또는 본문 800자 제한을 확인해 주세요", text)
    page["items"].append({"title": title[:120], "body": body[:800]})


def analyze(brief):
    plan = {"title": "", "summary": "", "theme": "calm", "pages": [],
            "features": {"search": False, "inquiries": False}, "review": []}
    notes = plan["review"]
    pages = {"home": {"slug": "home", "title": PAGES["home"], "body": "", "items": []}}
    excluded = set()
    specified_summary = False

    def page_for(slug, title=None):
        if slug not in pages:
            pages[slug] = {"slug": slug, "title": (title or PAGES[slug]), "body": "", "items": []}
        return pages[slug]

    def set_page(slug, allowed, title=None):
        if allowed:
            excluded.discard(slug)
            return page_for(slug, title)
        if slug != "home":
            excluded.add(slug)
            if slug == "contact":
                plan["features"]["inquiries"] = False

    def set_feature(name, allowed):
        plan["features"][name] = allowed
        if name == "inquiries" and allowed:
            set_page("contact", True)

    def set_title(value):
        title = " ".join(value.strip("\"'‘’“”「」").split())
        if len(title) > 80:
            add_note(notes, "사이트 이름을 80자로 줄여 주세요", value)
        plan["title"] = title[:80]

    def read_features(text):
        found = list(mentions(FEATURE_MATCH, text))
        for key, enabled in found:
            set_feature(key, enabled)
        faq = FAQ_SEARCH.search(text)
        if faq and ("search", True) in found:
            following = FEATURE_MATCH.search(text, faq.end())
            if not NEGATIVE.search(text[faq.end():following.start() if following else None]):
                set_page("faq", True)
        return found

    for raw in brief.splitlines():
        text = re.sub(r"^\s*(?:[-*•]|\d+[.)])\s+", "", raw).strip()
        if not text:
            continue
        match = LABEL.match(text)
        label, value = (match[1].strip().casefold(), match[2].strip()) if match else ("", "")
        category = next((kind for kind, labels in DIRECTIVES.items() if label in labels), None)
        slug = named_page(label)
        if category == "site":
            set_title(value)
        elif category == "summary":
            specified_summary = True
            plan["summary"] = value[:1500]
            if len(value) > 1500:
                add_note(notes, "소개 1,500자를 넘는 내용은 원문에서 확인해 주세요", value[1500:])
        elif category == "theme":
            selected = theme_choice(value)
            if selected:
                plan["theme"] = selected
            else:
                add_note(notes, "요청한 분위기를 구성안에서 확인해 주세요", value)
        elif category == "pages":
            if NEGATIVE.search(value):
                for key, enabled in mentions(PAGE_MATCH, value):
                    set_page(key, enabled)
            for part in LIST_SPLIT.split(value):
                if not part:
                    continue
                exact = named_page(part)
                if exact and not NEGATIVE.search(value):
                    set_page(exact, True, page_label(exact, part))
                elif not exact and not (NEGATIVE.search(part) and PAGE_MATCH.search(part)):
                    add_note(notes, "지원하는 유형으로 확인할 페이지", part)
        elif category == "features":
            read_features(value)
            for part in LIST_SPLIT.split(value):
                if not part:
                    continue
                if UNSUPPORTED.search(part) or not FEATURE_MATCH.search(part):
                    add_note(notes, "지원 범위에서 확인할 기능", part)
        elif slug:
            page = set_page(slug, True, page_label(slug, label))
            add_content(page, value, notes)
        elif match:
            add_note(notes, "내용을 구성안의 해당 페이지나 기능에 배치해 주세요", text)
        else:
            for sentence in re.split(r"(?<=[.!?。])\s+|;\s*", text):
                body_request = BODY_REQUEST.match(sentence)
                target = named_page(body_request[1]) if body_request else None
                if target:
                    page = set_page(target, True)
                    add_content(page, body_request[2], notes, allow_items=False)
                    continue
                extracted_title = find_title(sentence)
                if extracted_title:
                    set_title(extracted_title)
                selected = theme_choice(sentence)
                if selected:
                    plan["theme"] = selected
                requested_features = read_features(sentence)
                page_intent = bool(re.search(r"페이지|화면|섹션|넣|포함|구성|추가|있어야|있으면|볼 수|보여|표시", sentence))
                requested_pages = list(mentions(PAGE_MATCH, sentence)) if page_intent else []
                for key, enabled in requested_pages:
                    set_page(key, enabled)
                if UNSUPPORTED.search(sentence):
                    add_note(notes, "지원 범위에서 확인할 요구사항", sentence)
                elif (not requested_features and not requested_pages and not selected and not extracted_title):
                    if not specified_summary and not plan["summary"] and re.search(r"입니다|안내하|소개하|위한", sentence):
                        plan["summary"] = sentence[:1500]
                    else:
                        add_note(notes, "사용할 페이지와 표시할 내용을 확인해 주세요", sentence)
                elif re.search(r"\d|요일|운영 시간|주소|원(?:부터|입니다)|가격", sentence):
                    add_note(notes, "운영 시간·주소 등 구체적 내용은 해당 페이지에서 확인해 주세요", sentence)

    if not plan["title"]:
        plan["title"] = "새 웹사이트"
        add_note(notes, "사이트 이름을 확인해 주세요.")
    if not plan["summary"]:
        add_note(notes, "사이트 소개 문구를 입력해 주세요.")
    if plan["summary"] and "about" in pages and not pages["about"]["body"] and not pages["about"]["items"]:
        pages["about"]["body"] = plan["summary"]
    plan["pages"] = [page for key, page in pages.items() if key not in excluded]
    for page in plan["pages"]:
        if page["slug"] != "home" and not page["body"] and not page["items"] and (
            page["slug"] != "contact" or not plan["features"]["inquiries"]
        ):
            add_note(notes, f"{page['title']} 페이지에 표시할 내용을 확인해 주세요.")
    return plan_value(plan)
