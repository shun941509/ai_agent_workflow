# Web Development Starter Template · 웹 프로젝트 제작기

**내가 정한 항목으로 데이터를 관리하는 웹앱을 만드는 도구**다. ‘비품 대장’에 비품명·수량·점검일을 지정하면, 이 세 항목으로 비품을 등록하고 검색하는 웹앱을 ZIP으로 받는다. 생성된 앱에는 직접 수정할 수 있는 서버, 화면, SQLite 저장소 초기화 코드와 문서가 들어 있다.

## OpenCode Agent에게 웹앱 생성 요청하기

Python 3.11 이상이 설치된 PC에서 압축을 푼 `web-project-maker` 폴더를 OpenCode로 엽니다. 템플릿은 도구 호출을 지원하는 이 PC의 모델을 사용합니다. 기본 설정은 `http://127.0.0.1:11434/v1`의 `qwen3:8b`입니다. 다른 로컬 서버나 모델을 쓰려면 `opencode.json`의 연결 주소와 모델 ID를 맞추세요.

- OpenCode 대화 입력창에 `/web-project`를 입력하면 비품 대장 샘플로 웹앱 ZIP을 만듭니다.
- 내 설계로 만들려면 `/web-project "C:\work\비품 대장.json"`을 입력하세요. UTF-8 JSON의 `name`에 앱 이름을, `fields`에 각 입력 항목의 `label`, `kind`, `required`를 지정합니다. 형식은 `text`, `number`, `date`에서 고릅니다. [샘플 설계 원본](blueprint/project.json)

Agent가 `web-project` Skill을 호출하면 `output/generated-web-app.zip`이 생성됩니다. 압축을 별도 폴더에 풀고 `generated-web-app`의 **start.cmd**를 실행하세요. [웹 프로젝트 제작 Skill](.opencode/skills/web-project/SKILL.md)

## 1. 제작기 실행

1. Studio의 **예제 템플릿 → 웹 개발 → 전문가 → 웹 프로젝트 제작기**에서 **제작기 소스 ZIP 내려받기**를 선택한다. 받은 ZIP을 쓰기 가능한 폴더에 **모두 압축 풀기** 한다.
2. `web-project-maker` 폴더에서 **start.cmd**를 두 번 누른다. 또는 그 폴더의 PowerShell에서 `python run.py`를 실행한다. Python 3.11 이상과 내장 SQLite 모듈이 필요하다. 기존 설치는 `python -c "import sys, sqlite3; print(sys.version, sqlite3.sqlite_version)"`으로 확인할 수 있다.
3. 서버 창을 열어 둔 채 브라우저에서 **http://127.0.0.1:8780**을 연다. 별도 설치, 로그인, API 키는 필요하지 않다.

## 2. 내 웹앱 만들기

1. 제작기에서 **비품 대장**을 열고 **입력 화면 미리보기**에서 문자·숫자·날짜 입력을 살펴본다.
2. **새 설계**를 선택하고 프로젝트 이름에 **회의실 비품**을 입력한다. 첫 항목 이름은 **비품명**으로 정하고 텍스트·필수를 선택한다.
3. **항목 추가**를 눌러 **수량**을 숫자 형식으로 만든다. 필요하면 **점검일**을 날짜 형식으로 추가한다.
4. **설계 저장 → 웹앱 ZIP 내려받기**를 선택한다. 편집한 경우 먼저 저장해야 최신 내용으로 ZIP을 받을 수 있다.

## 3. 생성된 앱 실행

방금 받은 `web-project-번호.zip`을 **다른 폴더**에 푼다. 그 안의 `generated-web-app`에서 **start.cmd** 또는 `python run.py`를 실행하고 **http://127.0.0.1:8781**을 연다. **새 레코드**에서 비품명 ‘회의실 마이크’와 수량 2를 저장하고 다시 검색해 본다. 제작기 창을 닫아도 생성된 앱을 사용할 수 있다.

서버를 종료할 때는 각 서버 창에서 **Ctrl+C**를 누른다. 포트가 이미 사용 중이면 해당 폴더에서 `python run.py --port 8790`을 실행하고 브라우저 주소도 8790으로 바꾼다. 각 앱에서 저장한 내용은 같은 폴더의 DB로 다시 실행하면 유지된다.

## 검증과 문서

각 프로젝트의 `run.py`가 있는 폴더에서 `python -m unittest discover -s tests -v`로 자체 테스트를 실행할 수 있다. 제작기 시험에는 실제로 ZIP을 만들고 그 안의 소스를 점검하는 검사가 포함된다.

| 찾는 내용 | 문서 |
| --- | --- |
| 요구사항, 제작기와 생성 앱의 관계 | [기능 명세](PROJECT_SPEC.md) · [구조](ARCHITECTURE.md) |
| 설계 CRUD와 ZIP 응답 | [API 명세](API_SPEC.md) |
| 소스 수정, 저장소 초기화, 재패키징 | [개발 가이드](DEVELOPMENT_GUIDE.md) · [작업 지침](AGENTS.md) |
| 사용한 역할과 스킬, 검증 범위 | [도구 사용 기록](SKILL_USAGE.md) · [시험 보고서](TEST_REPORT.md) · [변경 이력](CHANGELOG.md) |
