"""주간 CSV 집계의 판본을 저장하고 같은 바이트에서 계산을 재현한다."""

import argparse
import csv
import hashlib
import io
import json
import os
import re
import stat
import tempfile
import zlib
from dataclasses import dataclass
from datetime import date
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZIP_STORED, BadZipFile, ZipFile

from zip_files import publish_zip


ROOT = Path(__file__).resolve().parent
MANIFEST_VERSION = 1
CALCULATION_VERSION = 1
REPORT_MEMBERS = ("input.csv", "rules.json", "report.csv")
SNAPSHOT_MEMBERS = {*REPORT_MEMBERS, "manifest.json"}
INPUT_HEADER = ("날짜", "지점", "수량")
REPORT_HEADER = ("지점", "건수", "수량합계")
COMPARISON_HEADER = ("항목", "판정", "저장SHA256", "실제SHA256", "내용")
SAFE_JSON_INTEGER = (1 << 53) - 1


class UnsupportedVersion(ValueError):
    pass


@dataclass(frozen=True)
class Rules:
    start_date: date
    end_date: date


@dataclass(frozen=True)
class Report:
    rules: Rules
    total_rows: int
    sites: list[tuple[str, int, int]]

    def as_csv(self):
        return csv_bytes(REPORT_HEADER, self.sites)


@dataclass(frozen=True)
class Check:
    item: str
    status: str
    detail: str
    expected: str = ""
    actual: str = ""


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def csv_bytes(header, rows):
    output = io.StringIO(newline="")
    writer = csv.writer(output, lineterminator="\r\n")
    writer.writerow(header)
    writer.writerows(rows)
    return output.getvalue().encode("utf-8-sig")


def json_bytes(value):
    return (json.dumps(value, ensure_ascii=False, sort_keys=True, indent=2) + "\n").encode("utf-8")


def unique_keys(pairs):
    values = {}
    for key, value in pairs:
        if key in values:
            raise ValueError(f"'{key}' 키가 중복됩니다.")
        values[key] = value
    return values


def json_object(raw, label):
    try:
        data = json.loads(raw.decode("utf-8-sig"), object_pairs_hook=unique_keys)
    except (ValueError, RecursionError) as error:
        raise ValueError(f"{label}의 UTF-8 JSON 형식을 확인하세요. {error}") from error
    if not isinstance(data, dict):
        raise ValueError(f"{label}에 JSON 객체를 넣으세요.")
    return data


def require_version(value, supported, label):
    if type(value) is not int or value < 1:
        raise ValueError(f"{label} 버전은 양의 정수여야 합니다.")
    if value != supported:
        raise UnsupportedVersion(f"{label} 버전 {value}을 지원하지 않습니다. 지원 버전은 {supported}입니다.")


def iso_date(value, label):
    if not isinstance(value, str) or not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", value):
        raise ValueError(f"{label}은 YYYY-MM-DD 형식으로 입력하세요.")
    try:
        return date.fromisoformat(value)
    except ValueError as error:
        raise ValueError(f"{label}에 달력에 있는 날짜를 입력하세요.") from error


def parse_rules(raw):
    values = json_object(raw, "집계 규칙")
    require_version(values.get("version"), CALCULATION_VERSION, "계산 규칙")
    if set(values) != {"version", "start_date", "end_date"}:
        raise ValueError("집계 규칙에 version, start_date, end_date를 넣으세요.")
    start = iso_date(values["start_date"], "시작일")
    end = iso_date(values["end_date"], "종료일")
    if start > end:
        raise ValueError("시작일은 종료일과 같거나 더 빨라야 합니다.")
    return Rules(start, end)


def aggregate(raw, rules):
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError as error:
        raise ValueError("원본 CSV를 UTF-8로 저장하세요.") from error
    reader = csv.reader(io.StringIO(text, newline=""), strict=True)
    total_rows = 0
    sites = {}
    line = 1
    try:
        header = [value.strip() for value in next(reader, ())]
        if not all(header) or len(set(header)) != len(header) or not set(INPUT_HEADER).issubset(header):
            raise ValueError("CSV 1행에 고유한 열 이름 날짜, 지점, 수량을 넣으세요.")
        date_col, site_col, quantity_col = (header.index(name) for name in INPUT_HEADER)
        while True:
            line = reader.line_num + 1
            row = next(reader, None)
            if row is None:
                break
            if not row or (len(row) == 1 and not row[0].strip()):
                continue
            if len(row) != len(header):
                raise ValueError(f"CSV {line}행의 열 수가 헤더와 다릅니다.")
            day = iso_date(row[date_col].strip(), f"CSV {line}행의 날짜")
            site = row[site_col].strip()
            text_quantity = row[quantity_col].strip()
            if not site:
                raise ValueError(f"CSV {line}행의 지점을 입력하세요.")
            if not re.fullmatch(r"[+-]?[0-9]+", text_quantity):
                raise ValueError(f"CSV {line}행의 수량은 정수여야 합니다.")
            try:
                quantity = int(text_quantity)
            except ValueError as error:
                raise ValueError(f"CSV {line}행의 수량을 정수로 읽지 못했습니다.") from error
            total_rows += 1
            if rules.start_date <= day <= rules.end_date:
                row_count, total = sites.get(site, (0, 0))
                sites[site] = row_count + 1, total + quantity
    except csv.Error as error:
        raise ValueError(f"CSV {line}행의 인용부호나 열 구분을 확인하세요.") from error
    return Report(rules, total_rows, sorted((site, count, quantity) for site, (count, quantity) in sites.items()))


def local_file(path, suffix):
    if path.suffix.lower() != suffix or path.drive.startswith("\\\\"):
        raise ValueError(f"이 PC에 저장된 {suffix} 파일을 지정하세요.")
    path = path.resolve(strict=True)
    if path.drive.startswith("\\\\") or not path.is_file():
        raise ValueError(f"이 PC에 저장된 {suffix} 파일을 지정하세요.")
    return path


def output_path(name):
    directory = ROOT / "output"
    destination = directory / name
    if not directory.resolve().is_relative_to(ROOT) or destination.is_symlink() or not destination.resolve().is_relative_to(ROOT):
        raise ValueError("출력 경로가 프로젝트 밖을 가리킵니다.")
    directory.mkdir(exist_ok=True)
    return destination


def snapshot_members(raw):
    try:
        with ZipFile(io.BytesIO(raw)) as archive:
            entries = archive.infolist()
            if len(entries) != len(SNAPSHOT_MEMBERS) or {entry.filename for entry in entries} != SNAPSHOT_MEMBERS:
                raise ValueError("저장본 ZIP에 정해진 파일 네 개가 각각 한 번씩 있어야 합니다.")
            for entry in entries:
                kind = stat.S_IFMT(entry.external_attr >> 16)
                if entry.is_dir() or kind not in {0, stat.S_IFREG} or entry.flag_bits & 1 or entry.compress_type not in {ZIP_STORED, ZIP_DEFLATED}:
                    raise ValueError("저장본 ZIP에는 일반 파일과 지원하는 압축 형식만 사용할 수 있습니다.")
            return {entry.filename: archive.read(entry) for entry in entries}
    except (BadZipFile, RuntimeError, EOFError, zlib.error) as error:
        raise ValueError("저장본 ZIP을 읽을 수 없습니다.") from error


def require_existing_snapshot(destination, entries):
    if destination.is_symlink() or not destination.is_file() or snapshot_members(destination.read_bytes()) != entries:
        raise ValueError("같은 ID의 기존 저장본과 내용이 다릅니다. 기존 저장본을 보존했습니다.")


def publish_snapshot(destination, entries):
    if destination.exists():
        require_existing_snapshot(destination, entries)
        return
    # The final name is created exclusively, after the archive is complete.
    with tempfile.TemporaryDirectory(prefix=".snapshot-", dir=destination.parent) as staging:
        ready = Path(staging) / "snapshot.zip"
        publish_zip(ready, entries)
        try:
            if os.name == "nt":
                ready.rename(destination)
            else:
                os.link(ready, destination)
        except FileExistsError:
            require_existing_snapshot(destination, entries)


def manifest_from(raw):
    manifest = json_object(raw, "저장 목록")
    require_version(manifest.get("manifest_version"), MANIFEST_VERSION, "저장 목록")
    expected_keys = {"manifest_version", "calculation_version", "input_filename", "rules_filename", "sha256"}
    hashes = manifest.get("sha256")
    if (set(manifest) != expected_keys or not isinstance(hashes, dict) or set(hashes) != set(REPORT_MEMBERS)
            or any(not isinstance(value, str) or not re.fullmatch(r"[0-9a-f]{64}", value) for value in hashes.values())):
        raise ValueError("저장 목록의 필수 항목 또는 SHA-256 형식을 확인하세요.")
    for name in (manifest["input_filename"], manifest["rules_filename"]):
        if not isinstance(name, str) or not name.strip() or any(mark in name for mark in ("/", "\\", "\x00")):
            raise ValueError("저장 목록의 원본 파일 이름을 확인하세요.")
    return manifest


def preview(value, limit=240):
    return value if len(value) <= limit else f"{value[:limit]} …"


def safe_quantity(quantity):
    return str(quantity) if abs(quantity) > SAFE_JSON_INTEGER else quantity


def statistics(report):
    if report is None:
        return {"startDate": "", "endDate": "", "totalRows": None, "includedRows": None,
                "excludedRows": None, "siteCount": None, "totalQuantity": None, "sites": []}
    included = sum(count for _, count, _ in report.sites)
    total = sum(quantity for _, _, quantity in report.sites)
    return {
        "startDate": report.rules.start_date.isoformat(), "endDate": report.rules.end_date.isoformat(),
        "totalRows": report.total_rows, "includedRows": included, "excludedRows": report.total_rows - included,
        "siteCount": len(report.sites), "totalQuantity": safe_quantity(total),
        "sites": [{"site": preview(site), "rowCount": count, "quantity": safe_quantity(quantity)}
                  for site, count, quantity in report.sites[:8]],
    }


def receipt(mode, status, snapshot_id, snapshot_file, manifest, report, checks, detail):
    hash_checks = [check for check in checks if check.item in REPORT_MEMBERS]
    result_check = next((check for check in checks if check.item == "재계산 결과"), None)
    return {
        "mode": mode, "status": status, "snapshotId": snapshot_id, "snapshotFile": preview(snapshot_file),
        "inputFile": preview(manifest.get("input_filename", "")), "rulesFile": preview(manifest.get("rules_filename", "")),
        **statistics(report),
        "hashesMatch": all(check.status == "matched" for check in hash_checks) if len(hash_checks) == 3 else None,
        "resultMatches": result_check.status == "matched" if result_check else None,
        "detail": preview(detail, 480),
        "checks": [{"item": check.item, "status": check.status, "expected": check.expected, "actual": check.actual,
                    "detail": preview(check.detail, 480)} for check in checks],
    }


def save(input_path, rules_path):
    original = input_path.read_bytes()
    raw_rules = rules_path.read_bytes()
    report = aggregate(original, parse_rules(raw_rules))
    entries = {"input.csv": original, "rules.json": raw_rules, "report.csv": report.as_csv()}
    manifest = {"manifest_version": MANIFEST_VERSION, "calculation_version": CALCULATION_VERSION,
                "input_filename": input_path.name, "rules_filename": rules_path.name,
                "sha256": {name: sha256(data) for name, data in entries.items()}}
    entries["manifest.json"] = json_bytes(manifest)
    snapshot_id = sha256(entries["manifest.json"])[:24]
    destination = output_path(f"snapshot-{snapshot_id}.zip")
    publish_snapshot(destination, entries)
    return destination, receipt("save", "saved", snapshot_id, destination.name, manifest, report, [], "원본, 규칙, 집계 결과를 저장했습니다.")


def verify_snapshot(raw):
    checks = []
    snapshot_id = ""
    manifest = {}
    report = None
    recomputed = None
    stage = "저장본 구조"
    try:
        entries = snapshot_members(raw)
        manifest = manifest_from(entries["manifest.json"])
        snapshot_id = sha256(entries["manifest.json"])[:24]
        for name in REPORT_MEMBERS:
            expected = manifest["sha256"][name]
            actual = sha256(entries[name])
            matched = expected == actual
            checks.append(Check(name, "matched" if matched else "mismatch",
                                "저장된 해시와 같습니다." if matched else "저장된 해시와 다릅니다.", expected, actual))
        if any(check.status == "mismatch" for check in checks):
            return "hash_mismatch", snapshot_id, manifest, report, checks, recomputed, "저장본 해시가 달라 재계산을 건너뛰었습니다."

        stage = "계산 규칙"
        require_version(manifest["calculation_version"], CALCULATION_VERSION, "계산 규칙")
        rules = parse_rules(entries["rules.json"])
        stage = "원본 CSV"
        report = aggregate(entries["input.csv"], rules)
        recomputed = report.as_csv()
    except UnsupportedVersion as error:
        checks.append(Check(stage, "unsupported", str(error)))
        return "unsupported_version", snapshot_id, manifest, report, checks, recomputed, str(error)
    except ValueError as error:
        checks.append(Check(stage, "invalid", str(error)))
        return "invalid_snapshot", snapshot_id, manifest, report, checks, recomputed, str(error)

    matched = recomputed == entries["report.csv"]
    detail = "재계산 결과가 저장된 보고서와 바이트 단위로 같습니다." if matched else "재계산 결과가 저장된 보고서와 다릅니다."
    checks.append(Check("재계산 결과", "matched" if matched else "mismatch", detail,
                        manifest["sha256"]["report.csv"], sha256(recomputed)))
    return "matched" if matched else "result_mismatch", snapshot_id, manifest, report, checks, recomputed, detail


def replay(source):
    raw = source.read_bytes()
    destination = output_path(f"replay-{sha256(raw)[:24]}.zip")
    if destination == source or (destination.exists() and destination.samefile(source)):
        raise ValueError("재현 결과 경로와 원본 저장본 경로가 같습니다. 원본 저장본을 보존했습니다.")

    status, snapshot_id, manifest, report, checks, recomputed, detail = verify_snapshot(raw)
    labels = {"matched": "일치", "mismatch": "불일치", "invalid": "구조 오류", "unsupported": "미지원"}
    entries = {"comparison.csv": csv_bytes(COMPARISON_HEADER, (
        (check.item, labels[check.status], check.expected, check.actual, check.detail) for check in checks
    ))}
    if recomputed is not None:
        entries["recomputed.csv"] = recomputed
    publish_zip(destination, entries)
    return destination, receipt("replay", status, snapshot_id, source.name, manifest, report, checks, detail)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("save", "replay"), nargs="?", default="save")
    parser.add_argument("paths", type=Path, nargs="*")
    args = parser.parse_args()
    try:
        if args.mode == "save" and len(args.paths) in (0, 2):
            input_path, rules_path = args.paths or (ROOT / "sample-week.csv", ROOT / "sample-rules.json")
            destination, summary = save(local_file(input_path, ".csv"), local_file(rules_path, ".json"))
        elif args.mode == "replay" and len(args.paths) == 1:
            destination, summary = replay(local_file(args.paths[0], ".zip"))
        else:
            raise ValueError("save <CSV> <규칙 JSON> 또는 replay <저장본 ZIP>을 입력하세요.")
    except (ValueError, OSError) as error:
        parser.exit(1, f"주간 집계 작업을 완료하지 못했습니다. {error}\n")
    print(f"summary={json.dumps(summary, ensure_ascii=True, separators=(',', ':'))}")
    print(f"output={destination}")


if __name__ == "__main__":
    main()
