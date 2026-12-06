"""Build a standalone guide from the bundled sample or a local document."""
import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from guide import outline, validate
from run import ROOT, site_zip


def load_guide(source):
    if source is None:
        sample = json.loads((ROOT / "sample-guide.json").read_text(encoding="utf-8"))
        return validate(sample), []
    if source.suffix.lower() not in {".md", ".txt"} or not source.is_file():
        raise ValueError("읽을 수 있는 UTF-8 Markdown 또는 TXT 파일을 지정하세요.")
    limit = 4 * 40000 + 3
    with source.open("rb") as document:
        raw = document.read(limit + 1)
    if len(raw) > limit or b"\0" in raw:
        raise ValueError("가이드 원문은 읽을 수 있는 UTF-8 텍스트 40,000자 이내여야 합니다.")
    draft = outline(raw.decode("utf-8-sig"))
    return draft["guide"], draft["review"]


def generate(source):
    guide, review = load_guide(source)
    payload = site_zip(guide)
    directory = ROOT / "output"
    directory.mkdir(exist_ok=True)
    if directory.resolve() != directory:
        raise ValueError("템플릿 안의 실제 output 폴더를 사용하세요.")
    output = directory / "work-guide-site.zip"
    with TemporaryDirectory(dir=directory) as temp:
        temporary = Path(temp) / output.name
        temporary.write_bytes(payload)
        temporary.replace(output)
    return output, review


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", nargs="?", type=Path)
    args = parser.parse_args()
    try:
        output, review = generate(args.source)
    except UnicodeDecodeError:
        parser.exit(1, "가이드 원문을 UTF-8 형식으로 저장하세요.\n")
    except ValueError as error:
        parser.exit(1, str(error) + "\n")
    except OSError:
        parser.exit(1, "원문과 output 폴더의 접근 권한을 확인하세요.\n")
    if review:
        print("review=" + ", ".join(review))
    print(f"output={output}")


if __name__ == "__main__":
    main()
