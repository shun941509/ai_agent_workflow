import type { ReactNode } from 'react';
import { lessonTopics, levels, type Lesson } from '../../domain/types';
import styles from './TemplateIndex.module.css';

type Example = Omit<Lesson, 'graph'>;

export function TemplateIndex({lessons, level, topic, onLevel, onTopic, renderLesson}: {
  lessons: readonly Example[];
  level: string;
  topic: string;
  onLevel: (value: string) => void;
  onTopic: (value: string) => void;
  renderLesson: (item: Example) => ReactNode;
}) {
  const chapters = levels.map((name, index) => ({
    name, id: 'templates-level-' + index, items: lessons.filter(item => item.level === name),
  })).filter(chapter => chapter.items.length);
  return <section className={styles.index} aria-labelledby="template-index-title">
    <header className={styles.cover}>
      <h1 id="template-index-title">예제 템플릿</h1>
      <p>내가 만들 결과를 보고 실습을 고르세요. 내 사본에서 자료와 작업 지시를 바꿀 수 있습니다.</p>
    </header>
    <section className={styles.spread} aria-label="실습 목록">
      <aside className={styles.filters} aria-label="실습 찾기">
        <p role="status"><strong>{lessons.length}</strong>개 실습</p>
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
        {chapters.length > 1 && <nav className={styles.contents} aria-label="실습 수준 바로가기">
          {chapters.map(chapter => <a key={chapter.id} href={'#' + chapter.id} onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            document.getElementById(chapter.id)?.focus();
          }}>{chapter.name}<small>{chapter.items.length}개</small></a>)}
        </nav>}
      </aside>
      <section className={styles.chapters} aria-label="수준별 예제">
        {chapters.map(chapter => <section key={chapter.id} className={styles.chapter} aria-labelledby={chapter.id}>
          <h2 id={chapter.id} tabIndex={-1}>{chapter.name}</h2>
          <section className={styles.entries} aria-label={chapter.name+' 실습 목록'}>{chapter.items.map(renderLesson)}</section>
        </section>)}
        {!chapters.length && <p className="empty-state">선택한 조건에 맞는 실습이 없습니다.</p>}
      </section>
    </section>
  </section>;
}
