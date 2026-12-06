# DVC 방식으로 주간 보고서에 쓴 데이터 판본 보관하고 집계 재현하기

주간 보고서에 사용한 CSV와 집계 규칙, 당시 결과표를 판본 ZIP에 보관하고 필요할 때 같은 숫자가 나오는지 확인합니다.

## DVC가 무엇인가요?

DVC(Data Version Control)는 데이터 파일의 변경 이력을 관리하는 오픈소스 도구입니다. **데이터 판본**은 특정 시점에 저장해 둔 데이터의 사본입니다. DVC를 쓰면 분석에 어떤 판본을 사용했는지 기록하고, 필요할 때 그 판본을 다시 가져올 수 있습니다. [DVC의 데이터 판본 관리 공식 안내](https://doc.dvc.org/example-scenarios/versioning-data-and-models)

## 왜 주간 보고서에 DVC 방식을 참고했나요?

보고서를 낸 뒤에 작업 CSV의 수량을 고치면 현재 파일로 계산한 숫자는 당시 보고서의 숫자와 달라질 수 있습니다. 이 예제는 DVC의 판본 관리 방식에서 착안해 보고서를 만들 때 쓴 CSV와 집계 규칙, 당시 결과표를 하나의 ZIP에 묶습니다. 재현할 때는 그 ZIP에 들어 있는 자료를 사용합니다. Agent가 ZIP에 동봉된 Skill을 호출하고 동봉 Python 실행기가 집계를 담당합니다.

### 작업 CSV가 251개로 바뀌어도 이전 판본에서 240개가 나오는 과정

11월 30일부터 12월 6일까지의 집계에 사용한 자료를 ZIP으로 보관합니다. 이후 작업 CSV의 12월 2일 서울 수량을 40개에서 51개로 수정합니다. 두 파일에 같은 기간을 적용하면 이렇게 계산됩니다. 집계 기간 밖인 12월 7일의 20개는 제외합니다. [샘플 CSV](sample-week.csv) · [집계 규칙](sample-rules.json)

| 집계 항목 | 수정한 작업 CSV | 이전 ZIP에 보관된 CSV |
| --- | --- | --- |
| 서울 | 100 + 51 = 151개 | 100 + 40 = 140개 |
| 부산 | 100개 | 100개 |
| 전체 합계 | **251개** | **240개** |

이전 ZIP을 지정하면 Agent는 ZIP 속 CSV에 함께 보관된 규칙을 적용합니다. 12월 2일 서울 수량이 40개로 저장돼 있으므로 당시 합계인 240개가 다시 나옵니다.

## 샘플로 보관하고 재현하기

1. ZIP 전체를 풀고 OpenCode에서 `report-snapshot` 폴더를 엽니다. Python 3.11 이상과 도구 호출을 지원하는 로컬 모델을 사용합니다. 동봉 `opencode.json`의 기본 모델은 `http://127.0.0.1:11434/v1`의 `qwen3:8b`입니다.
2. `/report-snapshot`을 실행합니다. Agent가 [동봉 Skill](.opencode/skills/report-snapshot/SKILL.md)을 호출해 [샘플 CSV](sample-week.csv)와 [집계 규칙](sample-rules.json)을 저장합니다. 샘플에서 11월 30일부터 12월 6일까지의 수량은 서울 140개, 부산 100개로 **합계 240개**입니다. 기간 밖의 12월 7일 행은 집계에서 제외됩니다.
3. Agent가 알려 준 판본 ZIP 경로를 `/report-snapshot replay` 뒤에 넣어 실행합니다. 파일 해시와 재계산 결과가 모두 일치하면 **재현 성공**이 표시됩니다. 파일별 판정과 지점별 집계는 별도 결과 ZIP에서 확인할 수 있습니다.

## 내 보고서 자료 보관하기

```text
/report-snapshot save "C:\업무 자료\주간출고.csv" "C:\업무 자료\집계규칙.json"
```

로컬 UTF-8 CSV의 `날짜`, `지점`, `수량` 열을 사용합니다. 날짜 형식은 `YYYY-MM-DD`이고 수량은 정수입니다. 규칙 JSON의 `version`은 `1`입니다. `start_date`와 `end_date`에 집계 기간의 시작일과 종료일을 지정하면 양쪽 날짜를 모두 포함해 지점별 건수와 수량 합계를 계산합니다. [규칙 파일 예시](sample-rules.json)

`output/snapshot-<판본ID>.zip`에 원본 CSV(`input.csv`), 규칙(`rules.json`), 당시 집계 결과(`report.csv`), 파일별 SHA-256 해시와 계산 버전을 기록한 `manifest.json`을 보관합니다. 원본이나 규칙을 바꿔 다시 보관하면 새 판본 ZIP이 생성됩니다.

## 예전 판본으로 다시 계산하기

```text
/report-snapshot replay "output/snapshot-<판본ID>.zip"
```

`<판본ID>`는 Agent가 알려 준 실제 판본 ZIP의 ID로 바꿉니다.

### 왜 파일 해시를 확인하나요?

**파일 해시**는 파일 내용으로 만든 지문 같은 값입니다. 파일 이름이 같아도 이전 ZIP 속 CSV의 수량 `40`을 `51`로 바꾸면 SHA-256 해시가 달라집니다. 이 예제는 재계산 전에 ZIP 속 CSV, 집계 규칙, 당시 결과표의 해시를 각각 계산해 보관할 때 `manifest.json`에 기록한 값과 대조합니다. 이렇게 하면 원본 수량이나 집계 기간, 비교할 당시 결과표가 바뀌었는지 확인할 수 있습니다.

세 해시가 모두 맞으면 ZIP 안의 CSV와 규칙으로 다시 집계합니다. 합계가 240개여도 지점별 수량이나 건수가 달라질 수 있어 결과표 전체를 대조합니다. **세 파일의 해시와 재계산한 결과표 전체가 모두 일치할 때만 재현 성공**으로 표시합니다. 해시가 다르거나 계산 버전이 맞지 않으면 판정 사유를 보여 줍니다.

재현 결과는 `output/replay-<검증ID>.zip`에 따로 저장합니다. `comparison.csv`에서 파일 해시와 결과의 판정을 보고, 재계산이 완료되었으면 `recomputed.csv`의 지점별 집계를 확인합니다. 저장과 재현 모두 동봉 Skill과 로컬 실행기를 사용하며 외부 MCP 연결이 필요하지 않습니다.

## 검증과 재배포

저장소의 이 예제 폴더에서 `python -B -m unittest discover -s tests -v`로 보관과 재현을 시험합니다. 저장소 루트에서 `python -B -X utf8 examples/report-snapshot/package_project.py public/report-snapshot.zip`으로 배포 ZIP을 갱신합니다.
