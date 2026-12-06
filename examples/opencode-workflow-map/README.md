# OpenCode Agent로 프로젝트 흐름도 만들기

`/workflow-map`을 실행하면 전용 Agent **workflow-reporter**가 **workflow-map** Skill을 불러옵니다. Skill이 열릴 때 로컬 생성기가 프로젝트를 읽기 전용으로 분석해 Agent 간 전달 순서·분기 조건·근거 파일과 줄 번호를 담은 HTML을 만듭니다. 결과는 인터넷 연결 없이 브라우저에서 열 수 있습니다.

## 먼저 예제 결과 열기

ZIP을 풀고 `samples/typescript.html` 또는 `samples/python.html`을 더블클릭하세요. **답변 작성 Agent**와 **환불 검토 Agent**를 차례로 선택하고 그 사이의 분기를 누르면 호출·정의 위치와 조건식이 표시됩니다.

## OpenCode에서 내 HTML 생성하기

1. 분석할 프로젝트 **밖에** 템플릿 ZIP을 푸세요. 생성하려면 Node.js 24 이상, OpenCode 및 도구 호출을 지원하는 이 PC의 모델이 필요합니다. 예제 설정은 OpenCode 1.19.6과 로컬 OpenAI 호환 서버(`http://127.0.0.1:11434/v1`)를 사용합니다. `opencode.json`에 지정된 모델은 `qwen3:8b`입니다. 다른 로컬 모델을 쓰면 `provider.workflow-local.models`의 모델 ID, `model`, `small_model`을 설치한 ID에 맞추세요. 다른 포트의 로컬 서버를 쓰면 `options.baseURL`도 그 루프백 주소로 맞추세요.
2. 압축을 푼 템플릿 폴더에서 OpenCode를 여세요. ZIP에 포함된 프로젝트 플러그인의 사용 여부를 물으면 허용하세요.
3. OpenCode 대화 입력창에 TypeScript 예제 명령을 입력하세요.

   ```text
   /workflow-map "samples/typescript"
   ```

   Python 예제는 `/workflow-map "samples/python"`, 내 프로젝트는 `/workflow-map "C:\work\my-agent"`처럼 지정합니다. 공백이 있는 경로는 큰따옴표로 감싸세요.
4. OpenCode에서 Agent가 `skill` 도구로 `workflow-map`을 불러오면 **HTML 흐름도 생성 완료**와 실제 저장 경로가 표시됩니다. `output/workflow.html`을 여세요. 다시 생성하면 같은 파일을 갱신합니다.
5. **TypeScript 예제**에서 `support.ts:5`가 작성 Agent를 호출하고 `support.ts:6`에서 `question.includes('환불')`을 검사합니다. 참이면 `support.ts:7`에서 검토 Agent에게 초안을 넘기고, 거짓이면 `support.ts:10`에서 초안을 반환합니다. Agent 정의는 각각 `team.js:3`과 `team.js:7`입니다. `samples/typescript/`에서 해당 원본도 확인할 수 있습니다.

## 이 템플릿의 구성

- `.opencode/commands/workflow-map.md`에서 명령을 전용 Agent에 연결합니다.
- `.opencode/agents/workflow-reporter.md`가 사용할 Skill과 도구를 지정합니다.
- `.opencode/skills/workflow-map/SKILL.md`가 생성 절차와 결과 안내 방식을 정의합니다.
- `workflow-report-plugin.mjs`가 명령으로 지정한 폴더를 기억하고, 동일 세션의 전용 Agent가 이 Skill을 읽으면 HTML을 생성해 실제 저장 결과를 Skill 응답에 붙입니다.
- 생성기는 프로젝트 코드를 실행하지 않고 분석합니다. 코드는 PC 안에 머물고 Agent에게는 분석 범위와 결과 경로가 반환됩니다. HTML에는 근거 코드 일부가 담깁니다. 실행 중에만 정해지는 전달이나 지원 범위 밖의 경로는 결과에서 빠질 수 있습니다.
