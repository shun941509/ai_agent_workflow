import { ArrowRight, ArrowUpRight, Clock3, Plus } from 'lucide-react';
import { Link } from '@astryxdesign/core/Link';
import type { Graph, Lesson } from '../domain/types';
import type { Selection } from './editor/graph';
import { ResumeHeading } from './home/HomeLayout';
import { librarySteps } from './home/LibrarySteps';
import SavedCanvas from './home/SavedCanvas';
import { WorkflowExample } from './home/WorkflowExample';
import { readLoanRule } from './home/loan-limit';
import styles from './home/WorkspaceDesk.module.css';

type HomeProps = {
  project: { title: string; graph: Graph } | null;
  lesson?: Omit<Lesson, 'graph'>;
  selection?: Selection;
  onOpen: () => void;
  onNew: () => void;
  onTemplates: () => void;
  onLocalFlows: () => void;
  onIntro: () => void;
  busy?: boolean;
};

export default function WorkspaceHome({ project, lesson, selection = null, onOpen, onNew, onTemplates, onLocalFlows, onIntro, busy }: HomeProps) {
  const beginner = lesson?.id === 'beginner';
  const fileLesson = beginner && project?.graph.nodes.some(node => node.type === 'file.create');
  const rules = beginner && project?.graph.nodes.find(node => node.id === 'rules' && node.type === 'resource.context');
  const source = rules && !rules.config.assetId && rules.config.content;
  const limit = typeof source === 'string' ? readLoanRule(source).limit : null;
  return <section className={styles.home} aria-labelledby="workspace-home-title">
    <section className={styles.start} aria-label={project ? '내 작업실 바로가기' : '작업 시작 방법'}>
      <header className={styles.startCopy}>
        <h1 id="workspace-home-title">내 작업실</h1>
        <section className={styles.startActions} aria-label="Agent 시작 방법">
          <button type="button" className="btn primary" onClick={onNew} disabled={busy}><Plus size={16} aria-hidden="true"/>새 Agent 만들기</button>
          <button type="button" className="plain" onClick={onTemplates}>예제 템플릿 보기<ArrowRight size={16} aria-hidden="true"/></button>
          <Link href="/?view=local-flows" hasUnderline onClick={event => {
            if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            onLocalFlows();
          }}>외부 프로젝트 흐름도</Link>
        </section>
      </header>
    {project ? <section className={styles.resume} aria-label="마지막 작업">
      <header className={styles.resumeCopy}>
        <p className={styles.context}><Clock3 size={16} aria-hidden="true"/>마지막으로 편집한 Agent</p>
        <ResumeHeading key={project.title} as="h2" title={project.title}/>
        {lesson && <p className={styles.summary}>{lesson.description}</p>}
        <p className={styles.facts}>{lesson?.level && <span>{lesson.level} 실습</span>}
          <span>{typeof source === 'string' ? (limit === null ? '대출 한도 확인 필요' : `현재 대출 한도 ${limit}권`) : `블록 ${project.graph.nodes.length}개`}</span>
        </p>
        <button type="button" className="btn primary" onClick={onOpen} disabled={busy}>편집기 다시 열기<ArrowUpRight size={16} aria-hidden="true"/></button>
      </header>
      <SavedCanvas graph={project.graph} selection={selection}/>
    </section> : <section className={styles.firstLesson} aria-label="첫 Workflow 예제">
      <header className={styles.lessonLead}>
        <h2>질문에서<br/>답변까지</h2>
        <p>블록을 선택해 도서관 안내 Agent가 질문을 받고 답하는 과정을 살펴보세요.</p>
      </header>
      <WorkflowExample>
        <button type="button" data-lesson-trigger="home-intro" onClick={onIntro}>입문 실습 보기<ArrowUpRight size={16} aria-hidden="true"/></button>
      </WorkflowExample>
    </section>}
    </section>
    {project && lesson && lesson.steps.length > 0 && <details className={styles.practice}><summary>실습 순서</summary>
      <p>{lesson.goal}</p><ol>{lesson.steps.map((detail, index) => <li key={detail}>
        {fileLesson && librarySteps[index] && <strong>{librarySteps[index].title}</strong>}{detail}
      </li>)}</ol>
    </details>}
  </section>;
}
