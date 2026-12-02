# 생성한 웹 프로젝트

이 폴더는 한 PC에서 레코드를 등록하고 조회하는 한국어 웹앱 전체 소스다. 프로젝트 이름과 입력 항목은 [project.json](project.json)에 들어 있다.

1. ZIP을 쓰기 가능한 폴더에 모두 푼다.
2. Python 3.11 이상이 설치된 Windows PC에서 **start.cmd**를 실행한다. PowerShell에서는 이 파일이 있는 폴더에서 `python run.py`를 실행해도 된다.
3. 브라우저에서 `http://127.0.0.1:8781`을 연다. 첫 실행에서 생성되는 두 예시 행으로 화면을 확인한다.
4. **새 레코드**를 눌러 입력한 뒤 **저장**한다. **검색 범위**에서 항목을 고르고 **레코드 검색**에 값을 입력하면 해당 열의 값만 검색한다. 행의 **편집**에서 수정하거나 **삭제 → 삭제 확인**으로 삭제한다.
5. 종료할 때 서버 창에서 **Ctrl+C**를 누른다. 다음 실행 시 데이터가 유지된다.

포트 사용 중이면 `python run.py --port 8782`로 시작하고 주소의 포트도 바꾼다. 서버를 시작하지 않고 DB만 준비하려면 `python run.py --init-only`를 실행한다. `python -m unittest discover -s tests -v`가 임시 DB에서 이 사본의 입력 항목을 시험한다.

[기능 명세](PROJECT_SPEC.md) · [구조](ARCHITECTURE.md) · [API 명세](API_SPEC.md) · [개발 가이드](DEVELOPMENT_GUIDE.md) · [검증 기록](TEST_REPORT.md) · [스킬 사용 기록](SKILL_USAGE.md) · [변경 이력](CHANGELOG.md)
