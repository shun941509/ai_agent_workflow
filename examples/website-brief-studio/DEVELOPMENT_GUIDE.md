# 개발 및 확장 가이드

## 로컬에서 수정하기

- 제작기 요청 해석은 [분석기](server/analyzer.py), 입력 계약은 [검증 모듈](server/model.py), SQLite 보존은 [저장 계층](server/database.py)에서 수정한다.
- 제작 화면은 [HTML](web/index.html)과 관련 모듈을 수정한 뒤 브라우저를 새로고침한다.
- 생성 사이트의 고정 원본은 [blueprint](blueprint/README.md)에 있다. 렌더러의 출력과 미리보기를 함께 검증하고, [내보내기 파일 목록](server/exporter.py)과 최상위 `release-files.txt`에 새 파일을 등록한다.
- DB 경로와 포트는 `config.ini`에서 바꿀 수 있다. `python run.py --port 8790 --db data/dev.sqlite3`로 개발 사본을 열거나 `--init-only`로 초기화 단계만 실행한다. 사용자 DB는 서버를 종료한 뒤 파일로 백업한다.

## 요구사항 입력 방식

일반 요청으로 사이트를 설명하거나 줄마다 알려줄 정보를 붙일 수 있다. 이름과 콘텐츠를 정확히 전달하려면 다음 형식으로 작성한다.

```text
사이트명: 우리 동네 책방
소개: 독서 모임과 책 소개를 안내합니다.
페이지: 소개, 프로그램, 일정, FAQ, 문의
기능: 검색, 문의 접수
분위기: 따뜻한 색
프로그램: 한 문장 낭독회 | 각자 고른 책에서 한 문장을 읽습니다.
일정: 토요일 오후 2시 | 모임 시작
FAQ: 준비물이 있나요? | 읽고 싶은 책을 가져오세요.
문의: 방문하기 전 궁금한 점을 남겨 주세요.
```

`|` 앞뒤가 각각 콘텐츠 항목의 제목과 본문이다. 문장에서 처리할 수 없는 내용을 찾으면 검토 목록에 남기므로 구성안을 열어 페이지 본문에 넣을지 판단한다. 저장 후에도 코드와 선언 데이터를 직접 편집할 수 있다. 이전 ZIP에는 그 ZIP을 만든 시점의 구성안이 들어 있다.

## 테스트와 배포

```powershell
python -m unittest discover -s tests -v
python package_project.py
```

패키징 명령은 기본으로 상위 폴더에 `website-brief-studio.zip`을 만든다. Studio 저장소 루트에서는 `python examples/website-brief-studio/package_project.py public/website-brief-studio.zip`으로 카탈로그 다운로드를 갱신한다.

선택적 브라우저 시험은 이미 설치된 Node.js, `@playwright/test`, Windows Chrome이 있는 PC에서 `python tests/browser_run.py`로 실행한다. Playwright의 기존 설치를 다른 위치에서 찾으려면 `NODE_PATH`에 `node_modules` 경로를 지정한다. Chrome 경로는 `BRIEF_CHROME`, 스크린샷 폴더는 `BRIEF_SCREENSHOTS`로 설정한다. 실제 두 번째 ZIP은 임시 폴더에 풀며, 제작기를 종료한 뒤 그 사이트만 연다.
