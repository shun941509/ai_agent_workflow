# 플러그인 제공 Skill 목록

2026년 11월 30일 이 PC에 내려받은 Codex·Claude 플러그인의 `SKILL.md`를 배포본별로 정리했다. [프로젝트·전역 Skill과 외부 가이드](SKILL_INVENTORY.ko.md)에서 직접 설치본과 한국어 가이드를 볼 수 있다.

| 호스트 | Skill이 있는 배포본 | 지침 파일 | 이름을 합쳤을 때 |
|---|---:|---:|---:|
| Codex | 44 | 390 | 373종 |
| Claude | 1 | 30 | 30종 |
| 전체 | **45** | **420** | **402종** |

배포본은 마켓·패키지·버전의 조합으로 셌다. Codex의 `visualize`처럼 패키지명이 같아도 마켓과 버전이 다르면 두 줄로 표시한다. 스킬 이름은 각 파일의 YAML 머리말에 선언된 `name`이다. 420개 지침의 원본 파일 해시는 모두 다르다. 캐시에 있는 배포본에는 과거 버전이나 현재 세션에 제공되지 않은 항목도 있을 수 있다. 지금 호출 가능한 항목은 각 호스트가 표시하는 목록으로 확인한다.

## 비슷한 이름 중에서 고르기

| 하고 싶은 일 | 패키지와 Skill | 구별할 점 |
|---|---|---|
| 코드 변경이 요구사항을 충족하는지 검토 | `mattpocock-skills:code-review` | 기준 커밋에서 바뀐 내용을 요구사항과 프로젝트 규칙에 대조한다. HTML의 접근성·SEO를 검토하려면 `htmlcodegenerator:code-review`가 맞다. |
| 랜딩 페이지 만들기 | `websitebuilder:landing-page` 또는 `htmlcodegenerator:landing-page` | 제목과 행동 유도 문구가 필요하면 전자, 브라우저에서 열 수 있는 구현이 필요하면 후자다. |
| 사용자 흐름·시각 설계·구현을 검토 | `uiuxdesigner` · `webdesign` · `build-web-apps` | 사용자 여정과 사용성, 화면의 시각 구성, 실제 앱의 브라우저 검증에서 각각 시작한다. |
| Figma 시안과 영상 제작 | `figma:figma-design-to-code` 또는 프로젝트 `figma` | 플러그인은 디자인을 코드로 구현한다. 프로젝트의 동명 폴더는 Figma 자산을 HyperFrames 영상에 쓴다. |
| 문서나 통합 문서 작업 | `documents` · `spreadsheets` | 파일로 만들고 편집할 때와 이미 열려 있는 Excel을 조작할 때의 진입점이 다르다. 후자는 `excel-live-control`이다. |
| Matt Pocock·Superpowers·Taste 가이드 따라가기 | [외부 가이드 대조표](SKILL_INVENTORY.ko.md#가이드와-설치본-대조) | Matt 가이드 39개와 플러그인 35개의 공통 이름은 34개다. Superpowers 가이드 15개는 모두 플러그인에 있다. 현행 Taste의 `design-taste-frontend`는 프로젝트판과 플러그인판 본문이 일치한다. |

Matt Pocock 가이드의 `chief-of-staff`, `implement-spec`, `pr`, `retro`, `software-factory`는 해당 플러그인 버전에 없고 프로젝트에 있다. 반대로 플러그인의 `resolving-merge-conflicts`는 해당 가이드의 39개에 없다.

## 원본 경로 읽는 법

Codex 배포본은 `~/.codex/plugins/cache/<마켓>/<패키지>/<버전>/skills/<폴더>/SKILL.md`, Claude 배포본은 `~/.claude/plugins/cache/<마켓>/<패키지>/<버전>/skills/<폴더>/SKILL.md`에서 읽었다. 아래 표에는 **지침의 이름**을 적고, 폴더가 다르면 괄호 안에 폴더명을 병기했다. 개별 `SKILL.md`가 없는 커넥터와 실행 도구는 이 목록의 집계 대상에서 제외했다.

[개발·검토](#development) · [웹·제품 구현](#web) · [디자인·시각 자료](#design) · [문서·데이터](#artifacts) · [도구·작업 환경](#tools) · [기억·작업 인계](#memory)

<a id="development"></a>

## 개발·검토 (111)

### codex-review-loop · 0.1.2

수정과 독립 리뷰를 반복해 지적 사항을 확인한다. Codex 배포본 `codex-review-loop/codex-review-loop/0.1.2`에 1개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `review-until-clean` | 미해결 지적 사항을 고치고 재검토 |

### code · 1.0.1

언어와 프레임워크에 걸쳐 코드를 작성하고 검토한다. Codex 배포본 `openai-curated-remote/code/1.0.1`에 1개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `code` | 코드 작성·수정·검토·테스트 |

### code-ontology-companion · 0.6.0

코드 구조와 관계를 온톨로지로 관리한다. Codex 배포본 `openai-curated-remote/code-ontology-companion/0.6.0`에 1개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `manage-code-ontology` | 코드 온톨로지의 생성·점검·갱신 |

### codeassistant · 1.0.1

코딩을 배우거나 구현·디버깅·배포에서 특정 분야의 도움을 고른다. Codex 배포본 `openai-curated-remote/codeassistant/1.0.1`에 26개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `ai-coding-prompts` | AI 코딩 요청 작성 |
| `algorithms-and-data-structures` | 알고리즘과 자료구조 |
| `architecture-and-design-patterns` | 아키텍처와 설계 패턴 |
| `backend-and-apis` | 백엔드와 API 설계 |
| `code-assistant` | 코딩 작업 선택 및 수행 |
| `code-assistant-help` | Code Assistant 사용 안내 |
| `code-converter` | 언어·플랫폼 간 코드 변환 |
| `code-explainer` | 기존 코드 설명 |
| `code-review-and-refactor` | 코드 리뷰와 단순화 |
| `code-writer` | 목적에 맞는 코드 작성 |
| `coding-interview-prep` | 코딩 면접 준비 |
| `data-science-and-ml` | 데이터 과학 및 머신러닝 |
| `debugger` | 오류 재현과 디버깅 |
| `devops-and-deployment` | 운영 및 배포 |
| `documentation-writer` | 기술 문서 작성 |
| `frontend-development` | 프런트엔드 개발 |
| `git-and-version-control` | Git과 버전 관리 |
| `language-expert` | 언어별 구현 세부 사항 |
| `learn-to-code` | 프로그래밍 학습 |
| `performance-and-safe-coding` | 성능과 안전한 코드 |
| `project-builder` | 프로젝트 뼈대와 구현 |
| `project-planning` | 프로젝트 범위와 계획 |
| `scripts-regex-and-shell` | 셸 스크립트와 정규식 |
| `sql-and-databases` | SQL과 데이터베이스 |
| `testing` | 테스트 설계 |
| `vibe-coder-planner-guide` | 아이디어를 개발 요청과 계획으로 정리 |

### codex-coordinator · 0.4.0

한 Git 체크아웃에서 병렬 작업의 담당 범위와 진행 상태를 맞춘다. Codex 배포본 `openai-curated-remote/codex-coordinator/0.4.0`에 1개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `codex-coordinator` | 여러 Codex 작업의 파일 소유와 진행 조율 |

### codex-dev-workflows · 0.4.2

개발·시험·릴리스와 중단된 작업 재개에 쓰는 절차를 고른다. Codex 배포본 `openai-curated-remote/codex-dev-workflows/0.4.2`에 12개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `bug-investigation` | 버그 조사 |
| `code-review` | 코드 변경 리뷰 |
| `comprehensive-qa` | 종합 QA |
| `create-agent-instructions` | Agent용 저장소 지침 작성 |
| `feature-development` | 기능 구현 |
| `feature-testing` | 기능 검증 |
| `new-project` | 새 프로젝트 시작 |
| `orchestrate-work` | 여러 작업 조율 |
| `platform-guidance` | 플랫폼 활용 안내 |
| `pre-release-review` | 출시 전 리뷰 |
| `resume-interrupted-task` | 중단된 작업 재개 |
| `session-handoff` | 세션 인계 |

### codex-engineering-guardrails · 1.1.1

코드 작업 범위와 완료를 입증할 검증 절차를 정한다. Codex 배포본 `openai-curated-remote/codex-engineering-guardrails/1.1.1`에 2개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `code-verification` | 변경의 동작 검증 |
| `code-work` | 코드 수정 절차와 경계 정리 |

### engineering-skills-for-go · 0.4.0

Go 구현부터 서비스 경계와 운영까지 개발 단계별로 검토한다. Codex 배포본 `openai-curated-remote/engineering-skills-for-go/0.4.0`에 8개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `go-language-engineering` | Go 언어 구현 |
| `go-performance-and-diagnostics` | 성능 측정과 진단 |
| `go-production-operations` | 서비스 운영 |
| `go-project-and-api-design` | 프로젝트와 API 설계 |
| `go-security-hardening` | 보안 강화 |
| `go-service-boundaries` | 서비스 경계 설계 |
| `go-testing-and-verification` | 테스트와 검증 |
| `review-go-engineering-change` | Go 변경 사항 리뷰 |

### flower · 0.3.3

Flower 애플리케이션과 Java 액션 런타임을 다룬다. Codex 배포본 `openai-curated-remote/flower/0.3.3`에 2개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `flower-action-runtime-guide` | Java 액션 런타임 작성·시험 |
| `flower-app-guide` | Flower 앱 개발·검토 |

### mattpocock-skills · 1.2.3

설계 인터뷰, 명세, 구현·검토와 글쓰기 지침을 제공한다. Codex 배포본 `openai-curated-remote/mattpocock-skills/1.2.3`에 35개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `ask-matt` | 상황을 설명하고 Matt Pocock 모음에서 다음에 쓸 Skill이나 개발 순서를 고른다. |
| `claude-handoff` | 현재 대화를 새 백그라운드 Agent에 인계해 작업을 이어간다. |
| `code-review` | 기준 커밋부터의 변경을 저장소 규칙과 요청된 동작에 비추어 검토한다. |
| `codebase-design` | 복잡한 내부 구현을 단순한 모듈 인터페이스 뒤로 모으는 설계를 논의한다. |
| `diagnosing-bugs` | 재현할 수 있는 실패 신호를 확보하고 가설을 좁힌 뒤 같은 조건에서 수정 결과를 확인한다. |
| `domain-modeling` | 팀에서 다르게 쓰는 용어를 사례로 맞추고 용어집과 필요한 설계 결정 기록을 작성한다. |
| `git-guardrails-claude-code` | 위험한 Git 명령을 실행 전에 막는 Claude Code 훅을 설정한다. |
| `grill-me` | 설계나 아이디어를 질문으로 점검한다. 실제 인터뷰는 grilling에 맡긴다. |
| `grill-with-docs` | 설계 인터뷰에 domain-modeling을 함께 써서 합의한 용어와 중요한 결정을 남긴다. |
| `grilling` | 선행 조건이 정해진 질문을 한 차례씩 묻고, 답을 토대로 다음 설계 결정을 좁힌다. |
| `handoff` | 다른 Agent가 이어받을 수 있도록 결정, 진행 상태, 미해결 사항을 문서로 압축한다. |
| `implement` | 명세나 티켓에 적힌 기능을 구현한다. |
| `improve-codebase-architecture` | 코드 구조를 조사해 개선 후보를 HTML 보고서로 보고 한 후보를 골라 검토한다. |
| `loop-me` | 이 작업공간에서 반복하고 싶은 업무를 인터뷰해 워크플로 명세를 정리한다. |
| `migrate-to-shoehorn` | TypeScript 테스트의 강제 형변환을 shoehorn 기반 테스트 데이터로 교체한다. |
| `prototype` | 상태나 상호작용에 관한 한 가지 설계 질문을 임시 시제품으로 확인한다. |
| `research` | 질문에 맞는 일차 자료를 찾아 조사 결과와 근거를 Markdown으로 남긴다. |
| `resolving-merge-conflicts` | 해당 변경의 의도를 파악해 Git 병합 충돌을 해결한다. |
| `scaffold-exercises` | 문제·풀이·해설을 갖춘 실습용 디렉터리를 만든다. |
| `setup-matt-pocock-skills` | Matt Pocock 개발 Skill에 맞춰 이슈 추적기, 분류 이름, 도메인 문서 위치를 정한다. |
| `setup-pre-commit` | 커밋 전 포맷, 타입 검사, 테스트를 수행할 훅을 구성한다. |
| `setup-ts-deep-modules` | TypeScript 패키지의 공개 진입점과 내부 구현 경계를 도구로 검사한다. |
| `tdd` | 공개 인터페이스에서 관찰할 동작을 하나씩 정하고 실패하는 테스트에서 구현을 시작한다. |
| `teach` | 작업공간 안에서 사용자가 개념이나 작업 방법을 익히도록 가르친다. |
| `to-questionnaire` | 팀 밖의 사람에게 물어봐야 할 미해결 결정을 답하기 쉬운 질문지로 바꾼다. |
| `to-spec` | 이미 합의한 대화를 개발 명세로 정리해 프로젝트의 이슈 추적기에 남긴다. |
| `to-tickets` | 계획을 기능 단위 티켓으로 나누고 어떤 티켓이 다른 티켓을 막는지 적는다. |
| `triage` | 이슈와 외부 PR을 분류하고 확인 질문과 다음 작업을 정리한다. |
| `wait-what` | 이전 설명이 전달되지 않았을 때 전제를 풀어 다시 설명한다. |
| `wayfinder` | 한 세션에 끝내기 어려운 일을 이슈 추적기의 결정 목록으로 나누고 이어서 해결한다. |
| `wizard` | 사람이 직접 진행해야 하는 설정 단계를 대화형 셸 마법사로 만든다. |
| `writing-beats` | 독자가 내용을 이해할 순서대로 글의 주요 지점을 배열한다. |
| `writing-for-agents` | SKILL.md나 AGENTS.md처럼 Agent가 읽을 지침을 작성한다. |
| `writing-fragments` | 글을 구조화하기 전에 쓸 만한 사례·문장·단서를 모은다. |
| `writing-shape` | 모아 둔 소재를 문단 단위로 구성해 한 편의 글로 다듬는다. |

### openai-developers · 1.3.16

OpenAI 기반 앱의 시작, 연동, 마이그레이션 및 오류 진단을 다룬다. Codex 배포본 `openai-curated-remote/openai-developers/1.3.16`에 7개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `agents` | Agent 앱과 도구 구성 |
| `devday-guide` | DevDay 행사 안내 |
| `openai-api-migration` | API·모델 마이그레이션 |
| `openai-api-troubleshooting` | API 오류 원인 조사 |
| `openai-computer-use` | 컴퓨터 조작 기능을 앱에 연동 |
| `openai-platform-api-key` | 앱의 API 접근 설정 |
| `setup` | 설치 후 시작 절차 |

### superpowers · 7.0.1

설계·계획·테스트·리뷰·검증을 이어서 진행한다. Codex 배포본 `openai-curated-remote/superpowers/7.0.1`에 15개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `brainstorming` | 기능을 구현하기 전에 목적과 설계 대안을 논의하고 합의한 안을 정리한다. |
| `diagnosing-superpowers` | Superpowers로 진행한 세션에서 계획 누락이나 반복 작업이 생긴 원인을 회고한다. |
| `dispatching-parallel-agents` | 서로 상태를 공유할 필요가 없는 조사나 수정 작업을 병렬로 나눈다. |
| `executing-plans` | 합의한 구현 계획을 현재 세션에서 한 단계씩 실행하고 결과를 점검한다. |
| `finishing-a-development-branch` | 시험을 통과한 개발 브랜치를 어떻게 병합하거나 인계할지 정한다. |
| `receiving-code-review` | 리뷰 의견의 근거를 확인하고 필요한 변경과 검증을 수행한다. |
| `requesting-code-review` | 구현을 마친 뒤 검토자에게 비교 범위와 요구사항을 제공해 리뷰를 요청한다. |
| `subagent-driven-development` | 구현 계획의 독립적인 작업을 하위 Agent에 맡기고 결과를 검토한다. |
| `systematic-debugging` | 오류의 원인을 추적하고 그 원인이 확인된 뒤 수정안을 시험한다. |
| `test-driven-development` | 구현에 앞서 실패하는 테스트를 확인하고, 통과시킨 뒤 구조를 다듬는다. |
| `using-git-worktrees` | 기능 개발을 기존 작업과 분리할 Git 작업 트리를 준비한다. |
| `using-superpowers` | 현재 요청에 맞는 Superpowers 지침을 선택해 적용한다. |
| `verification-before-completion` | 수정 완료를 보고하기 전에 해당 동작을 증명하는 검증을 실행한다. |
| `writing-plans` | 명세를 바탕으로 작업할 파일, 구현 단계, 시험 방법을 적은 계획을 만든다. |
| `writing-skills` | 새 Skill 지침을 작성하거나 기존 동작이 기대대로 나오는지 검증한다. |


<a id="web"></a>

## 웹·제품 구현 (79)

### build-web-apps · 0.1.2

실제 웹 앱과 브라우저 동작, 결제·데이터 연결을 다룬다. Codex 배포본 `openai-curated-remote/build-web-apps/0.1.2`에 6개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `frontend-app-builder` | 프런트엔드 앱 구현 |
| `frontend-testing-debugging` | 브라우저에서 UI 재현·검증 |
| `react-best-practices` | React 성능과 구성 점검 |
| `shadcn` (폴더 `shadcn-best-practices`) | shadcn 구성 요소 적용 |
| `stripe-best-practices` | Stripe 결제 연동 점검 |
| `supabase-postgres-best-practices` (폴더 `supabase-best-practices`) | Supabase의 PostgreSQL 설계 점검 |

### htmlcodegenerator · 1.0.1

실행할 HTML/CSS/JS 페이지나 특정 화면 요소를 코드로 만든다. Codex 배포본 `openai-curated-remote/htmlcodegenerator/1.0.1`에 34개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `accessibility` | HTML 접근성 점검 |
| `aidesigner-guide` | 디자인 도구 활용 안내 |
| `animations-effects` | 애니메이션과 효과 |
| `blog-article-pages` | 블로그·기사 페이지 |
| `bootstrap` | Bootstrap 구현 |
| `business-website` | 기업 웹사이트 |
| `code-review` | HTML·CSS·JS 코드 리뷰 |
| `convert-code` | 코드 형식 변환 |
| `css-styling` | CSS 스타일 |
| `dashboard-admin` | 관리용 대시보드 |
| `deploy-hosting` | 배포·호스팅 |
| `design-to-code` | 시안을 HTML로 구현 |
| `forms-validation` | 입력 폼과 검증 |
| `full-website` | 전체 웹사이트 구현 |
| `html-brief` | HTML 제작 요구사항 정리 |
| `html-code-generator` | HTML 코드 생성 |
| `html-debugging` | HTML 오류 진단 |
| `html-email` | HTML 이메일 |
| `html-help` | HTML 사용 안내 |
| `html-learning` | HTML 학습 |
| `image-to-html` | 이미지에서 HTML 구현 |
| `javascript-interactivity` | JavaScript 상호작용 |
| `landing-page` | 랜딩 페이지 코드 |
| `mini-apps-games` | 소형 앱·게임 |
| `navigation-menus` | 탐색 메뉴 |
| `online-store-pages` | 온라인 상점 페이지 |
| `performance-optimization` | 웹 성능 점검 |
| `portfolio-website` | 포트폴리오 사이트 |
| `recommended-tools` | 작업에 맞는 도구 선택 |
| `responsive-layout` | 반응형 레이아웃 |
| `seo-meta` | SEO 메타데이터 |
| `tables-data` | 표와 데이터 표시 |
| `tailwind-css` | Tailwind CSS |
| `ui-components` | UI 구성 요소 |

### sites · 1.1.7

Sites를 이용해 웹사이트를 제작하거나 기존 사이트에서 파생본을 만든다. Codex 배포본 `openai-curated-remote/sites/1.1.7`에 2개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `sites` | 웹사이트 작성·수정 |
| `sites-remix` | 기존 Site에서 새 버전 제작 |

### website-maker · 2.3.20

사이트 제작 요청을 처리하거나 기존 코드·문구·웹사이트를 검토한다. Codex 배포본 `openai-curated-remote/website-maker/2.3.20`에 4개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `ai-website-maker` | AI 웹사이트 제작 시작 |
| `website-code` | 사이트 코드 작업 |
| `website-copy` | 사이트 문구 작성 |
| `website-review` | 웹사이트 검토 |

### websitebuilder · 2.2.0

사업용 사이트의 페이지 기획·문구·예약·출시 준비를 다룬다. Codex 배포본 `openai-curated-remote/websitebuilder/2.2.0`에 33개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `about-page` | 소개 페이지 |
| `blog-posts` | 블로그 게시물 |
| `blog-strategy` | 블로그 전략 |
| `booking-setup` | 예약 설정 |
| `brand-kit` | 브랜드 키트 |
| `contact-page` | 연락처 페이지 |
| `conversion-rewrite` | 전환 문구 개선 |
| `domain-names` | 도메인 이름 |
| `faq-page` | 자주 묻는 질문 |
| `framework-export` | 프레임워크로 내보내기 |
| `full-site-generator` | 전체 사이트 생성 |
| `homepage-copy` | 홈페이지 문구 |
| `html-website` | HTML 웹사이트 |
| `industry-starters` | 업종별 시작안 |
| `landing-page` | 랜딩 페이지 제목과 행동 유도 문구 |
| `launch-checklist` | 출시 체크리스트 |
| `lead-forms` | 문의 양식 |
| `legal-pages` | 법적 고지 페이지 |
| `local-seo` | 지역 검색 최적화 |
| `membership-site` | 회원 사이트 |
| `online-store` | 온라인 상점 |
| `pineapple-guide` | Pineapple 도구 안내 |
| `portfolio-page` | 포트폴리오 |
| `pricing-page` | 가격 페이지 |
| `services-page` | 서비스 페이지 |
| `site-editor` | 사이트 편집기 |
| `website-audit` | 웹사이트 감사 |
| `website-builder` | 사이트 제작 작업 선택 |
| `website-images` | 사이트 이미지 |
| `website-plan` | 사이트 계획 |
| `website-seo` | 검색 최적화 |
| `website-tools` | 사이트 도구 |
| `website-translation` | 사이트 번역 |


<a id="design"></a>

## 디자인·시각 자료 (134)

### imagegen-skills · 1.0.0

브랜드 자료와 이미지 시안을 만들고 선택한 화면을 구현한다. Codex 배포본 `imagegen-skills/imagegen-skills/1.0.0`에 4개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `brandkit` | 브랜드 키트 생성 |
| `image-to-code` | 선택한 이미지 시안을 코드로 구현 |
| `imagegen-frontend-mobile` | 모바일 화면 참조 이미지 제작 |
| `imagegen-frontend-web` | 웹 화면 참조 이미지 제작 |

### canva · 17.0.3

Instagram 게시용 디자인을 고르고 편집 가능한 결과물을 전달한다. Codex 배포본 `openai-curated-remote/canva/17.0.3`에 1개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `canva-instagram-post` | Instagram 게시물 및 캠페인 변형 제작 |

### engineering-suite-web-mockup · 2.0.0

페이지 섹션별로 가로 참조 시안을 만들어 화면 방향을 잡는다. Codex 배포본 `openai-curated-remote/engineering-suite-web-mockup/2.0.0`에 2개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `entry-web-mockup` | 웹 시안 제작 시작 |
| `imagegen-frontend-web` | 섹션별 참조 이미지 생성 |

### figma · 21.0.0

Figma Design, FigJam, Slides, 모션, 컴포넌트와 코드의 연결을 다룬다. Codex 배포본 `openai-curated-remote/figma/21.0.0`에 18개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `figma-3d-transforms` | 3D 변환 |
| `figma-code-connect` | Code Connect 연결 |
| `figma-code-workflows` | 코드와 디자인 작업 흐름 |
| `figma-create-new-file` | Figma 파일 생성 |
| `figma-design-to-code` | 디자인을 코드로 구현 |
| `figma-generate-design` | 편집 가능한 디자인 생성 |
| `figma-generate-diagram` | 다이어그램 생성 |
| `figma-generate-library` | 디자인 라이브러리 생성 |
| `figma-generative-plugins` | 생성형 플러그인 활용 |
| `figma-implement-motion` | 모션 구현 |
| `figma-shaders` | 셰이더 작업 |
| `figma-spec` | 디자인 명세 작성 |
| `figma-swiftui` | SwiftUI 구현 |
| `figma-use` | Figma Design 작업 |
| `figma-use-figjam` | FigJam 보드 |
| `figma-use-motion` | 모션 편집 |
| `figma-use-slides` | Figma Slides |
| `figma-weave-workflows` | Weave 작업 흐름 |

### open-design · 0.2.1

OpenDesign Studio에서 시안과 영상·게임을 만들고 기존 미디어를 재구성한다. Codex 배포본 `openai-curated-remote/open-design/0.2.1`에 9개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `openmotion` | Studio 설정과 작업 선택 |
| `openmotion-design` | HTML 시안·슬라이드·장면 작성 |
| `openmotion-director` | 원본 영상 연출 |
| `openmotion-game` | 브라우저 게임 제작 |
| `openmotion-media` | 이미지·영상·음성 자산 관리 |
| `openmotion-production` | 기존 영상 편집·미리보기·내보내기 |
| `openmotion-recreate` | 참조 영상을 편집 가능한 프로젝트로 재구성 |
| `openmotion-template-to-video` | 템플릿에서 영상 생성 |
| `openmotion-video-to-template` | 영상에서 재사용할 템플릿 제작 |

### product-design · 0.1.56

사용자 문제를 조사하고 시안, 프런트엔드 프로토타입, 디자인 QA로 이어간다. Codex 배포본 `openai-curated-remote/product-design/0.1.56`에 10개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `audit` | 제품 화면 흐름 점검 |
| `design-qa` | 만든 시제품 QA |
| `get-context` | 제품 디자인 요구사항 정리 |
| `ideate` | 여러 시안 탐색 |
| `image-to-code` | 이미지에서 시제품 구현 |
| `index` | 디자인 작업 선택 |
| `research` | 사용자 문제 조사 |
| `share` | 작동하는 시제품 공유 |
| `url-to-code` | 기존 URL에서 프런트엔드 재현 |
| `user-context` | 사용자별 디자인 문맥 관리 |

### ui-consistency · 1.9.0

기존 저장소의 시각 패턴과 컴포넌트 관례를 기준으로 변경을 검토한다. Codex 배포본 `openai-curated-remote/ui-consistency/1.9.0`에 10개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `accessibility` | 접근성 확인 |
| `adjusting` | 디자인 조정 |
| `conventions` | 프로젝트 UI 관례 확인 |
| `decisions` | 디자인 결정 기록 |
| `design` | 기존 기준에 맞춰 화면 설계 |
| `finding-patterns` | 기존 UI 패턴 찾기 |
| `implementing` | 일관된 구성 요소 구현 |
| `planning` | UI 변경 계획 |
| `values` | 디자인 가치와 기준 정리 |
| `verifying` | 구현 결과 검증 |

### uiuxdesigner · 1.1.0

사용자 연구와 흐름 설계에서 프로토타입, 전달, 사용성 검증까지 다룬다. Codex 배포본 `openai-curated-remote/uiuxdesigner/1.1.0`에 34개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `accessibility-audit` | 접근성 감사 |
| `aidesigner-guide` | 디자인 도구 안내 |
| `color-typography-theming` | 색·글꼴·테마 |
| `component-design` | 구성 요소 설계 |
| `conversion-optimization` | 전환 흐름 개선 |
| `dashboard-saas-ui` | SaaS 대시보드 |
| `design-handoff` | 개발자에게 디자인 전달 |
| `design-inspiration-trends` | 참고 사례와 유행 조사 |
| `design-system-builder` | 디자인 시스템 설계 |
| `design-to-code` | 시안을 구현 명세와 코드로 전환 |
| `ecommerce-ux` | 쇼핑 UX |
| `figma-workflow` | Figma 작업 흐름 |
| `forms-onboarding-ux` | 입력 폼·온보딩 |
| `high-fidelity-mockups` | 정밀 시안 |
| `information-architecture` | 정보 구조 |
| `landing-page-design` | 랜딩 페이지 설계 |
| `layout-grid-hierarchy` | 그리드와 시각 위계 |
| `microinteractions-motion` | 미세 상호작용·모션 |
| `mobile-app-ui` | 모바일 앱 UI |
| `personas-journey-maps` | 페르소나와 여정 지도 |
| `prototyping` | 프로토타입 |
| `recommended-tools` | 디자인 도구 선택 |
| `redesign-makeover` | 기존 화면 재설계 |
| `ui-ux-designer` | UI·UX 디자인 작업 선택 |
| `ui-ux-help` | UI·UX 도움말 |
| `usability-testing` | 사용성 시험 |
| `user-flows` | 사용자 흐름 |
| `ux-audit-critique` | UX 감사·비평 |
| `ux-career-interview` | UX 커리어·면접 |
| `ux-portfolio-case-study` | 포트폴리오 사례 |
| `ux-research-plan` | 사용자 연구 계획 |
| `ux-writing-microcopy` | UX 문구 |
| `website-ui-design` | 웹사이트 UI |
| `wireframes` | 와이어프레임 |

### webdesign · 1.0.1

웹사이트의 구조, 시각 스타일, 콘텐츠 배치와 상호작용을 설계한다. Codex 배포본 `openai-curated-remote/webdesign/1.0.1`에 38개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `aidesigner-guide` | 디자인 도구 안내 |
| `blog-design` | 블로그 디자인 |
| `brand-for-web` | 웹 브랜드 표현 |
| `color-palette` | 색상 팔레트 |
| `conversion-design` | 전환 중심 디자인 |
| `dark-mode-theming` | 다크 모드 |
| `design-brief` | 디자인 요구사항 |
| `design-review` | 디자인 리뷰 |
| `design-styles-trends` | 디자인 스타일 비교 |
| `design-system` | 디자인 시스템 |
| `design-to-code` | 시안을 코드로 전환 |
| `ecommerce-design` | 전자상거래 디자인 |
| `figma-and-handoff` | Figma 인계 |
| `form-design` | 폼 디자인 |
| `hero-section-design` | 첫 화면 핵심 영역 |
| `homepage-design` | 홈페이지 구성 |
| `industry-website-designs` | 업종별 웹사이트 |
| `landing-page-design` | 랜딩 페이지의 시각 설계 |
| `layout-and-grids` | 배치와 그리드 |
| `moodboard-inspiration` | 무드보드 |
| `motion-and-interactions` | 모션과 상호작용 |
| `navigation-design` | 탐색 디자인 |
| `portfolio-design` | 포트폴리오 디자인 |
| `recommended-tools` | 디자인 도구 선택 |
| `responsive-design` | 반응형 디자인 |
| `seo-friendly-design` | 검색 노출을 고려한 설계 |
| `site-structure` | 사이트 구조 |
| `visual-assets` | 시각 자산 |
| `web-accessibility` | 웹 접근성 |
| `web-design` | 웹 디자인 작업 선택 |
| `web-design-business` | 디자인 사업 |
| `web-design-help` | 웹 디자인 도움말 |
| `web-typography` | 웹 글꼴 |
| `web-ux` | 웹 사용 경험 |
| `website-copy` | 사이트 문구 |
| `website-mockup` | 웹 시안 |
| `website-redesign` | 웹사이트 재설계 |
| `website-wireframes` | 웹 와이어프레임 |

### taste-skill · 2.5.1

업종과 방문 목적에 근거해 웹사이트의 화면과 콘텐츠를 설계한다. Codex 배포본 `taste-skill/taste-skill/2.5.1`에 1개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `design-taste-frontend` (폴더 `taste-skill`) | 브랜드·제품 웹사이트의 시각 방향과 구현 |

### taste-skill-classics · 1.0.0

이전 Taste 디자인 지침과 스타일별 변형을 제공한다. Codex 배포본 `taste-skill-classics/taste-skill-classics/1.0.0`에 7개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `industrial-brutalist-ui` (폴더 `brutalist-skill`) | 산업적 브루탈리즘 UI |
| `gpt-taste` (폴더 `gpt-tasteskill`) | GPT용 디자인 방향 |
| `minimalist-ui` (폴더 `minimalist-skill`) | 미니멀 UI |
| `high-end-visual-design` (폴더 `soft-skill`) | 정교한 시각 스타일 |
| `stitch-design-taste` (폴더 `stitch-skill`) | Stitch용 디자인 방향 |
| `design-taste-frontend-v1` (폴더 `taste-skill-v1`) | Taste 초기판 |
| `design-taste-frontend-v2-experimental` (폴더 `taste-skill-v2-experimental`) | Taste 실험판 |


<a id="artifacts"></a>

## 문서·데이터 (53)

### visualize · 1.0.114

설명에 필요한 대화형 시각화를 작성한다. Codex 배포본 `openai-bundled/visualize/1.0.114`에 1개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `visualize` | 대화형 시각화로 개념이나 변화를 설명 |

### data-analytics · 1.2.2

데이터 품질과 지표부터 보고서 제작·공유·갱신까지 다룬다. Codex 배포본 `openai-curated-remote/data-analytics/1.2.2`에 21개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `analyze-data-quality` | 데이터 자체의 신뢰성 조사 |
| `answers-follow-up` | 분석 뒤 이어갈 후속 작업 제시 |
| `build-dashboard` | 대시보드 제작 |
| `build-report` | 분석 보고서 작성 |
| `convert-to-doc` | 기존 분석 결과를 문서로 변환 |
| `convert-to-slides` | 분석 결과를 슬라이드로 변환 |
| `customize-data-plugin` | 팀용 데이터 작업 방식 구성 |
| `design-kpis` | KPI 정의와 측정 계획 |
| `index` | 데이터 작업 선택 |
| `jupyter-notebooks` | 분석 노트북 작성·검증 |
| `kpi-reporting` | KPI 실적 보고 |
| `market-sizing` | 시장 규모 추정 |
| `metric-diagnostics` | 특정 지표가 변한 원인 조사 |
| `onboarding` | Data 플러그인 시작 |
| `product-business-analysis` | 제품·사업 의사결정 분석 |
| `publish-artifact-to-sites` | 분석 결과를 Sites에 게시 |
| `report-to-pdf` | 대시보드·보고서 PDF 출력 |
| `schedule-refresh-jobs` | 정기 갱신 작업 구성 |
| `share-artifact-summary` | 분석 결과 요약 공유 |
| `validate-data` | 계산·방법·결론 검증 |
| `visualize-data` | 정량 데이터 시각화 |

### openai-templates · 0.1.1

분석 자료, 경영 보고서, 기획서에 맞는 결과물 틀을 고른다. Codex 배포본 `openai-curated-remote/openai-templates/0.1.1`에 20개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `artifact-template-analytics-dashboard` | 분석 대시보드 |
| `artifact-template-business-review` | 사업 실적 검토 |
| `artifact-template-design-report` | 디자인 보고서 |
| `artifact-template-experiment-analysis` | 실험 분석 |
| `artifact-template-financial-budget` | 재무 예산 |
| `artifact-template-investment-committee-memo` | 투자위원회 메모 |
| `artifact-template-legal-memorandum` | 법률 검토 메모 |
| `artifact-template-market-trends-report` | 시장 동향 보고서 |
| `artifact-template-minimal-letterhead` | 간결한 레터헤드 |
| `artifact-template-operating-calendar` | 운영 일정 |
| `artifact-template-operating-review` | 운영 실적 검토 |
| `artifact-template-project-kickoff` | 프로젝트 착수 |
| `artifact-template-project-tracker` | 프로젝트 추적표 |
| `artifact-template-sales-pipeline` | 영업 파이프라인 |
| `artifact-template-simple-dark-mode` | 어두운 기본 테마 |
| `artifact-template-simple-light-mode` | 밝은 기본 테마 |
| `artifact-template-strategy-memorandum` | 전략 메모 |
| `artifact-template-system-design` | 시스템 설계 |
| `artifact-template-team-alignment` | 팀 목표 정렬 |
| `artifact-template-three-statement-forecast` | 재무제표 3종 전망 |

### pages · 0.1.26

ChatGPT Page와 Space의 내용을 작성하고 구조·일정을 관리한다. Codex 배포본 `openai-curated-remote/pages/0.1.26`에 4개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `maintain-space` | 새 근거로 기존 Space 문서 갱신 |
| `manage-schedules` | Space 관련 일정 관리 |
| `organize-space` | 페이지와 Space 구조 정리 |
| `write-page` | Page 작성·수정 |

### visualize · 1.0.109

설명에 필요한 대화형 시각화를 작성한다. Codex 배포본 `openai-curated-remote/visualize/1.0.109`에 1개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `visualize` | 대화형 시각화로 개념이나 변화를 설명 |

### documents · 26.1123.11515

편집 가능한 문서를 작성하거나 기존 문서를 수정하고 검토한다. Codex 배포본 `openai-primary-runtime/documents/26.1123.11515`에 1개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `documents` | 문서 제작·수정 및 레이아웃 확인 |

### pdf · 26.1123.11515

PDF를 읽거나 만들고 페이지 단위 결과를 확인한다. Codex 배포본 `openai-primary-runtime/pdf/26.1123.11515`에 1개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `pdf` | PDF 읽기·생성·렌더링 확인 |

### presentations · 26.1123.11515

프레젠테이션 파일을 작성·수정하고 슬라이드 배치를 검토한다. Codex 배포본 `openai-primary-runtime/presentations/26.1123.11515`에 1개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `Presentations` (폴더 `presentations`) | 발표 슬라이드 제작과 편집 |

### spreadsheets · 26.1123.11515

통합 문서를 작성하거나 이미 열려 있는 Excel 세션을 조작한다. Codex 배포본 `openai-primary-runtime/spreadsheets/26.1123.11515`에 2개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `excel-live-control` | 열려 있는 Excel 세션 제어 |
| `Spreadsheets` (폴더 `spreadsheets`) | 통합 문서 생성·분석·검증 |

### template-creator · 26.1123.11515

재사용할 결과물 템플릿을 제작한다. Codex 배포본 `openai-primary-runtime/template-creator/26.1123.11515`에 1개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `template-creator` | 재사용 가능한 템플릿 제작 |


<a id="tools"></a>

## 도구·작업 환경 (13)

### computer-use · 26.1120.50957

Windows 앱을 열고 실제 화면을 관찰하거나 조작한다. Codex 배포본 `openai-bundled/computer-use/26.1120.50957`에 1개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `computer-use` | Windows 데스크톱 화면 읽기와 조작 |

### Exa 검색 · 4.0.1

Exa 검색을 사용해 웹 자료와 원문을 찾는다. Codex 배포본 `openai-curated-remote/app-69ea4ed2cf7c8191b742ef3622479ddd/4.0.1`에 1개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `Search` | 웹 검색 및 원문 수집 |

### Make · 1.1.0

Make 시나리오를 찾아 만들고 배포된 흐름을 운영한다. Codex 배포본 `openai-curated-remote/app-6a57aad5bca88191832de71371ae411c/1.1.0`에 5개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `make-api-shell` | API 호출용 시나리오 구성 |
| `make-scenario-building` | 시나리오 작성과 수정 |
| `make-scenario-explore` | 기존 시나리오 탐색 |
| `make-scenario-operations` | 실행·실패·운영 상태 확인 |
| `make-scenario-reference` | 모듈과 공통 동작 참조 |

### cloud-environment · 0.2.6

공유 클라우드 환경의 데스크톱과 실행 조건을 확인한다. Codex 배포본 `openai-curated-remote/cloud-environment/0.2.6`에 2개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `cloud-desktop` | 클라우드 데스크톱에서 화면과 흐름 점검 |
| `cloud-environment-runtime` (폴더 `runtime`) | 클라우드 작업공간의 실행·도구·네트워크 문제 확인 |

### plugin-management · 0.1.0

연결할 플러그인의 기능, 의존성 및 권한을 확인한다. Codex 배포본 `openai-curated-remote/plugin-management/0.1.0`에 1개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `plugin-management` | 플러그인 탐색과 연결 관리 |

### work-pets · 0.1.6

ChatGPT Work 모드의 애니메이션 펫을 만들고 관리한다. Codex 배포본 `openai-curated-remote/work-pets/0.1.6`에 3개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `create-pet` | 새 펫 생성·검증 |
| `pets` | 펫 목록·선택·관리 |
| `update-pet` | 기존 펫 갱신·복구 |


<a id="memory"></a>

## 기억·작업 인계 (30)

### claude-mem · 17.0.2

Claude의 작업 기록을 검색·요약하고 개발 세션, 릴리스와 인수인계를 관리한다. Claude 배포본 `thedotmack/claude-mem/17.0.2`에 30개가 있다.

| Skill 이름 | 작업 |
|---|---|
| `agent-cost-report` | Agent 비용 분석 |
| `babysit` | PR·리뷰 완료까지 관찰 |
| `backup-setup` | 로컬 기억 데이터 백업·복구 |
| `build` | 계획·구현·검토를 연결 |
| `build-and-release` | 구현부터 릴리스까지 진행 |
| `ccs-align` | CCS Align 운영 주기 점검 |
| `childhood` | 출시 직후 배포물 상태 확인 |
| `cloud-sync` | 기억 데이터 클라우드 동기화 |
| `design-is` | 디자인 원칙에 따라 감사 |
| `do` | 단계별 계획 실행 |
| `handoff` | 인수인계 문서 작성 |
| `how-it-works` | 기억 수집·주입 방식 설명 |
| `knowledge-agent` | 관찰 기록으로 지식베이스 작성 |
| `learn-codebase` | 코드베이스 전체 파악 |
| `make-plan` | 단계별 계획 작성 |
| `mem-search` | 세션 간 기억 검색 |
| `mode-creator` | 사용자 지정 수집 모드 구성 |
| `oh-my-issues` | 이슈를 원인별로 정리 |
| `owner-goals` | 기록에서 사용자의 목표 정리 |
| `pathfinder` | 기능별 흐름도와 중복 조사 |
| `release` | 버전 변경과 출시 후 검증 |
| `request-progress` | 요청별 진행 상태 확인 |
| `screenpipe` | Screenpipe 기록에서 문맥 찾기 |
| `smart-explore` | 구문 트리 기반 코드 탐색 |
| `standup` | 여러 작업 트리의 상황 공유 |
| `timeline-report` | 개발 진행 경과 보고 |
| `version-bump` | claude-mem 자체 버전 변경 |
| `weekly-digests` | 주간 기록 요약 |
| `what-the` | 기술 내용 쉽게 설명 |
| `wowerpoint` | 문서에서 발표 자료 제작 |
