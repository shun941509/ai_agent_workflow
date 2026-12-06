"""명시한 배포 파일로 재현 가능한 ZIP을 만든다."""

from pathlib import Path, PurePosixPath
from tempfile import NamedTemporaryFile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


ROOT = Path(__file__).resolve().parent


def read_release_files(prefix=""):
    entries = {}
    for name in (ROOT / "release-files.txt").read_text(encoding="utf-8").splitlines():
        if not name.startswith(prefix):
            continue
        path = PurePosixPath(name)
        if (not path.parts or path.is_absolute() or "\\" in name or ":" in name
                or ".." in path.parts or path.as_posix() != name or name in entries):
            raise ValueError(f"배포 파일 경로를 확인하세요. {name}")
        source = (ROOT / name).resolve(strict=True)
        if not source.is_relative_to(ROOT) or not source.is_file():
            raise ValueError(f"배포 파일을 확인하세요. {name}")
        entries[name] = source.read_bytes()
    return entries


def publish_zip(destination, entries):
    with NamedTemporaryFile(dir=destination.parent, delete=False) as handle:
        pending = Path(handle.name)
    try:
        with ZipFile(pending, "w") as archive:
            for name, content in sorted(entries.items()):
                archive.writestr(ZipInfo(name), content, compress_type=ZIP_DEFLATED)
        pending.replace(destination)
    finally:
        pending.unlink(missing_ok=True)
