import type { ReactNode } from 'react';
import { LessonExerciseLink } from './guide/LessonExerciseLink';
import type { Lesson } from '../domain/types';
import { TemplateGallery } from './guide/TemplateGallery';
import type { WorkPurpose } from '../domain/work-documents';
import { OptionalPractice } from './guide/OptionalPractice';
import styles from './WorkflowGuide.module.css';

export { GuideTroubleshooting } from './guide/GuideTroubleshooting';

export type GuideLesson = Pick<Lesson, 'id' | 'title' | 'task' | 'steps' | 'question' | 'example' | 'checks' | 'optionalPractice' | 'optionalSteps'> & {showPreparedRelease?: boolean};

export function LessonReference({lesson, onOpenTemplate, busy}: {lesson: GuideLesson; onOpenTemplate: (id: string) => void; busy?: boolean}) {
  return <section className={styles.currentLesson}>
    <h3>{lesson.title} 실습 안내</h3>
    <p>{lesson.task}</p>
    <LessonExerciseLink lessonId={lesson.id} />
    <ol>{lesson.steps.map(step => <li key={step}>{step}</li>)}</ol>
    <h4>시험 질문</h4>
    <p>{lesson.question}</p>
    <details className={styles.disclosure}>
      <summary>제공된 예시와 완료 기준 보기</summary>
      <p>{lesson.example}</p>
      <ul>{lesson.checks.map(item => <li key={item}>{item}</li>)}</ul>
    </details>
    {lesson.optionalPractice && <><h4>선택 실습</h4><OptionalPractice lesson={lesson} /></>}
    {lesson.showPreparedRelease && <div>
      <p>게시·보류·복구 판단을 연습하려면 두 판과 시험 사례 세 개가 준비된 템플릿을 여세요.</p>
      <button className="btn" type="button" disabled={busy} onClick={() => onOpenTemplate('release')}>기준판·후보판이 준비된 실습 열기</button>
    </div>}
  </section>;
}

export function GuideGoals({lessons, onOpenTemplate, onStartWork, onStartBlank, busy, lesson, returnToReference, examples}: {
  lessons: readonly Omit<Lesson, 'graph'>[];
  onOpenTemplate: (id: string) => void;
  onStartWork: (id: WorkPurpose) => void;
  onStartBlank: () => void;
  busy?: boolean;
  lesson?: GuideLesson;
  returnToReference?: ReactNode;
  examples?: ReactNode;
}) {
  const catalogue = <>
    <TemplateGallery lessons={lessons} initialId={lesson?.id} displayedPracticeId={lesson?.optionalPractice ? lesson.id : undefined} onOpenTemplate={onOpenTemplate} onStartWork={onStartWork} busy={busy}
      returnToReference={returnToReference} />
    <section className={styles.blank}>
      <h3>직접 배치하고 연결하기</h3>
      <p>빈 편집기에 질문, 자료, AI 작업, 답변 블록을 놓고 회원증 안내를 다시 만들어 보세요.</p>
      <button type="button" className="btn" disabled={busy} onClick={onStartBlank}>빈 설계 시작하기</button>
    </section>
  </>;
  if (lesson) return <>
    <LessonReference lesson={lesson} onOpenTemplate={onOpenTemplate} busy={busy}/>
    {catalogue}
  </>;
  if (!examples) return catalogue;
  return <>
    {examples}
    <details className={styles.catalogue}>
      <summary>전체 예제에서 고르기</summary>
      {catalogue}
    </details>
  </>;
}
