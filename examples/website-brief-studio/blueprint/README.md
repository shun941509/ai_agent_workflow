# 생성한 웹사이트

이 폴더에 수정 가능한 전체 소스와 사이트 구성 `site.json`이 들어 있습니다.

## Windows에서 실행

1. ZIP을 쓰기 가능한 폴더에 모두 풉니다.
2. Python 3.11 이상이 설치된 PC에서 **start.cmd**를 두 번 누릅니다. PowerShell에서는 이 폴더에서 `python run.py`를 실행합니다.
3. 브라우저에서 `http://127.0.0.1:8785`를 엽니다. 다른 포트를 쓰려면 `python run.py --port 8797`로 실행합니다.
4. 종료할 때 서버 창에서 **Ctrl+C**를 누릅니다.

## 사용

상단 메뉴를 눌러 만든 페이지를 둘러봅니다. 검색 기능을 포함한 사이트에서는 **사이트 검색**으로 제목과 내용, FAQ 또는 일정에 입력한 항목을 찾습니다. **문의 접수**를 포함했다면 문의 페이지에서 이름과 문의 내용을 입력해 **문의 남기기**를 누를 수 있습니다.

문의는 `data/inquiries.sqlite3`에 저장됩니다. 같은 컴퓨터에서 **로컬 문의 내역**을 열면 문의를 찾아 처리 완료로 표시하거나 직접 확인한 뒤 삭제할 수 있습니다. 생성 사이트는 한 PC에서 쓰는 개인용 예제이며, 이 서버에 접근할 수 있는 로컬 사용자는 문의 내역을 열 수 있습니다.

## 확장

- `site.json`은 제목, 소개, 배색, 페이지, 텍스트 검색·문의 기능 여부를 담습니다. 원본을 편집한 뒤 서버를 다시 시작합니다.
- `runtime/layout.py`는 HTML, `web/site.css`와 `web/site.js`는 외형과 테마를 맡습니다.
- `runtime/http.py`는 루프백 HTTP와 문의 REST API를 제공하고, `runtime/storage.py`는 SQLite 스키마와 저장을 관리합니다. 문의 API는 `GET/POST /api/inquiries`와 `GET/PATCH/DELETE /api/inquiries/{id}`입니다. POST는 `{"name":"이름","contact":"","message":"내용"}`, PATCH는 `{"status":"done"}` 또는 `{"status":"new"}`인 UTF-8 JSON입니다. 리스트의 `q`는 이름과 요청 내용, `status`는 처리 상태를 검색합니다. 문의 기능을 포함한 사이트에서만 제공됩니다.
- `python run.py --init-only`로 SQLite 파일을 준비합니다. `--db data/practice.sqlite3`를 지정하면 별도로 연습할 수 있습니다.
- `python -m unittest discover -s tests -v`로 페이지·검색·문의 저장 시험을 실행합니다. 임시 로컬 포트와 DB를 사용합니다.
- CSS에는 로컬 Astryx reset과 기초 토큰이 포함되어 있습니다. [라이선스](web/LICENSE-Astryx.txt)
