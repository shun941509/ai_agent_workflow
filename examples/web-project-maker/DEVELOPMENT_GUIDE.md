# 개발·유지보수 가이드

## 어느 파일을 수정할까

| 바꿀 부분 | 소스 |
| --- | --- |
| 제작기의 실행 옵션과 기본 포트 | [실행기](run.py) · [설정](config.ini) |
| 설계 편집과 미리보기, 저장·오류 상태 | [편집기](web/editor.js) · [화면 컨트롤러](web/app.js) · [서버 호출](web/api.js) |
| 저장할 수 있는 이름과 필드 | [설계 검증](server/model.py) · [스키마](server/schema.sql) |
| 서버 경로와 파일 다운로드 | [HTTP 처리기](server/http.py) · [생성 앱 내보내기](server/exporter.py) |
| 트랜잭션, 재시작, 샘플 | [저장 계층](server/database.py) · [초기 샘플](server/seed.sql) |
| ZIP을 받은 사람이 쓰는 앱 | [생성 앱 원본](blueprint/README.md) · [입력 규칙](blueprint/runtime/model.py) · [화면](blueprint/web/app.js) |
| 제작기 자체의 배포 파일 | [패키징 명령](package_project.py) · [배포 목록](release-files.txt) |

## 개발용 DB 사용

제작기 루트에서 `python run.py --db data/dev.sqlite3 --port 8790`을 실행한다. DB의 상대 경로는 `run.py`의 폴더 기준이다. `python run.py --init-only`로 저장소만 준비할 수도 있다. 샘플은 최초 초기화 때 한 번 생성된다. 빈 대장을 그대로 보존하므로 설계를 전부 삭제한 뒤 재실행해도 샘플이 돌아오지 않는다. 백업할 때는 해당 서버를 종료한 뒤 DB 파일을 복사한다.

## 생성 앱의 동작 바꾸기

예를 들어 새 필드 형식을 지원하려면 제작기 입력·API·SQLite 허용값과 미리보기를 수정한 다음, 생성 앱의 선언 로더, 입력 요소와 값 검증을 함께 갱신한다. 기존 필드 순서·키가 바뀌는 변경에는 저장된 레코드의 이행 경로가 필요하다. 제작기에서 설계만 수정해 새 ZIP을 내려받는 방식은 기존 생성 앱 DB를 이행하지 않는다.

생성 앱에 파일을 추가할 때는 `server/exporter.py`의 `BLUEPRINT_FILES`와 제작기의 `release-files.txt`를 함께 갱신한다. 내보내기 시험은 프로젝트 이름과 항목을 바꿔도 실행 코드가 같고 `project.json`만 바뀌는지 검사한다. 사용자가 정한 이름은 JSON 데이터로만 다룬다.

## 실행과 검증 명령

```powershell
python -m unittest discover -s tests -v
python package_project.py
```

두 번째 명령은 프로젝트의 상위 폴더에 `web-project-maker.zip`을 만든다. 같은 이름의 ZIP은 새 파일의 무결성 확인 후 교체된다. 출력 파일 경로를 인수로 지정할 수 있다. 원본 저장소에서는 루트에서 `python examples/web-project-maker/package_project.py public/web-project-maker.zip`을 실행한다.

**선택적 Windows 브라우저 시험**은 `python tests/browser_run.py`로 실행한다. Python, Chrome, Node.js, `@playwright/test`가 이미 설치된 개발 PC용이다. 다른 폴더에 설치된 Playwright는 `NODE_PATH`에 그 `node_modules` 경로를 지정해 사용할 수 있다. `MAKER_CHROME`은 Chrome 실행 파일 경로, `MAKER_SCREENSHOTS`는 스크린샷 저장 폴더다. 브라우저 도구가 없는 환경에서는 [README의 두 ZIP 실행 절차](README.md)를 직접 따라 확인할 수 있다.

이 시험은 임시 제작기에서 설계를 작성해 ZIP을 받고 제작기를 종료한다. 압축을 푼 사본의 자체 테스트를 실행한 뒤, 생성 앱 서버만 시작해 레코드 등록·필수값 검사·검색·수정·삭제를 확인한다. [검증 결과](TEST_REPORT.md)
