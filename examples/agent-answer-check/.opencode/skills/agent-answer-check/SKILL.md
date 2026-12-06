---
name: agent-answer-check
description: 저장된 기준판과 후보판의 답변을 같은 규칙으로 검사하고 비교 보고서 ZIP을 만듭니다.
---

## 답변 비교 보고서 만들기

1. 사용자가 로컬 JSON 파일을 지정하면 그 파일을 사용합니다. 파일을 지정하지 않으면 동봉된 `sample-cases.json`을 사용합니다.
2. 이 Skill이 로드되면 동봉 실행기가 각 사례의 기준판과 후보판에 같은 규칙을 적용합니다. 결과 파일은 `output/agent-answer-check.zip`에 저장됩니다.
3. 실행 결과의 `output`에 기록된 ZIP 경로와 `rows`의 검사 사례 수를 안내하세요. 실행기가 오류를 반환하면 해당 오류를 알려 주세요.
4. 결과 ZIP에서 `report.html`을 열면 바뀐 판정과 규칙별 기대값·실제값을 볼 수 있습니다. `failures.csv`에는 실패하거나 답변이 누락된 기록이 들어 있습니다.
