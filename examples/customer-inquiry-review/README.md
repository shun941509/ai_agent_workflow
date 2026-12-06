# 고객 문의 분류 결과 검토하기

로컬 CSV의 고객 문의를 읽고 분류와 근거 문구를 제안하는 독립 검토 프로젝트를 만듭니다. 검토자가 원문과 근거 문구를 대조해 분류를 승인하거나 고친 뒤, 확정 분류표와 변경 이력을 내보냅니다.

## 샘플 검토하기

1. ZIP을 모두 풀고 이 README가 있는 폴더를 OpenCode에서 엽니다. Python 3.11 이상과 도구를 호출할 수 있는 이 PC의 모델을 준비하세요. 배포 설정은 `127.0.0.1:11434/v1`의 `qwen3:8b`를 사용합니다. 다른 로컬 모델은 `opencode.json`의 루프백 주소와 모델 ID를 맞추세요.
2. `/customer-inquiry-review`를 입력합니다. 동봉된 [검토 프로젝트 Skill](.opencode/skills/customer-inquiry-review/SKILL.md)이 [샘플 CSV](sample-inquiries.csv)를 처리하고 `output/customer-inquiry-review.zip`을 만듭니다.
3. 결과 ZIP을 새 폴더에 풀고 `start.cmd`를 실행하세요. 브라우저에서 `http://127.0.0.1:8796`을 엽니다. `Q-001`에는 배송 제안이 있고, `Q-002`에는 배송과 환불 제안이 함께 있습니다. `Q-004`에는 일치한 문구가 없습니다.
4. 제안이 하나이고 원문과 맞으면 **제안 승인**을 누릅니다. 제안이 여러 개이거나 분류를 바꾸려면 **확정할 분류**를 고르고 **수정 확정**을 누릅니다. 판단이 남은 문의는 **보류**합니다. **확정 분류 CSV 내려받기**와 **변경 이력 CSV 내려받기**로 두 결과를 받습니다.

OpenCode 없이 만들 때는 템플릿 폴더에서 `python -X utf8 generate_for_agent.py`를 실행하세요. Python이 CSV를 읽고 제안을 만들며, 검토 화면과 CSV 저장은 이 PC에서 실행됩니다.

## 내 CSV로 시작하기

Excel 등에서 **CSV UTF-8**로 저장한 2 MiB 이하의 파일 한 개에 문의를 최대 5,000건 넣습니다. `id,inquiry` 또는 `문의 ID,문의 내용` 머리글을 씁니다. 문의 ID는 UTF-8 기준 256바이트 이내의 고유한 값으로 정하고 문의 내용을 함께 입력하세요. CSV에서 쉼표나 줄바꿈을 포함하는 문의는 큰따옴표로 감싸면 원문 그대로 표시됩니다. 별도 열을 둘 수 있으며 결과 프로젝트에는 문의 ID와 문의 내용만 들어갑니다.

```csv
문의 ID,문의 내용
Q-101,"택배 도착 예정일과 환불 조건을 알려 주세요."
```

`/customer-inquiry-review "C:\업무 자료\내 문의.csv"`로 실행하세요. Python에서는 `python -X utf8 generate_for_agent.py "C:\업무 자료\내 문의.csv"`를 사용합니다. 성공하면 출력 ZIP이 새 데이터로 교체되므로, 계속 검토할 프로젝트는 앞서 풀어 둔 폴더에서 여세요.

분류 제안은 배송·환불·계정·상품의 정해진 키워드를 원문에서 찾고, 분류별로 첫 일치 문구를 근거로 보여 줍니다. 기타 분류는 검토자가 선택할 수 있습니다. 키워드의 문맥과 문의의 최종 분류는 검토자가 판단합니다.

## 시험과 재배포

`python -B -m unittest discover -s tests -v`로 CSV와 결과 ZIP을 시험할 수 있습니다. 배포 ZIP을 다시 만들려면 저장소 루트에서 `python -X utf8 examples/customer-inquiry-review/package_project.py public/customer-inquiry-review.zip`을 실행하세요.

제안과 최종 판정을 함께 보여 주는 작업 흐름은 Label Studio의 예측 검토를 참고했습니다. [Label Studio의 예측 불러오기와 검토](https://labelstud.io/guide/predictions)
