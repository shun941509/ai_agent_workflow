"""UTF-8 문의 CSV에서 원문과 규칙 기반 분류 제안을 만든다."""

import csv
from io import StringIO


MAX_CSV_BYTES = 2 * 1024 * 1024
MAX_ID_BYTES = 256
MAX_INQUIRIES = 5_000
ID_HEADERS = {"id", "문의 id"}
TEXT_HEADERS = {"inquiry", "문의 내용"}
KEYWORDS = {
    "배송": ("배송", "택배", "송장", "운송장", "도착", "수령"),
    "환불": ("환불", "반품", "결제 취소", "주문 취소", "반송"),
    "계정": ("계정", "로그인", "비밀번호", "회원가입", "인증번호"),
    "상품": ("상품 정보", "상품 불량", "제품 불량", "불량", "고장", "하자", "재고", "사이즈", "색상", "품절"),
    "기타": (),
}


def find_suggestions(text):
    suggestions = []
    for category, terms in KEYWORDS.items():
        matches = [(position, -len(term), term) for term in terms if (position := text.find(term)) >= 0]
        if matches:
            evidence = min(matches)[2]
            suggestions.append({"category": category, "evidence": evidence})
    return suggestions


def find_columns(header):
    names = [name.strip().casefold() for name in header]
    if "" in names or len(set(names)) != len(names):
        raise ValueError("CSV 열 이름은 비워 두거나 중복해서 지정할 수 없습니다.")
    identifiers = [index for index, name in enumerate(names) if name in ID_HEADERS]
    inquiries = [index for index, name in enumerate(names) if name in TEXT_HEADERS]
    if len(identifiers) != 1 or len(inquiries) != 1:
        raise ValueError("CSV에는 id와 inquiry 또는 문의 ID와 문의 내용에 해당하는 열이 각각 하나 있어야 합니다.")
    return identifiers[0], inquiries[0]


def load_inquiries(source):
    if source.suffix.lower() != ".csv" or not source.is_file():
        raise ValueError("읽을 수 있는 로컬 CSV 파일 한 개를 지정하세요.")
    with source.open("rb") as stream:
        raw = stream.read(MAX_CSV_BYTES + 1)
    if len(raw) > MAX_CSV_BYTES:
        raise ValueError("2 MiB 이하의 CSV를 선택하세요.")
    text = raw.decode("utf-8-sig")
    if "\x00" in text:
        raise ValueError("CSV에 저장할 수 없는 NUL 문자가 있습니다.")

    csv.field_size_limit(MAX_CSV_BYTES)
    reader = csv.reader(StringIO(text, newline=""), strict=True)
    inquiries = []
    identifiers = set()
    try:
        header = next(reader, [])
        id_column, inquiry_column = find_columns(header)
        for row in reader:
            if not row:
                continue
            line = reader.line_num
            if len(row) != len(header):
                raise ValueError(f"CSV {line}행에서 열 개수가 머리글과 다릅니다.")
            inquiry_id, content = row[id_column].strip(), row[inquiry_column]
            if not inquiry_id or not content.strip():
                raise ValueError(f"CSV {line}행의 문의 ID와 문의 내용을 입력하세요.")
            if len(inquiry_id.encode("utf-8")) > MAX_ID_BYTES:
                raise ValueError(f"CSV {line}행의 문의 ID를 UTF-8 기준 {MAX_ID_BYTES}바이트 이하로 입력하세요.")
            if inquiry_id in identifiers:
                raise ValueError(f"CSV {line}행의 문의 ID가 중복되었습니다.")
            if len(inquiries) >= MAX_INQUIRIES:
                raise ValueError(f"CSV 한 개에는 문의를 {MAX_INQUIRIES:,}건까지 넣을 수 있습니다.")
            identifiers.add(inquiry_id)
            inquiries.append({"id": inquiry_id, "text": content, "suggestions": find_suggestions(content)})
    except csv.Error as error:
        raise ValueError(f"CSV {reader.line_num}행의 따옴표 또는 필드 길이를 확인하세요.") from error
    if not inquiries:
        raise ValueError("CSV에 문의가 한 건 이상 있어야 합니다.")
    return {"version": 1, "categories": list(KEYWORDS), "inquiries": inquiries}
