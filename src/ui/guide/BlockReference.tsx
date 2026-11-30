import { useId, useRef, useState, type MouseEvent, type ReactNode, type Ref } from 'react';
import { ArrowRight, BookOpen } from 'lucide-react';
import { palette } from '../../domain/catalog';
import { levels, type Level } from '../../domain/types';
import { BlockIcon } from '../editor/Icons';
import { BlockPlateDialog } from './BlockPlateDialog';
import styles from '../WorkflowGuide.module.css';

// A jump within the guide should leave its return-to-workspace history entry intact.
function jumpToReference(event: MouseEvent<HTMLAnchorElement>) {
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  const heading = document.getElementById(event.currentTarget.hash.slice(1));
  if (!heading) return;
  event.preventDefault();
  heading.focus({preventScroll: true});
  heading.scrollIntoView({block: 'start'});
}

const resources = [
  { name: '참고 자료', description: 'Agent가 읽을 원문입니다. 수령 규정을 참고 자료로 연결하면 준비물 안내에 그 규정을 쓸 수 있습니다.', aliases: '문서 파일', source: '수령 규정', target: '방문 안내 Agent', blockType:'resource.context' },
  { name: 'Skill', description: 'Agent가 따를 작업 방법입니다. 도구 및 자료에 SKILL.md를 등록한 뒤 AI 작업 블록에서 사용할 Skill을 고르세요.', aliases: '스킬 지침 마크다운', source: '방문 안내 작성 Skill', target: '방문 안내 Agent', blockType:'instruction.skill' },
  { name: '지식 저장소', description: '질문에 맞는 구절을 찾을 자료 모음입니다. 자료 검색 블록이 운영 안내에서 토요일 운영시간을 찾습니다.', aliases: '지식저장소 RAG', source: '중앙도서관 운영 안내', target: '토요일 운영시간 검색', blockType:'knowledge.search' },
  { name: 'MCP 연결', description: '외부 도구를 호출하는 연결입니다. 예제에서는 도구 사용 블록이 도서관의 예약 조회 도구를 호출합니다.', aliases: '엠시피 외부 도구', source: '도서관 예약 조회 MCP', target: '내 예약 조회', blockType: 'tool.invoke' },
];

export type BlockFilters = { term: string; firstLevel: Level | '전체'; browseAll?: boolean };
const blockPurposes = [
  { task: '질문 받기', term: '사용자 입력' },
  { task: '내 규정 읽히기', term: '참고 자료' },
  { task: '예약 목록 조회하기', term: '도구 사용' },
  { task: '답변 돌려주기', term: '답변 전달' },
];

export function BlockReference({filters, onChange, headingRef, libraryPreview}: {
  filters: BlockFilters;
  onChange: (filters: BlockFilters) => void;
  headingRef: Ref<HTMLHeadingElement>;
  libraryPreview: ReactNode;
}) {
  const levelGroup = useId();
  const searchInput = useRef<HTMLInputElement>(null);
  const [openType, setOpenType] = useState<string | null>(null);
  const openBlock = palette.find(item => item.type === openType);
  const {term, firstLevel} = filters;
  const query = term.trim().toLocaleLowerCase('ko');
  const matches = (...parts: string[]) => parts.join(' ').toLocaleLowerCase('ko').includes(query);
  const blocks = palette.filter(block => (firstLevel === '전체' || block.level === firstLevel)
    && matches(block.name, block.description, ...(block.modes ?? []).map(mode => mode.label)));
  const materials = resources.filter(item => matches(item.name, item.description, item.aliases, item.source, item.target));
  const filtered = Boolean(query || firstLevel !== '전체');
  const showResults = filtered || Boolean(filters.browseAll);
  const resultsId = useId();
  return <section className={styles.reference} aria-labelledby="guide-block-reference">
    <h2 ref={headingRef} id="guide-block-reference" tabIndex={-1}>블록·자료 찾아보기</h2>
    <section className={styles.blockIndex} aria-labelledby="guide-block-index">
      <h3 id="guide-block-index" tabIndex={-1}>블록·자료 색인</h3>
      <section className={styles.purposeSearch} aria-label="하려는 일로 블록·자료 찾기">
        <p>어떤 일을 하고 싶으세요?</p>
        <ul>{blockPurposes.map(({task, term: keyword}) => <li key={keyword}>
          <button type="button" aria-pressed={term === keyword && firstLevel === '전체'}
            onClick={() => onChange({...filters, term:keyword, firstLevel:'전체'})}>{task}<ArrowRight aria-hidden="true" size={14} /></button>
        </li>)}</ul>
      </section>
      <div className={styles.filters}>
        <label className={styles.search}>
          블록·자료 이름 검색
          <input ref={searchInput} type="search" value={term} placeholder="AI 작업, Skill, 지식 저장소" onChange={event => onChange({...filters, term:event.target.value})} />
        </label>
        <fieldset className={styles.levelPicker}>
          <legend>블록 추천 수준</legend>
          <div>{(['전체', ...levels] as const).map(level => <label key={level}>
            <input type="radio" name={levelGroup} checked={firstLevel === level} onChange={() => onChange({...filters, firstLevel:level})} />
            <span>{level}</span>
          </label>)}</div>
        </fieldset>
      </div>
      <div className={styles.resultBar}>
        {!filtered && <button type="button" className={styles.referenceAction} aria-expanded={showResults} aria-controls={resultsId}
          onClick={() => onChange({...filters, browseAll:!showResults})}>{showResults ? '전체 목록 접기' : '모든 블록과 자료 보기'}</button>}
        {!showResults && <button type="button" className={styles.plateLink} aria-haspopup="dialog"
          onClick={() => setOpenType('agent.team')}><BookOpen size={17} aria-hidden="true" />Agent 팀 그림 설명</button>}
        {showResults && <>
        <p role="status">{!blocks.length && !materials.length
          ? '일치하는 항목이 없습니다.'
          : `설계 블록 ${blocks.length}개 · 자료 종류 ${materials.length}개`}</p>
        {(term || firstLevel !== '전체') && <button type="button" className={styles.referenceAction} onClick={() => {
          onChange({...filters, term:'', firstLevel:'전체', browseAll:false});
          searchInput.current?.focus();
        }}>검색 조건 초기화</button>}
        {blocks.length > 0 && materials.length > 0 &&
          <a className={styles.materialJump} href="#guide-material-reference" onClick={jumpToReference}>자료 설명으로 이동</a>}
        </>}
      </div>
      <div className={styles.columns} id={resultsId} hidden={!showResults}>
        {blocks.length > 0 && <section>
          <h3>편집기에서 추가하는 블록</h3>
          {levels.map(level => {
            const items = blocks.filter(item => item.level === level);
            if (!items.length) return null;
            return <div className={styles.level} key={level}>
              <h4>{level}부터 추천 · {items.length}개</h4>
              <dl className={styles.terms}>{items.map(item => <div key={item.type}>
                <dt><button type="button" className={styles.plateLink} aria-haspopup="dialog"
                  aria-label={item.name + ' 그림 설명'} onClick={() => setOpenType(item.type)}>
                  <BlockIcon type={item.type} />{item.name}
                </button></dt>
                <dd>{item.description}</dd>
              </div>)}</dl>
            </div>;
          })}
        </section>}
        {materials.length > 0 && <section>
          <h3 id="guide-material-reference" tabIndex={-1}>도구 및 자료에서 등록하는 자료</h3>
          <p className={styles.referenceHint}>각 자료가 어느 블록에 연결되는지 예제에서 확인하세요.</p>
          {libraryPreview}
          <dl className={styles.materials}>{materials.map(item => {
            const related = palette.find(block => block.type === item.blockType);
            return <div key={item.name}>
              <dt>{item.name}</dt>
              <dd>{item.description}
                <span className={styles.resourceFlow}>
                  <span>{item.source}</span>
                  <span className={styles.uses}><ArrowRight size={15} aria-hidden="true" /><span className={styles.srOnly}>사용하는 블록</span></span>
                  <span>{item.target}</span>
                </span>
                {related && <p>사용하는 블록 · {related.name}({related.level})</p>}
              </dd>
            </div>;
          })}</dl>
        </section>}
      </div>
    </section>
    {openBlock && <BlockPlateDialog key={openBlock.type} id={openBlock.type} name={openBlock.name} onClose={() => setOpenType(null)} />}
  </section>;
}
