"""Optimize local PNG and JPEG copies and save the images and measured report in one ZIP."""

import argparse
import csv
import io
from collections import Counter
from dataclasses import asdict, dataclass
from pathlib import Path

from png_optimizer import optimize_png
from zip_files import ROOT, publish_zip


OUTPUT_NAME = "optimized-images.zip"
MAX_IMAGE_BYTES = 64 * 1024 * 1024
FORMATS = {".png": "PNG", ".jpg": "JPEG", ".jpeg": "JPEG"}


@dataclass
class ImageRecord:
    filename: str
    format: str
    width: int | None = None
    height: int | None = None
    decision: str = "실패"
    before_bytes: int | None = None
    after_bytes: int | None = None
    saved_bytes: int = 0
    saved_percent: str | None = None
    detail: str = ""


def input_files(source):
    if source.absolute().anchor.startswith("\\\\"):
        raise ValueError("이 PC의 드라이브에 저장된 이미지나 폴더를 지정하세요.")
    if source.is_symlink():
        raise ValueError("로컬 파일 또는 폴더를 직접 지정하세요. 심볼릭 링크는 처리하지 않습니다.")
    if source.is_dir():
        files = (item for item in source.iterdir()
                 if item.suffix.lower() in FORMATS and (item.is_file() or item.is_symlink()))
        paths = sorted(files, key=lambda item: (item.name.casefold(), item.name))
        if paths:
            return paths
    elif source.is_file() and source.suffix.lower() in FORMATS:
        return [source]
    raise ValueError("PNG 또는 JPEG 이미지 파일이나 해당 이미지가 들어 있는 폴더를 지정하세요.")


def optimize(path, names):
    record = ImageRecord(path.name, FORMATS[path.suffix.lower()])
    if path.is_symlink() or names[path.name.casefold()] > 1:
        record.decision = "건너뜀"
        record.detail = "심볼릭 링크 또는 Windows에서 같은 이름으로 취급되는 파일입니다."
        return record, None
    try:
        record.before_bytes = path.stat().st_size
        with path.open("rb") as stream:
            data = stream.read(MAX_IMAGE_BYTES + 1)
        if len(data) > MAX_IMAGE_BYTES:
            raise ValueError("이미지는 64 MiB까지 처리할 수 있습니다.")
        record.before_bytes = len(data)
        if record.format == "PNG":
            candidate, record.width, record.height = optimize_png(data)
        else:
            from jpeg_optimizer import optimize_jpeg

            candidate, record.width, record.height = optimize_jpeg(data)
    except (OSError, ValueError) as error:
        record.detail = str(error)
        return record, None

    if len(candidate) >= len(data):
        record.decision = "원본 유지"
        record.after_bytes = len(data)
        record.saved_percent = "0.00"
        record.detail = "용량이 줄지 않았습니다."
        return record, None

    record.decision = "최적화"
    record.after_bytes = len(candidate)
    record.saved_bytes = len(data) - len(candidate)
    record.saved_percent = f"{record.saved_bytes / len(data) * 100:.2f}"
    record.detail = "형식, 해상도 및 픽셀값이 원본과 일치합니다."
    return record, candidate


def csv_cell(value):
    if isinstance(value, str) and (value[:1] in ("\t", "\r", "\n") or value.lstrip()[:1] in ("=", "+", "-", "@")):
        return "'" + value
    return value


def render_report(records):
    stream = io.StringIO(newline="")
    writer = csv.DictWriter(stream, fieldnames=list(ImageRecord.__dataclass_fields__))
    writer.writeheader()
    for record in records:
        writer.writerow({name: csv_cell(value) for name, value in asdict(record).items()})
    return stream.getvalue().encode("utf-8-sig")


def entries(paths, records):
    names = Counter(path.name.casefold() for path in paths)
    for path in paths:
        record, candidate = optimize(path, names)
        records.append(record)
        if candidate is not None:
            yield path.name, candidate
    yield "report.csv", render_report(records)


def generate(source):
    paths = input_files(source)
    directory = ROOT / "output"
    directory.mkdir(exist_ok=True)
    if directory.resolve() != directory:
        raise ValueError("템플릿 안의 실제 output 폴더를 사용하세요.")
    output = directory / OUTPUT_NAME
    records = []
    publish_zip(output, entries(paths, records))
    return output, records


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", nargs="?", type=Path, default=ROOT / "samples")
    try:
        output, records = generate(parser.parse_args().source)
    except (OSError, ValueError) as error:
        parser.exit(1, f"이미지 결과 ZIP을 만들지 못했습니다. {error}\n")

    decisions = Counter(record.decision for record in records)
    saved = sum(record.saved_bytes for record in records)
    print(f"rows={len(records)}")
    print(f"review=최적화 {decisions['최적화']}건, 원본 유지 {decisions['원본 유지']}건, "
          f"건너뜀 {decisions['건너뜀']}건, 실패 {decisions['실패']}건, 절감 {saved}바이트")
    print(f"output={output}")


if __name__ == "__main__":
    main()
