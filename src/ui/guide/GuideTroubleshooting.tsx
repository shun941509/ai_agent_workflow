import {useRef, useState} from 'react';
import {ArrowRight, Check, Copy, FolderOpen, MessageSquareText, Play} from 'lucide-react';
import {guideHelp, type GuideHelpId} from './content';
import {GuideFigure} from './GuideFigure';
import {guideAddress, type GuideHelpOrigin} from './navigation';
import styles from './GuideTroubleshooting.module.css';

const issueGroups = [
  {name:'시작할 때', icon:FolderOpen, issues:['model', 'editor']},
  {name:'질문을 보낼 때', icon:Play, issues:['question', 'run']},
  {name:'답변을 읽을 때', icon:MessageSquareText, issues:['source', 'instruction']},
] as const;

const screens: Record<GuideHelpId, string> = {
  model:'작업실 홈 상단의 모델 상태',
  editor:'Workflow 편집기의 캔버스',
  question:'시험 실행의 질문 입력란',
  run:'실행 결과의 오류 메시지',
  source:'자료 블록의 자료 원문',
  instruction:'AI 작업 블록의 작업 지시',
};
const helpById = new Map<GuideHelpId, (typeof guideHelp)[number]>(guideHelp.map(item => [item.id, item]));

function SupportNote({issue, practiceStep}: {issue?: GuideHelpId; practiceStep?: number}) {
  const noteField = useRef<HTMLTextAreaElement>(null);
  const [copyStatus, setCopyStatus] = useState('');
  const note = [
    'Workflow Studio 사용 중 도움이 필요합니다.',
    ...(practiceStep ? [`따라 하던 실습 · 도서관 안내 ${practiceStep}단계`] : []),
    '확인한 화면 · ' + (issue ? screens[issue] : '[화면 이름]'),
    '겪은 문제 · ' + (issue ? helpById.get(issue)!.shortLabel : '[어디에서 막혔는지]'),
    '눌렀던 버튼 · [버튼 이름]',
    '화면에 나온 메시지 · [메시지 내용]',
  ].join('\n');

  async function copyNote() {
    const field = noteField.current;
    if (!field) return;
    const text = field.value;
    const trigger = document.activeElement;
    try {
      await navigator.clipboard.writeText(text);
      if (field.isConnected && field.value === text) setCopyStatus('문의 내용을 복사했습니다.');
    } catch {
      if (!field.isConnected || field.value !== text) return;
      if (document.activeElement !== trigger || !field.closest('details')?.open) {
        setCopyStatus('문의 내용을 선택한 다음 Ctrl+C로 복사하세요.');
        return;
      }
      field.focus();
      field.select();
      setCopyStatus('문의 내용을 선택했습니다. Ctrl+C로 복사하세요.');
    }
  }

  return <details className={styles.support}>
    <summary>작업실 운영자에게 도움 요청하기</summary>
    <p>아래 대괄호에 직접 확인한 내용을 적고, 작업실을 설치하거나 모델을 연결해 준 담당자에게 전달하세요.</p>
    <label htmlFor="guide-support-note">전달할 문의 내용</label>
    <textarea ref={noteField} id="guide-support-note" defaultValue={note} rows={note.split('\n').length + 1}
      onChange={() => setCopyStatus('')} />
    <footer>
      <button type="button" className="btn" onClick={copyNote}><Copy size={16} aria-hidden="true" />문의 내용 복사</button>
      <output aria-live="polite">{copyStatus}</output>
    </footer>
  </details>;
}

export function GuideTroubleshooting({issue, step, origin, onSelectIssue, onReturnToStep}: {
  issue?: GuideHelpId;
  step: number;
  origin: GuideHelpOrigin;
  onSelectIssue: (id: GuideHelpId) => void;
  onReturnToStep: () => void;
}) {
  const selected = issue && helpById.get(issue);
  const selectedLink = useRef<HTMLAnchorElement>(null);
  return <section className={styles.diagnostics} aria-label="증상별 도움말">
    <p className={styles.intro}>어느 화면에서 막혔나요? 지금 보이는 증상을 고르세요.</p>
    <nav aria-label="문제 상황 바로가기" className={styles.picker}>
      {issueGroups.map(({name, icon:Icon, issues}) => <section key={name} className={styles.group}>
        <h3><Icon size={19} aria-hidden="true" />{name}</h3>
        <ul>{issues.map(id => {
          const item = helpById.get(id)!;
          return <li key={id}>
            <a ref={issue === id ? selectedLink : undefined} href={guideAddress('help', step, id, origin)} aria-current={issue === id ? 'location' : undefined}
              onClick={event => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                onSelectIssue(id);
              }}>{item.shortLabel}<ArrowRight size={15} aria-hidden="true" /></a>
          </li>;
        })}</ul>
      </section>)}
    </nav>
    {selected && <section className={styles.solution} aria-labelledby={'guide-help-' + selected.id}>
      <h3 id={'guide-help-' + selected.id} tabIndex={-1}>{selected.title}</h3>
      <section className={styles.instructions} aria-label="화면을 보며 따라 하기">
        <section className={styles.actions}>
          <h4>해결 방법</h4>
          <ol>{selected.actions.map(action => <li key={action}>{action}</li>)}</ol>
        </section>
        <section className={styles.visual}>
          <h4>{screens[selected.id]}</h4>
          <GuideFigure key={selected.image} id={selected.image} eager />
        </section>
        <section className={styles.check} aria-label="해결 결과">
          <h4><Check size={18} aria-hidden="true" />해결 확인</h4>
          <p>{selected.success}</p>
          <footer>
            {origin === 'practice' && <button type="button" className="btn" onClick={onReturnToStep}>{step}단계로 돌아가기</button>}
            <button type="button" className={styles.reselect} onClick={() => {
              selectedLink.current?.focus({preventScroll:true});
              selectedLink.current?.closest('nav')?.scrollIntoView({block:'start'});
            }}>다른 증상 고르기</button>
          </footer>
        </section>
      </section>
    </section>}
    <SupportNote key={issue ?? 'general'} issue={issue} practiceStep={origin === 'practice' ? step : undefined} />
  </section>;
}
