const axIssueCard = {title: 'AXBook 표준 대응과 이슈 카드', href: 'https://computing.euiyun.com/ax/chapters/process.html'};
const processMetrology = {title: 'ProcessBook 계측·결함·수율', href: 'https://semi.euiyun.com/process/chapters/metrology.html'};

export const processMetrologyMethod = `# AX 방식의 공정 계측 초동 대응

1. 계측 결과, LOT 공정 이력, 정비 기록과 교대 메모를 한 이슈 카드에 모읍니다. 카드에는 검토 대상, 관찰, 근거, 다음 조치와 담당자·기한을 남깁니다.
2. 측정값을 해당 기준판과 대조한 뒤 어느 공정을 거친 웨이퍼인지 이력에서 확인합니다. 증착 뒤 TNC는 측정한 막의 레이어, 노광·현상 뒤 OVL은 기준 레이어와 이번 레이어의 순서, 식각 뒤 OCD·CD·INS는 식각 레이어를 대조합니다. 각 근거에 원본 ID와 시각을 붙입니다.
3. 같은 웨이퍼·지점·장비에서 같은 기준판으로 측정한 최초 CD와 재측정값이 같은 방향으로 관리선을 넘으면 그 LOT를 먼저 확인합니다. 제품 규격도 따로 대조합니다. 검토 시간 구간에 같은 식각 장비·챔버·레시피·레이어를 거친 다른 LOT는 이력에 따라 추가 측정을 요청합니다.
4. OCD 모델판 불일치나 INS 기록 누락이 있으면 확인된 CD 경보와 함께 보완 요청을 인계합니다. 품질 담당자는 ‘보류 검토’ 또는 ‘추가 확인’을 선택하고 이유, 다음 담당자, 기한을 남깁니다. 보완이 필요한 경우 자료를 받은 뒤 최종 영향 범위와 LOT 처분을 판단합니다.

## 다섯 계측·검사 항목

| 항목 | 읽을 값과 비교 조건 |
| --- | --- |
| TNC (Thickness & Composition) | 증착 후 막 두께(nm)와 지정 원소의 조성(at%). 같은 박막, 원소와 각각의 기준판을 확인합니다. |
| OCD (Optical Critical Dimension) | 광학 모델로 추정한 형상. 타깃, 치수 정의, 모델판을 확인합니다. |
| CD (Critical Dimension) | 이 실습의 CD-SEM 선폭(nm). 위치, 레시피와 치수 정의를 확인합니다. OCD의 CD와 직접 대조하려면 타깃과 치수 정의가 일치해야 합니다. |
| OVL (Overlay) | 층간 정렬 오차(nm). 레이어 쌍과 X/Y 축을 기록합니다. |
| INS (Inspection) | 결함의 위치와 건수. 검사 범위와 레시피를 확인합니다. 건수 0은 실제 검사한 범위에 적용합니다. |

## 작업별 원문

- 이슈 카드와 역할·기한 [${axIssueCard.title}](${axIssueCard.href})
- 공통 용어와 식별자 [AXBook 공통 언어](https://computing.euiyun.com/ax/chapters/semantics.html)
- 비교 조건과 적용 기준판 [AXBook 실험 데이터](https://computing.euiyun.com/ax/chapters/experiments.html)
- 공정·계측·LOT 이력 연결 [AXBook 현장 AI](https://computing.euiyun.com/ax/chapters/shopfloor.html)
- 담당자 판단과 인계 [AXBook 사람의 승인 지점](https://computing.euiyun.com/ax/chapters/agents.html) · [결정이 필요한 보고](https://computing.euiyun.com/ax/chapters/reporting.html)
- 계측과 검사 결과 읽기 [${processMetrology.title}](${processMetrology.href}) · [ThinFilmBook](https://semi.euiyun.com/thinfilm/) · [EtchBook](https://semi.euiyun.com/etch/) · [YieldBook](https://semi.euiyun.com/yield/)
- 공정 관리선과 제품 규격 [NIST/SEMATECH 관리도](https://www.itl.nist.gov/div898/handbook/pmc/section3/pmc32.htm)
`;

const bookGroups = [
  {heading: '웨이퍼 제조와 계측', books: [
    ['제조 공정', 'process'], ['노광', 'litho'], ['식각', 'etch'], ['도핑', 'doping'],
    ['반도체 산화·박막 증착', 'thinfilm'], ['플라즈마 공학', 'plasma'], ['반도체 CMP·세정', 'cmp'], ['반도체 팹 인프라', 'infra'],
  ]},
  {heading: '품질과 후공정', books: [
    ['수율 분석', 'yield'], ['불량 분석', 'failure'], ['패키징', 'packaging'], ['반도체 검사', 'test'],
  ]},
  {heading: '소자, 설계와 응용', books: [
    ['반도체 소자', 'device'], ['디지털 회로', 'digital'], ['반도체 설계', 'design'], ['시스템 온 칩', 'soc'],
    ['아날로그 회로', 'analog'], ['소자 시뮬레이션', 'tcad'], ['메모리', 'memory'], ['이미지 센서용 광학', 'optics'],
    ['이미지 센서', 'sensor'], ['전력 반도체', 'power'], ['반도체 산업', 'industry'], ['GPU 칩 설계', 'gpu'],
  ]},
] as const;

function bookLink([title, path]: readonly [string, string]) {
  return {title, href: `https://semi.euiyun.com/${path}/`};
}

export const processMetrologyReadingLinks: readonly {title: string; href: string}[] = [
  axIssueCard, processMetrology, ...bookGroups.flatMap(({books}) => books.map(bookLink)),
];

export const semiconductorReadingList = [
  '# 반도체 기초 참고 자료',
  ...bookGroups.flatMap(({heading, books}) => [
    '', `## ${heading}`, '', ...books.map(bookLink).map(({title, href}) => `- [${title}](${href})`),
  ]),
].join('\n');
