import { useState, type ReactNode } from 'react';
import { ChevronRight, ClipboardList, CodeXml, Download, Monitor } from 'lucide-react';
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
