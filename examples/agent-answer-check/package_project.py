"""배포 목록의 답변 변경 검증기 파일과 OpenCode Skill 실행기를 ZIP으로 묶는다."""

import argparse
import sys
from pathlib import Path, PurePosixPath

from generate_for_agent import OUTPUT_NAME, ROOT, publish_zip


FOLDER = "agent-answer-check"
if not (ROOT / "project_skill_package.py").is_file():
    sys.path.insert(0, str(ROOT.parent / "agent-project-kit"))
from project_skill_package import agent_entries


def package(destination):
    if destination.suffix.lower() != ".zip":
        raise ValueError("출력 파일은 .zip 확장자여야 합니다.")
    contents = agent_entries(FOLDER, OUTPUT_NAME)
    for name in (ROOT / "release-files.txt").read_text(encoding="utf-8").splitlines():
        path = PurePosixPath(name)
        if not path.parts or path.is_absolute() or "\\" in name or ".." in path.parts or path.as_posix() != name:
            raise ValueError(f"허용되지 않은 배포 경로입니다. {name}")
        if name in contents:
            raise ValueError(f"배포 경로가 중복되었습니다. {name}")
        source = (ROOT / name).resolve(strict=True)
        if not source.is_relative_to(ROOT) or not source.is_file():
            raise ValueError(f"배포 파일을 확인하세요. {name}")
        contents[name] = source.read_bytes()
    publish_zip(destination, [(f"{FOLDER}/{name}", data) for name, data in sorted(contents.items())])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    try:
        destination = parser.parse_args().output.resolve()
        package(destination)
    except (OSError, ValueError) as error:
        parser.exit(1, f"ZIP을 만들지 못했습니다. {error}\n")
    print(f"배포 ZIP을 저장했습니다. {destination}")
