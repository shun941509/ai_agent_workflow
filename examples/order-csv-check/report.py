"""주문 CSV 검수 결과를 오프라인 HTML과 오류 CSV로 표시한다."""

import csv
from html import escape
from io import StringIO
from pathlib import Path


TITLE = "대시보드에 넣기 전 주문 CSV 검수하기"
COLUMNS = (
    ("line", "원본 행"),
    ("order_id", "주문번호"),
    ("field", "항목"),
    ("value", "값"),
    ("reason", "오류 사유"),
)
STYLE = Path(__file__).with_name("report.css")


def _spreadsheet_cell(value):
    text = str(value)
    if text.startswith(("\t", "\r", "\n")) or text.lstrip().startswith(("=", "+", "-", "@", "＝", "＋", "－", "＠")):
        return "'" + text
    return text


def render_errors(issues):
    stream = StringIO(newline="")
    writer = csv.writer(stream)
    writer.writerow([label for _, label in COLUMNS])
    for issue in issues:
        writer.writerow([_spreadsheet_cell(issue[key]) for key, _ in COLUMNS])
    return stream.getvalue().encode("utf-8-sig")


def _issue_row(issue):
    cells = []
    for key, _ in COLUMNS:
        value = str(issue[key])
        if key == "line":
            cells.append(f'<th scope="row">{escape(value)}</th>')
        elif key == "value" and not value.strip():
            cells.append('<td class="empty">비어 있음</td>')
        elif key == "order_id" and not value.strip():
            cells.append('<td class="empty">없음</td>')
        else:
            cells.append(f"<td>{escape(value)}</td>")
    return "<tr>" + "".join(cells) + "</tr>"


def _issue_table(issues):
    headings = "".join(f'<th scope="col">{label}</th>' for _, label in COLUMNS)
    rows = "".join(_issue_row(issue) for issue in issues)
    return f'''<section class="issue-panel" aria-labelledby="errors-title">
  <header class="panel-header">
    <h2 id="errors-title">발견한 오류</h2>
    <p>CSV 머리글을 1행으로 세고, 여러 줄로 이어진 주문은 시작 줄을 표시합니다.</p>
  </header>
  <section class="table-scroll" tabindex="0" aria-label="오류 표">
    <table aria-labelledby="errors-title">
      <thead><tr>{headings}</tr></thead>
      <tbody>{rows}</tbody>
    </table>
  </section>
</section>'''


def render_report(filename, row_count, issues, ready):
    affected_rows = len({issue["line"] for issue in issues})
    if ready:
        state = "pass"
        status = "검수 통과"
        message = "통과한 CSV를 웹 대시보드 사이트 제작기의 가져올 CSV에서 선택하세요."
        download = '<a class="action" href="checked-orders.csv" download>검수 통과 CSV 내려받기</a>'
        details = ""
    else:
        state = "fail"
        status = "오류 수정 필요"
        message = "아래 행 번호를 원본 CSV에서 찾아 수정한 뒤 다시 검사하세요."
        download = '<a class="action" href="errors.csv" download>오류 CSV 내려받기</a>'
        details = _issue_table(issues)

    css = STYLE.read_text(encoding="utf-8")
    return f'''<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{TITLE}</title>
  <style>{css}</style>
</head>
<body>
  <header class="banner">
    <section class="frame" aria-labelledby="report-title">
      <h1 id="report-title">{TITLE}</h1>
      <p class="source">원본 CSV <strong>{escape(filename)}</strong></p>
    </section>
  </header>
  <main class="frame" data-state="{state}">
    <section class="summary" aria-labelledby="status-title">
      <header class="summary-header">
        <h2 id="status-title">{status}</h2>
        <p>{message}</p>
      </header>
      <dl class="metrics" aria-label="검수 요약">
        <dt>검사 행</dt><dd>{row_count:,}</dd>
        <dt>오류 행</dt><dd>{affected_rows:,}</dd>
        <dt>오류 건</dt><dd>{len(issues):,}</dd>
      </dl>
      {download}
    </section>
    {details}
  </main>
</body>
</html>'''.encode("utf-8")
