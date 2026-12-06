# 대시보드에 넣기 전 주문 CSV 검수하기

로컬 주문 CSV에서 중복 주문번호, 필수값 누락, 잘못된 금액을 찾습니다. 오류 표에는 원본 CSV 시작 행 번호, 주문번호, 항목, 값과 오류 사유가 나옵니다.

## 샘플 검수하기

1. ZIP을 모두 풀고 이 README가 있는 폴더를 OpenCode에서 엽니다. Python 3.11 이상과 도구를 호출할 수 있는 이 PC의 모델을 준비하세요. 배포 설정에서는 `127.0.0.1:11434/v1`의 `qwen3:8b`를 사용합니다. 다른 로컬 모델을 쓰려면 `opencode.json`에서 루프백 주소와 모델 ID를 맞추세요.
2. `/order-csv-check`를 실행하면 동봉된 [검수 Skill](.opencode/skills/order-csv-check/SKILL.md)이 [오류가 있는 샘플](sample-orders.csv)을 검사합니다. 결과 ZIP은 `output/order-csv-check.zip`에 저장됩니다.
3. 결과 ZIP을 풀고 `report.html`을 열어 중복 주문번호 `ORD-1001`의 2행과 4행, 지점이 빈 3행, 금액이 `12,000원`인 5행을 확인합니다. **오류 CSV 내려받기**를 누르면 `errors.csv`를 받습니다.
4. `/order-csv-check sample-orders-checked.csv`로 [수정한 샘플](sample-orders-checked.csv)을 다시 검사하세요. 새 `report.html`에 **검수 통과 CSV 내려받기**가 표시됩니다. `checked-orders.csv`를 대시보드 제작기의 **데이터 관리 → 가져올 CSV**에서 열고 날짜, 지점, 상태, 금액 열을 연결한 뒤 **이 데이터 적용**을 누릅니다.

OpenCode 없이 검사하려면 템플릿 폴더에서 `python -X utf8 generate_for_agent.py`를 실행하세요. 검사와 보고서 생성은 이 PC의 Python으로 처리합니다.

## 내 CSV 검수하기

`/order-csv-check "C:\업무 자료\주문.csv"`로 실행하세요. Python에서는 `python -X utf8 generate_for_agent.py "C:\업무 자료\주문.csv"`를 사용합니다.

- UTF-8 CSV 한 개를 사용합니다. 최대 2 MiB, 머리글을 제외한 5,000행, 32열까지 검사합니다. 머리글은 1~80자의 고유한 이름으로 씁니다.
- 주문번호(`order_id`), 주문일(`date`), 지점(`branch`), 상태(`status`), 금액(`amount`)의 값이 모두 필요합니다. 각 항목에는 한글 이름이나 괄호 속 이름을 하나씩 사용합니다.
- 주문번호는 앞뒤 공백을 제외해 비교하고 대소문자를 구분합니다. 중복인 경우 처음 나온 행부터 같은 번호의 모든 행에 오류를 표시합니다.
- 날짜는 달력에 있는 `YYYY-MM-DD` 값이어야 하며 지점과 상태는 250자 이내입니다. 금액은 대시보드와 같게 부호가 붙은 십진수를 허용합니다. 정수 부분은 최대 10자리, 소수 부분은 최대 2자리입니다. 쉼표·원화 기호·지수 표현을 사용한 금액에는 오류를 표시합니다.
- 첫 줄은 머리글이며, 빈 줄도 원본 줄 번호에 포함됩니다. 큰따옴표로 감싼 값 안에 줄바꿈이 있으면 해당 레코드의 첫 줄을 표시합니다. 열 수가 맞지 않는 레코드는 오류 표에 표시합니다. 인코딩, 머리글, CSV 따옴표가 잘못돼 검사를 진행할 수 없으면 기존 결과 ZIP을 유지하고 입력 오류를 안내합니다.

검수를 완료할 때마다 결과 ZIP을 갱신합니다. 오류가 없을 때 포함되는 `checked-orders.csv`는 검사한 원본 파일과 바이트가 같습니다. 보고서와 오류 CSV에는 원본 값이 일부 포함되므로 공유 전에 내용을 확인하세요.

## 시험과 재배포

`python -B -m unittest discover -s tests -v`로 검수 규칙과 결과 ZIP을 시험할 수 있습니다. 저장소 루트에서 `python -B -X utf8 examples/order-csv-check/package_project.py public/order-csv-check.zip`을 실행하면 배포 ZIP을 다시 만듭니다.

로컬 데이터에 규칙을 적용하고 결과를 보고서로 확인하는 흐름은 Great Expectations를 참고했습니다. [Great Expectations의 로컬 파일 데이터 연결](https://docs.greatexpectations.io/docs/core/connect_to_data/filesystem_data/)
