"""저장한 두 답변을 같은 규칙으로 검사하고 보고서용 결과를 만든다."""

import json
from decimal import Decimal, InvalidOperation
from pathlib import Path


MAX_INPUT_BYTES = 2 * 1024 * 1024
SIDE_LABELS = {"baseline": "기준판", "candidate": "후보판"}
RULE_LABELS = {"equals": "정답값 일치", "quote": "필수 인용", "required": "필수 응답 항목"}
STATUS_LABELS = {"pass": "통과", "fail": "실패", "missing": "미검사"}
TRANSITIONS = {
    ("pass", "pass"): ("stable", "통과 유지"),
    ("pass", "fail"): ("regression", "새로 실패"),
    ("fail", "pass"): ("improved", "개선"),
    ("fail", "fail"): ("failed", "실패 유지"),
}


def unique_keys(pairs):
    value = {}
    for key, item in pairs:
        if key in value:
            raise ValueError(f"JSON 키가 중복되었습니다. {key}")
        value[key] = item
    return value


def finite_number(source):
    try:
        value = Decimal(source)
    except InvalidOperation as error:
        raise ValueError("JSON 숫자의 자릿수와 지수를 확인하세요.") from error
    if not value.is_finite():
        raise ValueError("JSON 숫자는 유한한 값이어야 합니다.")
    return value


def text_present(value):
    return isinstance(value, str) and bool(value.strip())


def field_present(value):
    if isinstance(value, str):
        return text_present(value)
    if isinstance(value, (list, dict)):
        return bool(value)
    return value is not None


def load_cases(source: Path):
    if source.suffix.lower() != ".json" or not source.is_file():
        raise ValueError("읽을 수 있는 로컬 JSON 파일 한 개를 지정하세요.")
    with source.open("rb") as stream:
        raw = stream.read(MAX_INPUT_BYTES + 1)
    if len(raw) > MAX_INPUT_BYTES:
        raise ValueError("JSON은 2 MiB 이하 파일을 선택하세요.")
    try:
        document = json.loads(raw.decode("utf-8-sig"), object_pairs_hook=unique_keys,
                              parse_float=finite_number, parse_constant=finite_number)
    except json.JSONDecodeError as error:
        raise ValueError(f"올바른 JSON을 입력하세요. {error.lineno}행 {error.colno}열") from error
    if not isinstance(document, dict) or type(document.get("version")) is not int or document["version"] != 1:
        raise ValueError('JSON 최상위 객체에 "version": 1을 지정하세요.')
    cases = document.get("cases")
    if not isinstance(cases, list) or not cases:
        raise ValueError('"cases"에 검사 사례를 한 개 이상 입력하세요.')

    ids = set()
    for index, case in enumerate(cases, start=1):
        if not isinstance(case, dict) or not all(text_present(case.get(key)) for key in ("id", "question")):
            raise ValueError(f"사례 {index}에 id와 question을 비어 있지 않은 문자열로 입력하세요.")
        case_id = case["id"]
        if case_id != case_id.strip():
            raise ValueError(f"사례 {index}의 id 앞뒤 공백을 지우세요.")
        if case_id in ids:
            raise ValueError(f"사례 ID가 중복되었습니다. {case_id}")
        ids.add(case_id)
        rules = case.get("rules")
        if not isinstance(rules, list) or not rules:
            raise ValueError(f"사례 {case_id}에 검사 규칙을 한 개 이상 입력하세요.")
        for rule_index, rule in enumerate(rules, start=1):
            validate_rule(case_id, rule_index, rule)
        for side, label in SIDE_LABELS.items():
            response = case.get(side)
            if response is not None and not isinstance(response, dict):
                raise ValueError(f"사례 {case_id}의 {label} 답변에는 객체 또는 null을 입력하세요.")
    return cases


def validate_rule(case_id, index, rule):
    place = f"사례 {case_id}의 규칙 {index}"
    kind = rule.get("type") if isinstance(rule, dict) else None
    if not isinstance(kind, str) or kind not in RULE_LABELS or not text_present(rule.get("field")):
        raise ValueError(f"{place}에 type과 검사할 필드명(field)을 지정하세요.")
    if kind == "required":
        if "expected" in rule:
            raise ValueError(f"{place}의 required 규칙에는 expected가 필요하지 않습니다.")
        return
    expected = rule.get("expected")
    if kind == "quote" and not text_present(expected):
        raise ValueError(f"{place}의 quote 규칙에 비어 있지 않은 필수 인용 문구를 입력하세요.")
    if kind == "equals" and not (text_present(expected) or type(expected) in (bool, int, Decimal)):
        raise ValueError(f"{place}의 equals 규칙에 문자열, 숫자 또는 참·거짓 값을 입력하세요.")


def display(value):
    if isinstance(value, Decimal):
        return str(value)
    if isinstance(value, list):
        return "[" + ", ".join(display(item) for item in value) + "]"
    if isinstance(value, dict):
        return "{" + ", ".join(f"{display(key)}: {display(value[key])}" for key in sorted(value)) + "}"
    return json.dumps(value, ensure_ascii=False)


def same_value(value, expected):
    if type(expected) in (int, Decimal):
        return type(value) in (int, Decimal) and value == expected
    return type(value) is type(expected) and value == expected


def check_rule(rule, response):
    kind = rule["type"]
    value = response.get(rule["field"])
    expected = rule.get("expected")
    if not field_present(value):
        reason = "값이 비어 있거나 응답에 항목이 없습니다."
    elif kind == "equals" and not same_value(value, expected):
        reason = "정답값과 일치하지 않습니다."
    elif kind == "quote" and (not isinstance(value, str) or expected not in value):
        reason = "필수 인용 문구가 응답에 없습니다."
    else:
        reason = ""
    return {
        "field": rule["field"],
        "rule": RULE_LABELS[kind],
        "expected": "비어 있지 않은 값" if kind == "required" else display(expected),
        "actual": display(value) if rule["field"] in response else "항목 없음",
        "reason": reason,
    }


def check_response(response, rules):
    if response is None:
        return "missing", [{"field": "", "rule": "응답 확인", "expected": "저장된 답변", "actual": "응답 없음",
                            "reason": "저장된 답변이 없어 미검사로 표시했습니다."}]
    checks = [check_rule(rule, response) for rule in rules]
    return ("fail" if any(check["reason"] for check in checks) else "pass"), checks


def evaluate(cases):
    results = []
    for case in cases:
        baseline = check_response(case.get("baseline"), case["rules"])
        candidate = check_response(case.get("candidate"), case["rules"])
        transition = TRANSITIONS.get((baseline[0], candidate[0]), ("missing", "미검사"))
        results.append({"id": case["id"], "question": case["question"], "transition": transition,
                        "baseline": baseline, "candidate": candidate})
    return results
