# 개발 가이드

- **화면**은 `web/index.html`, `web/styles.css`, `web/app.js`에서 수정한다. 화면 파일을 바꿨다면 브라우저를 새로고침한다.
- **필드 검증**은 `runtime/model.py`, **DB 쿼리**는 `runtime/database.py`, **테이블**은 `runtime/schema.sql`, **HTTP**는 `runtime/http.py`에 있다. 서버 코드를 바꾸면 서버를 재시작한다.
- **설정**은 `config.ini`에 있다. 기본 DB는 `data/records.sqlite3`이며 상대 경로는 프로젝트 폴더 기준이다. 개발 중에는 `python run.py --db data/dev.sqlite3 --port 8782`로 별도 저장소를 사용한다.
- **백업**은 서버를 종료한 뒤 DB 파일을 복사한다. 필드의 순서·형식·필수 여부 또는 표시 이름이 바뀐 경우 기존 DB는 정의 서명 검사에서 열린 채로 덮어써지지 않는다. 새 파일로 연습하거나 별도 이행 코드를 작성한다.
- **테스트**는 `python -m unittest discover -s tests -v`로 실행한다. 첫 실행 샘플을 고치려면 `runtime/model.py`의 samples를 수정하고 새 DB로 확인한다.
- **CSS 기반**은 기존 로컬 프로젝트에 들어 있던 Astryx 리셋과 토큰을 사용한다. [라이선스](web/vendor/LICENSE-Astryx.txt)를 포함해 배포한다.
