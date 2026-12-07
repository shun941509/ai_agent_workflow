---
name: flow-poster
description: algorithmic-art의 시드 재현과 조절 원리를 적용한 인터랙티브 포스터 ZIP을 만듭니다.
---

# 흐름무늬 포스터 제작기

1. 요청에 로컬 설정 JSON이 있으면 그 파일을 사용합니다. 없으면 동봉한 `sample-preset.json`을 사용합니다. 같은 시드, 선 밀도, 곡률, 색 조합으로 같은 무늬를 다시 그릴 수 있습니다.
2. 이 Skill을 불러오면 동봉된 실행기가 설정을 검증하고 `output/flow-poster-result.zip`에 시작 설정과 실행 가능한 `poster.html`을 저장합니다.
3. 실행기가 반환한 실제 ZIP 경로를 안내하세요. 검증 오류가 반환되면 해당 값을 고칠 수 있도록 원인을 전달하세요.
4. 결과 ZIP을 푼 뒤 `poster.html`에서 설정을 조절해 PNG를 내려받을 수 있습니다. 시드를 고정하는 방법과 생성형 아트의 원리는 [동봉한 algorithmic-art 원문](references/algorithmic-art/SKILL.md)에서 확인할 수 있습니다.
