import { useState, type ReactNode } from 'react';
import { Link } from '@astryxdesign/core/Link';
import { BookOpen, ChevronRight, ClipboardList, CodeXml, Download, LayoutDashboard, Monitor } from 'lucide-react';
import { lessonTopics, levels, type Lesson } from '../../domain/types';
import styles from './TemplateIndex.module.css';

type Example = Omit<Lesson, 'graph'>;

const webProjects = [
  {
    id: 'website-brief-studio', title: '요구사항으로 웹사이트 만들기',
    description: '한국어로 필요한 페이지와 기능을 적고 구성안을 확인하세요. 완성한 웹사이트를 미리 보고 실행 가능한 전체 소스 ZIP을 받을 수 있습니다.',
    downloadLabel: '웹사이트 제작 예제 ZIP 내려받기',
    icon: Monitor,
    preview: '검색과 문의 메뉴가 있는 마을 기록실 웹사이트',
    previewHeight: 950,
    steps: ['요구사항 입력', '구성안 확인', '완성 사이트 미리보기'],
  },
  {
    id: 'web-project-maker', title: '웹 프로젝트 제작기',
    description: '프로젝트 이름과 입력 항목을 정하면, 그 항목으로 데이터를 관리하는 독립 웹앱의 전체 소스 ZIP을 만들 수 있습니다.',
    downloadLabel: '제작기 소스 ZIP 내려받기',
    icon: CodeXml,
    preview: '비품 대장의 항목 설계와 입력 화면 미리보기',
    previewHeight: 950,
    steps: ['입력 항목 설계', '입력 화면 확인', '웹앱 ZIP 받기'],
  },
  {
    id: 'web-development-starter', title: '개발 작업 대장',
    description: 'Python과 SQLite로 작업을 등록하고 검색하는 로컬 웹앱입니다. ZIP에 전체 소스, 테스트, 실행 가이드가 들어 있습니다.',
    downloadLabel: '전체 소스 ZIP 내려받기',
    icon: ClipboardList,
    preview: '샘플 작업과 검색 조건이 보이는 개발 작업 대장',
    previewHeight: 900,
    steps: ['작업 등록', '상태와 우선순위 선택', '작업 검색'],
  },
  {
    id: 'work-guide-site-maker', title: '업무 가이드 사이트 제작기',
    description: '업무 문서에서 목차와 절차를 편집하세요. 검색과 체크리스트가 있는 가이드 사이트를 미리 보고 독립 실행용 ZIP으로 받을 수 있습니다.',
    downloadLabel: '가이드 제작기 ZIP 내려받기',
    icon: BookOpen,
    preview: '목차, 업무 절차, 체크리스트가 있는 사내 장비 반납 가이드',
    previewHeight: 900,
    steps: ['샘플 또는 원문 열기', '목차와 절차 편집', '완성 가이드 ZIP 받기'],
  },
  {
    id: 'web-dashboard-site-maker', title: '웹 대시보드 사이트 제작기',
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
            <p>{selected.description}</p>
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
