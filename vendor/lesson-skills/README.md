# 실습에 동봉하는 원본 Skill

이 폴더에는 실습 사본과 Agent ZIP에 함께 넣을 Skill 배포본을 보관한다.

| Skill | 배포본 | 함께 보관하는 파일 |
| --- | --- | --- |
| `find-docs` | Upstash Context7, 커밋 `e8d84b8ebcc82866703f7ea86a61c7261dbc07d4` | Skill 본문과 저장소의 MIT 라이선스 |
| `internal-comms` | 사용자 전역에 설치된 Anthropic Skill. `SKILL.md` SHA-256은 `c5c061ab25b33fab2358a9be53a5cc0d528ec7c3e8a29285a041ffc95d0d8947` | 원본 `SKILL.md`, 공지 작성 예시 4개, Apache 2.0 `LICENSE.txt` |
| `ruflo-review-coordinator` | Studio용 검토팀 조율 지침. [Ruflo의 swarm-init 고정 원본](https://github.com/ruvnet/ruflo/blob/e332689b8c04fc63989d82124298e6cf3d71ee76/plugins/ruflo-swarm/skills/swarm-init/SKILL.md)을 참고했다. | 실행 지침 `SKILL.md`, 비교용 원문 `references/upstream-swarm-init.md`, 원 저장소의 MIT 라이선스 |
| `webhook-handler-patterns` | Hookdeck Webhook Skills, 커밋 `ac7294970071541ff6c3a59bb36cda9ac734075c` | Skill 본문, 참고 문서, 저장소의 MIT 라이선스 |
| `skill-creator` | 설치된 Codex 시스템 Skill의 사본. `SKILL.md` SHA-256은 `cccd291077ec57c6f50ca6529f0f3fb93212da09473effb2fcec808e81b21288` | 본문, 에이전트 설정, 아이콘, 참고 문서, Python 스크립트와 라이선스 |

`test-driven-development`, `frontend-design`, `web-artifacts-builder`는 프로젝트에 설치한 원본을 사용한다. `test-driven-development`에는 지침이 참조하는 `references/shared/testing-patterns.md`를 같은 경로에 넣고, Agent Skills의 MIT 라이선스는 `LICENSE`로 동봉한다. [Agent Skills의 고정 커밋 라이선스](https://github.com/addyosmani/agent-skills/blob/e997ac5b9a74eab332d5e9793bb38a38c8cfdd74/LICENSE)

구매 결재 실습의 `api-and-interface-design`과 `documentation-and-adrs`도 같은 커밋에서 설치한 원본이다. 각각 프로젝트의 `SKILL.md`와 Agent Skills의 MIT `LICENSE`를 동봉한다. [설치 출처 잠금 파일](../../skills-lock.json)

사내 교육 공지 실습의 `interview-me`는 같은 커밋에서 설치한 원본 `SKILL.md`와 Agent Skills의 MIT `LICENSE`를 사용한다. 실습 화면의 **일반 공지 작성 지침**은 `internal-comms`의 `examples/general-comms.md`를 참고한 한국어 안내다.

웨이퍼 계측 실습에는 같은 Agent Skills 커밋의 `debugging-and-error-recovery`, `observability-and-instrumentation`, `planning-and-task-breakdown`과 해당 MIT 라이선스를 넣는다. 측정 기록 설계와 작업 계획 Skill에는 각각 `references/shared/observability-checklist.md`, `references/shared/definition-of-done.md`가 포함된다. `verification-before-completion`은 Superpowers 커밋 `22f0b463e7a5e579904dd6211a520321035526f7`의 프로젝트 설치본과 MIT 라이선스를 사용한다. [설치 출처 잠금 파일](../../skills-lock.json)

Windows에서 Git이 줄바꿈을 바꾼 경우에도 Bash 스크립트 두 개는 저장소 원문의 LF로 보관하고 Git blob 해시를 시험한다. 작업실은 실습에 배정한 지침을 읽고, 패키지의 스크립트와 부속 파일은 개발 환경에서 사용할 수 있도록 보존한다.

경영 보고·발표 실습은 Agent Skills에서 설치한 `idea-refine`으로 개선안을 비교한다. 작업실과 Agent ZIP에는 원본 지침, 사례, 검토 기준, 사고 도구를 설명하는 문서, 선택적으로 사용할 셸 스크립트와 MIT 라이선스를 담는다. [설치 출처 잠금 파일](../../skills-lock.json)
