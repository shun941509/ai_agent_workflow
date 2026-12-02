# 레코드 API

기본 주소는 `http://127.0.0.1:8781`이다. 수정 요청이 보내는 본문은 UTF-8 JSON이다. 텍스트와 검색어 길이는 유니코드 코드포인트 수로 센다. 숫자도 표에 보이는 문자열의 일부로 찾을 수 있다. 예를 들어 `0.00001`은 `0.0000` 검색에 포함된다.

| 요청 | 입력과 성공 응답 |
| --- | --- |
| GET /api/schema | 프로젝트 이름 및 key·label·kind·required가 들어 있는 필드 목록 |
| GET /api/records | 선택적 q(최대 200자), field(빈 값 또는 f1 등의 키). 번호 내림차순의 `{"records":[...]}` |
| POST /api/records | `{"values":{...}}`로 생성. 201과 `{"record":{"id":3,"revision":1,"values":{...}}}` |
| GET /api/records/{id} | 200, 단건 record 객체와 ETag |
| PUT /api/records/{id} | values 전체를 교체. 200, 변경된 record |
| DELETE /api/records/{id} | 204, 본문 없음 |

`values` 키는 `/api/schema`에서 얻는다. 문자열은 앞뒤 공백을 제거한 한 줄 200자까지다. 숫자는 유한한 JSON 숫자이며 절댓값 1조 이하다. 날짜는 유효한 YYYY-MM-DD 문자열이다. 선택 항목의 빈 값은 null로 보관한다. PUT·DELETE에는 단건 응답의 ETag(예: `"1"`)를 `If-Match` 헤더에 그대로 넣는다.

오류 응답은 `{"error":"한국어 안내"}` 형식이다. 400은 입력이나 검색 조건, 403은 주소·출처, 404는 없는 대상, 405는 메서드, 412는 오래된 버전, 413은 본문 32 KiB 초과, 415는 본문 형식, 428은 버전 헤더 누락을 뜻한다. 503이면 저장소가 사용 중이므로 잠시 뒤 다시 요청한다.
