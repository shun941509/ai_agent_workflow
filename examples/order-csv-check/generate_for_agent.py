"""로컬 주문 CSV를 검사해 결과 ZIP을 만든다."""

import argparse
from pathlib import Path

from order_csv import validate_orders
from report import render_errors, render_report
from zip_files import ROOT, publish_zip


OUTPUT_NAME = "order-csv-check.zip"


def generate(source):
    result = validate_orders(source)
    ready = not result.issues
    entries = {
        "report.html": render_report(source.name, result.row_count, result.issues, ready),
        "errors.csv": render_errors(result.issues),
    }
    if ready:
        entries["checked-orders.csv"] = result.source

    directory = ROOT / "output"
    directory.mkdir(exist_ok=True)
    if directory.resolve() != directory:
        raise ValueError("템플릿 안의 실제 output 폴더를 사용하세요.")
    output = directory / OUTPUT_NAME
    publish_zip(output, entries)
    return output, result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", nargs="?", type=Path, default=ROOT / "sample-orders.csv")
    try:
        output, result = generate(parser.parse_args().source)
    except UnicodeDecodeError:
        parser.exit(1, "CSV를 유효한 UTF-8로 저장하세요.\n")
    except (ValueError, OSError) as error:
        parser.exit(1, f"검수 결과를 만들지 못했습니다. {error}\n")
    print(f"rows={result.row_count}")
    print(f"output={output}")


if __name__ == "__main__":
    main()
