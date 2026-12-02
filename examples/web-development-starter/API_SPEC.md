# 개발 작업 REST API

기본 주소는 `http://127.0.0.1:8765`다. 브라우저와 API가 같은 주소와 포트를 사용한다. POST·PUT의 요청 본문은 UTF-8 JSON 객체이며 `Content-Type: application/json` 헤더가 필요하다.

| 메서드와 경로 | 입력 | 성공 응답 |
| --- | --- | --- |
| GET /api/tasks | 선택적 쿼리 `q`, `status`, `priority` | 200, `{"tasks":[…]}`, 번호 내림차순 |
| POST /api/tasks | 제목 필수, 그 외 편집 필드는 선택 | 201, `{"task":{…}}`, 새 주소를 Location으로 반환 |
| GET /api/tasks/{id} | 양의 정수 번호 | 200, `{"task":{…}}` |
| PUT /api/tasks/{id} | 편집 가능한 네 필드 전체 | 200, `{"task":{…}}` |
| DELETE /api/tasks/{id} | 번호 | 204, 본문 없음 |

| 필드 | 규칙 |
| --- | --- |
| id | 서버에서 발급하는 작업 번호. 삭제 후 다른 작업에 재사용하지 않는다. |
| title | 앞뒤 공백을 제거한 문자열 1~120자 |
| description | 앞뒤 공백을 제거한 문자열 0~2,000자. 생성 시 기본값은 빈 문자열 |
| status | `todo`(할 일), `doing`(진행 중), `done`(완료). 기본값 `todo` |
| priority | `low`(낮음), `normal`(보통), `high`(높음). 기본값 `normal` |
| created_at, updated_at | 서버가 UTC로 기록하는 생성·수정 시각. ISO 8601 문자열 |

목록의 검색어는 120자까지이며 제목 또는 설명에 포함된 문자열을 찾는다. 영문 ASCII 대소문자를 구분하지 않는다. 상태·우선순위는 검색과 동시에 적용되며, 빈 값은 해당 조건을 해제한다. 일치하는 작업이 없으면 빈 배열을 반환한다.

## 요청 예제

로컬 서버를 실행한 상태에서 다음 코드를 PowerShell에 붙여 넣으면 실제 DB에 예제 작업 한 건이 추가된다. `$item.task.id`가 새 작업의 번호다.

```powershell
$base = 'http://127.0.0.1:8765'
$json = @{ title = '오류 문구 검토'; status = 'doing'; priority = 'high' } | ConvertTo-Json
$item = Invoke-RestMethod -Method Post -Uri "$base/api/tasks" -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($json))
$item.task
(Invoke-RestMethod "$base/api/tasks?status=doing&priority=high").tasks
```

단건 조회·생성·수정 응답의 `ETag`에는 따옴표가 포함된다. 다른 창에서 저장한 작업을 덮어쓰지 않으려면 읽은 ETag를 수정·삭제 시 `If-Match`로 그대로 보낸다. 값이 달라졌으면 412가 돌아온다. 최신 작업을 다시 읽고 내용을 확인한 다음 반영한다. 헤더를 생략한 API 호출은 현재 버전에 적용된다.

## 오류 처리

오류 본문 예시는 `{"error":"작업을 찾을 수 없습니다."}`다.

| 상태 | 원인 또는 다음 동작 |
| --- | --- |
| 400 | 필수값·문자 수·열거값·검색 조건·JSON 형식 확인 |
| 403 | 로컬 주소와 요청 출처 확인 |
| 404 | 작업 번호 또는 정적 파일 경로 확인 |
| 405 | 해당 경로의 Allow 헤더에서 허용 메서드 확인 |
| 412 | 다른 창에서 수정한 작업을 다시 조회 |
| 413 / 415 | 본문을 32 KiB 이하로 줄이거나 JSON Content-Type 지정 |
| 500 / 503 | 로컬 파일 접근 권한 확인 또는 DB 사용이 끝난 뒤 다시 시도 |
