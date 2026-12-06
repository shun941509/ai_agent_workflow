# scikit-learn 방식으로 부품 불량 예측 모델 검증하기

학습용 CSV로 기준선과 결정 트리를 만든 뒤, 다른 제조 로트의 부품을 담은 평가용 CSV에서 두 모델의 결과를 비교합니다.

## 샘플 실행하기

1. ZIP 전체를 푼 뒤 OpenCode에서 `part-defect-eval` 폴더를 엽니다. 이 예제는 OpenCode 1.19.6과 Windows x64용 Python 3.13을 기준으로 합니다. 도구 호출을 지원하는 로컬 모델을 준비하세요. 기본 모델은 `http://127.0.0.1:11434/v1`의 `qwen3:8b`입니다.
2. `/part-defect-eval`을 입력합니다. 대표 Agent는 [동봉 Skill](.opencode/skills/part-defect-eval/SKILL.md)을 읽고 학습 Agent와 평가 Agent를 순서대로 호출합니다. 첫 실행에서는 ZIP에 담긴 scikit-learn과 의존성으로 프로젝트 안의 Python 환경을 준비합니다.
3. Agent가 알려 준 `output/part-defect-eval-<실행ID>.zip`을 풉니다. `evaluation.md`에서 비교표를 보고, `predictions.csv`에서 틀린 예측의 부품 ID와 원본 행을 확인합니다. `summary.json`에는 같은 지표가 들어 있습니다.

처리는 로컬 OpenCode와 동봉 실행기로 진행됩니다. 별도 웹·앱, 외부 MCP, 외부 Skill 경로가 필요 없습니다.

## 정확도가 같아도 결과가 다른 이유

scikit-learn은 데이터를 학습하고 새로운 데이터에서 모델 성능을 평가할 수 있는 Python 머신러닝 라이브러리입니다. 이 예제의 기준선은 학습에서 가장 많이 본 판정을 고릅니다. 결정 트리는 온도와 진동으로 판정을 나누는 규칙을 학습합니다. [scikit-learn 기준선 문서](https://scikit-learn.org/stable/modules/generated/sklearn.dummy.DummyClassifier.html) · [결정 트리 문서](https://scikit-learn.org/stable/modules/generated/sklearn.tree.DecisionTreeClassifier.html)

[학습 샘플](sample-train.csv)의 80건 중 정상은 72건이어서 기준선은 모든 부품을 정상으로 예측합니다. 다른 로트로 구성한 [평가 샘플](sample-evaluation.csv)의 정상 18건과 불량 2건을 함께 평가하면 다음 결과가 나옵니다.

| 모델 | 정확도 | 불량 발견 | 놓친 불량 | 정상 오탐 |
| --- | ---: | ---: | ---: | ---: |
| 다수 판정 기준선 | 18/20 (90%) | 0/2건 | 2건 | 0건 |
| 결정 트리 | 18/20 (90%) | 2/2건 | 0건 | 2건 |

불량 발견은 실제 불량 중 모델도 불량으로 예측한 건수입니다. 정상 오탐은 정상 부품을 불량으로 예측한 건수입니다. 평가 Agent가 두 모델의 지표를 같은 평가 행에서 계산합니다.

## 내 자료로 실행하기

```text
/part-defect-eval "C:\업무 자료\학습 부품.csv" "C:\업무 자료\평가 부품.csv"
```

두 UTF-8 CSV에 아래 열을 넣습니다. 첫 줄은 머리글입니다.

| 열 | 뜻 |
| --- | --- |
| `part_id` | 부품을 식별하는 고유 ID |
| `lot_id` | 제조 로트 ID |
| `temperature_c` | 판정 전에 측정한 온도(°C) |
| `vibration_mm_s` | 판정 전에 측정한 진동(mm/s) |
| `defective` | 검사에서 확인한 실제 판정(정상 `0`, 불량 `1`) |

두 CSV는 서로 다른 부품과 제조 로트로 구성합니다. 학습 Agent는 학습 CSV의 온도와 진동으로 기준선과 후보를 학습합니다. 평가 Agent는 같은 실행에서 만들어진 두 모델과 평가 CSV를 받아 비교합니다. ID는 원본에서 부품을 찾는 데 사용합니다. [평가 데이터 분리 안내](https://scikit-learn.org/stable/common_pitfalls.html#data-leakage)

## 검증과 재배포

배포본을 풀어 `python -B -X utf8 bootstrap_runtime.py`를 실행하면 준비된 Python 경로를 확인할 수 있습니다. 저장소에서 scikit-learn이 있는 Python으로 `python -B -m unittest discover -s examples/part-defect-eval/tests -v`를 실행해 학습·평가 결과와 입력 검사를 시험합니다.

저장소에서 배포 ZIP을 갱신할 때는 Windows x64용 Python 3.13으로 잠금 파일의 패키지를 준비합니다.

```powershell
python -m pip download --require-hashes --only-binary=:all: -r examples/part-defect-eval/requirements.lock --dest .local/part-defect-wheelhouse
python -B -X utf8 examples/part-defect-eval/package_project.py public/part-defect-eval.zip --wheelhouse .local/part-defect-wheelhouse
```

추출한 배포본에서 `python -B package_project.py <배포 ZIP 경로>`를 실행하면 동봉 `wheels/`를 사용합니다. [pip 로컬 패키지 설치](https://pip.pypa.io/en/stable/user_guide/#installing-from-local-packages)
