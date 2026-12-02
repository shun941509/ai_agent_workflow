# 제작기 REST API

기본 주소는 `http://127.0.0.1:8780`이다. 변경 본문은 UTF-8 JSON이며 `Content-Type: application/json`을 사용한다.

| 메서드·경로 | 요청 | 성공 응답 |
| --- | --- | --- |
| GET /api/projects | 선택적 q, kind | 200, `{"projects":[…]}` |
| POST /api/projects | name, fields | 201, `{"project":{…}}` |
| GET /api/projects/{id} | 양의 정수 번호 | 200, 단건 project와 ETag |
| PUT /api/projects/{id} | name, fields 전체와 If-Match | 200, 갱신된 project와 ETag |
| DELETE /api/projects/{id} | If-Match | 204, 본문 없음 |
| GET /api/projects/{id}/download.zip | 선택적 If-Match | 200, application/zip, 파일명 web-project-{id}.zip |

### 설계 본문

```json
{
  "name": "회의실 비품",
  "fields": [
    {"label": "비품명", "kind": "text", "required": true},
    {"label": "수량", "kind": "number", "required": true},
    {"label": "점검일", "kind": "date", "required": false}
  ]
}
```

이름은 1~60자, 항목명은 1~30자이며 앞뒤 공백을 정리한다. 한 설계에는 이름이 서로 다른 항목을 1~8개 둔다. `kind`는 `text`, `number`, `date` 중 하나이고 `required`는 JSON 불리언이다. 서버는 설계에 `id`, `revision`, UTC 수정 시각 `updated_at`을 부여한다.

`q`는 최대 120자로 프로젝트 이름이나 항목 이름을 찾는다. `kind`는 해당 형식의 필드가 하나 이상 있는 설계를 고른다. 두 조건을 함께 지정해도 각 결과에는 설계의 전체 필드가 들어 있다.

### 판 충돌과 오류

단건 조회 후 응답 ETag(예: `"1"`)를 수정·삭제 요청의 `If-Match` 헤더에 그대로 넣는다. 이 헤더를 생략하면 428, 이미 다른 판이 저장됐으면 412가 반환된다. 최신 설계를 다시 읽고 변경할 내용을 확인한다. ZIP 요청에서도 특정 판을 지정할 수 있다. 이미 삭제된 설계는 404를 반환한다.

오류는 `{"error":"설명"}` 형식으로 전달한다. 잘못된 본문·검색값은 400, 허용하지 않은 출처는 403, 잘못된 메서드는 405, 너무 큰 본문은 413, 지원하지 않는 요청 본문 형식은 415를 사용한다.

### 생성된 앱에서 사용할 API

생성 앱에서는 `GET /api/schema`로 제목과 내부 필드 키를 확인하고 `/api/records`에서 실제 레코드를 관리한다. 예를 들어 프로젝트의 두 번째 숫자 항목이 수량이면 `f2`에 수량을 전달한다. 생성물에 들어 있는 **API_SPEC.md**에서 받는 값과 응답 형식을 확인할 수 있다.
