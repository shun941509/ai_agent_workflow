"""Create a new runnable task ledger using a sample or a JSON task list."""

import argparse
import json
from pathlib import Path
import sqlite3
import tempfile
from zipfile import ZIP_DEFLATED, ZipFile

from package_project import RELEASE_FILES, ROOT
from server import database
from server.model import RequestError, task_values

RESULT = "development-task-ledger.zip"
RUN_FILES = ("run.py", "start.cmd", "config.ini")
PRODUCT_README = """# 개발 작업 대장

Python 3.11 이상이 설치된 Windows에서 `start.cmd`를 열고 브라우저에서
`http://127.0.0.1:8765`로 접속하세요. 작업 등록, 상태 변경, 검색을 할 수 있습니다.
저장 위치는 이 폴더의 `data/tasks.sqlite3`입니다.
"""


def input_tasks(path):
    if path.suffix.lower() != ".json" or not path.is_file():
        raise ValueError("작업 목록 JSON 파일을 지정하세요.")
    with path.open("rb") as source:
        content = source.read(1_048_577)
    if len(content) > 1_048_576:
        raise ValueError("작업 목록은 1 MiB 이하여야 합니다.")
    data = json.loads(content.decode("utf-8-sig"))
    if not isinstance(data, list) or len(data) > 1000:
        raise ValueError("작업을 최대 1,000개의 JSON 배열로 입력하세요.")
    return [task_values(item, creating=True) for item in data]


def generate(path=None):
    tasks = None if path is None else input_tasks(path)
    output = ROOT / "output"
    if output.resolve() != output:
        raise ValueError("템플릿 안의 일반 output 폴더를 사용하세요.")
    output.mkdir(exist_ok=True)
    destination = output / RESULT
    with tempfile.TemporaryDirectory(dir=output) as staging:
        scratch = Path(staging)
        db = scratch / "tasks.sqlite3"
        database.initialize(db)
        if tasks is not None:
            with database.connection(db, write=True) as connection:
                connection.execute("DELETE FROM tasks")
            for task in tasks:
                database.create_task(db, task)
        archive = scratch / RESULT
        with ZipFile(archive, "w", compression=ZIP_DEFLATED) as package:
            package.writestr("README.md", PRODUCT_README)
            for name in RELEASE_FILES:
                if name in RUN_FILES or name.startswith(("server/", "web/")):
                    package.write(ROOT / name, name)
            package.write(db, "data/tasks.sqlite3")
        archive.replace(destination)
    return destination


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", nargs="?", type=Path)
    args = parser.parse_args()
    try:
        print(f"output={generate(args.input)}")
    except (RequestError, ValueError, OSError, sqlite3.Error) as error:
        parser.exit(1, f"작업 대장을 만들 수 없습니다. {error}\n")
