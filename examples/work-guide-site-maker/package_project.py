"""release-files.txt에 명시한 제작기 소스만 배포한다."""
import argparse
import sys
from pathlib import Path, PurePosixPath
import tempfile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
FOLDER = "work-guide-site-maker"
if not (ROOT / "project_skill_package.py").is_file():
    sys.path.insert(0, str(ROOT.parent / "agent-project-kit"))
from project_skill_package import agent_entries

AGENT_SKILL = ("work-guide-site", "work-guide-site.zip")


def release_files():
    names = (ROOT / "release-files.txt").read_text(encoding="utf-8").splitlines()
    if len(names) != len(set(names)):
        raise ValueError("배포 목록에 중복 파일이 있습니다.")
    for name in names:
        relative = PurePosixPath(name)
        if not relative.parts or relative.is_absolute() or "\\" in name or ".." in relative.parts:
            raise ValueError(f"허용되지 않은 배포 경로: {name}")
        source = (ROOT / name).resolve(strict=True)
        if not source.is_relative_to(ROOT) or not source.is_file():
            raise ValueError(f"프로젝트 파일을 확인하세요: {name}")
    return sorted(names)


def build(destination):
    if destination.suffix.lower() != ".zip":
        raise ValueError("출력 파일은 .zip 확장자여야 합니다.")
    names = release_files()
    with tempfile.NamedTemporaryFile(dir=destination.parent, delete=False) as temp:
        pending = Path(temp.name)
    try:
        with ZipFile(pending, "w") as archive:
            additions = agent_entries(*AGENT_SKILL)
            for name in sorted((*names, *additions)):
                entry = ZipInfo(f"{FOLDER}/{name}", date_time=(1980, 1, 1, 0, 0, 0))
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                content = additions[name] if name in additions else (ROOT / name).read_bytes()
                archive.writestr(entry, content, compress_type=ZIP_DEFLATED)
        with ZipFile(pending) as archive:
            if archive.testzip() is not None:
                raise ValueError("배포 ZIP의 무결성 검사를 통과하지 못했습니다.")
        pending.replace(destination)
    finally:
        pending.unlink(missing_ok=True)
    return len(names) + len(additions)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, nargs="?", default=ROOT.parent / f"{FOLDER}.zip")
    target = parser.parse_args().output.resolve()
    try:
        count = build(target)
    except (OSError, ValueError) as error:
        parser.exit(1, f"ZIP 생성 실패: {error}\n")
    print(f"{count}개 파일을 저장했습니다. {target}")
