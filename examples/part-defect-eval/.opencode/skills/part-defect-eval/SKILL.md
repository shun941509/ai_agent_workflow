---
name: part-defect-eval
description: 서로 다른 제조 로트의 두 CSV로 학습 Agent와 평가 Agent가 부품 불량 예측을 비교합니다.
---

# 부품 불량 예측 모델 검증

`/part-defect-eval`은 동봉 샘플을 사용합니다. 다른 CSV를 쓰려면 `/part-defect-eval "학습.csv" "평가.csv"`로 지정합니다.

1. 대표 Agent는 `task`를 호출해 `defect-trainer`에게 학습을 맡깁니다. 학습 Agent는 이 Skill을 열고 `defect_train`을 호출합니다. 실행기는 학습 CSV에서 다수 판정 기준선과 깊이 3의 결정 트리를 훈련하고 같은 실행의 모델을 고정합니다.
2. 학습이 돌아오면 대표 Agent는 `task`를 호출해 `defect-evaluator`에게 평가를 맡깁니다. 평가 Agent는 이 Skill을 열고 `defect_evaluate`를 호출합니다. 실행기는 고정 모델로 별도 평가 CSV의 같은 행을 예측합니다.
3. 대표 Agent는 두 역할이 완료되고 파일이 저장되면 도구가 알려 준 ZIP 경로와 수치를 전합니다. `evaluation.md`에서 정확도와 불량 발견·누락·오탐을 비교하고 `predictions.csv`에서 원본 판정과 두 예측을 대조할 수 있습니다.
