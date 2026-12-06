# 업무 지침을 Anki 복습 카드로 만들기

Anki(안키)는 질문과 답을 카드로 만들어, 기억이 흐려질 때쯤 다시 보여 주는 복습 기능입니다. [Anki의 회상 연습과 간격 반복](https://docs.ankiweb.net/manual/background)

이 기능을 써 보려면 **「업무 지침을 Anki 복습 카드로 만들기」** 예제를 실행하세요. OpenCode Agent로 내 업무 지침에서 복습 카드(`cards.tsv`)와 원문 근거표(`evidence.tsv`)를 만들 수 있습니다. 근거표에서 답변의 조건과 예외를 확인한 뒤 카드 파일을 Anki에 가져와 복습합니다.

## 왜 Anki를 사용하나요?

질문을 먼저 보고 답을 떠올린 뒤 뒷면을 열어 비교할 수 있습니다. 예를 들어 “장비는 언제 재대여할 수 있나요?”라는 질문으로 장비 검수와 담당자 승인이 모두 필요한지 기억을 점검합니다. [Anki의 회상 연습과 간격 반복](https://docs.ankiweb.net/manual/background)

답을 얼마나 잘 기억했는지 표시하면 Anki가 다음 복습 시점을 정합니다. 헷갈린 카드는 더 일찍 다시 보고, 잘 기억한 카드는 간격을 늘려 복습할 수 있습니다. 신규 입사자 교육이나 장비 사용 교육처럼 여러 절차와 승인 조건을 기억해야 할 때, 지침에서 필요한 항목을 덱으로 모아 연습할 수 있습니다. [Anki의 카드와 덱](https://docs.ankiweb.net/manual/getting-started)

## Agent로 카드 만들기

1. ZIP 전체를 풀고 OpenCode에서 `guideline-flashcards` 폴더를 엽니다. Python 3.11 이상과 도구 호출을 지원하는 로컬 모델이 필요합니다. 기본 모델은 `http://127.0.0.1:11434/v1`의 `qwen3:8b`입니다. 다른 모델을 쓰려면 동봉 `opencode.json`의 모델 ID와 루프백 주소를 맞춥니다.
2. `/guideline-flashcards`를 입력합니다. Agent가 [동봉 Skill](.opencode/skills/guideline-flashcards/SKILL.md)을 호출하고 [장비 반납 지침 샘플](sample-guidelines.md)을 처리합니다.
3. `output/guideline-flashcards-results.zip`을 풀고 `cards.tsv`와 `evidence.tsv`를 엽니다. 샘플에서는 검수와 승인이 포함된 재대여 규칙이 카드에 들어가고, 별도 지침을 참조하는 대체 승인 절차에는 근거표에 **확인 필요**가 표시됩니다.

## 내 지침으로 실행하기

```text
/guideline-flashcards "C:\업무 자료\장비 반납 지침.md"
```

이 PC에 저장된 UTF-8 `.md` 또는 `.markdown` 파일 한 개를 지정합니다. 제목 아래에서 같은 규칙의 본문과 하위 조건·예외를 한 문단이나 한 목록에 묶으면 연결된 내용을 함께 복습할 수 있습니다. 원본은 읽기만 하며 결과는 별도의 ZIP에 저장합니다. 동봉 스크립트가 지정 파일을 읽고 이 PC의 모델에 전달합니다. 실행에 필요한 Skill은 ZIP에 들어 있고 외부 MCP 설정이 필요하지 않습니다.

| 결과 파일 | 들어가는 내용 |
| --- | --- |
| `cards.tsv` | 질문과 답변 두 열. 답변은 확인된 구절을 원문 그대로 옮깁니다. 첫 행부터 카드가 들어 있습니다. |
| `evidence.tsv` | 카드 번호, 질문, 원본 파일, 절, 시작 줄, 끝 줄, 원문, 판정, 사유. 확인 필요 항목의 카드 번호는 비어 있습니다. |

카드 번호는 `cards.tsv`의 데이터 레코드 순서입니다. 두 파일은 텍스트 편집기에서 확인할 수 있습니다. 샘플 카드의 답변은 `sample-guidelines.md`의 **재대여** 절 3행에 있고, 별도 지침이 필요한 5행은 `evidence.tsv`에서 **확인 필요**로 확인할 수 있습니다.

## Anki에 가져와 복습하기

Windows에서 Anki를 처음 사용하는 경우, PC에 맞는 데스크톱 버전을 설치합니다. [Windows용 Anki 설치 안내](https://docs.ankiweb.net/manual/platform/windows/installing)

1. 데스크톱 Anki에서 **파일 → 가져오기**를 열고 결과 ZIP에서 꺼낸 `cards.tsv`를 선택합니다. `evidence.tsv`는 원문을 대조할 때 열어 둡니다. [Anki 가져오기 메뉴](https://docs.ankiweb.net/manual/importing/intro)
2. 노트 유형을 **기본(Basic)**으로 지정하고, 카드를 넣을 덱을 선택합니다. 덱은 `장비 반납 지침`처럼 같은 주제의 카드를 모아 두는 단위입니다. [Anki의 기본 노트 유형](https://docs.ankiweb.net/manual/getting-started#note-types)
3. 구분자는 **탭(Tab)**으로 지정합니다. 첫 번째 열인 질문은 **앞면(Front)**, 두 번째 열인 답변은 **뒷면(Back)**에 연결합니다. 첫 행부터 카드 데이터가 나와야 합니다. 업무 지침의 괄호나 태그 형태를 글자 그대로 표시하려면 **필드에 HTML 허용** 설정을 끕니다. 미리보기에서 두 열과 한글이 올바르면 가져오기를 완료합니다. [Anki 텍스트 가져오기 설정](https://docs.ankiweb.net/manual/importing/text-files)
4. 덱을 열어 복습을 시작합니다. 질문을 보고 답을 떠올린 다음 **답 보기(Show Answer)**를 누르고, 실제로 얼마나 잘 기억했는지 선택합니다. [Anki에서 복습하기](https://docs.ankiweb.net/manual/studying)

지침이 바뀌면 Agent를 다시 실행하고 `evidence.tsv`에서 바뀐 원문과 적용 조건을 확인합니다. Anki는 기본적으로 같은 노트 유형에서 첫 번째 열이 같은 항목의 뒷면을 업데이트합니다. 질문 문구를 바꾸면 새 카드가 생길 수 있으므로 다시 가져오기 전에 대상 덱과 기존 노트 처리 설정을 확인합니다. [Anki의 중복 판정과 업데이트](https://docs.ankiweb.net/manual/importing/text-files#duplicates-and-updating)

## 검증과 재배포

저장소의 이 예제 폴더에서 `python -B -m unittest discover -s tests -v`로 카드와 원문 근거표를 대조합니다. 저장소 루트에서 `python -B -X utf8 examples/guideline-flashcards/package_project.py public/guideline-flashcards.zip`으로 배포 ZIP을 다시 만듭니다.
