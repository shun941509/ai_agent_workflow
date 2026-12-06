"""로컬 JSON 답변 두 벌을 검사하고 보고서 ZIP을 만든다."""

import argparse
import csv
from collections import Counter
from html import escape
from io import StringIO
from pathlib import Path
from tempfile import NamedTemporaryFile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from answer_check import SIDE_LABELS, STATUS_LABELS, TRANSITIONS, evaluate, load_cases


ROOT = Path(__file__).resolve().parent
OUTPUT_NAME = "agent-answer-check.zip"


def report_side(side, result):
    state, checks = result[side]
    rows = []
    for check in checks:
        message = check["reason"] or "기준 충족"
        field = f' · <code>{escape(check["field"])}</code>' if check["field"] else ""
        rows.append(f'''<li><p><strong>{escape(check["rule"])}</strong>{field}</p>
<p>{escape(message)}</p><dl><dt>기대</dt><dd>{escape(check["expected"])}</dd>
<dt>실제</dt><dd>{escape(check["actual"])}</dd></dl></li>''')
    return f'''<section class="version" data-state="{state}"><h3>{SIDE_LABELS[side]} <span>{STATUS_LABELS[state]}</span></h3>
<ul>{''.join(rows)}</ul></section>'''


def render_report(results):
    counts = Counter(result["transition"][0] for result in results)
    summary = "".join(f'<dt>{label}</dt><dd data-state="{state}">{counts[state]}</dd>'
                      for state, label in (*TRANSITIONS.values(), ("missing", "미검사")))
    overview = []
    details = []
    for index, result in enumerate(results, start=1):
        state, label = result["transition"]
        question = escape(result["question"])
        case_id = escape(result["id"])
        overview.append(f'''<tr><th scope="row"><a href="#case-{index}">{question}</a></th>
<td>{STATUS_LABELS[result["baseline"][0]]}</td><td>{STATUS_LABELS[result["candidate"][0]]}</td>
<td data-state="{state}">{label}</td></tr>''')
        details.append(f'''<details id="case-{index}" open>
<summary>{question} <span data-state="{state}">{label}</span></summary>
<section class="case"><p class="id">사례 ID <code>{case_id}</code></p>
<section class="versions" aria-label="두 답변의 검사 결과">
{report_side("baseline", result)}{report_side("candidate", result)}</section></section></details>''')
    style = (ROOT / "report.css").read_text(encoding="utf-8")
    return f'''<!doctype html>
<html lang="ko">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Agent 답변 변경 검증기</title><style>{style}</style></head>
<body><main>
<header><h1>Agent 답변 변경 검증기</h1>
<p>저장된 두 답변에 같은 규칙을 적용했습니다. 질문을 선택하면 기대값과 실제값을 대조할 수 있습니다.</p>
<a class="export" href="failures.csv" download>실패·미검사 CSV 내려받기</a></header>
<section class="overview" aria-labelledby="overview"><h2 id="overview">사례별 판정 <small>{len(results)}건</small></h2>
<dl class="totals" aria-label="판정별 사례 수">{summary}</dl>
<section class="table" aria-label="사례 비교표" tabindex="0"><table aria-labelledby="overview">
<thead><tr><th scope="col">질문</th><th scope="col">기준판</th><th scope="col">후보판</th><th scope="col">변경 판단</th></tr></thead>
<tbody>{''.join(overview)}</tbody></table></section></section>
<section class="cases" aria-labelledby="details"><h2 id="details">규칙별 근거</h2>{''.join(details)}</section>
</main></body></html>'''


def spreadsheet_cell(value):
    if value.startswith(("\t", "\r", "\n")) or value.lstrip().startswith(("=", "+", "-", "@", "＝", "＋", "－", "＠")):
        return "'" + value
    return value


def render_failures(results):
    stream = StringIO(newline="")
    writer = csv.writer(stream)
    writer.writerow(["사례 ID", "질문", "변경 판단", "버전", "판정", "규칙", "항목", "기대값", "실제값", "이유"])
    for result in results:
        for side, label in SIDE_LABELS.items():
            status, checks = result[side]
            for check in checks:
                if check["reason"]:
                    values = (result["id"], result["question"], result["transition"][1], label, STATUS_LABELS[status],
                              check["rule"], check["field"], check["expected"], check["actual"], check["reason"])
                    writer.writerow([spreadsheet_cell(value) for value in values])
    return stream.getvalue().encode("utf-8-sig")


def archive_write(archive, name, data):
    archive.writestr(ZipInfo(name), data, compress_type=ZIP_DEFLATED)


def publish_zip(destination, contents):
    with NamedTemporaryFile(dir=destination.parent, delete=False) as handle:
        pending = Path(handle.name)
    try:
        with ZipFile(pending, "w") as archive:
            for name, data in contents:
                archive_write(archive, name, data)
        with ZipFile(pending) as archive:
            if archive.testzip() is not None:
                raise OSError("ZIP 무결성 검사를 통과하지 못했습니다.")
        pending.replace(destination)
    finally:
        pending.unlink(missing_ok=True)


def generate(source):
    results = evaluate(load_cases(source))
    contents = [("report.html", render_report(results).encode("utf-8")), ("failures.csv", render_failures(results))]
    directory = ROOT / "output"
    directory.mkdir(exist_ok=True)
    if directory.resolve() != directory:
        raise ValueError("템플릿 안의 실제 output 폴더를 사용하세요.")
    output = directory / OUTPUT_NAME
    publish_zip(output, contents)
    return output, len(results)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", nargs="?", type=Path, default=ROOT / "sample-cases.json")
    try:
        output, count = generate(parser.parse_args().source)
    except (UnicodeDecodeError, UnicodeEncodeError):
        parser.exit(1, "JSON을 유효한 UTF-8로 저장하세요.\n")
    except RecursionError:
        parser.exit(1, "JSON의 객체와 배열이 너무 깊게 중첩되어 있습니다.\n")
    except ValueError as error:
        parser.exit(1, f"{error}\n")
    except OSError:
        parser.exit(1, "JSON과 output 폴더의 접근 권한을 확인하세요.\n")
    print(f"rows={count}")
    print(f"output={output}")


if __name__ == "__main__":
    main()
