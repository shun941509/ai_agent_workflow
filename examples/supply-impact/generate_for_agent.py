"""로컬 CSV의 구성품 관계에서 영향받는 완제품과 원본 행을 찾는다."""

import argparse
import csv
import io
import json
from collections import deque
from dataclasses import dataclass, field
from pathlib import Path

from zip_files import publish_zip


ROOT = Path(__file__).resolve().parent
OUTPUT_NAME = "supply-impact-results.zip"
HEADER = ("구성품ID", "구성품명", "상위항목ID", "상위항목명", "상위항목유형")
ITEM_TYPES = {"조립품", "완제품"}


@dataclass(frozen=True)
class Issue:
    type: str
    source_rows: str
    message: str


@dataclass
class Graph:
    names: dict[str, tuple[str, str]] = field(default_factory=dict)
    types: dict[str, tuple[str, str]] = field(default_factory=dict)
    outgoing: dict[str, dict[str, list[str]]] = field(default_factory=dict)

    def name(self, item):
        return self.names.get(item, (item, ""))[0]

    def path_label(self, path):
        return " → ".join(self.name(item) for item in path)

    def rows_for(self, source, target):
        return ", ".join(self.outgoing[source][target])

    def path_rows(self, path):
        return " → ".join(self.rows_for(source, target) for source, target in zip(path, path[1:]))


def record_attribute(fields, item, value, line, label, issues):
    first_value, first_line = fields.setdefault(item, (value, line))
    if value != first_value:
        rows = ", ".join(dict.fromkeys((first_line, line)))
        issues.append(Issue(f"{label} 충돌", rows, f"{item}의 {label}이 '{first_value}'와 '{value}'로 다릅니다."))


def line_range(start, end):
    return str(start) if end <= start else f"{start}-{end}"


def read_graph(source):
    graph = Graph()
    issues = []
    with source.open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.reader(stream, strict=True)
        while True:
            start = reader.line_num + 1
            try:
                row = next(reader, None)
            except csv.Error:
                issues.append(Issue("CSV 형식", line_range(start, reader.line_num), "인용부호 또는 열 구분을 확인하세요."))
                break

            if start == 1:
                if row is None or tuple(cell.strip() for cell in row) != HEADER:
                    issues.append(Issue("헤더 불일치", "1", "첫 행에 구성품ID·구성품명·상위항목ID·상위항목명·상위항목유형을 순서대로 넣으세요."))
                    break
                continue
            if row is None:
                break
            if not row or (len(row) == 1 and not row[0].strip()):
                continue

            line = line_range(start, reader.line_num)
            if len(row) != len(HEADER):
                issues.append(Issue("열 수 불일치", line, f"5개 열이 필요합니다. 실제 열 수는 {len(row)}개입니다."))
                continue

            values = [cell.strip() for cell in row]
            missing = [column for column, value in zip(HEADER, values) if not value]
            if missing:
                issues.append(Issue("필수값 누락", line, f"빈 열을 채우세요. {', '.join(missing)}"))
                continue

            child, child_name, parent, parent_name, parent_type = values
            if parent_type not in ITEM_TYPES:
                issues.append(Issue("항목 유형", line, f"'{parent_type}' 대신 조립품 또는 완제품을 입력하세요."))
                continue

            record_attribute(graph.names, child, child_name, line, "품목명", issues)
            record_attribute(graph.names, parent, parent_name, line, "품목명", issues)
            record_attribute(graph.types, parent, parent_type, line, "항목 유형", issues)
            graph.outgoing.setdefault(child, {}).setdefault(parent, []).append(line)
    return graph, issues


def find_cycle(graph, part_id):
    # Store the active path explicitly so deep assemblies do not depend on recursion depth.
    frames = [(part_id, iter(graph.outgoing.get(part_id, {})))]
    active = {part_id: 0}
    finished = set()
    while frames:
        item, links = frames[-1]
        parent = next(links, None)
        if parent is None:
            frames.pop()
            del active[item]
            finished.add(item)
        elif parent in active:
            cycle = [entry for entry, _ in frames[active[parent]:]] + [parent]
            return Issue("순환 관계", graph.path_rows(cycle), f"구성품 연결이 순환합니다. {graph.path_label(cycle)}")
        elif parent not in finished:
            active[parent] = len(frames)
            frames.append((parent, iter(graph.outgoing.get(parent, {}))))
    return None


def find_product_paths(graph, part_id):
    predecessors = {part_id: None}
    queue = deque([part_id])
    products = []
    while queue:
        item = queue.popleft()
        # The input order of the outgoing relations breaks ties between equally short paths.
        for parent in graph.outgoing.get(item, {}):
            if parent in predecessors:
                continue
            predecessors[parent] = item
            queue.append(parent)
            if graph.types[parent][0] == "완제품":
                products.append(parent)

    for product in products:
        path = [product]
        while predecessors[path[-1]] is not None:
            path.append(predecessors[path[-1]])
        yield path[::-1]


def csv_bytes(header, rows):
    buffer = io.StringIO(newline="")
    writer = csv.writer(buffer)
    writer.writerow(header)
    writer.writerows(rows)
    return buffer.getvalue().encode("utf-8-sig")


def preview(value, limit=480):
    if len(value) <= limit:
        return value
    return f"{value[:limit]} … (전체는 결과 ZIP)"


def write_report(part_id, graph, issues):
    product_rows = []
    path_rows = []
    direct_count = 0
    if not issues:
        for path in find_product_paths(graph, part_id):
            product = path[-1]
            steps = len(path) - 1
            if steps == 1:
                direct_count += 1
            product_rows.append((product, graph.name(product), "직접" if steps == 1 else "간접", steps,
                                 graph.path_label(path), graph.path_rows(path)))
            for step, (source, target) in enumerate(zip(path, path[1:]), start=1):
                path_rows.append((product, step, source, graph.name(source), target, graph.name(target), graph.rows_for(source, target)))

    destination = ROOT / "output" / OUTPUT_NAME
    if not destination.parent.resolve().is_relative_to(ROOT):
        raise ValueError("output 폴더가 프로젝트 밖을 가리킵니다.")
    destination.parent.mkdir(exist_ok=True)
    publish_zip(destination, {
        "impact-products.csv": csv_bytes(("완제품ID", "완제품명", "영향구분", "단계수", "연결경로", "원본행"), product_rows),
        "impact-paths.csv": csv_bytes(("완제품ID", "단계", "구성품ID", "구성품명", "상위항목ID", "상위항목명", "원본행"), path_rows),
        "input-issues.csv": csv_bytes(("유형", "원본행", "내용"), ((item.type, item.source_rows, item.message) for item in issues)),
    })

    summary = {
        "status": "hold" if issues else "complete",
        "partId": preview(part_id),
        "partName": preview(graph.name(part_id)),
        "directCount": direct_count,
        "indirectCount": len(product_rows) - direct_count,
        "reviewCount": len(issues),
        "products": [{"productId": preview(item), "productName": preview(name), "impact": impact,
                      "path": preview(path), "sourceRows": preview(rows)}
                     for item, name, impact, _, path, rows in product_rows[:8]],
        "issues": [{"type": item.type, "sourceRows": preview(item.source_rows), "message": preview(item.message)} for item in issues[:5]],
    }
    print(f"summary={json.dumps(summary, ensure_ascii=False, separators=(',', ':'))}")
    print(f"rows={len(product_rows)}")
    print(f"review={len(issues)}")
    print(f"output={destination}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("part_id", nargs="?", default="CELL-01")
    parser.add_argument("source", type=Path, nargs="?", default=ROOT / "sample-parts.csv")
    args = parser.parse_args()

    try:
        source = args.source.resolve()
        if source.suffix.lower() != ".csv" or source.drive.startswith("\\\\"):
            raise ValueError("이 PC에 저장된 CSV 파일을 지정하세요.")
        graph, issues = read_graph(source)
        if not issues:
            if args.part_id not in graph.names:
                raise ValueError(f"CSV에 '{args.part_id}' 품목 ID가 없습니다.")
            cycle = find_cycle(graph, args.part_id)
            if cycle is not None:
                issues.append(cycle)
        write_report(args.part_id, graph, issues)
    except UnicodeDecodeError:
        parser.exit(1, "CSV를 UTF-8로 저장한 뒤 다시 실행하세요.\n")
    except (OSError, ValueError) as error:
        parser.exit(1, f"분석을 완료하지 못했습니다. {error}\n")


if __name__ == "__main__":
    main()
