# 제작기 REST API

기본 주소는 `http://127.0.0.1:8784`다. JSON 요청 본문은 UTF-8이며 `Content-Type: application/json`으로 전송한다.

| 메서드와 경로 | 입력 | 정상 응답 |
| --- | --- | --- |
| GET /api/sample | 없음 | 200, `{"brief":"동네 공방 예시"}` |
| POST /api/analyze | `{"brief":"한국어 요구사항"}` | 200, `{"plan":{…}}` |
| GET /api/projects | 선택적 `q`, `theme` | 200, `{"projects":[…]}` |
| POST /api/projects | `{"brief":"원문","plan":{…}}` | 201, `{"project":{…}}` |
| GET /api/projects/{id} | 프로젝트 번호 | 200, 단건과 ETag |
| PUT /api/projects/{id} | 원문 및 구성안 전체, If-Match | 200, 단건과 ETag |
| DELETE /api/projects/{id} | If-Match | 204 |
| GET /api/projects/{id}/preview | 선택적 `page` 또는 `q` | HTML |
| GET /api/projects/{id}/download.zip | 선택적 If-Match | 200, application/zip |

## 사이트 구성안 JSON

원문은 4,000자까지 입력한다. 구성안의 사이트 이름은 80자까지, 소개는 1,500자까지다. 페이지는 첫 번째 홈을 포함해 1~6개다. 페이지 본문은 1,500자, 콘텐츠 항목은 페이지당 최대 12개이며 항목 제목은 120자, 본문은 800자 이내다.

```json
{
  "title": "동네 공방",
  "summary": "이웃과 함께 손으로 만드는 법을 배웁니다.",
  "theme": "warm",
  "pages": [
    {"slug": "home", "title": "홈", "body": "", "items": []},
    {"slug": "faq", "title": "자주 묻는 질문", "body": "",
     "items": [{"title": "처음이어도 참여할 수 있나요?", "body": "기본 도구 사용법부터 안내합니다."}]}
  ],
  "features": {"search": true, "inquiries": false},
  "review": []
}
```

페이지 ID는 `home`, `about`, `services`, `schedule`, `faq`, `contact`다. 저장 요청의 페이지 배열 순서대로 탐색 메뉴가 표시된다. 분위기는 `calm`, `warm`, `contrast` 중 하나이고 기능은 불리언이다. `inquiries`를 켜려면 `contact`가 필요하다. `review`에는 사용자가 확인할 문장이 최대 24개 들어 있다. 목록과 미리보기의 검색어는 120자, JSON 요청 본문은 1 MiB까지 처리한다.

단건 프로젝트에는 `id`, `revision`과 UTC의 `updated_at`이 붙는다. 변경 시 단건 조회에서 받은 ETag를 `If-Match`로 보낸다. JSON 오류 본문은 `{"error":"해당 오류의 설명"}` 형태다. 필수 변경 헤더가 없으면 428, 판이 달라졌으면 412, 이미 삭제된 프로젝트는 404를 반환한다.

## 생성 사이트

기본 주소는 `http://127.0.0.1:8785`다. 페이지 탐색은 `GET /?page=faq`와 같은 주소, 사이트 검색은 `GET /?q=부제`를 사용한다. 미리보기도 같은 렌더러로 페이지와 검색을 표시한다.

문의 기능을 포함한 사본에서는 `GET/POST /api/inquiries`와 `GET/PATCH/DELETE /api/inquiries/{id}`를 제공한다. POST에 필수값 `name`, `message`와 선택값 `contact`를 보내면 SQLite에 접수한다. PATCH의 `status`는 `new` 또는 `done`이다. `/inquiries` 화면에서 저장된 문의를 검색하고 처리 상태로 필터링할 수 있다. 생성 사본의 자세한 사용법은 [생성 사이트 실행 가이드](blueprint/README.md)에 있다.
