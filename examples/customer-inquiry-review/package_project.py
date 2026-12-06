"""검토 프로젝트 제작기와 동봉 Skill을 ZIP으로 묶는다."""

import argparse
import sys
from pathlib import Path

from generate_for_agent import OUTPUT_NAME
from zip_files import ROOT, publish_zip, read_release_files


PROJECT = "customer-inquiry-review"
if not (ROOT / "project_skill_package.py").is_file():
    sys.path.insert(0, str(ROOT.parent / "agent-project-kit"))
from project_skill_package import agent_entries


def package(output):
    if output.suffix.lower() != ".zip":
        raise ValueError("출력 파일에는 .zip 확장자를 사용하세요.")
    entries = agent_entries(PROJECT, OUTPUT_NAME)
    for name, content in read_release_files().items():
        if name in entries:
            raise ValueError(f"배포 경로가 중복되었습니다. {name}")
        entries[name] = content
    publish_zip(output, {f"{PROJECT}/{name}": content for name, content in entries.items()})


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    try:
        destination = parser.parse_args().output.resolve()
        package(destination)
    except (ValueError, OSError) as error:
        parser.exit(1, f"배포 ZIP을 만들지 못했습니다. {error}\n")
    print(f"배포 ZIP을 저장했습니다. {destination}")
