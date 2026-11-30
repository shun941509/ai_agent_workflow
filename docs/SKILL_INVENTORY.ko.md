# 프로젝트·전역 Skill과 외부 가이드

2026년 11월 30일 이 작업 폴더와 사용자 계정의 설치 파일을 기준으로 정리했다. 아래의 **작업별 색인**에서 설치 위치와 쓰임을, **가이드와 설치본 대조**에서 먼저 읽을 한국어 설명서를 찾을 수 있다. 플러그인에서 제공하는 지침은 [플러그인 Skill 목록](PLUGIN_SKILLS.ko.md)에 담았다.

## 어디에서 고를까

| 하려는 일 | 먼저 고를 Skill | 적용 예 |
|---|---|---|
| 화면이나 메뉴의 역할이 모호하다 | 프로젝트 `grill-with-docs` | 이 메뉴가 어떤 사용자 행동을 지원하는지 질문으로 정리하고, 합의한 용어를 용어집에 남긴다. |
| 합의한 기능을 구현한다 | 프로젝트 `to-spec` → `to-tickets` → `implement` | Agent 편집기의 가져오기 동작을 명세로 쓰고, 독립적으로 검증할 수 있는 작업으로 나눈다. |
| 오류를 고치거나 변경을 검토한다 | 프로젝트 `diagnosing-bugs`, `tdd`, `code-review` | 문제를 재현하는 질문을 확보하고 같은 조건으로 수정 전후를 대조한다. Git 변경 줄에 리뷰를 남기는 방법은 Alibaba 가이드에 있다. |
| 기존 화면의 사용성을 개선한다 | 프로젝트 `impeccable`, `accessibility-engineering` | 버튼 발견성, 색 대비, 키보드 초점을 살핀다. 새 페이지의 시각 방향은 `frontend-design`, 디자인 시스템 비교는 `ui-ux-pro-max`에서 시작한다. |
| 코드의 동작을 팀에 설명한다 | 전역 `archify`, 프로젝트 `diagram-design` | 실제 호출 경로를 조사하려면 Archify를, 이미 파악한 순서와 분기를 도식으로 전달하려면 Diagram Design을 연다. |
| 문서·표·발표·영상이 필요하다 | 전역 `docx`, `xlsx`, `pptx` 또는 프로젝트 `hyperframes` | 같은 행사 자료도 신청 명단은 표로, 발표는 슬라이드로, 움직이는 안내는 영상으로 만든다. |
| 어떤 Skill이 있는지부터 알아본다 | `ask-matt`, `using-agent-skills`, `find-skills` | 앞의 두 개는 각각 Matt Pocock·Addy Osmani 모음의 길잡이다. 공개 저장소까지 찾을 때는 `find-skills`를 쓴다. |

## 무엇을 세었나

| 범위 | 확인한 수 | 집계 기준 |
|---|---:|---|
| 프로젝트 설치본 | **130개 이름** | [공용 폴더](../.agents/skills)에 130개. [프로젝트 Claude 폴더](../.claude/skills)의 17개는 모두 같은 이름이며, 15개가 공용 폴더를 가리키는 연결이다. 두 폴더에서 서로 다른 본문은 131개다. |
| 사용자 전역·Codex 기본 | **79개 이름** | 전역 공용 70경로, 전역 Codex 직접 설치 4경로, Codex 기본 6경로, 전역 Claude 5경로. 85경로에서 서로 다른 본문은 80개다. |
| 프로젝트와 전역 합계 | **165개 이름** | 양쪽에 44개 이름이 겹친다. 86개는 프로젝트에만, 35개는 전역에만 있다. 대상 232경로의 `SKILL.md` 본문은 SHA-256 기준 169종이다. |
| [외부 가이드](skill-books) | **24권** | HTML 24개와 같은 이름의 `.meta.json` 24개. 한 가이드가 여러 Skill을 다루기도 한다. 두 가이드는 Skill 원문 폴더도 동봉한다. |
| [플러그인 제공본](PLUGIN_SKILLS.ko.md) | **Codex 390경로 · Claude 30경로** | 각 호스트 캐시에 내려받은 배포본의 `SKILL.md`. 직접 설치본과 별도 집계했다. |

프로젝트 개수는 직접 설치 경로에서 읽은 파일을 기준으로 한다. [잠금 파일](../skills-lock.json)에서 출처를 확인한 128개에 `distilly`와 `impeccable` 2개를 더했다. 이 두 개도 색인에 포함한다. [실습용 원본 디렉터리](../vendor/lesson-skills/README.md)에 있는 `find-docs`, `webhook-handler-patterns`, `skill-creator`는 실습 배포용이다. 어느 파일이 어디에서 실행되는지는 [작업실 Agent에 지침 연결하기](PROJECT_SKILLS.md#workspace-agent-skills)에 설명돼 있다.

### 프로젝트 설치 출처

[잠금 파일](../skills-lock.json)에서 확인한 수는 다음과 같다.

| 출처 | 프로젝트에서 확인한 이름 수 |
|---|---:|
| Matt Pocock | 39 |
| Addy Osmani | 26 |
| Superpowers | 14 |
| RigorPilot | 11 |
| Vercel의 agent-skills · Vercel의 skills | 9 · 1 |
| HyperFrames | 9 |
| Garden Skills | 6 |
| Anthropic · gstack | 3 · 3 |
| UI UX Pro Max | 2 |
| Taste Skill · Diagram Design · Excalidraw Diagram · Karpathy Guidelines · shadcn | 각 1 |

### 이름이 같을 때 확인할 점

- **`chief-of-staff`와 `to-tickets`**. 프로젝트와 전역에 겹치는 44개 중 본문이 다른 두 이름이다. 프로젝트판 `chief-of-staff`는 한 세션에서 장기 목표와 일정을 조율한다. 전역판은 새 하위 Agent에 위임하고 날짜를 붙인 위키로 다음 세션에 넘기는 데 무게를 둔다. `to-tickets`는 상위 이슈를 표시하는 형식이 다르다.
- **`skill-creator`**. 전역 공용의 Anthropic판은 비교 평가를 통해 Skill을 개선한다. Codex 기본판은 폴더 구조, 보조 자료, 검증 절차를 다룬다. [Prime Agent 가이드](skill-books/skill-creator-guide.html)의 동봉본은 Markdown 지침과 Python 기반 Skill을 만든다. 실습용 vendor 사본은 Codex 기본판 본문과 일치한다.
- **`test-driven-development`**. 현재 프로젝트의 소유 출처는 Addy Osmani다. Superpowers 가이드에서 같은 이름을 봤다면 플러그인의 `superpowers:test-driven-development`와 구분한다. 프로젝트에는 Matt Pocock의 별도 Skill `tdd`도 있다.
- **`impeccable`과 `figma`**. `impeccable`의 프로젝트 공용판과 Claude판은 호출 표기와 경로가 다르다. 프로젝트 `figma`는 HyperFrames로 영상 자산을 가져오는 Skill이다. Figma 파일 작성·FigJam·디자인을 코드로 옮기는 작업은 Figma 플러그인에 있다.
- **가이드와 설치 여부**. [용어집](../GLOSSARY.md)의 외부 Skill 가이드북은 읽을거리다. 예를 들어 REA Lite는 가이드와 원문을 함께 볼 수 있고, OpenWiki는 코드와 문서를 연결하는 방법을 읽을 수 있다. 설치 여부는 아래 표에서 출처와 경로를 함께 확인했다.

## 가이드와 설치본 대조

| 한국어 가이드 | 언제 읽을까 | 이번에 확인한 설치 위치·원문 |
|---|---|---|
| [AG-UI Atlas](skill-books/AG-UI_Atlas.html) | 답변 스트리밍, 앱 상태 공유, 사용자 승인을 연결한다. A2UI 1개·.NET 앱 9개·SDK 기여 13개 지침을 다룬다. | 가이드에서 23개를 설명한다. 직접 설치 목록에는 일치 항목이 없다. |
| [Agent Desktop & Agent Browser](skill-books/agent-desktop-browser-guide.html) | Windows 계산기와 웹 도움말 예제로 화면을 관찰하고 조작 결과를 확인한다. | 두 CLI의 가이드다. 직접 설치 목록에는 두 이름이 없다. |
| [Addy Osmani의 Agent Skills](skill-books/agent-skills-guide.html) | 회의실 예약 기능을 예로 요구사항부터 구현·리뷰·배포까지 26개 Skill을 연결한다. | 프로젝트에 같은 출처의 26개 전부가 있다. |
| [Karpathy Guidelines](skill-books/andrej-karpathy-skills-guide.html) | 작은 버그를 고칠 때 가정, 수정 범위, 성공 기준을 정한다. | 프로젝트 `karpathy-guidelines`. |
| [Anthropic의 Agent Skills](skill-books/anthropic-skills-guide.html) | 행사 안내문, 발표 자료, 신청표를 만들 때 19개 Skill 중 필요한 것을 고른다. | 전역 공용에 19개와 별도 템플릿 1개. 프로젝트에도 `frontend-design`, `mcp-builder`, `web-artifacts-builder`가 있다. |
| [Archify](skill-books/archify-visual-guidebook.html) | 코드의 구조·요청 흐름을 도식으로 설명하고 PR에서 무엇이 달라졌는지 보여 준다. | 전역 `archify`·`archify-pr`. 도식 10종은 출력 유형이다. |
| [Astryx](skill-books/Astryx-Skill-guide.html) | React 대시보드에 쓸 템플릿, 부품, 테마와 검사 순서를 고른다. | 프로젝트에는 Astryx 패키지와 AGENTS.md 규칙이 있다. 직접 설치 목록에서 `astryx` 이름은 확인되지 않았다. |
| [Diagram Design](skill-books/diagram-design-guide.html) | 예약 처리의 분기나 역할별 인계를 설명하는 도식을 선택해 HTML·SVG로 만든다. | 프로젝트 `diagram-design`. 52종은 선택 가능한 도식 유형이다. |
| [FFmpeg-Skill](skill-books/ffmpeg-skill_초보자_시각가이드.html) | 기존 인터뷰를 자르고 자막·소리를 조정해 세로 영상 규격을 확인한다. | 가이드는 한 Skill의 도구 41개와 별칭을 설명한다. 직접 설치 목록에는 같은 Skill이 없다. |
| [find-skills](skill-books/find-skills-guide.html) | 공개 Skill 후보를 찾아 출처와 실제 지침을 보고 고른다. | 프로젝트·전역 공용 `find-skills`. Vercel Skills CLI 가이드에서도 같은 Skill을 다룬다. |
| [Hallmark](skill-books/hallmark-guide.html) | 제본 워크숍 예약처럼 방문자가 목표를 마칠 수 있는 페이지의 구성과 테마를 정한다. | 전역 공용 `hallmark`. 50은 가이드에 실린 테마 수다. |
| [HyperFrames](skill-books/HyperFrames_Visual_Guidebook_KO.html) | HTML 장면에 이미지·소리·자막을 놓고 시간축을 조정해 영상으로 내보낸다. | 공식 배포 9개 모두 프로젝트에 있다. 선택 항목은 `figma`, `slideshow`, `remotion-to-hyperframes`다. |
| [Impeccable](skill-books/impeccable-guide.html) | 예약 버튼이 잘 보이는지, 문구와 대비를 어디부터 고칠지 전후 화면을 비교한다. | 프로젝트·프로젝트 Claude `impeccable`. 가이드의 24개는 주요 명령이다. |
| [last30days](skill-books/last30days-guide.html) | 최근 도구에 대한 사용자 반응을 여러 출처에서 대조하고 근거 링크를 붙여 정리한다. | 가이드에서 조사 흐름을 설명한다. 직접 설치 목록에는 일치 항목이 없다. |
| [Modern Web Guidance](skill-books/modern-web-guidance-src-guide.html) | 웹 기본 기능을 적용하기 전 브라우저별 지원과 키보드 조작을 점검한다. | 원본은 배포 2개와 내부 13개를 설명한다. 직접 설치 목록에는 배포 Skill 2개가 없다. |
| [Alibaba Open Code Review](skill-books/open-code-review-guide.html) | 변경된 코드 줄, 재현 입력, 사용자에게 생기는 영향을 연결해 리뷰한다. | 전역 공용 `open-code-review`는 별도 구성 모델, `open-code-review-delegate`는 현재 Agent를 사용한다. |
| [OpenWiki](skill-books/openwiki_visual_guide.html) | 코드와 테스트에 근거를 둔 프로젝트 위키를 만들고 변경 뒤 갱신할 문서를 찾는다. | 호스트 통합 `openwiki`와 내부 지침 2개를 다룬다. 직접 설치 목록에는 일치 항목이 없다. |
| [REA Lite](skill-books/rea-lite.html) | 주문 취소 같은 기능을 소스에서 정적으로 추적하고 사실과 추론을 구분한다. | [동봉된 REA Lite 지침](skill-books/rea-lite/.agents/skills/rea-lite/SKILL.md). 전역 `reverse-engineer-anything`은 별도 원본이다. |
| [Matt Pocock의 Skill Atlas](skill-books/Skill-Atlas-Standalone.html) | 인터뷰에서 명세·티켓·구현·PR까지 필요한 지침을 골라 쓴다. | 내장된 개별 페이지 39개 모두 프로젝트·전역 공용에 같은 출처의 이름이 있다. |
| [Prime Agent Skill Creator](skill-books/skill-creator-guide.html) | 반복 업무를 Markdown 지침이나 Prime Agent가 호출할 Python 함수로 만든다. | [동봉된 Prime 지침](skill-books/skill-creator/SKILL.md)과 [Python 참조](skill-books/skill-creator/references/python-skills.md). 전역에 있는 두 제작기와의 차이는 [동명 Skill 비교](#이름이-같을-때-확인할-점)에 있다. |
| [Superpowers](skill-books/superpowers_guide.html) | 기능 설계, 작업 분할, TDD, 독립 리뷰, 완료 검증을 순서대로 진행한다. | 가이드 15개 중 프로젝트에서 같은 출처는 14개. 플러그인에는 15개가 있다. |
| [Taste Skill](skill-books/taste-skill-guide.html) | 업종과 방문 목적에 맞춰 사진·문구·영업시간처럼 먼저 보여 줄 정보를 고른다. | 프로젝트 `design-taste-frontend`. 플러그인에는 현행판과 별도의 클래식 모음도 있다. |
| [UI UX Pro Max](skill-books/ui-ux-pro-max-guide.html) | 서비스의 색, 글꼴, 화면 구조를 비교하고 예약 폼의 조작성을 점검한다. | 가이드의 7개 역할 중 프로젝트에서 같은 출처로 확인한 것은 `ui-ux-pro-max`와 `ui-styling`이다. |
| [Vercel Skills CLI](skill-books/vercel-skills-guide.html) | 에이전트별로 Skill을 검색·설치·복원·갱신하는 방법을 살펴본다. | 프로젝트·전역에 같은 출처의 `find-skills`가 있다. React·배포 등을 다루는 프로젝트 Vercel Skill 9개는 `vercel-labs/agent-skills` 출처다. |

## 설치 Skill 작업별 색인

각 이름을 한 번씩 싣고 설치 위치를 함께 표시했다. 프로젝트의 이름을 누르면 현재 지침이 열린다. 전역 경로의 `~`는 사용자 홈 디렉터리다. 목록은 파일이 있는 위치를 보여 주며, 현재 호스트가 세션에 노출하는 지침은 호스트의 Skill 목록에서 확인한다.

| 위치 표기 | `SKILL.md`가 있는 경로 |
|---|---|
| 프로젝트 | `.agents/skills/<이름>/SKILL.md` |
| 프로젝트 Claude | `.claude/skills/<이름>/SKILL.md` |
| 전역 공용 | `~/.agents/skills/<이름>/SKILL.md` |
| 전역 Codex | `~/.codex/skills/<이름>/SKILL.md` |
| Codex 기본 | `~/.codex/skills/.system/<이름>/SKILL.md` |
| 전역 Claude | `~/.claude/skills/<이름>/SKILL.md` |

[요구사항·결정·계획](#planning) · [구현·구조·협업](#engineering) · [테스트·검토·운영](#quality) · [화면 설계·웹 개발](#frontend) · [조사·도식·연구 재현](#research) · [영상·시각 자료](#media) · [문서·업무·학습](#writing) · [Skill·호스트 설정](#host-setup)

<a id="planning"></a>

### 요구사항·결정·계획 (20)

| Skill | 설치 위치 | 언제 쓰는가 |
|---|---|---|
| [ask-matt](../.agents/skills/ask-matt/SKILL.md) | 프로젝트 · 전역 공용 | 상황을 설명하고 Matt Pocock 모음에서 다음에 쓸 Skill이나 개발 순서를 고른다. |
| [grilling](../.agents/skills/grilling/SKILL.md) | 프로젝트 · 전역 공용 | 선행 조건이 정해진 질문을 한 차례씩 묻고, 답을 토대로 다음 설계 결정을 좁힌다. |
| [grill-me](../.agents/skills/grill-me/SKILL.md) | 프로젝트 · 전역 공용 | 설계나 아이디어를 질문으로 점검한다. 실제 인터뷰는 grilling에 맡긴다. |
| [grill-with-docs](../.agents/skills/grill-with-docs/SKILL.md) | 프로젝트 · 전역 공용 | 설계 인터뷰에 domain-modeling을 함께 써서 합의한 용어와 중요한 결정을 남긴다. |
| [domain-modeling](../.agents/skills/domain-modeling/SKILL.md) | 프로젝트 · 전역 공용 | 팀에서 다르게 쓰는 용어를 사례로 맞추고 용어집과 필요한 설계 결정 기록을 작성한다. |
| [idea-refine](../.agents/skills/idea-refine/SKILL.md) | 프로젝트 | 막연한 아이디어의 대안과 실패 조건을 비교해 실행할 방향을 고른다. |
| [interview-me](../.agents/skills/interview-me/SKILL.md) | 프로젝트 | 한 번에 한 질문씩 물어 요청자의 목적, 전제, 원하는 결과를 명확히 한다. |
| [brainstorming](../.agents/skills/brainstorming/SKILL.md) | 프로젝트 · 프로젝트 Claude | 기능을 구현하기 전에 목적과 설계 대안을 논의하고 합의한 안을 정리한다. |
| [prototype](../.agents/skills/prototype/SKILL.md) | 프로젝트 · 전역 공용 | 상태나 상호작용에 관한 한 가지 설계 질문을 임시 시제품으로 확인한다. |
| [to-questionnaire](../.agents/skills/to-questionnaire/SKILL.md) | 프로젝트 · 전역 공용 | 팀 밖의 사람에게 물어봐야 할 미해결 결정을 답하기 쉬운 질문지로 바꾼다. |
| [to-spec](../.agents/skills/to-spec/SKILL.md) | 프로젝트 · 전역 공용 | 이미 합의한 대화를 개발 명세로 정리해 프로젝트의 이슈 추적기에 남긴다. |
| [spec-driven-development](../.agents/skills/spec-driven-development/SKILL.md) | 프로젝트 | 새 기능을 시작할 때 동작, 제약, 인수 기준을 명세로 작성한다. |
| [constraint-driven-development](../.agents/skills/constraint-driven-development/SKILL.md) | 프로젝트 | 성능이나 정확도 등 반드시 지켜야 할 품질 기준을 명시하고 검증 방식에 합의한다. |
| [planning-and-task-breakdown](../.agents/skills/planning-and-task-breakdown/SKILL.md) | 프로젝트 | 요구사항을 구현 가능한 크기로 나누고 의존 관계와 순서를 정한다. |
| [writing-plans](../.agents/skills/writing-plans/SKILL.md) | 프로젝트 · 프로젝트 Claude | 명세를 바탕으로 작업할 파일, 구현 단계, 시험 방법을 적은 계획을 만든다. |
| [to-tickets](../.agents/skills/to-tickets/SKILL.md) | 프로젝트 · 전역 공용 | 계획을 기능 단위 티켓으로 나누고 어떤 티켓이 다른 티켓을 막는지 적는다. |
| [wayfinder](../.agents/skills/wayfinder/SKILL.md) | 프로젝트 · 전역 공용 | 한 세션에 끝내기 어려운 일을 이슈 추적기의 결정 목록으로 나누고 이어서 해결한다. |
| [loop-me](../.agents/skills/loop-me/SKILL.md) | 프로젝트 · 전역 공용 | 이 작업공간에서 반복하고 싶은 업무를 인터뷰해 워크플로 명세를 정리한다. |
| [software-factory](../.agents/skills/software-factory/SKILL.md) | 프로젝트 · 전역 공용 | 자동화할 개발 업무와 외부 서비스의 역할에 쓸 공통 용어를 정리한다. |
| [karpathy-guidelines](../.agents/skills/karpathy-guidelines/SKILL.md) | 프로젝트 | 작은 코딩 변경에서 가정을 밝히고 수정 범위와 성공 기준을 좁힌다. |

<a id="engineering"></a>

### 구현·구조·협업 (22)

| Skill | 설치 위치 | 언제 쓰는가 |
|---|---|---|
| [implement](../.agents/skills/implement/SKILL.md) | 프로젝트 · 전역 공용 | 명세나 티켓에 적힌 기능을 구현한다. |
| [implement-spec](../.agents/skills/implement-spec/SKILL.md) | 프로젝트 · 전역 공용 | 명세에 연결된 티켓들의 의존 관계를 따라 작업을 한 통합 브랜치에 모은다. |
| [incremental-implementation](../.agents/skills/incremental-implementation/SKILL.md) | 프로젝트 | 여러 파일을 고치는 기능을 작은 단위로 구현하고 매 단계의 동작을 확인한다. |
| [executing-plans](../.agents/skills/executing-plans/SKILL.md) | 프로젝트 · 프로젝트 Claude | 합의한 구현 계획을 현재 세션에서 한 단계씩 실행하고 결과를 점검한다. |
| [subagent-driven-development](../.agents/skills/subagent-driven-development/SKILL.md) | 프로젝트 · 프로젝트 Claude | 구현 계획의 독립적인 작업을 하위 Agent에 맡기고 결과를 검토한다. |
| [dispatching-parallel-agents](../.agents/skills/dispatching-parallel-agents/SKILL.md) | 프로젝트 · 프로젝트 Claude | 서로 상태를 공유할 필요가 없는 조사나 수정 작업을 병렬로 나눈다. |
| [chief-of-staff](../.agents/skills/chief-of-staff/SKILL.md) | 프로젝트 · 전역 공용 | 긴 작업의 위임과 인수인계를 조정한다. 프로젝트판과 전역판의 운영 방식은 아래 설치 차이를 참고한다. |
| [handoff](../.agents/skills/handoff/SKILL.md) | 프로젝트 · 전역 공용 | 다른 Agent가 이어받을 수 있도록 결정, 진행 상태, 미해결 사항을 문서로 압축한다. |
| [claude-handoff](../.agents/skills/claude-handoff/SKILL.md) | 프로젝트 · 전역 공용 | 현재 대화를 새 백그라운드 Agent에 인계해 작업을 이어간다. |
| [context-engineering](../.agents/skills/context-engineering/SKILL.md) | 프로젝트 | 새 세션이나 작업 전환 시 필요한 지침과 자료를 골라 Agent의 문맥을 구성한다. |
| [codebase-design](../.agents/skills/codebase-design/SKILL.md) | 프로젝트 · 전역 공용 | 복잡한 내부 구현을 단순한 모듈 인터페이스 뒤로 모으는 설계를 논의한다. |
| [improve-codebase-architecture](../.agents/skills/improve-codebase-architecture/SKILL.md) | 프로젝트 · 전역 공용 | 코드 구조를 조사해 개선 후보를 HTML 보고서로 보고 한 후보를 골라 검토한다. |
| [api-and-interface-design](../.agents/skills/api-and-interface-design/SKILL.md) | 프로젝트 | 공개 API나 모듈 경계를 설계하고 호출자가 기대할 계약을 정한다. |
| [code-simplification](../.agents/skills/code-simplification/SKILL.md) | 프로젝트 | 동작을 보존하면서 복잡한 코드를 더 쉽게 읽을 수 있게 정리한다. |
| [deprecation-and-migration](../.agents/skills/deprecation-and-migration/SKILL.md) | 프로젝트 | 기존 API나 기능을 다른 구현으로 옮길 때 사용자의 전환 절차를 설계한다. |
| [migrate-to-shoehorn](../.agents/skills/migrate-to-shoehorn/SKILL.md) | 프로젝트 · 전역 공용 | TypeScript 테스트의 강제 형변환을 shoehorn 기반 테스트 데이터로 교체한다. |
| [setup-ts-deep-modules](../.agents/skills/setup-ts-deep-modules/SKILL.md) | 프로젝트 · 전역 공용 | TypeScript 패키지의 공개 진입점과 내부 구현 경계를 도구로 검사한다. |
| [mcp-builder](../.agents/skills/mcp-builder/SKILL.md) | 프로젝트 · 전역 공용 | 외부 서비스의 기능을 Agent가 사용할 수 있도록 MCP 서버와 도구를 설계한다. |
| `claude-api` | 전역 공용 | Claude API와 Anthropic SDK의 요청, 스트리밍, 도구 호출을 살펴본다. |
| [source-driven-development](../.agents/skills/source-driven-development/SKILL.md) | 프로젝트 | 구현 결정을 내릴 때 공식 문서에서 근거를 찾아 적용 조건을 확인한다. |
| [doubt-driven-development](../.agents/skills/doubt-driven-development/SKILL.md) | 프로젝트 | 중요한 결정의 가정을 새로운 문맥에서 독립적으로 검토한다. |
| [distilly](../.agents/skills/distilly/SKILL.md) | 프로젝트 | 개인 Agent가 참고할 사용자 프로필이나 협업 관계에 관한 자료를 정리한다. |

<a id="quality"></a>

### 테스트·검토·운영 (30)

| Skill | 설치 위치 | 언제 쓰는가 |
|---|---|---|
| [tdd](../.agents/skills/tdd/SKILL.md) | 프로젝트 · 전역 공용 | 공개 인터페이스에서 관찰할 동작을 하나씩 정하고 실패하는 테스트에서 구현을 시작한다. |
| [test-driven-development](../.agents/skills/test-driven-development/SKILL.md) | 프로젝트 · 프로젝트 Claude | 실패하는 테스트를 추가하고 통과에 필요한 코드를 쓴 뒤 구조를 정리한다. 현재 프로젝트 설치 출처는 Addy Osmani다. |
| [diagnosing-bugs](../.agents/skills/diagnosing-bugs/SKILL.md) | 프로젝트 · 전역 공용 | 재현할 수 있는 실패 신호를 확보하고 가설을 좁힌 뒤 같은 조건에서 수정 결과를 확인한다. |
| [systematic-debugging](../.agents/skills/systematic-debugging/SKILL.md) | 프로젝트 · 프로젝트 Claude | 오류의 원인을 추적하고 그 원인이 확인된 뒤 수정안을 시험한다. |
| [debugging-and-error-recovery](../.agents/skills/debugging-and-error-recovery/SKILL.md) | 프로젝트 | 고장 난 빌드나 런타임 오류의 재현 조건을 찾고 복구와 회귀 검증을 수행한다. |
| [diagnosing-superpowers](../.agents/skills/diagnosing-superpowers/SKILL.md) | 프로젝트 · 프로젝트 Claude | Superpowers로 진행한 세션에서 계획 누락이나 반복 작업이 생긴 원인을 회고한다. |
| [browser-testing-with-devtools](../.agents/skills/browser-testing-with-devtools/SKILL.md) | 프로젝트 | Chrome DevTools로 실제 화면, 네트워크, 브라우저 동작을 점검한다. |
| `webapp-testing` | 전역 공용 | Playwright로 로컬 웹 앱을 조작해 화면 동작을 확인하고 결과를 기록한다. |
| [code-review](../.agents/skills/code-review/SKILL.md) | 프로젝트 · 전역 공용 | 기준 커밋부터의 변경을 저장소 규칙과 요청된 동작에 비추어 검토한다. |
| [code-review-and-quality](../.agents/skills/code-review-and-quality/SKILL.md) | 프로젝트 | 병합 전에 코드 변경을 정확성, 유지보수성 등 여러 관점에서 검토한다. |
| [requesting-code-review](../.agents/skills/requesting-code-review/SKILL.md) | 프로젝트 · 프로젝트 Claude | 구현을 마친 뒤 검토자에게 비교 범위와 요구사항을 제공해 리뷰를 요청한다. |
| [receiving-code-review](../.agents/skills/receiving-code-review/SKILL.md) | 프로젝트 · 프로젝트 Claude | 리뷰 의견의 근거를 확인하고 필요한 변경과 검증을 수행한다. |
| `review-agent` | Codex 기본 | 지정된 변경을 읽기 전용으로 검토해 수정할 수 있는 결함을 보고한다. |
| `open-code-review` | 전역 공용 | 검토할 변경과 규칙을 수집하고 별도로 구성한 모델을 사용해 코드 리뷰를 진행한다. |
| `open-code-review-delegate` | 전역 공용 | Open Code Review가 수집한 변경과 규칙을 현재 호스트 Agent의 모델이 검토한다. |
| [verification-before-completion](../.agents/skills/verification-before-completion/SKILL.md) | 프로젝트 · 프로젝트 Claude | 수정 완료를 보고하기 전에 해당 동작을 증명하는 검증을 실행한다. |
| [security-and-hardening](../.agents/skills/security-and-hardening/SKILL.md) | 프로젝트 | 입력 처리, 권한 검사 등 코드의 방어 경계를 점검하고 보강한다. |
| [performance-optimization](../.agents/skills/performance-optimization/SKILL.md) | 프로젝트 | 성능 문제를 측정하고 프런트엔드·서버·쿼리에서 병목을 찾는다. |
| [observability-and-instrumentation](../.agents/skills/observability-and-instrumentation/SKILL.md) | 프로젝트 | 운영 중 문제를 추적할 수 있도록 로그·지표·추적 정보를 설계한다. |
| [ci-cd-and-automation](../.agents/skills/ci-cd-and-automation/SKILL.md) | 프로젝트 | 빌드·검증·배포 과정을 자동화하고 파이프라인의 통과 조건을 정한다. |
| `gh-fix-ci` | 전역 Codex | GitHub PR의 실패한 Actions 검사와 로그를 조사해 원인과 수정 방법을 찾는다. |
| [setup-pre-commit](../.agents/skills/setup-pre-commit/SKILL.md) | 프로젝트 · 전역 공용 | 커밋 전 포맷, 타입 검사, 테스트를 수행할 훅을 구성한다. |
| [git-guardrails-claude-code](../.agents/skills/git-guardrails-claude-code/SKILL.md) | 프로젝트 · 전역 공용 | 위험한 Git 명령을 실행 전에 막는 Claude Code 훅을 설정한다. |
| [git-workflow-and-versioning](../.agents/skills/git-workflow-and-versioning/SKILL.md) | 프로젝트 | 변경 범위를 커밋과 브랜치로 나누고 버전 관리 방식을 정한다. |
| [using-git-worktrees](../.agents/skills/using-git-worktrees/SKILL.md) | 프로젝트 · 프로젝트 Claude | 기능 개발을 기존 작업과 분리할 Git 작업 트리를 준비한다. |
| [finishing-a-development-branch](../.agents/skills/finishing-a-development-branch/SKILL.md) | 프로젝트 · 프로젝트 Claude | 시험을 통과한 개발 브랜치를 어떻게 병합하거나 인계할지 정한다. |
| [shipping-and-launch](../.agents/skills/shipping-and-launch/SKILL.md) | 프로젝트 | 출시 전 점검 항목, 배포 후 확인 방법과 복구 방안을 준비한다. |
| [pr](../.agents/skills/pr/SKILL.md) | 프로젝트 · 전역 공용 | 변경 목적, 범위, 검증 결과를 담은 풀 리퀘스트 본문을 작성한다. |
| [triage](../.agents/skills/triage/SKILL.md) | 프로젝트 · 전역 공용 | 이슈와 외부 PR을 분류하고 확인 질문과 다음 작업을 정리한다. |
| [retro](../.agents/skills/retro/SKILL.md) | 프로젝트 · 전역 공용 | 한 코딩 세션에서 무엇이 효과가 있었고 무엇을 바꿀지 회고한다. |

<a id="frontend"></a>

### 화면 설계·웹 개발 (22)

| Skill | 설치 위치 | 언제 쓰는가 |
|---|---|---|
| [frontend-design](../.agents/skills/frontend-design/SKILL.md) | 프로젝트 · 전역 공용 | 새 화면의 시각적 방향, 글자, 구성, 상호작용을 설계한다. |
| [frontend-ui-engineering](../.agents/skills/frontend-ui-engineering/SKILL.md) | 프로젝트 | 실제 서비스 UI의 반응형 동작, 키보드 조작과 접근성을 구현한다. |
| `frontend-skill` | 전역 Codex | 제품과 콘텐츠가 잘 드러나는 랜딩 페이지나 시제품의 화면 구성을 잡는다. |
| [ui-ux-pro-max](../.agents/skills/ui-ux-pro-max/SKILL.md) | 프로젝트 | 서비스 성격에 맞는 화면 패턴, 색상, 글꼴과 디자인 기준을 고른다. |
| [ui-styling](../.agents/skills/ui-styling/SKILL.md) | 프로젝트 | shadcn/ui와 Radix 기반 구성 요소를 조합하고 스타일과 접근성을 다듬는다. |
| [shadcn](../.agents/skills/shadcn/SKILL.md) | 프로젝트 | 프로젝트에 맞는 shadcn 구성 요소를 찾아 추가·조합하고 문제를 고친다. |
| [design-shotgun](../.agents/skills/design-shotgun/SKILL.md) | 프로젝트 | 서로 다른 화면 시안을 비교해 피드백을 받고 디자인 방향을 고른다. |
| [design-html](../.agents/skills/design-html/SKILL.md) | 프로젝트 | 선택한 디자인을 구현 가능한 HTML과 CSS로 구체화한다. |
| [design-taste-frontend](../.agents/skills/design-taste-frontend/SKILL.md) | 프로젝트 | 브랜드의 사진, 문구, 글꼴과 배치를 정해 제품이나 회사를 소개하는 웹사이트를 만든다. |
| `hallmark` | 전역 공용 | 방문자가 해야 할 행동을 중심으로 새 웹페이지의 구조와 테마를 설계한다. |
| [impeccable](../.agents/skills/impeccable/SKILL.md) | 프로젝트 · 프로젝트 Claude | 기존 화면에서 가독성·배치·문구·상태를 점검하고 개선 결과를 비교한다. |
| [web-design-engineer](../.agents/skills/web-design-engineer/SKILL.md) | 프로젝트 | HTML·CSS·JavaScript로 화면, 대시보드, 시제품이나 웹 슬라이드를 구현한다. |
| [web-design-guidelines](../.agents/skills/web-design-guidelines/SKILL.md) | 프로젝트 | Vercel의 웹 인터페이스 지침에 따라 화면 코드의 사용성과 접근성을 검토한다. |
| [accessibility-engineering](../.agents/skills/accessibility-engineering/SKILL.md) | 프로젝트 | 기존 페이지의 접근성 문제를 찾고 키보드·보조기술로 수정 결과를 확인한다. |
| [web-artifacts-builder](../.agents/skills/web-artifacts-builder/SKILL.md) | 프로젝트 · 전역 공용 | 여러 구성 요소로 이루어진 대화형 HTML 결과물을 만든다. |
| [vercel-composition-patterns](../.agents/skills/vercel-composition-patterns/SKILL.md) | 프로젝트 | 옵션이 늘어난 React 구성 요소를 조합하기 쉬운 구조로 바꾼다. |
| [vercel-react-best-practices](../.agents/skills/vercel-react-best-practices/SKILL.md) | 프로젝트 | React와 Next.js 화면의 데이터 로딩 및 렌더링 성능을 점검한다. |
| [vercel-react-native-skills](../.agents/skills/vercel-react-native-skills/SKILL.md) | 프로젝트 | React Native·Expo 앱의 목록, 애니메이션과 구성 요소 구현을 검토한다. |
| [vercel-react-view-transitions](../.agents/skills/vercel-react-view-transitions/SKILL.md) | 프로젝트 | React 화면 전환에 View Transition을 적용한다. |
| [deploy-to-vercel](../.agents/skills/deploy-to-vercel/SKILL.md) | 프로젝트 | 앱이나 웹사이트를 Vercel에 배포하는 절차를 진행한다. |
| [vercel-cli-with-tokens](../.agents/skills/vercel-cli-with-tokens/SKILL.md) | 프로젝트 | 토큰 인증을 사용하는 Vercel CLI 작업과 배포를 다룬다. |
| [vercel-optimize](../.agents/skills/vercel-optimize/SKILL.md) | 프로젝트 | 배포된 Vercel 프로젝트의 비용과 성능을 조사한다. |

<a id="research"></a>

### 조사·도식·연구 재현 (21)

| Skill | 설치 위치 | 언제 쓰는가 |
|---|---|---|
| [research](../.agents/skills/research/SKILL.md) | 프로젝트 · 전역 공용 | 질문에 맞는 일차 자료를 찾아 조사 결과와 근거를 Markdown으로 남긴다. |
| `find-docs` | 전역 공용 | 라이브러리나 개발 도구의 최신 공식 문서와 코드 예시를 찾는다. |
| [kb-retriever](../.agents/skills/kb-retriever/SKILL.md) | 프로젝트 · 프로젝트 Claude | 로컬 문서·PDF·표에서 질문에 필요한 내용을 찾아 근거를 붙인다. |
| `archify` | 전역 공용 · 전역 Claude | 코드의 구조, 호출 순서, 데이터 흐름을 조사해 설명 가능한 다이어그램으로 만든다. |
| `archify-pr` | 전역 공용 · 전역 Claude | 브랜치나 PR에서 달라진 동작을 다이어그램으로 설명한다. |
| [diagram](../.agents/skills/diagram/SKILL.md) | 프로젝트 | 글이나 Mermaid에서 편집 가능한 Excalidraw 파일과 렌더링 결과를 만든다. |
| [diagram-design](../.agents/skills/diagram-design/SKILL.md) | 프로젝트 | 설명하려는 관계에 맞춰 흐름도·순서도·구조도를 골라 HTML 또는 SVG로 표현한다. |
| [excalidraw-diagram](../.agents/skills/excalidraw-diagram/SKILL.md) | 프로젝트 | Excalidraw에서 편집할 수 있는 관계도와 구조도를 만든다. |
| `flowchart-creator` | 전역 Codex · 전역 Claude | 결정 분기나 역할별 흐름을 브라우저에서 읽을 수 있는 HTML 순서도로 만든다. |
| `reverse-engineer-anything` | 전역 공용 | 프로그램 배포물이나 기존 시스템이 어떻게 동작하는지 구조와 근거를 조사한다. |
| [ai-research-explore](../.agents/skills/ai-research-explore/SKILL.md) | 프로젝트 | 딥러닝 연구 후보의 가정과 실험 범위를 정해 탐색한다. |
| [ai-research-reproduction](../.agents/skills/ai-research-reproduction/SKILL.md) | 프로젝트 | 연구 저장소의 README를 출발점으로 실행 조건과 최소 재현 결과를 확인한다. |
| [analyze-project](../.agents/skills/analyze-project/SKILL.md) | 프로젝트 | 딥러닝 연구 저장소를 읽고 구조, 실행 경로, 확인한 근거를 정리한다. |
| [repo-intake-and-plan](../.agents/skills/repo-intake-and-plan/SKILL.md) | 프로젝트 | 연구 저장소의 README와 파일을 점검해 재현에 필요한 준비와 순서를 정한다. |
| [env-and-assets-bootstrap](../.agents/skills/env-and-assets-bootstrap/SKILL.md) | 프로젝트 | 재현 실험에 필요한 환경, 데이터, 모델 파일을 준비한다. |
| [minimal-run-and-audit](../.agents/skills/minimal-run-and-audit/SKILL.md) | 프로젝트 | 문서화된 최소 실험의 실행 결과와 재현 근거를 기록한다. |
| [paper-context-resolver](../.agents/skills/paper-context-resolver/SKILL.md) | 프로젝트 | 저장소만으로 풀리지 않는 특정 질문을 논문 자료와 대조한다. |
| [safe-debug](../.agents/skills/safe-debug/SKILL.md) | 프로젝트 | 연구 실행의 오류 로그나 메모리 부족 증상을 바탕으로 원인을 좁힌다. |
| [run-train](../.agents/skills/run-train/SKILL.md) | 프로젝트 | 연구 저장소에서 선택한 학습 작업을 정해진 조건에 따라 실행한다. |
| [explore-code](../.agents/skills/explore-code/SKILL.md) | 프로젝트 | 연구 아이디어를 작은 코드 변경으로 구현하고 추적할 근거를 남긴다. |
| [explore-run](../.agents/skills/explore-run/SKILL.md) | 프로젝트 | 범위를 제한한 실험을 실행해 다음 연구 결정을 위한 결과를 수집한다. |

<a id="media"></a>

### 영상·시각 자료 (18)

| Skill | 설치 위치 | 언제 쓰는가 |
|---|---|---|
| [hyperframes](../.agents/skills/hyperframes/SKILL.md) | 프로젝트 | HTML 기반 장면과 타임라인으로 설명 영상이나 제품 영상을 만든다. |
| [hyperframes-cli](../.agents/skills/hyperframes-cli/SKILL.md) | 프로젝트 | HyperFrames 프로젝트 생성·미리보기·검사·렌더링을 CLI로 진행한다. |
| [hyperframes-registry](../.agents/skills/hyperframes-registry/SKILL.md) | 프로젝트 | 영상에 쓸 전환·제목·오버레이 등 편집 가능한 구성 요소를 고른다. |
| [media-use](../.agents/skills/media-use/SKILL.md) | 프로젝트 | 영상 장면에 쓸 이미지·아이콘·음성·효과음 등 미디어를 준비한다. |
| [figma](../.agents/skills/figma/SKILL.md) | 프로젝트 | Figma 자산·스타일·스토리보드를 HyperFrames 영상 장면에 반영한다. |
| [remotion-to-hyperframes](../.agents/skills/remotion-to-hyperframes/SKILL.md) | 프로젝트 | 기존 Remotion 등의 영상 프로젝트를 HyperFrames로 옮기고 원본과 비교한다. |
| [reverse-any-video](../.agents/skills/reverse-any-video/SKILL.md) | 프로젝트 | 참고 영상의 장면과 타이밍을 분석해 편집 가능한 HyperFrames 프로젝트로 재구성한다. |
| [style-sampling](../.agents/skills/style-sampling/SKILL.md) | 프로젝트 | 참고 영상의 반복되는 스타일을 분석해 같은 형식의 새 에피소드를 기획한다. |
| [slideshow](../.agents/skills/slideshow/SKILL.md) | 프로젝트 | 발표자 메모와 단계별 표시가 있는 HyperFrames 슬라이드쇼를 만든다. |
| [motion-showreel](../.agents/skills/motion-showreel/SKILL.md) | 프로젝트 | 코드로 텍스트·도형·UI 애니메이션을 만들고 MP4와 편집 원본을 제공한다. |
| [web-video-presentation](../.agents/skills/web-video-presentation/SKILL.md) | 프로젝트 | 글이나 대본을 클릭해서 진행하는 웹 프레젠테이션으로 구성한다. |
| [gpt-image-2](../.agents/skills/gpt-image-2/SKILL.md) | 프로젝트 · 전역 공용 | GPT Image 2용 프롬프트를 작성해 이미지를 생성하거나 편집한다. |
| `imagegen` | Codex 기본 | 사진·삽화·텍스처 등 생성이나 편집이 필요한 래스터 이미지를 다룬다. |
| `algorithmic-art` | 전역 공용 | 시드와 조절값을 이용해 p5.js 기반 생성형 아트를 만든다. |
| `canvas-design` | 전역 공용 | 포스터나 인쇄물 형태의 시각 작품을 PNG 또는 PDF로 만든다. |
| `brand-guidelines` | 전역 공용 | Anthropic 브랜드의 색상과 글꼴을 자료에 적용한다. |
| `theme-factory` | 전역 공용 | 문서·슬라이드·웹페이지에 맞는 테마를 골라 적용한다. |
| `slack-gif-creator` | 전역 공용 | Slack에 올릴 수 있는 크기와 형식의 짧은 애니메이션 GIF를 만든다. |

<a id="writing"></a>

### 문서·업무·학습 (22)

| Skill | 설치 위치 | 언제 쓰는가 |
|---|---|---|
| [beautiful-article](../.agents/skills/beautiful-article/SKILL.md) | 프로젝트 | 원자료를 편집해 오프라인에서도 읽을 수 있는 HTML 기사로 만든다. |
| `ds-report-html` | 전역 Codex | 업무 자료와 독자에 맞춰 독립 실행형 한국어 HTML 보고서를 만든다. |
| `doc-coauthoring` | 전역 공용 | 문서 목적과 독자를 정하고 초안 작성·수정·독자 검토를 진행한다. |
| [documentation-and-adrs](../.agents/skills/documentation-and-adrs/SKILL.md) | 프로젝트 | 설계 결정과 이유를 기록하고 문서가 구현과 달라진 부분을 찾는다. |
| `docx` | 전역 공용 | Word 문서와 서식 파일의 내용을 읽고 작성·편집한다. |
| `pdf` | 전역 공용 | PDF의 텍스트와 표를 읽고 문서를 결합·가공한다. |
| `pptx` | 전역 공용 | 발표 자료의 슬라이드, 레이아웃, 내용을 만들거나 수정한다. |
| `xlsx` | 전역 공용 | 통합 문서의 표, 수식, 서식을 작성하거나 수정한다. |
| `internal-comms` | 전역 공용 | 업데이트, 공지, 보고 등 조직에서 사용하는 형식의 글을 작성한다. |
| `lessie-email` | 전역 공용 · 전역 Claude | 연결된 메일 서비스를 통해 업무 메일을 관리한다. |
| `people-search` | 전역 공용 · 전역 Claude | 업무상 필요한 전문가나 회사를 검색하고 후보 정보를 정리한다. |
| [writing-fragments](../.agents/skills/writing-fragments/SKILL.md) | 프로젝트 · 전역 공용 | 글을 구조화하기 전에 쓸 만한 사례·문장·단서를 모은다. |
| [writing-beats](../.agents/skills/writing-beats/SKILL.md) | 프로젝트 · 전역 공용 | 독자가 내용을 이해할 순서대로 글의 주요 지점을 배열한다. |
| [writing-shape](../.agents/skills/writing-shape/SKILL.md) | 프로젝트 · 전역 공용 | 모아 둔 소재를 문단 단위로 구성해 한 편의 글로 다듬는다. |
| [writing-guidelines](../.agents/skills/writing-guidelines/SKILL.md) | 프로젝트 | 문서나 안내 문구가 글쓰기 지침에 맞는지 검토한다. |
| [writing-for-agents](../.agents/skills/writing-for-agents/SKILL.md) | 프로젝트 · 전역 공용 | SKILL.md나 AGENTS.md처럼 Agent가 읽을 지침을 작성한다. |
| [teach](../.agents/skills/teach/SKILL.md) | 프로젝트 · 전역 공용 | 작업공간 안에서 사용자가 개념이나 작업 방법을 익히도록 가르친다. |
| [scaffold-exercises](../.agents/skills/scaffold-exercises/SKILL.md) | 프로젝트 · 전역 공용 | 문제·풀이·해설을 갖춘 실습용 디렉터리를 만든다. |
| `academy-guide` | 전역 공용 | Claude 제품 사용 질문에 맞는 학습 자료와 강좌를 찾는다. |
| `discernment-nudge` | 전역 공용 | 결과물을 사용하기 전에 판단이 필요한 지점을 짧게 짚어 준다. |
| [wait-what](../.agents/skills/wait-what/SKILL.md) | 프로젝트 · 전역 공용 | 이전 설명이 전달되지 않았을 때 전제를 풀어 다시 설명한다. |
| [wizard](../.agents/skills/wizard/SKILL.md) | 프로젝트 · 전역 공용 | 사람이 직접 진행해야 하는 설정 단계를 대화형 셸 마법사로 만든다. |

<a id="host-setup"></a>

### Skill·호스트 설정 (10)

| Skill | 설치 위치 | 언제 쓰는가 |
|---|---|---|
| [find-skills](../.agents/skills/find-skills/SKILL.md) | 프로젝트 · 전역 공용 | 하고 싶은 작업에 맞는 공개 Skill 후보를 찾아 설치 여부를 판단한다. |
| [using-agent-skills](../.agents/skills/using-agent-skills/SKILL.md) | 프로젝트 | 현재 작업에 맞는 Addy Osmani 모음의 Skill을 찾아 선택한다. |
| [using-superpowers](../.agents/skills/using-superpowers/SKILL.md) | 프로젝트 · 프로젝트 Claude | 작업 초기에 적용할 Superpowers Skill과 진행 방식을 고른다. |
| `skill-creator` | 전역 공용 · Codex 기본 | 새 Skill의 구조와 지침을 작성한다. 설치 위치에 따라 평가·개선 또는 Codex 패키지 검증을 다룬다. |
| `skill-installer` | Codex 기본 | Codex용 Skill 목록을 확인하고 선택한 패키지를 설치한다. |
| [writing-skills](../.agents/skills/writing-skills/SKILL.md) | 프로젝트 · 프로젝트 Claude | 새 Skill 지침을 작성하거나 기존 동작이 기대대로 나오는지 검증한다. |
| `template-skill` | 전역 공용 | 새 Skill의 이름, 설명, 본문을 채워 넣는 기본 템플릿이다. |
| [setup-matt-pocock-skills](../.agents/skills/setup-matt-pocock-skills/SKILL.md) | 프로젝트 · 전역 공용 | Matt Pocock 개발 Skill에 맞춰 이슈 추적기, 분류 이름, 도메인 문서 위치를 정한다. |
| `openai-docs` | Codex 기본 | OpenAI 제품 사용이나 API 첫 도입에 필요한 공식 자료를 찾는다. |
| `create-statusline` | Codex 기본 | Codex CLI에 표시할 사용자 지정 상태 줄을 구성한다. |
