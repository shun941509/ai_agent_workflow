import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronDown, List, Play, Search } from 'lucide-react';
import { levels, type Lesson } from '../../domain/types';
import type { WorkPurpose } from '../../domain/work-documents';
import type { WorkspaceDestination } from '../WorkspaceNav';
import { GuideGoals, GuideTroubleshooting, type GuideLesson } from '../WorkflowGuide';
import { BlockReference, type BlockFilters } from './BlockReference';
import { GuideWalkthrough } from './GuideWalkthrough';
import { MenuReference } from './MenuReference';
import { VisualGlossary, type GlossaryTerm } from './VisualGlossary';
import referenceStyles from '../WorkflowGuide.module.css';
import { guideSteps } from './content';
import { FirstGuideStart, FirstGuideSteps } from './FirstGuideStart';
import { FirstGuideQuestions } from './FirstGuideQuestions';
import { GuideSearch } from './GuideSearch';
import { GuideAgentConcept, GuideCoreFeatures, GuideUseCases } from './GuideVisualConcepts';
import { GuideCreationVisual } from './GuideCreationVisual';
import { guideAddress, guideSections, type GuidePosition, type GuideSection } from './navigation';
import styles from './GuidePage.module.css';

const stepLinks = ['준비 확인', '예제 열기', '질문 실행', '답변 확인', '지시 바꾸기'];
const contents = [
  {label:'따라 하기', links:['start', 'goals']},
  {label:'화면 찾아보기', links:['menus', 'blocks', 'terms']},
  {label:'도움받기', links:['help']},
] as const;

type Props = GuidePosition & {
  userId: string;
  lessons: readonly Omit<Lesson, 'graph'>[];
  lesson?: GuideLesson;
  busy?: boolean;
  hasExample?: boolean;
  practiceProjectId?: string;
  modelReady: boolean;
  onNavigate: (position: GuidePosition, href?: string) => void;
  onOpenMenu: (menu: WorkspaceDestination) => void;
  onStartExample: () => void;
  onOpenTemplate: (id: string) => void;
  onStartWork: (id: WorkPurpose) => void;
  onStartBlank: () => void;
  onReturn: () => void;
  returnLabel: string;
};

function readNumber(key: string) {
  try {
    const value = Number(localStorage.getItem(key));
    return value >= 1 && value <= guideSteps.length && Number.isInteger(value) ? value : 1;
  } catch { return 1; }
}

function readChecks(key: string): number[] {
  try {
    const values: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(values) ? values.filter(value => Number.isInteger(value) && value >= 1 && value <= guideSteps.length) : [];
  } catch { return []; }
}

function remember(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* Keep the current page usable with storage disabled. */ }
}

function focusHelpIssue(issue: NonNullable<GuidePosition['issue']>) {
  const target = document.getElementById('guide-help-' + issue);
  target?.focus({preventScroll:true});
  target?.scrollIntoView({block:'start'});
}

function PracticeCheck({step, storageKey, success, available}: {step: number; storageKey: string; success: string; available: boolean}) {
  const [checked, setChecked] = useState(() => readChecks(storageKey).includes(step));
  function update(value: boolean) {
    setChecked(value);
    const otherSteps = readChecks(storageKey).filter(item => item !== step);
    remember(storageKey, JSON.stringify(value ? [...otherSteps, step] : otherSteps));
  }
  return <div className={styles.check}>
    <h3><Check aria-hidden="true" size={18} />완료 기준</h3>
    <p>{success}</p>
    {available ? <label><input type="checkbox" checked={checked} onChange={event => update(event.target.checked)} />
      {step === 1 ? '준비 상태를 직접 확인했어요' : '실제 편집기에서 직접 확인했어요'}</label>
      : <small>예제를 열고 돌아오면 내 실습의 완료 기준을 직접 체크할 수 있습니다.</small>}
  </div>;
}

export function GuidePage(props: Props) {
  return <GuideReader key={props.userId} {...props} />;
}

function GuideReader({
  section, step, issue, helpOrigin, userId, lessons, lesson, busy, hasExample, practiceProjectId, modelReady,
  onNavigate, onOpenMenu, onStartExample, onOpenTemplate, onStartWork, onStartBlank, onReturn, returnLabel,
}: Props) {
  const activeStep = Math.min(guideSteps.length, Math.max(1, step));
  const current = guideSteps[activeStep - 1];
  const issueOrigin = section === 'start' ? 'practice' : helpOrigin ?? 'guide';
  const bookmarkKey = 'studio.guide.read.' + userId;
  const [lastRead, setLastRead] = useState(() => readNumber(bookmarkKey));
  const [blockFilters, setBlockFilters] = useState<BlockFilters>({term: '', firstLevel: '전체'});
  const [glossaryTerm, setGlossaryTerm] = useState<GlossaryTerm>('Workflow');
  const focusReferenceLink = useRef(false);
  const pageHeading = useRef<HTMLHeadingElement>(null);
  const chapterHeading = useRef<HTMLHeadingElement>(null);
  const focusNext = useRef(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [indexOpen, setIndexOpen] = useState(false);
  const indexButton = useRef<HTMLButtonElement>(null);
  const [practiceOpen, setPracticeOpen] = useState(false);
  const [storyVisit, setStoryVisit] = useState(0);
  const previewParams = section === 'goals' && typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const previewSource = previewParams?.get('from');
  const linkedPreview = Boolean(previewParams?.get('template'));

  useEffect(() => {
    if (section === 'start' && activeStep > 1) {
      setLastRead(activeStep);
      remember(bookmarkKey, String(activeStep));
    }
  }, [section, activeStep, bookmarkKey]);

  useLayoutEffect(() => {
    pageHeading.current?.focus({preventScroll:true});
  }, []);
  useLayoutEffect(() => {
    if (section === 'help' && issue) focusHelpIssue(issue);
    else if (focusNext.current) chapterHeading.current?.focus();
    focusNext.current = false;
  }, [section, activeStep, issue, helpOrigin, linkedPreview]);

  function navigate(destination: GuideSection, targetStep: number, targetIssue?: GuidePosition['issue'], origin = issueOrigin) {
    setIndexOpen(false);
    if (!linkedPreview && section === destination && activeStep === targetStep && issue === targetIssue &&
      (!targetIssue || origin === issueOrigin)) {
      if (destination === 'help' && targetIssue) focusHelpIssue(targetIssue);
      else {
        if (destination === 'start' && targetStep === 1) flushSync(() => setStoryVisit(visit => visit + 1));
        chapterHeading.current?.focus();
      }
      return;
    }
    focusNext.current = true;
    onNavigate({section:destination, step:targetStep, issue:targetIssue, helpOrigin:targetIssue ? origin : undefined});
  }

  useLayoutEffect(() => {
    if (section === 'goals' && linkedPreview) document.getElementById('guide-template-title')?.focus();
    if (focusReferenceLink.current) {
      document.getElementById('guide-library-preview-link')?.focus();
      focusReferenceLink.current = false;
    }
  }, [section, linkedPreview]);

  const sourceParams = new URLSearchParams({template:'library-visit', from:section});
  if (section === 'blocks') {
    if (blockFilters.term) sourceParams.set('q', blockFilters.term);
    if (blockFilters.firstLevel !== '전체') sourceParams.set('level', blockFilters.firstLevel);
  }
  const libraryPreview = <a id="guide-library-preview-link" className={referenceStyles.referenceAction}
    href={guideAddress('goals', activeStep) + '&' + sourceParams}
    onClick={event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      onNavigate({section:'goals', step:activeStep}, event.currentTarget.href);
    }}>도서관 방문 준비하기에서 보기</a>;
  const returnToReference = linkedPreview && (previewSource === 'terms' || previewSource === 'blocks') &&
    <button className={referenceStyles.referenceAction} type="button" onClick={() => {
      if (previewSource === 'terms') setGlossaryTerm('도구');
      else setBlockFilters({
        term: previewParams?.get('q') ?? '',
        firstLevel: levels.find(level => level === previewParams?.get('level')) ?? '전체',
        browseAll: !previewParams?.has('q') && !previewParams?.has('level'),
      });
      focusReferenceLink.current = true;
      navigate(previewSource, activeStep);
    }}>{previewSource === 'terms' ? '도구 설명으로 돌아가기' : '블록·자료 검색 결과로 돌아가기'}</button>;

  const startLabel = hasExample ? '예제 편집기 열기' : '예제로 시작하기';
  const workButton = <button type="button" className="btn primary" disabled={busy} onClick={onStartExample}>
    <Play size={15} aria-hidden="true" />{startLabel}</button>;
  const bookmark = section === 'start' && activeStep > 1 ? activeStep : lastRead;
  function readStep(number: number) {
    setPracticeOpen(true);
    // The overview can also be reached through reference menus without restarting the lesson.
    if (number === 1) {
      setLastRead(1);
      remember(bookmarkKey, '1');
    }
    navigate('start', number);
  }
  const stepNavigation = <div className={styles.stepNavigation}>
      <div className={styles.readHead}>
        <span>도서관 안내 실습</span>
        {bookmark > 1 && <div className={styles.readControls}>
          <button type="button" onClick={() => readStep(1)}>처음부터 보기</button>
        </div>}
      </div>
      <nav aria-label="첫 실습 단계" className={styles.steps}><ol>
        {stepLinks.map((name, i) => <li key={name}>
          <button type="button" onClick={() => readStep(i + 1)} aria-current={activeStep === i + 1 ? 'step' : undefined}>
            <span>{i + 1}</span>{name}</button>
        </li>)}
      </ol></nav>
  </div>;
  const practice = <>
        {stepNavigation}
        {activeStep === 1 && <FirstGuideSteps onStep={readStep} />}
        <GuideWalkthrough key={activeStep} step={current} workButton={activeStep !== 1 && workButton}>
          <PracticeCheck key={[activeStep, practiceProjectId].join('.')} step={activeStep}
            available={activeStep === 1 || Boolean(practiceProjectId)}
            storageKey={'studio.guide.checked.' + JSON.stringify([userId, activeStep === 1 ? 'setup' : practiceProjectId ?? 'library'])} success={current.success} />
          <section className={styles.tip} aria-labelledby="guide-step-tip-title">
            <h3 id="guide-step-tip-title">이 단계에서 막혔을 때</h3>
            <p>{current.tip}</p>
            <button className={styles.textButton} type="button" onClick={() => navigate('help', activeStep, current.helpId)}>문제 해결</button>
          </section>
        </GuideWalkthrough>
        {activeStep === 2 && <GuideCreationVisual />}
        <nav className={styles.turnPage} aria-label="단계 이동">
          {activeStep > 1 && <button type="button" onClick={() => readStep(activeStep - 1)}><ArrowLeft size={16} aria-hidden="true" />이전 단계</button>}
          <button type="button" onClick={() => activeStep === guideSteps.length ? navigate('goals', activeStep) : readStep(activeStep + 1)}>
            {activeStep === guideSteps.length ? '목적별로 만들기' : '다음 단계'}<ArrowRight size={16} aria-hidden="true" />
          </button>
        </nav>
  </>;

  return <article className={styles.page} aria-labelledby="guide-page-title">
    <header className={styles.header} onKeyDown={event => {
      if (indexOpen && event.key === 'Escape') {
        setIndexOpen(false);
        indexButton.current?.focus();
      }
    }}>
      <h1 ref={pageHeading} id="guide-page-title" tabIndex={-1}>Workflow 설계 가이드</h1>
      <section className={styles.headerTools} aria-label="가이드 탐색">
        <button type="button" className={styles.back} aria-label={returnLabel} title={returnLabel} onClick={onReturn}>
          <ArrowLeft size={16} aria-hidden="true" />돌아가기</button>
        <button type="button" className={styles.find} aria-haspopup="dialog" onClick={() => {setIndexOpen(false); setSearchOpen(true);}}>
          <Search size={17} aria-hidden="true"/>가이드 검색
        </button>
        <button ref={indexButton} type="button" className={styles.indexToggle} aria-expanded={indexOpen} aria-controls="guide-contents"
          onClick={() => setIndexOpen(open => !open)}>
          <List size={17} aria-hidden="true" />가이드 목차
        </button>
      </section>
      <nav hidden={!indexOpen} id="guide-contents" className={styles.sections} aria-label="가이드 메뉴">
        {contents.map(group => <section key={group.label} className={styles.indexGroup}>
          <strong>{group.label}</strong>
          {group.links.map(id => {
            const targetStep = id === 'start' && section === 'start' ? bookmark : activeStep;
            return <a key={id} href={guideAddress(id, targetStep)} aria-current={id === section ? 'page' : undefined}
              onClick={event => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                navigate(id, targetStep);
              }}>{guideSections[id]}</a>;
          })}
        </section>)}
      </nav>
    </header>
    <section className={styles.reader}>
    {section === 'start' ? <>
      <section className={styles.chapter} aria-labelledby="guide-chapter-title">
        {activeStep === 1 ? <FirstGuideStart key={storyVisit} headingRef={chapterHeading} title={current.title}
          modelReady={modelReady} workButton={workButton} /> : <header className={styles.chapterHeader}>
          <h2 id="guide-chapter-title" tabIndex={-1} ref={chapterHeading}>{current.title}</h2>
          <p>{current.goal}</p>
        </header>}
        {activeStep === 1 ? <section className={styles.afterStory} aria-label="이어서 해보기">
          {bookmark > 1 && <button type="button" className={styles.resume} onClick={() => readStep(bookmark)}>읽던 {bookmark}단계 이어 보기<ArrowRight size={16} aria-hidden="true" /></button>}
          <details className={styles.fold} open={practiceOpen} onToggle={event => setPracticeOpen(event.currentTarget.open)}>
            <summary><BookOpen size={19} aria-hidden="true" />편집기에서 따라 하기<ChevronDown size={17} aria-hidden="true" /></summary>
            {practice}
          </details>
          <details className={styles.fold}>
            <summary>첫 실습 질문 모아 보기<ChevronDown size={17} aria-hidden="true" /></summary>
            <FirstGuideQuestions modelReady={modelReady} onHelp={topic => navigate('help', activeStep, topic)} />
          </details>
          <a className={styles.nextStory} href={guideAddress('goals', activeStep)} onClick={event => {
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            navigate('goals', activeStep);
          }}>다른 업무로 체험하기<ArrowRight size={18} aria-hidden="true" /></a>
        </section> : practice}
      </section>
    </> : section === 'blocks' ? <BlockReference headingRef={chapterHeading} filters={blockFilters} onChange={setBlockFilters}
      libraryPreview={libraryPreview} />
      : section === 'menus' ? <MenuReference headingRef={chapterHeading}
        onOpen={menu => menu === 'guide' ? navigate('start', 1) : onOpenMenu(menu)} />
      : <section className={styles.lookup} aria-labelledby="guide-chapter-title">
      <h2 id="guide-chapter-title" tabIndex={-1} ref={chapterHeading}>{guideSections[section]}</h2>
      {section === 'goals' && <GuideGoals lesson={lesson} lessons={lessons} onStartBlank={onStartBlank} onOpenTemplate={onOpenTemplate} onStartWork={onStartWork} busy={busy}
        returnToReference={returnToReference} examples={!linkedPreview && <GuideUseCases step={activeStep} />} />}
      {section === 'terms' && <>
        <VisualGlossary selected={glossaryTerm} onSelect={setGlossaryTerm} libraryPreview={libraryPreview} />
        <GuideAgentConcept />
        <GuideCoreFeatures />
      </>}
      {section === 'help' && <GuideTroubleshooting step={activeStep} issue={issue} origin={issueOrigin}
        onSelectIssue={id => navigate('help', activeStep, id)}
        onReturnToStep={() => navigate('start', activeStep)} />}
    </section>}
    </section>
    {searchOpen && <GuideSearch step={activeStep} onClose={() => setSearchOpen(false)}
      onOpen={position => {
        flushSync(() => setSearchOpen(false));
        navigate(position.section, position.step, position.issue, position.helpOrigin);
      }} />}
  </article>;
}
