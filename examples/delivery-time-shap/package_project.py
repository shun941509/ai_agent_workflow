"""Package the local delivery-time explanation Agent and its pinned offline wheels."""

import argparse
from hashlib import file_digest
from pathlib import Path
import re

from zip_files import ROOT, publish_zip, read_release_files


PROJECT = "delivery-time-shap"


def wheel_entries(directory):
    pins = {}
    for line in (ROOT / "requirements.lock").read_text(encoding="utf-8").splitlines():
        match = re.fullmatch(r"([a-z0-9_-]+)==([0-9.]+) --hash=sha256:([a-f0-9]{64})", line)
        if not match or match[3] in pins:
            raise ValueError("requirements.lock의 패키지 고정을 확인하세요.")
        pins[match[3]] = match[1].replace("-", "_") + "-" + match[2] + "-"

    entries = {}
    for wheel in sorted(directory.glob("*.whl")):
        if wheel.resolve().parent != directory or not wheel.is_file():
            raise ValueError(f"동봉할 패키지 경로를 확인하세요. {wheel.name}")
        with wheel.open("rb") as stream:
            digest = file_digest(stream, "sha256").hexdigest()
        prefix = pins.get(digest)
        if prefix is None or not wheel.name.startswith(prefix):
            raise ValueError(f"패키지가 잠금 파일과 일치하지 않습니다. {wheel.name}")
        entries["wheels/" + wheel.name] = wheel.read_bytes()
        del pins[digest]

    if pins:
        raise ValueError("잠금 파일에 있는 패키지가 모두 필요합니다. " + ", ".join(pins.values()))
    return entries


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--wheelhouse", type=Path, default=ROOT / "wheels")
    specification = parser.parse_args()
    try:
        if specification.output.suffix.lower() != ".zip":
            raise ValueError("출력 파일에는 .zip 확장자를 사용하세요.")
        entries = read_release_files() | wheel_entries(specification.wheelhouse.resolve())
        publish_zip(specification.output.resolve(), {f"{PROJECT}/{name}": content for name, content in entries.items()})
    except (OSError, ValueError) as error:
        parser.exit(1, f"배포 ZIP을 만들지 못했습니다. {error}\n")
    print("배포 ZIP을 저장했습니다.")
