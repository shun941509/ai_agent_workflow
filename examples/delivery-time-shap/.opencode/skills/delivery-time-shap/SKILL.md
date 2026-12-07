---
name: delivery-time-shap
description: 로컬 배송 CSV를 학습용과 평가용으로 나누어 배송 시간 예측과 SHAP 기여도 합을 점검합니다.
---

# SHAP 방식으로 예상 배송 시간을 올리고 내린 항목 확인하기

`/delivery-time-shap`은 동봉한 학습 CSV와 평가 CSV를 사용합니다. 다른 파일은 `/delivery-time-shap "학습.csv" "평가.csv"`로 지정합니다.

1. 대표 Agent는 `delivery_train`을 호출해 학습 CSV로 모델과 SHAP 계산 기준을 고정합니다.
2. 대표 Agent는 `task`로 `delivery-explainer`를 호출합니다. 설명 Agent는 이 Skill을 열고 `delivery_explain`을 호출합니다. 도구는 별도 평가 CSV의 주문별 예상 배송 시간과 학습 데이터 기준으로 계산한 배송 거리·대기 주문 수의 기여도를 기록합니다. 양수는 예상 시간을 늘리고 음수는 줄인 기여입니다.
3. 대표 Agent는 `task`로 `delivery-verifier`를 호출합니다. 검증 Agent는 이 Skill을 열고 `delivery_verify`를 호출합니다. 도구는 주문마다 기준 시간에 기여도를 더한 값이 모델 예측과 맞는지 확인하고, 실제 배송 시간과 비교해 절대오차와 평균 절대오차를 계산합니다.
4. 대표 Agent는 검증과 ZIP 저장을 확인한 뒤 도구가 반환한 경로와 수치를 알립니다. ZIP에는 `predictions.csv`, `contributions.csv`, `validation.md`, `summary.json`이 들어 있습니다. 원본 CSV는 로컬 도구가 읽으며, Agent는 도구가 반환한 진행 상태와 집계값을 사용합니다.
