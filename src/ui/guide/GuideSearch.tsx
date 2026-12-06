import { useRef, useState } from 'react';
import { ArrowUpRight, Search } from 'lucide-react';
import StudioDialog from '../StudioDialog';
import { guideHelp, guideSteps } from './content';
import { guideAddress, guideSections, type GuidePosition, type GuideSection } from './navigation';
import styles from './GuideSearch.module.css';

type Topic = {
  title: string;
  group: string;
  keywords: string;
  position: GuidePosition;
};

const referenceWords = {
  goals: '예제 템플릿 회의록 회의 메모 추가 인쇄 할 일 목록 도서관 예약 측정표 웨이퍼 업무 보고서 문서 선택 빈 설계 사본 만들기',
  terms: 'Workflow 워크플로 Agent 에이전트 AI 블록 연결선 용어 뜻 자료 도구 MCP',
  menus: '메뉴 위치 작업실 홈 내 Agent 외부 프로젝트 흐름도 폴더 근거 코드 공유 게시 저장 휴지통 다시 열기 실행 기록',
  blocks: '블록 목록 검색 도구 자료 지식 저장소 Skill 스킬 어떤 블록 추가',
  help: 'FAQ 자주 묻는 질문 고장 오류 문의 복사 작업실 운영자에게 도움 요청하기 고객 지원',
} satisfies Partial<Record<GuideSection, string>>;

function topics(step: number): Topic[] {
  return [
    ...guideSteps.map((item, index): Topic => ({
      title: item.title, group: '첫 실습 · ' + (index + 1) + '단계',
      keywords: [item.goal, ...item.actions].join(' '),
      position: {section:'start', step:index + 1},
    })),
    ...guideHelp.map((item): Topic => ({
      title: item.title, group: '문제 해결',
      keywords: [item.shortLabel, ...item.actions, item.success].join(' '),
      position: {section:'help', step, issue:item.id, helpOrigin:'guide'},
    })),
    ...Object.entries(referenceWords).map(([key, keywords]): Topic => {
      const section = key as keyof typeof referenceWords;
      return {title:guideSections[section], group:'사용 설명서', keywords, position:{section, step}};
    }),
  ];
}

function resultsFor(entries: Topic[], query: string) {
  const words = query.normalize('NFKC').trim().toLocaleLowerCase('ko').split(/\s+/);
  if (!words[0]) return entries.filter(item =>
    (item.position.section === 'start' && item.position.step === 1) ||
    item.position.section === 'menus' || item.position.issue === 'model');
  return entries.map(item => {
    const title = item.title.toLocaleLowerCase('ko');
    const body = (item.group + ' ' + item.keywords).toLocaleLowerCase('ko');
    const score = words.every(word => title.includes(word) || body.includes(word))
      ? words.reduce((sum, word) => sum + (title.includes(word) ? 3 : 1), 0) : 0;
    return {item, score};
  }).filter(match => match.score > 0).sort((a, b) => b.score - a.score).map(match => match.item);
}

export function GuideSearch({step, onClose, onOpen}: {
  step: number; onClose: () => void; onOpen: (position: GuidePosition) => void;
}) {
  const [query, setQuery] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const results = resultsFor(topics(step), query);
  return <StudioDialog title="가이드 검색" size="form" onClose={onClose} initialFocus={field}>
    <label className={styles.field}>
      <Search size={18} aria-hidden="true"/>
      <input type="search" ref={field} aria-label="가이드 검색어" placeholder="회원증, 회의록, 실행 실패" value={query}
        onChange={event => setQuery(event.target.value)} />
    </label>
    <p className={styles.count} role="status">{query.trim() ? '검색 결과 ' + results.length + '개' : '바로 찾아보기'}</p>
    {results.length ? <ul className={styles.results}>
      {results.map(({title, group, position}) => {
        const url = guideAddress(position.section, position.step, position.issue, position.helpOrigin);
        return <li key={url}><a href={url} onClick={event => {
          if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          onOpen(position);
        }}><small>{group}</small><strong>{title}</strong><ArrowUpRight size={16} aria-hidden="true"/></a></li>;
      })}
    </ul> : <p className={styles.empty}>화면에 보이는 버튼 이름이나 짧은 단어로 찾아보세요.
      <button type="button" onClick={() => {setQuery(''); field.current?.focus();}}>검색어 지우기</button></p>}
  </StudioDialog>;
}
