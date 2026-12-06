"""Build a standalone dashboard from the bundled sample or a local order CSV."""
import argparse
from pathlib import Path
from tempfile import TemporaryDirectory

from dashboard import DEFAULT_MAPPING, EMPTY_FILTERS, MAX_CSV_BYTES, csv_rows, initial_project, validate_dataset
from run import ROOT, site_zip


ALIASES = {
    "date": {"날짜", "date", "order date", "order_date"},
    "branch": {"매장", "branch", "location"},
    "status": {"주문상태", "주문 상태", "status", "order status", "order_status"},
    "amount": {"주문금액", "주문 금액", "amount", "total", "order amount", "order_amount"},
}


def load_dataset(source):
    if source.suffix.lower() != ".csv" or not source.is_file():
        raise ValueError("읽을 수 있는 UTF-8 CSV 파일을 지정하세요.")
    with source.open("rb") as document:
        raw = document.read(MAX_CSV_BYTES + 1)
    if len(raw) > MAX_CSV_BYTES:
        raise ValueError("CSV는 2MB 이하 파일을 선택하세요.")
    text = raw.decode("utf-8-sig")
    columns, _ = csv_rows(text)
    mapping = {}
    for role, label in DEFAULT_MAPPING.items():
        if label in columns:
            mapping[role] = label
            continue
        options = [column for column in columns if column.casefold() in ALIASES[role]]
        if len(options) != 1:
            raise ValueError(f"'{label}'에 해당하는 열을 하나 지정하세요. 기본 열 이름은 주문일, 지점, 상태, 금액입니다.")
        mapping[role] = options[0]
    return validate_dataset(source.name, text, mapping)


def generate(source):
    project = initial_project()
    if source is not None:
        project.update(title="주문 운영 현황", dataset=load_dataset(source), filters=EMPTY_FILTERS)
    payload = site_zip(project)
    directory = ROOT / "output"
    directory.mkdir(exist_ok=True)
    if directory.resolve() != directory:
        raise ValueError("템플릿 안의 실제 output 폴더를 사용하세요.")
    output = directory / "dashboard-site.zip"
    with TemporaryDirectory(dir=directory) as temp:
        temporary = Path(temp) / output.name
        temporary.write_bytes(payload)
        temporary.replace(output)
    return output, len(project["dataset"]["rows"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", nargs="?", type=Path)
    args = parser.parse_args()
    try:
        output, count = generate(args.source)
    except UnicodeDecodeError:
        parser.exit(1, "CSV를 UTF-8 형식으로 저장하세요.\n")
    except ValueError as error:
        parser.exit(1, str(error) + "\n")
    except OSError:
        parser.exit(1, "CSV와 output 폴더의 접근 권한을 확인하세요.\n")
    print(f"rows={count}")
    print(f"output={output}")


if __name__ == "__main__":
    main()
