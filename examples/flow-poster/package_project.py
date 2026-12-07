"""포스터 원본, Skill, 바로 열 수 있는 예제를 배포 ZIP으로 묶습니다."""

import argparse
from pathlib import Path, PurePosixPath
import sys

from generate_for_agent import OUTPUT_NAME, ROOT, SAMPLE, load_preset, publish_zip, render_poster

if not (ROOT / "project_skill_package.py").is_file():
    sys.path.insert(0, str(ROOT.parent / "agent-project-kit"))
from project_skill_package import agent_entries


def package(destination, demo=None):
    if destination.suffix.lower() != ".zip":
        raise ValueError("출력 파일은 .zip 확장자여야 합니다.")
    entries = agent_entries("flow-poster", OUTPUT_NAME)
    for name in (ROOT / "release-files.txt").read_text(encoding="utf-8").splitlines():
        path = PurePosixPath(name)
        if (not path.parts or path.is_absolute() or "\\" in name or ":" in name
                or ".." in path.parts or path.as_posix() != name or name in entries):
            raise ValueError(f"배포 파일 경로를 확인하세요. {name}")
        source = (ROOT / name).resolve(strict=True)
        if not source.is_relative_to(ROOT) or not source.is_file():
            raise ValueError(f"배포 파일을 확인하세요. {name}")
        entries[name] = source.read_bytes()
    sample = render_poster(load_preset(SAMPLE))
    entries["poster.html"] = sample
    publish_zip(destination, {f"flow-poster/{name}": content for name, content in entries.items()})
    if demo:
        demo.write_bytes(sample)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--demo", type=Path)
    args = parser.parse_args()
    try:
        package(args.output.resolve(), args.demo)
    except (OSError, ValueError) as error:
        parser.exit(1, f"배포 ZIP을 만들지 못했습니다. {error}\n")
    print("배포 ZIP을 저장했습니다.")
