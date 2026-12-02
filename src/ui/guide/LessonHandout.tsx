import { BookOpen, Download, ExternalLink, FileText } from 'lucide-react';
import { Link } from '@astryxdesign/core/Link';
import { useId, type ReactNode } from 'react';
import type { Lesson } from '../../domain/types';
import { librarySteps } from '../home/LibrarySteps';
import { OptionalPractice } from './OptionalPractice';
import { LessonExerciseLink } from './LessonExerciseLink';
import { lessonResult } from './lesson-result';
import styles from './LessonHandout.module.css';

type Props = {
  lesson: Omit<Lesson, 'graph'>;
  setup?: ReactNode;
  action: ReactNode;
  actionHint?: string;
};

export default function LessonHandout({ lesson, setup, action, actionHint = '내 작업실에 이 실습의 사본을 만듭니다.' }: Props) {
  const resultTitle = useId();
  const result = lessonResult(lesson);
  const beginner = lesson.id === 'beginner';
  const reviewFollowup = lesson.id === 'web-design-review-followup';
  const exampleFile = reviewFollowup ? 'order-review-followup.html' : 'order-management.html';
  const steps = <ol className={styles.steps}>{lesson.steps.map((step, index) => <li key={step}>
    <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
    <div>{beginner && librarySteps[index] && <h4>{librarySteps[index].title}</h4>}<p>{step}</p></div>
  </li>)}</ol>;
  return <div className={styles.handout}>
    <div className={styles.spread}>
      <div className={styles.cover}>
        <span className={styles.level}><BookOpen size={18} aria-hidden="true"/>{lesson.level} 실습</span>
        <h2>{lesson.title}</h2>
        <p>{setup ? lesson.description : lesson.goal || lesson.description}</p>
        <p className={styles.imprint}><small>실습 주제</small><strong>{lesson.topic}</strong></p>
      </div>
      <section className={styles.guide} aria-label="실습 안내">
        <section className={styles.result} aria-labelledby={resultTitle}>
          <h3 id={resultTitle}>완성 결과</h3>
          {result.scenario && <p className={styles.scenario}>{result.scenario}</p>}
          <figure className={styles.output}>
            {result.fileName && <figcaption><FileText size={16} aria-hidden="true"/><code>{result.fileName}</code></figcaption>}
            <p>{result.output}</p>
          </figure>
          {result.artifact && <a className="btn" href={result.artifact.href} target="_blank" rel="noopener noreferrer">
            <ExternalLink size={16} aria-hidden="true"/>{result.artifact.label} (새 탭)
          </a>}
          <LessonExerciseLink lessonId={lesson.id} />
        </section>
        {setup}
        {lesson.topic === '웹 디자인 개선' && <p>
          <a className="btn" href={'/examples/' + exampleFile} download={exampleFile}>
            <Download size={16} aria-hidden="true" />{reviewFollowup ? '리뷰 지적이 남은 주문 예제 내려받기' : '주문 관리 예제 내려받기'}
          </a>
        </p>}
        {!!lesson.skills?.length && <section className={styles.skills} aria-label="연결된 Skill">
          <h3>연결된 Skill</h3>
          <dl>{lesson.skills.map(skill => <div key={skill.id}>
            <dt>{skill.title}</dt>
            <dd>{skill.example}</dd>
            <dd className={styles.targets}>{skill.bundled && '원본 Skill · '}사용하는 블록 · {skill.targets.map(target => target.title).join(', ')}</dd>
          </div>)}</dl>
          {lesson.skillGuide && <p><a href={'/skill-books/' + encodeURIComponent(lesson.skillGuide.bookId)} target="_blank" rel="noopener noreferrer">
            {lesson.skillGuide.title} 열기 (새 탭)
          </a></p>}
        </section>}
        {lesson.level === '전문가' ? <details><summary>실습 순서 보기</summary>{steps}</details>
          : <><h3>실습 순서</h3>{steps}</>}
        <details><summary>{setup ? '제공된 예시' : '제공된 예시와 완료 기준'}</summary>
          <p className={styles.example}><strong>시험 질문</strong>{'\n'}{lesson.question}</p>
          {lesson.example !== result.output && <p className={styles.example}>{lesson.example}</p>}
          {!setup && <ul>{lesson.checks.map(check => <li key={check}>{check}</li>)}</ul>}
        </details>
        {!!lesson.readingLinks?.length && <details>
          <summary>공정·계측 참고 자료</summary>
          <ul>{lesson.readingLinks.map(({title, href}) => <li key={href}>
            <Link href={href} isExternalLink hasUnderline newTabLabel="(새 탭)">{title}</Link>
          </li>)}</ul>
        </details>}
        {lesson.optionalPractice && <details><summary>선택 실습</summary><OptionalPractice lesson={lesson}/></details>}
      </section>
    </div>
    <footer className={styles.action}>
      <span>{actionHint}</span>
      {action}
    </footer>
  </div>;
}
