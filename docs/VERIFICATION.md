# Windows 인수 검증 기록

## 흐름무늬 포스터 제작기 · 2026-12-07

기존 예제 ZIP 16개의 파일 목록과 Skill 원문, 저장소의 실습 정의에서 `algorithmic-art` 연결을 찾지 못했다. 기존 자료에는 설치 목록과 외부 Skill 가이드의 소개가 있었다. 새 예제는 원본 Skill과 라이선스를 동봉하고, 시드가 있는 흐름장과 선 밀도·굽이·색 조합을 바꿀 수 있는 포스터 HTML을 만든다. [예제 안내](../examples/flow-poster/README.md) · [동봉 Skill 검사](../tests/project-template-skills.test.ts)

Windows Chrome의 1,280px·1,440px 창과 640px·720px 분할 창에서 HTML 파일을 오프라인으로 열고 키보드로 조작했다. 시드를 바꾸고 원래 값으로 돌렸을 때 1,200 × 900 캔버스의 픽셀이 일치했고, 바꾼 설정이 화면에 반영되고 PNG가 저장됐다. 같은 빌드의 작업실에서 카탈로그 미리보기, 웹 데모 주소와 ZIP 다운로드를 대조했다. [포스터 시험](../tests/flow-poster-browser.ts) · [카탈로그 시험](../tests/equipment-inspection-recovery-catalog-browser.ts)

추출한 ZIP의 Skill 훅을 시험 입력으로 호출해 기본 설정과 사용자 설정을 Python 실행기가 실제 결과 ZIP으로 만드는지 확인했다. 잘못된 설정은 실패하며 기존 결과를 보존했다. OpenCode 실제 모델 연결은 시험하지 않았다. 프로덕션 빌드, 동봉 Skill 시험 4개와 Astryx 빌드 검사가 통과했다.

## 예제 템플릿과 예제 프로젝트 분리 · 2026-12-07

Windows Chrome의 1,280px·1,440px 창과 640px·720px 분할 창에서 **예제 → 예제 프로젝트**를 열었다. 키보드로 프로젝트를 선택해 목록 오른쪽 또는 아래의 미리보기를 확인했다. 프로젝트 16개의 미리보기와 명령을 대조하고, 내려받은 ZIP을 각각 배포 파일과 바이트 단위로 비교했다. **예제 템플릿**에서 적용한 실습 필터가 **예제 프로젝트**에는 적용되지 않았으며, 브라우저 뒤로 가기로 돌아오면 실습 필터가 복원됐다. 앞으로 가기와 새로고침으로도 새 메뉴를 열 수 있었다. [카탈로그 브라우저 시험](../tests/equipment-inspection-recovery-catalog-browser.ts)

자동 테스트 686개, 타입 검사, 격리 프로덕션 빌드가 통과했다. Astryx는 빌드의 CSS에서 Core 스타일을 확인했으며 실패 0건이었다. 가이드와 홈 실습 브라우저 시험도 통과했다. 전체 브라우저 스모크는 게시 버전 실습 사본의 안내에서 ‘첫 버전’ 문구를 찾지 못해 중단됐다. 해당 스모크의 메뉴 순서, 키보드 포커스, 가이드 복귀 시나리오를 따로 실행해 통과했다. [가이드 브라우저 시험](../tests/workflow-guide-browser.ts) · [홈 실습 브라우저 시험](../tests/home-lesson-browser.ts) · [작업실 스모크](../tests/browser-smoke.ts)

## SHAP 방식으로 예상 배송 시간을 올리고 내린 항목 확인하기 · 2026-12-07

Windows x64 Python 3.13에서 동봉 SHAP 0.54.1과 scikit-learn 1.9.1을 패키지 인덱스 없이 설치했다. 학습 주문 40건과 평가 주문 4건이 서로 겹치지 않는지 확인했다. 샘플 `A-017`은 기준 35분에 거리 −5분, 대기 주문 +10분을 더해 40분으로 예측했다. 실제 43분과의 절대오차는 3분, 평가 주문 전체의 평균 절대오차는 2.5분이다. 네 CLI 시험에서 학습 데이터 기준 유지, 평가 실제값의 검증 단계 사용, 원본 행 번호, 주문 ID 충돌과 변경된 산출물 검출을 확인했다. [실행 안내](../examples/delivery-time-shap/README.md) · [CLI 시험](../examples/delivery-time-shap/tests/test_cli.py)

실제 결과로 카탈로그 미리보기를 생성했다. 배포 ZIP과 추출한 동봉 파일로 다시 만든 ZIP의 SHA-256이 같았다. 기본 작업실을 갱신한 뒤 다운로드 응답이 배포 파일과 일치하는지 확인했다. 프로덕션 빌드와 동봉 Skill 검사 4개가 통과했다. [미리보기](../public/project-previews/delivery-time-shap.png) · [동봉 Skill 검사](../tests/project-template-skills.test.ts)

Windows 데스크톱 브라우저에서 1,280px·1,440px 창의 키보드 선택, 미리보기, 설명, 공식 문서 링크와 ZIP 다운로드를 확인했다. 640px·720px 분할 창에서도 미리보기와 다운로드 링크를 확인했다. Astryx 검사에서 빌드에 Astryx 스타일이 포함됐음을 확인했다. [카탈로그 시험](../tests/equipment-inspection-recovery-catalog-browser.ts)

Windows OpenCode 1.19.6에서 PC 내부 모의 모델로 동봉 Skill 호출과 두 하위 Agent의 별도 세션을 확인했다. 첫 실행은 동봉 패키지로 Python 환경을 만들었다. 설명·검증 Agent가 같은 모델과 해시를 사용했고, 한글·공백·앰퍼샌드가 있는 CSV 경로도 처리했다. 기본 `qwen3:8b`의 실제 응답은 이 시험 범위에 포함하지 않았다. [네이티브 OpenCode 시험](../tests/delivery-time-shap-native.mjs)

## scikit-learn 방식으로 부품 불량 예측 모델 검증하기 · 2026-12-07

Windows x64 Python 3.13 환경에 배포 ZIP에 담긴 scikit-learn 1.9.1과 고정 의존성을 패키지 인덱스 없이 설치했다. 샘플 학습은 4개 제조 로트의 80건, 평가는 다른 2개 로트의 20건을 사용했다. 두 모델의 정확도는 18/20건(90%)이었다. 기준선은 불량 0/2건, 놓침 2건, 정상 오탐 0건을 기록했고 결정 트리는 불량 2/2건, 놓침 0건, 정상 오탐 2건을 기록했다. 평가 ZIP에서 원본 행과 부품별 두 예측을 대조했다. CLI 시험 5개에서 제조 로트·부품 중복, 변경된 후보, 원본 행과 입력 보존을 확인했다. [실행 안내](../examples/part-defect-eval/README.md) · [CLI 시험](../examples/part-defect-eval/tests/test_cli.py)

위 결과 ZIP의 지표로 카탈로그 미리보기를 생성했다. Windows Chrome 1,280px·1,440px에서 키보드 선택, 비교 수치, ZIP 다운로드를 확인했고 640px·720px 분할 창에서 다운로드 링크를 확인했다. 프로덕션 빌드와 Astryx 검사도 통과했다. [미리보기](../public/project-previews/part-defect-eval.png) · [카탈로그 시험](../tests/equipment-inspection-recovery-catalog-browser.ts)

Windows OpenCode 1.19.6의 별도 프로필에 해당 버전의 준비된 SDK를 두고 PC 내부 모의 모델을 연결했다. 최종 배포 ZIP에서 동봉 Skill을 읽고 서로 다른 학습·평가 하위 세션을 순서대로 호출했다. 첫 실행에서 Python 환경을 오프라인으로 준비했고, 평가가 학습 모델과 같은 SHA-256을 받아 샘플 지표가 담긴 결과 ZIP을 만들었다. 한글·공백·앰퍼샌드가 있는 사용자 CSV 두 파일도 같은 흐름으로 처리했다. 모의 모델에 사용자 파일명이나 행 내용이 전달되지 않았고, 지정 도구 선택을 지원하지 않는 응답에서도 두 하위 Agent 호출을 확인했다. [네이티브 OpenCode 시험](../tests/part-defect-eval-native.mjs)

## 로컬 OpenCode 예제 공유 Agent 8개 · 2026-12-07

DVC를 포함한 예제 8개를 로컬 작업실의 기존 게시 계정에 각각 **모두에게 공개** 1판으로 게시했다. 공유 목록에서 사용할 수 있는 공개 Agent가 116개에서 124개로 늘어났다. 격리된 작업실에서 게시를 다시 실행해 같은 Agent ID와 판을 반환하는지 확인했다. [게시 명령](../scripts/publish-local-opencode-agents.ts)

Windows Chrome의 별도 계정으로 8개 공개 행을 확인하고, **Agent 사용**을 키보드로 눌러 사용법을 열었다. 8개 다운로드는 배포 ZIP과 바이트 단위로 같았다. DVC 직접 공유 주소에서 1,280px·1,440px과 640px·720px 분할 창을 확인했다. 기본 작업실을 새 빌드로 재시작한 뒤에도 실제 주소에서 ZIP 8개가 배포 파일과 일치했다. 동봉 Skill 검사 2개와 DVC CLI 시험 7개가 통과했다. [공유 브라우저 시험](../tests/local-opencode-shared-agents-browser.ts)

DVC 공유 사용법에 DVC·데이터 판본·파일 해시 설명과 지점별 비교표를 추가해 같은 공유 주소에 **모두에게 공개** 2판을 게시했다. Windows Chrome에서 1,280px·1,440px과 640px·720px 분할 창으로 표 머리글, 서울의 151개와 140개, 합계 251개와 240개 및 ZIP 다운로드를 확인했다. 게시 명령 재실행에서 같은 Agent ID와 2판을 확인했다. [공유 사용법](../src/domain/local-opencode-examples.ts) · [공유 브라우저 시험](../tests/local-opencode-shared-agents-browser.ts)

DuckDB·NetworkX를 포함한 나머지 일곱 Agent의 사용법에 동봉 샘플의 입력 파일, 결과표와 산출물 안내를 넣고 기존 공유 주소에 모두에게 공개 2판으로 게시했다. Windows Chrome에서 일곱 표와 여덟 ZIP 다운로드를 확인했고, DuckDB와 NetworkX 표는 640px·720px 분할 창에서도 확인했다. 일곱 예제의 로컬 CLI 시험 33개와 TypeScript 검사가 통과했다. [공유 사용법](../src/domain/local-opencode-examples.ts) · [공유 브라우저 시험](../tests/local-opencode-shared-agents-browser.ts)

## DVC 방식으로 주간 보고서에 쓴 데이터 판본 보관하고 집계 재현하기 · 2026-12-07

배포 ZIP을 Windows의 새 폴더에 풀어 샘플을 보관했다. 지정 주간에 서울 140개, 부산 100개로 합계 240개를 기록했고, 작업 CSV의 12월 2일 서울 수량을 40개에서 51개로 바꿔 새로 보관하면 251개가 나왔다. 이전 판본을 다시 실행하자 원본·규칙·당시 결과의 SHA-256이 일치했고, 재계산 결과표가 당시 결과표와 바이트 단위로 일치해 240개가 재현됐다. 판본 ZIP의 바이트는 재현 후에도 같았다. [샘플 CSV](../examples/report-snapshot/sample-week.csv) · [재현 미리보기](../public/project-previews/report-snapshot.png)

Python CLI 시험 7개에서 원본 해시 불일치, 해시를 맞췄어도 재계산 결과가 다른 경우, 미지원 계산 버전, 중복 ZIP 항목, 출력 경로 충돌이 성공으로 표시되지 않는 것을 확인했다. 추출한 배포본을 다시 묶은 ZIP은 원래 배포본과 바이트 단위로 같았다. 배포 설정에는 외부 MCP와 외부 Skill 경로가 없다. [CLI 시험](../examples/report-snapshot/tests/test_cli.py) · [동봉 Skill 시험](../tests/project-template-skills.test.ts)

Windows OpenCode 1.19.6의 별도 프로필에서 PC 내부 모의 모델을 연결해 동봉 Skill을 호출했다. 기본 샘플 보관과 한글·공백·앰퍼샌드가 있는 경로의 CSV 및 규칙 보관, 이전 판본 ZIP 재현을 확인했다. 작업 CSV를 바꾼 뒤에도 기존 판본을 통해 240개가 나왔고, 해당 결과에서 만든 미리보기는 공개 파일과 바이트 단위로 같았다. 해시 불일치와 재계산 결과 불일치는 각각 별도로 표시됐고 두 경우 모두 재현에 실패했다. 기본 로컬 모델의 추론은 검증 범위에 포함하지 않았다.

Windows Chrome 1,280px·1,440px 창에서 키보드 선택, 미리보기, 실행 명령과 최종 ZIP 다운로드를 확인했다. 640px·720px 분할 창에서도 다운로드 링크가 표시됐다. Studio 자동 시험 684개, 프로덕션 빌드와 Astryx 검사가 통과했다. [카탈로그 시험](../tests/equipment-inspection-recovery-catalog-browser.ts)

DVC를 포함한 제목과 설명을 추가한 뒤 Windows Chrome에서 새 제목, 251개와 240개가 나오는 과정, 해시 설명, 공식 문서 링크와 갱신한 ZIP 다운로드를 확인했다. 배포 ZIP 안의 설명서와 동봉 Skill 제목을 대조했고 ZIP 시험 2개와 Python CLI 시험 7개가 통과했다. [ZIP 설명서](../examples/report-snapshot/README.md) · [동봉 Skill 시험](../tests/project-template-skills.test.ts)

데이터 판본과 해시 설명을 보완한 뒤 Windows Chrome 1,280px·1,440px에서 두 계산식과 해시 대조 설명을 확인했다. 640px·720px 분할 창에서 이전 판본의 계산식과 다운로드 링크를 확인했다. 내려받은 ZIP은 배포 파일과 일치했고, 동봉 설명서에는 서울·부산 수량과 합계의 비교표가 들어 있었다. [ZIP 설명서](../examples/report-snapshot/README.md) · [카탈로그 시험](../tests/equipment-inspection-recovery-catalog-browser.ts)

## DuckDB 방식으로 발주·입고를 맞춰 미입고 수량 찾기 · 2026-12-07

동봉 샘플을 실행해 `PO-1001 / 01`의 발주 10개와 분할 입고 6개·2개를 대조했다. 결과는 미입고 2개, 발주 CSV 2행, 입고 CSV 2행·3행이었다. `PO-1001 / 02`는 미입고 5개, `PO-1002 / 01`은 초과 입고 2개였다. 연결할 발주 기록이 없는 입고는 입고 CSV 5행과 함께 검토표에 저장됐다. 카탈로그 미리보기는 이 결과의 CSV로 만들었고 OpenCode 실행 결과로 재생성한 이미지와 바이트 단위로 일치했다. [샘플 미리보기](../public/project-previews/receipt-reconcile.png)

Windows OpenCode 1.19.6에서 PC 내부 모의 모델을 사용해 ZIP에 동봉된 Skill을 실제로 호출했다. 샘플과 한글·공백·앰퍼샌드 경로에 저장한 별도 발주·입고 CSV에서 Agent의 수량 및 원본 행이 결과표와 일치했고, 두 입력 파일의 바이트가 보존됐다. 기본 로컬 모델의 추론은 검증 범위에 포함하지 않았다. 추출본으로 재생성한 배포 ZIP은 원래 ZIP과 바이트 단위로 같았고, 외부 MCP나 외부 Skill 경로 설정이 없었다. [동봉 Skill 시험](../tests/project-template-skills.test.ts)

Python CLI 시험 7개에서 두 파일의 원본 행 범위, 분할 입고, 동일 입고 중복 제외, 상충 기록 보류, 잘못된 수량과 인코딩을 확인했다. Studio 자동 시험 684개, 프로덕션 빌드와 Astryx 검사가 통과했다. Windows Chrome 1,280px·1,440px 및 640px·720px 분할 창에서 카탈로그 선택, 미리보기와 최종 ZIP 다운로드를 확인했다. [CLI 시험](../examples/receipt-reconcile/tests/test_cli.py) · [카탈로그 시험](../tests/equipment-inspection-recovery-catalog-browser.ts)

DuckDB 안내 개정에서는 로컬 CSV 읽기, 항목별 합산과 표 연결을 공식 문서와 대조했다. 카탈로그·동봉 설명서·미리보기에서 발주번호와 발주항목번호를 연결 기준으로 안내하고, 6개와 2개의 분할 입고 및 별도 항목의 초과 입고를 샘플과 대조했다. 최종 ZIP에서 실행한 결과는 기존 OpenCode 시험의 결과 ZIP과 바이트 단위로 일치했다. Windows Chrome에서 새 제목, 두 계산 예시, 미리보기와 최종 ZIP 다운로드를 확인했다. [동봉 설명서](../examples/receipt-reconcile/README.md) · [DuckDB 공식 로컬 파일 안내](https://duckdb.org/docs/2.0/quickstart)

두 CSV 연결 설명을 보강한 뒤, 발주 CSV 2행과 입고 CSV 2행·3행의 `PO-1001 / 01`을 연결해 `6 + 2 = 8`, `10 − 8 = 2`를 보여 주는지 확인했다. Windows Chrome에서 카탈로그 설명과 최종 ZIP 다운로드를 검증했다. 동봉 설명서의 세 행을 샘플 원본과 대조했고, 새 ZIP에서 다시 실행한 샘플 결과는 기존 결과와 바이트 단위로 일치했다. [동봉 설명서](../examples/receipt-reconcile/README.md#두-csv를-어떻게-연결하나요) · [미리보기](../public/project-previews/receipt-reconcile.png)

## NetworkX 방식으로 부품 공급 중단 영향 찾기 · 2026-12-07

배포 ZIP을 Windows의 새 폴더에 풀고 동봉 샘플을 실행했다. 배터리 셀 `CELL-01`에서 휴대 조명은 직접 영향 1건으로 4행을, 휴대 센서는 간접 영향 1건으로 2행과 3행을 가리켰다. 결과 CSV를 읽어 카탈로그 미리보기를 그렸다. 배포본에서 다시 만든 ZIP은 바이트 단위로 일치했고, 설정에 외부 MCP와 외부 Skill 경로가 없었다. [샘플 입력](../examples/supply-impact/sample-parts.csv) · [카탈로그 미리보기](../public/project-previews/supply-impact.png) · [동봉 Skill 시험](../tests/project-template-skills.test.ts)

Python CLI 시험 7개에서 대상 부품 변경, 최단 경로와 동률 순서, 중복 관계의 근거 보존, 여러 줄 CSV 레코드의 실제 줄 번호, 순환 관계의 결과 보류, 잘못된 부품 ID의 이전 결과 보존을 확인했다. [CLI 시험](../examples/supply-impact/tests/test_cli.py)

Windows OpenCode 1.19.6의 별도 프로필에서 이 PC의 모의 모델로 ZIP에 동봉된 Skill을 호출했다. 샘플과 한글·공백·앰퍼샌드가 있는 경로의 사용자 CSV가 각각 직접·간접 제품, 최단 경로와 원본 행을 Agent의 응답에 전달했다. 사용자 CSV의 원본 바이트가 유지됐다. 사용자의 로컬 추론 모델에 연결한 시험은 생략했다.

Windows Chrome의 1,280px·1,440px 창에서 키보드 선택, 명령, 미리보기와 배포 ZIP의 바이트 일치를 확인했다. 640px·720px 분할 창에서도 다운로드 링크에 접근할 수 있었다. Studio 자동 시험 684개, 프로덕션 빌드와 Astryx 검사가 통과했다. [카탈로그 시험](../tests/equipment-inspection-recovery-catalog-browser.ts)

NetworkX 안내 개정에서는 그래프의 연결 탐색과 연결 수 기준 최단 경로를 공식 문서와 대조했다. 카탈로그와 동봉 설명서에 적용 방법을 설명하고, 샘플 미리보기에 직접 영향 1단계와 간접 영향 2단계를 표시했다. 새 배포 ZIP에서 샘플을 실행한 결과는 기존 OpenCode 시험 결과와 바이트 단위로 일치했다. Windows Chrome에서 개정된 제목과 설명, 미리보기와 최종 ZIP 다운로드를 확인했다. [동봉 설명서](../examples/supply-impact/README.md) · [NetworkX 최단 경로 문서](https://networkx.org/documentation/stable/reference/algorithms/shortest_paths.html)

그래프 설명을 보강한 배포본에서는 배터리 셀에서 휴대 조명과 휴대 센서로 이어지는 두 경로를 카탈로그, 미리보기와 동봉 설명서에 대조했다. Windows Chrome에서 점·화살표의 설명, 두 경로와 원본 행 표시, 최단 경로 안내와 최종 ZIP 다운로드를 확인했다. 최종 ZIP에서 재실행한 샘플 결과가 기존 OpenCode 시험 결과와 바이트 단위로 일치했다. Astryx 재검사는 결과 반환이 지연되어 종료했다. [샘플 미리보기](../public/project-previews/supply-impact.png) · [동봉 설명서](../examples/supply-impact/README.md#배터리-셀로-그래프-읽기)

## 업무 지침을 Anki 복습 카드로 만들기 · 2026-12-06

Windows OpenCode 1.19.6의 별도 프로필에서 PC 내부 모의 모델을 연결하고 배포 ZIP의 동봉 Skill을 호출했다. `cards.tsv`의 답변 1건을 샘플 3행과 대조했다. 샘플 5행의 대체 승인 절차는 `evidence.tsv`에 **확인 필요** 1건으로 남았다. 한글·공백·앰퍼샌드가 있는 경로의 Markdown에서도 카드 답변에 원문 조건과 예외가 함께 들어가고 원본 파일이 보존됐다. 추출본을 다시 묶은 ZIP은 배포본과 바이트 단위로 일치했다. 카탈로그 미리보기는 동봉 샘플의 결과 TSV에서 만들었다. 기본 로컬 모델의 추론은 이번 검증에 포함되지 않았다. [샘플](../examples/guideline-flashcards/sample-guidelines.md) · [카탈로그 미리보기](../public/project-previews/guideline-flashcards.png)

Python CLI 시험 5개에서 원문 줄 번호·CRLF·인용부호 보존, 별도 절의 예외 포함, 근거가 부족하거나 후보가 누락된 항목, 외부 모델 주소 거부, 실행 실패 시 기존 결과 보존을 확인했다. 동봉 Skill 시험과 Studio 자동 시험 684개가 통과했다. 배포 ZIP에는 외부 MCP와 외부 Skill 경로 설정이 없다. [CLI 시험](../examples/guideline-flashcards/tests/test_cli.py) · [동봉 Skill 시험](../tests/project-template-skills.test.ts)

Windows Chrome의 1,280px·1,440px 창에서 새 항목을 키보드로 선택해 명령, 미리보기와 내려받은 ZIP의 바이트를 확인했다. 640px·720px 분할 창에서도 다운로드 링크에 접근할 수 있었다. 프로덕션 빌드와 Astryx 검사가 통과했다. [카탈로그 브라우저 시험](../tests/equipment-inspection-recovery-catalog-browser.ts)

Anki 안내 개정에서는 카탈로그 제목과 복습 방식 설명, 공식 가져오기 링크, 샘플 미리보기, 동봉 설명서를 대조했다. 샘플 UTF-8 TSV의 질문·답변 두 열과 안내에 적힌 탭 구분 및 노트 유형을 공식 매뉴얼에서 확인했다. 이 PC에 데스크톱 Anki 설치본이 없어 앱에서 직접 가져오는 시험은 생략했다. [동봉 설명서](../examples/guideline-flashcards/README.md) · [Anki 공식 가져오기 안내](https://docs.ankiweb.net/manual/importing/text-files)

카탈로그와 배포 ZIP의 설명서에서 Anki 복습 기능을 먼저 소개하고, 같은 기능을 업무 지침 예제로 실습하는 흐름을 확인했다. Windows Chrome의 1,280px·1,440px 창에서 새 설명과 다운로드 파일을 대조했다. 배포 ZIP 안의 설명서도 원본과 일치했다. [카탈로그](../src/ui/guide/ExampleProjects.tsx) · [동봉 설명서](../examples/guideline-flashcards/README.md)

## 이미지 무손실 최적화 · 2026-12-06

별도 Windows OpenCode 1.19.6 프로필에서 PC 내부 모의 모델로 ZIP에 동봉된 Skill을 호출했다. 실행기가 동봉 PNG의 저장 형식과 1,672×941 해상도, 픽셀 데이터를 보존하며 **2,043,733 → 1,792,661바이트(12.28% 절감)**로 줄였다. 이미 최적화한 `photo.jpg`는 **원본 유지**로 보고했다. 한글·공백·앰퍼샌드가 있는 경로의 JPEG는 동봉 실행기로 실제 최적화했다. 디코딩한 픽셀과 EXIF·ICC 보존을 포함한 Python 시험 세 개를 통과했다. 추출본으로 다시 만든 배포 ZIP은 바이트 단위로 일치했고 외부 MCP 설정과 외부 Skill 경로는 없었다. [실행 시험](../examples/image-lossless-optimize/tests/test_cli.py) · [JPEG 실행기 출처](../examples/image-lossless-optimize/bin/PROVENANCE.md)

카탈로그 미리보기는 위 Agent 실행의 `report.csv`, 동봉 원본, 결과 ZIP의 사본을 사용해 그렸다. 샘플 사진은 내장 ImageGen으로 생성했다. 그림 지시는 시안 왼쪽의 아이보리 화분과 베이지색 노트, 부드러운 일광의 정물 장면을 글자와 비교 화면 없이 한 장의 가로 사진으로 만드는 것이었다. PNG 샘플은 생성 사진의 이미지 데이터를 낮은 압축률로 저장한 학습용 사본이다. Windows Chrome의 1,280px·1,440px와 640px·720px 분할 창에서 미리보기, 키보드 선택과 ZIP 다운로드를 확인했다. Studio 자동 시험 684개, 프로덕션 빌드, Astryx 검사가 통과했다. [카탈로그 미리보기](../public/project-previews/image-lossless-optimize.png) · [미리보기 생성기](../scripts/render-image-lossless-preview.ps1) · [브라우저 시험](../tests/equipment-inspection-recovery-catalog-browser.ts)

## 대시보드에 넣기 전 주문 CSV 검수하기 · 2026-12-06

Windows에서 샘플 5건을 검사해 원본 2행과 4행의 중복 주문번호, 3행의 지점 누락, 5행의 잘못된 금액을 `report.html`과 `errors.csv`에서 대조했다. Python 시험 네 개에서 빈 줄과 여러 줄 값의 원본 시작 행, 부호가 있는 십진수 금액, 잘못된 입력 뒤 기존 결과 보존, 검수 통과 CSV의 바이트 보존을 확인했다. 통과 CSV를 기존 대시보드 검사기로 읽었고, 추출한 템플릿을 다시 패키징한 배포 ZIP은 원래 배포본과 바이트 단위로 일치했다. [검수 실행 시험](../examples/order-csv-check/tests/test_cli.py)

별도 프로필의 Windows OpenCode 1.19.6에서 PC 내부 모의 모델로 동봉 Skill을 호출해 샘플과 한글·공백·앰퍼샌드가 있는 경로의 사용자 CSV를 검사했다. 프로필에는 외부 MCP와 전역 Skill이 없었고, 사용자 주문번호는 모델 요청에 포함되지 않았다. Windows Chrome 1,280px·1,440px 및 640px·720px 분할 창에서 오프라인 보고서와 두 CSV 다운로드를 확인했다. 프로덕션 카탈로그의 키보드 선택, 미리보기, 명령, 다운로드 바이트가 일치했고 Studio 자동 시험 684개, 프로덕션 빌드, Astryx 검사가 통과했다. [동봉 Skill 시험](../tests/project-template-skills.test.ts) · [카탈로그 브라우저 시험](../tests/equipment-inspection-recovery-catalog-browser.ts)

## 고객 문의 분류 결과 검토하기 · 2026-12-06

Windows OpenCode 1.19.6을 외부 MCP와 전역 Skill이 없는 별도 프로필에서 실행하고 PC 내부 모의 모델로 동봉 Skill을 호출했다. 내장 샘플과 한글·공백·앰퍼샌드가 있는 경로의 사용자 CSV로 검토 프로젝트 ZIP을 각각 만들었다. 사용자 문의 본문은 모델 요청에 포함되지 않았다. 배포 ZIP을 풀어 다시 패키징한 파일은 기존 배포 ZIP과 바이트 단위로 일치했다. [CSV와 ZIP 시험](../examples/customer-inquiry-review/tests/test_cli.py) · [동봉 Skill 시험](../tests/project-template-skills.test.ts)

결과 ZIP을 별도 폴더에 풀고 Windows Chrome에서 `Q-001` 배송을 승인하고, `Q-002`의 배송·환불 근거를 비교해 환불로 확정한 뒤 `Q-004`를 보류했다. 확정 CSV에는 확정한 두 건만 들어갔고 세 작업은 변경 이력 CSV에 남았다. 검토 서버를 다시 시작한 뒤 두 CSV의 바이트가 일치했다. 폭 1,280px·1,440px 및 640px·720px에서 문서 가로 넘침과 외부 요청은 없었다. 프로덕션 카탈로그에서 키보드 선택, 미리보기, 명령, 다운로드 바이트를 대조했다. Python 시험 6개, Studio 자동 시험 684개, 프로덕션 빌드 및 Astryx 검사가 통과했다. [검토 상태와 내보내기 시험](../examples/customer-inquiry-review/result/tests/test_review.py) · [카탈로그 브라우저 시험](../tests/equipment-inspection-recovery-catalog-browser.ts)

## Agent 답변 변경 검증기 · 2026-12-06

배포 ZIP을 Windows의 새 폴더에 풀고 도서관 샘플을 검사했다. `report.html`과 `failures.csv`에서 **새로 실패**, **개선**, **통과 유지**가 각 한 건임을 확인했다. 대출 한도 후보판의 실패 근거는 누락된 규정 인용이다. 새로 압축한 배포 ZIP은 기존 파일과 바이트 단위로 일치했다. Python 시험 네 개에서 사용자 JSON, 미검사 답변, 잘못된 입력 이후의 결과 보존, 정확한 숫자 비교를 확인했다. [CLI 시험](../examples/agent-answer-check/tests/test_cli.py)

외부 MCP와 전역 Skill이 없는 별도 프로필의 Windows OpenCode 1.19.6에서, PC 내부 모의 모델을 사용해 동봉 Skill을 호출했다. 내장 샘플과 한글·공백·앰퍼샌드가 있는 사용자 JSON에서 각각 결과 ZIP이 생성됐고, 사용자가 준 질문은 모델 요청에 포함되지 않았다. Windows Chrome에서 인터넷 연결을 끈 채 보고서를 열고 규칙별 근거와 CSV 다운로드를 확인했다. 1,280px·1,440px 및 640px·720px 분할 창의 페이지 가로 넘침과 외부 요청은 없었다. 프로덕션 카탈로그에서 키보드 선택, 미리보기, 명령, 다운로드 바이트를 대조했고, Studio 자동 시험 684개와 프로덕션 빌드가 통과했다. [동봉 Skill 시험](../tests/project-template-skills.test.ts) · [카탈로그 브라우저 시험](../tests/equipment-inspection-recovery-catalog-browser.ts)

## 프로젝트 템플릿과 수준별 실습의 기본 Skill · 2026-12-06

공개 ZIP 5개의 프로젝트를 각기 다른 폴더에 풀었다. Windows OpenCode 1.19.6에 같은 PC의 Qwen3 1.7B 모델을 연결해 `website-brief`, `web-project`, `development-ledger`, `work-guide-site`, `web-dashboard-site`를 실행했다. 각 Agent의 실제 Skill 호출이 지정한 경로에 새 결과 ZIP을 저장했다. 결과 ZIP을 개별적으로 풀어 로컬 웹앱을 시작할 수 있음을 확인했다. 수정된 모델 설정을 둔 템플릿을 재압축했을 때 배포용 기본 설정을 담은 기존 ZIP과 바이트 단위로 일치했다. 기존 `workflow-map` 명령도 TypeScript HTML을 생성했다. [배포 Skill 시험](../tests/project-template-skills.test.ts) · [외부 프로젝트 분석 시험](../tests/opencode-template.test.ts)

한글·공백·앰퍼샌드가 있는 JSON 경로를 OpenCode에서 지정해 웹 프로젝트 제작기와 개발 작업 대장도 다시 생성했다. 생성 ZIP에 입력한 프로젝트 이름과 작업명이 반영됐다.

수준별 실습 43개에서 기본 Skill 연결을 확인했다. 새로 연결한 10개 모두 실행 시 담당 Agent의 모델 요청에 Skill 지침이 들어갔고, 새 사본을 내보낸 ZIP에 `SKILL.md`가 포함됐다. 프로덕션 Windows Chrome 1,280px·1,440px에서 프로젝트 6개의 OpenCode 명령과 ZIP 다운로드, 대표 실습의 담당 Agent 연결 및 내보내기를 확인했다. Python 시험 67개, Studio 자동 시험 684개, 프로덕션 빌드 및 Astryx 검사가 통과했다. [실행 시험](../tests/engine.test.ts) · [내보내기 시험](../tests/agent-export-data.test.ts)

## OpenCode Agent가 Skill로 생성한 TypeScript 흐름도 · 2026-12-06

배포 ZIP을 새 폴더에 풀고 Windows OpenCode 1.19.6의 전용 `workflow-reporter` Agent를 이 PC의 Qwen3 1.7B에 연결했다. `/workflow-map "samples/typescript"` 명령 실행 전에는 `output/workflow.html`이 없었다. Agent의 실제 `skill` 도구 호출이 `workflow-map`을 로드하고 `status=saved`, `coverage=complete`와 저장 경로를 반환했다. 생성된 HTML 32,733바이트는 ZIP의 TypeScript 예제 및 [Studio 공개 예제](../public/examples/opencode-typescript-workflow.html)와 일치했다. [Skill·저장 결과 시험](../tests/opencode-template.test.ts)

Studio에서 **외부 프로젝트 흐름도 → 사용 가이드**를 열고 TypeScript 명령을 확인했다. 결과 HTML의 참 연결을 선택하면 `support.ts:6`의 `question.includes('환불')`이 강조된다. `support.ts:5`에서 작성 Agent를 호출하고 7줄에서 초안을 검토 Agent에게 넘긴다. 참 경로의 8줄은 검토 결과를, 거짓 경로의 10줄은 원래 초안을 반환한다. 두 Agent의 정의는 `team.js:3`, `team.js:7`이다. [호출과 조건](../examples/local-flows/typescript/support.ts) · [Agent 정의](../examples/local-flows/typescript/team.js)

이전 모델 설정이 남은 브라우저에서 미인식 프로젝트를 열 때 모델 요청은 0건이었다. Windows Chrome 1,280px·1,440px와 분할 창, ZIP 다운로드와 메뉴 복귀를 검증했다. 타입 검사, 자동 시험 681개, 프로덕션 빌드 및 Astryx 검사가 통과했다. [Studio 브라우저 시험](../tests/local-flows-browser.ts)

## 이전 전용 입력창 버전의 OpenCode 흐름도 생성 · 2026-12-06

격리한 Windows OpenCode 1.19.6에서 처음 표시된 **Connect a provider** 창을 Esc로 닫고, 템플릿의 **로컬 프로젝트 흐름도** 입력창에서 `/workflow-map "samples/typescript"`를 실행했다. **흐름도 생성 완료**에 표시된 `output/workflow.html`을 확인했다. 배포 ZIP을 별도 폴더에 풀어 Python과 TypeScript 예제를 각각 다시 생성했고, 동봉된 HTML과 바이트 단위로 일치했다. 공백·한글·앰퍼샌드가 있는 폴더 경로도 전용 입력창에서 한 개의 인수로 전달됐다. [배포 템플릿 시험](../tests/opencode-template.test.ts)

Chrome에서 HTML을 오프라인으로 열었다. TypeScript 예제의 답변 작성 호출 `support.ts:5`, 정의 `team.js:3`, 환불 분기 `support.ts:6`, 검토 호출 `support.ts:7`, 정의 `team.js:7`을 확인했다. 키보드로도 연결과 근거를 탐색할 수 있었고 HTTP 요청은 0건이었다. Studio의 1,280px·1,440px 창과 분할 창에서 **사용 가이드**, 다운로드, Esc로 닫은 뒤 포커스 복귀와 Agent 선택 유지를 확인했다. [보고서 시험](../tests/opencode-workflow-report.test.ts) · [Studio 브라우저 시험](../tests/local-flows-browser.ts)

원본 프로젝트 내부 및 해당 폴더로 연결되는 Windows 정션에 결과 저장이 차단됐다. 이 PC의 기본 포트에 Ollama 서비스가 없어 AI 추론은 루프백 시험 서버로 검증했다. 자동 분석·선택적 보완, 근거가 있는 AI 추정 표시, 연결 실패 시 정적 결과 유지와 환경 프록시를 통한 외부 전송이 없는 것을 확인했다. 전체 자동 시험 695개와 프로덕션 빌드가 통과했다. [CLI 시험](../tests/opencode-flow-cli.test.ts)

## 작업 화면 메뉴에서 외부 프로젝트 흐름도 이어 보기 · 2026-12-05

Windows Chrome에서 **Workflow 편집기** 바로 아래의 **외부 프로젝트 흐름도** 메뉴와 작업실 홈의 바로가기가 같은 주소를 여는지 확인했다. 선택한 폴더에서 검토 Agent의 정의 `dispatch.py:2`와 전달 근거 `dispatch.py:3`를 열었다. **내 Agent**, 편집기, 작업실 홈을 거치거나 브라우저의 뒤로·앞으로 가기를 사용한 뒤에도 폴더, 선택한 Agent와 근거 줄이 유지됐다. 새로고침하면 기본 예제가 다시 열렸다. 1,280px와 1,440px 창, 760px와 640px 분할 창에서 본문 가로 넘침이 없었다. [작업 화면 메뉴 시험](../tests/local-flows-browser.ts)

로컬 모델 시험 서버의 응답을 보류한 채 다른 메뉴로 이동했다. 흐름도로 돌아와 AI가 추가한 Agent를 선택한 뒤 메뉴를 다시 오가도 같은 근거 코드가 표시됐고 모델 호출은 늘지 않았다. 타입 검사, 자동 시험 688개, 프로덕션 빌드, 가이드·편집기·로컬 흐름도 Chrome 시험을 통과했다. [가이드 시험](../tests/workflow-guide-browser.ts)

## 외부 프로젝트 흐름도의 로컬 AI 분석 · 2026-12-05

Windows Chrome에서 임시 Python 프로젝트와 같은 PC의 Ollama 형식 시험 서버를 사용했다. **연결 저장** 직후 열린 폴더가 자동 분석됐고, 새로고침 후에도 같은 모델로 다음 폴더를 분석했다. 일부만 인식된 별도 폴더에서는 **AI로 누락된 흐름 찾기**를 누를 때 첫 AI 요청이 발생했다. 분석 오류 후에도 기존 단계를 유지했고, 재시도로 추가한 검토 단계의 근거는 `partial.py:7`과 일치했다. 분석 도중 다른 폴더를 선택했을 때 늦은 응답이 새 흐름도에 반영되지 않았다. 소스는 시험용 루프백 모델에만 전달됐고 다른 주소나 Studio 서버로 전송된 요청은 없었다.

같은 줄에서 같은 Agent로 이어지는 서로 다른 조건, 존재하지 않는 근거 줄, 원격 모델과 리디렉션 차단을 시험했다. 전체 자동 시험 688개와 프로덕션 빌드, 폴더·편집기의 Windows Chrome 시험을 통과했다. 실제 모델이 생성하는 흐름의 정확도는 이번 시험에서 측정하지 않았다.

## 기존 Agent 프로젝트의 실행 흐름 · 2026-12-05

Windows Chrome에서 **Agent 프로젝트 예제**와 실제 Python 예제 폴더를 열었다. 기본 그림은 `__main__.py:4`의 입력에서 시작한다. 작성 Agent 호출 위치 `support.py:6`과 정의 위치 `team.py:11`을 확인하고, 환불 분기의 근거인 `support.py:7`에서 검토 호출 `support.py:8`로 이동했다. 두 반환 경로가 모이는 출력은 `__main__.py:5`였다. TypeScript 예제에서도 검토 호출 `support.ts:7`과 JavaScript 정의 `team.js:7`을 대조했다. 1,280·1,440px 창과 760·640px 분할 창에서 전체 배치, 실제 크기, 키보드 선택과 근거 조회를 시험했다. [브라우저 시험](../tests/local-flows-browser.ts)

서로 다른 파일에 정의한 사용자 작성 Agent 클래스, SDK 호출의 선택적 전달과 도구, 같은 Agent의 반복 호출과 호출별 반환 경로를 검증했다. Python에서 대기하거나 예약하지 않은 코루틴은 해당 호출 경로에서 빠지고, JavaScript에서 대기하지 않은 작업은 다음 단계의 선행 조건으로 연결되지 않았다. 전체 자동 시험 672개와 프로덕션 빌드가 통과했다. [실행 흐름 시험](../tests/local-project-workflow.test.ts)

## 외부 프로젝트 폴더의 Agent 흐름도 · 2026-12-05

저장소에 보관한 Studio Agent 내보내기 18개를 분석했다. 단계 69개와 연결 58개의 근거 경로와 줄 번호가 모두 해당 원문을 가리켰고, 모든 연결의 양쪽 단계가 존재했다. 단일 문서와 분할 문서로 내보낸 설계의 분기·순환, 팀의 병렬 작업과 합류도 별도 시험으로 대조했다. [Studio 폴더 시험](../tests/local-studio-agents.test.ts)

일반 Agent 프로젝트에서는 Python·TypeScript의 파일 간 전달과 조건부 전달, LangGraph의 분기·합류, GitHub Copilot의 선택형 전달을 확인했다. 역할이 따로 선언된 경우와 전달 대상이 중복되는 경우도 시험했다. [코드 전달 시험](../tests/local-code-agents.test.ts) · [프로필 시험](../tests/local-agent-profiles.test.ts)

Windows Chrome에서 1,280·1,440px 창과 760·640px 분할 창으로 세 예제를 열었다. 검토 Agent의 정의는 `.github/agents/reviewer.agent.md:2`, 게시 단계로 넘기는 근거는 같은 파일의 9행에서 확인했다. 폴더 선택기로 Python·TypeScript 프로젝트와 실제 내보내기 ZIP을 푼 폴더를 열고, 서로 연결된 Agent가 먼저 선택되는지 확인했다. 분석 중 허용한 요청은 같은 주소의 정적 앱 파일뿐이었고 외부 또는 데이터 전송 요청은 0건이었다. 전체 자동 시험 655개, 타입 검사, 프로덕션 빌드와 편집기·폴더 브라우저 시험이 통과했다. [폴더 브라우저 시험](../tests/local-flows-browser.ts)

## Workflow 편집기의 읽기 전용 흐름도 · 2026-12-05

Windows Chrome에서 **Agent 내보내기** 바로 왼쪽의 **흐름도 보기**를 열었다. 자동 저장 요청을 보류한 상태에서 변경한 분기 블록 이름이 흐름도에 즉시 표시되고, 서버에는 이전 이름이 남아 있음을 확인했다. 승인·보완 경로를 각각 확인하고, 팀의 내부 흐름도에서 참조 연결을 따라간 뒤 상위 설계로 돌아왔다. **외부 프로젝트 흐름도** 링크도 새 탭에서 열렸다.

1,280px·1,440px 창과 760·640 CSS px의 좁은 창에서 마우스·키보드 조작, 대화상자의 가로 경계, 닫은 뒤의 편집기 선택과 버튼 포커스를 검증했다. 탐색 전후에 저장한 그래프 및 리비전이 같았고 전체 자동 시험 634개와 프로덕션 빌드가 통과했다. [편집기 흐름도 브라우저 시험](../tests/editor-flow-diagram-browser.ts)

## 로컬 폴더의 AI 기능별 흐름도 · 2026-12-04

Windows Chrome 1,280px와 1,440px, 760px 분할 창에서 작업실 홈의 **외부 프로젝트 흐름도**를 열었다. Python 예제의 `reply.tool_calls` 분기를 키보드로 선택해 `assistant.py:26`을 확인하고 거짓 경로로 이동해 `assistant.py:36`의 반환을 대조했다. TypeScript/JavaScript 예제에서는 요약 기능의 모델 호출을 선택해 `features.ts:18`을 대조했다. 세 크기 모두 본문 가로 넘침 검사를 통과했다.

200% 확대에 해당하는 640 CSS px·DPR 2에서도 키보드로 같은 Python 분기를 선택했다. 근거 패널에 `assistant.py:26`이 표시됐고 본문 가로 넘침이 없었다.

폴더 선택기로 실제 예제 폴더와 고유 문자열을 넣은 임시 JavaScript 프로젝트를 차례로 열었다. 브라우저가 애플리케이션의 정적 파일 이외의 요청을 차단한 상태에서 임시 파일의 4행을 표시했다. 분석 중 차단 대상 요청은 0건이었고, 파일의 최상위 문장도 실행되지 않았다. 같은 폴더에서 소스를 제거하고 다시 선택하자 이전 결과가 사라졌다. [브라우저 시험](../tests/local-flows-browser.ts)

프로덕션 빌드, 타입 검사, Astryx 빌드 진단과 전체 자동 시험 634개를 통과했다. 폴더와 예제의 Windows 브라우저 시험은 `node scripts/test-browser.mjs --local-flows`로 다시 실행할 수 있다. [분석기 통합 시험](../tests/local-flow.test.ts) · [Python 시험](../tests/local-flow-python.test.ts) · [JavaScript·TypeScript 시험](../tests/local-flow-javascript.test.ts)

## 공유 화면의 공식 Agent·Skill · 2026-12-04

Windows Chrome 1,280px와 1,440px, 720px 분할 창과 200% 확대에 해당하는 640 CSS px·DPR 2에서 두 공유 목록을 검증했다. 운영자가 공개 Agent와 Skill을 공식으로 지정하거나 해제할 수 있고, 일반 계정에서는 공식 여부와 용도로 검색할 수 있다. Agent 목록에서 게시 1판을 실행해 격리 워커의 답변을 확인했다. Skill 목록에서 공개된 판을 연결하고 저장된 Workflow의 참조를 대조했다. 사본 생성, 검색 상태와 키보드 포커스 복원, 이전 공식 목록 및 Skill 상세 주소의 이동도 통과했다. [공유 화면 브라우저 시험](../tests/official-catalog-browser.ts) · [공유 자료 브라우저 시험](../tests/shared-resource-gallery-browser.ts)

프로덕션 빌드, 타입 검사, Astryx 빌드 진단과 자동 시험 615개가 통과했다. Agent 공유 권한 철회, 링크 재발급 및 기존 실행 기록 접근도 브라우저에서 검증했다. 로컬 작업실 업데이트 전후의 공식 등록 정보가 일치했다. 일반 계정으로 이전 공식 목록 주소를 열었을 때 공유 Agent로 이동해 공식 Agent 116개를 표시했고, 공유 도구 및 자료의 공식 필터에서는 Skill 112개를 확인했다. [Agent 만들기와 공유 시험](../tests/creation-sharing-browser.ts)

## 공식 Agent·Skill · 2026-12-03

격리 프로덕션 빌드에서 운영자 계정이 게시된 Agent와 Skill을 목록에 올리고 내리는 흐름을 확인했다. 일반 계정은 같은 항목을 검색·필터링했고 관리 요청은 403으로 거절됐다. 운영자가 Agent를 목록에서 내린 뒤 일반 계정이 열린 공식 메뉴를 다시 누르면 항목이 사라졌다. 기존 공유 주소에서는 계속 열렸다. 공개 철회는 서버 시험에서 확인했다. [공식 목록 서버 시험](../tests/official-catalog.test.ts) · [공식 목록 브라우저 시험](../tests/official-catalog-browser.ts)

Windows Chrome 1,280px·1,440px에서 Agent를 목록에서 바로 실행해 격리 워커의 답변을 확인했다. 게시된 Skill 판을 기존 Workflow에 연결한 뒤 저장된 참조를 대조했다. Agent와 Skill의 독립 사본 생성, Skill 상세에서 돌아왔을 때 검색 상태 복원, 720 CSS px 분할 창과 200% 확대에 해당하는 640 CSS px·DPR 2 환경에서 키보드로 두 작업에 접근하는 흐름도 확인했다. 프로덕션 빌드, 타입 검사, Astryx 빌드 검사와 자동 시험 615개를 통과했다. [브라우저 시험](../tests/official-catalog-browser.ts)

## 업무 가이드 및 웹 대시보드 사이트 제작기 · 2026-12-03

격리 프로덕션 카탈로그에서 제작기 ZIP 두 개를 받아 배포 파일과 바이트를 대조했다. 키보드로 프로젝트 다섯 개를 선택해 각각의 설명, 완성 화면, 다운로드를 확인했다. 대시보드의 **Dashboard Builder 공개 참고 데모 (새 창)** 링크와 640px·720px 분할 창의 미리보기 위치도 확인했다. [카탈로그 시험](../tests/equipment-inspection-recovery-catalog-browser.ts)

업무 가이드는 순서를 바꿔 저장한 뒤 미리보기와 완성 사이트에서 동일한 목차를 읽었다. `충전기` 검색 결과에서 반납 준비와 FAQ로 이동하고, 결과가 없는 검색도 확인했다. 체크 상태는 사이트를 재시작해도 유지됐고, 같은 ZIP을 다른 폴더에 풀어 실행하면 체크 상태는 0/3이었다. [가이드 제작기 ZIP](../public/work-guide-site-maker.zip) · [완성 화면](../public/project-previews/work-guide-site-maker.png)

대시보드는 **주간 주문 운영 현황**의 기본 6건·240,000원, 11월 9~15일 3건·95,000원, 같은 기간의 부산 2건·40,000원을 제작기와 완성 사이트에서 대조했다. 저장한 기본 필터와 차트 순서, 차트 데이터 표와 주문 ID를 확인했다. 다른 열 이름의 CSV 연결, 마우스 크기 조절과 키보드 순서 변경, 빈 조회 결과, 기본 필터 복원, 잘못된 CSV의 기존 데이터 유지, 열 순서가 바뀐 정상 CSV의 교체와 재시작을 시험했다. [대시보드 제작기 ZIP](../public/web-dashboard-site-maker.zip) · [완성 화면](../public/project-previews/web-dashboard-site-maker.png)

두 제작기에서 받은 완성 ZIP을 한글과 공백이 들어간 새 Windows 폴더에 풀었다. 제작기 프로세스를 종료한 뒤 완성 사이트의 `start.cmd`로 시작·재시작했다. Windows Chrome 157에서 1,280px·1,440px, 분할 창, 200% CSS 확대를 확인했다. 브라우저의 외부 요청 시도는 0건이었다. 두 제작기의 Python 시험 11개, 저장소 자동 시험 612개, 타입 검사, 프로덕션 빌드, Studio와 두 제작기의 Astryx 빌드 검사를 통과했다. [Windows ZIP 브라우저 시험](../tests/site-maker-zip-browser/browser.cjs)

전체 브라우저 회귀 시험은 발표 자료 화면의 **결론형** 옵션 클릭 시간 초과로 중단됐다. 같은 시간 초과가 변경 전 프로덕션 빌드의 단독 시험에서도 재현됐다. 변경 후 빌드에서 발표 자료 시험을 단독 실행했을 때는 1,280px·1,440px 및 분할 창 시나리오가 통과했다. [발표 자료 브라우저 시험](../tests/data-presentation-browser.ts)

## 실습 템플릿의 완성 결과 · 2026-12-03

Windows Chrome 1,440px에서 등록된 실습 43개를 열어 각 완성 결과가 제목 다음, 실습 순서 앞에 표시되는지 확인했다. 초급 도서관 예제의 5권 답변, 규정 인용, `대출안내.txt`와 하단 사본 버튼은 1,280px·1,440px 및 640px·720px 분할 창에서 확인했다. Escape로 닫으면 목록의 원래 행에 초점이 돌아왔다. 경영 보고의 PDF와 발표 자료 제작기 주소, 전문가 조사 정책과 사본 생성, 연결된 Skill과 선택 실습도 확인했다. 프로덕션 빌드와 타입 검사, Astryx 빌드 검사 및 자동 시험 612개를 통과했다. [실습 상세 브라우저 시험](../tests/home-lesson-browser.ts) · [정책 선택 시험](../tests/dynamic-policy-browser.ts) · [연결된 Skill 시험](../tests/multi-skill-lessons-browser.ts) · [선택 실습 시험](../tests/optional-practice-browser.ts)

## 작업실 전체 B안 디자인 · 2026-12-03

Windows Chrome 1,280px·1,440px에서 **예제 템플릿 → 실습 주제 → 웹 개발**을 열었다. 프로젝트 세 개를 각각 키보드로 선택해 오른쪽 설명·이미지·ZIP이 함께 바뀌는지 확인했다. 내려받은 ZIP의 파일명과 전체 바이트를 제공 파일과 대조했다. 640px·720px 분할 창에서는 목록 다음에 미리보기가 표시되고 문서가 가로로 넘치지 않았다. 이미지 전체가 프레임 안에 들어오고, 사용 순서 번호는 설명이 줄을 바꿔도 한 줄에 남는다. [카탈로그 브라우저 시험](../tests/equipment-inspection-recovery-catalog-browser.ts)

로그인·홈·내 Agent·공유 Agent·자료함·공유 자료·외부 Skill 목록·가이드·편집기·공유 실행·오류 화면의 공통 색상과 포커스를 확인했다. 설정 항목을 블록 32종에서 열었고 팀 내부 캔버스까지 다시 촬영했다. 첫 가이드의 주요 조작 이미지와 표시 위치도 새 화면에서 대조했다. 과거 모델 응답을 인용하는 그림은 당시 기록으로 읽는다. [편집기 회귀 시험](../tests/editor-contracts-browser.ts) · [자료함 시험](../tests/resource-library-browser.ts) · [공유 자료 시험](../tests/shared-resource-gallery-browser.ts)

독립 주소로 열리는 예약 메모·장비 검수 실습 네 곳, 데이터 발표·경영 보고 제작 화면, 개발 모드 도서관 미리보기를 점검했다. 다운로드 프로젝트 세 개는 새 폴더에 풀어 밝은·어두운 상태와 실제 조작을 Windows Chrome에서 확인했다. 프로젝트 자동 시험 51개와 새로 생성한 사이트·웹앱의 시험 13개가 통과했다. 외부 Skill 원문과 사용자 요구사항으로 생성한 사이트는 각 문서 또는 결과물의 자체 테마를 사용한다. [디자인 시스템](DESIGN-SYSTEM.md) · [데이터 발표 시험](../tests/data-presentation-browser.ts) · [경영 보고 시험](../tests/management-report-browser.ts)

자동 시험 612개, 프로덕션 빌드의 타입 검사, Astryx 빌드 검사와 Windows Chrome 전체 스모크 시험을 통과했다. 두 발표 도구의 머리글 링크와 주요 버튼은 밝은·어두운 상태에서 대비를 다시 확인했다. 이 화면의 검증은 격리 데이터와 저장된 예시로 진행했다. [전체 스모크 시험](../tests/browser-smoke.ts)

## 요구사항으로 웹사이트 만들기 · 2026-12-02

한국어 요구사항으로 ‘마을 기록실’ 구성안을 만들고 소개를 수정한 뒤 미리보기에서 일정·검색·FAQ를 확인했다. 브라우저가 받은 ZIP을 풀어 제작기 없이 사이트를 실행하고 문의 접수·처리·삭제를 확인했다. 제작기 자동 시험 18개와 생성 사이트 시험 6개를 통과했고, Windows Chrome의 1,280px·1,440px와 분할 창 및 CSS 확대에서 동작했다. 외부 요청 시도는 0건이었다. Studio 격리 빌드와 카탈로그의 다운로드 바이트 대조도 통과했다. [프로젝트 실행 가이드](../examples/website-brief-studio/README.md) · [검증 범위](../examples/website-brief-studio/TEST_REPORT.md)

## 웹 프로젝트 제작기와 생성 앱 · 2026-12-02

제작기 배포본에서 자동 시험 14개가 통과했다. Windows Chrome의 1,280px·1,440px 창에서 새 설계에 텍스트·숫자·날짜 항목을 지정해 ZIP을 받았다. 제작기를 종료하고 이 ZIP 사본으로 자체 시험 7개와 독립 앱의 레코드 등록·조회·수정·삭제를 통과했다. 두 앱에서 분할 창과 CSS 확대를 검증했고, 브라우저 시나리오의 외부 요청 시도는 0건이었다. Studio의 실제 카탈로그 컴포넌트에서 로그인 없이 프로덕션 ZIP을 받아 원본과 대조했다. [실행 가이드](../examples/web-project-maker/README.md) · [검사 범위와 제약](../examples/web-project-maker/TEST_REPORT.md)

## 개발 작업 대장 오프라인 프로젝트 · 2026-12-02

배포 ZIP을 새 폴더에 풀어 Python 3.13.3·SQLite 3.49.1에서 API·DB·배포 시험 19개를 통과했다. Windows Chrome에서 1,280px·1,440px로 생성·검색·수정·삭제, 동시 편집 충돌, 테마 유지, 오류 복구를 확인했다. 분할 창과 200% CSS 확대에서 키보드로 편집 창을 열고 닫을 수 있었다. 관찰한 앱의 외부 요청은 0건이었다. [독립 프로젝트 검증 보고서](../examples/web-development-starter/TEST_REPORT.md)

Studio 격리 프로덕션 빌드와 Astryx 검사를 통과했다. 실제 카탈로그 컴포넌트에서 주제·수준 필터와 키보드 다운로드를 확인했으며, 인증 쿠키 없이 프로덕션 서버에서 받은 ZIP이 제공 파일과 일치했다. 로그인된 작업실 전체를 경유하는 시험은 생략했다. [전체 소스 ZIP](../public/web-development-starter.zip)

## 데이터 발표 예제에서 발표 대본 제거 · 2026-12-02

Windows Chrome에서 장 제목과 핵심 메시지를 편집하고 본문을 옮긴 뒤 구성안 복사, PPT 다운로드, 정적 웹 다운로드를 확인했다. 1,280px·1,440px 창과 640px·720px 분할 창에서 예제와 가져온 자료를 각각 시험했다. 빈 양식 26장과 완성 예제 27장의 발표자 노트 본문은 모두 비어 있었다. 완성 예제를 Windows PowerPoint에서도 읽기 전용으로 열어 27장과 편집 가능한 차트 52개를 확인했다. [브라우저 시험](../tests/data-presentation-browser.ts) · [PPTX 시험](../tests/data-presentation-export.test.ts)

다운로드한 HTML을 오프라인으로 열어 수정된 제목·메시지·근거, 목차 순서와 차트 데이터 표를 확인했다. 별도 대본 파일과 웹의 대본 영역은 생성되지 않았다. 전체 자동 시험 612개와 타입 검사, 프로덕션 빌드, Astryx 빌드 검사가 통과했다. [HTML 출력 시험](../tests/data-presentation-web.test.ts)

## 발표 구성안으로 정적 웹 만들기 · 2026-12-02

Windows Chrome에서 구성안의 제목·메시지·발표 대본을 고치고 본문 순서를 바꾼 뒤 **정적 웹 만들기**를 눌렀다. 웹 미리보기와 다운로드한 `index.html`에서 같은 표지와 본문 순서를 확인했다. 다운로드한 파일을 네트워크와 JavaScript가 꺼진 브라우저에서 열었고, 키보드로 목차를 이동하고 각 장의 대본을 펼쳤다. 1,280px·1,440px 창과 640px·720px 분할 창에서 검사했다. 예제 27장과 CSV·붙여넣기 표로 만든 발표 모두 장별 근거와 출처가 보존됐다. 한 구성안에서 HTML과 PPT를 어느 쪽부터 만들든 두 결과를 내려받을 수 있었고, 구성안을 다시 편집하면 이전 결과 링크가 사라졌다. [브라우저 시험](../tests/data-presentation-browser.ts)

가상 제조사 예제의 HTML에서 차트 52개, 원자료 표 26개, 발표 대본 27개를 확인했다. 여섯 차트 형식 모두 펼쳐 보는 데이터 표의 범주·시리즈·값을 원본과 대조했다. 전체 자동 시험 610개와 타입 검사, 프로덕션 빌드가 통과했다. 최종 빌드의 Windows Chrome 검증과 Astryx 빌드 검사도 통과했다. [웹 문서 시험](../tests/data-presentation-web.test.ts) · [차트 시험](../tests/data-presentation-web-chart.test.ts)

## 발표 구성안에서 제목·핵심 메시지·대본 편집 · 2026-12-02

Windows Chrome에서 표지와 본문의 **내용 편집**을 열어 제목·핵심 메시지·두 줄 발표 대본을 바꿨다. 본문을 옮긴 뒤 새로 내려받은 PPTX 본문, 발표자 노트, Markdown 대본을 장별로 대조했다. 예제 26장과 가져온 CSV에서 같은 편집이 적용됐고, 한 번 내려받은 뒤 대본을 다시 고쳐 재생성한 파일에도 마지막 문구가 반영됐다. 결론형 표지는 선택한 본문 장의 제목 수정을 따랐고, 표지에 직접 입력한 제목도 보존됐다. 1,280px·1,440px 창과 640px·720px 분할 창에서 키보드 조작과 포커스를 확인했다. [브라우저 검증](../tests/data-presentation-browser.ts)

표지와 두 본문 장을 편집한 파일을 Windows PowerPoint에서 열어 실제 텍스트와 각 장의 두 줄 노트를 별도 대본과 대조했다. 전체 자동 시험 601개, 타입 검사, 프로덕션 빌드와 해당 빌드의 Astryx 검사가 통과했다. [PPTX·대본 출력 시험](../tests/data-presentation-export.test.ts)

## 여러 자료로 발표 구성안의 순서 바꾸기 · 2026-12-02

Windows Chrome의 1,280px·1,440px 창에서 **예제 템플릿 → 업무 글쓰기 → 고급**을 거쳐 새 예제를 열고 첫 두 본문 장을 마우스와 키보드로 바꿨다. 640px·720px 분할 창에서도 같은 조작과 다운로드를 사용할 수 있었다. 실제로 내려받은 PPTX의 27장과 발표자 노트, 별도 Markdown 대본에서 표지와 본문 순서를 대조했다. 순서를 다시 바꾸면 이전 다운로드 링크가 사라졌고, 새 자료로 고른 결론형 제목이 내려받은 표지에 반영됐다. [브라우저 시험](../tests/data-presentation-browser.ts) · [출력 파일 시험](../tests/data-presentation-export.test.ts)

첫 두 본문 장을 바꾼 예제를 Windows PowerPoint에서 열고 27장 전체를 PDF로 렌더링해 제목과 대본의 순서를 대조했다. 같은 제목의 장을 이동하는 경우는 각 장의 출처·근거·노트로 식별해 확인했다. 전체 자동 시험 599개와 타입 검사, 프로덕션 빌드가 통과했다. 이번 검증은 편집기와 실제 파일 생성을 다뤘으며 외부 모델을 사용하는 작업실 Agent의 응답 품질은 별도로 측정하지 않았다.

## Excel에서 경영 보고와 발표 대본 만들기 · 2026-12-02

가상 제조사의 24개월·3개 사업부 원본으로 완성형과 빈 양식 각 26장을 만들었다. 두 파일을 Windows PowerPoint에서 열었으며, 완성본의 26장을 실제로 렌더링해 PDF로 저장했다. 각 PPTX에는 기본 차트 52개와 내장 Excel 통합문서 52개, 비교표 26개, 발표자 노트 26개가 들어 있다. 누적 막대의 레이블 위치, 파레토의 항목 순서와 소수점 표시를 확인했다. [완성본 미리보기](../public/report-examples/management/preview.pdf) · [PowerPoint 회귀 시험](../tests/management-report-pptx.test.ts)

Windows Chrome의 1,280·1,440px 창과 640·720px 분할 창에서 예제 선택, 파일 다운로드, 손상된 XLSX의 오류 복구, 수정한 Excel로 보고 자료 만들기를 시험했다. 마지막 달에 매출 50억원을 더하자 매출 차트의 값이 173.56억원에서 223.56억원으로, 첫 장과 대본의 표시값이 173.6억원에서 223.6억원으로 바뀌었다. 재생성 중 서버로 보낸 POST 요청은 0건이었다. [브라우저 시험](../tests/management-report-browser.ts) · [입력·계산 기준 시험](../tests/management-report-data.test.ts)

전체 자동 시험 589개, 타입 검사와 프로덕션 빌드가 통과했다. 여섯 원본 Skill의 역할 배정, 사본·ZIP, 교체한 근거의 전달은 모델 대역을 사용하는 실행 시험으로 확인했다. [실습 실행 시험](../tests/management-report-lesson.test.ts)

## 직접 CD 경보와 이력상 추가 확인 LOT의 우선순위 · 2026-12-01

사례 A와 B 모두 L202의 21.4 nm·21.5 nm 재측정 신호를 직접 경보로 표시했다. L203은 같은 장비·챔버·레시피·레이어로 정비 후 검토 구간에 들어간 이력을 근거로 추가 확인 대상이 됐다. B에서는 OCD 모델판 불일치와 INS 기록 누락을 함께 표시하고, 최종 영향 범위는 자료 보완 후 품질 담당자가 판단하도록 남겼다. [실행 시험](../tests/process-metrology-issue.test.ts)

계측 및 이력 CSV에서 직접 경보 LOT 이름을 L999로 바꿔도 첫 번째는 L999였다. OVL 측정과 기준판의 레이어 쌍을 함께 M3–M4로 바꾸자 노광 이력 M0–M1과의 불일치가 표시됐고, 같은 사례의 유효한 CD 경보와 이력상 추가 확인 LOT는 유지됐다. 정비 검토 구간을 삭제한 경우에는 직접 경보만 남았다. 예전 실행 기록을 재개할 때는 당시 저장한 후보 목록을 보존하는지도 확인했다. [계산 시험](../tests/process-metrology-issue-evidence.test.ts)

Windows Chrome에서 A는 1,280px·640px, B는 1,440px·720px로 새 사본을 실행했다. 실제 로컬 웹 서버와 워커를 사용하고 모델 응답은 고정했다. 판단 전에는 결과 파일이 없었다. 회신 뒤에는 두 Markdown에서 LOT별 역할과 사람의 회신을, CSV에서 OVL X·Y의 노광 이력 원본과 기준층·현재층을 확인했다. 전체 자동 시험 574개, 타입 검사와 프로덕션 빌드가 통과했다. Astryx 빌드 검사는 통과 14개, 경고·실패 0개였다. [브라우저 시험](../tests/process-metrology-issue-browser.ts) · [사본·ZIP 시험](../tests/agent-export-data.test.ts)

## 공정 계측 실습 재검증 · 2026-12-01

사례 A의 계측은 M1에 두고 공정 이력만 M2로 바꾸자 이전 구현은 L202와 L203을 후보로 제시했다. 수정 후에는 후보가 미확정이며 서로 다른 레이어와 원본 ID가 표시된다. CD 재측정 지점이나 계측 장비만 바꾼 경우, 구버전 CSV에 두 항목이 없는 경우, 측정·공정 날짜가 11월 31일인 경우도 시험했다. 기본 A에서는 두 번의 CD 측정값(21.4 nm, 21.5 nm)이 관리선을 벗어나고 제품 규격 안에 있음을 확인했다. B에서는 유효한 CD 관찰을 유지하고 OCD 모델판 불일치와 INS 기록 누락을 표시했다. [계산 시험](../tests/process-metrology-issue-evidence.test.ts)

검토자와 작성자의 고정 응답에서 LOT와 판단 정보를 생략해 누락을 재현했다. 수정 후 새 사본에서 판단 양식에 계산된 후보 또는 보완 사유가 표시됐고, 내려받은 이슈 카드에 계측 근거와 사람의 판단·이유·담당자·기한이 남았다. Windows Chrome에서 A는 1,280px·640px, B는 1,440px·720px로 검증했다. 실제 웹 서버·워커에서 판단 전 결과 파일 0개, 판단 후 다운로드 3개를 확인했다. 전체 자동 시험 568개, 타입 검사와 프로덕션 빌드가 통과했다. Astryx 빌드 검사는 통과 14개, 경고·실패 0개였다. [브라우저 시험](../tests/process-metrology-issue-browser.ts) · [실행 시험](../tests/process-metrology-issue.test.ts) · [ZIP 시험](../tests/agent-export-data.test.ts)

## AX 방식의 다섯 계측·검사 기록 대조 · 2026-12-01

Windows Chrome의 1,280px·1,440px 및 640px·720px 분할 창에서 **반도체 계측 → 전문가**의 사본을 키보드로 만들었다. **공정·계측 참고 자료**의 링크 26개와 담당자별 원본 Skill 다섯 개, 교대 메모를 확인했다. 실제 웹 서버와 실행 워커에서 두 사례를 이어갔고 모델 응답은 시험 데이터로 고정했다. 사람의 판단 전에는 결과 파일이 없었으며, 회신 후 이슈 카드·LOT 대조표·품질 판단 기록을 내려받았다. [브라우저 시험](../tests/process-metrology-issue-browser.ts)

사례 A는 L202·L203을 영향 검토 후보로 제시했고, B는 OCD 모델판과 INS를 보완하도록 표시했다. TNC 두께와 질소 조성, INS 결함 위치와 검사 범위가 CSV에서 확인됐다. 사본과 Agent ZIP의 원본 바이트, 판단·이유·다음 담당자·기한의 기록을 대조했다. 자동 시험 564개, 타입 검사와 프로덕션 빌드가 통과했으며 Astryx 빌드 검사는 통과 14개, 경고·실패 0개였다. [계산 시험](../tests/process-metrology-issue-evidence.test.ts) · [실행 시험](../tests/process-metrology-issue.test.ts) · [사본·ZIP 시험](../tests/agent-export-data.test.ts)

## 웨이퍼 계측기 측정값 비교 실습 · 2026-12-01

Windows Chrome 1,280px·1,440px 창과 640px·720px 분할 창에서 **반도체 계측 → 전문가**의 예제를 키보드로 열고 사본을 만들었다. 여섯 담당자의 원본 Skill을 확인하고 사례 A와 B를 실행했다. 두 사례 모두 P1·P2의 B−A는 각각 +3.0 nm였고 P3은 비교에서 제외됐다. A에서는 장비 B의 측정 조건을, B에서는 웨이퍼의 측정 위치와 레시피를 우선 확인했다. 대조표와 두 Markdown 파일을 내려받아 계산과 화면 본문을 대조했다. 웹 서버, 실행 워커와 다운로드는 실제 경로를 사용했고 모델 응답은 시험 데이터로 고정했다. [브라우저 시험](../tests/wafer-metrology-comparison-browser.ts)

계산과 실행 시험에서 반복 기록 중복, 레시피 불일치와 점검용 시편 누락을 확인했다. 사본 및 Agent ZIP의 원본·부속 파일과 프로덕션 API의 배포 목록을 대조했다. 자동 시험 557개, 타입 검사와 프로덕션 빌드가 통과했다. Astryx 빌드 검사는 통과 14개, 경고·실패 0개였다. [계산 시험](../tests/wafer-metrology-evidence.test.ts) · [실행 시험](../tests/wafer-metrology-comparison.test.ts) · [사본·ZIP 시험](../tests/agent-export-data.test.ts)

## 사내 교육 장소 변경 공지 실습 · 2026-12-01

Windows Chrome 1,280px·1,440px 창과 640px·720px 분할 창에서 **업무 글쓰기 → 고급**의 예제를 키보드로 열고 사본을 만들었다. 두 원본 Skill과 담당자별 연결을 확인했다. 대상, 시작 시각, 참석자가 할 일, 공지 의도를 차례로 회신했고, 확인 전에는 파일이 생성되지 않았다. 시작 시각 미정과 15시 확정의 두 경우에서 내려받은 문서와 화면 본문이 일치했다. 웹 서버, 실행 워커와 다운로드는 실제 경로를 사용했고 모델 응답은 시험 데이터로 고정했다. [브라우저 시험](../tests/internal-training-change-notice-browser.ts)

실행 시험에서 공지 의도에 동의하지 않았을 때 작성 담당이 호출되지 않는 것을 확인했다. Agent ZIP의 두 Skill과 부속 파일은 설치본과 같은 바이트였고, 두 원본 패키지는 프로덕션 API의 배포 추적 목록에 포함됐다. 자동 시험 548개, 타입 검사와 프로덕션 빌드가 통과했다. Astryx 빌드 검사는 통과 14개, 경고·실패 0개였다. [실행 시험](../tests/internal-training-change-notice.test.ts) · [사본·ZIP 시험](../tests/agent-export-data.test.ts)

## 구매 결재와 예산 확보 실습 · 2026-12-01

Windows Chrome 1,280px·1,440px 창과 640px·720px 분할 창에서 **소프트웨어 개발 → 고급**의 실습을 열고 키보드로 사본을 만들었다. 사본에서 역할별 원본 `SKILL.md`를 확인했다. 예산 시스템과 구매 시스템을 각각 선택해 같은 실행을 이어갔고, 각 경우의 화면 결과와 API 계약서·설계 결정 기록의 다운로드 본문을 대조했다. 웹 서버, 실행 워커, 다운로드는 실제 경로를 사용했고 모델 응답은 시험 데이터로 고정했다. [브라우저 시험](../tests/purchase-budget-reservation-browser.ts)

선택이 미정이면 두 문서가 생성되기 전에 안내가 표시됐다. 사본과 Agent ZIP에 역할별 Skill 원문과 라이선스가 동일한 바이트로 담겼고, 배포 파일 추적에 두 원본이 포함됐다. 전체 자동 시험 544개, 타입 검사, 프로덕션 빌드가 통과했다. Astryx 빌드 검사는 통과 14개, 경고·실패 0개였다. [실행 시험](../tests/purchase-budget-reservation.test.ts) · [사본·ZIP 시험](../tests/agent-export-data.test.ts)

## 블록 속성의 팔레트 이름 표시 · 2026-12-01

Windows Chrome 1,280px와 1,440px 창에서 32종 블록의 **블록 이름**이 팔레트와 일치하고 편집 가능한 **이름** 바로 위에 표시되는지 확인했다. 원문을 직접 입력하는 **자료 가져오기**는 **이름·자료판 설정**을 펼친 뒤 두 항목이 표시됐다. [편집기 브라우저 시험](../tests/editor-contracts-browser.ts)

840px 창에서는 **담당자·작업 선택**의 작업 방식을 바꾸고 **이름**을 수정했다. 팔레트 이름은 그대로 표시됐고 선택한 작업 방식과 수정한 이름은 초안에 저장됐다. 720px 분할 창에서는 키보드로 **자료 가져오기** 블록을 선택하고 **이름·자료판 설정**을 열어 두 항목에 접근했다. 빈 이름을 검사하면 편집할 **이름** 입력란을 안내한다.

자동 테스트 540개, 타입 검사와 프로덕션 빌드가 통과했다. Astryx 빌드 검사는 통과 14개, 경고와 실패는 0개였다.

## 주간 운영 보고서의 첫 검토자 배정 · 2026-12-01

Windows Chrome의 1,280px·1,440px 창과 640px·720px 분할 창에서 **예제 템플릿 → 업무 글쓰기 → 전문가**의 사본으로 시험했다. 같은 대화에서 1주차는 기본 순서에 따라 근거 검토자가 먼저 맡았고, 초안의 22건과 원자료의 20건이 달라 수치 정정 담당자가 호출됐다. 2주차에는 이 기록 때문에 합계 검토자가 먼저 맡았고, 출처가 빠진 주장은 근거 보완 담당자에게 전달됐다. 3주차에는 누적 오류가 각 1건이어서 근거 누락이 더 최근이라는 이유로 근거 검토자가 먼저 맡았다. 두 항목이 모두 맞아 수정 담당자 호출은 0건이었다.

세 실행의 Markdown 파일이 각각 화면의 최종 보고서와 일치했고, 다음 주 보고서에 직전 주의 개선 제안이 표시됐다. 새 대화에서 2주차를 직접 요청했을 때는 누적 오류가 모두 0건이었다. 웹과 워커, 기억 저장소, 파일 다운로드는 실제 경로로 시험했고 모델 응답은 고정했다. [Windows Chrome 시험](../tests/weekly-operations-review-browser.ts)

실행기에서는 같은 주차를 다시 검토해도 오류를 중복 집계하지 않는지, 두 오류가 함께 있으면 두 담당자가 실제 원자료를 받는지, 잘못된 교정안은 보류하는지 확인했다. ZIP에서 담당자별 Skill, 사본에서 수정한 원자료와 배정·검증·기억 지침도 대조했다. [검토 규칙](../tests/weekly-report-review.test.ts) · [블록 실행 시험](../tests/weekly-report-workflow.test.ts) · [ZIP 시험](../tests/agent-export-data.test.ts)

전체 자동 시험 540개, 타입 검사와 프로덕션 빌드가 통과했다. Astryx 빌드 검사에서 14개 항목이 통과했고 경고와 실패는 0개였다.

## 후보 C의 실패를 다음 계획에 반영하는 전문가 실습 · 2026-12-01

Windows Chrome 1,280px·1,440px 창과 640px·720px 분할 창에서 **지난 검토로 다음 변경 계획을 어떻게 세울까?**의 사본으로 두 후보를 실행했다. 실습 페이지에서 관찰한 실제 저장 POST는 C에서 정상 입력 1회·공백 입력 1회였다. 첫 보고서는 배포 보류였다. 같은 시험 대화에서 D를 요청했을 때 C의 개선 제안이 계획 담당에게 전달됐고, 대기 화면에 C의 실패 횟수와 공백 입력을 먼저 확인할 순서가 표시됐다. D에서 공백 입력은 0회, 정상 입력은 1회였다. 두 입력의 근거를 제출해 배포 권고를 받았고, 내려받은 Markdown과 화면 결과가 일치했다. 모델 응답은 고정하고 저장 요청, 워커, 기억 저장소, 보고서 생성은 실제 경로를 사용했다. [브라우저 시험](../tests/release-review-cycle-browser.ts)

잘못된 후보판, 누락, 잘못된 재시험 순서로 보류된 뒤에도 이전 실패 근거가 남았다. 올바른 재시험이 끝나면 해결된 실패의 우선순위가 해제됐다. 새 대화에서 D로 시작할 때는 C의 실패를 인용하지 않았다. ZIP은 임시 작업 폴더에 풀어 실패를 재현하고 수정 대상인 `booking-memo.mjs`만 바꿨다. 같은 테스트 명령에서 공백 입력이 첫 검증으로 올라왔고 두 시험이 모두 통과했다. [실행기 시험](../tests/release-cycle.test.ts) · [ZIP 및 수신기 시험](../tests/release-cycle-zip.test.ts)

전체 테스트 531개, 타입 검사, 프로덕션 빌드가 통과했다. 예제 목록, 작업실 탐색, 기존 고급 배포 판단 실습도 Windows Chrome에서 확인했다. Astryx 빌드 검사는 통과 14개, 경고·실패 0개였다.

## Agent 내보내기에서 블록별 모델과 환경변수 연결 · 2026-12-01

Windows Chrome의 1,280px·1,440px 창에서 AI 블록의 **고급 설정 → 별도 모델 직접 지정**을 선택하고 **Agent 내보내기**를 열었다. 환경변수 이름을 잘못 입력하면 다운로드가 비활성화되고, 올바른 이름을 넣은 뒤 640px·720px 분할 창에서 ZIP을 받았다. `.env`에는 `REVIEW_MODEL_API_KEY=` 한 줄이 들어 있었다. 저장한 설계에는 블록의 선택만 남았고, **메인 모델 사용**으로 되돌린 뒤 받은 ZIP에는 `.env`가 없었다. [브라우저 다운로드 시험](../tests/agent-export-browser.ts)

웹 시험 실행에서는 기본 설정인 블록과 별도 모델을 선택한 블록의 요청이 같은 서버 모델 ID를 사용했다. 응답은 모의 모델로 검증했다. ZIP 시험에서는 중첩 Workflow와 위임 역할의 단계별 매핑, 같은 환경변수 이름의 중복 제거를 확인했다. 전체 테스트 525개, 타입 검사와 프로덕션 빌드가 통과했다. Astryx 빌드 검사는 통과 14개, 경고·실패 0개였다. 외부 코딩 도구의 실제 모델 호출은 검증 범위에서 제외했다. [웹 실행 시험](../tests/engine-api.test.ts) · [ZIP 시험](../tests/export-model-zip.test.ts)

## Ruflo식 검토팀으로 변경안 배포 판단 · 2026-12-01

Windows Chrome에서 **예제 템플릿 → 소프트웨어 개발 → 고급 → 이 변경을 배포해도 될까?**로 사본을 만들었다. 1,280px 창과 640px 분할 창에서는 후보 B의 기본 코드·요구사항·테스트 기록으로 추가 질문 없이 배포 권고 보고서를 받았다. 1,440px 창에서 `테스트 기록`의 R2 줄만 삭제하고 720px 분할 창에서 “공백 입력 시 저장 요청이 1회 발생했다”고 회신했다. 같은 실행이 배포 보류로 끝났으며, 두 경우 모두 `배포-판단-보고서.md`의 본문이 저장된 답변과 일치했다. `pnpm run build` 뒤 `node --import tsx tests/release-change-review-browser.ts`로 두 경로를 재현할 수 있다. [브라우저 검사](../tests/release-change-review-browser.ts)

실행기 시험에서는 입력을 쿠폰 사례로 교체하고, 대표의 분담이 두 담당자에게 전달되어 모델 호출 두 개가 겹치는지 확인했다. 확인된 결함은 바로 보류하고, 한쪽 또는 양쪽에 근거가 부족하면 학습자의 회신을 받아 종합했다. 모의 모델을 사용했으며, 새 실습의 외부 도구 호출은 0건이었다. [회신·분기 시험](../tests/release-change-review.test.ts)

사본과 Agent ZIP에서 담당자별 Skill, 비교용 Ruflo 원문과 라이선스를 대조했다. ZIP에는 MCP 서버 설정이 없었으며, 배포 파일 목록에서 검토팀 Skill의 세 파일을 모두 확인했다. 전체 단위 테스트 513개, 타입 검사, 프로덕션 빌드와 기존 예제 목록 브라우저 회귀 검사가 통과했다. [사본·ZIP 검사](../tests/agent-export-data.test.ts) · [패키지 출처](../vendor/lesson-skills/README.md)

## 여러 Skill로 행사 질문지와 신입 안내문 만들기 · 2026-11-30

중급 실습 두 개를 추가해 예제 템플릿 34개를 확인했다. Windows Chrome의 1,280·1,440px 창에서 주제와 수준으로 각각 찾고, 640·720px 분할 창에서 키보드로 Matt Pocock의 Skill Atlas를 새 탭에 열어 본문을 확인한 뒤 실습 사본을 만들었다. 사본의 담당자에게 연결된 네 Skill의 본문과 내보낸 ZIP의 파일을 프로젝트 원본과 대조했다. [브라우저 실습 검사](../tests/multi-skill-lessons-browser.ts) · [사본과 ZIP 검사](../tests/agent-export-data.test.ts)

- **도서관 행사 접수**에서 대기 접수를 받는다는 답변과 대기 접수 여부부터 미정이라는 답변을 각각 제출했다. 접수 담당자가 회신한 뒤 `운영팀-질문지.md`를 받을 수 있었고 화면과 파일의 본문이 일치했다. 실행기 시험에서는 첫 요청을 미술관 야간 해설 사례로 바꿔, 새 행사와 회신이 질문지 작성 담당에게 전달되는지도 확인했다. [행사 접수 실행 시험](../tests/event-registration-template.test.ts)
- **현장 인터뷰 글쓰기**에서 서로 다른 첫 문장을 직접 입력해 `신입-안내문.md`의 도입과 대조했다. 실행기에서는 같은 메모로 1번과 2번 후보를 각각 골랐고, 우산 대여소 메모와 새 독자로 바꾼 경우까지 확인했다. `인터뷰-소재.md`는 중간 단계에 보관되고 최종 다운로드는 안내문 한 개였다. [인터뷰 글쓰기 실행 시험](../tests/interview-writing-template.test.ts)

브라우저 실행 4건은 로컬 모의 모델로 응답을 생성했다. 전체 단위 테스트 506개, 타입 검사, 프로덕션 빌드, 예제 목록과 외부 Skill 가이드 브라우저 회귀 검사 두 종이 통과했다. Astryx 빌드 검사는 통과 14개, 경고와 실패 0개였다.

## 편집기 블록 32종의 그림 설명 · 2026-11-30

색인에서 편집기 블록 32종의 이름을 하나씩 열어 실제 속성 사진, 번호가 가리키는 설정, 예제 흐름도와 조작 순서를 대조했다. ‘Workflow 재사용’은 사진에서 선택한 ‘내 자료로 안내하기’ 1판이 대출 문의에 답하는 예를 사용한다. [색인 브라우저 검사](../tests/workflow-guide-browser.ts) · [블록 및 이미지 검사](../tests/block-plates.test.ts)

‘Agent 팀’은 ‘두 담당자에게 병렬로 맡기기’ 예제에서 **팀 열기** 전후를 따로 촬영했다. 바깥 속성에서 팀의 목표와 최종 응답 담당을 찾고, 안쪽에서는 운영시간 담당과 회원증 담당의 결과가 대표 Agent로 이어지는 선을 확인할 수 있다. [속성과 설명 그림](ui-review/20261130/block-illustrated-team.webp) · [팀 내부 캔버스](ui-review/20261130/block-illustrated-team-inside.webp)

Windows Chrome 창 너비 1,440·1,280·640·390px에서 블록 속성 32장과 팀 내부 화면을 각각 열었다. 총 132개 화면에서 이미지를 읽을 수 있었고 도형 안의 글자는 잘리지 않았다. Esc로 닫은 128개 블록 설명에서 원래 버튼에 초점이 돌아왔다. 390px 창에서는 방향키로 내부 지도만 좌우로 움직이고 원본 링크로 전체 지도를 열 수 있었다.

단위 테스트 498개, 프로덕션 빌드, 타입 검사, 브라우저 회귀 시나리오 47개가 통과했다. 첫 실습 안내 회귀 검사는 현재 진행 상태에 맞는 3단계 주소와 탐색 버튼이 모두 표시된 후 다음 조작을 수행하도록 수정해 재검증했다. Astryx 빌드 검사는 통과 14개, 경고와 실패 0개였다.

## 블록·자료 체험 삭제 · 2026-11-30

블록·자료 찾아보기에서 체험 선택기와 예시 영역, ‘이름·수준으로 찾기’ 링크를 삭제했다. 색인에는 블록·자료 이름과 설명을 표시한다. 이전 체험의 입력값과 처리 결과는 독립된 실행기 회귀 검사에서 확인한다. [실행기 검사](../tests/engine-block-values.test.ts) · [가이드 회귀 검사](../tests/workflow-guide-browser.ts)

프로덕션 빌드와 단위 테스트 496개가 통과했다. Windows Chrome에서 삭제한 항목이 표시되지 않고 색인 검색과 자료 예제에서 돌아가기가 동작하는지 확인했다.

## 선택한 블록의 쓰임새와 결과 해설 · 2026-11-30

**블록·자료 찾아보기**에서 편집기 블록 32종의 쓰임새를 다시 썼다. 각 블록의 두 선택지에는 해당 결과를 읽는 데 필요한 해설을 붙였다. 조건 분기에서는 3권일 때 ‘3보다 큼’이 성립하지 않는 이유를, 파일 만들기에서는 같은 대출 목록을 CSV 표에서 읽을 때와 JSON의 ‘권수’ 항목에서 읽을 때의 차이를 보여 준다. 화면 낭독기도 결과와 해설을 함께 찾을 수 있게 연결했다. [조건 분기 화면](ui-review/20261130/block-explanation-branch.webp) · [파일 만들기 화면](ui-review/20261130/block-explanation-file.webp)

**기억 읽기·쓰기**에서는 ‘선호 지점’이 기억에 붙인 이름이고 ‘중앙관’이 꺼내 쓰는 값이라는 점을 설명한다. 시험에서 저장한 값을 다시 읽으려면 같은 시험 대화를 사용해야 한다. 게시한 Agent의 기억은 시험 대화와 별도로 사용자와 프로젝트마다 저장한다. [기억을 읽고 쓰는 코드](../src/server/runs.ts) · [64개 선택지의 화면 검사](../tests/workflow-guide-browser.ts)

단위 테스트 498개, 타입 검사, 프로덕션 빌드, 가이드 관련 브라우저 회귀 3개가 통과했다. Windows Chrome의 1,440px·1,280px·390px 창에서 두 선택지를 키보드로 전환하며 결과와 해설의 연결을 확인했다. Taste로 여섯 창 너비에서 54개 화면 상태를 측정했고 정렬과 가로 넘침 문제는 0건이었다.

## 블록 32종의 예시와 실제 실행 결과 · 2026-11-30

이전 브라우저 검사는 블록을 고르고 두 선택지를 바꿨을 때 화면에 표시되는 결과를 확인했다. 이번에는 편집기 목록의 32종을 기준으로 예시 64개의 입력, 필요한 설정과 연결, 실행 결과를 대조했다. 모델이 작성하는 문장과 점수는 시험용 응답으로 고정했다. 도서관 예약 조회는 로컬 MCP의 응답 형식을 확인했고, 취소 예시는 승인·거절에 따른 시험 도구의 호출 횟수를 확인했다.

| 블록 | 직접 확인한 동작 |
| --- | --- |
| 조건 분기 | `신청 권수 4권`이라는 문장으로는 `권수` 항목을 읽을 수 없었다. 가이드에 표시한 `{"권수":3}`은 일반 대출로, `{"권수":4}`는 직원 확인으로 이어졌다. |
| 파일 만들기 | JSON 파일에서 목록을 읽은 뒤 CSV와 JSON을 각각 만들었다. 두 파일의 이름과 전체 본문이 화면 예시와 일치했다. |
| 결과 평가 | 점수가 75일 때 기준 70에서는 `passed`가 참, 기준 80에서는 거짓이었다. 두 경우 모두 평가 결과를 반환했다. |
| 반복 처리와 필요한 Agent 만들기 | 지점 세 곳에 한도 2를 적용했다. 반복 처리는 첫 지점을 처리하기 전에 실패했다. 필요한 Agent 만들기는 누구에게도 일을 맡기기 전에 진행할 지점 두 곳을 물었다. |

문구나 입력 형식이 다시 어긋나는 경우를 잡도록 조건 분기, 파일 만들기, 값 변환, 문맥 정리·압축, 반복 처리, 필요한 Agent 만들기에 회귀 검사를 추가했다. [블록 입력·출력 시험](../tests/engine-block-values.test.ts) · [반복과 담당자 생성 시험](../tests/engine.test.ts)

단위 테스트 497개, 타입 검사, 프로덕션 빌드, 가이드 관련 브라우저 회귀 스크립트 3개가 통과했다. 로컬 HTTP 연결을 제한한 환경에서 실패한 단위 테스트 7개는 연결을 허용한 전체 재실행에서 통과했다. Windows Chrome의 1,440px·1,280px·390px 창에서 블록 32종과 자료 4종의 두 선택지, 키보드 조작, 설정 안내를 확인했다. [조건 분기 화면](ui-review/20261130/block-workshop.webp) · [JSON 파일 화면](ui-review/20261130/block-workshop-file.webp)

## 가이드 정렬과 블록 체험 · 2026-11-30

이전 빌드에서 1,440px 창의 상단 가이드는 x249.1부터 시작했지만 블록·메뉴 등 다섯 장의 본문은 x276.8부터 시작했다. 장에 공통으로 적용한 최대 너비를 제거하고, 가이드 본문 양끝과 상단 도구의 경계를 기준으로 Taste 정렬 검사를 실행했다. [비교 화면과 검사 재현 방법](ui-review/20261130/guide-taste-alignment.md)

Windows Chrome에서 블록 32종과 자료 4종을 고르고 두 가지 예시를 각각 조작했다. 조건 분기에서는 3권과 4권을 오갈 때 책 그림과 ‘일반 대출’·‘직원 확인’ 경로가 함께 바뀌었다. 파일 만들기에서는 같은 목록의 파일명과 본문이 CSV와 JSON으로 바뀌었다. 1,440px 밝은 테마 및 1,280px·390px 어두운 테마에서 각 결과와 설정 방법을 확인했다. [대출 권수와 갈림길](ui-review/20261130/block-workshop.webp) · [파일 형식에 따른 결과](ui-review/20261130/block-workshop-file.webp)

최종 프로덕션 빌드에서 여섯 장을 여섯 창 너비로 열고, 블록 체험과 색인의 추가 상태까지 54회 측정했다. 정렬 문제와 문서 가로 넘침은 0건이었다. 개발 서버에서 예제 목록이 열리기를 기다리던 회귀 시험이 한 번 시간 초과됐고, 최종 빌드에서 같은 시험을 다시 실행해 블록 체험·검색·예제 목록·편집기 이동이 모두 통과했다. [가이드 회귀 시험](../tests/workflow-guide-browser.ts)

단위 테스트 491개와 브라우저 회귀 스크립트 47개, 타입 검사와 프로덕션 빌드가 통과했다. Astryx 빌드 진단은 통과 14건, 경고 0건, 실패 0건이었다.

## 그림으로 시작하는 가이드 · 2026-11-30

도서관 방문객의 질문에서 **이용규정 펼치기**를 누르면 원문이 나오고, **안내원의 답 보기**를 누르면 그 원문으로 만든 답이 나온다. 키보드로 다음 장면과 이전 장면을 오가며 제목으로 초점이 옮겨지는지 확인했다. 편집기 실습을 펼치면 현재 화면에서 촬영한 그림의 표시와 실제 **예제로 시작하기** 버튼 위치가 일치한다. [이전 첫 화면](ui-review/20261130/guide-start.png) · [새 첫 장면](ui-review/20261130/story-desk.webp) · [안내원의 답](ui-review/20261130/story-answer.webp)

**다른 업무로 체험하기**에서 회의 메모의 마지막 줄을 ‘다음 회의에서 결정’에서 ‘오늘 인쇄하기로 결정’으로 바꿨다. 20부가 다음 회의 안건에서 확정 업무로 이동하고 인쇄 합계가 12부에서 32부로 바뀌었다. 모델 연결 없이 같은 선택을 되돌릴 수 있다. [회의록 체험 화면](ui-review/20261130/story-meeting.webp)

프로덕션 빌드에서 가이드 여섯 장을 Windows Chrome의 320·390·800·1,024·1,280·1,440px 창으로 열고 밝은 테마와 어두운 테마를 확인했다. 72개 조합에서 본문 가로 넘침과 페이지 오류가 없었다. 그림 확대 뒤 본문이 넓어지던 현상은 이미지 최대 너비와 실습 영역의 열 너비를 고쳐 다시 확인했다. Taste의 자동 정렬 검사는 가이드에 없는 `.wrap` 요소를 기준으로 삼아 판정에서 제외했다. 실제 초보 사용자를 대상으로 한 이해도 시험은 진행하지 않았다. [좁은 창의 첫 장면](ui-review/20261130/story-narrow.webp)

타입 검사, 프로덕션 빌드, 단위 테스트 490개가 통과했다. 같은 빌드에서 전체 브라우저 회귀 스크립트 47개를 격리된 시험 데이터로 실행해 마지막 트리거 시험까지 통과했다. 모델 응답은 시험용 응답을 사용했다. Astryx 빌드 진단은 통과 14건, 경고 0건, 실패 0건이었다. [가이드 동작 회귀](../tests/workflow-guide-browser.ts) · [시각 자료와 키보드 회귀](../tests/guide-visuals-browser.ts)

## 첫 실습부터 문제 해결까지의 가이드 · 2026-11-30

첫 화면에서 **예제로 시작하기**를 찾고, 회원증 질문의 답을 예제의 이용규정 원문과 대조했다. 세 장의 편집기 그림에서 해당 실습 단계로 이동하고, 실습 예제를 열어 같은 질문으로 작업 지시 변경 전후의 답변을 확인했다. **메뉴별 사용법**에서는 하려는 일 아홉 가지를 키보드로 선택해 메뉴 이름과 이동 주소를 확인했다. [이전 첫 화면](ui-review/20261130/guide-before.png) · [새 첫 실습 화면](ui-review/20261130/guide-start.png) · [사용 안내](FIRST_WORKFLOW_GUIDE.md)

**가이드 검색**에 화면의 증상을 입력해 해당 해결 순서로 이동했다. 증상 여섯 가지 각각에서 실제 캡처를 확대하고, 실습에서 열린 도움말은 원래 단계로 돌아가는지 확인했다. 문의 내용은 사용자가 편집해 복사하며, 클립보드 권한을 거부했을 때는 선택된 문장을 직접 복사할 수 있다. [문제 해결 화면](ui-review/20261130/guide-help.png) · [가이드 회귀 시험](../tests/workflow-guide-browser.ts)

Windows Chrome 1,280px와 1,440px에서 첫 화면에 시작 버튼이 보였다. 390px 창에서는 목차를 접어 시작 버튼을 위로 옮겼다. 키보드로 목차를 펼쳐 다른 장을 고르면 새 제목으로 초점이 이동한다. [좁은 창의 첫 실습](ui-review/20261130/guide-narrow.png) · [시각 자료와 키보드 검증](../tests/guide-visuals-browser.ts)

프로덕션 빌드의 여섯 장을 320·390·800·1,024·1,280·1,440px 창에서 밝은 테마와 어두운 테마로 열었다. 72개 조합에서 문서의 가로 넘침이나 페이지 오류가 없었다. 그림 확대를 닫은 뒤 원래 버튼으로 돌아가는 동작과 검색 결과를 선택한 뒤 목적지 제목에 초점이 가는 동작을 별도로 확인했다. 실습 답변은 격리된 시험 응답을 사용했다. 실제 초보 사용자를 모집한 이해도 평가는 수행하지 않았다.

최종 소스에서 단위 테스트 490개와 타입 검사가 통과했다. 같은 프로덕션 빌드에서 격리된 데이터로 전체 브라우저 회귀 47개를 마지막 트리거 시험까지 완료했다. Astryx 빌드 진단은 통과 14건, 경고 0건, 실패 0건이었다.

## 외부 MCP 연결 확인과 도구 승인 · 2026-11-30

Windows Chrome 1,280px와 1,440px에서 새 등록 양식에 **연결 확인**이 있고 시험 주소와 수동 도구 입력란 세 개가 사라졌음을 확인했다. 공개 HTTP 주소는 확인 없이 등록했고, 공개 HTTPS 주소는 모의 확인 실패 후 등록했다. 도구 0개와 여러 개를 표시하고, 주소를 바꾼 뒤 도착한 이전 결과가 저장에 쓰이지 않는 것을 확인했다. API 시험에서는 같은 계정과 주소의 확인 결과만 해당 자료판에 저장되고, 주소 이동과 다른 계정에서는 그 결과가 적용되지 않았다. [등록 브라우저 시험](../tests/resource-library-browser.ts) · [등록 API 시험](../tests/domain-assets.test.ts)

Windows Chrome 1,440px의 시험 실행 승인 화면에 외부 서비스 변경 가능성, 사용 책임, 실제로 호출할 주소, 도구와 입력이 표시됐다. 키보드로 **거절**을 눌렀을 때 로컬 MCP에 도구 호출이 없었고, **허용**을 눌렀을 때 한 번 호출했다. 기존 연결판에 시험용 주소가 있으면 그 주소를 사용했고, 사본의 단일 주소는 시험과 실제 사용에서 각각 승인 후 호출했다. [공유 MCP 브라우저 시험](../tests/shared-mcp-copy-browser.ts) · [자료판과 실행 승인 시험](../tests/sharing-releases.test.ts)

`pnpm test` 490개와 `pnpm typecheck`, 격리 프로덕션 빌드, Astryx 빌드 진단이 통과했다. 공개 HTTP와 HTTPS의 전송은 모의 DNS와 HTTP 응답으로 확인하고 실제 인터넷 서버 호출은 생략했다. [공개 MCP 전송 시험](../tests/mcp-public-endpoint.test.ts)

## 일반 계정의 외부 MCP 등록 · 2026-11-30

Windows Chrome 1,280px와 1,440px에서 일반 계정으로 **도구 및 자료 → 자료 등록 → MCP 연결**을 열었다. 키보드로 연결 종류를 선택하고 HTTP 시험 주소의 저장 오류를 확인한 뒤 HTTPS 주소로 수정했다. 새 자료판은 **나만 사용**으로 저장됐고, 소유자가 새 판을 저장한 다음 **비밀 링크**와 **모두에게 공개** 범위에서 다른 계정으로 연결할 수 있었다. 기존 공유 MCP의 원본과 사본 실행, 사본의 서버 자격 증명 사용 제한도 확인했다. [자료함 시험](../tests/resource-library-browser.ts) · [공유 MCP 사본 시험](../tests/shared-mcp-copy-browser.ts)

`pnpm test` 487개와 `pnpm typecheck`가 통과했다. 두 브라우저 시험에 사용한 격리 프로덕션 빌드와 Astryx 빌드 진단도 통과했다. 새 공개 HTTPS 실행 경로는 모의 DNS와 HTTPS 응답으로 시험했다. 공개 IP 선택, 비공개 IP와 리디렉션 거절, 스트리밍 응답 처리와 서버 자격 증명 제외를 확인했다. 실제 인터넷의 MCP 서버에는 접속하지 않았다. [등록·공유 검증](../tests/domain-assets.test.ts) · [공개 MCP 호출 검증](../tests/mcp-public-endpoint.test.ts)

## 로그인 Taste 검사 및 Astryx 연결 · 2026-11-30

로그인 양식과 도서관 예시를 하나의 화면에 배치하고 헤더와 공통 좌우 여백을 적용했다. 좁은 창에서는 양식과 제출 버튼을 예시보다 먼저 읽고 조작할 수 있다. 키보드로 로그인 양식에 바로 이동한 뒤에도 공유 링크의 원래 위치가 유지된다. Astryx 중립 테마는 로그인 양식에 연결했다.

Taste Skill이 처음 보고한 22개를 항목별로 검토했다. 최종 판정은 `GATE: OPEN 2`다. 페이지 진입 애니메이션과 별도 연출 구간을 요구하는 두 항목이 남았고, 실제 동작을 확인한 초점과 창 높이 관련 4개는 예외로 기록했다. [22개 항목 검토와 최종 결과](ui-review/20261130/login-taste.md)

## 도면과 색인을 중심으로 재설계한 작업실 · 2026-11-30

로그인과 홈에서 질문 입력, 연결 자료, 답변을 차례로 선택하는 도해를 구현했다. 사용자가 선택한 블록의 실제 예문을 읽을 수 있다. 상단에는 제품 이름과 현재 위치를 두고 왼쪽 탐색은 접을 수 있게 했다. 프로젝트와 예제는 검색·분류 색인과 본문을 나눴고, 빈 자료함에서는 원문 작성이나 Skill 가져오기를 바로 시작할 수 있다. 자료를 연결 관계로 설명하는 방식은 Are.na의 기능 소개, 대표 콘텐츠와 찾아보기 목록의 역할을 나누는 방식은 Film at Lincoln Center의 프로그램 구성에서 참고했다. [홈·편집기 개편 전후 비교](ui-review/20261130/studio-before-after.jpg) · [Are.na](https://www.are.na/) · [Film at Lincoln Center](https://www.filmlinc.org/)

Windows Chrome의 1,440·1,280·1,024·800·768·390·320px 창에서 로그인, 가입, 작업실 홈, 편집기, 시험 실행, 프로젝트, 예제, 자료, 가이드와 외부 Skill 추천을 열었다. 문서 전체가 옆으로 밀리는 화면은 없었다. 키보드로 접은 메뉴에서 공유 Agent로 이동하고, 새로고침 뒤 접힘 상태가 유지되는지 확인했다. 390px에서 메뉴를 열면 이름이 다시 표시됐다. 예제 색인의 항목 정렬, 좁은 창의 가이드 제목 및 긴 Agent 이름의 줄바꿈은 촬영한 화면을 대조하며 수정했다.

공유 실행은 320~1,440px의 여섯 너비에서 처음 연 화면과 답변이 저장된 화면을 밝은 모드와 어두운 모드로 확인했다. 워커 실행 뒤 답변과 긴 표를 읽고 기록을 열고 닫았다. 도서관 시안에서는 대출 규정을 3권에서 5권으로 바꾸고 미리보기 답변과 재방문 홈에 같은 수치가 남는지 확인했다. 외부 모델 응답은 격리 시험값을 사용했다. [공유 실행 회귀](../tests/run-case-conversation-browser.ts)

캔버스를 그래프 바깥으로 크게 이동할 때 미니맵에서 현재 화면 위치를 잃는 현상을 수정했다. 1,280px·1,440px에서 배율 17%와 가로 6,000px 이동을 시험했다. 작업실에서는 탐색 영역과 긴 프로젝트 이름에 각각 **탐색 막대 접기**와 **이름 접기**라는 구별되는 버튼 이름을 사용한다. 가이드의 홈, 편집기, 질문 입력, 사본 만들기 안내 그림 12개와 강조 위치를 새 화면에서 측정했다. 과거 모델 실행을 인용한 사례 그림에는 당시 화면이 담겨 있다. [미니맵 회귀](../tests/canvas-zoom-browser.ts) · [첫 방문 안내 그림](../public/guide/captures/01-start.png)

빠른 키보드 입력에서 이전 동작이 예약한 초점 이동이 다음 동작의 초점을 빼앗는 두 경우를 재현했다. 복사한 블록을 옮긴 뒤 두 번 되돌릴 때는 원래 블록에, 빈 캔버스에 첫 블록을 추가할 때는 속성 탭에 초점이 남아야 한다. 패널이 실제로 갱신되는 시점에 초점을 이동하도록 수정한 뒤 두 입력 순서를 반복해 확인했다. [복사·추가·되돌리기 회귀](../tests/canvas-copy-browser.ts)

로그인에 대한 Taste Skill 자동 검사는 정렬 수정 뒤 미통과 항목이 23개에서 22개로 줄었다. 남은 항목에는 한 화면에 소개 섹션을 하나만 표시하는 규칙, 홍보 문구와 마지막 행동 버튼 요구, 양식과 도해의 서로 다른 열 경계, 라이브러리 CSS의 초점 규칙이 포함된다. 실행 중인 작업실에서 Tab으로 로그인 버튼에 접근했을 때 실제 초점 테두리는 3px 실선이었다.

`pnpm test` 단위 테스트 483개, `pnpm typecheck`, 프로덕션 빌드가 통과했다. Windows Chrome에서 같은 빌드와 격리된 데이터베이스를 사용해 브라우저 회귀 47개를 마지막 트리거 시험까지 완료했다. 첫 실행에서 공유 자료 시험이 프로젝트 로딩 중 빈 선택지를 읽는 경우를 확인했다. 첫 번째 팀 이름이 나타날 때까지 기다려 같은 이름을 검증하도록 고친 뒤 공유 자료, 공유 MCP 사본, 트리거 시험이 모두 통과했다. Astryx 빌드 진단은 실패 0건이며, 설치된 중립 테마가 연결되지 않았다는 경고 1건이 남았다. [공유 자료 연결 회귀](../tests/shared-resource-gallery-browser.ts) · [트리거 회귀](../tests/trigger-browser.ts)

## 작업실에서 시작하고 편집하고 결과 읽기 · 2026-11-30

Taste Skill을 적용해 로그인과 작업실 홈에 도서관 Workflow의 질문, 자료 참조, 답변을 배치했다. 홈에서 새 Agent, 입문 실습, 최근 작업으로 바로 이동할 수 있다. 좁은 편집기에서는 캔버스를 먼저 보여 주고, **블록 추가**와 **실습 목표**를 각각 펼칠 수 있다. 공유 실행은 첫 질문 입력과 답변 읽기에 필요한 공간을 넓혔다. 자료 상세 화면에서는 버전 선택과 원문을 함께 확인할 수 있고, 외부 Skill 추천은 이름·설명·작업으로 검색할 수 있다. 가이드의 첫 방문 및 예제 시작 그림을 새 화면에 맞췄다. 일부 편집기와 실행 안내에는 개편 전 화면을 담은 사례 그림이 남아 있다. [첫 방문](../public/guide/captures/01-start.png) · [예제 시작](../public/guide/captures/02-start-example.png)

Windows Chrome에서 1,440·1,280·1,024·800·768·390·320px로 로그인, 가입, 홈, 편집, 실행, 프로젝트, 예제, 자료, 가이드를 열어 문서 전체의 가로 넘침이 없는지 확인했다. Tab·Enter·Esc로 메뉴 초점 복귀, 본문과 캔버스 이동, 실습 목표 펼치기, 질문 입력을 확인했다. 공유 실행의 밝은 모드와 어두운 모드는 다섯 너비에서 검증했다. 실제 워커가 저장한 답변과 실행 기록을 열고, 긴 표가 표 안에서 스크롤되는지 확인했다. 격리 시험에서는 모델 응답을 고정했다. [편집기 회귀](../tests/editor-contracts-browser.ts) · [실행 대화 회귀](../tests/run-case-conversation-browser.ts) · [자료 관리 회귀](../tests/resource-library-browser.ts)

`pnpm test` 483개와 `pnpm test:browser` 47개 스크립트가 모두 통과했다. 브라우저 회귀는 프로덕션 빌드와 임시 데이터베이스에서 마지막 트리거 시험까지 완료했다. `pnpm typecheck`와 Astryx 빌드 진단도 통과했다. Astryx는 기본 중립 테마 패키지가 연결되지 않았다는 경고 한 건을 보고했다. [마지막 트리거 회귀](../tests/trigger-browser.ts)

로그인에 대한 Taste Skill 자동 검사는 소개 섹션과 홍보용 CTA 등 공개 홍보 페이지를 전제로 한 조건을 남겨 `GATE: OPEN 29`로 종료됐다. CSS 진단에서 표시한 초점 관련 항목은 Windows Chrome에서 Tab으로 로그인 버튼에 접근해 3px 초점 표시가 보이는 것을 확인했다.

## 장비 검수 Skill 참조와 전체 회귀 · 2026-11-30

장비 검수 중급·고급·전문가 사본에서 현재 `test-driven-development`의 `references/shared/testing-patterns.md`와 Agent Skills의 MIT 라이선스를 연결한다. 새 사본의 Skill 자료판과 ZIP에서 파일 경로와 바이트를 대조했고, 프로덕션 빌드의 파일 추적에 본문·참조 파일·라이선스가 포함된 것을 확인했다. [원본 Skill 패키지 시험](../tests/equipment-inspection-skills.test.ts) · [라이선스 출처](../vendor/lesson-skills/README.md)

첫 전체 브라우저 실행에서 확인한 두 편집기 문제도 재현해 수정했다. 2MB가 넘는 JSON의 입력란 미리보기와 캔버스의 긴 원문 발췌를 제한한 뒤, 저장한 초안의 원문이 가져온 파일과 일치하는 것을 확인했다. 캔버스의 경로 이름에는 너비 계산과 같은 글자 크기를 적용해 긴 한글 레이블의 잘림을 해결했다. [설계 가져오기 시험](../tests/editor-contracts-browser.ts) · [캔버스 경로 시험](../tests/canvas-wire-browser.ts)

최종 소스에서 `pnpm test` 483개와 `pnpm test:browser` 47개 스크립트가 모두 통과했다. 브라우저 검증은 Windows Chrome과 프로덕션 빌드, 임시 데이터베이스를 사용해 마지막 트리거 시험까지 실행했다. `pnpm typecheck`도 통과했다.

## 작업실 UI 개편 · 2026-11-30

Windows Chrome에서 1,440px와 1,280px 창, 1,024px·800px·768px 분할 창, 390px·320px 창으로 로그인, 작업실 홈, 편집기, 시험 실행, 예제 템플릿, 내 Agent, 도구 및 자료, 가이드, 외부 Skill 추천을 확인했다. 화면 전체에 가로 넘침이 없었다. 좁은 창에서 메뉴를 Esc로 닫아 메뉴 버튼에 초점이 돌아오고 **본문으로 이동**으로 작업실 본문을 선택할 수 있었다. 편집기의 **캔버스로 이동**을 키보드로 실행하면 캔버스 제목에 초점이 놓였고, **시험 실행** 후에는 질문 입력란이 화면에 보였다. 소개 실습의 여섯 안내 그림을 현재 화면에 맞췄다. [첫 화면의 가이드 위치](../public/guide/captures/01-start.png) · [질문 입력 화면](../public/guide/captures/03-question.png)

공유 실행 화면은 1,440px·1,280px·1,024px·768px·390px의 두 색상 모드에서 첫 질문, 답변, 실행 기록과 표 내부 스크롤을 확인했다. 대화 복원, 실행 재시도, 결과 파일 다운로드, 가이드의 키보드 탐색과 캔버스 드래그 시험이 통과했다. 최종 빌드에서 자료의 원문 미리보기, 버전 고정, 공유 사본, 휴지통 복원도 확인했다. 실제 모델 호출은 격리된 시험 응답으로 대체했다. [실행 이력 시험](../tests/run-case-conversation-browser.ts) · [가이드 시험](../tests/workflow-guide-browser.ts) · [캔버스 조작 시험](../tests/canvas-gesture-browser.ts) · [자료 관리 시험](../tests/resource-library-browser.ts)

프로덕션 빌드, TypeScript 검사, Astryx 빌드 진단을 통과했다. 최종 빌드에서 가입·로그인, 공유 링크 복귀, 프로젝트 편집·공유·휴지통 복원 시험이 통과했다. Taste Skill 게이트는 로그인 페이지에 화면 전체를 채우는 첫 섹션, 상품 소개 문구와 마지막 CTA를 요구해 `GATE: OPEN 27`로 종료됐다. 실제 렌더링에서는 로그인 양식과 Workflow 예제를 나란히 배치하고 좁은 창에서 양식을 먼저 표시했다. 라이브러리 CSS 진단과 별도로 Windows Chrome에서 Tab으로 로그인 버튼에 접근하면 3px 초점 표시가 나타나는 것을 확인했다. 전체 단위 및 브라우저 시험은 작업 시작 전에 삭제된 `.agents/skills/test-driven-development/writing-good-tests.md`를 장비 검수 실습의 원본 Skill 파일로 열 때 중단됐다. [작업실 동작 시험](../tests/browser-smoke.ts) · [원본 Skill 읽기](../src/server/lesson-original-skills.ts) · [장비 검수 실습 브라우저 시험](../tests/equipment-inspection-starters-browser.ts)

## 외부 Skill 가이드 자동 등록 · 2026-11-29

개발 서버의 격리 사본에서 Windows Chrome 1,440px로 추천 목록을 연 다음 한글 파일명의 HTML을 추가했다. 새로고침으로 HTML 제목과 설명이 나타났고 새 탭에서 본문을 읽었다. 1,280px에서 같은 이름의 `.meta.json`에 표시 이름만 넣자 HTML 설명과 가이드 주소가 유지됐다. 설명과 본문을 수정해 새로고침으로 확인하고 HTML을 삭제하자 목록에서 빠졌고 해당 주소는 404를 반환했다. [폴더 탐색 시험](../tests/skill-guide-discovery.test.ts)

별도 배포 사본에서 빌드 후 가이드 한 개를 추가하고 Archify 소개와 HTML을 수정했다. 기존 배포에서는 목록 다섯 개와 이전 다운로드 바이트가 유지됐고 새 주소는 404였다. 다시 빌드해 실행하자 여섯 번째 가이드와 변경한 소개·본문이 반영됐다. 작업실의 기존 네 가이드는 이전 주소와 소개가 같았고, `AG-UI_Atlas.html`은 별도 설정 없이 다섯 번째로 표시됐다. 800px 분할 창 및 1,280px·1,440px에서 목록을 확인하고 다섯 가이드의 새 탭 열기와 오프라인 다운로드를 검증했다. 타입 검사와 전체 자동 시험 483개가 통과했다. [배포 시점 시험](../tests/skill-guide-snapshot.test.ts) · [브라우저 시험](../tests/external-skill-guides-browser.ts)

## 외부 Skill 추천과 HTML 가이드 · 2026-11-29

Windows Chrome의 1,280px·1,440px 창과 800px 분할 창에서 **도움말 → 가이드** 다음에 **외부 Skill 추천**이 표시됐다. 추천 목록의 네 항목에서 설명을 읽고 키보드로 **가이드 열기**와 **HTML 다운로드**에 접근했다. 각 가이드를 새 탭에서 읽고 닫았을 때 추천 목록은 같은 주소에 남았다. [추천 목록과 파일 검증](../tests/external-skill-guides-browser.ts) · [메뉴 및 브라우저 이력](../tests/browser-smoke.ts)

Archify, HyperFrames, Matt Pocock의 Skill Atlas, FFmpeg-Skill 가이드 네 개를 내려받아 원본과 파일명·바이트를 대조했다. 네 HTML 모두 오프라인 Chrome에서 본문을 읽을 수 있었고, Skill Atlas에서는 새 탭과 내려받은 파일 양쪽에서 **grilling** 장을 열고 전체 목록으로 돌아왔다.

## 예제와 도움말 메뉴 · 2026-11-29

Windows Chrome 1,280px·1,440px에서 왼쪽 메뉴의 **예제 → 예제 템플릿**과 **도움말 → 가이드**를 확인했다. 800px 분할 창에서도 메뉴 순서가 같았고 창 너비를 바꾼 뒤에도 현재 항목에 포커스가 유지됐다. 첫 방문 안내 그림을 다시 촬영하고 가이드 버튼과 모델 연결 상태의 강조 위치를 새 캡처에 맞췄다. [작업실 탐색 시험](../tests/browser-smoke.ts) · [첫 방문 안내 그림](../public/guide/captures/01-start.png)

가이드의 **메뉴별 사용법**에서 왼쪽 메뉴와 같은 순서로 여덟 항목이 나오고 **예제**와 **도움말** 아래에 각각 해당 항목이 표시됐다. 프로덕션 빌드와 가이드 그림 확대 시험도 통과했다. [메뉴별 사용법 시험](../tests/workflow-guide-browser.ts) · [안내 그림 시험](../tests/guide-visuals-browser.ts)

## 편집기의 설계 가져오기 · 2026-11-29

Windows Chrome의 1,280px·1,440px 창과 800px 분할 창에서 왼쪽 메뉴의 항목을 확인했다. 편집기의 **프로젝트 메뉴**를 열고 Tab으로 **설계 가져오기**에 도달했다. 바로 다음 항목은 **내보내기**였고, 가져오기 대화상자를 Esc로 닫으면 **프로젝트 메뉴**로 포커스가 돌아왔다. 두 프로젝트에서 서로 다른 설계를 **현재 초안에 적용**한 뒤 각각의 저장 내용을 대조했다. [메뉴 순서와 초안 저장 시험](../tests/browser-smoke.ts) · [편집기 파일 가져오기 시험](../tests/editor-contracts-browser.ts)

**새 Agent 만들기 → 기존 설계 JSON 가져오기**에서 잘못된 JSON을 선택하자 오류가 표시됐다. 유효한 파일로 다시 시도한 뒤 새 프로젝트에 저장된 이름과 블록 ID를 확인했다. [새 Agent 생성 시험](../tests/creation-sharing-browser.ts)

## 웹 개발 입문·초급·중급의 장비 반납 목록과 검수 알림 한 건 · 2026-11-29

Windows Chrome 1,280px·1,440px에서 인터넷 연결을 끄고 실습 HTML을 열었다. 입문 목록에 스캐너 한 대를 추가하고 장비 이름을 고친 뒤, 내려받은 JSON을 초급에서 불러왔다. 기본 장비 A-17과 B-08을 각각 검수하자 대상 장비만 완료가 됐고 처리 이력은 0건에서 1건으로 늘었다. 다른 장비와 모든 재대여 승인은 초기값과 일치했다. 중급에서 C-03의 승인 값만 바꾼 기록은 검증에 실패했고 보고서를 내려받을 수 없었다. 실제 고급 화면에서 A-17과 B-08의 알림을 각각 두 번 보내 수신 2회와 처리 이력 1건까지 확인했다. [중급 실습 화면](ui-review/20261129/equipment-inspection-starters-check.png) · [단건 검증 시험](../tests/inspection-starters.test.ts)

작업실에서 세 수준의 사본을 각각 열고 연결된 원본 Skill 본문을 대조했다. 640px·720px 분할 창에서 기록을 입력하고 결과 파일을 내려받았다. 실제 작업실 API·워커·SQLite를 사용했고 여섯 번의 모델 응답은 로컬 시험값으로 대체했다. 입문·초급 JSON 원문은 검토 후에도 보존됐고 중급 보고서에 실제 장비와 알림 ID가 들어갔다. 각 ZIP에 해당 원본 Skill과 부속 파일이 포함됐으며, ZIP의 독립 HTML은 배포 페이지와 바이트 단위로 일치했다. 전체 자동 테스트 477개, 타입 검사와 프로덕션 빌드가 통과했다. [작업실 브라우저 시험](../tests/equipment-inspection-starters-browser.ts) · [원본 Skill과 ZIP 시험](../tests/agent-export-data.test.ts) · [실습 사용법](../README.md#웹-개발-입문부터-중급까지-검수-알림-한-건-따라가기)

## 검수 알림이 뒤늦게 오거나 다시 오면 무엇이 남아야 할까? · 2026-11-29

Windows Chrome에서 인터넷 연결을 차단하고 독립 HTML을 열었다. 고급 개발 보고서를 직접 입력하고 점검 Skill 파일을 불러왔다. A-17과 B-08에 각각 세 상황을 재현해 매 시도 직후 장비 세 대의 검수 상태, 변경 순번, 재대여 승인, 처리 이력을 대조했다. 완료 알림 뒤에 늦게 도착한 시작 알림은 수신 기록에 남았고, 장비는 검수 완료·이력 1건이었다. 저장 직전 실패는 대기·0건에서 재전송 뒤 완료·1건이 됐다. 응답 유실은 첫 시도부터 완료·1건이었고 재전송은 중복으로 기록됐다. 두 결과 파일의 다운로드 내용도 검증했다. [독립 실습 화면](ui-review/20261129/equipment-inspection-recovery-example.png) · [오프라인 브라우저 시험](../tests/equipment-inspection-recovery-example-browser.ts)

1,280px와 1,440px 창에서 고급 작업실의 두 결과 파일을 전문가 사본으로 옮겼다. 640px와 720px 분할 창에서 실습 기록을 붙여 넣고 키보드로 보고서와 갱신된 Skill을 내려받았다. 두 수준 모두 여섯 담당이 배정된 원본 Skill을 읽었다. 작업실 API·SQLite·워커는 실제로 실행하고 모델 응답은 로컬 시험값으로 대체했다. [작업실 결과 화면](ui-review/20261129/equipment-inspection-recovery-workspace.png) · [고급에서 전문가까지의 브라우저 시험](../tests/equipment-inspection-recovery-catalog-browser.ts)

전체 자동 테스트 471개, 타입 검사와 프로덕션 빌드가 통과했다. 작업실 API와 독립 HTML의 배포 파일 목록에서 Markdown 갱신 모듈을 확인했다. ZIP에 포함된 원본 Skill 여섯 개의 본문과 부속 파일은 총 31개였다. 압축을 푼 폴더에서 실행한 HTTP 시험 세 건은 저장 직전 실패의 503 응답과 저장 후 응답 유실의 연결 종료를 재현하고, 매번 재전송 전에 수신기에서 장비 목록과 이력을 다시 조회했다. 점검 Skill을 다시 입력했을 때 기존 복구 점검 절은 한 번만 갱신됐고, 절 밖의 현장 규칙과 줄바꿈이 보존됐다. [HTTP 시험](../src/domain/inspection-recovery-webhook.test.mjs) · [Skill 갱신 시험](../tests/equipment-inspection-recovery.test.ts) · [실습 사용법](../README.md#전문가-실습에서-역순-도착과-실패-후-재전송-확인하기)

## 검수가 끝나면 장비 반납 목록은 어떻게 바뀔까? · 2026-11-29

Windows Chrome에서 외부 네트워크를 끄고 실습 HTML을 열었다. A-17의 검수 완료 알림을 두 번 입력했을 때 수신 기록은 두 건, 처리 이력은 한 건이었다. A-17의 검수 상태가 대기에서 완료로 바뀌었고 재대여 승인은 미승인이었다. 다른 두 장비의 상태도 초기값과 일치했다. 초기화 후 B-08을 대상으로 반복했고, 잘못된 JSON과 다른 장비에 같은 알림 ID를 쓴 경우 기존 이력이 보존됐다. ZIP에 동봉한 HTTP 테스트도 로컬 서버에 같은 알림을 두 번 POST해 같은 결과를 확인했다. [실습 결과 화면](ui-review/20261129/equipment-inspection-example.png) · [브라우저 시험](../tests/equipment-inspection-example-browser.ts) · [HTTP 시험](../src/domain/inspection-webhook.test.mjs)

1,280px·1,440px 창에서 **웹 개발 → 고급**을 선택해 사본을 만들고, 640px·720px 분할 창에서 A-17과 B-08의 검증 기록을 각각 붙여 넣었다. 각 실행에서 여섯 담당이 배정한 원본 Skill을 읽었고, 실측 기록이 담긴 개발 보고서와 점검용 `SKILL.md`를 내려받았다. 실제 작업실 API·SQLite·워커를 사용하고 외부 모델 응답은 로컬 시험값으로 대체했다. [작업실 결과 화면](ui-review/20261129/equipment-inspection-workspace.png) · [카탈로그와 작업실 시험](../tests/equipment-inspection-catalog-browser.ts)

자동 테스트 461개, 타입 검사, 프로덕션 빌드가 통과했다. 사본과 Agent ZIP에서 여섯 역할의 연결과 원본 본문·부속 파일 31개를 대조했다. 프로덕션 API의 배포 파일 목록에는 필요한 Skill과 HTTP 실습 파일이 포함됐고 로컬 작업실 DB와 환경 설정 파일은 제외됐다. [원본 대조와 배포 파일 검사](../tests/equipment-inspection-skills.test.ts) · [실습 사용법](../README.md#웹-개발-실습에서-검수-알림을-두-번-보내기)

## 장비 반납 입문 메모와 초급 담당자 확인 질문 · 2026-11-29

Windows Chrome의 1,280px·1,440px 창에서 두 예제를 선택해 사본을 만들고, 640px·720px 분할 창에서 키보드로 결과를 옮겼다. 스캐너 사례의 입문 메모를 초급에 붙여 넣었다. 창구 기록을 우선한 학습자는 재고 담당자에게 남길 상태를 첫 문항으로 물었다. 다음 작업조에 대여할 수 있는지 먼저 알고 싶은 학습자는 두 번째 답변에서 장비 대여 승인자를 지정했다. 두 실행 모두 내려받은 질문 본문을 중급의 **Agent에게 보낼 질문**에 붙여 넣어 해당 수신인의 **장비 담당자 회신** 대기까지 확인했다. 작업실 API·SQLite·워커를 실행했고 모델 응답은 시험용으로 고정했다. [입문 메모 화면](ui-review/20261129/equipment-return-memo.png) · [초급 확인 질문 화면](ui-review/20261129/equipment-return-learner-questions.png) · [브라우저 시험](../tests/equipment-return-starters-browser.ts)

전체 자동 테스트 451개, 타입 검사와 프로덕션 빌드가 통과했다. 입문의 메모 작성 단계와 초급의 세 문답·정리 단계에서 각각 지정한 Skill을 읽고, 작업실 사본과 ZIP의 원본 파일 여섯 개가 설치본과 바이트 단위로 일치했다. 프로젝터 반납 사례로 ZIP 지침도 수동 실습했다. 학습자가 두 번째 답변에서 수신인을 검수 담당자로 바꾸고 창구 기록을 우선하자, 중급 입력에서도 상태 기록을 먼저 묻고 17시 예약자에게 인도할 조건을 뒤에 물었다. [실습 사용법](../README.md#입문과-초급에서-담당자-확인-질문-준비하기) · [문답 흐름 시험](../tests/equipment-return-starters.test.ts) · [원본 대조 시험](../tests/agent-export-data.test.ts)

## 재대여 기준을 합의하면 어떤 판정이 달라질까? · 2026-11-28

Windows Chrome의 1,280px·1,440px 창에서 **업무 용어와 판단 기준 정리 → 전문가**로 사본을 만들었다. 640px·720px 분할 창에서 중급 문서 두 개, 고급 최종 판정표, 새 사례를 서로 다른 입력칸에 직접 넣어 스캐너 세 대를 판정했다. 봉인 훼손 시 재대여를 보류한다는 기존 규칙이 있으면 질문이 생략됐고, 내려받은 용어집과 규칙표가 입력 원문과 일치했다. [사용법](../README.md#전문가-실습에서-재대여-기준-합의하기) · [브라우저 시험](../tests/equipment-relending-agreement-browser.ts)

봉인에 관한 기준을 미확정으로 바꾼 실행에서는 질문지를 내려받고 담당자 회신을 입력했다. “봉인 정상 기록이 있으면 재대여 승인”이라는 답이 기존 K7과 신규 N8에 적용됐다. 봉인이 훼손된 신규 N9는 담당자가 아직 합의하지 않았다고 답해 미확정으로 남았다. 세 파일의 다운로드 내용이 작업실에 저장된 결과와 일치했고 분할 창에서도 키보드로 표를 스크롤할 수 있었다. 작업실 API·SQLite·워커는 실제 구성으로 실행했고 외부 모델 응답은 시험용으로 대체했다. [질문지 화면](ui-review/20261128/equipment-relending-agreement-questions.png) · [재판정표 화면](ui-review/20261128/equipment-relending-agreement-results.png)

중급의 예시 용어집·판단 규칙표와 고급의 실제 A~D 판정표를 전문가 실행기에 넣고 신규 사례 E를 추가했다. 각 단계의 실제 입력을 Codex 역할에 전달해 ZIP의 원본 Skill로 질문지, 갱신 문서 두 개, 재판정표를 작성했다. 가상 담당자가 정상 점검 결과 확인 시 승인, 충전기 미반납 시 보류로 회신하자 A·D·E는 승인, B는 보류가 됐다. C는 점검을 마쳤지만 정상 결과를 확인하지 못해 반납 완료와 재대여 미확정이 함께 기록됐다. 기존 네 장비의 이전 판정 여덟 개가 고급 표와 일치했다.

자동 테스트 444개, 타입 검사와 프로덕션 빌드가 통과했다. 두 원본 Skill은 역할별로 사본과 Agent ZIP에 연결됐고, 본문과 부속 파일 여섯 개가 설치본과 바이트 단위로 일치했다. [회신·분기 검증](../tests/equipment-relending-agreement.test.ts) · [원본 Skill 대조](../tests/agent-export-data.test.ts)

## 이 장비는 반납 완료일까, 다시 물어봐야 할까? · 2026-11-28

Windows Chrome에서 **업무 용어와 판단 기준 정리 → 고급**을 골라 사본을 만들고, 입력 양식에서 두 중급 문서 항목의 **여러 줄** 설정을 확인했다. 1,280px·1,440px 창과 640px·720px 분할 창에서 예시를 라벨 색상별 재대여 사례로 바꿔 실행했다. 용어집과 Markdown 규칙표를 별도 입력칸에 붙여 넣었을 때 작업실 API와 워커가 원문 줄바꿈을 보존했다. [실습 사용법](../README.md#고급-실습에서-여러-반납-사례-판정하기) · [브라우저 시험](../tests/equipment-return-cases-browser.ts)

황색 라벨의 재대여 보류와 점검 기록 누락 시 반납 상태를 모두 규정한 실행은 사례 판정 담당 한 명이 최종 표를 냈다. 같은 사례에서 그 두 조건을 미확정으로 두자 재질문 담당이 B의 점검 여부와 B·C에 공통인 재대여 조건만 물었다. 질문지를 내려받고 **같은 실행 이어가기**로 회신한 뒤 B의 반납 상태는 검수 종결로 바뀌었고 B·C의 재대여는 미확정으로 남았다. 화면의 최종 표와 내려받은 Markdown 원문이 일치했다. 실제 작업실 API·SQLite·워커를 사용했고 모델 응답은 시험용으로 대체했다. [질문지 대기 화면](ui-review/20261128/equipment-return-cases-follow-up.png) · [회신 후 판정표](ui-review/20261128/equipment-return-cases-results.png)

내보낸 Agent ZIP 안의 두 원본 Skill 파일 여섯 개를 설치본과 바이트 단위로 대조했다. Codex에서 ZIP의 세 역할을 실행하고 중급의 예시 문서와 가상 담당자 회신을 제공했다. 네 대 중 C의 반납 상태만 ‘완료 여부 미확정’에서 ‘반납 완료’로 바뀌었다. B의 ‘충전기 미반납’ 메모와 장비 네 대의 재대여 미확정은 유지됐고, 최종 파일에 여덟 항목의 최초 판정과 회신 근거가 남았다. [원본 패키지 대조 시험](../tests/agent-export-data.test.ts) · [사례별 실행 시험](../tests/equipment-return-cases.test.ts)

자동 테스트 438개, 타입 검사와 프로덕션 빌드가 통과했다. 작업실 외부 모델로 실행하는 시험도 등록했다. 자동 승인 검토에서 프로젝트 프롬프트와 시험 입력을 외부 모델로 보내는 명령을 거절해 이 연동은 미확인이다. [외부 모델 시험](../tests/live-service.ts)

## 장비를 돌려받으면 반납이 끝난 걸까? · 2026-11-28

Windows Chrome 1,280px·1,440px 창에서 새 실습 주제 **업무 용어와 판단 기준 정리**를 고르고 중급 예제의 사본을 만들었다. 사본과 내려받은 Agent ZIP에서 질문지 작성 담당에게 `to-questionnaire`, 용어 정리 담당에게 `domain-modeling` 원본이 연결됐다. 두 원본의 본문과 부속 파일 여섯 개가 프로젝트 설치본과 일치했고, 프로덕션 API 배포 파일 목록에도 포함됐다. [카탈로그·다운로드 시험](../tests/equipment-return-browser.ts) · [원본과 ZIP 대조](../tests/agent-export-data.test.ts)

질문지 작성 뒤 회신을 기다리는 동안 키보드로 **질문지 내려받기**를 눌렀다. 받은 Markdown 파일과 화면에 표시된 질문 원문이 일치했고 실행은 대기 상태를 유지했다. 640px·720px 분할 창에서 회신을 보내자 같은 실행이 재개됐다. 세 문항에 대한 답변과 빈 줄을 붙여 넣었을 때 워커가 받은 원문에도 줄바꿈이 유지됐다. “아직 모른다”는 답변을 받은 규칙표에는 재대여 **미확정**, “보류한다”는 답변을 받은 규칙표에는 **보류**가 표시됐다. 규칙표의 열 머리글과 표 안의 가로 스크롤, 완료 후 질문지·용어집·판단 규칙표 파일을 확인했다. 실제 작업실 API·저장소·워커를 사용하고 외부 모델 응답만 시험용으로 대체했다. [질문지 대기 화면](ui-review/20261128/equipment-return-questionnaire.png) · [규칙표와 결과 파일](ui-review/20261128/equipment-return-results.png)

내보낸 Agent로도 질문지를 먼저 작성한 뒤 가상 장비 담당자의 회신을 제공했다. “본체를 받으면 반납 접수”, “본체와 충전기를 대조하고 점검하면 반납 완료”라는 답변은 용어집에 반영됐다. 충전기가 빠지면 접수 기록에 메모한다는 결정은 규칙표에 남았고, 아직 합의하지 않은 재대여 조건과 예외는 미확정으로 표시됐다.

자동 테스트 432개, 타입 검사와 프로덕션 빌드가 통과했다. 저장한 사본에서 질문지 작성 담당의 원본 Skill 연결을 바꾸면 그 연결을 전제로 한 안내도 빠지는지 확인했다. 작업실에 설정된 외부 모델로도 실행을 요청했으나 공급자가 첫 요청에 `credit_balance_exhausted`를 반환해 해당 모델의 응답은 확인하지 못했다. [회신·결과 파일 검증](../tests/equipment-return.test.ts) · [실제 모델 시나리오](../tests/live-service.ts)

## 리뷰 지적을 고치고 다시 검증하기 · 2026-11-28

**예제 템플릿 → 웹 디자인 개선 → 전문가**에서 전문가 실습 두 개를 확인했다. 새 예제의 전용 HTML 다운로드와 실제 프로덕션 응답이 일치했다. 사본에서 받은 ZIP의 수정 담당은 프로젝트에 설치된 `tdd` 원본을, 두 재검토 담당은 같은 `code-review` 원본을 참조했다. 두 Skill의 본문과 부속 파일은 프로젝트 설치본과 바이트 단위로 일치했다. [전문가 예제 선택 화면](ui-review/20261128/web-design-review-followup-catalog.png) · [카탈로그·ZIP 시험](../tests/web-design-catalog-browser.ts)

Windows Chrome에서 고급 사본을 실행한 뒤 최종 답변의 코딩 규칙 검토와 개선 기준 검토를 새 전문가 사본의 두 입력란에 옮겼다. 1,440px 창의 주문 사례에서는 두 지적을 입력하고 720px 분할 창에서 테스트 범위를 회신했다. 같은 실행에서 수정 담당이 두 지적을 받고, 두 재검토 담당자가 동일한 수정 기록을 받아 동시에 시작했다. 1,280px 창의 프로필 사례에서는 640px 분할 창에서 두 축에 **지적 없음**을 회신해 수정·재검토 담당자 호출 0회로 종료했다. 실제 작업실 API·SQLite·워커를 사용하고 외부 모델 응답만 시험용으로 고정했다. [고급 결과 인계 화면](ui-review/20261128/web-design-review-followup-handoff.png) · [지적별 재검토 결과](ui-review/20261128/web-design-review-followup-result.png)

전문가 실습 전용 HTML과 같은 시작본을 별도 폴더에 놓고 내보낸 Agent로 수정했다. ‘배송 중’을 선택하고 Shift+Tab과 Enter로 ‘전체’를 선택하면 세 주문이 복구됐지만 ‘배송 중’ 버튼에 선택 색상과 눌림 상태가 남아 테스트가 실패했다. 목록과 선택 표시가 같은 필터 값을 사용하도록 수정하자 1,280px·1,440px 창과 640px·720px 분할 창에서 같은 테스트가 통과했다. [수정 전 선택 표시](ui-review/20261128/web-design-review-followup-before.png) · [수정 후 선택 표시](ui-review/20261128/web-design-review-followup-after.png)

독립 재검토자 두 명에게 같은 수정 전후 차이(`3d8dae5...0a461a1`)와 실행 기록을 전달했다. 코딩 규칙 재검토에서는 선택 표시를 따로 보관하던 변수를 제거한 근거로 규칙 1을 해결로 판정했다. 개선 기준 재검토에서는 주문 세 건이 복구되고 ‘전체’만 선택됐다는 화면과 테스트 결과로 기준 1을 해결로 판정했다. 두 축 모두 남은 지적은 0건이었다.

자동 테스트 426개, 타입 검사와 프로덕션 빌드가 통과했다. 실제 공급자로도 실행을 요청했으나 첫 요청이 `credit_balance_exhausted`로 종료돼 해당 모델의 최종 응답은 미검증이다. [실행기 시험](../tests/web-design-review-followup.test.ts) · [실제 모델 시나리오](../tests/live-web-design.ts)

## 개선 기준을 테스트로 옮겨 화면 고치기 · 2026-11-28

Windows Chrome 1,280px·1,440px 창에서 **예제 템플릿 → 웹 디자인 개선 → 고급**에 세 예제가 표시됐다. 새 예제에서 사본을 만들고 직접 입력한 기준을 시험 사례로 저장한 뒤 다시 선택했다. 내려받은 ZIP에서 개발 담당은 `tdd`, 두 검토 담당은 동일한 `code-review`를 참조했다. Skill 본문과 부속 파일 여섯 개는 프로젝트 설치본과 바이트 단위로 일치했다. [카탈로그·다운로드 시험](../tests/web-design-catalog-browser.ts)

실행기에서 중급의 주문 목록 기준을 직접 입력하고 테스트 범위에 동의한 경우와, 프로필 저장 오류의 기대 결과를 회신으로 구체화한 경우를 시험했다. 개발 담당은 회신을 받은 뒤에 시작했다. 코딩 규칙 검토와 개선 기준 검토는 같은 개발 기록을 받아 동시에 실행됐다. 한쪽 검토가 실패하면 최종 보고도 중단됐다. 전체 자동 테스트 421개, 타입 검사와 프로덕션 빌드가 통과했다. 빌드의 API 배포 파일 목록에도 프로젝트에 설치된 두 원본 Skill의 파일 여섯 개가 포함됐다. [실행기 시험](../tests/web-design-tdd-review.test.ts) · [원본 파일과 ZIP 대조](../tests/agent-export-data.test.ts)

작업실 화면에서는 주문 목록 기준과 알림 설정 기준을 각각 직접 입력했다. 720px와 640px 분할 창에서 테스트 범위를 적고 Tab과 Enter로 **같은 실행 이어가기**를 눌렀다. 실제 API·저장소·워커에 외부 모델 응답만 시험용으로 대체해, 각 실행 번호가 유지되고 두 검토가 같은 개발 기록을 받아 동시에 시작되는 것을 확인했다. 최종 답변은 개발 기록, 코딩 규칙 검토, 개선 기준 검토를 각각 표시했다. [테스트 범위 확인 화면](ui-review/20261128/web-design-tdd-review-scope.png) · [두 검토 결과 화면](ui-review/20261128/web-design-tdd-review-result.png)

내보낸 Agent로 주문 관리 HTML의 별도 작업 사본을 수정했다. Windows Chrome에서 ‘배송 중’을 누르고 Tab을 누르면 포커스는 ‘배송 완료’에 있고 유리 물병 한 건이 남았지만, ‘배송 중’ 버튼은 선택 전과 똑같이 보였다. 이 관찰로 먼저 테스트 실패를 확인했다. 기존 주문 필터 값으로 눌림 상태와 선택 표시를 갱신한 뒤, 같은 테스트가 1,280px와 1,440px 창 및 640px와 720px 분할 창에서 통과했다. 이미지의 진한 배경은 선택된 필터를, 이웃 버튼의 테두리는 키보드 포커스를 나타낸다. [수정 전 주문 화면](ui-review/20261128/web-design-tdd-order-before.png) · [수정 후 주문 화면](ui-review/20261128/web-design-tdd-order-after.png)

별도 작업 사본의 같은 코드 차이(`d186d42...dd850c0`)와 실패·통과 기록을 내보낸 두 검토 역할에 전달했다. 코딩 규칙 검토자는 주문 필터의 단일 상태 값, 기본 Tab 이동과 포커스 테두리, 반품 목록의 기존 동작을 확인했다. 개선 기준 검토자는 선택 표시, 다음 버튼의 포커스, 유리 물병 한 행을 확인했다. 양쪽 모두 지적 사항은 0건이었다.

작업실에 설정된 모델의 응답도 요청했으나 공급자가 첫 요청에 `credit_balance_exhausted`를 반환했다. 해당 공급자가 생성한 최종 답변은 미검증이다. [실제 모델 시험](../tests/live-web-design.ts)

## 질문으로 화면 개선 기준 정하기 · 2026-11-28

Windows Chrome 1,280px·1,440px 창에서 **예제 템플릿 → 웹 디자인 개선 → 중급**에 표시되는 두 실습 중 **질문으로 화면 개선 기준 정하기**를 선택했다. 사본의 요구사항 확인 담당에는 `grilling`, 용어 정리 담당에는 `domain-modeling`이 연결됐다. 두 역할이 같은 **화면 동작 설명**을 참조했다. 내려받은 ZIP에서 역할별 지침과 원본 파일 여섯 개를 설치본과 대조했고 프로덕션 API의 배포 파일 목록에서도 여섯 경로를 확인했다. [카탈로그·ZIP 시험](../tests/web-design-catalog-browser.ts) · [원본 판과 파일 대조](../tests/agent-export-data.test.ts)

실행기 시험에서 모델이 작성한 질문이 회신 양식에 그대로 나타났고, 답변을 보내기 전까지 용어 정리 담당의 호출은 0회였다. “한 건인데 표시만 사라진다”와 “세 건으로 돌아간다”를 각각 회신해 같은 실행의 다음 담당자가 최초 요청·질문·해당 회신을 받는지 확인했다. 전체 자동 테스트 417개, 타입 검사와 프로덕션 빌드가 통과했다. 작업실에 설정된 실제 모델은 첫 요청에 `credit_balance_exhausted`를 반환해 해당 공급자의 생성 답변은 확인하지 못했다. [회신별 실행기 시험](../tests/web-design-questions.test.ts) · [실제 모델 시험](../tests/live-web-design.ts)

Windows Chrome에서 새 사본의 예시 질문을 보내고, 실행이 **응답 대기**일 때 창을 640px와 720px로 줄여 **사용자 답변**을 입력했다. Tab과 Enter로 **같은 실행 이어가기**를 선택하자 대기 중이던 실행이 완료됐다. 첫 시험은 선택 표시, 두 번째 시험은 필터 유지 기준으로 끝났다. 외부 모델 응답만 시험용으로 대체하고 실제 API·저장소·워커와 역할별 원문 전달을 확인했다. [질문 대기 화면](ui-review/20261128/web-design-questions-waiting.png) · [회신을 반영한 결과 화면](ui-review/20261128/web-design-questions-result.png)

새 사본에서 내보낸 ZIP을 풀어 두 역할을 실제 Codex Agent에 배정했다. 요구사항 확인 담당이 질문하기 전에는 시험 회신을 제공하지 않았다. “한 건 그대로이고 배송 중 선택 표시만 없어집니다”라고 회신하자 용어 정리 담당이 필터와 포커스의 뜻을 설명하고, Tab을 눌렀을 때 포커스만 이동하며 선택 표시와 유리 물병 한 건이 유지돼야 한다는 기준을 제시했다.

## 네 Agent가 읽는 주문 목록 동작 설명 · 2026-11-28

고급 **한 화면을 여러 Agent로 개선하기**의 새 사본에서 **주문 목록 동작 설명** 하나가 시각 디자인, 접근성 검토, UI 개발, 화면 검증 담당에게 연결됐다. Windows Chrome 1,280px·1,440px 창에서 **자료 원문**을 수정하고 **변경 적용**을 누른 뒤 새로고침했다. 수정 전후에 내려받은 ZIP마다 참고 자료 파일이 하나였고, 본문은 각각 내려받을 당시의 설명과 일치했다. 역할 파일 네 개가 모두 그 자료를 참조했다. [브라우저 편집·ZIP 시험](../tests/web-design-catalog-browser.ts)

저장한 사본에 “목록에 적용 중”을 표시해 달라고 적고 워커를 실행했다. 시험용 응답기로 받은 모델 요청 네 개 모두에 새 문장이 들어갔고 이전 설명의 주문 번호는 빠졌다. 실행기에서 프로필 편집 화면으로 설명과 질문을 바꿨을 때도 네 담당자가 새 설명을 받았다. 전체 자동 테스트 414개, 타입 검사와 프로덕션 빌드가 통과했다. 실제 모델로 주문 예시를 실행했을 때는 공급자 크레딧 소진으로 생성 답변을 확인하지 못했다. [워커의 요청 본문 시험](../tests/engine-api.test.ts) · [다른 화면 설명으로 바꾸는 시험](../tests/web-design-single-screen.test.ts)

## 한 화면을 여러 Agent로 개선하기 · 2026-11-28

Windows Chrome의 1,280px·1,440px 창에서 **예제 템플릿 → 웹 디자인 개선 → 고급**을 열어 고급 예제 두 개 중 **한 화면을 여러 Agent로 개선하기**를 선택했다. 각 창을 절반으로 줄여 키보드로 주문 관리 HTML을 내려받고 사본을 만들었다. 작업실에서 받은 ZIP에 역할 파일 네 개가 있었고, 역할별 Skill 배정과 원본 두 개의 본문·부속 파일을 설치본과 대조했다. [실습 상세 화면](ui-review/20261128/web-design-single-screen-1440.png) · [카탈로그와 ZIP 브라우저 시험](../tests/web-design-catalog-browser.ts)

주문 목록의 같은 코드와 재현 기록을 시각 디자인·접근성 담당에게 전달했다. 실행기 시험에서 두 검토가 동시에 시작되고, 둘 다 끝난 뒤 UI 개발 담당이 두 의견을 받았다. 한 검토가 실패한 경우 개발과 화면 검증이 시작되지 않았다. 자료와 질문을 프로필 편집 화면으로 바꿨을 때도 네 역할이 교체한 자료를 받았다. [단일 화면 실행 시험](../tests/web-design-single-screen.test.ts)

저장한 사본의 예시 질문을 워커로 실행했다. 시험용 모델 응답을 사용해 호출 직전 두 원본 Skill의 전문이 역할별로 전달되는지, 통합 변경안이 검증 담당자에게 전달되는지, 최종 답변에 네 역할의 이름과 응답이 남는지 확인했다. 전체 자동 테스트 414개, 타입 검사와 프로덕션 빌드가 통과했다. 작업실에 설정된 실제 모델로 같은 질문을 보냈을 때 공급자가 `credit_balance_exhausted`를 반환해 작업실 실모델의 생성 답변은 미검증이다. [저장한 사본의 워커 시험](../tests/engine-api.test.ts) · [실제 모델 시험 시나리오](../tests/live-web-design.ts)

별도 폴더에서 새 ZIP을 풀고 대표 Codex Agent가 예제 HTML 사본을 수정했다. 시각·접근성 담당이 병렬로 의견을 냈고 UI 개발 담당이 이를 합쳐 전달했다. 화면 검증 담당은 대표가 Windows Chrome에서 측정한 결과를 대조했다. 1,280px·1,440px와 분할 창 640px·720px에서 **배송 중**을 클릭하고 Tab을 누르면 체크 표시는 **배송 중**에 남고 포커스 테두리는 **배송 완료**로 이동했다. 주문은 ORD-1002 한 건이었다. 키보드로 **전체**를 선택하면 주문 세 건이 복구됐다. 브라우저의 버튼 이름과 눌림 상태를 확인했고 스크린리더 발화는 시험하지 않았다. [선택 상태와 포커스가 함께 보이는 주문 화면](ui-review/20261128/web-design-single-screen-order-result.png)

## 웹 디자인 Agent의 원본 Skill · 2026-11-28

Windows Chrome의 1,280px와 1,440px 창에서 다섯 수준의 새 사본을 만들었다. 실습 상세에서 원본 이름과 담당 블록을 확인하고, 편집기에서 연결된 원본의 전문을 설치본과 대조했다. 초급의 한국어 지침을 수정한 뒤에도 연결된 원본은 같은 판이었다. 원본 연결이 없는 사본에서는 한국어 실습 단계를 계속 사용할 수 있었다. [초급 상세 화면](ui-review/20261128/web-design-original-skill-1440.png) · [브라우저 시험](../tests/web-design-catalog-browser.ts)

고급 Agent ZIP의 두 `SKILL.md`, `LICENSE.txt`, `references/shared/accessibility-checklist.md` 네 파일은 설치본과 바이트 단위로 일치했다. 한 원본을 선택에서 빼면 해당 부속 파일도 제외됐다. 실제 저장한 고급 사본을 워커로 실행하고 모델 서비스로 나가는 요청을 시험 응답기로 받아 확인했다. 개발 요청에는 두 원본의 전문이, 검증 요청에는 `frontend-ui-engineering`의 전문이 담겼다. [사본·ZIP 시험](../tests/agent-export-data.test.ts) · [워커 요청 시험](../tests/engine-api.test.ts)

자동 테스트 409개, 타입 검사와 프로덕션 빌드가 통과했다. 프로덕션 API의 배포 파일 목록에서도 원본 네 파일을 확인했다. 별도로 고급 실습을 실제 모델로 실행했을 때 공급자가 `credit_balance_exhausted`를 반환해 생성 답변은 확인할 수 없었다.

## 웹 디자인 템플릿에서 Skill 적용하기 · 2026-11-28

Windows Chrome의 1,280px·1,440px 창에서 다섯 템플릿의 목록과 상세를 열어 Skill 이름·적용 예시·연결 블록을 대조했다. 각 사본에서 지침 원문과 연결을 확인했다. 초급 사본은 지침 수정 후 새로고침한 화면과 내려받은 ZIP에 같은 원문이 남았다. 입문 사본에서 Skill을 삭제하자 해당 지침을 읽으라는 실습 단계가 빠졌다. 분할 창에서 키보드로 예제 내려받기와 사본 만들기를 마쳤다. 자동 테스트 407개, 타입 검사, 프로덕션 빌드와 관련 브라우저 시험 3종이 통과했다. [초급 실습 상세 화면](ui-review/20261128/web-design-skill-template-1440.png) · [카탈로그·사본 브라우저 시험](../tests/web-design-catalog-browser.ts)

초급 사본의 **컴포넌트 개선 Skill**에 “선택 상태를 색과 글자로 함께 표시한다”를 추가하고 같은 질문으로 두 번 실행했다. 실행기 시험에서 두 번째 모델 요청에만 추가 문장이 들어갔다. 고급·전문가 실습에서는 조사·개발·검토 담당자의 요청에 해당 역할의 Skill 본문이 전달됐다. 전문가 ZIP에서 양쪽 화면 검토자는 같은 검증 Skill을 참조했다. 초급에서 Skill을 내보내기 선택에서 빼자 ZIP에서 원문이 빠졌고, 새 사본을 만들면 원래 지침을 읽을 수 있었다. [초급 실행 시험](../tests/web-design-starter-templates.test.ts) · [역할별 실행 시험](../tests/web-design-team-templates.test.ts) · [ZIP 검증](../tests/agent-export-data.test.ts)

실제 개선도 별도 작업 폴더에서 확인했다. 초급 사본의 지침에 선택된 버튼 옆에 “현재 적용”을 표시하도록 적고 ZIP을 내보냈다. 코딩 Agent가 압축을 푼 폴더의 지침으로 주문 관리 HTML을 수정했다. Windows Chrome의 1,280px·1,440px 창과 720px 분할 창에서 **배송 중**을 누르면 ORD-1002 한 건이 남았다. Shift+Tab으로 **전체**에 포커스를 옮긴 뒤에도 “현재 적용” 표시는 **배송 중**에만 남았다. Enter를 누르면 표시가 **전체**로 옮겨가고 주문 세 건이 복구됐다.

작업실의 실제 모델 시험에서는 첫 초급 요청에 공급자가 `credit_balance_exhausted`를 반환했다. 수정 전후 모델 응답 비교와 나머지 네 수준의 실모델 시험은 미검증이다. [실제 모델 시험 시나리오](../tests/live-web-design.ts)

## 웹 디자인 개선 예제 5종 · 2026-11-28

Windows Chrome의 1,280px·1,440px 창에서 **예제 템플릿 → 실습 주제 → 웹 디자인 개선**을 열었다. 주제만 선택하면 5개, 실습 수준까지 선택하면 해당 카드 1개가 표시됐다. 각 너비에서 다섯 사본을 독립적으로 만들고 기본 시험 질문과 기대 결과를 확인했다. 내려받은 ZIP 10개의 단계별 조사·수정·검증 범위와 전문가의 역할 파일 3개를 대조했다. 창을 절반으로 줄여 키보드로 HTML을 내려받고 사본을 시작했다. [카탈로그·사본·ZIP 시험](../tests/web-design-catalog-browser.ts)

초급 사본에서 **내보낸 Agent의 프로젝트 작업**을 **없음**으로 고르고 다시 내보냈다. 새 ZIP에서 대표 Agent의 프로젝트 작업 단계와 README의 프로젝트 적용 절이 빠진 것을 확인했다.

내려받은 HTML은 실습 원본과 바이트가 일치했다. 오프라인에서 **배송 중**은 주문 1건, **접수**는 반품 1건을 보여 줬고, ‘없는상품’ 검색은 0건이었다. 두 창 너비에서 검색어를 지우고 키보드로 **전체**를 선택해 원래 목록으로 돌아왔다. 외부 네트워크 요청은 0건이었다. [주문·반품 예제 시험](../tests/web-design-example-browser.ts)

초급 ZIP을 새 폴더에 풀고 Codex에 그 폴더의 예제 HTML 한 파일을 지정해 주문 필터를 수정하도록 했다. 수정 전에는 선택 버튼에서 포커스를 옮기면 선택 상태를 구분하기 어려웠다. 수정 후에는 ‘배송 중’에 기존 탐색 버튼의 진한 녹색과 굵은 글씨가 적용됐고 선택 버튼의 `aria-pressed` 값은 `true`였다. 두 너비 모두 ORD-1002 한 건이 보이는 상태에서 Shift+Tab으로 **전체**로 이동해 Enter를 누르면 주문 3건이 다시 보였다. Codex가 실제 확인한 결과를 `outputs/컴포넌트-개선.md`에 기록했다.

자동 테스트 404개, 타입 검사, 프로덕션 빌드가 통과했다. 실행기 시험에서는 모의 모델로 주문 예제와 별도의 프로필 저장 폼·대화상자 사례를 실행했다. 중급의 추가 질문 후 재개와 전문가의 반영 범위·근거 입력을 확인했다. 실제 모델 시험은 첫 입문 요청에서 공급자가 `credit_balance_exhausted`를 반환해 중단됐다. 나머지 네 수준의 실제 모델 호출은 건너뛰었다. [입문~중급 실행기 시험](../tests/web-design-starter-templates.test.ts) · [고급·전문가 실행기 시험](../tests/web-design-team-templates.test.ts) · [실제 모델 시험](../tests/live-web-design.ts)

## 해·달 스위치와 첫 방문 테마 · 2026-11-28

격리한 Windows Chrome 프로필에서 저장값 없이 처음 열었을 때 라이트와 다크가 각각 당시 Windows 설정을 따랐다. 다크로 시작한 프로필은 Windows를 라이트로 바꾸고 Chrome을 완전히 닫았다가 열어도 다크였다. 앱의 자바스크립트 묶음 로딩을 막은 상태에서도 첫 화면에 저장한 모드가 적용됐다. 이미 라이트나 다크를 직접 고른 프로필은 반대 Windows 설정에서도 기존 값을 유지했다. 브라우저 저장소를 차단한 경우에는 열려 있는 페이지에서 선택이 유지됐다.

로그인, 작업실, 편집기를 390·1280·1440px 창에서 확인했다. 스위치의 클릭 영역은 72×40px이고 손잡이는 해와 달 사이에서 32px 이동했다. 키보드 포커스 윤곽은 3px였으며, `Space`와 `Enter`로 전환했다. 창 가로 넘침과 콘솔 오류는 0건이었다. 스위치 대상 axe 검사 6회에서 위반은 0건이었고, Windows 강제 색상에서도 아이콘과 손잡이가 구분됐다. [브라우저 회귀 코드](../tests/browser-smoke.ts)

타입 검사, 단위 테스트 396개, 프로덕션 빌드, Windows Chrome 스모크 테스트가 통과했다. 공유 Agent 실행 창을 열어 둔 상태에서 다른 탭의 스위치를 누르면 실행 창에도 새 테마가 적용됐다. [해·달 스위치의 두 상태](ui-review/20261128/theme-switch.png)

## 이전 3단계 테마 선택기 검증 · 2026-11-28

격리된 프로덕션 빌드에서 로그인 화면의 **화면 테마**를 다크로 고른 뒤 Chrome을 완전히 종료하고 같은 프로필로 다시 열었다. 운영체제가 밝은 설정이어도 앱 자바스크립트가 내려오기 전부터 로그인 폼이 저장한 다크 색상으로 표시됐다. **시스템 설정**으로 돌아가면 운영체제의 색상 변경을 즉시 따랐다. 브라우저 저장소를 차단했을 때도 현재 페이지에서 전환할 수 있었다.

1280px·1440px 편집기와 390px 분할 창에서 작업실 메뉴로 라이트·다크를 선택했다. 세 너비 모두 문서 가로 넘침은 0px였다. 공식 브라우저 스모크 테스트에서는 다른 탭의 작업실 메뉴에서 테마를 바꿨을 때 이미 열린 공유 Agent 실행 창에도 반영되는 것을 확인했다. 스모크 테스트, 타입 검사, 단위 테스트 396개와 프로덕션 빌드가 통과했다. [로그인·공유 화면 테마 회귀](../tests/browser-smoke.ts)

## PC 브라우저 검증 범위 적용 · 2026-11-28

작업실과 공유 Agent의 기본 브라우저 회귀 35개를 Windows PC용 Chrome에서 실행해 모두 통과했다. PC의 목록 편집과 키보드 조작, 공유 링크를 통한 가입, 응답 유실 후 재시도, Agent ZIP 다운로드를 확인했다.

타입 검사, 단위·통합 테스트 395개와 프로덕션 빌드가 통과했다. 브라우저 시험은 모델 호출을 끈 두 격리 빌드에 나누어 실행했다. 검증 도중 가이드·편집기 소스가 바뀌어 해당 화면과 자료함·승인 등 11개 시험은 두 번째 빌드에서 다시 확인했다. [브라우저 시험 목록](../scripts/test-browser.mjs) · [프로젝트 작업 지침](../AGENTS.md)

## 예제 템플릿의 수준·주제 선택 · 2026-11-27

격리된 프로덕션 서버에서 Chrome 너비를 1440px로 설정해 18가지 수준·주제 조합의 결과 수를 확인했다. 두 값이 **전체**이면 13개, 주제로만 고르면 **도서관** 8개와 **소프트웨어 개발** 5개였다. **중급**과 **소프트웨어 개발**을 함께 고르면 **오류 제보에서 빠진 정보 되묻기** 한 건이 표시됐다.

홈의 **예제 템플릿 보기**와 새 Agent의 **예제 템플릿에서 시작**으로 목록을 열었다. 상세에서 목록으로 돌아오면 수준·주제와 카드 포커스가 복원됐다. 타입 검사, 프로덕션 빌드와 자동 테스트 395개가 통과했다. [데스크톱 실습 목록 시험](../tests/home-lesson-browser.ts)

## 32종 최종 로컬 검증 · 2026-11-27

Studio 워커에서 34건을 완료하고 ZIP 155개를 대조했다. 같은 소스에서 독립 검증기가 SQLite 설계 86개를 다시 열어 129회 실행하고 각 ZIP을 비교했다. 두 검사 모두 편집기 블록 32종과 내부 유형 41개를 관찰했다. 자동 회귀는 390건이 모두 통과했다. 실제 Codex·Claude Code·OpenCode에서 ZIP의 Skill 등록을 확인했고, 세 클라이언트가 두 하위 역할의 결과를 회수했다. Codex 하위 세션에서 역할 Markdown을 직접 읽는 명령은 Windows 읽기 전용 정책으로 차단됐다. [32종별 결과와 산출물](AGENT_ZIP_COMPLETION.ko.md) · [클라이언트별 실측](../artifacts/agent-zip-audit/native-results.json)

같은 최종 소스에서 Chrome 화면 회귀 35개가 전부 통과했다. 내보내기의 실제 다운로드, 데스크톱 편집과 키보드, 게시 복구, 공유 자료와 MCP, 승인·CSV 다운로드, 예약·이벤트 시작을 검사했다. [35개 시험과 재시도 결과](../artifacts/agent-zip-audit/browser-results.json)

## 직전 Agent ZIP과 Studio 실행 대조 · 2026-11-27

편집기 블록 32종(내부 유형 41개)의 실행 기록을 단일·분할 ZIP과 대조했다. 판 번호·원문 회신, 실행 전체의 모델 호출과 동시 실행 한도, 민감정보 검사 뒤 대화 이력 처리를 검증했다. 전체 자동 시험 358개, 타입 검사, 격리 프로덕션 빌드와 데스크톱 폭의 Chrome 다운로드 시험이 통과했다. [블록별 결과와 남은 개선](AGENT_ZIP_BLOCK_AUDIT.ko.md)

전체 화면의 후속 검토에서는 공유·게시 판단, 긴 원문과 이름, 캔버스의 키보드·좌표 조작을 추가로 시험했다. [화면별 QA 보고서](QA-REPORT.md) · [개선 이력](IMPROVEMENT-LOG.md) · [디자인 시스템](DESIGN-SYSTEM.md)

## 작업실 디자인과 실습·연결도 · 2026-11-26

승인된 A안은 로그인, 작업실 홈, 탐색, Agent·자료 목록, 공유, 실행 패널에 공통으로 적용했다. 첫 방문에는 업무와 예제 중에서 시작하고, 재방문에는 마지막 프로젝트와 선택한 블록으로 돌아간다. B안의 실습 안내는 저장소에 들어 있는 13개 실습의 목표·단계·완료 기준을 사용한다. C안의 **전체 보기**는 현재 편집 중인 그래프에서 실행·데이터·참조 연결을 그린다. 호환성을 위해 기존 CSS와 Lucide, 네이티브 대화상자를 사용했다.

최종 제품 소스에서 `pnpm typecheck`와 `pnpm build`가 통과했다. `pnpm test`는 337건 모두 통과했고 건너뛴 시험은 없었다. 격리된 프로덕션 서버에서 실행한 `pnpm test:browser`는 브라우저 스크립트 34개를 모두 통과했다. 검증 사본에서 발생한 패키지 경로 충돌은 기존 잠금 파일과 오프라인 캐시로 복구한 뒤 최종 검증을 실행했다.

| 확인한 흐름 | 결과 |
|---|---|
| 첫 방문·재방문, 실습 | 13개 상세 화면의 단계와 완료 기준을 템플릿 정의와 대조했다. 키보드로 두 시작 방법을 선택하고, 사본을 만든 뒤 편집기로 돌아오는 경로를 확인했다. |
| 편집기 | 초급 사본의 실제 6개 블록과 5개 연결 묶음을 1440px에서 확인했다. 블록 목록, 연결 종류 강조, 전체 보기 종료 후 선택과 미적용 원문, 같은 계정·프로젝트의 보기 복원을 검사했다. |
| 시험 실행과 자료 | 초급 사본의 대출 한도 3권·5권, 인용, 생성 파일의 원문과 내려받은 내용을 비교했다. 자료함의 이전 판, 사본, 권한 철회, 검색 초기화, 읽기 재시도, 휴지통 복구를 검사했다. |
| 화면 크기와 접근성 | 1440px Chrome에서 로그인·작업실·대화상자·편집기·결과 패널을 확인했다. 페이지 가로 넘침, 콘솔 오류와 경고, 페이지 예외는 없었다. |

디자인 토큰에서 본문과 흰 표면 대비는 15.04:1, 보조문과 작업 배경은 6.05:1, 주요 버튼의 흰 글자는 7.62:1이었다. 입력 경계는 흰 표면과 3.22:1, 작업 배경과 3.02:1이었다. 화면 낭독기의 실제 음성 출력은 시험하지 않았다. [W3C 텍스트 대비](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [W3C 비텍스트 대비](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)

브라우저 시험은 격리 SQLite와 제품 API, 서버, 워커를 사용했다. 외부 모델 호출은 끄고 엔진과 기존 테스트용 모델 응답으로 화면 동작을 검증했다. 프로젝트에는 별도 lint 스크립트가 없다. Figma MCP의 Starter 호출 한도로 최종 프레임을 다시 가져올 수 없어, 승인된 로컬 상세 시안과 실제 제품 캡처를 비교했다.

## ZIP 공유 저장판과 근거의 원문 대조 · 2026-11-26

249블록 저장판을 두 번 참조하는 4블록 상위 설계에서 미리보기와 ZIP 다운로드가 성공했다. 상위 4단계와 하위 249단계가 담겼고, 두 호출은 같은 저장판을 참조했다. 고유한 블록 수와 깊이가 한도를 넘는 호출은 해당 단계에서 화면·README 준비 안내를 제공했다. 서로 다른 판, 한 도구를 선택하는 두 Agent의 MCP 권한, 단계 호출과 도구 호출의 복귀 위치를 확인했다. [공유 저장판 시험](../tests/agent-export-shared-editions.test.ts)

후보만 일치하면 `candidate_match`, 연결 원문 또는 회신한 원문의 지정 행까지 일치하면 `verified`가 됐다. **원문 대조 필수**에서 원문이 빠진 경우 해당 단계에서 회신을 기다렸고 잘못된 행은 근거 부족으로 처리했다. 발췌 파일과 등록 자료가 다른 경우, 동일 행의 두 위치 표기, 근거 상충, 혼합 출처, 기존 실행 기록의 표시도 확인했다. [엔진 시험](../tests/evidence-original.test.ts) · [설정·ZIP·표시 시험](../tests/agent-original-evidence-export.test.ts)

전체 자동 시험 336개와 타입 검사, 프로덕션 빌드가 통과했다. Chrome 1440px에서 실제 속성의 체크박스를 켜고 **Agent 내보내기 → ZIP 내려받기**로 받은 파일을 해제해 준비 항목과 공유 본문을 대조했다. 32개 메뉴·41개 내부 유형과 템플릿 13개로 만든 기존 표본 108개도 재검증했다. 세 클라이언트의 실제 모델로 수행하는 시험은 이번 검증 범위에서 제외했다. [브라우저 시험](../tests/agent-export-browser.ts) · [32종 대조표](AGENT_ZIP_BLOCK_AUDIT.ko.md)

## ZIP의 단계별 준비 요청과 결과 저장 · 2026-11-26

32개 메뉴의 내부 유형 41개를 단일·분할 지침으로, 기본 템플릿 13개를 기본 선택·전체 자료 제외로 내보내 총 108개 ZIP을 해제했다. 준비가 있는 74개 모두 공통 진입점이 README를 안내했다. 준비 항목 147건에서 화면의 선택 필터와 README의 문구·순서가 일치했고, 준비 링크 182개가 해당 앵커를 가리켰다. 같은 이름의 하위 작업과 위임 역할의 배정, 선택한 분기의 빠진 출구, MCP 판 선택, 병렬 대기와 실패를 구분하는 회귀 시험도 통과했다. [단계별 준비 시험](../tests/agent-stage-preparation-export.test.ts) · [자료별 준비 시험](../tests/export-resource-preparation.test.ts)

파일명이 `AGENTS.md`인 설계에서 실제 저장 후보는 `outputs/AGENTS.md`였다. Windows 임시 폴더에서 기존 결과와 이름이 겹칠 때 새 파일을 생성하는 방식을 시험해 `outputs/AGENTS (2).md`가 만들어지고 기존 두 파일의 내용이 보존되는 것을 확인했다. ZIP은 후속 단계에 설계 파일명·형식·저장한 본문을 전달하고, 최종 답변에 실제 경로를 안내한다. 실제 파일 쓰기는 로컬 시험 코드로 확인했다. [결과 파일 지침](../src/server/agent-output-instructions.ts) · [저장 경로 시험](../tests/agent-output-export.test.ts)

전체 자동 시험 318건과 타입 검사, 프로덕션 빌드가 통과했다. 해당 빌드에서 Chrome 1440px로 ZIP을 내려받아 자료 선택, 긴 설계의 단계 파일에서 README 준비 항목으로 가는 링크, 개발자·QA 역할 파일을 확인했다. 세 클라이언트의 실제 모델을 이용한 실행은 이번 회차의 검증 범위에 포함되지 않았다. [브라우저 시험](../tests/agent-export-browser.ts)

## Agent ZIP 초안의 실행 준비 안내 · 2026-11-26

Chrome의 1440px 화면에서 **Agent 내보내기**를 열고, 문서 선택을 해제하거나 다시 선택할 때 준비 목록이 바뀌는지 확인했다. 작업 목표가 비어 있는 초안에서도 **ZIP 내려받기**를 사용할 수 있었다. 내려받은 ZIP의 `README.md`에서 화면과 같은 단계, 준비할 작업, 이유를 확인했다. [브라우저 시험](../tests/agent-export-browser.ts)

끊어진 연결, 자기 자신을 호출하는 하위 Workflow, 비어 있는 설계, 정상적인 입력→답변 설계, 첨부·예약·이벤트·기억 저장소, Skill 상속, MCP 수동 등록·인증·선택 제외를 시험했다. 선택한 MCP 판에서 제공하지 않는 도구도 해당 호출 단계에 표시됐다. ZIP에서 선택하지 않은 MCP의 서버명·주소·도구 식별자가 준비 안내에 노출되지 않는지도 검사했다. 타입 검사, 프로덕션 빌드와 전체 자동 시험 301건이 통과했다. [내보내기 시험](../tests/agent-export-data.test.ts) · [설계별 준비](../tests/export-design-preparation.test.ts) · [자료별 준비](../tests/export-resource-preparation.test.ts)

## AI Agent 설계·실행 개선 67건 · 2026-11-26

합의한 67건의 재현 조건과 시험 파일을 원래 번호로 정리했다. 커밋 대상만 담은 사본에서 전체 자동 시험 245건이 통과했고, 건너뛴 시험은 0건이었다. TypeScript 검사와 프로덕션 빌드, 편집·도구 승인·대화 복구·자동 시작을 다루는 Chrome 시험 4종도 통과했다. [항목별 인수 기준](AGENT_ACCEPTANCE.ko.md)

격리한 운영 빌드에서 기본 Chrome 회귀 스크립트 34종을 나누어 실행했고, 수정한 사례는 다시 실행해 모두 통과했다. [브라우저 시험 목록](../scripts/test-browser.mjs)

Chrome에서 실행 도중 연결이 끊겨도 첫 질문과 다음 초안의 첨부가 각각 복구됐고, 병렬 질문은 표시 순서와 관계없이 회신할 수 있었다. 승인한 쓰기 작업 뒤에 다음 단계가 실패해도 화면에는 예약 번호와 실패 원인이 함께 남았다. [대화·회신 시험](../tests/run-recovery-browser.ts) · [도구 연결·승인 화면 시험](../tests/agent-decisions-browser.ts)

게시할 판의 시험 질문과 답변, 두 판의 독립적인 회신, 다른 탭의 오래된 저장 요청이 HTTP 409로 거절되는 동작을 확인했다. 편집기에서는 자동 저장 후에도 삭제 직전의 원문을 복구할 수 있었다. [편집기 시험](../tests/editor-contracts-browser.ts) · [버전·사본 시험](../tests/editor-run-contracts.test.ts)

마지막 통합 시험에서 실제 모델은 조회·취소·생성 중 `reservations.create`를 선택하고 《달빛 산책》과 호수관을 인자로 전달했다. 서비스의 승인 경로에 같은 회신을 두 번 보내고 두 워커가 동시에 처리하도록 했다. 격리된 SQLite와 도서관 MCP에서 승인 전 예약·영수증은 각각 0건, 승인 후에는 각각 1건이었다. 최종 답변에 적힌 예약 번호가 저장된 번호와 일치했다. 같은 요청을 별도로 시작해 거절하자 예약과 영수증은 추가되지 않았다. [실제 모델 통합 시험](../tests/live-tool-approval.ts)

## Agent ZIP의 위임·병렬 합류 · 2026-11-26

데스크톱(1440px) Chrome의 편집기에서 코드 검토 설계를 다운로드했다. 실제 ZIP에 개발자와 QA의 역할 원문이 각각 하나씩 있었고, 두 역할 모두 Codex·Claude Code·OpenCode 등록 파일에서 해당 원문을 참조했다. 원문 선택과 기존 단일·분할 지침 ZIP 다운로드도 함께 시험했다. [브라우저 시험](../tests/agent-export-browser.ts)

실제 클라이언트 세 가지에 격리된 임시 폴더와 로컬 모의 모델을 사용했다. 등록한 두 역할을 호출하고, 먼저 완료된 결과를 보관한 뒤 나머지 결과까지 수집하는 동작을 확인했다.

| 클라이언트 | 확인한 동작 |
|---|---|
| Codex CLI 0.171.0 | 신뢰한 프로젝트에서 두 역할을 발견하고 서로 다른 자식 세션을 시작했다. 두 번의 대기 호출에서 순차적으로 도착한 결과를 모아 최종 응답을 작성했다. 각 자식 세션의 지침에서 올바른 역할 원문 경로를 확인했다. 이 PC의 Windows 샌드박스가 셸 프로세스 시작을 차단해 자식이 역할 파일을 직접 여는 동작은 확인하지 못했다. |
| Claude Code 2.1.87 | 대표가 한 차수에 두 역할을 시작했다. 두 담당자가 각각 자기 역할 파일을 읽고 그 파일에만 있는 식별자를 돌려줬으며 대표가 두 결과를 모아 응답했다. |
| OpenCode 2.4.1 | 두 담당자가 서로 다른 역할 파일을 읽었다. 개발자가 먼저 완료됐고, 대표의 최종 결과에는 합류 입력 연결 순서대로 QA 결과와 개발자 결과가 담겼다. |

전체 자동 시험 236건이 통과했다. 회귀 시험에는 역할이 지정되지 않은 블록, 같은 역할의 작업 재사용, 하위 팀별 자료·도구 분리, 중첩 병렬과 합류 입력 순서, 일부 실패와 미완료 호출 처리가 포함된다. [역할 내보내기](../tests/agent-role-export.test.ts) · [클라이언트별 등록 파일](../tests/agent-role-files.test.ts) · [병렬·합류](../tests/agent-parallel-export.test.ts)

## Agent ZIP 단계별 지침 · 2026-11-26

기본 설계 13개를 미리보기 기본 선택으로 내보냈다. 9개는 `AGENTS.md` 한 파일에 단계 지침이 담겼고, 4개는 `workflow/`로 분리됐다. ‘사용자 요청을 기능 요구사항으로 바꾸기’는 52줄, 3,184바이트였다. ‘변경 영향 조사팀을 구성해 출시 판단하기’는 루트가 398줄·15,333바이트에서 30줄·3,368바이트로 줄었고, 23개 단계 파일에 전체 지침이 보존됐다.

200줄과 16,384바이트를 각각 경곗값에서 시험했다. 경곗값까지는 한 파일에 담겼고 한 줄이나 한 바이트를 더하면 분리됐다. 한글 UTF-8 크기, 이름이 같은 하위 작업, 분기별 목적지, 긴 업무 설명과 시작점 210개가 있는 설계에서 각 단계 파일의 상대 링크를 확인했다. 타입 검사·프로덕션 빌드·자동 시험 226건이 통과했다. [분리 기준과 탐색 시험](../tests/agent-zip.test.ts)

운영 빌드의 1440px Chrome에서 작은 설계와 큰 설계를 각각 내려받았다. 큰 설계는 `CLAUDE.md`가 `AGENTS.md`를 참조했고, 루트에서 시작 단계를 거쳐 해당 작업 지시 220줄이 있는 파일에 도달했다. [다운로드 시험](../tests/agent-export-browser.ts)

압축 해제한 시험 폴더에서 루트 → 시작 → 조건 분기 → 선택된 작업 → 종료 순으로 파일을 열고 선택된 작업에만 있는 식별자를 확인했다. 실제 Codex 모델을 사용하는 `node --import tsx tests/agent-export-live.ts codex split`은 이 Windows 환경에서 파일 읽기용 샌드박스 프로세스를 시작하지 못해 모델 응답까지 확인하지 못했다. 같은 프로세스 시작 오류가 기존 작업 폴더에서도 재현됐다. [클라이언트 실행 시험](../tests/agent-export-live.ts)

## Agent ZIP 내보내기 · 2026-11-26

Chrome의 1440px 화면에서 **Agent 내보내기 → ZIP 내려받기**를 확인했다. 자동 저장이 실패한 상태에서 대출 한도를 3권에서 5권으로 바꾸고 **변경 적용**을 누른 뒤 7권으로 다시 편집했다. ZIP에는 5권 원문이 들어갔다. 선택을 해제한 문서는 사용 단계와 다시 연결할 경로가 남았고, 원문은 빠졌다. 같은 화면의 기존 JSON 내보내기에서 편집 중인 7권 원문을 선택해 받을 수 있었다. [브라우저 시험](../tests/agent-export-browser.ts)

같은 편집기에서 MCP가 처음에는 모두 선택 해제되는지 확인했다. 서버 주소가 바뀌면 새 주소를 다시 선택해야 내려받을 수 있었다. 내려받은 ZIP에서 선택한 원격 연결의 세 클라이언트 설정, 수동 연결 안내, 공통 Skill 원문과 Claude용 참조를 대조했다. MCP를 모두 제외한 ZIP에는 서버 설정이 없었고 두 ZIP 모두 루트 실행 스크립트와 `runtime/` 폴더가 없었다. [브라우저 시험](../tests/agent-export-browser.ts)

Git 저장소가 없는 임시 폴더에 압축을 풀고 Codex CLI에서 새 작업을 시작했다. 시험 식별자는 채팅 입력에서 생략하고 ZIP의 지침에만 넣었다. Codex가 응답으로 그 식별자를 돌려줬다. Codex는 신뢰한 시험 폴더에서 선택한 MCP 주소와 허용 도구를 읽었다. 실제 모델 시험은 `node --import tsx tests/agent-export-live.ts codex`로 실행하며 마지막 인자로 `claude` 또는 `opencode`도 지정할 수 있다. [실제 모델 시험](../tests/agent-export-live.ts)

Claude Code에서 로컬 모의 모델로 보낸 첫 요청에 `AGENTS.md`의 시험 식별자가 포함돼 `CLAUDE.md`의 참조가 작동하는 것을 확인했다. 프로젝트 설정의 환경 변수에서 시험용 토큰을 읽고 로컬 MCP 서버에 연결하는 것도 확인했다. 실제 Claude 모델은 로그인 세션이 없어 호출하지 않았다.

OpenCode 2.4.1에서 같은 방식으로 내보낸 폴더를 열었다. 로컬 모의 모델에 보낸 요청에서 공통 지침의 제목과 Skill 식별자를 확인했고, Skill 목록에서 `.agents/skills/`의 원문도 확인했다. OpenCode는 `opencode.json`에서 선택한 MCP 서버를 읽고 로컬 모의 서버에 초기화와 도구 목록을 요청했다. [OpenCode 설정 호환 문서](https://opencode.ai/docs/migrate-v1/#mcp-servers)

타입 검사, 프로덕션 빌드, 전체 자동 시험 223건을 통과했다. 대상 시험에는 출시 판단 설계의 하위 작업에 연결한 자료·출력 필드·사용자 선택, 승인·거절, 권한 재검사, Skill 부속 파일의 바이트 보존이 포함된다. 브라우저는 최종 프로덕션 빌드에서 ZIP 다운로드와 같은 편집기의 JSON 내보내기 경로를 검증했다. 이전 전체 브라우저 시험에서는 모델을 끈 시험 서버가 지점 조사 실습의 업무 범위 판정을 완료하지 못해 대상 선택 전에 중단됐다. [ZIP 시험](../tests/agent-zip.test.ts) · [자료와 권한 시험](../tests/agent-export-data.test.ts) · [Skill 시험](../tests/agent-skill-export.test.ts) · [지점 조사 시험](../tests/dynamic-policy-browser.ts)

## 초기 Windows 인수 검증

초기 Windows 인수 검증에서는 타입 검사, 자동 시험 90건, Chromium 브라우저 시험을 통과했다. 기본 작업실의 웹·API 응답과 도서관 MCP의 조회·예약·취소 도구 등록을 확인했다.

| 사용자 요구사항 | 확인 방법과 결과 |
|---|---|
| 수준별 실습 변경 | 일곱 템플릿에서 팀 내부 블록까지 포함해 각 블록이 처음 추천되는 수준을 검사했다. Chromium에서는 변경된 다섯 실습과 이전에 만든 초급·동료 검토 사본의 편집기 안내를 확인했다. 내려받은 `대출안내.txt`의 UTF-8 본문을 화면의 답변·인용과 대조했다. [수준 검사](../tests/domain.test.ts) · [실습 안내](../tests/browser-smoke.ts) · [파일 다운로드](../tests/engine-run-browser.ts) |
| 휴지통에서 선택한 항목의 영구 삭제와 3일 보관 | 서버 시험에서는 삭제 후 72시간이 되기 1밀리초 전까지 복구할 수 있었고, 72시간에 도달하자 복구가 차단됐다. 격리된 작업실에서는 사용자가 휴지통을 열지 않아도 실행 워커가 만료 항목을 정리하는 것을 확인했다. [브라우저 시험](../tests/browser-smoke.ts) · [영구 삭제 서버 시험](../tests/project-purge.test.ts) |
| 내 Agent 휴지통과 복구 | 프로젝트 삭제 표식만 남기는 이전 방식으로 삭제한 프로젝트도 원래 ID, 설계, 버전, 개인 시험 사례를 유지한 채 복구했다. 소유자의 휴지통에서 검색하고 키보드로 복구한 뒤 원래 편집 화면을 열었다. 다른 계정의 휴지통에는 해당 프로젝트가 나타나지 않았다. 복구한 프로젝트는 비공개였으며 기존 비밀 링크와 자동 시작은 해제된 상태로 남았다. 같은 복구 요청을 다시 보내도 프로젝트 ID와 리비전은 그대로였다. 프로젝트를 다시 삭제한 뒤 첫 번째 삭제 때의 복구 요청을 보내자 서버는 409를 반환했다. [브라우저 시험](../tests/browser-smoke.ts) · [삭제·복구 서버 시험](../tests/project-deletion.test.ts) |
| 내 Agent에서 프로젝트 삭제 | 소유자만 삭제할 수 있음을 확인했다. Windows 브라우저에서 삭제 확인창을 취소하면 프로젝트가 유지됐다. 삭제를 확정하고 새로고침하면 목록에서 사라졌고 기존 공유 주소로 열 수 없었다. 이미 만든 독립 사본은 계속 실행할 수 있었다. 확인창을 연 뒤 프로젝트를 편집하거나 공유 설정을 바꾸면 서버는 삭제 요청을 거절했다. 삭제가 완료되면 자동 시작과 대기 작업도 중지됐다. 삭제 전에 시작한 모델 요청의 응답이 삭제 후 도착해도 후속 호출은 발생하지 않았다. [브라우저 시험](../tests/browser-smoke.ts) · [서버 회귀 시험](../tests/project-deletion.test.ts) |
| Windows 한 명령 설치·실행 | 패키지와 데이터베이스가 없는 별도 소스 사본에서 `start.cmd`를 실행했다. 잠금 파일에 기록된 버전으로 의존성을 설치한 뒤 웹 서버, 실행 워커, 도서관 MCP 서버를 시작했다. Chromium에서 시험 실행을 시작해 추가 질문에 답하고 파일을 내려받았다. [실행 스크립트](../scripts/start.mjs) |
| 편집기 배치와 블록·연결선 조작 | 데스크톱에서 포트를 마우스로 연결하고 키보드로 연결 이름을 수정했다. [브라우저 시험](../tests/browser-smoke.ts) |
| 수준별 추천과 입문 AI 작업 | 입문부터 전문가까지 추천 메뉴가 각각 4·8·18·29·32개인지 확인했다. 추천 수준을 바꾼 다섯 블록이 각각 어느 수준부터 메뉴에 표시되는지도 검사했다. 각 수준에서 AI 작업을 추가하고, 입문의 기본값인 **한 번 답하기**와 직접 선택한 **목표까지 반복**이 저장한 설계를 다시 열어도 유지되는지 확인했다. [수준별 목록](../tests/domain.test.ts) · [브라우저 시험](../tests/browser-smoke.ts) |
| 32개 메뉴, 기존 설계 호환 | 제작 메뉴 32개와 블록 참조 항목 수, 회신 기한, 담당자 선택을 검사했다. 답변 전달의 네 가지 종료 방식과 기존 종료 블록을 저장한 뒤 다시 실행해 출력과 종료 상태를 비교했다. 이전 형식의 오류 처리 설정 두 가지로 저장된 설계를 실행해 기존 연결을 따라 후속 단계가 진행되는지 확인했다. 브라우저에서 기존 노드의 상태·문구·연결선을 다시 열어 비교했다. 실행기 시험에서는 카탈로그의 41종 블록을 모두 실행해 결과를 확인했다. [카탈로그 검사](../tests/domain.test.ts) · [실행·회신 검사](../tests/engine-api.test.ts) · [블록 실행 검사](../tests/engine.test.ts) · [편집기 화면 검사](../tests/browser-smoke.ts) |
| 연결·속성·설계 검사와 이전 설계 호환 | 분기 이름, 전달할 필드, 포트 충돌, 자료 참조와 자동 정렬을 확인했다. 서로 다른 팀에서 블록 ID가 같은 경우도 검사했다. 이전 설계를 열어 블록 이름과 좌표가 유지되는지, 지원하지 않는 블록에 수정 안내가 나오는지 확인했다. [도메인](../tests/domain.test.ts) · [편집기](../src/ui/editor/graph.test.ts) |
| 입문부터 전문가까지 일곱 실습 | 회원증 답변 지시, 대출 한도 변경, 검색 후 추가 질문, 병렬 조사, 동료 검토, 동적 팀, 게시 판단의 일곱 템플릿을 각각 사본으로 열어 같은 실행기로 구동했다. 전문가 실습에서는 선택한 정책에 따라 조사 차수, 근거 부족 표시, 실행 중단이 달라지는지 확인했다. 게시 판단 실습에서는 게시 여부와 대상 버전이 기록되는지 확인했다. [실습 정의](../src/domain/templates.ts) · [실행 시험](../tests/engine.test.ts) · [게시 판단 이력 시험](../tests/release-exercise.test.ts) |
| 로그인·두 계정·개인/공개/비밀 링크 | 로그인 전에는 작업실과 공유 링크에 접근할 수 없었다. 로그인하거나 가입하면 원래 공유 주소로 돌아왔고, 로그아웃한 뒤에는 다른 탭에서도 접근이 차단됐다. 이전 게스트 작업은 가져올 수 있었고 다른 사용자의 실행은 열 수 없었다. 같은 비밀 링크에서 새 대화의 대출 한도는 3권 → 5권 → 3권으로 바뀌었고, 기존 대화는 시작 당시의 버전을 계속 사용했다. 비밀 링크를 철회한 뒤에도 이미 만든 독립 사본을 열 수 있었다. [브라우저](../tests/browser-smoke.ts) · [버전별 접근 권한](../tests/sharing-releases.test.ts) |
| 자료·Skill·MCP | Windows 브라우저에서 Skill ZIP을 등록하면서 `SKILL.md`의 지침과 코드 파일의 본문을 확인했다. Skill을 복사하고, 내보낸 ZIP에서 바이너리 파일의 바이트가 원본과 일치하는지 확인했다. 프로젝트 게시 시 참조 자료를 검사하는 서버 함수가 스크립트 실행이 필수인 Skill을 연결한 설계를 거절했다. MCP 연결에서 허용된 도구와 버전별 권한을 검사하는지, 사본에서 자격 증명 환경 변수 이름을 제외하는지도 확인했다. [자료함](../tests/resource-library-browser.ts) · [자산 검사](../tests/domain-assets.test.ts) · [MCP 권한](../tests/sharing-releases.test.ts) |
| RAG와 인용 | 검색 블록에서 바로 검색할 때와 Agent가 검색 도구를 고를 때 모두 색인 버전과 원문의 줄 번호를 확인했다. 서버 통합 시험에서는 작성자 계정, 방문자 계정, 이전 방식의 게스트 세션으로 각각 실행을 시작해 같은 공개 색인을 검색했다. 원문 공유를 철회한 뒤 방문자는 대기 중인 실행을 재개할 수 없었고, 실행 기록에서 기존 발췌문을 볼 수 없었다. 독립 사본에서는 검색을 계속할 수 있었다. 근거가 부족하거나 상충하는 경우, 원문에 없는 인용, 병렬 경로 하나에서 근거가 빠진 경우도 검사했다. [자료판·이력 통합 시험](../tests/rag-integration.test.ts) · [RAG 실행 시험](../tests/engine.test.ts) |
| 대기·승인·중지와 중복 방지 | 도서관 MCP가 예약과 처리 결과를 저장한 뒤 시험 코드가 응답 본문을 받았다. 시험 코드는 그 시점에 실행을 중지하고, 응답을 실행기에 넘기기 전에 오류를 일으켜 응답 유실을 재현했다. MCP를 다시 시작해 같은 작업을 재시도했을 때 예약이 한 건만 남았고, 중지한 실행이 보낸 후속 호출은 0건이었다. 서로 다른 블록에서 의도적으로 같은 인자로 요청했을 때는 예약이 각각 한 건씩 처리됐다. 만료 1밀리초 전에 접수한 회신을 워커가 만료 시각에 처리하자 실행이 완료됐다. 만료 시각에 도착한 회신은 거절됐고 해당 실행은 실패로 끝났다. [MCP 장애 복구](../tests/engine-mcp.test.ts) · [실행 큐](../tests/engine-api.test.ts) |
| 외부 MCP 연결 | 별도 HTTP 서버가 초기화 요청에 JSON으로 응답했다. 클라이언트는 응답 헤더로 받은 세션 ID를 다음 요청에 사용했다. 도구 호출의 응답 스트림에서는 요청 ID가 다른 결과를 건너뛰고 서버가 연결을 닫기 전에 해당 호출의 결과를 읽었다. [스트림 시험](../tests/mcp-stream.test.ts) · [전송 규격](https://modelcontextprotocol.io/specification/2025-03-26/basic/transports) |
| 실행 관찰·개인 시험·파일 | 회신을 기다리던 실행에 답을 보내 같은 실행을 재개했다. 생성 파일을 내려받았다. 공개 Agent의 질문에 첨부한 텍스트 파일은 지정한 버전의 하위 Workflow를 거쳐 원문 그대로 출력됐다. 본문이 38,000자를 넘는 텍스트 파일에 짧은 질문을 덧붙여 개인 시험 사례로 저장했다. 저장된 사례를 조회해 파일명, 본문, 질문이 그대로 남았는지 확인했다. 첨부 입력 한도는 파일명, 본문, 질문 등을 담은 JSON 문자열 전체 40,000자다. 문서 읽기는 텍스트·Markdown·CSV·JSON을 지원한다. [실행 화면](../tests/engine-run-browser.ts) · [실행기](../tests/engine-api.test.ts) |
| 시작 조건·Workflow 재사용 | 일정·이벤트 시작 조건을 등록하고 해제했다. 같은 이벤트가 다시 전달돼도 실행이 중복 생성되지 않는지 확인했다. 선택한 하위 Workflow의 게시 버전을 호출하고, 지정한 버전이 유지되는지 검사했다. 재귀 호출이 제한되고 공유 권한을 철회하면 대기 중인 실행을 재개할 수 없는지도 확인했다. [브라우저](../tests/trigger-browser.ts) · [서버](../tests/triggers.test.ts) · [사용법](triggers.md) |
| AI 설계 제안·수정 | 실제 모델이 빈 설계에 실행할 수 있는 블록 세 개를 제안했다. 담당자가 없는 항목도 포함하도록 조건을 수정해 저장했다. 기존 블록·좌표·연결선을 유지하면서 새 조건대로 실행되는지 확인했다. 요청 재전송, 게스트의 설계 제안 사용 한도, 실패 시 사용 한도 복구, 사용자가 직접 지정한 권한 유지 여부는 별도 회귀 시험에서 확인했다. [실제 모델 실행](../tests/live-service.ts) · [설계 제안 검사](../tests/proposal.test.ts) |

## 실제 OpenAI 모델 시험 결과

2026년 11월 21일, 당시 기록에서 ‘24시간 키’로 부른 프로젝트용 OpenAI API 키를 서버에 설정하고 기본 작업실을 재시작했다. `gpt-6-astra` 모델 정보를 조회하는 요청은 HTTP 200을 반환했다. 첫 실행은 `credit_balance_exhausted`로 종료됐다. 크레딧 지급 후 같은 입문 실습에서 “회원증을 처음 만들 때 무엇을 가져가나요?”라고 묻자 “회원증을 처음 만들 때는 신분증을 가져오시면 됩니다.”라는 실제 답변과 `completed` 상태를 확인했다.

같은 날 Windows에서 별도 웹 서버, 실행 워커, 도서관 MCP 서버를 시작했다. 임시 데이터베이스를 사용하는 이 환경에서 같은 모델로 설계 제안·수정과 일곱 실습을 실행했다. 당시 `pnpm test:live`의 8개 시나리오가 모두 통과했다. 이후 두 전문가 실습을 학습자가 직접 정책과 게시 여부를 결정하도록 바꿨다. 변경한 두 시나리오를 실제 모델로 다시 실행해 모두 통과했다. [실제 서비스 인수 시험](../tests/live-service.ts)

**설계 제안·수정** — 빈 설계에서 회의록 입력, AI 작업, 답변 전달 블록을 생성했다. 처음 생성한 설계를 실행하면 담당자가 정해진 항목만 출력됐다. 담당자가 없는 항목을 ‘미정’으로 표시하도록 처음 수정했을 때도 홍보 항목이 빠졌다. 완료 기준을 고쳐 담당자가 정해진 항목에는 이름을 적고, 담당자가 아직 없는 홍보 항목도 포함해 담당자를 ‘미정’으로 표시하도록 했다. 그런 다음 같은 원문을 다시 실행했다. 결과에는 확정된 ‘자료집 23권’과 담당자 ‘민걙’, 별도 항목인 ‘다음 달 홍보 담당자는 정해지지 않았음’과 담당자 ‘미정’이 함께 나왔다. [설계 생성기](../src/server/model.ts) · [완료 기준 저장](../src/server/proposal.ts)

### 수정된 일곱 템플릿 재시험

실습 화면의 완료 기준에 맞춰 실제 모델 시험을 보강한 뒤, 다른 작업실과 분리한 Windows 환경에서 `gpt-6-astra`로 아래 일곱 실습을 다시 실행했고 모두 통과했다. [실습별 완료 기준](../src/domain/templates.ts) · [실제 모델 시험](../tests/live-service.ts)

| 단계 | 실습 | 확인한 결과 |
|---|---|---|
| 입문 | 질문에서 답변까지 | 같은 회원증 질문을 두 번 보냈고, 두 답변 모두 준비물로 신분증을 안내했다. 지시를 바꾼 두 번째 실행에서는 답변 다음 줄에 회원증 안내문의 문장을 그대로 인용했다. |
| 초급 | 내 자료로 안내하기 | 같은 사본에서 규정을 바꾸기 전에는 3권, 바꾼 뒤에는 5권을 안내했다. 두 실행에서 내려받은 `대출안내.txt`의 본문은 각각 화면의 답변·인용과 일치했다. 기존 사본의 규정을 수정한 뒤 같은 템플릿에서 별도로 만든 새 사본은 여전히 3권을 안내했다. |
| 중급 | 근거 찾기와 추가 질문 | 대출 한도를 3권으로 안내했고, 인용에 표시된 자료 버전과 줄 번호가 원문과 일치했다. 분실물 안내문을 회신하면 같은 실행에서 보관 기간 14일을 인용했다. 지점명만 회신하면 보관 기간을 확인할 수 없다고 답했다. 시험 계정의 예약 조회에서는 실제 도서관 MCP가 반환한 빈 목록을 표시했다. |
| 고급 | 두 담당자에게 병렬로 맡기기 | 정상 실행에서는 토요일 운영시간을 오전 10시부터 오후 4시까지로, 회원증 준비물을 신분증으로 안내했다. 회원증 자료 연결을 해제하자 최종 답변은 운영시간을 그대로 안내하고 회원증 준비물만 미확인으로 표시했다. |
| 고급 | 동료 Agent와 초안 검토하기 | 두 담당자가 상대 초안의 폐관 시각을 원문에 따라 오후 6시에서 오후 4시로 고쳤다. 최종 안내문에도 회원증 준비물인 신분증이 포함됐다. 그 아래 두 검토 기록에는 각각 검토자, 검토한 상대 초안, 원문에 근거한 수정 이유가 표시됐다. |
| 전문가 | 지점 조사팀의 생성 한도와 실패 처리 설계 | 담당자를 총 4명까지, 한 번에 2명까지 생성하도록 설정해 두 차례에 걸쳐 네 곳을 조사했다. 총 2명, 한 번에 1명으로 줄이고 강변과 중앙을 선택했다. 수집 정책의 실행 결과에서 강변의 근거 부족, 중앙에서 확인한 내용, 선택하지 않은 호수·숲을 각각 표시했다. 같은 선택에 중단 정책을 적용하자 강변에서 멈췄고 다음 담당자 생성과 최종 정리는 실행되지 않았다. |
| 전문가 | 규정 변경 검증·게시·복구 | 대출·일요일 운영·분실물 사례를 비교해 일요일에 연다고 답한 후보판의 게시를 보류했다. 휴관 안내를 고친 3판을 게시하고 유지 판단을 기록한 뒤 1판으로 복구했다. 대상 버전과 판단 근거를 다시 열어 확인했다. 같은 비밀 링크에서 1판 게시 상태, 3판 게시 후, 1판 복구 후에 새 대화를 시작하면 각각 3권, 5권, 3권을 안내했다. 기존 대화는 시작 당시의 한도를 안내했다. |

위임·인계·동적 생성 때 지정된 역할이 모델에 전달되도록 실행기를 수정했다. 실행기 회귀 시험에서는 위임과 동적 생성의 결과가 기존 담당자에게 돌아오는지, 인계 후 새 담당자가 후속 단계를 맡는지 각각 확인했다. [역할 처리](../src/engine/operations.ts) · [실행기 시험](../tests/engine.test.ts)

전문가 실습을 바꾼 뒤 Windows의 Chromium에서 동적 정책을 선택하기 전에는 해당 실습의 사본을 만들 수 없음을 확인했다. **총 생성 한도**를 낮췄을 때 앞서 선택한 **동시 실행 한도**가 이를 넘으면 허용 범위 안에서 다시 고르도록 안내했다. 게시 실습에서는 1판과 2판에서 같은 시험 사례를 비교했다. 보류·게시·복구의 판단 이유는 공유 설정을 닫았다가 다시 열어도 남아 있었다. [브라우저 시험](../tests/browser-smoke.ts)

초급 **내 자료로 안내하기**와 고급 **동료 Agent와 초안 검토하기**의 블록 배치를 바꾼 뒤 두 실습을 실제 OpenAI 모델로 다시 실행했다. 초급에서는 규정을 수정한 사본이 5권을 안내했다. 원래 템플릿에서 만든 별도 사본은 3권을 안내했고, 템플릿의 원래 한도도 3권으로 유지됐다. 각 파일에는 해당 실행의 답변과 인용이 그대로 담겼다. 동료 검토에서는 두 담당자가 각각 상대 초안을 받아 토요일 폐관 시각을 원문에 따라 오후 4시로 고쳤다. 최종 답변에서 두 담당자의 이름, 실제 검토 대상과 각 검토 의견을 확인했다. 모의 모델을 사용한 회귀 시험에서는 두 검토자가 같은 의견을 쓰고 최종 정리 담당자가 두 이름을 모두 생략한 경우에도 각자의 제목 아래에 검토 기록이 남았다. [실제 모델 시험](../tests/live-service.ts) · [검토 기록 시험](../tests/engine.test.ts)

### 2026년 11월 22일 · 블록 변경 후 실습과 하위 Agent 재검증

격리한 작업실에서 OpenAI `gpt-6-astra`로 위 일곱 실습을 모두 실행했다. 입문에서는 작업 지시를, 초급에서는 자료 원문을 바꿔 전후 답변을 비교했다. 중급에서는 안내문을 회신했을 때만 분실물 보관 기간 14일을 확인했다. 고급에서는 자료 연결을 끊은 담당자와 자료가 연결된 담당자의 결과를 비교하고, 서로의 초안을 고친 두 검토 기록을 확인했다.

동적 Agent의 첫 시험에서는 사용자가 호수·숲도서관을 선택하지 않았는데도 모델이 제외 이유를 더 확인해야 한다고 답했다. 생성 블록을 수정해 처음 요청한 지점 수와 생성 한도 안에서 사용자가 고른 지점 수를 후속 블록에 전달했다. 재시험의 최종 답변에는 담당자 생성 한도 때문에 네 지점 중 두 곳만 조사했다는 설명, 강변도서관의 근거 부족, 호수·숲도서관을 선택하지 않은 사실이 각각 표시됐다.

게시 실습에서는 2판이 일요일 오전 10시부터 오후 4시까지 연다고 잘못 답해 게시를 보류했다. 일요일 휴관으로 고친 3판을 게시한 뒤 게시 버전을 1판으로 되돌렸다. 새 대화와 기존 대화에서 대출 한도를 각각 확인했다. [두 전문가 실습의 검증 코드](../tests/live-service.ts)

상위 팀에 연결한 Skill을 받을 담당자를 회원증 담당과 운영시간 담당으로 바꿔 두 차례 실행했다. 팀 목표에만 넣은 시험용 행사 표기는 두 담당자의 실제 답변에 모두 나왔다. Skill에만 넣은 확인 문구는 선택된 담당자만 답했고, 다른 담당자는 ‘지정 없음’이라고 답했다. 세 번째 실행에서 인계받은 담당자와 동적으로 만들어진 중앙도서관 담당자는 각자의 내부 Workflow에서 공통 행사 표기와 자신에게 전달된 Skill의 문구를 답변에 포함했다. 팀을 세 차례 실행해 담당자 답변 여섯 건을 확인했다. [담당자별 실제 모델 시험](../tests/live-team-inheritance.ts)

## 2026년 11월 25일 · 저장소와 로컬 실행 점검

기준 리비전은 `b89f308`이다. 앱 소스, 설정, 실행 스크립트, 테스트, 개발 문서를 검토하고 Windows에서 Node.js 26.5.0과 pnpm 12.16.1로 다음 항목을 확인했다.

| 항목 | 실행과 결과 |
|---|---|
| 설치와 빌드 | 격리 사본에서 `pnpm install --frozen-lockfile --offline`으로 기존 캐시를 사용해 설치했다. `pnpm build`가 성공했고 `.next/`가 생성됐다. |
| 개발·프로덕션 기동 | 모델 호출을 끄고 임시 포트에서 `pnpm dev`와 `pnpm start`를 실행했다. 두 모드에서 `/login`은 HTTP 200을 반환했다. 로그인하지 않고 `/`를 요청하자 서버는 `/login`으로 리디렉션하는 HTTP 307 응답을 반환했다. 각 모드의 임시 데이터 폴더에 `studio.sqlite`와 `library.sqlite`가 생성됐다. 기존 DB의 마이그레이션 동작은 소스 검토로 확인했다. [작업실 DB](../src/server/db.ts) · [도서관 DB](../src/mcp/server.ts) |
| 타입 검사와 회귀 시험 | `pnpm typecheck`가 통과했다. `pnpm test`는 모의 모델 응답과 임시 데이터를 사용했다. 첫 실행에서는 로컬 HTTP 연결이 제한돼 MCP 관련 6건이 실패했고, 루프백 연결을 허용한 재실행에서 191건 모두 통과했다. |
| 명령과 설정 검토 | `start.cmd`가 `scripts/start.mjs`를 호출하는 경로를 소스에서 확인했다. 이 리비전의 패키지에는 별도 린트·포맷 스크립트가 없었고, 저장소에는 앱용 CI 워크플로나 클라우드 배포 매니페스트가 없었다. [Windows 기동 명령](../start.cmd) · [패키지 스크립트](../package.json) |
| 브라우저와 실제 모델 시험 | 브라우저 전체 시나리오와 실제 OpenAI 모델 시험은 이 점검에서 생략했다. 위의 인수·실제 모델 시험 결과는 이전 점검 기록이다. |
| Codex 지침 로딩 | Codex CLI 0.171.0에서 `codex debug prompt-input`을 실행했다. 프로젝트 작업 지침과 개발 문서를 분리하기 전의 루트 `AGENTS.md`가 대상이었다. 당시 지침 본문과 Next.js·도구 선택 지침이 모델 입력에 포함된 것을 확인했다. |

## 2026년 11월 26일 · 새 Agent의 확인 질문

격리된 작업실의 Chromium에서 **새 Agent 만들기 → 한 문장으로 시작 → 초안 제안받기**를 확인했다. “안녕하세요”를 입력하자 **어떤 Agent를 만들고 싶으세요?** 입력란 하나가 열리고 커서가 이동했다. “회의 메모에서 결정 사항을 뽑아 줘”를 첫 요청으로 보내자 실제 모델이 **회의 메모 입력 → 결정 사항 추출 → 결정 사항 전달** 블록 3개와 연결 4개를 제안했고, 화면에 **설계 검사 통과**가 표시됐다. 같은 문장을 인사말의 보충 답변으로 보낸 실제 모델 API 시험도 통과했다. 해당 시험의 시나리오 ID는 `new-agent-intent`다. [실제 모델 시험](../tests/live-service.ts)

데스크톱 크기의 Chromium에서 모의 모델로 “네”라는 보충 답변을 보내고, 같은 입력란에서 회의 메모 요청으로 고쳐 초안을 받았다. 응답을 유실시킨 뒤 같은 탭에서 창을 닫았다 다시 열어 보충 답변과 저장된 초안을 복구했다. 프로젝트는 초안을 적용한 뒤 생성됐다. 프로덕션 빌드, 타입 검사, 자동 시험 193건과 생성·재시도 관련 브라우저 시험 두 묶음이 통과했다. [생성 화면 시험](../tests/creation-sharing-browser.ts) · [제안 복구 시험](../tests/home-lesson-browser.ts) · [서버 시험](../tests/proposal.test.ts)

## 2026년 11월 26일 · Agent 업무 범위와 설계 변경

격리된 프로덕션 작업실에서 실제 모델로 같은 질문을 두 Agent에 보냈다. 회의록 Agent는 “프랑스의 수도는 어디인가요?”에 회의록 업무를 안내했고, 범용 질의응답 Agent는 파리라고 답했다. 인쇄 결정과 점심 추천을 한 번에 요청하자 회의록에는 윤서가 안내문 17부를 인쇄한다는 결정이 남고 범위를 벗어난 요청을 제외했다는 안내가 붙었다. 별도 회의에서 점심 메뉴를 비빔밥으로 결정했다고 입력하자 그 결정도 기록했다. [실제 모델 시험의 agent-scope 시나리오](../tests/live-service.ts)

편집기와 회의록 가이드에 각각 인사와 일반 지식 질문을 보내면 변경할 내용을 한 번 물었다. “담당자가 없는 항목은 ‘배정 대기’로 표시해 줘”를 첫 요청으로 보내거나 보충 답변으로 보내면 모두 설계 검사를 통과했고, 회의록 작업 블록에 ‘배정 대기’가 반영됐다. 데스크톱 Chromium에서는 적용 전까지 기존 설계가 유지되는지, 답을 보충하는 동안 고친 회의 자료가 보존되는지, **프로젝트 메뉴 → Agent 업무 범위**에서 바꾼 설정이 새로고침 후에도 유지되는지 확인했다. [편집기·가이드 시험](../tests/editor-focus-proposal-browser.ts) · [업무 범위 설정 시험](../tests/agent-scope-browser.ts)

프로덕션 빌드, 타입 검사, 자동 시험 206개가 통과했다. 자동 시험은 혼합 요청에서 원문·첨부를 유지하는지, 제외한 부탁이 도구나 다음 대화로 전달되는지, 재시도가 앞선 판정을 유지하는지 확인한다. 결과 평가에서는 0점과 100점을 허용하고, 범위 밖 점수와 이유를 누락한 응답을 오류로 처리했다. [실행·평가 시험](../tests/agent-scope-run.test.ts) · [사본·버전·기존 초안 시험](../tests/agent-scope-storage.test.ts)

## 2026년 11월 26일 · 새 Agent 제안, 편집기 제안, 질문 실행

수정 전 실제 모델과 Chromium에서 **새 Agent → 초안 제안받기**에 “프랑스의 수도는 어디인가요?”를 입력하자 수도 답변용 블록 세 개가 제안됐다. 단발성 질문에 대해서는 맡길 업무를 한 번 확인하도록 설계 지시를 고쳤다. 업무를 보충하면 최종 담당 업무를 미리보기에서 확인할 수 있다. **연결 설정**을 펼치면 각 연결의 출발 블록과 도착 블록도 보인다. [생성 화면 시험](../tests/creation-sharing-browser.ts) · [실제 모델 시험](../tests/live-service.ts)

수정 후 격리된 작업실에서 세 버튼을 한 흐름으로 눌렀다. 수도 질문에는 어떤 Agent를 만들지 한 번 물었다. “회의 메모에서 결정 사항을 뽑아 줘”로 보충하자 **회의 메모 입력 → 결정 사항 추출 → 결정 사항 전달**과 연결선 4개가 보였고, 프로젝트는 적용을 누른 뒤 생성됐다. **AI 설계 → 변경 제안 받기**에서 담당자 표기를 변경하고 적용 전에는 저장된 그래프가 그대로인지 확인했다. 적용 후 **질문 실행**에 담당자가 정해지지 않은 인쇄 결정을 입력하자, 실제 모델의 결과 표에 ‘안내문 17부 인쇄’와 ‘배정 대기’가 같은 행에 표시됐다.

편집기에서 같은 ID를 가진 블록이 두 팀에 있을 때, 한 팀 안에서 받은 변경 제안이 루트에 적용되는 문제를 재현했다. 수정 후에는 현재 팀만 변경됐고, 전체 Workflow로 검사한 결과와 오류가 있는 팀·블록이 적용 전에 표시됐다. 데스크톱 Chromium에서 취소, 적용, 한 번의 실행 취소, 다른 팀의 설정 보존을 확인했다. 이 사례에서는 두 팀에 동일한 응답 조건을 만들기 위해 모델 응답을 고정했다. [편집기 브라우저 시험](../tests/editor-focus-proposal-browser.ts)

실제 서버 워커와 모의 모델로는 후속 질문의 첫 실행과 재시도에 전달된 이전 문답을 비교했다. 수정 전에는 재시도에서 금요일 회의 결정이 사라졌다. 수정 후에는 처음 질문할 때의 회의 결정을 참조했고, 그 뒤에 입력한 문답과 범위 밖 부탁은 전달되지 않았다. [재시도 회귀 시험](../tests/agent-scope-run.test.ts)

프로덕션 빌드와 타입 검사, 자동 시험 206개, 생성·편집·실행 관련 데스크톱 Chromium 시험 4개 묶음이 통과했다. 실제 모델 시나리오 `new-agent-intent`, `proposal`, `agent-scope`도 모두 통과했다.

<a id="reproduction-commands"></a>

## 재현 명령

실제 모델의 예약 도구 선택과 승인·실행을 확인하려면 프로젝트 루트에서 `node --import tsx tests/live-tool-approval.ts`를 실행하세요. 작업실 실행기와 같은 모델 설정을 사용합니다. 시험은 임시 SQLite 저장소와 로컬 도서관 MCP를 열고 시험 계정으로 ‘달빛 산책’을 호수관에서 수령하도록 요청합니다. 승인 전에는 예약이 0건이고, 같은 승인을 다시 전송하고 워커 두 개를 실행한 뒤에는 예약과 영수증이 각각 1건이어야 합니다. 새 요청을 거절하면 예약 수가 그대로여야 합니다. [실제 모델 통합 시험](../tests/live-tool-approval.ts)

공통 검증 명령과 브라우저 실행 조건은 README에서 확인한다. [검증](../README.md#verification)

실제 모델 시험 중 일부만 다시 실행하려면 PowerShell에서 `$env:STUDIO_LIVE_CASES = 'proposal,intermediate'`처럼 시나리오 ID를 쉼표로 구분해 지정한 뒤 `pnpm test:live`를 실행하세요. 필터를 설정한 뒤 전체 시나리오를 시험하려면 `Remove-Item Env:STUDIO_LIVE_CASES`로 필터를 해제하고 `pnpm test:live`를 다시 실행하세요. 필터를 설정하지 않았다면 `pnpm test:live`만 실행하세요.
