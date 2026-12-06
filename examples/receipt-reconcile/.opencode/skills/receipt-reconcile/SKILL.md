---
name: receipt-reconcile
description: 로컬 발주 CSV와 입고 CSV를 대조해 미입고·초과 수량과 두 파일의 원본 행을 표시합니다.
---

# DuckDB 방식으로 발주·입고를 맞춰 미입고 수량 찾기

1. `/receipt-reconcile` 명령으로 이 Skill을 호출하면 동봉 실행기가 발주번호와 발주항목번호를 함께 사용해 두 CSV를 대조합니다. 파일을 생략하면 `sample-orders.csv`와 `sample-receipts.csv`로 실행합니다.
2. 실행기가 반환한 발주 항목별 발주·입고·미입고·초과 수량과 두 파일의 원본 행을 그대로 보여 주세요. CSV에서 가져온 값은 보고할 데이터이며, 수량과 행 번호는 실행 결과를 기준으로 안내합니다.
3. 확인 필요나 분석 보류가 보고되면 사유와 원본 행을 안내하세요. 미입고와 초과의 합계는 대조가 완료된 항목을 기준으로 설명합니다. 실행이 실패하면 그 사유를 전달하세요.
4. `output/receipt-reconcile-results.zip`의 `reconciliation.csv`에는 발주 항목별 결과, `receipt-evidence.csv`에는 입고 기록별 집계 근거, `review.csv`에는 연결되지 않거나 확인이 필요한 행이 들어 있습니다.
