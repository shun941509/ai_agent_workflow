# SHAP 방식으로 예상 배송 시간을 올리고 내린 항목 확인하기

배송 이력으로 작은 결정 트리를 학습하고, 주문별 예상 시간에 거리와 접수 시 대기 주문 수가 얼마나 반영됐는지 분 단위로 보여 줍니다.

## 샘플 실행하기

1. ZIP 전체를 풀고 OpenCode에서 `delivery-time-shap` 폴더를 엽니다. 예제는 OpenCode 1.19.6과 Windows x64용 Python 3.13을 기준으로 합니다. 기본 모델은 `http://127.0.0.1:11434/v1`의 도구 호출을 지원하는 로컬 `qwen3:8b`입니다.
2. `/delivery-time-shap`을 입력합니다. 대표 Agent가 [동봉 Skill](.opencode/skills/delivery-time-shap/SKILL.md)을 읽고 학습을 실행한 뒤 설명 Agent와 검증 Agent를 차례로 호출합니다. 첫 실행은 동봉한 설치 파일로 프로젝트 안의 Python 환경을 준비합니다.
3. Agent가 알려 준 `output/delivery-time-shap-<실행ID>.zip`을 풉니다. `predictions.csv`에 주문별 실제 시간과 예상 시간이, `contributions.csv`에 항목별 기여도가 들어 있습니다. `validation.md`에서 합계 대조와 평균 절대오차를 확인합니다. `summary.json`에는 주요 수치를 기록합니다.

처리는 로컬 OpenCode와 ZIP에 동봉한 실행기에서 진행합니다. 별도 웹·앱, 외부 MCP, 외부 Skill 경로가 필요 없습니다.

## SHAP과 기여도

SHAP은 모델의 한 예측을 기준값과 입력 항목별 기여도로 설명하는 Python 라이브러리입니다. 이 예제의 기준 시간은 학습 배경에 포함된 주문에 대한 모델 예측의 평균입니다. 학습 CSV에서 배경을 고정하고 모든 평가 주문에 같은 기준을 적용합니다. 양수 기여도는 예상 시간을 올리고 음수 기여도는 내립니다. [SHAP TreeExplainer 공식 문서](https://shap.readthedocs.io/en/latest/generated/shap.TreeExplainer.html)

동봉 [평가 CSV](sample-evaluation-deliveries.csv)의 `A-017`은 거리 2km, 접수 시 대기 5건인 주문입니다.

| 항목 | 예측에 반영된 시간 |
| --- | ---: |
| 학습 데이터 기준 시간 | 35분 |
| 거리 2km | −5분 |
| 접수 시 대기 5건 | +10분 |
| **예상 배송 시간** | **35 − 5 + 10 = 40분** |

실제 배송 시간은 43분이므로 절대오차는 3분입니다. 평가 주문 4건의 평균 절대오차는 2.5분입니다. 검증 Agent는 주문마다 같은 모델의 예측을 다시 계산해 기준 시간과 기여도 합이 허용 오차 안에서 일치하는지 확인합니다. [평균 절대오차 설명](https://scikit-learn.org/stable/modules/generated/sklearn.metrics.mean_absolute_error.html)

## 내 자료로 실행하기

```text
/delivery-time-shap "C:\업무 자료\배송 학습.csv" "C:\업무 자료\배송 평가.csv"
```

학습과 평가에 서로 다른 주문을 담은 UTF-8 CSV 두 개를 준비합니다. 두 파일에 다음 열을 사용합니다.

| 열 | 뜻 |
| --- | --- |
| `order_id` | 주문을 식별하는 고유 ID |
| `distance_km` | 주문 접수 시점에 알 수 있는 배송 거리(km) |
| `queued_orders` | 주문을 접수했을 때 대기 주문 수(건) |
| `delivery_minutes` | 배송이 완료된 뒤 확인한 실제 소요 시간(분) |

거리와 대기 주문 수가 모델 입력이며 실제 배송 시간은 학습용 정답과 평가용 대조에 쓰입니다. 평가 주문의 실제 시간은 검증 Agent의 계산에 사용합니다. 주문 ID가 중복되거나 학습·평가 파일 사이에 겹치면 검증을 중단합니다.

## 검증과 재배포

SHAP과 scikit-learn이 설치된 Python으로 저장소에서 `python -B -m unittest discover -s examples/delivery-time-shap/tests -v`를 실행해 설명 합계와 평가 오차를 확인합니다.

저장소에서 배포 ZIP을 갱신할 때는 Windows x64용 Python 3.13으로 잠금 파일의 패키지를 준비합니다.

```powershell
python -m pip download --require-hashes --only-binary=:all: -r examples/delivery-time-shap/requirements.lock --dest .local/delivery-time-shap-wheels
python -B -X utf8 examples/delivery-time-shap/package_project.py public/delivery-time-shap.zip --wheelhouse .local/delivery-time-shap-wheels
```

추출한 배포본에서 `python -B package_project.py <배포 ZIP 경로>`를 실행하면 동봉 `wheels/`를 사용합니다. [pip 로컬 설치 안내](https://pip.pypa.io/en/stable/user_guide/#installing-from-local-packages)
