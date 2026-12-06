# Web Development Starter Template

**개발 작업 대장**은 한 PC에서 개발 작업을 기록하고 찾아보는 한국어 웹 앱이다. 화면, REST API, SQLite 스키마, 샘플 여섯 건과 테스트가 들어 있다. Python과 브라우저가 설치된 PC에서는 인터넷 연결이나 패키지 설치 없이 실행할 수 있다.

## OpenCode Agent로 작업 대장 만들기

내려받은 템플릿을 풀고 이 README가 있는 폴더를 OpenCode로 열어요. Python 3.11 이상과 도구 호출을 지원하는 이 PC의 모델을 준비하세요. 기본 설정은 `http://127.0.0.1:11434/v1`의 `qwen3:8b` 모델입니다. 다른 모델을 사용하면 `opencode.json`의 모델 ID, `model`, `small_model`을 바꾸세요.

`/development-ledger`를 입력하면 Agent가 [작업 대장 Skill](.opencode/skills/development-ledger/SKILL.md)을 불러 `output/development-task-ledger.zip`을 만듭니다. 내 작업을 담으려면 `/development-ledger "C:\work\tasks.json"`을 입력하세요. JSON 파일에는 예를 들어 `[{"title":"릴리스 점검","status":"doing","priority":"high"}]`를 넣을 수 있습니다. 결과 ZIP을 풀고 `start.cmd`를 실행하세요.

## 처음 실행하기

1. ZIP을 **모두 압축 풀기**로 쓰기 가능한 폴더에 푼다. `run.py`, `start.cmd`, 이 README가 함께 있는 폴더를 연다.
2. Windows에서 **start.cmd**를 두 번 누른다. 또는 그 폴더에서 PowerShell을 열고 아래 명령을 실행한다. Python 3.11 이상과 기본 `sqlite3` 모듈이 필요하다.

   ```powershell
   python run.py
   ```

3. 서버 창을 열어 둔 채 브라우저 주소 표시줄에 `http://127.0.0.1:8765`를 입력한다. **개발 작업 대장**에 샘플 작업 여섯 건이 보이면 준비가 끝났다.
4. 종료하려면 서버 창에서 **Ctrl+C**를 누른다. 다음 실행에서 저장한 작업이 다시 열린다.

포트가 사용 중이면 `python run.py --port 8770`으로 시작해 브라우저에서도 포트를 8770으로 바꾼다. Python 명령을 찾지 못하면 `py -3 --version`으로 로컬 Windows 런처를 확인하고, 3.11 이상이면 `py -3 run.py`를 사용한다. 실행 환경을 확인하려면 `python -c "import sys, sqlite3; print(sys.version, sqlite3.sqlite_version)"`을 입력한다.

## 첫 작업을 기록하기

- **새 작업**을 누르고 **작업명**에 ‘첫 릴리스 점검’을 입력한다. **상태**를 **진행 중**, **우선순위**를 **높음**으로 바꾸고 **저장**한다.
- **진행 중**을 누르고 **작업 검색**에 ‘릴리스’를 입력한다. **우선순위**도 **높음**으로 지정하면 세 조건을 모두 만족하는 작업이 보인다.
- 목록에서 작업명을 눌러 설명을 수정한다. 전체 목록으로 돌아가려면 검색어를 지우고 우선순위를 **전체**, 상태를 **전체 작업**으로 바꾼다.
- 삭제하려면 해당 작업을 열어 **삭제**를 누른 뒤 대상 작업명을 확인하고 삭제를 확정한다.

## 데이터와 테스트

기본 DB는 프로젝트 안의 `data/tasks.sqlite3`다. 데이터를 백업할 때는 서버를 먼저 종료한 뒤 파일을 복사한다. 기존 대장을 보존하면서 처음부터 연습하려면 `python run.py --db data/practice.sqlite3`로 새 경로를 지정한다. 서버 시작 없이 저장소만 준비하려면 `python run.py --init-only`를 실행한다.

```powershell
python -m unittest discover -s tests -v
```

자동 시험은 임시 DB와 임시 포트를 사용한다. [검증 환경과 결과](TEST_REPORT.md) · [개발·확장 방법](DEVELOPMENT_GUIDE.md)

## 프로젝트 문서

| 궁금한 내용 | 문서 |
| --- | --- |
| 어떤 기능을 예제로 삼았나? | [기능 명세](PROJECT_SPEC.md) · [업무 용어](GLOSSARY.md) |
| 요청과 데이터가 어디로 흐르나? | [구조와 데이터베이스](ARCHITECTURE.md) · [실행 환경 선택](docs/adr/0001-offline-runtime.md) |
| 다른 화면에서 API를 어떻게 호출하나? | [API 계약과 PowerShell 예제](API_SPEC.md) |
| 코드를 어떻게 바꾸고 검증하나? | [개발 가이드](DEVELOPMENT_GUIDE.md) · [작업 지침](AGENTS.md) |
| 무엇으로 제작했고 어떤 항목을 시험했나? | [도구·스킬 사용 기록](SKILL_USAGE.md) · [시험 보고서](TEST_REPORT.md) · [변경 이력](CHANGELOG.md) |
