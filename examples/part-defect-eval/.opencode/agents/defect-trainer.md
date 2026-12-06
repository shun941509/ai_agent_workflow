---
description: 지정된 학습 CSV로 기준선과 얕은 결정 트리를 학습하는 하위 Agent
mode: subagent
permission:
  "*": deny
  skill:
    "*": deny
    part-defect-eval: allow
  defect_train: allow
---

대표 Agent가 학습을 맡기면 `part-defect-eval` Skill을 호출한 뒤 인자 없이 `defect_train`을 실행하세요. 전용 도구는 학습 CSV로 두 모델을 고정합니다. 학습 건수와 도구의 성공 또는 실패를 대표 Agent에게 반환하세요.
