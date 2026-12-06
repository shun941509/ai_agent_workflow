"""배포 목록에 명시한 대시보드 제작기 소스를 ZIP으로 묶는다."""

import argparse
import sys
import tempfile
from pathlib import Path, PurePosixPath
from zipfile import ZipFile

from run import ROOT, archive_write

FOLDER = "web-dashboard-site-maker"
if not (ROOT / "project_skill_package.py").is_file():
    sys.path.insert(0, str(ROOT.parent / "agent-project-kit"))
from project_skill_package import agent_entries

AGENT_SKILL = ("web-dashboard-site", "dashboard-site.zip")


def package(output):
    if output.suffix.lower() != ".zip":
        raise ValueError("출력 파일은 .zip 확장자여야 합니다.")
    names = (ROOT / "release-files.txt").read_text(encoding="utf-8").splitlines()
    if len(names) != len(set(names)):
        raise ValueError("배포 파일 목록에 중복 경로가 있습니다.")
    with tempfile.NamedTemporaryFile(dir=output.parent, delete=False) as handle:
        pending = Path(handle.name)
    try:
        with ZipFile(pending, "w") as archive:
            additions = agent_entries(*AGENT_SKILL)
            for name, data in sorted(additions.items()):
                archive_write(archive, f"{FOLDER}/{name}", data)
            for name in sorted(names):
                path = PurePosixPath(name)
                if not path.parts or path.is_absolute() or "\\" in name or ".." in path.parts:
                    raise ValueError(f"허용되지 않은 배포 경로: {name}")
                source = (ROOT / name).resolve(strict=True)
                if not source.is_relative_to(ROOT) or not source.is_file():
                    raise ValueError(f"배포 파일을 확인하세요: {name}")
                archive_write(archive, f"{FOLDER}/{name}", source.read_bytes())
        with ZipFile(pending) as archive:
            if archive.testzip() is not None:
                raise OSError("제작기 ZIP 무결성 검사를 통과하지 못했습니다.")
        pending.replace(output)
    finally:
        pending.unlink(missing_ok=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, nargs="?", default=ROOT.parent / f"{FOLDER}.zip")
    try:
        destination = parser.parse_args().output.resolve()
        package(destination)
    except (OSError, ValueError) as error:
        parser.exit(1, f"ZIP 생성 실패: {error}\n")
    print(f"제작기 ZIP을 저장했습니다. {destination}")
