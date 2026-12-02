# 개발·유지보수 가이드

## 파일에서 기능 찾기

| 변경하려는 부분 | 시작할 곳 |
| --- | --- |
| 포트·DB 경로와 실행 옵션 | [config.ini](config.ini), [실행 진입점](run.py), [Windows 실행기](start.cmd) |
| 표·검색·편집 창의 마크업 | [화면](web/index.html), [스타일](web/styles.css) |
| 검색 상태·목록 렌더링과 테마 | [목록 컨트롤러](web/app.js), [테마 선택](web/theme.js) |
| 편집 충돌·삭제 확인·API 요청 | [편집 창](web/editor.js), [공통 요청 함수](web/api.js) |
| HTTP 경로와 응답 헤더 | [HTTP 서버](server/http.py) |
| 입력 필드·허용값과 DB 질의 | [검증 규칙](server/model.py), [저장 계층](server/database.py) |
| 테이블과 첫 실행 데이터 | [스키마](server/schema.sql), [샘플](server/seed.sql) |
| 검증과 배포 | [API 시험](tests/test_api.py), [DB 시험](tests/test_database.py), [자산·배포 시험](tests/test_distribution.py), [브라우저 시험](tests/browser.cjs), [패키징](package_project.py) |

## 설정과 작업 주기

`config.ini`의 `[server] port`는 1~65535 사이의 포트, `[storage] database`는 DB 파일 경로다. `--port`와 `--db`가 각각 설정을 덮어쓴다. 상대 DB 경로는 `run.py`가 있는 폴더를 기준으로 계산한다. 쓰기 가능한 경로를 선택해야 하며 정적 파일을 제공하는 `web/` 안에는 DB를 둘 수 없다.

평소 사용하는 대장과 분리해 개발하려면 프로젝트 폴더에서 이 명령을 사용한다.

```powershell
python run.py --port 8770 --db data/dev.sqlite3
```

화면 파일을 고친 뒤에는 브라우저를 새로고침한다. Python 파일이나 설정을 고친 뒤에는 서버를 종료하고 같은 명령으로 다시 시작한다. 요청 로그는 서버 창에서 확인할 수 있다.

## 필드를 하나 추가하는 예

작업에 ‘예상 소요 시간’을 넣으려면 먼저 단위와 빈 값의 의미를 정한다. 이어서 새 DB의 스키마와 샘플, 기존 DB의 스키마 버전을 올리는 이행 절차를 작성한다. 쓰기 트랜잭션 안에서 열 추가와 버전 변경이 함께 완료되어야 한다. 버전 번호만 바꾸면 기존 대장은 열리지 않는다.

저장 계층의 INSERT·UPDATE와 입력 검증을 수정하고, HTTP 응답 및 편집 폼에 같은 필드를 반영한다. 새 작업, 기존 작업 변경, 이전 버전 DB 열기, 잘못된 값의 네 경로를 테스트한 뒤 [API 명세](API_SPEC.md)와 [변경 이력](CHANGELOG.md)을 갱신한다.

## 검증과 재패키징

- **기본 검증**은 `python -m unittest discover -s tests -v`로 실행한다. 개인 DB 또는 실행 중인 서버가 필요하지 않다.
- **선택적 브라우저 자동 시험**은 이 PC의 브라우저와 임시 서버를 사용한다. Node.js와 `@playwright/test`가 이미 설치된 환경에서 `node tests/browser.cjs`로 실행한다. 다른 폴더의 기존 설치를 사용하려면 PowerShell에서 `$env:NODE_PATH`에 그 `node_modules` 경로를 지정한다. `STARTER_CHROME`은 Chrome 실행 파일, `STARTER_PYTHON`은 Python 실행 파일을 지정한다. `STARTER_SCREENSHOTS`를 지정하면 해당 폴더에 확인용 이미지를 저장한다. 이 도구가 없는 PC에서는 [시험 보고서](TEST_REPORT.md)의 동작을 브라우저에서 직접 확인할 수 있다.
- **ZIP 재생성**은 `python package_project.py`로 실행한다. 프로젝트 폴더의 상위에 `web-development-starter.zip`이 생긴다. 출력할 경로를 인수로 지정할 수 있다. 같은 이름의 기존 ZIP은 새 파일 검사가 끝난 뒤 교체한다.
- 새 배포 파일을 추가하면 `package_project.py`의 `RELEASE_FILES`에도 등록한다. 편집한 설정에 개인 파일 경로가 남아 있는지 확인하고, ZIP을 새 폴더에 푼 뒤 그 사본에서 기본 검증과 첫 실행을 반복한다.
