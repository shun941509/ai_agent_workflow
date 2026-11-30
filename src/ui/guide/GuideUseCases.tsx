import { useEffect, useId, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Check, Circle, FolderCheck } from 'lucide-react';
import { GuideVisual } from './GuideVisual';
import { guideAddress } from './navigation';
import styles from './GuideUseCases.module.css';

const cases = [
  {
    id: 'meeting-report', label: '회의 메모', title: '20부 추가 인쇄도 결정된 일일까요?',
    prompt: '메모의 마지막 줄을 바꿔 보세요.',
    choices: ['다음 회의에서 결정', '오늘 인쇄하기로 결정'],
    source: ['20부 추가 인쇄는 다음 회의에서 결정한다.', '오늘 20부를 더 인쇄하기로 했다.'],
    outcome: ['다음 회의 안건', '확정 업무'], resultTitle: '회의록 발췌',
    note: '회의록 작성 Skill은 확정한 일과 제안을 구분합니다.',
    template: '회의록·업무 보고',
  },
  {
    id: 'sw-requirements', label: '할 일 목록', title: '완료한 일을 숨기면 목록은 어떻게 바뀔까요?',
    prompt: '요청한 기능을 시험해 보세요.',
    choices: ['모두 표시', '완료한 일 숨기기'],
    source: ['끝낸 일까지 목록에서 함께 보고 싶어요.', '끝낸 일은 숨기고 남은 일만 보고 싶어요.'],
    outcome: ['일정표 보내기 · 안내문 인쇄하기', '일정표 보내기'], resultTitle: '할 일 목록',
    note: '화면에서 확인한 두 동작이 개발자가 시험할 기준이 됩니다.',
    template: '할 일 앱 요구사항',
  },
  {
    id: 'library-visit', label: '도서관 예약', title: '방문 시간과 예약 도서는 어디에서 찾을까요?',
    prompt: '도서관 안내원에게 질문을 골라 건네세요.',
    choices: ['운영시간 묻기', '내 예약 묻기'],
    source: ['토요일 몇 시에 갈 수 있나요?', '어느 도서관에서 어떤 책을 받나요?'],
    outcome: ['10:00 — 16:00', '어린 왕자'], resultTitle: '도서관 안내',
    note: '운영시간은 자료에서 찾고, 개인 예약은 연결한 도구로 조회합니다.',
    template: '도서관 방문 준비하기',
  },
  {
    id: 'manufacturing-report', label: '측정표', title: '어느 웨이퍼를 다시 확인해야 할까요?',
    prompt: '같은 LOT의 두 측정값을 바꿔 보세요.',
    choices: ['W01 · −4 nm', 'W02 · +5 nm'],
    source: ['L7, W01, −4 nm', 'L7, W02, +5 nm'],
    outcome: ['범위 안', '범위 초과'], resultTitle: '정렬 오차 판정',
    note: '예제 기준표는 −4부터 +4 nm까지를 허용합니다.',
    template: '반도체·제조 보고',
  },
] as const;
type UseCase = (typeof cases)[number];
type Choice = 0 | 1;

function CaseArtifact({item, choice}: {item: UseCase; choice: Choice}) {
  if (item.id === 'meeting-report') return <section className={styles.printOrder}>
    <p className={styles.quantity}><small>인쇄 확정</small><strong>{choice === 1 ? 32 : 12}<i>부</i></strong></p>
    <dl className={styles.minutes}>
      <dt>확정 업무</dt><dd>안내문 12부 인쇄 <small>민지</small></dd>
      {choice === 1 && <dd className={styles.changed}>20부 추가 인쇄 <small>담당 미정</small></dd>}
      <dt>다음 회의 안건</dt><dd className={choice === 0 ? styles.changed : undefined}>{choice === 0 ? '20부 추가 인쇄' : '추가 안건 없음'}</dd>
    </dl>
  </section>;
  if (item.id === 'sw-requirements') return <ul className={styles.todo}>
    <li><Circle aria-hidden="true" size={17}/>일정표 보내기</li>
    {choice === 0 && <li><Check aria-hidden="true" size={17}/><del>안내문 인쇄하기</del></li>}
  </ul>;
  if (item.id === 'library-visit') return <section className={styles.ticket}>
    <BookOpen aria-hidden="true" size={24}/>
    <strong>{item.outcome[choice]}</strong>
    <small>{choice === 0 ? '토요일 · 중앙도서관 운영 안내' : '받을 곳 · 중앙도서관 / 내 예약 조회'}</small>
  </section>;
  return <section className={styles.measure}>
    <strong>{choice === 0 ? '−4' : '+5'} <small>nm</small></strong>
    <span className={styles.scale} data-choice={choice} aria-hidden="true"><i /></span>
    <p>허용 범위 −4 ~ +4 nm <b>{item.outcome[choice]}</b></p>
  </section>;
}

export function GuideUseCases({step}: {step: number}) {
  const group = useId();
  const preview = useRef<HTMLAnchorElement>(null);
  const [selected, setSelected] = useState<UseCase['id']>('meeting-report');
  const [choice, setChoice] = useState<Choice>(0);
  const item = cases.find(option => option.id === selected)!;
  useEffect(() => {
    let frame = 0;
    function restore() {
      const previous = cases.find(option => option.id === window.history.state?.guideCaseReturn);
      if (!previous) return;
      setSelected(previous.id);
      setChoice(window.history.state?.guideCaseChoice === 1 ? 1 : 0);
      frame = requestAnimationFrame(() => {
        const {guideCaseReturn, guideCaseChoice, ...state} = window.history.state ?? {};
        if (guideCaseReturn !== previous.id) return;
        window.history.replaceState(state, '');
        preview.current?.focus();
      });
    }
    restore();
    window.addEventListener('pageshow', restore);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pageshow', restore);
    };
  }, []);
  return <section className={styles.cases} aria-label="네 가지 Agent 활용 사례">
    <fieldset className={styles.materials}>
      <legend>어느 자료로 시작할까요?</legend>
      {cases.map(option => <label key={option.id}><input type="radio" name={group} checked={option.id === selected}
        onChange={() => { setSelected(option.id); setChoice(0); }} />{option.label}</label>)}
    </fieldset>
    <h3 className={styles.title}>{item.title}</h3>
    <section className={styles.spread}>
      <section className={styles.input}>
        <h4>{item.label}</h4>
        <blockquote>{item.id === 'meeting-report' && <>민지가 안내문 12부를 인쇄한다. </>}
          <mark>{item.source[choice]}</mark>
        </blockquote>
        <fieldset className={styles.choices}>
          <legend>{item.prompt}</legend>
          {item.choices.map((name, index) => <label key={name}>
            <input type="radio" name={group + '-variant'} checked={choice === index}
              onChange={() => setChoice(index === 1 ? 1 : 0)} />{name}
          </label>)}
        </fieldset>
      </section>
      <section className={styles.output}>
        <GuideVisual title={item.resultTitle} description={item.note}>
          <section className={styles.artifact} aria-label={item.resultTitle + ' 예시'}>
            <header><FolderCheck size={17} aria-hidden="true"/>{item.resultTitle}</header>
            <CaseArtifact item={item} choice={choice}/>
          </section>
        </GuideVisual>
        <p role="status" className={styles.srOnly}>{item.resultTitle} · {item.outcome[choice]}</p>
      </section>
    </section>
    <a className={styles.link} ref={preview} href={guideAddress('goals',step)+'&template='+item.id+'#guide-template-title'}
      onClick={event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        window.history.replaceState({...window.history.state, guideCaseReturn:item.id, guideCaseChoice:choice}, '');
      }}>{item.template} 미리보기 <ArrowRight size={17} aria-hidden="true"/></a>
  </section>;
}
