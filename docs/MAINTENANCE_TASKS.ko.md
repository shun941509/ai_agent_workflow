# 기능별 유지보수 가이드

## 외부 프로젝트의 AI 흐름 분석

[OpenCode 템플릿](../examples/opencode-workflow-map) 안의 `/workflow-map` 명령은 `workflow-reporter` Agent를 선택한다. Agent가 [workflow-map Skill](../examples/opencode-workflow-map/.opencode/skills/workflow-map/SKILL.md)을 읽으면 [로컬 도구](../examples/opencode-workflow-map/workflow-report-plugin.mjs)가 지정된 폴더를 [생성기](../examples/opencode-workflow-map/src/cli.ts)로 분석해 `output/workflow.html`을 저장한다. Studio와 정적 분석기 및 흐름도 배치를 공유한다. 관련 코드나 예제 수정 후 `pnpm package:workflow-map`을 실행해 ZIP과 TypeScript 예제 결과를 갱신한다. `pnpm package:workflow-map --directory <새 폴더>`로 배포본을 풀어 OpenCode에서 시험할 수 있다. [패키징 스크립트](../scripts/package-opencode-workflow.mjs) · [템플릿 시험](../tests/opencode-template.test.ts)

[작업 화면 메뉴](../src/ui/WorkspaceNav.tsx)의 **외부 프로젝트 흐름도**와 작업실 홈의 바로가기는 모두 `/?view=local-flows`를 연다. [작업실](../src/ui/Studio.tsx)은 처음 방문할 때 분석 화면을 불러오고, 다른 메뉴나 편집기를 열면 해당 화면을 숨긴다. 이때 분석 결과와 단계 선택을 같은 탭의 메모리에 유지한다. 편집기의 **흐름도 보기** 창에 있는 링크는 독립 페이지 `/local-flows`를 새 탭에서 연다.

[분석 화면](../src/app/local-flows/LocalFlows.tsx)은 브라우저에서 선택한 파일을 읽고 같은 PC의 웹 워커에서 분석한다. [폴더 읽기](../src/domain/local-flow/files.ts)에서 확장자, 생성 파일, 의존성 폴더와 크기 제한을 적용한다. [분석기](../src/domain/local-flow/analyze.ts)는 언어별 분석 결과에서 모델 호출에 도달하는 함수를 찾고 분기, 지역 함수 호출과 반환을 그래프로 만든다. 단계마다 원본 상대 경로와 1부터 시작하는 줄 번호를 보존한다. JavaScript와 TypeScript는 번들에 포함된 `@babel/parser`를 쓰고, Python은 들여쓰기와 토큰을 읽어 지원하는 구문을 해석한다.

[Studio 폴더 분석기](../src/domain/local-flow/studio-agents.ts)는 내보낸 `AGENTS.md`의 블록·연결 또는 `workflow/`의 분할 문서에서 실행 경로를 복원하고, 역할과 작업 선언의 근거 줄을 찾는다. 내보내기 형식이 바뀌면 [실제 ZIP 왕복 시험](../tests/local-studio-agents.test.ts)도 확인한다.

**프로젝트 실행 흐름**은 언어 분석기가 찾은 SDK 실행 호출과 로컬 함수·클래스 메서드 호출을 진입점에서 따라간다. [실행 호출 연결](../src/domain/local-flow/run-flow.ts)은 각 호출 위치에 Agent 정의와 선택 가능한 도구·인계 경로를 연결한다. 같은 Agent를 두 번 호출하면 각 호출의 반환 경로가 구분된다. 프로젝트의 실제 분기에서는 조건문이 있는 줄을, Agent에서는 호출한 줄과 정의한 줄을 각각 보존한다. [실행 흐름 통합 시험](../tests/local-project-workflow.test.ts) · [언어별 호출 시험](../tests/local-run-events.test.ts)

[Agent 코드 분석기](../src/domain/local-flow/code-agents.ts)는 모듈 수준의 OpenAI Agents SDK 전달 후보와 LangGraph 연결을 읽는다. [설정 파일 분석기](../src/domain/local-flow/profiles.ts)는 Copilot의 `handoffs` 선택지를 연결하고, Codex·Claude Code·OpenCode·CrewAI의 역할 정의를 찾는다. 선언만 있는 역할은 독립적으로 표시된다. 전달 대상과 정의의 출처는 다를 수 있으므로 노드와 연결의 근거를 각각 검증한다. [코드 전달 시험](../tests/local-code-agents.test.ts) · [프로필 시험](../tests/local-agent-profiles.test.ts)

**외부 프로젝트 흐름도**의 폴더 선택은 웹 워커의 정적 분석을 사용한다. 실행 순서를 확인할 근거가 부족한 경우 화면의 분석 안내와 확인 가능한 역할·단계를 표시한다. 이전 버전에서 로컬 모델 설정을 저장한 브라우저에서도 모델 요청이 발생하는지 [브라우저 시험](../tests/local-flows-browser.ts)으로 점검한다.

[예제 폴더](../examples/local-flows)는 예제 버튼과 폴더 선택 시험에서 같은 소스를 제공한다. 모델 호출 형태를 확장할 때는 [Python 분석기](../src/domain/local-flow/python.ts) 또는 [JavaScript 분석기](../src/domain/local-flow/javascript.ts)를 수정하고 [교차 파일·근거 위치 시험](../tests/local-flow.test.ts)을 실행한다.

개발 환경과 실행 흐름은 [개발자 가이드](DEVELOPER_GUIDE.ko.md)에 있습니다. 아래에서 바꾸려는 동작을 찾아 담당 함수와 그 동작을 재현하는 시험을 함께 열어 보세요.

## 경영 보고 예제의 Excel·PowerPoint·미리보기 갱신

입력 열과 KPI 기준은 [실적 데이터 정의](../src/domain/management-report-input.ts), 26장 각각의 집계와 해석은 [보고 모델](../src/domain/management-report-data.ts), 차트·표·노트의 배치는 [PowerPoint 생성기](../src/server/management-report-pptx.ts)에서 관리한다. [생성기 화면](../src/app/examples/management-report/ReportWorkbench.tsx)은 사용자의 브라우저에서 파일을 읽고 결과를 생성한다.

샘플을 바꾼 뒤 `pnpm exec tsx scripts/generate-management-report.ts`로 제공 파일을 갱신한다. Windows PowerPoint가 설치된 PC에서 `.\scripts\preview-management-report.ps1`을 실행해 같은 PPTX의 PDF와 첫 장 이미지를 갱신한다. 원본 Excel을 다시 열어 입력값을 변경하는 경로는 [통합문서 시험](../tests/management-report-workbook.test.ts)에서 확인한다.

## 발표 구성안과 파일 출력 검증

[발표 자료 화면](../src/app/examples/data-presentation/PresentationWorkbench.tsx)은 편집한 순서대로 본문을 [PowerPoint 생성기](../src/server/data-presentation-export.ts)에 전달한다. 표지는 항상 1장이며 첫 본문은 2장이다. 각 장의 자료와 차트는 원래 주제를 따르고 쪽번호는 현재 순서를 따른다. 이 화면의 [빈 발표 양식](../src/app/examples/data-presentation/blank.pptx/route.ts)은 빌드할 때 발표자 노트를 비워 생성한다. [PPTX 출력 시험](../tests/data-presentation-export.test.ts) · [Windows PC 브라우저 시험](../tests/data-presentation-browser.ts)

표지와 본문의 **내용 편집**은 같은 구성안의 제목과 핵심 메시지를 갱신한다. 결론형 표지가 참조하는 본문 장은 고유 ID로 구분한다. 선택한 본문의 제목을 고치면 표지도 바뀌며, 표지에 직접 쓴 제목은 본문을 고쳐도 유지된다.

**정적 웹 만들기**는 같은 구성안과 표지 문구를 [HTML 생성기](../src/domain/data-presentation-web.ts)에 전달한다. 미리보기와 다운로드는 같은 HTML을 사용한다. [웹 차트](../src/domain/data-presentation-web-chart.ts)의 도형과 값 표도 파일에 들어간다. 구성안을 수정하면 두 형식의 이전 다운로드 링크를 모두 지운다. [HTML 출력 시험](../tests/data-presentation-web.test.ts) · [차트 시험](../tests/data-presentation-web-chart.test.ts)

[원자료 읽기](../src/domain/data-presentation-sources.ts)에서 파일, 텍스트와 웹 응답을 출처가 있는 장으로 만든다. SQL은 내보낸 행과 조회 결과 표를 받아 처리한다. 웹은 브라우저에서 읽을 수 있는 주소를 사용하며 복사한 HTML·표·본문도 입력할 수 있다. 전용 Excel의 월별실적 형식을 읽으면 같은 파일의 수치로 26장을 재계산한다. [원자료 시험](../tests/data-presentation-sources.test.ts)

## 블록 그림 설명과 편집기 캡처 갱신하기

블록 속성이나 단자 이름을 바꿨다면 [기본 블록 설명](../src/ui/guide/block-plates-basic.ts)과 [고급 블록 설명](../src/ui/guide/block-plates-advanced.ts)에서 해당 블록 ID의 설정 순서와 그림을 확인한다. 촬영 예제는 [편집기 캡처 스크립트](../tests/capture-block-photos.mjs)에 있다.

격리한 로컬 작업실 주소를 `STUDIO_TEST_URL`로 지정한 뒤 `node --import tsx tests/capture-block-photos.mjs`를 실행한다. 스크립트가 시험 계정에서 각 블록을 선택해 `public/guide/blocks/`의 WebP와 `src/ui/guide/block-photos.json`의 번호 위치를 함께 갱신한다. 팀 내부 화면은 실제 예제에서 **팀 열기**를 누른 뒤 촬영한다.

## 외부 Skill 추천에 가이드 추가하기

브라우저에서 단독으로 열 수 있는 HTML 파일을 UTF-8로 저장해 `docs/skill-books/` 바로 아래에 넣으세요. `pnpm dev`로 실행 중인 작업실에서 **도움말 → 외부 Skill 추천**을 새로고침하면 새 항목이 나타납니다. 배포본은 `pnpm build` 시점의 목록과 HTML을 함께 제공하므로 다음 빌드를 배포할 때 갱신됩니다. 페이지에서 **가이드 열기**로 본문을 확인하고 **HTML 다운로드**로 받은 파일도 열어 보세요.

목록 이름은 HTML의 `<title>`에서 가져오고, 비어 있으면 확장자를 뺀 파일명을 씁니다. 추천 설명은 `<meta name="description" content="…">`에 적힌 내용입니다. 설명이 없어도 열기와 다운로드를 사용할 수 있습니다.

목록에서 보이는 문구만 바꾸려면 HTML 옆에 같은 이름의 `.meta.json` 파일을 두세요. 예를 들어 `diagram.html`의 추천 설명은 `diagram.meta.json`에 아래와 같이 적습니다. 이름은 계속 HTML 제목을 따릅니다.

```json
{
  "description": "낯선 코드에서 요청 흐름을 추적할 때 쓰세요. 모듈 간 데이터 이동을 다이어그램으로 정리할 수 있습니다."
}
```

필요한 항목만 지정하세요. `name`은 표시 이름, `description`은 추천 설명, `useCase`는 추천 작업, `source`는 원본 저장소의 HTTP(S) 주소입니다. 이름이나 소개만 고칠 때는 HTML 파일명을 유지하면 기존 링크로 계속 열 수 있습니다. 기존 네 가이드 뒤에 새 가이드가 파일명 순서로 표시됩니다. [목록 생성 규칙](../src/server/skill-guide-discovery.ts) · [가이드 제공 경로](../src/app/skill-books/%5Bid%5D/route.ts)

## 블록·포트·예제 템플릿

왼쪽 메뉴 **예제**에서 **예제 템플릿**은 수준별 실습을, **예제 프로젝트**는 미리보기와 ZIP 다운로드가 있는 프로젝트 목록을 엽니다. 프로젝트 목록은 `/?view=example-projects`에서 바로 열 수 있습니다. 예제 항목의 제목·미리보기·ZIP을 바꿀 때는 [프로젝트 목록](../src/ui/guide/ExampleProjects.tsx)과 [카탈로그 회귀 시험](../tests/equipment-inspection-recovery-catalog-browser.ts)을 확인하세요.

프로젝트 ZIP 5개의 배포 스크립트는 [공용 OpenCode 패키징 코드](../examples/agent-project-kit/project_skill_package.py)로 Agent, 명령, 로컬 모델 기본값을 묶는다. Agent가 프로젝트의 `SKILL.md`를 불러오면 [공용 실행기](../examples/agent-project-kit/project-skill-runner.mjs)가 해당 프로젝트의 `generate_for_agent.py`를 호출하고 저장 위치를 돌려준다. 새 프로젝트에 같은 구조를 추가할 때는 이름이 같은 명령과 Skill, 생성 스크립트, 사용자 README의 결과 경로를 대조한다. 실습의 기본 Skill은 [그래프 연결 함수](../src/domain/lesson-skills.ts)와 [실행 시험](../tests/engine.test.ts)을 함께 확인한다.

**예제 프로젝트 → 요구사항으로 웹사이트 만들기**는 한국어 요청에서 구성안을 만들고, 사용자가 확정한 페이지와 기능을 실행 가능한 사이트 ZIP으로 내보냅니다. [제작 예제 개발 가이드](../examples/website-brief-studio/DEVELOPMENT_GUIDE.md)에서 해석 규칙, 렌더러, 문의 저장소를 확인하세요. 루트에서 `python examples/website-brief-studio/package_project.py public/website-brief-studio.zip`으로 제작기 배포본을 갱신한 뒤, 그 사본으로 두 번째 ZIP을 받아 실제 사이트를 다시 실행하세요.

**예제 프로젝트 → 웹 프로젝트 제작기**에서 첫 번째 ZIP은 제작기, 두 번째 ZIP은 사용자가 설계한 독립 앱입니다. [제작기 개발 가이드](../examples/web-project-maker/DEVELOPMENT_GUIDE.md)에서 설계 API와 생성 앱 원본을 찾을 수 있습니다. 저장소 루트에서 `python examples/web-project-maker/package_project.py public/web-project-maker.zip`으로 배포본을 갱신한 뒤, 내려받은 제작기에서 만든 ZIP도 별도 폴더에 풀어 검증하세요. 두 예제의 목록 항목과 다운로드 링크는 [카탈로그](../src/ui/guide/ExampleProjects.tsx)와 [브라우저 회귀 시험](../tests/equipment-inspection-recovery-catalog-browser.ts)에서 함께 관리합니다.

**예제 프로젝트 → 개발 작업 대장**은 독립 실행용 프로젝트를 내려받는 항목입니다. [카탈로그](../src/ui/guide/ExampleProjects.tsx)에서 목록 항목과 다운로드 경로를, [프로젝트 소스](../examples/web-development-starter/README.md)에서 독립 실행 코드와 문서를 관리합니다. 수정한 뒤 저장소 루트에서 `python examples/web-development-starter/package_project.py public/web-development-starter.zip`을 실행하세요. ZIP을 새 폴더에 풀어 기본 시험을 실행하고, 카탈로그에서 받은 파일과 로컬 ZIP이 같은지 확인하세요. [브라우저 회귀 시험](../tests/equipment-inspection-recovery-catalog-browser.ts)

**업무 가이드 사이트 제작기**와 **웹 대시보드 사이트 제작기**는 저장한 편집 내용으로 미리보기와 완성 사이트 ZIP을 만듭니다. 제작기 배포본은 저장소 루트에서 `python examples/work-guide-site-maker/package_project.py public/work-guide-site-maker.zip` 또는 `python examples/web-dashboard-site-maker/package_project.py public/web-dashboard-site-maker.zip`으로 갱신하세요. Windows에서 `node tests/site-maker-zip-browser/browser.cjs`를 실행하면 제작기에서 완성 ZIP을 받고 별도 폴더에서 두 사이트를 시작합니다. 가이드는 `충전기` 검색과 체크 상태의 사본 분리를, 대시보드는 샘플 6건의 기간·지점별 집계와 CSV 교체를 확인합니다. 같은 명령에 `--write-previews`를 추가하면 카탈로그 이미지를 다시 촬영합니다. [가이드 제작기](../examples/work-guide-site-maker/README.md) · [대시보드 제작기](../examples/web-dashboard-site-maker/README.md) · [카탈로그 회귀 시험](../tests/equipment-inspection-recovery-catalog-browser.ts)

**예제 프로젝트 → Agent 답변 변경 검증기**는 답변 두 벌을 같은 규칙으로 판정하고 HTML 비교표와 실패 목록 CSV를 내보냅니다. 저장소 루트에서 `python examples/agent-answer-check/package_project.py public/agent-answer-check.zip`으로 배포본을 갱신하세요. Windows의 새 폴더에 ZIP을 풀고 `/agent-answer-check`와 사용자 JSON을 지정한 명령을 각각 실행해 `report.html`과 `failures.csv`를 대조하세요. 카탈로그 미리보기는 샘플로 만든 `report.html`을 Windows Chrome 1,440px에서 열어 촬영합니다. [입력과 실행 안내](../examples/agent-answer-check/README.md) · [동봉 Skill 시험](../tests/project-template-skills.test.ts) · [카탈로그 시험](../tests/equipment-inspection-recovery-catalog-browser.ts)

**예제 프로젝트 → 고객 문의 분류 결과 검토하기**에서는 문의 CSV를 검토 프로젝트 ZIP으로 만듭니다. 저장소 루트에서 `python examples/customer-inquiry-review/package_project.py public/customer-inquiry-review.zip`으로 배포본을 갱신하세요. 새 폴더에서 `/customer-inquiry-review`로 만든 결과 ZIP을 따로 풀고 `start.cmd`를 실행하세요. 배송 제안을 승인하고, 복수 후보 문의를 수정 확정하고, 분류가 애매한 문의를 보류한 뒤 확정 CSV와 이력 CSV를 대조하세요. 다시 시작한 화면에서 판정이 남아 있는지도 확인하세요. [입력과 실행 안내](../examples/customer-inquiry-review/README.md) · [동봉 Skill 시험](../tests/project-template-skills.test.ts) · [카탈로그 시험](../tests/equipment-inspection-recovery-catalog-browser.ts)

**예제 프로젝트 → 대시보드에 넣기 전 주문 CSV 검수하기**는 오류가 있는 모든 행의 원본 시작 행과 사유를 `report.html`과 `errors.csv`에 씁니다. 저장소 루트에서 `python examples/order-csv-check/package_project.py public/order-csv-check.zip`으로 배포본을 갱신하세요. 새 폴더에 풀고 `/order-csv-check`와 정상 주문 CSV를 지정한 명령을 각각 실행하세요. 샘플의 중복 주문번호 두 행을 모두 확인하고, 통과한 결과의 `checked-orders.csv`를 대시보드 제작기에 적용하세요. [검사 기준과 실행 안내](../examples/order-csv-check/README.md) · [동봉 Skill 시험](../tests/project-template-skills.test.ts) · [카탈로그 시험](../tests/equipment-inspection-recovery-catalog-browser.ts)

**예제 프로젝트 → 이미지 무손실 최적화**는 Agent 호출로 PNG·JPEG를 검사하고 작은 사본과 용량 검증표를 내보냅니다. 저장소 루트에서 `python -B examples/image-lossless-optimize/package_project.py public/image-lossless-optimize.zip`으로 배포본을 갱신하세요. Windows x64에서 동봉 샘플을 실행해 `output/optimized-images.zip`을 만든 뒤, `pwsh -File scripts/render-image-lossless-preview.ps1 -ResultZip <결과-ZIP-경로>`로 실제 용량과 절감률을 카탈로그 미리보기에 반영하세요. [실행과 지원 형식 안내](../examples/image-lossless-optimize/README.md) · [미리보기 생성기](../scripts/render-image-lossless-preview.ps1) · [동봉 Skill 시험](../tests/project-template-skills.test.ts)

**예제 프로젝트 → 업무 지침을 Anki 복습 카드로 만들기**는 로컬 Markdown 지침 한 파일에서 Anki에 가져갈 `cards.tsv`와 `evidence.tsv`를 만듭니다. 저장소 루트에서 `python -B examples/guideline-flashcards/package_project.py public/guideline-flashcards.zip`으로 배포본을 갱신하세요. Windows에서 새 폴더에 풀고 `/guideline-flashcards`를 실행해 답변을 원문과 대조하고, 확인이 필요한 항목이 근거표에 남는지 확인하세요. `pwsh -File scripts/render-guideline-flashcards-preview.ps1 -ResultZip <결과-ZIP-경로>`로 동봉 샘플의 결과를 미리보기에 반영합니다. [실행과 Anki 가져오기 안내](../examples/guideline-flashcards/README.md) · [동봉 Skill 시험](../tests/project-template-skills.test.ts)

**예제 프로젝트 → NetworkX 방식으로 부품 공급 중단 영향 찾기**는 로컬 CSV의 구성 관계를 따라 직접·간접 영향 완제품, 제품별 최단 경로와 단계별 원본 행을 내보냅니다. 저장소 루트에서 `python -B examples/supply-impact/package_project.py public/supply-impact.zip`으로 배포본을 갱신하세요. 새 폴더에서 `/supply-impact CELL-01`로 실행해 휴대 조명의 4행과 휴대 센서의 2행·3행을 원본과 대조하세요. `pwsh -File scripts/render-supply-impact-preview.ps1 -ResultZip <결과-ZIP-경로>`로 샘플 미리보기를 갱신합니다. [NetworkX 설명과 CSV 안내](../examples/supply-impact/README.md) · [동봉 Skill 시험](../tests/project-template-skills.test.ts)

**예제 프로젝트 → DuckDB 방식으로 발주·입고를 맞춰 미입고 수량 찾기**는 발주와 입고 CSV를 발주 항목별로 연결해 미입고·초과 입고와 원본 행을 내보냅니다. 저장소 루트에서 `python -B examples/receipt-reconcile/package_project.py public/receipt-reconcile.zip`으로 배포본을 갱신하세요. 새 폴더에서 `/receipt-reconcile`을 실행해 분할 입고의 합계와 연결 불가 입고의 원본 5행을 대조하세요. `pwsh -File scripts/render-receipt-reconcile-preview.ps1 -ResultZip <결과-ZIP-경로>`로 샘플 미리보기를 갱신합니다. [DuckDB 설명과 CSV 안내](../examples/receipt-reconcile/README.md) · [동봉 Skill 시험](../tests/project-template-skills.test.ts)

**예제 프로젝트 → DVC 방식으로 주간 보고서에 쓴 데이터 판본 보관하고 집계 재현하기**는 로컬 원본 CSV, 규칙, 집계표와 SHA-256 기록을 판본 ZIP으로 저장합니다. 저장소 루트에서 `python -B examples/report-snapshot/package_project.py public/report-snapshot.zip`으로 배포본을 갱신하세요. 새 폴더에서 `/report-snapshot`을 실행하고 저장된 ZIP으로 `/report-snapshot replay`를 실행해 서울 140개, 부산 100개를 대조하세요. `pwsh -File scripts/render-report-snapshot-preview.ps1 -SnapshotZip <판본-ZIP-경로> -ReplayZip <재현-ZIP-경로>`로 샘플 미리보기를 갱신합니다. [DVC 설명과 실행 안내](../examples/report-snapshot/README.md) · [동봉 Skill 시험](../tests/project-template-skills.test.ts)

**예제 프로젝트 → scikit-learn 방식으로 부품 불량 예측 모델 검증하기**는 학습·평가 Agent를 순서대로 호출합니다. Windows x64용 Python 3.13에서 잠금 파일의 패키지를 준비해 배포 ZIP을 갱신하고, 새 폴더에서 `/part-defect-eval`을 실행하세요. 두 모델 정확도 90%, 불량 발견 0/2건과 2/2건을 확인하고, 로트가 겹치는 파일의 평가가 중단되는지 확인하세요. `pwsh -File scripts/render-part-defect-eval-preview.ps1 -ResultZip <결과-ZIP-경로>`로 실행 결과를 미리보기에 반영합니다. [입력·오프라인 배포 안내](../examples/part-defect-eval/README.md) · [미리보기 생성기](../scripts/render-part-defect-eval-preview.ps1) · [동봉 Skill 시험](../tests/project-template-skills.test.ts)

**예제 프로젝트 → SHAP 방식으로 예상 배송 시간을 올리고 내린 항목 확인하기**는 모델을 고정하고 설명·검증 Agent를 순서대로 호출합니다. Windows x64용 Python 3.13에서 동봉할 패키지를 준비해 ZIP을 갱신하고, 새 폴더에서 `/delivery-time-shap`을 실행하세요. 결과에서 `A-017`의 예측 40분, 거리 −5분, 대기 +10분과 전체 평가 MAE 2.5분을 확인합니다. `pwsh -File scripts/render-delivery-time-shap-preview.ps1 -ResultZip <결과-ZIP-경로>`로 샘플 결과를 미리보기에 반영합니다. [입력·오프라인 배포 안내](../examples/delivery-time-shap/README.md) · [미리보기 생성기](../scripts/render-delivery-time-shap-preview.ps1) · [동봉 Skill 시험](../tests/project-template-skills.test.ts)

**예제 프로젝트 → 흐름무늬 포스터 제작기**는 `algorithmic-art` 원문과 조절 가능한 독립 HTML을 동봉합니다. `python -B -X utf8 examples/flow-poster/package_project.py public/flow-poster.zip --demo public/examples/flow-poster.html`로 ZIP과 카탈로그의 웹 데모를 갱신하세요. `node --import tsx tests/flow-poster-browser.ts public/examples/flow-poster.html public/project-previews/flow-poster.png`로 Windows Chrome에서 같은 설정의 재현성, PNG 다운로드와 분할 창을 확인하고 미리보기를 촬영합니다. [제작기 원본](../examples/flow-poster/README.md) · [동봉 Skill 시험](../tests/project-template-skills.test.ts)

**TNC·OCD·CD·OVL·INS 기록으로 어느 LOT부터 검토할까?**에서는 다음 입력으로 판단 양식과 다운로드 결과를 대조하세요.

- 두 사례 모두 직접 경보 LOT `L202`를 첫 번째로, 같은 식각 이력이 있는 `L203`을 추가 확인 대상으로 표시해야 합니다. 계측·이력 CSV에서 `L202`를 `L999`로 바꿔도 1순위는 `L999`입니다.
- 사례 A에서 OVL 측정과 기준판의 레이어 쌍만 함께 `M3-M4`로 바꿔 보세요. 노광·현상 이력은 `M0-M1`이므로 OVL은 보완 대상입니다. 사례 B에서는 OCD 모델판 불일치와 INS 누락을 표시하면서 직접 CD 경보와 추가 확인 LOT를 유지해야 합니다.
- 같은 지점·장비에서 얻은 CD 재측정인지 확인하세요. 이전 CSV에 `site_id`나 `measurement_tool`이 빠졌으면 직접 경보를 확정하기 전에 보완할 자료를 안내해야 합니다. 작성 담당의 답을 짧은 메모로 고정해도 이슈 카드와 판단 기록에서 사람이 입력한 판단·이유·담당자·기한을 읽을 수 있어야 합니다. [실습 정의](../src/domain/process-metrology-issue-template.ts) · [계산 시험](../tests/process-metrology-issue-evidence.test.ts) · [실행 시험](../tests/process-metrology-issue.test.ts) · [브라우저 시험](../tests/process-metrology-issue-browser.ts)

**같은 웨이퍼인데 계측기마다 값이 다르면 무엇부터 확인할까?**에서는 두 사례의 웨이퍼 차이가 같아도 점검용 시편에 따라 재측정의 첫 확인 항목이 달라져야 합니다. 레시피를 바꾸거나 반복 행을 빼서 비교 수와 제외 사유를 확인하세요. 원본 대조 담당은 두 CSV를 읽으며, 수정한 계획이 교대 인계와 다운로드 파일에 전달돼야 합니다. [실습 정의](../src/domain/wafer-metrology-comparison-template.ts) · [계산 시험](../tests/wafer-metrology-evidence.test.ts) · [문답·파일 시험](../tests/wafer-metrology-comparison.test.ts)

**이번 주 운영 보고서에서 무엇부터 검토할까?**를 바꿀 때는 같은 시험 대화에서 1~3주차의 첫 검토자가 근거 → 합계 → 근거 순으로 바뀌는지 확인하세요. 사본의 원자료를 바꿔 두 오류가 함께 생기면 두 수정 담당자가 모두 실행되어야 합니다. 재실행한 주차는 한 번만 집계하고 새 대화는 이전 대화의 기록을 읽지 않아야 합니다. [원자료와 판정 규칙](../src/domain/weekly-report-review.ts) · [담당자와 블록 연결](../src/domain/weekly-report-template.ts) · [브라우저 시험](../tests/weekly-operations-review-browser.ts)

**사내 교육 장소가 바뀌면 어떻게 다시 알릴까?**의 회신을 바꿔 시작 시각이 확인 중인 경우와 확정된 경우의 공지 본문을 대조하세요. 요약에 **예**라고 답할 때 초안 작성 단계가 시작되는지 확인하세요. 사본의 **일반 공지 작성 지침**은 원본 Skill의 `examples/general-comms.md`를 참고한 실습용 한국어 안내입니다. [실습 정의](../src/domain/internal-training-change-notice-template.ts) · [문답·파일 시험](../tests/internal-training-change-notice.test.ts) · [브라우저 시험](../tests/internal-training-change-notice-browser.ts)

**웹 개발 입문·초급·중급**은 독립 화면과 작업실에 같은 반납 목록 및 단건 수신 기록을 입력한다. 목록을 고쳐 새로 만든 뒤 이전 결과가 섞이지 않는지 확인하고, 대상 이외 장비의 승인 값이나 이력의 알림 ID만 바꾼 기록으로 중급 검증이 실패하는지 확인한다. ZIP의 README에서 여는 실습 단계와 담당자의 원본 Skill도 사본과 일치해야 한다. [실습 정의](../src/domain/equipment-inspection-starter-templates.ts) · [단건 수신과 검증](../src/domain/inspection-starters.mjs) · [Windows 브라우저 시험](../tests/equipment-inspection-starters-browser.ts)

**웹 개발 → 검수 알림이 뒤늦게 오거나 다시 오면 무엇이 남아야 할까?**의 독립 HTML과 ZIP의 HTTP 수신기는 같은 장비 상태와 처리 이력 규칙을 사용합니다. 두 입력 문서와 장비를 바꾸고 세 시나리오를 독립적으로 실행하세요. 저장 전 실패와 응답 유실은 첫 시도 직후의 이력 건수로 구별합니다. 실습을 다시 실행하면 원래 점검 Skill의 개별 조항이 보존되고 복구 점검 절은 한 번만 들어가야 합니다. [전문가 실습 정의](../src/domain/equipment-inspection-recovery-template.ts) · [공통 처리 규칙](../src/domain/inspection-recovery.mjs) · [HTTP 재전송 시험](../src/domain/inspection-recovery-webhook.test.mjs) · [작업실 시험](../tests/equipment-inspection-recovery-catalog-browser.ts)

**웹 개발 → 검수가 끝나면 장비 반납 목록은 어떻게 바뀔까?**는 독립 HTML과 ZIP의 로컬 HTTP 수신기가 같은 검수 처리 코드를 사용합니다. 학습자 화면에서 같은 알림을 두 번 입력하고, 장비 세 대의 검수·재대여 상태와 수신 두 건·이력 한 건을 대조하세요. 템플릿을 바꿀 때는 검증 기록이 여섯 담당에게 전달되고 결과 파일 두 개를 받을 수 있는지도 확인하세요. [실습 정의](../src/domain/equipment-inspection-web-template.ts) · [공통 처리 코드](../src/domain/inspection-receiver.mjs) · [원본 패키지 검증](../tests/equipment-inspection-skills.test.ts) · [Windows 브라우저 시험](../tests/equipment-inspection-example-browser.ts)

**업무 용어와 판단 기준 정리**의 입문·초급은 사용자가 실습 간에 결과 본문을 직접 옮깁니다. 기본 예시와 다른 창구 기록을 넣고, 초급의 두 번째 답변에서 수신인이나 질문 순서를 바꾸세요. 원문 표현과 변경한 우선순위가 최종 Markdown과 중급의 담당자 질문지까지 이어지는지 확인하세요. [두 실습 정의](../src/domain/equipment-return-starter-templates.ts) · [실행과 답변 검증](../tests/equipment-return-starters.test.ts) · [브라우저 시험](../tests/equipment-return-starters-browser.ts)

전문가 **재대여 기준을 합의하면 어떤 판정이 달라질까?**는 중급 문서 두 개, 고급 최종 판정표, 새 장비 사례를 별도 입력으로 받습니다. 고급에서 미확정으로 남긴 항목 중 정책에 관한 질문만 만들고, 담당자가 한 장비에만 허용한 예외는 해당 장비에만 적용하는지 확인하세요. 재대여 조건이 이미 확정됐을 때는 원래 문서 두 개가 그대로 전달되고 같은 기준으로 기존·신규 판정표가 작성돼야 합니다. [전문가 실습 정의](../src/domain/equipment-relending-agreement-template.ts) · [회신과 재판정 시험](../tests/equipment-relending-agreement.test.ts) · [브라우저 시험](../tests/equipment-relending-agreement-browser.ts)

고급 **이 장비는 반납 완료일까, 다시 물어봐야 할까?**는 같은 주제의 중급에서 만든 문서 두 개를 별도의 필수 입력으로 받습니다. 중급 문서의 줄바꿈이 유지되는지, 이미 판정한 항목이 재질문에 섞이지 않는지 확인하세요. 미확정 목록이 비면 회신 대기 없이 최종 판정표를 전달합니다. 회신 경로에서는 한 장비에 대한 답과 여러 장비에 적용할 규칙을 구별하고, 부분 회신 뒤에도 최초 판정과 근거를 읽을 수 있어야 합니다. [고급 실습 정의](../src/domain/equipment-return-cases-template.ts) · [분기와 회신 시험](../tests/equipment-return-cases.test.ts)

중급 **장비를 돌려받으면 반납이 끝난 걸까?**는 질문지 작성 후 회신 양식에서 대기합니다. 대기 화면의 **질문지 내려받기**와 완료 후 같은 이름의 결과 파일에 동일한 원문이 들어가는지 확인하세요. 충전기가 빠져도 다음 대여가 가능한지 정하지 않은 회신과, 재대여 보류를 명시한 회신을 각각 입력해 규칙표를 대조하세요. [장비 반납 실습](../src/domain/equipment-return-template.ts) · [회신별 실행 시험](../tests/equipment-return.test.ts) · [작업실과 ZIP 시험](../tests/equipment-return-browser.ts)

전문가 **리뷰 지적을 고치고 다시 검증하기**는 고급의 원래 기준과 두 축의 검토 결과를 입력받습니다. 수정 범위 회신 후 같은 수정 기록이 두 재검토 담당에게 전달되는지, 한쪽의 미검증 지적과 양쪽의 지적 없음이 구별되는지 확인하세요. [전문가 실습 정의](../src/domain/web-design-review-followup-template.ts) · [후속 수정 실행 시험](../tests/web-design-review-followup.test.ts)

고급 **개선 기준을 테스트로 옮겨 화면 고치기**는 처음 입력한 개선 기준과 사용자가 회신한 테스트 범위를 개발 단계에 전달합니다. 개발 기록을 받은 두 검토 담당이 병렬로 실행되고, 최종 답변에서 각각의 판정을 읽을 수 있어야 합니다. 내보내기 지침을 바꿀 때는 실패와 통과가 같은 테스트에서 관찰됐는지, 두 담당자가 같은 변경을 읽었는지 확인하세요. [고급 실습 정의](../src/domain/web-design-tdd-review-template.ts) · [단계별 실행 시험](../tests/web-design-tdd-review.test.ts) · [실제 프로젝트 작업 지침](../src/domain/web-project-work.ts)

**이 변경을 배포해도 될까?**를 수정하면 **배포 요구사항**, **코드 변경 내역**, **테스트 기록**을 바꿔 두 검토자가 같은 분담 지시와 같은 후보판을 받는지 확인하세요. 충분한 기록, 확인된 실패, 한쪽 또는 양쪽 검토자의 근거 누락을 비교하세요. 템플릿 사본과 Agent ZIP에는 검토팀 지침과 참고용 `swarm-init` 원문이 들어갑니다. 외부 MCP 연결은 설정하지 않습니다. [실습 정의](../src/domain/release-review-template.ts) · [실행 시험](../tests/release-change-review.test.ts) · [사본·ZIP 검사](../tests/agent-export-data.test.ts) · [브라우저 검사](../tests/release-change-review-browser.ts)

**지난 검토로 다음 변경 계획을 어떻게 세울까?**를 수정하면 같은 시험 대화에서 후보 C의 공백 입력 실패가 후보 D의 첫 시험에 반영되는지 확인하세요. 새 대화에서 D부터 요청하면 기본 순서로 시작해야 합니다. 실습 화면의 저장 요청 횟수와 ZIP에 동봉하는 로컬 테스트의 수신 횟수를 비교하세요. [블록·Skill 배치](../src/domain/release-cycle-template.ts) · [기억과 판정 규칙](../src/domain/release-cycle-evidence.ts) · [브라우저 시험](../tests/release-review-cycle-browser.ts)

예제 템플릿을 추가할 때는 실습의 `level`과 `topic`을 함께 지정하세요. 목록에서 **실습 수준**과 **실습 주제**를 차례로 선택해 새 실습이 표시되는지 확인하세요. 상세의 **완성 결과**에는 `example`이 기본으로 표시됩니다. 이 값이 중간 질문이나 실습 지시라면 상세용 결과에서 완성된 답변이나 산출물의 예시를 지정하세요. 표시할 파일명과 링크는 실습의 실제 생성 파일과 대조하세요. [실습 타입과 선택지](../src/domain/types.ts) · [상세용 결과](../src/ui/guide/lesson-result.ts) · [브라우저 시험](../tests/home-lesson-browser.ts)

**구매 결재가 끝나면 예산도 확보된 걸까?**를 수정하면 같은 사례에서 두 시스템을 각각 선택하세요. 회신하기 전에 문서 작성 단계가 실행되는지, 선택을 바꿨을 때 두 문서의 확정 권한이 함께 바뀌는지 대조하세요. 미정 회신에서는 다시 입력하는 안내를 확인하세요. [실습 정의](../src/domain/purchase-budget-reservation-template.ts) · [회신·문서 시험](../tests/purchase-budget-reservation.test.ts) · [브라우저 시험](../tests/purchase-budget-reservation-browser.ts)

웹 디자인 개선 예제의 필터나 데이터를 바꾸면 내려받는 HTML과 코드 발췌의 공통 원본을 고치고, 고급 **한 화면을 여러 Agent로 개선하기**의 **주문 목록 동작 설명**도 실제 화면과 대조하세요. 이 실습은 설명 하나를 네 담당자의 참고 자료에 연결합니다. 설명을 편집한 뒤 네 역할이 새 본문을 받는지, 개발자가 두 검토 의견을 받아 다음 단계로 넘기는지 확인하세요. [주문 관리 예제 원본](../src/domain/web-design-example.ts) · [입문~중급](../src/domain/web-design-starter-templates.ts) · [고급 한 화면 협업](../src/domain/web-design-single-screen-template.ts) · [한 화면 실행 시험](../tests/web-design-single-screen.test.ts) · [공통 UI·단계별 개편](../src/domain/web-design-team-templates.ts)

중급 **질문으로 화면 개선 기준 정하기**는 요구사항 확인 담당의 출력을 회신 양식에 표시합니다. 사용자가 답하면 용어 정리 담당에게 최초 요청, 확인 질문, 사용자 답변, 화면 동작 설명이 전달됩니다. 이 흐름을 수정할 때는 서로 다른 답변으로 같은 예시를 실행해 개선 기준이 달라지는지 확인하세요. [질문 실습 정의](../src/domain/web-design-questions-template.ts) · [질문·회신 실행 시험](../tests/web-design-questions.test.ts)

한국어 실습 지침과 원본 Skill의 역할별 연결은 템플릿에서 관리합니다. 예제 사본을 만들면 서버가 해당 템플릿이 참조한 원본 패키지를 소유자의 자료판에 연결합니다. 원본 패키지의 파일 구성이 바뀌면 서버에서 읽는 파일 목록과 ZIP의 바이트 대조 시험을 함께 확인하세요. 예전 사본은 저장 당시의 연결과 지침으로 열립니다. [템플릿의 역할별 Skill 연결](../src/domain/lesson-skills.ts) · [원본 자료판 설치](../src/server/lesson-original-skills.ts) · [사본·ZIP 시험](../tests/agent-export-data.test.ts)

도서관의 **행사 신청이 정원을 넘으면 어떻게 할까?**에서 대기 접수 여부를 확정한 답변과 미정인 답변을 번갈아 넣고 질문지의 첫 문항을 비교하세요. **현장 인터뷰로 신입 안내문 쓰기**에서는 메모와 예상 독자를 바꾼 뒤 직접 입력한 도입이 안내문의 첫 문장이 되는지 확인하세요. 두 템플릿의 `skillGuide.bookId`는 외부 Skill 추천에 등록한 가이드의 공개 주소 식별자입니다. [행사 접수 실행 시험](../tests/event-registration-template.test.ts) · [인터뷰 글쓰기 실행 시험](../tests/interview-writing-template.test.ts) · [가이드 주소 시험](../tests/skill-guide-discovery.test.ts)

웹 디자인 템플릿의 해당 작업 블록에서 **속성 → 고급 설정 → 내보낸 Agent의 프로젝트 작업**을 바꾸면 ZIP에서 대표 Agent가 맡을 조사·수정·검증 범위가 달라집니다. 작업실 시험은 연결된 자료와 코드 예시를 사용합니다. [코딩 도구의 작업 정의](../src/domain/web-project-work.ts) · [템플릿 사본·ZIP 브라우저 시험](../tests/web-design-catalog-browser.ts) · [수준별 실제 모델 시험](../tests/live-web-design.ts)

| 바꾸려는 것 | 구현과 확인할 동작 |
|---|---|
| 블록 이름, 속성, 기본값, 추천 수준 | 제작 메뉴 항목은 `palette`, 추천 수준은 블록 정의의 `level`에서 확인하세요. 여러 실행 방식이 한 메뉴에 속하면 같은 `menuType`을 사용합니다. `modes`에 실행 방식 선택지가 있습니다. `createBlock`은 새 블록에 정의된 속성 기본값을 적용합니다. [블록 정의](../src/domain/catalog.ts) · [블록 생성](../src/domain/graph.ts) · [메뉴·기존 설계 시험](../tests/domain.test.ts) |
| 분기와 포트 연결 규칙 | `portsFor`는 블록 설정에 따라 입출력 포트를 만듭니다. `connectionOptions`는 연결 가능한 포트 조합을 찾습니다. `connectBlocks`는 출발·도착 블록 ID와 연결 종류(`kind`), 출발 포트(`out`), 도착 포트(`input`)를 담은 연결 배열을 반환합니다. 편집기의 `connect`는 반환된 연결을 `graph.edges`에 추가합니다. 사용자가 분류 이름을 ‘미분류’로 정해도 기본 ‘미분류’와 포트 ID가 달라야 합니다. [포트 정의](../src/domain/catalog.ts) · [그래프 타입](../src/domain/types.ts) · [연결·검증](../src/domain/graph.ts) · [편집기의 연결 처리](../src/ui/editor/Editor.tsx) · [포트 시험](../tests/domain.test.ts) |
| 블록의 실행 결과와 다음 실행 경로 | `evaluate`에서 블록의 입력·출력 값과 실행 결과에 따라 선택하는 포트를 확인하세요. 새 시작·참조·종료 유형을 추가하면 `executeGraph`가 실행할 노드를 고르는 조건도 확인합니다. 이전 형식의 설계 JSON을 가져올 때는 `migrateGraph`가 변환합니다. [블록 실행](../src/engine/operations.ts) · [실행 순서](../src/engine/index.ts) · [이전 설계 변환](../src/domain/graph.ts) · [실행 결과 시험](../tests/engine.test.ts) |
| 실습의 원문, 그래프, 시험 질문 | `templates`에서 실습 ID를 찾아 `graph`, `question`, `steps`, `checks`를 함께 보세요. `createProject`는 새 사본에 그래프를 복제합니다. `projectLesson`은 이전 사본의 설계를 보고 그 사본에서 수행할 수 있는 실습 안내를 적용합니다. 도서관 초급 템플릿 **내 자료로 안내하기**를 수정했다면 새 사본에서 `대출안내.txt`를 내려받아 화면의 답변·인용과 대조하세요. 파일 생성 블록이 없는 이전 사본에서는 수정 전후의 답변과 인용을 화면에서 비교하세요. [실습 정의](../src/domain/templates.ts) · [사본 생성](../src/server/projects.ts) · [기존 사본 안내](../src/ui/Studio.tsx) · [실제 모델 실습 시험](../tests/live-service.ts) |

## 캔버스와 편집기

**편집 중인 초안의 연결 순서를 보고 싶습니다.** 편집기 상단 **흐름도 보기**는 현재 열어 둔 설계와 선택 블록을 [읽기 전용 흐름도](../src/ui/editor/WorkflowDiagramDialog.tsx)에 전달합니다. 블록 이름, 연결 종류, 분기 단자와 선의 경로는 편집기의 표시 함수를 사용합니다. 팀 안에서 흐름도를 열면 해당 팀에서 시작하고, 흐름도 안에서 다른 블록을 보아도 편집기로 돌아왔을 때의 선택은 유지됩니다. [편집기 브라우저 시험](../tests/editor-flow-diagram-browser.ts)

**특정 AI 블록이 내보낸 Agent에서 다른 모델을 써야 합니다.** 블록의 **고급 설정 → 내보낸 Agent의 실행 모델 → 별도 모델 직접 지정**을 고른 뒤 **Agent 내보내기 → 별도 실행 모델**에서 모델 ID와 키 환경변수 이름을 연결하세요. 설계에는 이 블록이 별도 모델을 쓴다는 선택이 저장되고, 모델 ID와 변수 이름은 해당 ZIP에 담깁니다. 다운로드 후 `.env`의 빈 값에 키를 입력하고 코딩 도구의 로컬 인증 설정에서 그 변수를 연결하세요. [단계 판별과 입력 검사](../src/domain/agent-export.ts) · [ZIP 생성](../src/server/agent-model-instructions.ts) · [웹 실행 시험](../tests/engine-api.test.ts)

**Agent ZIP에서 자료나 단계가 빠집니다.** 편집기의 **Agent 내보내기 → ZIP 내려받기**로 받은 파일을 열어 `AGENTS.md`에서 단계별 입력·분기·승인 조건과 자료 경로를 확인하세요. `project.exportPreview`는 현재 캔버스에서 자료의 버전과 사용 위치를 찾습니다. `project.exportAgent`는 다운로드 시 선택한 자료의 권한과 버전을 다시 확인합니다. 선택 자료의 원본 크기 합계는 중복을 제외하고 32 MiB까지입니다. Skill 원문과 부속 파일은 `.agents/skills/<id>/`에 있고, Claude Code는 `.claude/skills/<id>/SKILL.md`에서 원문을 참조합니다. [자료 선택 화면](../src/ui/editor/AgentExportDialog.tsx) · [자료 확인](../src/server/agent-export.ts) · [Skill 경로 생성](../src/server/agent-skill-export.ts) · [ZIP 시험](../tests/agent-zip.test.ts)

**같은 하위 설계를 여러 곳에서 호출합니다.** 각 호출의 저장판이 같으면 ZIP에는 `workflow/edition-*.md` 한 벌이 들어갑니다. 다른 판을 지정하면 별도 지침을 사용합니다. 단계 호출의 결과는 그 호출의 다음 경로로, Agent가 도구로 호출한 결과는 해당 Agent의 다음 판단으로 돌아갑니다. 고유한 단계를 펼쳐도 깊이·크기 한도를 넘는 호출은 **실행 준비**와 README에서 확인하세요. [저장판 확인](../src/server/workflow-refs.ts) · [호출·복귀 시험](../tests/agent-export-shared-editions.test.ts)

**근거 있음 경로에서 어떤 원문을 대조했는지 확인합니다.** **원문 대조 필수** 단계와 원문 근거를 요구하는 동적 배정은 채택한 인용의 판을 먼저 확인합니다. 판이 비어 있으면 **판 번호**에 회신하고, 같은 판의 연결 원문이 없으면 요청받은 파일을 첨부하세요. 같은 실행에서 판·행·인용과 연결 또는 회신 원문 표시를 확인할 수 있습니다. [근거 판정](../src/engine/evidence.ts) · [원문 회신 시험](../tests/evidence-original.test.ts)

자료 검색 결과의 `version`은 원문 판이고, 자료집에서 찾은 결과의 `indexVersion`은 색인 판입니다. 예를 들어 1판 문서를 자료집 7판에 색인하면 두 값은 각각 `"1"`, `"7"`입니다. `assetId`는 자료함에 등록한 원문에 있습니다. 같은 원문에서 같은 행과 인용을 두 번 찾으면 한 후보로 세고, LF·CRLF·CR로 나뉜 행의 번호는 1부터 셉니다. 발행할 때는 색인한 스냅숏의 원문을, 철회할 때는 현재 발행 중인 원문을 확인하세요. [검색·원문 대조 시험](../tests/evidence-original.test.ts) · [원문 선택·발행판 시험](../tests/agent-export-data.test.ts)

**Agent 내보내기**에서 같은 이름의 자료는 체크 항목의 단계 번호로 구분합니다. 같은 프로젝트에서 이름과 상대경로가 고유한 파일을 함께 담으면 `Guide.md`에서 `appendix.md` 같은 문서 링크를 열 수 있습니다. 필요한 링크 대상이 빠졌다면 **실행 준비**에서 사용할 단계와 경로를 확인하세요. 같은 설계를 다시 내보낼 때 Skill의 폴더 이름은 선택을 바꿔도 유지됩니다. [자료 배치와 링크 확인](../src/server/agent-material-files.ts) · [자료 선택·다운로드 시험](../tests/agent-export-browser.ts)

**압축을 푼 뒤 실행을 재개할 때** 대표와 하위 역할이 한 실행 기록에서 모델 호출 수와 동시 실행 자리를 관리하는지 확인하세요. 민감정보를 가리거나 차단했다면 양식·변환으로 저장한 값, 원래 질문과 이전 답변도 처리된 상태로 다음 모델에 전달해야 합니다. [ZIP 한도 시험](../tests/agent-budget-export.test.ts) · [워커의 문답·재개 시험](../tests/model-history-privacy.test.ts)

**초안에서 빠진 단계나 실행 환경 확인하기.** **Agent 내보내기**에서 **실행 준비**를 열고 단계·준비할 내용·이유를 확인하세요. **ZIP 내려받기**로 받은 단일 지침·분할 단계·위임 역할에는 최종 선택에 맞춰 `README.md`의 해당 준비 항목으로 가는 링크가 생깁니다. 준비 항목은 내보낸 설계 안의 단계 위치로 연결하므로 이름이 같은 하위 작업도 구분됩니다. 회신을 기다리는 병렬 경로는 합류 시 대기하고, 준비할 수 없다고 확인된 경우에는 설계한 실패 정책을 따릅니다. [설계·환경 검사](../src/domain/export-design-preparation.ts) · [연결 자료별 준비](../src/domain/export-resource-preparation.ts) · [단계별 준비 시험](../tests/agent-stage-preparation-export.test.ts)

**받은 ZIP에서 만든 결과 파일 찾기.** 후속 단계는 메모리에서 생성한 파일명·형식·본문을 받습니다. 전체 실행이 성공하면 최종 답변에 전달된 생성 파일만 처리된 이름과 본문으로 `outputs/`에 저장합니다. 서로 다른 호출의 파일은 이름이 같아도 각각 저장하며 확장자 앞에 번호를 붙입니다. [결과 저장 지침](../src/server/agent-output-instructions.ts) · [ZIP 지침 시험](../tests/agent-output-export.test.ts) · [구조화 입력과 파일 전달 시험](../tests/structured-file-privacy.test.ts)

**큰 설계에서 특정 단계 찾기.** 내보내기는 먼저 전체 지침의 UTF-8 바이트와 빈 줄을 포함한 줄 수를 계산합니다. 16 KiB 또는 200줄을 초과하면 `AGENTS.md`에 시작점과 분기·승인 안내를 두고, 각 블록의 지침을 `workflow/step-*.md`에 기록합니다. 단계 파일의 실행 경로는 다음 블록으로, 값·자료 연결은 입력을 제공하는 블록으로 이어집니다. 하위 설계는 호출 단계에서 시작 링크를 확인하세요. 연결되지 않은 블록도 `workflow/index.md`에서 찾을 수 있습니다. 한 역할의 원문이 같은 기준을 넘으면 `agents/`의 역할 파일에서 작업 번호를 골라 `workflow/assignment-step-*.md`의 배정을 엽니다. [분리 기준과 단계 링크](../src/server/agent-instruction-layout.ts) · [역할별 배정 문서](../src/server/agent-delegation.ts)

**병렬 역할을 호출하거나 결과를 모을 수 없습니다.** ZIP의 `README.md`에서 역할 이름을 찾아, 해당 도구의 프로젝트 역할 목록에 등록됐는지 확인하세요. Codex는 `.codex/agents/*.toml`, Claude Code는 `.claude/agents/*.md`, OpenCode는 `.opencode/agents/*.md`를 읽습니다. 역할마다 `agents/`의 원문에 입력·자료·Skill과 맡길 일이 있습니다. 같은 팀에서 이름과 자료·도구 범위가 같은 역할을 여러 번 호출하면 작업 번호로 해당 지침을 선택합니다. 합류 단계에서는 시작한 각 호출의 결과나 실패 사유가 도착했는지 확인하고, 연결 순서·합치기 형식·실패 시 처리 설정에 따라 다음 단계로 전달하세요. [역할 원문](../src/server/agent-delegation.ts) · [클라이언트별 등록](../src/server/agent-role-files.ts) · [병렬 및 합류 지침](../src/server/agent-parallel-instructions.ts)

**압축을 푼 폴더에서 MCP를 찾을 수 없습니다.** 내보내기에서 해당 연결을 선택했는지 확인하세요. 선택한 원격 서버는 Codex의 `.codex/config.toml`, Claude Code의 `.mcp.json`, OpenCode의 `opencode.json`에 등록됩니다. ZIP의 `README.md`에서 수동 연결이 필요한 서버와 인증에 사용할 환경 변수 이름을 확인하세요. 압축을 푼 뒤의 연결 승인과 작업 중의 사람 검토는 수신자가 사용하는 도구에서 진행합니다. [MCP 설정 생성](../src/server/agent-mcp-export.ts) · [지침 생성](../src/server/agent-zip.ts)

| 증상 | 처음 열 곳 |
|---|---|
| 선이 겹치거나 분기명이 가려집니다 | `groupEdges`는 출발 블록과 도착 블록이 같은 연결을 화면에 표시할 때 한 묶음으로 모읍니다. `groupedWireGeometry`는 선의 경로를 계산하고, `wireCaptions`는 분기 이름 등 연결선에 표시할 문구의 위치를 정합니다. 카드의 크기는 `nodeLayout`, 자동 배치는 `arranged`가 정합니다. [연결 묶음·자동 배치](../src/ui/editor/graph.ts) · [경로·라벨 배치](../src/ui/editor/geometry.ts) · [카드 크기](../src/ui/editor/node-layout.ts) · [캔버스](../src/ui/editor/Canvas.tsx) · [배치 시험](../src/ui/editor/graph.test.ts) |
| 속성을 고쳤는데 다른 팀의 블록이 바뀝니다 | `Inspector`와 `ConnectionModal`에서 편집한 블록과 포트를 확인하세요. 서로 다른 팀의 하위 그래프에는 ID가 같은 별개 블록이 있을 수 있습니다. `Editor`의 `change`가 현재 팀까지의 경로를 `updateSubgraph`에 넘기는지 확인하세요. [속성·연결 편집](../src/ui/editor/Panels.tsx) · [편집 상태](../src/ui/editor/Editor.tsx) · [하위 그래프 갱신](../src/ui/editor/graph.ts) · [중첩 팀 시험](../src/ui/editor/graph.test.ts) |
| 새로 열면 편집 내용이 사라집니다 | 자료 원문이 저장되지 않았다면 초안에 적용했는지 먼저 확인하세요. 속성이나 제목이 누락됐다면 `Editor`의 `flush`가 그래프와 제목을 `onSave`에 넘기는 곳부터 `Studio`의 `save` → `project.save` → 서버의 `saveProject` 순서로 따라가세요. 요청의 리비전이 최신 초안과 다르면 서버는 409를 반환합니다. 미완성 초안도 저장할 수 있으며, 실행·게시할 때 `runnable`이 필수값과 연결을 검사합니다. [편집기 저장](../src/ui/editor/Editor.tsx) · [저장 요청](../src/ui/Studio.tsx) · [API 분기](../src/app/api/studio/route.ts) · [저장·검증](../src/server/projects.ts) |

**자료 카드에는 5권인데 답변은 3권이라면** **프로젝트 메뉴 → 저장**에서 원문 변경을 적용하세요. 이전 시험의 답변 아래에서 **같은 질문·첨부·시험 자료로 현재 초안 다시 시험**을 누르면 새 대화에서 현재 설계를 실행합니다. 시험 사례가 별도 원문을 지정했다면 그 원문도 다시 사용합니다. 하위 팀과 재사용 Workflow에 이름이 같은 자료 블록이 있을 때는 시험 초기 데이터의 `documents`에서 블록 경로를 키로 지정할 수 있습니다. 예를 들어 `{"documents":{"[\"team\",\"rules\"]":"대출 한도는 7권입니다."}}`는 `team` 안의 `rules`만 바꿉니다. [대화별 설계와 시험 자료](../src/server/runs.ts) · [편집기 브라우저 시험](../tests/editor-contracts-browser.ts)

## 문서·Skill·MCP

| 작업 | 구현과 검증 |
|---|---|
| 자료 삭제·휴지통 | `asset.deleteImpact`는 삭제할 자료를 초안이나 저장 버전에서 직접 참조하는 내 프로젝트의 제목을 반환합니다. 휴지통의 프로젝트는 조회 범위에서 제외합니다. `deleteAsset`은 원본 자료에 대한 접근과 공유를 차단합니다. `restoreAsset`은 자료 ID와 버전 이력을 유지한 채 비공개 상태로 복구합니다. 최신 버전이 2판인 자료를 복구한 뒤, 1판을 연결해 둔 설계가 계속 1판을 읽는지 확인하세요. [삭제 영향 조회](../src/server/projects.ts) · [자료 휴지통](../src/server/asset-trash.ts) · [공통 휴지통 화면](../src/ui/TrashList.tsx) · [자료판 복구·만료 시험](../tests/asset-trash.test.ts) |
| 자료판 본문과 카드 미리보기 | 사본에 직접 쓴 문서는 `config.content`에 있습니다. 자료함 문서를 연결한 블록은 `assetId`와 `version`으로 자료 버전을 참조합니다. `useMaterialPreviews`가 `asset.previews`를 요청하면 `documentPreviews`가 접근할 수 있는 해당 버전 본문의 앞 512자에서 첫 문장에 해당하는 부분을 반환합니다. 연결한 자료 블록의 속성에서 **고정할 자료 버전**을 1판, 2판 순서로 바꾸세요. 판을 바꿀 때마다 카드에 표시된 첫 문장과 **연결한 자료 원문 열기**로 연 본문의 첫 문장을 비교하세요. [미리보기 요청](../src/ui/editor/use-material-previews.ts) · [서버 자료 처리](../src/server/assets.ts) · [자료함 브라우저 시험](../tests/resource-library-browser.ts) |
| Skill 업로드와 모델 지침 | 자료함은 파일·폴더·ZIP을 받습니다. 서버의 `skillFiles`는 경로와 크기를 검사하고 `cleanPayload`는 `SKILL.md` 본문을 읽습니다. 새 실행을 시작하거나 프로젝트 버전을 저장·게시할 때 서버가 `pins`를 호출합니다. 연결한 Skill 버전에 스크립트 실행이 필수라고 표시돼 있으면 서버가 요청을 거절합니다. 사용할 수 있는 Skill의 `SKILL.md` 본문은 실행기의 `evaluate`가 AI 작업의 지침으로 전달합니다. [자료 등록 화면](../src/ui/ResourceLibrary.tsx) · [자료 검증](../src/server/assets.ts) · [블록 실행](../src/engine/operations.ts) · [부속 파일·필수 스크립트 시험](../tests/domain-assets.test.ts) · [모델 입력 시험](../tests/engine.test.ts) |
| 검색 자료집의 발행·인용 | `validateKnowledgePublication`은 게시 범위에서 원문을 읽을 수 있는지 검사합니다. `bindKnowledge`는 블록을 자료집에 연결하고 읽기 작업을 제공합니다. `authorizeKnowledgeHistory`는 기록 조회나 재개 시 이미 읽은 원문에 대한 권한을 다시 확인합니다. 자료집을 발행한 뒤 방문자 계정으로 검색해 발췌문이 보이는지 확인하세요. 검색을 마치고 회신을 기다리는 실행을 열어 둔 채 원문 소유자 계정에서 공유를 철회하세요. 다시 방문자 계정으로 회신해 요청이 거절되는지, 실행 기록에서도 발췌문이 사라졌는지 확인하세요. [자료집 저장·권한](../src/server/knowledge.ts) · [근거 판단 블록](../src/engine/operations.ts) · [검색 통합 시험](../tests/rag-integration.test.ts) |
| 도서관 예약 도구 | 도서관 서버의 `tools`와 `op`에서 입력 스키마와 처리를 맞추세요. 작업실 실행 서버의 기본 도구 목록 `builtin`, 읽기 전용 판정, 승인·영수증 처리도 확인하세요. 도서관 서버는 예약 변경과 처리 영수증을 한 DB 트랜잭션에 기록합니다. 예약을 저장한 뒤 응답만 유실되는 상황에서 같은 실행을 재시도해 예약이 한 건만 남는지 확인하세요. [도서관 서버](../src/mcp/server.ts) · [호출 어댑터](../src/server/mcp.ts) · [실행 서버](../src/server/runs.ts) · [도서관 MCP 통합 시험](../tests/engine-mcp.test.ts) |
| 외부 MCP의 등록·호출 권한 | `checkAssetMcp`는 일반 계정의 공개 HTTP·HTTPS 주소에 접속해 도구 이름을 확인합니다. `writeAsset`은 등록 주소와 계정에 일치하는 확인 결과를 자료판에 저장합니다. 연결할 수 없는 주소도 주소 요건을 충족하면 도구 목록 없이 저장할 수 있습니다. `bindRunAssets`는 자료판과 상위 역할의 도구 범위를 확인합니다. 시험 실행과 실제 사용에서 외부 도구마다 대상 주소와 입력을 제시하고 실행자가 허용한 뒤 호출합니다. [등록 화면](../src/ui/ResourceLibrary.tsx) · [등록 검증](../src/server/assets.ts) · [사용 범위](../src/server/run-assets.ts) · [외부 호출](../src/server/mcp.ts) · [등록 시험](../tests/domain-assets.test.ts) · [연결판·위임·승인 시험](../tests/sharing-releases.test.ts) |

## 프로젝트 권한·버전·공유·휴지통

로컬 OpenCode 예제 8개를 작업실의 공유 Agent로 게시하려면 대상 데이터 폴더와 소유자 계정을 확인한 뒤 저장소 루트에서 `node --import tsx scripts/publish-local-opencode-agents.ts <소유자 로그인 이름>`을 실행하세요. `STUDIO_DATA_DIR`을 지정하지 않으면 `.studio-data`에 게시합니다. 명령은 기존 ZIP 8개가 있는지 확인한 뒤 각 Agent의 첫 판을 **모두에게 공개**로 게시하고 공유 주소를 출력합니다. 같은 소유자와 같은 내용으로 재실행하면 기존 게시물을 확인합니다. [게시 명령](../scripts/publish-local-opencode-agents.ts) · [예제 사용법과 배포 ZIP 정보](../src/domain/local-opencode-examples.ts)

`/api/studio`는 세션 쿠키로 요청한 계정을 확인합니다. 클라이언트는 `Project.mine` 값으로 소유자용 버튼을 표시합니다. 서버에서는 `owned`, `canProject`, `canReadProjectEdition`이 수정·열람·특정 버전 접근을 검사합니다. 권한 검사 코드를 바꿀 때는 소유자와 방문자로 같은 API를 호출해 각각 기대한 응답이 나오는지 확인하세요. [화면 데이터 타입](../src/ui/studio-project.ts) · [세션](../src/server/auth.ts) · [API 동작 목록](../src/app/api/studio/route.ts) · [프로젝트 접근 검사](../src/server/projects.ts)

| 작업 | 코드에서 확인할 동작 |
|---|---|
| 버전 선택·저장·복원·게시 | 버전 패널을 열면 최신 저장 버전이 선택됩니다. 목록이나 프로젝트 메뉴에서 공유 설정을 바로 열면 현재 게시 버전을, 게시 버전이 없으면 최신 저장 버전을 선택합니다. 버전 패널에서 공유 설정으로 이동할 때는 이미 고른 대상 버전을 이어서 사용합니다. 서버에서 `versions.save`의 `snapshot`은 현재 초안을 저장하고 자료의 참조 버전을 고정합니다. `versions.restore`의 `restore`는 선택한 버전을 초안으로 복원합니다. `versions.publish`의 `publish`는 공유 주소에서 사용할 버전과 범위를 갱신합니다. 다른 탭에서 먼저 저장한 뒤 이전 리비전으로 복원 요청을 보내면 409가 반환되는지, 초안을 복원한 뒤 공유 주소에서 새로 시작한 대화가 기존 게시 버전을 사용하는지 확인하세요. [버전·공유 패널](../src/ui/ProjectVersionPanel.tsx) · [서버 처리](../src/server/projects.ts) · [복원 충돌·공유 화면 시험](../tests/browser-smoke.ts) · [새 대화·기존 대화 시험](../tests/sharing-releases.test.ts) |
| 게시 판단 실습 | **규정 변경 검증·게시·복구** 템플릿에서 새 실습 사본을 만들면 `createProject`가 기준 버전과 후보 버전, 시험 사례 세 개를 준비합니다. `ReleaseDecisionForm`에서 판단을 입력하면 패널의 `recordDecision`이 `versions.decide`를 보냅니다. `decideRelease`는 요청에 포함된 직전 판단 번호와 게시 상태가 서버의 현재 값과 일치하는지 확인합니다. 판단 기록과 게시 변경은 한 트랜잭션에 저장합니다. [실습 정의](../src/domain/templates.ts) · [판단 양식](../src/ui/ReleaseDecisionForm.tsx) · [서버 처리](../src/server/projects.ts) · [보류·유지·게시·복구 시험](../tests/release-exercise.test.ts) |
| 비밀 링크 철회·사본 만들기 | `openProject`는 유효한 비밀 링크로 연 사용자에게 프로젝트 접근 권한을 기록합니다. `revoke`는 비공개로 전환하며 토큰을 교체합니다. `projectCopy`는 자료와 하위 Workflow를 별도 사본에 담습니다. 철회한 주소로 프로젝트를 열거나 기존 대화의 대기 요청에 회신하면 거절되는지 확인하세요. 방문자가 `run.get`에 자신의 이전 실행 ID만 보내면 답변(`output`)과 이벤트 목록(`events`)이 비어 있어야 합니다. 철회 전에 만든 독립 사본은 계속 열고 실행할 수 있어야 합니다. [공유·복사](../src/server/projects.ts) · [하위 Workflow 참조](../src/server/workflow-refs.ts) · [공유 시험](../tests/sharing-releases.test.ts) · [두 브라우저 시험](../tests/browser-smoke.ts) |
| 공유 목록의 공식 Agent·Skill | `officialCatalog.list`는 공유 목록에 표시할 공식 항목을 반환합니다. `officialCatalog.set`은 운영자가 **공식 목록 관리**에서 자신이 소유한 공개 항목을 올리거나 내릴 때 사용합니다. 두 공유 화면의 **공식만 보기**에서 지정 항목을 확인하고, 새 판을 게시한 뒤 목록 버전을 확인하세요. 소유자와 다른 계정에서 행의 **Agent 사용**으로 게시 판을 실행하고, **내 Workflow에 연결**로 Skill 판을 연결하세요. 공식 지정을 해제한 항목은 전체 목록과 기존 공유 주소에서 확인하세요. 예전 공식 목록 주소는 공식 필터를 적용한 공유 Agent로, 공식 Skill 상세 주소는 공유 자료 상세로 연결됩니다. [공유 Agent](../src/ui/Studio.tsx) · [공유 도구 및 자료](../src/ui/ResourceLibrary.tsx) · [공식 지정 저장과 조회](../src/server/official-catalog.ts) · [브라우저 시험](../tests/official-catalog-browser.ts) |
| 삭제·휴지통 복구·영구 삭제 | `project.delete`의 `deleteProject`는 진행 중이거나 대기 중인 실행을 중지하고 공유와 자동 시작을 해제합니다. `project.restore`는 프로젝트를 비공개로 복구합니다. 선택 항목을 영구 삭제할 때 `purgeTrashedProjects`가 소유자와 각 항목의 리비전을 확인합니다. 삭제 후 72시간이 지나면 복구할 수 없습니다. 워커 정리와 휴지통 조회에서 만료된 프로젝트를 영구 삭제합니다. [휴지통 화면](../src/ui/ProjectTrash.tsx) · [삭제·복구](../src/server/projects.ts) · [연관 데이터 정리](../src/server/project-purge.ts) · [워커 정리 작업](../src/server/worker.ts) · [삭제·복구 시험](../tests/project-deletion.test.ts) · [보관 기한·일괄 삭제 시험](../tests/project-purge.test.ts) |

표에 있는 `*.test.ts` 파일만 실행할 때는 개발자 가이드의 예제를 따르세요. 브라우저 시험은 `pnpm test:browser`, 실제 모델 시험은 `pnpm test:live`로 실행하세요. 특정 실습만 실제 모델로 시험하는 방법은 [검증 기록의 재현 명령](VERIFICATION.md#reproduction-commands)에 있습니다. [시험 파일 지정 예제](DEVELOPER_GUIDE.ko.md#verify-changes) · [전체 검증 명령](../README.md#verification)
