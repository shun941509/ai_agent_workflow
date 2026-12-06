"""Render the requested brief with the same parser and ZIP exporter as the maker."""
import argparse
from pathlib import Path
from tempfile import TemporaryDirectory

from server.analyzer import SAMPLE_BRIEF, analyze
from server.exporter import build_site_zip
from server.model import BRIEF_LIMIT, RequestError, brief_value

ROOT = Path(__file__).resolve().parent
DESTINATION = ROOT / "output" / "generated-website.zip"


def generate(source: Path | None = None, destination: Path = DESTINATION) -> Path:
    brief = SAMPLE_BRIEF
    if source is not None:
        if source.suffix.lower() not in {".txt", ".md"} or not source.is_file():
            raise RequestError(400, "UTF-8 형식의 요구사항 .txt 또는 .md 파일을 지정하세요.")
        with source.open("rb") as file:
            brief = file.read(BRIEF_LIMIT * 4 + 4).decode("utf-8-sig")
    plan = analyze(brief_value({"brief": brief}))
    archive = build_site_zip(plan)
    if destination.parent.resolve() != destination.parent:
        raise OSError("결과 폴더가 다른 위치로 연결되어 있습니다.")
    destination.parent.mkdir(exist_ok=True)
    with TemporaryDirectory(prefix=".agent-", dir=destination.parent) as folder:
        staged = Path(folder) / destination.name
        staged.write_bytes(archive)
        staged.replace(destination)
    return destination


def main() -> None:
    parser = argparse.ArgumentParser(description="OpenCode 웹사이트 Skill용 실행 파일")
    parser.add_argument("input", nargs="?", type=Path)
    args = parser.parse_args()
    try:
        result = generate(args.input)
    except UnicodeError:
        parser.exit(1, "요구사항 파일을 UTF-8 형식으로 저장하세요.\n")
    except RequestError as error:
        parser.exit(1, f"{error}\n")
    except OSError:
        parser.exit(1, "요구사항을 읽거나 웹사이트 ZIP을 저장할 수 없습니다.\n")
    print(f"output={result}")


if __name__ == "__main__":
    main()
