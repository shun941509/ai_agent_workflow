import { useId, useState, type ReactNode } from 'react';
import { Icon } from '../editor/Icons';
import styles from './WorkflowExample.module.css';

const stations = [
  { name: '질문 입력', detail: '질문', text: '회원증을 만들려면 무엇을 준비해야 하나요?' },
  { name: '도서관 안내 Agent', detail: '연결 자료', text: '도서관 이용규정', instruction: '질문에 한 문장으로 답하세요. 자료에 없는 사항은 확인이 필요하다고 표시하세요.' },
  { name: '답변 전달', detail: '답변 예시', text: '회원증을 처음 만들 때는 신분증을 가져오세요.' },
] as const;

function StationDrawing({ index }: { index: number }) {
  const paper = 'var(--plate-paper)';
  const side = 'var(--plate-shade)';
  const signal = 'var(--plate-signal)';
  return <svg className={styles.drawing} viewBox="0 0 168 120" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
    {index === 0 && <>
      <path d="m19 78 83-41 47 23-83 42z" fill={side}/>
      <path d="m19 72 83-41 47 23-83 42z" fill={paper}/>
      <path d="m19 65 83-41 47 23-83 42z" fill={paper}/>
      <path d="m19 58 83-41 47 23-83 42z" fill={paper}/>
      <path d="m33 57 68-33 33 16-68 34z" strokeDasharray="1 3"/>
      <path d="m46 54 37-18 23 11-11 5 1 7-9-3-17 9z" fill={signal}/>
      <path d="m60 53 20-10m-13 13 14-7" stroke={paper} strokeWidth="2"/>
    </>}
    {index === 1 && <>
      <path d="m15 68 82-40 55 26v27l-82 40-55-26z" fill={paper}/>
      <path d="m15 68 55 27 82-41-55-26z" fill={side}/>
      <path d="m70 95 82-41v27l-82 40z" fill={signal}/>
      <path d="m16 75 53 26m-53-20 53 26m-53-20 53 26m-37-26v6l8 4v-6" />
      <path d="m25 52 70-34 48 23v19l-70 34-48-23z" fill={side}/>
      <path d="m25 52 70-34 48 23-70 34z" fill={paper}/>
      <path d="M73 75v19m-42-32 35 17m-35-12 35 17"/>
      <path d="m31 40 66-33 40 19v12L71 71 31 52z" fill={signal}/>
      <path d="m31 40 66-33 40 19-66 33z" fill={signal}/>
      <path d="M71 59v12m-34-29 31 15m16-17 24-12m-32 9 23-12" stroke={paper} strokeWidth="2"/>
      <path d="m103 91 24-12v5l-24 12z" fill="currentColor" />
    </>}
    {index === 2 && <>
      <path d="m41 84 23-11 15 7 35-17 20 10-52 26z" fill={side}/>
      <path d="m41 75 44-22 28 14 17-8v11l-46 23z" fill={paper}/>
      <path d="m39 70 7-22 59-29 35 17-9 29-48 24z" fill={side}/>
      <path d="m33 64 9-33 52-26 33 16-11 39-44 22z" fill={paper}/>
      <path d="m44 32 49-24 27 13-49 24z" fill={signal}/>
      <path d="m49 48 19 9 37-18m-59 17 18 8 34-16m-35 23 25-12"/>
    </>}
  </svg>;
}

export function WorkflowExample({ className, cover = false, children }: { className?: string; cover?: boolean; children?: ReactNode }) {
  const id = useId();
  const [selected, setSelected] = useState(0);
  const reading = stations[selected];
  const Panel = cover ? 'aside' : 'section';
  return (
    <Panel className={[styles.example, className].filter(Boolean).join(' ')} aria-labelledby={id + '-title'}>
      {cover && <p className={styles.coverTitle}>질문에서 <br/>답변까지</p>}
      <header className={styles.heading}>
        {cover
          ? <p id={id + '-title'} className={styles.previewLabel}>도서관 Workflow {stations.length}단계</p>
          : <h2 id={id + '-title'}>도서관 입문 실습</h2>}
        {children}
      </header>
      <ol className={styles.route} aria-label="예제 Workflow 실행 순서">
        {stations.map((station, i) => <li key={station.name}>
          <button type="button" className={styles.station} aria-pressed={selected === i} aria-controls={id + '-reading'}
            onClick={() => setSelected(i)}>
            <StationDrawing index={i}/>
            <span className={styles.stationLabel}><span aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>{station.name}</span>
          </button>
        </li>)}
      </ol>
      <section className={cover ? styles.previewReading : styles.reading} id={id + '-reading'} aria-live="polite" aria-atomic="true" aria-label="선택한 단계 내용">
        <strong><Icon name={selected === 0 ? 'question' : selected === 1 ? 'book' : 'output'} size={17}/>{reading.detail}</strong>
        <p>{reading.text}{'instruction' in reading && <small>{reading.instruction}</small>}</p>
      </section>
    </Panel>
  );
}
