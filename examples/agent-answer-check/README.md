# Agent 답변 변경 검증기

같은 시험 질문에 대해 저장된 기준판과 후보판의 답변을 읽고 정답값, 필수 인용, 필수 응답 항목을 검사합니다. 도서관 샘플은 **새로 실패**, **개선**, **통과 유지**를 한 건씩 보여 줍니다.

## OpenCode에서 샘플 실행하기

Python 3.11 이상과 도구를 호출할 수 있는 이 PC의 모델을 준비하고, ZIP을 모두 푼 뒤 이 README가 있는 폴더를 OpenCode에서 엽니다. 배포 설정은 `127.0.0.1:11434/v1`의 `qwen3:8b`를 사용합니다. 다른 로컬 모델을 쓰는 경우 `opencode.json`에서 루프백 주소와 모델 ID를 맞춥니다. 검사는 Python 표준 라이브러리가 수행합니다.

1. `/agent-answer-check`를 입력합니다. 동봉된 [검증 Skill](.opencode/skills/agent-answer-check/SKILL.md)이 로드되면 [도서관 샘플](sample-cases.json)을 읽습니다.
2. `output/agent-answer-check.zip`을 풀고 `report.html`을 Windows 브라우저에서 엽니다. **사례별 판정**에서 대출 한도를 선택하면 후보판의 필수 인용 누락을 확인할 수 있습니다.
3. **실패·미검사 CSV 내려받기**를 누르거나 같은 폴더의 `failures.csv`를 열면 판정과 규칙별 사유를 확인할 수 있습니다.

OpenCode 없이 검사하려면 이 폴더에서 `python -X utf8 generate_for_agent.py`를 실행하세요. 로컬 모델과 외부 MCP 없이 같은 보고서가 생성됩니다.

## 내 답변 두 벌 검사하기

샘플 JSON을 복사해 사례 ID, 질문, 규칙을 지정하고 각 판의 저장된 답변을 채웁니다. 파일은 UTF-8 JSON 한 개이며 최대 2 MiB입니다. `/agent-answer-check "C:\업무 자료\내 답변.json"`으로 검사합니다. Python에서 바로 실행할 때는 `python -X utf8 generate_for_agent.py "C:\업무 자료\내 답변.json"`을 사용합니다. 실행에 성공하면 기존 결과 ZIP을 새 보고서로 교체합니다.

```json
{
  "version": 1,
  "cases": [
    {
      "id": "loan-limit",
      "question": "책을 몇 권까지 빌릴 수 있나요?",
      "rules": [
        {"type": "equals", "field": "answer", "expected": "5권"},
        {"type": "quote", "field": "citation", "expected": "최대 5권입니다."},
        {"type": "required", "field": "source"}
      ],
      "baseline": {"answer": "5권", "citation": "대출 한도는 최대 5권입니다.", "source": "이용규정"},
      "candidate": {"answer": "5권", "source": "이용규정"}
    }
  ]
}
```

- `cases`에 고유한 `id`, `question`, `rules`가 있는 사례를 한 개 이상 넣습니다. 규칙의 `field`는 답변 객체에서 바로 읽을 속성 이름입니다.
- `equals`는 문자열 전체, 숫자 또는 참·거짓 값이 일치하는지 확인합니다. 문자열의 대소문자와 공백도 비교합니다.
- `quote`는 저장된 문자열에 `expected`에 적은 인용 문구가 그대로 포함되어 있는지 확인합니다. 확인하려는 문구는 원문에서 복사해 넣으세요.
- `required`는 해당 항목에 값이 있는지 확인합니다. `false`와 `0`은 값으로 인정합니다. `null`, 빈 객체, 빈 배열과 공백만 있는 문자열은 빈 값으로 처리합니다.
- `baseline`이나 `candidate` 전체를 생략하거나 `null`로 두면 해당 판이 **미검사**로 표시됩니다. 답변 객체는 있지만 필수 항목이 빠졌다면 **실패**로 표시됩니다.

## 시험과 재배포

`python -B -m unittest discover -s tests -v`로 로컬 검사와 결과 ZIP을 시험할 수 있습니다. 배포본을 다시 만들려면 저장소 루트에서 `python -X utf8 examples/agent-answer-check/package_project.py public/agent-answer-check.zip`을 실행하세요.
