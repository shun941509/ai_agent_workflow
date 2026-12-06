"""분리한 CSV로 부품 불량 모델을 학습하고 평가 결과를 ZIP으로 저장한다."""

import argparse
import csv
import hashlib
import io
import json
import math
import re
import struct
import tempfile
from dataclasses import dataclass
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile


FEATURES = ("temperature_c", "vibration_mm_s")
HEADER = ("part_id", "lot_id", *FEATURES, "defective")
PREDICTION_HEADER = ("source_row", "part_id", "lot_id", "actual", "baseline_prediction", "tree_prediction")
MAX_DEPTH = 3
MODEL_VERSION = 1


@dataclass(frozen=True)
class Part:
    source_row: int
    part_id: str
    lot_id: str
    values: tuple[float, float]
    defective: int


def input_path(path, suffix):
    resolved = path.resolve(strict=True)
    if path.suffix.lower() != suffix or resolved.drive.startswith("\\\\") or not resolved.is_file():
        raise ValueError(f"이 PC에 저장된 {suffix} 파일을 지정하세요.")
    return resolved


def output_path(path, suffix):
    resolved = path.parent.resolve() / path.name
    if path.suffix.lower() != suffix or resolved.drive.startswith("\\\\") or resolved.is_symlink():
        raise ValueError(f"이 PC에 저장할 {suffix} 파일 경로를 지정하세요.")
    resolved.parent.mkdir(parents=True, exist_ok=True)
    return resolved


def feature_value(raw, name, row):
    try:
        value = float(raw)
        # sklearn's tree converts inputs to float32 before comparing with thresholds.
        value = struct.unpack("<f", struct.pack("<f", value))[0]
        if not math.isfinite(value):
            raise ValueError
    except (ValueError, OverflowError) as error:
        raise ValueError(f"CSV {row}행의 {name}에 유한한 측정값을 넣으세요.") from error
    return value


def read_parts(path):
    parts = []
    seen_ids = set()
    source_row = 1
    try:
        with path.open(encoding="utf-8-sig", newline="") as source:
            reader = csv.reader(source, strict=True)
            header = [cell.strip() for cell in next(reader, ())]
            if not all(header) or len(set(header)) != len(header) or not set(HEADER).issubset(header):
                raise ValueError("CSV 1행에 고유한 열 이름 " + ", ".join(HEADER) + "을 넣으세요.")
            columns = [header.index(name) for name in HEADER]
            while True:
                source_row = reader.line_num + 1
                row = next(reader, None)
                if row is None:
                    break
                if not row or (len(row) == 1 and not row[0].strip()):
                    continue
                if len(row) != len(header):
                    raise ValueError(f"CSV {source_row}행의 열 수가 헤더와 다릅니다.")
                part_id, lot_id, temperature, vibration, defective = (row[index].strip() for index in columns)
                if not part_id or not lot_id:
                    raise ValueError(f"CSV {source_row}행의 부품 ID와 로트 ID를 모두 입력하세요.")
                if part_id in seen_ids:
                    raise ValueError(f"CSV {source_row}행의 부품 ID가 중복됩니다: {part_id}")
                if defective not in {"0", "1"}:
                    raise ValueError(f"CSV {source_row}행의 defective에 정상 0 또는 불량 1을 넣으세요.")
                values = (feature_value(temperature, FEATURES[0], source_row),
                          feature_value(vibration, FEATURES[1], source_row))
                parts.append(Part(source_row, part_id, lot_id, values, int(defective)))
                seen_ids.add(part_id)
    except UnicodeDecodeError as error:
        raise ValueError("입력 CSV를 UTF-8로 저장하세요.") from error
    except csv.Error as error:
        raise ValueError(f"CSV {source_row}행의 인용부호나 열 구분을 확인하세요.") from error
    if not parts:
        raise ValueError("입력 CSV에 부품 측정 행을 한 건 이상 넣으세요.")
    return parts


def population(parts):
    defective = sum(part.defective for part in parts)
    return {"rows": len(parts), "normal": len(parts) - defective, "defective": defective,
            "lots": len({part.lot_id for part in parts})}


def export_tree(classifier, index=0):
    tree = classifier.tree_
    left, right = int(tree.children_left[index]), int(tree.children_right[index])
    if left == right:
        return int(classifier.classes_[tree.value[index][0].argmax()])
    return {"feature": int(tree.feature[index]), "threshold": float(tree.threshold[index]),
            "left": export_tree(classifier, left), "right": export_tree(classifier, right)}


def json_bytes(value):
    return (json.dumps(value, ensure_ascii=False, sort_keys=True, indent=2, allow_nan=False) + "\n").encode("utf-8")


def train(source, destination):
    parts = read_parts(source)
    counts = population(parts)
    if not counts["normal"] or not counts["defective"]:
        raise ValueError("학습 CSV에 정상(0)과 불량(1)을 모두 넣으세요.")

    import sklearn
    from sklearn.dummy import DummyClassifier
    from sklearn.tree import DecisionTreeClassifier

    x = [part.values for part in parts]
    y = [part.defective for part in parts]
    baseline = DummyClassifier(strategy="most_frequent").fit(x, y)
    tree = DecisionTreeClassifier(max_depth=MAX_DEPTH, random_state=42).fit(x, y)
    artifact = {
        "version": MODEL_VERSION,
        "sklearn_version": sklearn.__version__,
        "training": counts,
        "training_part_ids": sorted(part.part_id for part in parts),
        "training_lot_ids": sorted({part.lot_id for part in parts}),
        "baseline_prediction": int(baseline.predict(x[:1])[0]),
        "tree": export_tree(tree),
    }
    raw = json_bytes(artifact)
    with tempfile.TemporaryDirectory(prefix=".defect-model-", dir=destination.parent) as directory:
        staged = Path(directory) / "model.json"
        staged.write_bytes(raw)
        staged.replace(destination)
    return {"status": "trained", "model": str(destination), "model_sha256": hashlib.sha256(raw).hexdigest(),
            "training": counts}


def valid_label(value):
    return type(value) is int and value in {0, 1}


def valid_ids(values):
    return (isinstance(values, list) and all(isinstance(value, str) and value for value in values)
            and len(values) == len(set(values)))


def validate_tree(node, depth=0):
    if valid_label(node):
        return
    if (depth == MAX_DEPTH or not isinstance(node, dict) or set(node) != {"feature", "threshold", "left", "right"}
            or type(node["feature"]) is not int or not 0 <= node["feature"] < len(FEATURES)
            or type(node["threshold"]) is not float or not math.isfinite(node["threshold"])):
        raise ValueError("학습 모델 JSON의 결정 트리 구조를 확인하세요.")
    validate_tree(node["left"], depth + 1)
    validate_tree(node["right"], depth + 1)


def load_model(path, expected_hash):
    raw = path.read_bytes()
    digest = hashlib.sha256(raw).hexdigest()
    if expected_hash is not None and (not re.fullmatch(r"[0-9a-f]{64}", expected_hash) or digest != expected_hash):
        raise ValueError("학습 모델 JSON이 이번 실행의 학습 결과와 일치하지 않습니다.")
    try:
        model = json.loads(raw.decode("utf-8"))
    except (ValueError, RecursionError) as error:
        raise ValueError("학습 단계에서 만든 UTF-8 모델 JSON을 지정하세요.") from error
    if (not isinstance(model, dict) or type(model.get("version")) is not int or model["version"] != MODEL_VERSION
            or not isinstance(model.get("sklearn_version"), str) or not valid_label(model.get("baseline_prediction"))
            or not valid_ids(model.get("training_part_ids")) or not valid_ids(model.get("training_lot_ids"))):
        raise ValueError("학습 모델 JSON의 형식이나 버전을 확인하세요.")
    counts = model.get("training")
    if (not isinstance(counts, dict) or set(counts) != {"rows", "normal", "defective", "lots"}
            or any(type(value) is not int or value < 1 for value in counts.values())
            or counts["rows"] != counts["normal"] + counts["defective"]
            or counts["rows"] != len(model["training_part_ids"])
            or counts["lots"] != len(model["training_lot_ids"]) or counts["lots"] > counts["rows"]):
        raise ValueError("학습 모델 JSON의 학습 건수와 부품·로트 정보를 확인하세요.")
    validate_tree(model.get("tree"))
    return model, digest


def predict_tree(node, values):
    while isinstance(node, dict):
        side = "left" if values[node["feature"]] <= node["threshold"] else "right"
        node = node[side]
    return node


def metrics(parts, predictions):
    correct, defects_found, missed_defects, false_positives = 0, 0, 0, 0
    for part, prediction in zip(parts, predictions, strict=True):
        correct += part.defective == prediction
        defects_found += part.defective == 1 and prediction == 1
        missed_defects += part.defective == 1 and prediction == 0
        false_positives += part.defective == 0 and prediction == 1
    return {"correct": correct, "accuracy": correct / len(parts), "defects_found": defects_found,
            "missed_defects": missed_defects, "false_positives": false_positives}


def csv_predictions(parts, baseline, tree):
    buffer = io.StringIO(newline="")
    writer = csv.writer(buffer, lineterminator="\r\n")
    writer.writerow(PREDICTION_HEADER)
    for part, baseline_prediction, tree_prediction in zip(parts, baseline, tree, strict=True):
        writer.writerow((part.source_row, part.part_id, part.lot_id, part.defective,
                         baseline_prediction, tree_prediction))
    return buffer.getvalue().encode("utf-8-sig")


def markdown_report(summary):
    training, evaluation = summary["training"], summary["evaluation"]
    lines = [
        "# 부품 불량 예측 모델 검증",
        "",
        f"학습 {training['lots']}개 로트 · {training['rows']}건(정상 {training['normal']}건, 불량 {training['defective']}건)",
        f"평가 {evaluation['lots']}개 로트 · {evaluation['rows']}건(정상 {evaluation['normal']}건, 불량 {evaluation['defective']}건)",
        "",
        "두 모델을 학습 로트와 중복되지 않은 같은 평가 행에서 비교했습니다.",
        "",
        "| 모델 | 정확도 | 실제 불량 발견 | 놓친 불량 | 정상 오탐 |",
        "| --- | ---: | ---: | ---: | ---: |",
    ]
    for label, name in (("기준선(다수 판정)", "baseline"), ("결정 트리(최대 깊이 3)", "tree")):
        values = summary[name]
        found = (f"{values['defects_found']}/{evaluation['defective']}건" if evaluation["defective"]
                 else "0건(평가 실제 불량 없음)")
        lines.append(f"| {label} | {values['accuracy']:.2%} ({values['correct']}/{evaluation['rows']}건) | {found} | "
                     f"{values['missed_defects']}건 | {values['false_positives']}건 |")
    lines.extend(("", "`predictions.csv`에서 평가 CSV 원본 행, 부품·로트 ID와 실제 판정, 두 모델의 예측을 대조합니다. 정상은 `0`, 불량은 `1`입니다.", ""))
    return "\n".join(lines).encode("utf-8")


def evaluate(model_path, source, destination, expected_hash):
    model, digest = load_model(model_path, expected_hash)
    parts = read_parts(source)
    training_ids = set(model["training_part_ids"])
    training_lots = set(model["training_lot_ids"])
    for part in parts:
        if part.lot_id in training_lots:
            raise ValueError(f"평가 CSV {part.source_row}행의 제조 로트가 학습 CSV와 겹칩니다: {part.lot_id}")
        if part.part_id in training_ids:
            raise ValueError(f"평가 CSV {part.source_row}행의 부품 ID가 학습 CSV와 겹칩니다: {part.part_id}")

    baseline = [model["baseline_prediction"]] * len(parts)
    tree = [predict_tree(model["tree"], part.values) for part in parts]
    summary = {"training": model["training"], "evaluation": population(parts),
               "baseline": metrics(parts, baseline), "tree": metrics(parts, tree)}
    with tempfile.TemporaryDirectory(prefix=".defect-report-", dir=destination.parent) as directory:
        staged = Path(directory) / "report.zip"
        with ZipFile(staged, "w", compression=ZIP_DEFLATED) as archive:
            archive.writestr("evaluation.md", markdown_report(summary))
            archive.writestr("predictions.csv", csv_predictions(parts, baseline, tree))
            archive.writestr("summary.json", json_bytes(summary))
        staged.replace(destination)
    return {"status": "evaluated", "zip": str(destination), "model_sha256": digest, "summary": summary}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    phases = parser.add_subparsers(dest="phase", required=True)
    train_parser = phases.add_parser("train", help="학습 CSV에서 기준선과 결정 트리를 학습합니다.")
    train_parser.add_argument("--train", type=Path, required=True)
    train_parser.add_argument("--model", type=Path, required=True)
    eval_parser = phases.add_parser("evaluate", help="별도 평가 CSV에서 두 모델을 비교합니다.")
    eval_parser.add_argument("--model", type=Path, required=True)
    eval_parser.add_argument("--model-sha256")
    eval_parser.add_argument("--evaluation", type=Path, required=True)
    eval_parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    try:
        if args.phase == "train":
            receipt = train(input_path(args.train, ".csv"), output_path(args.model, ".json"))
        else:
            receipt = evaluate(input_path(args.model, ".json"), input_path(args.evaluation, ".csv"),
                               output_path(args.output, ".zip"), args.model_sha256)
    except ImportError as error:
        parser.exit(1, f"동봉된 학습 실행 환경을 준비해 주세요. {error}\n")
    except (OSError, ValueError) as error:
        parser.exit(1, f"부품 불량 작업을 완료하지 못했습니다. {error}\n")
    print(json.dumps(receipt, ensure_ascii=True, separators=(",", ":")))


if __name__ == "__main__":
    main()
