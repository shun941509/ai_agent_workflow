"""확인한 구성안을 실제 사이트 또는 미리보기 HTML로 렌더링한다."""
from html import escape
from urllib.parse import urlencode


def page_url(base, slug):
    return escape(base + "?" + urlencode({"page": slug}), quote=True)


def paragraph(value):
    return f'<p class="copy">{escape(value)}</p>' if value else ""


def results(plan, query, base):
    heading = "<h1>사이트 검색</h1>"
    if not query:
        return heading + '<p class="copy">검색할 단어를 입력하세요.</p>'
    needle = query.casefold()
    entries = []
    for page in plan["pages"]:
        url = page_url(base, page["slug"])
        if needle in (page["title"] + " " + page["body"]).casefold():
            entries.append((url, page["title"], "", page["body"]))
        for item in page["items"]:
            if needle in (item["title"] + " " + item["body"]).casefold():
                entries.append((url, item["title"], page["title"], item["body"]))
    if not entries:
        return heading + f'<p class="copy">‘{escape(query)}’에 맞는 내용이 없습니다.</p>'
    rows = []
    for url, title, source, body in entries:
        location = f'<p class="result-source">{escape(source)}</p>' if source else ""
        rows.append(f'<li>{location}<h2><a href="{url}">{escape(title)}</a></h2>{paragraph(body)}</li>')
    return heading + f'<p class="copy">‘{escape(query)}’ 검색 결과 {len(rows)}건</p><ul class="results">{"".join(rows)}</ul>'


def page_items(page):
    if not page["items"]:
        return ""
    if page["slug"] == "faq":
        entries = [
            f'<details><summary>{escape(item["title"])}</summary>{paragraph(item["body"])}</details>'
            for item in page["items"]
        ]
        return f'<section class="faq" aria-label="자주 묻는 질문">{"".join(entries)}</section>'
    entries = [
        f'<li><article><h2>{escape(item["title"])}</h2>{paragraph(item["body"])}</article></li>'
        for item in page["items"]
    ]
    return f'<ul class="entries">{"".join(entries)}</ul>'


def inquiry_form(preview, notice="", form_values=None):
    values = form_values or {}
    state = " disabled" if preview else ""
    feedback = (
        '<p class="note">미리보기입니다. 다운로드한 사이트에서 문의를 접수할 수 있습니다.</p>'
        if preview else ""
    )
    if notice:
        feedback = f'<p class="note" role="status">{escape(notice)}</p>'
    return f"""<section class="inquiry" aria-labelledby="inquiry-title">
      <h2 id="inquiry-title">문의 접수</h2>
      {feedback}
      <form action="/inquiries" method="post" accept-charset="UTF-8">
        <label>이름<input name="name" autocomplete="name" required{state} value="{escape(values.get("name", ""), quote=True)}"></label>
        <label>연락처 <small>(선택)</small><input name="contact"{state} value="{escape(values.get("contact", ""), quote=True)}"></label>
        <label>문의 내용<textarea name="message" rows="5" required{state}>{escape(values.get("message", ""))}</textarea></label>
        <button class="action" type="submit"{state}>문의 남기기</button>
      </form>
    </section>"""


def home(plan, page, base):
    links = plan["pages"][1:]
    summaries = [
        f'<li><a href="{page_url(base, item["slug"])}">{escape(item["title"])} <b aria-hidden="true">↗</b></a></li>'
        for item in links
    ]
    body = paragraph(page["body"]) if page["body"] != plan["summary"] else ""
    overview = f'<nav aria-label="페이지 바로가기"><ul class="shortcuts">{"".join(summaries)}</ul></nav>' if links else ""
    return f"""<header class="hero">
      <section><h1>{escape(plan["title"])}</h1>{paragraph(plan["summary"])}</section>
      <figure class="hero-art" aria-hidden="true"></figure>
    </header>{body}{overview}{page_items(page)}"""


def render_site(plan, slug="home", base="/", query=None, *, preview=False, notice="", form_values=None):
    page = next((item for item in plan["pages"] if item["slug"] == slug), None)
    active = None if query is not None else slug
    nav = []
    for item in plan["pages"]:
        current = ' aria-current="page"' if item["slug"] == active else ""
        nav.append(f'<a href="{page_url(base, item["slug"])}"{current}>{escape(item["title"])}</a>')
    search = ""
    if plan["features"]["search"]:
        search = f"""<form class="search" action="{escape(base, quote=True)}" method="get" role="search">
          <input type="search" name="q" aria-label="사이트 검색" placeholder="사이트에서 찾기" value="{escape(query or "", quote=True)}">
          <button type="submit">검색</button>
        </form>"""
    if query is not None and plan["features"]["search"]:
        title, content = "사이트 검색", results(plan, query, base)
    elif page is None:
        title = "페이지를 찾을 수 없습니다"
        content = f'<h1>{title}</h1><a href="{page_url(base, "home")}">홈으로 돌아가기</a>'
    elif slug == "home":
        title, content = plan["title"], home(plan, page, base)
    else:
        title = page["title"]
        content = f'<h1>{escape(title)}</h1>{paragraph(page["body"])}{page_items(page)}'
        if slug == "contact" and plan["features"]["inquiries"]:
            content += inquiry_form(preview, notice, form_values)
        if not page["body"] and not page["items"] and not (slug == "contact" and plan["features"]["inquiries"]):
            content += '<p class="copy">등록된 내용이 없습니다.</p>'
    inbox_link = ""
    if not preview and plan["features"]["inquiries"] and any(item["slug"] == "contact" for item in plan["pages"]):
        inbox_link = '<a href="/inquiries">로컬 문의 내역</a>'
    document_title = plan["title"] if title == plan["title"] else title + " · " + plan["title"]
    return shell(document_title, plan["theme"], plan["title"], base, nav, search, content, inbox_link)


def shell(title, theme, name, base, nav, search, content, footer_link=""):
    return f"""<!doctype html>
<html lang="ko" data-palette="{escape(theme, quote=True)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{escape(title)}</title>
  <link rel="stylesheet" href="/site.css">
  <script src="/site.js" defer></script>
</head>
<body>
  <a class="skip" href="#content">본문으로 건너뛰기</a>
  <header class="top">
    <section class="wrap mast">
      <a class="brand" href="{page_url(base, "home")}"><i aria-hidden="true"></i>{escape(name)}</a>
      <button type="button" id="theme" class="theme" aria-label="테마 전환" hidden>다크 모드</button>
    </section>
    <section class="wrap bar">
      <nav aria-label="주 메뉴">{"".join(nav)}</nav>
      {search}
    </section>
  </header>
  <main class="wrap" id="content" tabindex="-1">{content}</main>
  <footer class="wrap site-footer"><strong>{escape(name)}</strong>{footer_link}</footer>
</body>
</html>""".encode("utf-8")


def render_inbox(plan, records, status="", query=""):
    query_box = f"""<form class="search" action="/inquiries" method="get" role="search">
      <input type="search" name="q" aria-label="문의 검색" placeholder="이름 또는 문의 내용" value="{escape(query, quote=True)}">
      <label>처리 상태<select name="status">
        <option value="">전체</option>
        <option value="new"{' selected' if status == 'new' else ''}>미처리</option>
        <option value="done"{' selected' if status == 'done' else ''}>처리 완료</option>
      </select></label><button type="submit">검색</button>
    </form>"""
    items = []
    for item in records:
        ident = item["id"]
        closed = item["status"] == "done"
        items.append(f"""<li><article>
          <header><h2>{escape(item["name"])}</h2><p>{'처리 완료' if closed else '미처리'}</p></header>
          <p><time datetime="{item["created_at"]}">{item["created_at"]}</time></p>
          {paragraph(item["contact"])}
          {paragraph(item["message"])}
          <form action="/inquiries/{ident}/status" method="post">
            <button name="status" value="{'new' if closed else 'done'}">{'미처리로 되돌리기' if closed else '처리 완료로 표시'}</button>
          </form>
          <details class="remove">
            <summary>삭제</summary>
            <form action="/inquiries/{ident}/delete" method="post">
              <p>이 문의를 삭제할까요?</p><button name="confirm" value="delete">삭제 확인</button>
            </form>
          </details>
        </article></li>""")
    empty = '<p class="copy">조건에 맞는 문의가 없습니다.</p>' if not items else ""
    nav = [f'<a href="{page_url("/", page["slug"])}">{escape(page["title"])}</a>' for page in plan["pages"]]
    content = f'<h1>로컬 문의 내역</h1>{query_box}{empty}<ul class="results inbox">{"".join(items)}</ul>'
    return shell("로컬 문의 내역", plan["theme"], plan["title"], "/", nav, "", content)
