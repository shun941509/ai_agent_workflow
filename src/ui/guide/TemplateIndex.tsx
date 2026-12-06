import { useState, type ReactNode } from 'react';
import { Link } from '@astryxdesign/core/Link';
import { BookOpen, ChartNoAxesCombined, ChevronRight, ClipboardCheck, ClipboardList, CodeXml, DatabaseBackup, Download, FileCheck, GitFork, Image, Inbox, Layers, LayoutDashboard, Monitor, Network, PackageCheck } from 'lucide-react';
import { lessonTopics, levels, type Lesson } from '../../domain/types';
import styles from './TemplateIndex.module.css';

type Example = Omit<Lesson, 'graph'>;

const webProjects = [
  {
    id: 'website-brief-studio', title: '요구사항으로 웹사이트 만들기',
    agentCommand: '/website-brief',
    description: '한국어로 필요한 페이지와 기능을 적고 구성안을 확인하세요. 완성한 웹사이트를 미리 보고 실행 가능한 전체 소스 ZIP을 받을 수 있습니다.',
    downloadLabel: '웹사이트 제작 예제 ZIP 내려받기',
    icon: Monitor,
    preview: '검색과 문의 메뉴가 있는 마을 기록실 웹사이트',
    previewHeight: 950,
    steps: ['요구사항 입력', '구성안 확인', '완성 사이트 미리보기'],
  },
  {
    id: 'web-project-maker', title: '웹 프로젝트 제작기',
    agentCommand: '/web-project',
    description: '프로젝트 이름과 입력 항목을 정하면, 그 항목으로 데이터를 관리하는 독립 웹앱의 전체 소스 ZIP을 만들 수 있습니다.',
    downloadLabel: '제작기 소스 ZIP 내려받기',
    icon: CodeXml,
    preview: '비품 대장의 항목 설계와 입력 화면 미리보기',
    previewHeight: 950,
    steps: ['입력 항목 설계', '입력 화면 확인', '웹앱 ZIP 받기'],
  },
  {
    id: 'web-development-starter', title: '개발 작업 대장',
    agentCommand: '/development-ledger',
    description: 'Python과 SQLite로 작업을 등록하고 검색하는 로컬 웹앱입니다. ZIP에 전체 소스, 테스트, 실행 가이드가 들어 있습니다.',
    downloadLabel: '전체 소스 ZIP 내려받기',
    icon: ClipboardList,
    preview: '샘플 작업과 검색 조건이 보이는 개발 작업 대장',
    previewHeight: 900,
    steps: ['작업 등록', '상태와 우선순위 선택', '작업 검색'],
  },
  {
    id: 'work-guide-site-maker', title: '업무 가이드 사이트 제작기',
    agentCommand: '/work-guide-site',
    description: '업무 문서에서 목차와 절차를 편집하세요. 검색과 체크리스트가 있는 가이드 사이트를 미리 보고 독립 실행용 ZIP으로 받을 수 있습니다.',
    downloadLabel: '가이드 제작기 ZIP 내려받기',
    icon: BookOpen,
    preview: '목차, 업무 절차, 체크리스트가 있는 사내 장비 반납 가이드',
    previewHeight: 900,
    steps: ['샘플 또는 원문 열기', '목차와 절차 편집', '완성 가이드 ZIP 받기'],
  },
  {
    id: 'opencode-workflow-map', title: 'OpenCode 프로젝트 흐름도',
    agentCommand: '/workflow-map "samples/typescript"',
    description: 'OpenCode Agent에게 프로젝트 경로를 알려 주세요. Agent가 workflow-map Skill로 HTML을 만들면 작업 전달 순서와 분기 조건, 근거 파일과 줄 번호를 확인할 수 있습니다.',
    downloadLabel: 'OpenCode 템플릿 받기',
    icon: GitFork,
    preview: 'Agent 간 작업 전달과 분기 조건, 선택한 단계의 근거 코드가 보이는 HTML 흐름도',
    previewHeight: 900,
    steps: ['OpenCode에서 템플릿 열기', 'Agent에게 흐름도 생성 요청', 'HTML에서 전달 근거 확인'],
  },
  {
    id: 'agent-answer-check', title: 'Agent 답변 변경 검증기',
    agentCommand: '/agent-answer-check',
    description: '로컬 JSON에 저장한 기준판과 후보판 답변을 같은 규칙으로 검사하세요. 새로 실패한 사례와 이유를 브라우저 보고서와 CSV에서 확인할 수 있습니다.',
    downloadLabel: '답변 변경 검증기 ZIP 내려받기',
    icon: ClipboardCheck,
    preview: '도서관 Agent의 기준판과 후보판 답변을 비교하고 빠진 인용을 보여 주는 보고서',
    previewHeight: 900,
    steps: ['샘플 또는 내 JSON 준비', 'OpenCode에서 두 판 검사', '결과 ZIP에서 보고서 확인'],
  },
  {
    id: 'customer-inquiry-review', title: '고객 문의 분류 결과 검토하기',
    agentCommand: '/customer-inquiry-review',
    description: '로컬 CSV의 문의마다 제안 분류와 근거 문구를 확인하세요. 분류를 승인·수정·보류한 뒤 확정 분류표와 변경 이력을 CSV로 받습니다.',
    downloadLabel: '문의 분류 검토 ZIP 내려받기',
    icon: Inbox,
    preview: '고객 문의 목록과 선택한 문의의 분류 제안, 근거 문구, 검토 도구가 보이는 화면',
    previewHeight: 900,
    steps: ['샘플 또는 내 문의 CSV 준비', '분류 제안 검토', '확정 분류표와 변경 이력 받기'],
  },
  {
    id: 'order-csv-check', title: '대시보드에 넣기 전 주문 CSV 검수하기',
    agentCommand: '/order-csv-check',
    description: '주문번호 중복, 필수값 누락, 잘못된 금액을 검사하세요. 원본 CSV의 행 번호와 오류 사유를 보고서에서 확인할 수 있습니다.',
    downloadLabel: '주문 CSV 검수 ZIP 내려받기',
    icon: FileCheck,
    preview: '원본 행 번호와 주문번호, 검사 항목, 오류 사유가 나열된 주문 CSV 검수 보고서',
    previewHeight: 900,
    steps: ['샘플 또는 내 주문 CSV 준비', 'OpenCode에서 주문 CSV 검사', '보고서에서 원본 행과 오류 사유 확인'],
  },
  {
    id: 'image-lossless-optimize', title: '이미지 무손실 최적화',
    agentCommand: '/image-lossless-optimize',
    description: 'OpenCode Agent로 로컬 PNG·JPEG의 형식, 해상도와 픽셀값을 유지하며 용량을 줄이세요. 용량이 줄어든 사본과 파일별 검증 내역을 받습니다.',
    downloadLabel: '이미지 최적화 ZIP 내려받기',
    icon: Image,
    preview: '샘플 원본과 최적화 사본을 나란히 놓고 해상도, 픽셀값 일치와 실제 절감량을 비교한 결과',
    previewHeight: 900,
    steps: ['OpenCode에서 샘플 실행 또는 이미지 지정', '형식·해상도·픽셀값 검증', '최적화 사본과 결과표 확인'],
  },
  {
    id: 'guideline-flashcards', title: '업무 지침을 Anki 복습 카드로 만들기',
    agentCommand: '/guideline-flashcards',
    description: 'Anki(안키)는 질문과 답을 카드로 만들어, 기억이 흐려질 때쯤 다시 보여 주는 복습 기능입니다. 이 기능을 써 보려면 ‘업무 지침을 Anki 복습 카드로 만들기’ 예제를 실행하세요. OpenCode Agent가 이 PC의 Markdown 지침에서 UTF-8 카드 파일(cards.tsv)과 원문 근거표를 만듭니다. 근거를 확인한 뒤 cards.tsv를 Anki에 가져와 복습하세요.',
    downloadLabel: 'Anki 복습 카드 템플릿 ZIP 내려받기',
    icon: Layers,
    preview: 'Anki에 가져올 질문·답 카드와 각 답의 원문 근거를 함께 보여 주는 결과',
    previewHeight: 900,
    reference: {
      label: 'Anki 공식 파일 가져오기 안내 (새 창)',
      href: 'https://docs.ankiweb.net/manual/importing/text-files',
    },
    steps: ['OpenCode에서 샘플 또는 내 Markdown으로 카드 만들기', 'evidence.tsv에서 답의 원문 근거 확인', 'cards.tsv를 Anki에 가져와 복습'],
  },
  {
    id: 'supply-impact', title: 'NetworkX 방식으로 부품 공급 중단 영향 찾기',
    agentCommand: '/supply-impact CELL-01',
    description: 'NetworkX는 연결 관계를 그래프로 나타내고 분석하는 Python 라이브러리입니다. 이 예제에서 점 하나는 부품이나 제품 하나입니다. A → B는 B를 만들 때 A가 들어간다는 뜻입니다. 샘플의 배터리 셀 → 휴대 조명(4행)은 직접 영향이고, 배터리 셀 → 배터리 팩 → 휴대 센서(2·3행)는 간접 영향입니다. 같은 제품으로 가는 경로 중 화살표 수가 가장 적은 경로를 최단 경로로 표시합니다. 화살표마다 원본 CSV 행으로 근거를 확인할 수 있습니다. 예제는 이 방식을 Python 표준 라이브러리로 구현합니다.',
    downloadLabel: '부품 공급 영향 분석 ZIP 내려받기',
    icon: Network,
    preview: '부품 공급 중단의 직접·간접 영향을 받는 품목과 최단 경로, 원본 CSV 행을 보여 주는 보고서',
    previewHeight: 900,
    reference: {
      label: 'NetworkX 연결 추적 공식 문서 (새 창)',
      href: 'https://networkx.org/documentation/stable/reference/algorithms/generated/networkx.algorithms.dag.descendants.html',
    },
    steps: ['샘플 또는 내 부품 관계 CSV 준비', 'OpenCode에서 분석할 부품 지정', '결과 ZIP에서 영향 제품과 원본 근거 확인'],
  },
  {
    id: 'receipt-reconcile', title: 'DuckDB 방식으로 발주·입고를 맞춰 미입고 수량 찾기',
    agentCommand: '/receipt-reconcile',
    description: 'DuckDB는 이 PC의 CSV 같은 파일을 표로 읽고 분석하는 데이터베이스입니다. 두 CSV에서 발주번호와 발주항목번호가 모두 같은 행을 연결하면 한 발주 항목에 나누어 들어온 수량을 합칠 수 있습니다. 샘플 PO-1001 / 01은 발주 CSV 2행에 10개, 입고 CSV 2행에 6개, 3행에 2개가 기록돼 있습니다. 입고 합계가 6 + 2 = 8개이므로 미입고는 2개입니다. 4개 발주에 6개가 들어오면 2개 초과 입고입니다. 예제는 이 방식을 Python 표준 라이브러리로 구현하고, 결과 ZIP에 두 CSV의 원본 행 번호를 남깁니다.',
    downloadLabel: '발주·입고 대조 ZIP 내려받기',
    icon: PackageCheck,
    preview: '발주 항목별 주문 수량과 입고 합계, 미입고·초과 수량, 두 원본 CSV의 행 번호를 보여 주는 보고서',
    previewHeight: 900,
    reference: {
      label: 'DuckDB 표 연결 공식 문서 (새 창)',
      href: 'https://duckdb.org/docs/2.0/sql/query_syntax/from#joins',
    },
    steps: ['샘플 또는 내 발주·입고 CSV 준비', 'OpenCode에서 두 기록 대조', '결과 ZIP에서 수량 차이와 원본 행 확인'],
  },
  {
    id: 'report-snapshot', title: 'DVC 방식으로 주간 보고서에 쓴 데이터 판본 보관하고 집계 재현하기',
    agentCommand: '/report-snapshot',
    description: [
      'DVC(Data Version Control)는 데이터의 변경 이력을 기록하고 이전 판본을 다시 꺼낼 수 있게 해 주는 오픈소스 도구입니다. 데이터 판본은 특정 시점에 저장해 둔 데이터의 사본입니다. 이 예제는 DVC의 방식을 참고해 보고서에 쓴 원본 CSV, 집계 규칙, 당시 결과표를 ZIP 하나에 보관합니다.',
      '작업 CSV에서 12월 2일 서울 수량을 40개에서 51개로 바꾸면 서울 100개와 51개, 부산 100개를 더해 100 + 51 + 100 = 251개가 됩니다. 이전 ZIP에는 서울 수량이 40개로 저장돼 있습니다. ZIP 안의 CSV에 당시 집계 규칙을 적용하면 100 + 40 + 100 = 240개가 다시 나옵니다.',
      '파일 해시는 파일 내용으로 만든 지문입니다. 같은 이름의 CSV라도 ZIP 안에서 수량을 40개에서 51개로 바꾸면 지문이 달라집니다. Agent는 CSV·집계 규칙·당시 결과표의 SHA-256을 저장 당시 값과 먼저 대조합니다. 세 해시와 재계산한 결과표 전체가 모두 일치해야 재현 성공으로 표시합니다. 동봉 Skill은 Python 표준 라이브러리를 사용합니다.',
    ],
    downloadLabel: '주간 보고서 판본 재현 ZIP 내려받기',
    icon: DatabaseBackup,
    preview: '보관 파일 세 개의 해시와 당시 집계 240개, 재계산 집계 240개가 일치하는 보고서',
    previewHeight: 900,
    reference: {
      label: 'DVC 데이터 판본 관리 공식 문서 (새 창)',
      href: 'https://doc.dvc.org/example-scenarios/versioning-data-and-models',
    },
    steps: ['OpenCode에서 샘플 CSV와 집계 규칙 보관', '저장한 판본 ZIP을 지정해 재현', '재현 결과에서 파일과 집계값 대조'],
  },
  {
    id: 'part-defect-eval', title: 'scikit-learn 방식으로 부품 불량 예측 모델 검증하기',
    agentCommand: '/part-defect-eval',
    description: [
      'scikit-learn은 데이터를 학습해 예측하는 Python 라이브러리입니다. 학습 Agent는 학습 CSV로 가장 많은 판정을 따르는 기준선과 온도·진동으로 판정하는 얕은 결정 트리를 학습합니다.',
      '평가 Agent는 학습에 쓰지 않은 제조 로트의 평가 CSV에서 두 모델을 비교합니다. 샘플에서는 두 모델 모두 20건 중 18건을 맞혔습니다. 기준선은 불량 2건을 모두 놓쳤고, 결정 트리는 불량 2건을 찾고 정상 2건을 불량으로 표시했습니다.',
      '결과 ZIP에서 정확도, 불량 발견·누락·오탐과 원본 행별 예측을 확인할 수 있습니다.',
    ],
    downloadLabel: '부품 불량 예측 검증 ZIP 내려받기',
    icon: ChartNoAxesCombined,
    preview: '평가 부품 20건에서 기준선과 결정 트리의 정확도 90%와 불량 발견·누락·오탐을 비교한 보고서',
    previewHeight: 900,
    reference: {
      label: 'scikit-learn 분류 평가 공식 예제 (새 창)',
      href: 'https://scikit-learn.org/stable/auto_examples/model_selection/plot_confusion_matrix.html',
    },
    steps: ['서로 다른 제조 로트의 학습 CSV와 평가 CSV 준비', 'OpenCode에서 학습 Agent와 평가 Agent 실행', '결과 ZIP에서 두 모델과 행별 예측 대조'],
  },
  {
    id: 'web-dashboard-site-maker', title: '웹 대시보드 사이트 제작기',
    agentCommand: '/web-dashboard-site',
    description: '주문 샘플이나 CSV를 열어 지표·차트·표를 구성하세요. 기간과 지점으로 조회할 수 있는 대시보드를 독립 실행용 ZIP으로 받습니다.',
    downloadLabel: '대시보드 제작기 ZIP 내려받기',
    icon: LayoutDashboard,
    preview: '기간·지점 필터, 주문 지표 카드, 차트와 상세 표가 있는 주문 현황 대시보드',
    previewHeight: 900,
    reference: {
      label: 'Dashboard Builder 공개 참고 데모 (새 창)',
      href: 'https://nateriera.github.io/dashboard-builder/',
    },
    steps: ['주문 샘플 또는 CSV 열기', '차트 배치와 필터 확인', '완성 사이트 ZIP 받기'],
  },
] as const;

export function TemplateIndex({lessons, level, topic, onLevel, onTopic, renderLesson}: {
  lessons: readonly Example[];
  level: string;
  topic: string;
  onLevel: (value: string) => void;
  onTopic: (value: string) => void;
  renderLesson: (item: Example) => ReactNode;
}) {
  const [projectId, setProjectId] = useState<string>(webProjects[0].id);
  const projects = (level === '전체' || level === '전문가') && (topic === '전체' || topic === '웹 개발') ? webProjects : [];
  const selected = projects.find(project => project.id === projectId) ?? projects[0];
  const chapters = levels.map((name, index) => ({
    name, id: 'templates-level-' + index, items: lessons.filter(item => item.level === name),
  })).filter(chapter => chapter.items.length);
  return <section className={styles.index} data-compact={topic === '웹 개발' || undefined} aria-labelledby="template-index-title">
    <header className={styles.cover}>
      <h1 id="template-index-title">예제 템플릿</h1>
      <p>내가 만들 결과를 보고 실습을 고르세요. 내 사본에서 자료와 작업 지시를 바꿀 수 있습니다.</p>
    </header>
    <section aria-label="실습 목록">
      <section className={styles.filters} aria-label="실습 찾기">
        <label htmlFor="lesson-level-filter">실습 수준
          <select id="lesson-level-filter" value={level} onChange={event => onLevel(event.target.value)}>
            <option>전체</option>{levels.map(value => <option key={value}>{value}</option>)}
          </select>
        </label>
        <label htmlFor="lesson-topic-filter">실습 주제
          <select id="lesson-topic-filter" value={topic} onChange={event => onTopic(event.target.value)}>
            <option>전체</option>{lessonTopics.map(value => <option key={value}>{value}</option>)}
          </select>
        </label>
        <p role="status">{lessons.length}개 실습{selected && ` · 프로젝트 ${projects.length}개`}</p>
      </section>
      <section className={styles.spread} data-with-preview={Boolean(selected) || undefined} aria-label="필터 결과">
        {selected && <section className={styles.projects} aria-labelledby="source-projects">
          <h2 id="source-projects">프로젝트 템플릿</h2>
          <ul className={styles.projectList}>
            {projects.map(({ id, title, icon: Icon }) => <li key={id}>
              <button type="button" aria-pressed={selected.id === id} aria-controls="project-template-preview" onClick={() => setProjectId(id)}>
                <Icon aria-hidden="true" size="1.25em" />
                <strong>{title}</strong>
                <ChevronRight aria-hidden="true" size="1em" />
              </button>
            </li>)}
          </ul>
        </section>}
        {selected && <section id="project-template-preview" className={styles.preview} aria-label="프로젝트 미리보기">
          <header>
            <h2 aria-live="polite" aria-atomic="true"><selected.icon aria-hidden="true" size="1.1em" />{selected.title}</h2>
            {[selected.description].flat().map(paragraph => <p key={paragraph}>{paragraph}</p>)}
            <p>ZIP을 풀고 OpenCode에서 <code>{selected.agentCommand}</code>를 입력해 예제 결과를 만들 수 있습니다.</p>
          </header>
          <figure>
            <figcaption>완성 화면 예시</figcaption>
            <img className={styles.previewImage} src={'/project-previews/' + selected.id + '.png'} alt={selected.preview} width={1440} height={selected.previewHeight} />
          </figure>
          <ol className={styles.steps} aria-label="프로젝트 사용 순서">
            {selected.steps.map(step => <li key={step}>{step}</li>)}
          </ol>
          <footer>
            {'reference' in selected && <Link href={selected.reference.href} label={selected.reference.label} isExternalLink newTabLabel="(새 창)" hasUnderline>
              {selected.reference.label}
            </Link>}
            <a className="btn primary" href={'/' + selected.id + '.zip'} download>
              <Download aria-hidden="true" size="1em" />{selected.downloadLabel}
            </a>
          </footer>
        </section>}
        {chapters.length > 0 && <section className={styles.chapters} aria-labelledby="template-practice-heading">
          <h2 id="template-practice-heading">수준별 실습</h2>
          {chapters.length > 1 && topic !== '웹 개발' && <nav className={styles.contents} aria-label="실습 수준 바로가기">
            {chapters.map(chapter => <a key={chapter.id} href={'#' + chapter.id} onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              document.getElementById(chapter.id)?.focus();
            }}>{chapter.name} <small>{chapter.items.length}개</small></a>)}
          </nav>}
          {chapters.map(chapter => <section key={chapter.id} className={styles.chapter} aria-labelledby={chapter.id}>
            <h3 id={chapter.id} tabIndex={-1} className={topic === '웹 개발' ? styles.visuallyHidden : undefined}>{chapter.name}</h3>
            <section className={styles.entries} aria-label={chapter.name+' 실습 목록'}>{chapter.items.map(renderLesson)}</section>
          </section>)}
        </section>}
        {!chapters.length && !selected && <p className="empty-state">선택한 조건에 맞는 실습이 없습니다.</p>}
      </section>
    </section>
  </section>;
}
