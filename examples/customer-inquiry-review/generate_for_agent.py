"""로컬 문의 CSV에서 독립 검토 프로젝트 ZIP을 만든다."""

import argparse
import json
from pathlib import Path

from inquiry_csv import load_inquiries
from zip_files import ROOT, publish_zip, read_release_files


OUTPUT_NAME = "customer-inquiry-review.zip"


def generate(source):
    review = load_inquiries(source)
    entries = {name.removeprefix("result/"): data for name, data in read_release_files("result/").items()}
    if not {"run.py", "start.cmd", "web/index.html"} <= entries.keys():
        raise ValueError("동봉된 검토 화면과 실행 파일을 확인하세요.")
    entries["review-data.json"] = json.dumps(review, ensure_ascii=False, indent=2).encode("utf-8") + b"\n"

    directory = ROOT / "output"
    directory.mkdir(exist_ok=True)
    if directory.resolve() != directory:
        raise ValueError("템플릿 안의 실제 output 폴더를 사용하세요.")
    result = directory / OUTPUT_NAME
    publish_zip(result, entries)
    return result, len(review["inquiries"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", nargs="?", type=Path, default=ROOT / "sample-inquiries.csv")
    try:
        output, rows = generate(parser.parse_args().source)
    except UnicodeDecodeError:
        parser.exit(1, "CSV를 유효한 UTF-8로 저장하세요.\n")
    except ValueError as error:
        parser.exit(1, f"검토 프로젝트를 만들지 못했습니다. {error}\n")
    except OSError:
        parser.exit(1, "CSV와 동봉 파일을 읽을 수 있는지, output 폴더에 저장할 수 있는지 확인하세요.\n")
    print(f"rows={rows}")
    print(f"output={output}")


if __name__ == "__main__":
    main()
