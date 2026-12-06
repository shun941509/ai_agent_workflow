"""Validate the app specification and build its standalone ZIP for the Skill."""
import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from server.exporter import BLUEPRINT, build_project_zip
from server.model import RequestError, project_values

ROOT = Path(__file__).resolve().parent
DESTINATION = ROOT / "output" / "generated-web-app.zip"
# The accepted specification has at most eight fields and short labels.
SPEC_LIMIT = 32 * 1024


def generate(source: Path = BLUEPRINT / "project.json", destination: Path = DESTINATION) -> Path:
    if source.suffix.lower() != ".json" or not source.is_file():
        raise RequestError(400, "웹앱의 이름과 필드를 담은 .json 파일을 지정하세요.")
    with source.open("rb") as file:
        encoded = file.read(SPEC_LIMIT + 1)
    if len(encoded) > SPEC_LIMIT:
        raise RequestError(400, "JSON 설계 파일은 32 KiB 이하로 저장하세요.")
    name, fields = project_values(json.loads(encoded.decode("utf-8-sig")))
    archive = build_project_zip({"name": name, "fields": fields})
    if destination.parent.resolve() != destination.parent:
        raise OSError("결과 폴더가 다른 위치로 연결되어 있습니다.")
    destination.parent.mkdir(exist_ok=True)
    with TemporaryDirectory(prefix=".agent-", dir=destination.parent) as folder:
        staged = Path(folder) / destination.name
        staged.write_bytes(archive)
        staged.replace(destination)
    return destination


def main() -> None:
    parser = argparse.ArgumentParser(description="OpenCode 웹 프로젝트 Skill용 실행 파일")
    parser.add_argument("input", nargs="?", type=Path, default=BLUEPRINT / "project.json")
    args = parser.parse_args()
    try:
        result = generate(args.input)
    except (UnicodeError, json.JSONDecodeError, RecursionError):
        parser.exit(1, "설계 파일이 유효한 UTF-8 JSON인지 확인하세요.\n")
    except RequestError as error:
        parser.exit(1, f"{error}\n")
    except OSError:
        parser.exit(1, "설계를 읽거나 웹앱 ZIP을 저장할 수 없습니다.\n")
    print(f"output={result}")


if __name__ == "__main__":
    main()
