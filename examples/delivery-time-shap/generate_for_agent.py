"""학습과 평가 데이터를 분리해 주문별 배송시간을 설명하고 검증한다."""

import argparse
import csv
import hashlib
import io
import json
import math
import re
import statistics
import struct
import tempfile
from dataclasses import dataclass
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile


FEATURES = ("distance_km", "queued_orders")
HEADER = ("order_id", *FEATURES, "delivery_minutes")
MAX_DEPTH = 2
BACKGROUND_LIMIT = 100
FORMAT_VERSION = 1
ABS_TOL = 1e-6
REL_TOL = 1e-6


@dataclass(frozen=True)
class Order:
    source_row: int
    order_id: str
    values: tuple[float, int]
    actual: float | None


def input_path(path, suffix):
    resolved = path.resolve(strict=True)
    if path.suffix.lower() != suffix or resolved.drive.startswith("\\\\") or not resolved.is_file():
        raise ValueError(f"이 PC에 저장된 {suffix} 파일을 지정하세요.")
    return resolved


def output_path(path, suffix):
    resolved = path.parent.resolve() / path.name
    if path.suffix.lower() != suffix or resolved.drive.startswith("\\\\") or resolved.is_symlink():
        raise ValueError(f"이 PC에 저장할 {suffix} 파일 경로를 지정하세요.")
    return resolved


def sha256(raw):
    return hashlib.sha256(raw).hexdigest()


def digest_matches(expected, actual):
    return isinstance(expected, str) and re.fullmatch(r"[0-9a-f]{64}", expected) and expected == actual


def float32(value):
    return struct.unpack("<f", struct.pack("<f", value))[0]


def nonnegative_number(raw, name, row, convert=float):
    try:
        value = convert(raw)
        if value < 0 or not math.isfinite(value):
            raise ValueError
        # scikit-learn tree predictors cast features to float32 before comparing thresholds.
        if name in FEATURES and not math.isfinite(float32(value)):
            raise ValueError
    except (ValueError, OverflowError, struct.error) as error:
        raise ValueError(f"CSV {row}행의 {name}에 유한한 0 이상의 값을 넣으세요.") from error
    return value


def read_orders(path, read_actual):
    raw = path.read_bytes()
    orders = []
    seen = set()
    line = 1
    try:
        source = io.StringIO(raw.decode("utf-8-sig"), newline="")
        reader = csv.reader(source, strict=True)
        header = [cell.strip() for cell in next(reader, ())]
        if not all(header) or len(header) != len(set(header)) or not set(HEADER).issubset(header):
            raise ValueError("CSV 1행에 고유한 열 이름 " + ", ".join(HEADER) + "을 넣으세요.")
        columns = [header.index(name) for name in HEADER]
        while True:
            line = reader.line_num + 1
            row = next(reader, None)
            if row is None:
                break
            if not row or (len(row) == 1 and not row[0].strip()):
                continue
            if len(row) != len(header):
                raise ValueError(f"CSV {line}행의 열 수가 헤더와 다릅니다.")
            order_id = row[columns[0]].strip()
            if not order_id or order_id in seen:
                raise ValueError(f"CSV {line}행에 비어 있거나 중복된 주문 ID가 있습니다.")
            distance = nonnegative_number(row[columns[1]], FEATURES[0], line)
            queue = nonnegative_number(row[columns[2]], FEATURES[1], line, int)
            actual = nonnegative_number(row[columns[3]], HEADER[-1], line) if read_actual else None
            orders.append(Order(line, order_id, (distance, queue), actual))
            seen.add(order_id)
    except UnicodeDecodeError as error:
        raise ValueError("입력 CSV를 UTF-8로 저장하세요.") from error
    except csv.Error as error:
        raise ValueError(f"CSV {line}행의 인용부호나 열 구분을 확인하세요.") from error
    if not orders:
        raise ValueError("입력 CSV에 배송 주문을 한 건 이상 넣으세요.")
    return orders, sha256(raw)


def json_bytes(value):
    return (json.dumps(value, ensure_ascii=False, sort_keys=True, indent=2, allow_nan=False) + "\n").encode("utf-8")


def write_artifact(destination, raw):
    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".delivery-shap-", dir=destination.parent) as folder:
        staged = Path(folder) / "artifact.json"
        staged.write_bytes(raw)
        staged.replace(destination)


def load_artifact(path, expected, label):
    raw = path.read_bytes()
    actual = sha256(raw)
    if not digest_matches(expected, actual):
        raise ValueError(f"{label} JSON이 이번 실행에서 고정한 결과와 일치하지 않습니다.")
    try:
        artifact = json.loads(raw.decode("utf-8"))
    except (ValueError, RecursionError) as error:
        raise ValueError(f"이번 실행에서 만든 UTF-8 {label} JSON 형식을 확인하세요.") from error
    if not isinstance(artifact, dict) or artifact.get("version") != FORMAT_VERSION:
        raise ValueError(f"{label} JSON의 버전을 확인하세요.")
    return artifact, actual


def train(source, destination):
    import sklearn
    from sklearn.tree import DecisionTreeRegressor

    orders, source_digest = read_orders(source, read_actual=True)
    values = [order.values for order in orders]
    model = DecisionTreeRegressor(max_depth=MAX_DEPTH, random_state=42).fit(
        values, [order.actual for order in orders]
    )
    tree = model.tree_
    nodes = [
        {
            "left": int(tree.children_left[index]),
            "right": int(tree.children_right[index]),
            "feature": int(tree.feature[index]),
            "threshold": float(tree.threshold[index]),
            "value": float(tree.value[index][0, 0]),
            "weight": float(tree.weighted_n_node_samples[index]),
        }
        for index in range(tree.node_count)
    ]
    # At most 100 evenly spaced rows preserve a deterministic training-only background.
    size = min(len(orders), BACKGROUND_LIMIT)
    background = [values[index * len(orders) // size] for index in range(size)]
    artifact = {
        "version": FORMAT_VERSION,
        "features": list(FEATURES),
        "sklearn_version": sklearn.__version__,
        "training_sha256": source_digest,
        "training_order_ids": [order.order_id for order in orders],
        "background": background,
        "nodes": nodes,
    }
    raw = json_bytes(artifact)
    write_artifact(destination, raw)
    return {"status": "trained", "model": str(destination), "model_sha256": sha256(raw),
            "training_rows": len(orders)}


def finite(value):
    return type(value) in {int, float} and math.isfinite(value)


def validate_tree(nodes):
    if not isinstance(nodes, list) or not 1 <= len(nodes) <= 2 ** (MAX_DEPTH + 1) - 1:
        raise ValueError("학습 모델 JSON의 결정 트리 구조를 확인하세요.")
    fields = {"left", "right", "feature", "threshold", "value", "weight"}
    visited = set()

    def visit(index, depth):
        if type(index) is not int or not 0 <= index < len(nodes) or index in visited:
            raise ValueError("학습 모델 JSON의 결정 트리 연결을 확인하세요.")
        visited.add(index)
        node = nodes[index]
        if (not isinstance(node, dict) or set(node) != fields
                or any(type(node[field]) is not int for field in ("left", "right", "feature"))
                or not all(finite(node[field]) for field in ("threshold", "value", "weight"))
                or node["value"] < 0 or node["weight"] <= 0):
            raise ValueError("학습 모델 JSON의 결정 트리 노드 형식을 확인하세요.")
        if node["left"] == node["right"] == -1 and node["feature"] == -2:
            return
        if depth >= MAX_DEPTH or not 0 <= node["feature"] < len(FEATURES):
            raise ValueError("학습 모델 JSON의 결정 트리 분기를 확인하세요.")
        visit(node["left"], depth + 1)
        visit(node["right"], depth + 1)

    visit(0, 0)
    if len(visited) != len(nodes):
        raise ValueError("학습 모델 JSON에 연결되지 않은 노드가 있습니다.")


def load_model(path, expected):
    model, digest = load_artifact(path, expected, "학습 모델")
    ids = model.get("training_order_ids")
    background = model.get("background")
    if (model.get("features") != list(FEATURES) or not isinstance(ids, list) or not ids
            or any(not isinstance(value, str) or not value for value in ids) or len(ids) != len(set(ids))
            or not isinstance(background, list) or len(background) != min(BACKGROUND_LIMIT, len(ids))
            or not isinstance(model.get("sklearn_version"), str)):
        raise ValueError("학습 모델 JSON의 주문 ID, 입력 항목과 기준 데이터를 확인하세요.")
    for row in background:
        if (not isinstance(row, list) or len(row) != len(FEATURES) or type(row[1]) is not int
                or any(not finite(value) or value < 0 or not math.isfinite(float32(value)) for value in row)):
            raise ValueError("학습 모델 JSON의 기준 데이터 값을 확인하세요.")
    validate_tree(model.get("nodes"))
    return model, digest


def read_evaluation(path, model, read_actual):
    orders, digest = read_orders(path, read_actual)
    train_ids = set(model["training_order_ids"])
    for order in orders:
        if order.order_id in train_ids:
            raise ValueError(f"평가 CSV {order.source_row}행의 주문 ID가 학습 CSV와 겹칩니다.")
    return orders, digest


def shap_model(nodes, np):
    # TreeExplainer consumes its native numerical tree format without deserializing a Python object.
    tree = {
        "children_left": np.array([node["left"] for node in nodes], dtype=np.int32),
        "children_right": np.array([node["right"] for node in nodes], dtype=np.int32),
        "children_default": np.array([node["left"] for node in nodes], dtype=np.int32),
        "features": np.array([node["feature"] for node in nodes], dtype=np.int32),
        "thresholds": np.array([node["threshold"] for node in nodes], dtype=np.float64),
        "values": np.array([[node["value"]] for node in nodes], dtype=np.float64),
        "node_sample_weight": np.array([node["weight"] for node in nodes], dtype=np.float64),
    }
    return {"trees": [tree], "objective": "squared_error", "tree_output": "raw_value",
            "input_dtype": np.float32, "internal_dtype": np.float64, "base_offset": 0.0}


def explain(model_path, expected, source, destination):
    import numpy as np
    import shap

    if model_path == destination:
        raise ValueError("모델과 설명 JSON을 각각 다른 파일에 저장하세요.")
    model, digest = load_model(model_path, expected)
    orders, evaluation_digest = read_evaluation(source, model, read_actual=False)
    features = np.array([order.values for order in orders], dtype=np.float32)
    background = np.array(model["background"], dtype=np.float32)
    explainer = shap.TreeExplainer(shap_model(model["nodes"], np), data=background,
                                   feature_perturbation="interventional", model_output="raw")
    explanation = explainer(features)
    predictions = explainer.model.predict(features).reshape(len(orders))
    explanation_values = np.asarray(explanation.values).reshape(len(orders), len(FEATURES))
    bases = np.asarray(explanation.base_values).reshape(len(orders))
    rows = []
    for order, prediction, contributions, base in zip(orders, predictions, explanation_values, bases, strict=True):
        rows.append({
            "source_row": order.source_row,
            "order_id": order.order_id,
            "base_minutes": float(base),
            "predicted_minutes": float(prediction),
            "contributions": dict(zip(FEATURES, map(float, contributions), strict=True)),
        })
    artifact = {"version": FORMAT_VERSION, "model_sha256": digest, "evaluation_sha256": evaluation_digest,
                "shap_version": shap.__version__, "rows": rows}
    raw = json_bytes(artifact)
    write_artifact(destination, raw)
    return {"status": "explained", "explanations": str(destination), "explanations_sha256": sha256(raw),
            "model_sha256": digest, "orders": len(rows)}


def predict_tree(nodes, values):
    values = tuple(float32(value) for value in values)
    node = nodes[0]
    while node["left"] >= 0:
        branch = "left" if values[node["feature"]] <= node["threshold"] else "right"
        node = nodes[node[branch]]
    return node["value"]


def close(actual, expected):
    return math.isclose(actual, expected, rel_tol=REL_TOL, abs_tol=ABS_TOL)


def verified_row(order, row, nodes, base):
    if (not isinstance(row, dict) or type(row.get("source_row")) is not int
            or row["source_row"] != order.source_row or row.get("order_id") != order.order_id):
        raise ValueError(f"평가 CSV {order.source_row}행의 주문이 설명 결과와 일치하지 않습니다.")
    contributions = row.get("contributions")
    if (not isinstance(contributions, dict) or set(contributions) != set(FEATURES)
            or not all(finite(value) for value in contributions.values())
            or not finite(row.get("base_minutes")) or not finite(row.get("predicted_minutes"))):
        raise ValueError(f"평가 CSV {order.source_row}행의 설명 수치나 입력 항목을 확인하세요.")
    prediction = predict_tree(nodes, order.values)
    if not close(row["base_minutes"], base) or not close(row["predicted_minutes"], prediction):
        raise ValueError(f"평가 CSV {order.source_row}행의 기준값 또는 예측값이 고정 모델과 다릅니다.")
    reconstruction = math.fsum([row["base_minutes"], *contributions.values()])
    if not close(reconstruction, prediction):
        raise ValueError(f"평가 CSV {order.source_row}행의 기여도 합이 모델 예측과 일치하지 않습니다.")
    return {
        "order_id": order.order_id,
        "distance_km": order.values[0],
        "queued_orders": order.values[1],
        "base_minutes": row["base_minutes"],
        "predicted_minutes": prediction,
        "actual_minutes": order.actual,
        "absolute_error_minutes": abs(order.actual - prediction),
        "contributions": contributions,
    }, abs(reconstruction - prediction)


def csv_bytes(header, rows):
    buffer = io.StringIO(newline="")
    writer = csv.writer(buffer, lineterminator="\r\n")
    writer.writerow(header)
    writer.writerows(rows)
    return buffer.getvalue().encode("utf-8-sig")


def validation_report(summary, model, explanation):
    return (
        "# SHAP 배송시간 예측 검증\n\n"
        f"학습 {summary['training']['rows']}건 · 평가 {summary['evaluation']['rows']}건\n\n"
        "고정된 학습 모델로 평가 주문의 배송시간을 다시 예측했습니다. "
        "학습 데이터 기준 시간에 모든 항목의 SHAP 기여도를 더한 값이 주문별 예측 시간과 일치합니다.\n\n"
        "| 검증 항목 | 결과 |\n"
        "| --- | ---: |\n"
        f"| 평가 주문 평균 절대오차 | {summary['mean_absolute_error_minutes']:.6g}분 |\n"
        f"| 기여도 합의 최대 차이 | {summary['max_additivity_error_minutes']:.6g}분 |\n\n"
        "기여도 합은 반올림 전 값에서 검증했습니다. 절대 허용 차이 0.000001분과 상대 허용 차이 0.000001을 사용했습니다.\n\n"
        "`predictions.csv`에 실제 배송시간과 예측 및 절대오차, "
        "`contributions.csv`에 항목의 관측값과 부호가 있는 기여도를 담았습니다. "
        "두 CSV의 원본 행은 평가 CSV의 머리글을 1행으로 셉니다.\n\n"
        f"scikit-learn {model['sklearn_version']} · SHAP {explanation['shap_version']}\n"
    ).encode("utf-8")


def verify(model_path, expected, source, explanation_path, explanation_expected, destination):
    model, digest = load_model(model_path, expected)
    orders, evaluation_digest = read_evaluation(source, model, read_actual=True)
    explanation, _ = load_artifact(explanation_path, explanation_expected, "설명 결과")
    rows = explanation.get("rows")
    if (explanation.get("model_sha256") != digest or explanation.get("evaluation_sha256") != evaluation_digest
            or not isinstance(explanation.get("shap_version"), str)
            or not isinstance(rows, list) or len(rows) != len(orders)):
        raise ValueError("설명에 사용한 고정 모델 또는 평가 CSV와 검증 입력이 일치하지 않습니다.")
    nodes = model["nodes"]
    base = statistics.mean(predict_tree(nodes, values) for values in model["background"])
    checked = [verified_row(order, row, nodes, base) for order, row in zip(orders, rows, strict=True)]
    results = [record for record, _ in checked]
    summary = {
        "training": {"rows": len(model["training_order_ids"])},
        "evaluation": {"rows": len(orders)},
        "mean_absolute_error_minutes": statistics.mean(result["absolute_error_minutes"] for result in results),
        "max_additivity_error_minutes": max(delta for _, delta in checked),
        "sample": next((result for result in results if result["order_id"] == "A-017"), results[0]),
    }
    predictions = csv_bytes(
        ("source_row", "order_id", "base_minutes", "predicted_minutes", "actual_minutes", "absolute_error_minutes"),
        ((order.source_row, order.order_id, result["base_minutes"], result["predicted_minutes"],
          result["actual_minutes"], result["absolute_error_minutes"])
         for order, result in zip(orders, results, strict=True)),
    )
    contributions = csv_bytes(
        ("source_row", "order_id", "feature", "value", "contribution_minutes"),
        ((order.source_row, order.order_id, name, value, result["contributions"][name])
         for order, result in zip(orders, results, strict=True)
         for name, value in zip(FEATURES, order.values, strict=True)),
    )
    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".delivery-shap-", dir=destination.parent) as folder:
        staged = Path(folder) / "delivery-time-shap.zip"
        with ZipFile(staged, "w", compression=ZIP_DEFLATED) as archive:
            archive.writestr("predictions.csv", predictions)
            archive.writestr("contributions.csv", contributions)
            archive.writestr("validation.md", validation_report(summary, model, explanation))
            archive.writestr("summary.json", json_bytes(summary))
        staged.replace(destination)
    return {"status": "verified", "zip": str(destination), "model_sha256": digest, "summary": summary}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="phase", required=True)
    training = commands.add_parser("train")
    training.add_argument("--train", type=Path, required=True)
    training.add_argument("--model", type=Path, required=True)
    explanation = commands.add_parser("explain")
    verification = commands.add_parser("verify")
    for phase in (explanation, verification):
        phase.add_argument("--model", type=Path, required=True)
        phase.add_argument("--model-sha256", required=True)
        phase.add_argument("--evaluation", type=Path, required=True)
        phase.add_argument("--explanations", type=Path, required=True)
    verification.add_argument("--explanations-sha256", required=True)
    verification.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    try:
        if args.phase == "train":
            receipt = train(input_path(args.train, ".csv"), output_path(args.model, ".json"))
        else:
            model = input_path(args.model, ".json")
            evaluation = input_path(args.evaluation, ".csv")
            if args.phase == "explain":
                receipt = explain(model, args.model_sha256, evaluation, output_path(args.explanations, ".json"))
            else:
                receipt = verify(model, args.model_sha256, evaluation, input_path(args.explanations, ".json"),
                                 args.explanations_sha256, output_path(args.output, ".zip"))
    except ImportError as error:
        parser.exit(1, f"동봉된 학습·설명 실행 환경을 준비해 주세요. {error}\n")
    except (OSError, ValueError, OverflowError, struct.error, AssertionError) as error:
        parser.exit(1, f"배송시간 예제의 {args.phase} 단계를 완료하지 못했습니다. {error}\n")
    print(json.dumps(receipt, ensure_ascii=True, separators=(",", ":"), allow_nan=False))


if __name__ == "__main__":
    main()
