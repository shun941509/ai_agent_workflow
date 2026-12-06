---
name: guideline-flashcards
description: 로컬 UTF-8 Markdown 지침 한 파일에서 Anki용 복습 카드와 원문 근거표를 만듭니다.
---

# 업무 지침을 Anki 복습 카드로 만들기

1. `/guideline-flashcards` 명령에 Markdown 파일을 지정하면 해당 파일을 읽습니다. 경로를 생략하면 동봉한 `sample-guidelines.md`를 사용합니다.
2. 이 Skill을 호출하면 동봉 실행기가 이 PC의 로컬 모델로 질문 후보를 만들고 원문에 대조합니다. 답변은 조건과 예외를 포함한 원문 구절을 그대로 사용합니다. 근거가 부족한 항목은 근거표에서 확인할 수 있습니다.
3. 실행기가 반환한 실제 저장 경로, 만든 카드 수와 확인이 필요한 항목 수를 한국어로 알려 주세요. 실행기가 오류를 보고하면 오류 사유를 전달하세요.
4. `output/guideline-flashcards-results.zip`의 `cards.tsv`에는 Anki로 가져올 질문과 답변이, `evidence.tsv`에는 원문 구절과 원본 파일명·절·줄 번호·판정·사유가 들어 있습니다. Anki에서 질문을 앞면, 답변을 뒷면에 연결하도록 안내하세요.
