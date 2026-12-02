"""Validate a work guide and render the saved reader view."""
from datetime import date
from html import escape
import re
from unicodedata import normalize
from urllib.parse import urlsplit


IDENTIFIER = re.compile(r"[a-z][a-z0-9-]{0,39}")
INLINE = re.compile(r"\[([^]\n]+)\]\(([^)\n]+)\)|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|`([^`\n]+)`")
LIST_ITEM = re.compile(r"^([-*]|[0-9]+\.)\s+(.+)$")


def text(value, name, limit, required=False):
    if not isinstance(value, str):
        raise ValueError(f"{name}에 글을 입력하세요.")
    value = value.strip()
    if len(value) > limit or (required and not value):
        raise ValueError(f"{name}에 {'1~' if required else '최대 '}{limit:,}자를 입력하세요.")
    return value


def link_target(href):
    if re.fullmatch(r"#[a-z][a-z0-9-]*", href):
        return href
    parsed = urlsplit(href)
    if (parsed.scheme not in {"https", "http"} or not parsed.hostname or parsed.username is not None
            or re.search(r"[\s\\<>\x00-\x1f]", href)):
        raise ValueError("링크는 http://, https:// 또는 단원 앵커(#...)로 입력하세요.")
    return href


def inline(value):
    parts = []
    end = 0
    for match in INLINE.finditer(value):
        parts.append(escape(value[end:match.start()]))
        label, href, strong, emphasis, code = match.groups()
        if href is not None:
            parts.append(f'<a href="{escape(link_target(href), quote=True)}">{escape(label)}</a>')
        elif strong is not None:
            parts.append(f"<strong>{escape(strong)}</strong>")
        elif emphasis is not None:
            parts.append(f"<em>{escape(emphasis)}</em>")
        else:
            parts.append(f"<code>{escape(code)}</code>")
        end = match.end()
    parts.append(escape(value[end:]))
    return "".join(parts)


def markdown(body):
    parts = []
    paragraph = []
    items = []
    list_type = None

    def flush_paragraph():
        if paragraph:
            parts.append(f"<p>{inline(' '.join(paragraph))}</p>")
            paragraph.clear()

    def flush_list():
        if items:
            content = "".join(f"<li>{inline(item)}</li>" for item in items)
            parts.append(f"<{list_type}>{content}</{list_type}>")
            items.clear()

    for raw in body.splitlines():
        line = raw.strip()
        heading = re.match(r"^#{1,6}\s+(.+)$", line)
        item = LIST_ITEM.match(line)
        if item:
            flush_paragraph()
            kind = "ol" if item[1][0].isdigit() else "ul"
            if kind != list_type:
                flush_list()
            list_type = kind
            items.append(item[2])
        else:
            flush_list()
            if not line or heading:
                flush_paragraph()
            if heading:
                parts.append(f"<h3>{inline(heading[1])}</h3>")
            elif line:
                paragraph.append(line)
    flush_paragraph()
    flush_list()
    return "\n".join(parts)


def validate(guide):
    if not isinstance(guide, dict):
        raise ValueError("가이드 내용을 확인하세요.")
    result = {
        "title": text(guide.get("title"), "가이드 제목", 100, True),
        "summary": text(guide.get("summary", ""), "소개", 2000),
        "department": text(guide.get("department", ""), "담당 부서", 100),
        "updated": text(guide.get("updated", ""), "최종 갱신일", 10),
        "exceptions": text(guide.get("exceptions", ""), "상황별 처리 기준", 6000),
    }
    if result["updated"]:
        try:
            parsed = date.fromisoformat(result["updated"])
            if parsed.isoformat() != result["updated"]:
                raise ValueError()
        except ValueError as error:
            raise ValueError("최종 갱신일은 YYYY-MM-DD로 입력하세요.") from error
    for key in ("summary", "exceptions"):
        markdown(result[key])

    ids = {"intro", "exceptions", "checklist"}
    for key, label, max_count in (("chapters", "단원", 40), ("faq", "FAQ", 40), ("checks", "체크 항목", 100)):
        rows = guide.get(key, [])
        if not isinstance(rows, list) or len(rows) > max_count:
            raise ValueError(f"{label}은 최대 {max_count}개까지 저장할 수 있습니다.")
        if key == "chapters" and not rows:
            raise ValueError("단원을 하나 이상 넣으세요.")
        result[key] = []
        for index, row in enumerate(rows, 1):
            if not isinstance(row, dict):
                raise ValueError(f"{label} {index}의 내용을 확인하세요.")
            identifier = row.get("id")
            if not isinstance(identifier, str) or not IDENTIFIER.fullmatch(identifier) or identifier in ids:
                raise ValueError(f"{label} {index}의 식별자가 올바르지 않습니다.")
            ids.add(identifier)
            if key == "checks":
                result[key].append({"id": identifier, "text": text(row.get("text"), f"{label} {index}", 200, True)})
            else:
                title = text(row.get("title"), f"{label} {index} 제목", 120, True)
                body = text(row.get("body", ""), f"{label} {index} 본문", 6000)
                markdown(body)
                result[key].append({"id": identifier, "title": title, "body": body})
    return result


def outline(source):
    source = text(source, "가이드 원문", 40000, True).lstrip("\ufeff")
    guide = {"title": "새 업무 가이드", "summary": "", "chapters": [], "checks": [], "faq": []}
    lines = source.splitlines()
    if lines and lines[0].startswith("# "):
        guide["title"] = lines.pop(0)[2:].strip() or guide["title"]
    review = []
    for label, field in (("기한", None), ("담당 부서", "department"), ("연락처", None)):
        match = re.search(rf"^[ \t]*{label}[ \t]*[:：][ \t]*(\S[^\r\n]*)", source, flags=re.MULTILINE)
        if not match:
            review.append(label)
        elif field:
            guide[field] = match[1].strip()
    intro, *chapters = re.split(r"^##[ \t]+([^\r\n]+)$", "\n".join(lines), flags=re.MULTILINE)
    if chapters:
        guide["summary"] = intro.strip()
        for index in range(0, len(chapters), 2):
            guide["chapters"].append({"id": f"chapter-{index // 2 + 1}", "title": chapters[index].strip(), "body": chapters[index + 1].strip()})
    else:
        guide["chapters"].append({"id": "chapter-1", "title": "업무 절차", "body": intro.strip()})
    return {"guide": validate(guide), "review": review}


def normalized(value):
    return normalize("NFC", value).casefold().strip()


def render(guide, checked, query=""):
    title = escape(guide["title"])
    sections = list(guide["chapters"])
    if guide["exceptions"]:
        sections.append({"id": "exceptions", "title": "상황별 처리 기준", "body": guide["exceptions"]})
    toc_sections = list(sections)
    if guide["checks"]:
        toc_sections.append({"id": "checklist", "title": "체크리스트"})
    toc_sections.extend(guide["faq"])
    toc = "".join(f'<li><a href="#{section["id"]}">{escape(section["title"])}</a></li>' for section in toc_sections)
    content = []
    for chapter in guide["chapters"]:
        content.append(section_html(chapter))
    if guide["exceptions"]:
        content.append(f'<section id="exceptions"><h2>상황별 처리 기준</h2>{markdown(guide["exceptions"])}</section>')
    if guide["checks"]:
        checks = []
        for item in guide["checks"]:
            state = " checked" if item["id"] in checked else ""
            checks.append(f'<li><label><input type="checkbox" value="{item["id"]}"{state}> {escape(item["text"])}</label></li>')
        progress = f'{len(checked)}/{len(checks)}'
        content.append(f'<section id="checklist"><header class="section-head"><h2>체크리스트</h2><output id="progress" aria-label="체크리스트 진행 상황">{progress}</output></header><ul class="checks">{"".join(checks)}</ul><p id="check-status" role="status"></p></section>')
    if guide["faq"]:
        content.append('<section aria-labelledby="questions"><h2 id="questions">자주 묻는 질문</h2>' + "".join(section_html(faq, "h3") for faq in guide["faq"]) + "</section>")

    metadata = "".join(f"<li>{label} {escape(guide[key])}</li>" for key, label in (("department", "담당 부서"), ("updated", "최종 갱신일")) if guide[key])
    if metadata:
        metadata = f'<ul class="guide-meta">{metadata}</ul>'
    return f'''<!doctype html>
<html lang="ko" data-astryx-theme="neutral"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title><link rel="icon" type="image/png" href="/favicon.png"><link rel="stylesheet" href="/vendor/astryx-base.css"><link rel="stylesheet" href="/vendor/astryx-neutral.css"><link rel="stylesheet" href="/guide.css"><script src="/reader.js" defer></script></head>
<body><a class="skip" href="#guide-content">본문으로 건너뛰기</a>
<header class="mast"><a href="#intro">업무 가이드</a>
<form method="get" role="search"><label class="sr-only" for="guide-search">가이드 검색</label>
<input id="guide-search" name="q" type="search" maxlength="100" value="{escape(query, quote=True)}" placeholder="가이드 검색"><button type="submit">검색</button></form></header>
<main class="guide-layout" id="guide-content" tabindex="-1"><aside class="guide-toc"><nav aria-label="가이드 목차"><h2>목차</h2><ol>{toc}</ol></nav></aside>
<article class="guide-article"><header class="guide-intro" id="intro"><h1>{title}</h1>{markdown(guide["summary"])}{metadata}</header>
{search_results(guide, [*sections, *guide["faq"]], query)}{"".join(content)}</article></main></body></html>'''


def section_html(section, heading="h2"):
    return f'<section id="{section["id"]}"><{heading}>{escape(section["title"])}</{heading}>{markdown(section["body"])}</section>'


def search_results(guide, sections, query):
    term = normalized(query)
    if not term:
        return ""
    ranked = []
    searchable = [{"id": "intro", "title": guide["title"], "body": guide["summary"]}, *sections]
    for position, section in enumerate(searchable):
        name = normalized(section["title"])
        if term in name or term in normalized(section["body"]):
            rank = 0 if position == 0 and term in name else 1
            ranked.append((rank, position, section))
    results = "".join(f'<li><a href="#{item["id"]}">{escape(item["title"])}</a></li>' for _, _, item in sorted(ranked))
    return f'<section id="search-results" aria-labelledby="results-heading"><h2 id="results-heading">검색 결과</h2><p>검색 결과 {len(ranked)}건</p>{f"<ul>{results}</ul>" if results else "<p>다른 검색어를 입력해 보세요.</p>"}</section>'
