'use client';

import {useEffect,useState} from 'react';
import {AppShell} from '@astryxdesign/core/AppShell';
import {Button} from '@astryxdesign/core/Button';
import {Divider} from '@astryxdesign/core/Divider';
import {Heading} from '@astryxdesign/core/Heading';
import {Layout,LayoutContent,LayoutHeader} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {Selector} from '@astryxdesign/core/Selector';
import {HStack,VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {TopNav,TopNavHeading} from '@astryxdesign/core/TopNav';
import StudioMark from '../../../ui/StudioMark';
import {samplePresentationCards,sampleQuestion,type PresentationCard} from '../../../domain/data-presentation';
import type {SlideTextField} from '../../../domain/data-presentation-text';
import {SlideOutline} from './SlideOutline';
import {SlideTextEditor} from './SlideTextEditor';
import {SourceInput,type SourceGroup} from './SourceInput';

interface Draft {
  cards:PresentationCard[];
  sources:SourceGroup[];
  sample:boolean;
  question:string;
  conclusionId:string;
  customConclusion?:string;
  coverMessage:string;
  mode:'question'|'conclusion';
}

function initialDraft():Draft {
  const cards = samplePresentationCards();
  return {cards,sources:[],sample:true,question:sampleQuestion,conclusionId:cards[0].id,coverMessage:'',mode:'question'};
}

function suggestedQuestion(card:PresentationCard|undefined) {
  const headings = card?.table?.headers.filter(Boolean).slice(0,2) ?? [];
  if (headings.length===2) return headings[0]+'에 따라 '+headings[1]+'에 어떤 차이가 있을까?';
  return card ? '「'+card.source+'」에서 확인할 수 있는 핵심 내용은 무엇일까?' : '';
}

function SampleMaterials() {
  return <HStack gap={3} wrap="wrap">
    <Link href="/report-examples/management/source.xlsx" download>예제 Excel</Link>
    <Link href="/examples/data-presentation/blank.pptx" download>빈 발표 양식</Link>
  </HStack>;
}

export function PresentationWorkbench() {
  const [draft,setDraft] = useState(initialDraft);
  const [ready,setReady] = useState(false);
  const [reading,setReading] = useState(false);
  const [generating,setGenerating] = useState<'ppt'|'web'>();
  const [notice,setNotice] = useState('');
  const [error,setError] = useState('');
  const [deckUrl,setDeckUrl] = useState<string>();
  const [webUrl,setWebUrl] = useState<string>();
  const [showCopyText,setShowCopyText] = useState(false);
  const [resetCount,setResetCount] = useState(0);
  const busy = !ready || reading || generating!==undefined;
  const {cards,question,conclusionId,coverMessage,mode,sample,sources} = draft;
  const linkedTitle = cards.find(card => card.id===conclusionId)?.title ?? '';
  const cover = mode==='question' ? question : draft.customConclusion ?? linkedTitle;
  const missingTitle = cards.findIndex(card => !card.title.trim());
  const canGenerate = cards.length>0 && Boolean(cover.trim()) && missingTitle===-1;

  useEffect(() => setReady(true),[]);
  useEffect(() => () => {
    if (deckUrl) URL.revokeObjectURL(deckUrl);
  },[deckUrl]);
  useEffect(() => () => {
    if (webUrl) URL.revokeObjectURL(webUrl);
  },[webUrl]);

  function update(next:Draft, announcement='') {
    setDraft(next);
    setDeckUrl(undefined);
    setWebUrl(undefined);
    setError('');
    setNotice(announcement);
    setShowCopyText(false);
  }

  function append(groups:SourceGroup[]) {
    const added = groups.flatMap(group => group.cards);
    const first = sample || !cards.length;
    update({
      ...draft,
      cards:first ? added : [...cards,...added], sources:first ? groups : [...sources,...groups], sample:false,
      ...(first && {question:suggestedQuestion(added[0]),conclusionId:added[0].id,customConclusion:undefined,
        coverMessage:'',mode:'question' as const}),
    },'자료 '+groups.length+'개에서 '+added.length+'장의 구성안을 추가했습니다.');
  }

  function remove(group:SourceGroup) {
    const ids = new Set(group.cards.map(card => card.id));
    const keep = cards.filter(card => !ids.has(card.id));
    const keepConclusion = keep.some(card => card.id===conclusionId);
    const keepQuestion = !group.cards.some(card => question===suggestedQuestion(card));
    update({...draft,cards:keep,sources:sources.filter(item => item.id!==group.id),
      question:keepQuestion && keep.length ? question : suggestedQuestion(keep[0]),
      conclusionId:keepConclusion ? conclusionId : keep[0]?.id ?? '',
      customConclusion:keepConclusion ? draft.customConclusion : undefined,
      mode:keepConclusion ? mode : 'question'},group.label+' 자료를 구성안에서 뺐습니다.');
  }

  function editCard(id:string,field:SlideTextField,value:string) {
    update({...draft,cards:cards.map(card => card.id===id ? {...card,[field]:value} : card)});
  }

  function editCover(field:SlideTextField,value:string) {
    if (field==='title') {
      update(mode==='question' ? {...draft,question:value} : {...draft,customConclusion:value});
    } else {
      update({...draft,coverMessage:value});
    }
  }

  function move(index:number,direction:-1|1) {
    const target = index+direction;
    if (busy || target<0 || target>=cards.length) return;
    const reordered = [...cards];
    const [moved] = reordered.splice(index,1);
    reordered.splice(target,0,moved);
    update({...draft,cards:reordered},(index+2)+'장에서 '+(target+2)+'장으로 옮겼습니다. '+moved.title);
    const focusUp = target===cards.length-1 || (direction===-1 && target>0);
    requestAnimationFrame(() => document.getElementById((focusUp?'up-':'down-')+moved.id)?.focus());
  }

  async function generate(format:'ppt'|'web') {
    if (busy || !canGenerate) return;
    setGenerating(format);
    setError('');
    setNotice(format==='web' ? '정적 웹을 만들고 있습니다.' : 'PowerPoint를 만들고 있습니다.');
    const coverText = {message:coverMessage};
    try {
      if (format==='web') {
        const {renderPresentationWeb} = await import('../../../domain/data-presentation-web');
        const html = renderPresentationWeb(cover,cards,coverText);
        setWebUrl(URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'})));
        setNotice('정적 웹을 만들었습니다. 미리보기를 열거나 HTML 파일을 내려받으세요.');
        return;
      }
      const {createPresentationFile} = await import('../../../server/data-presentation-export');
      const pptx = await createPresentationFile(cover,cards,coverText);
      setDeckUrl(URL.createObjectURL(new Blob([pptx],{type:'application/vnd.openxmlformats-officedocument.presentationml.presentation'})));
      setNotice('현재 순서로 PowerPoint를 만들었습니다.');
    } catch (err) {
      setError(err instanceof Error ? err.message : '발표 파일을 만들 수 없습니다.');
      setNotice('');
    } finally {
      setGenerating(undefined);
    }
  }

  const conclusionOptions = cards.map((card,i) => ({value:card.id,label:`${i+2}장 · ${card.title || '제목 입력 중'}`}));
  function outlineText() {
    return [[`1. 표지 · ${cover}`,coverMessage].filter(Boolean).join('\n'),...cards.map((card,index) => [
      `${index+2}. ${card.title}`,card.message,'근거 · '+card.evidence,'출처 · '+card.source,
    ].join('\n'))].join('\n\n');
  }
  async function copyOutline() {
    try {
      await navigator.clipboard.writeText(outlineText());
      setNotice('현재 순서의 제목과 근거를 복사했습니다. 작업실 질문에 붙여넣을 수 있습니다.');
    } catch {
      setShowCopyText(true);
      setNotice('구성안 본문을 선택해 복사하세요.');
    }
  }
  return <AppShell height="auto" variant="surface" topNav={<TopNav label="작업실 탐색"
    heading={<TopNavHeading logo={<StudioMark/>} heading="Workflow Studio" headingHref="/"/>}
    endContent={<Link href="/?view=templates">예제 템플릿으로</Link>}/>}>
    <Layout height="auto" contentWidth="78rem" header={<LayoutHeader padding={6}>
      <VStack gap={2}>
        <Heading level={1} type="display-2" style={{wordBreak:'keep-all',textWrap:'balance'}}>데이터를 분석하고 발표 자료를 만들기</Heading>
        <Text>각 장의 근거를 확인하고 제목과 핵심 메시지를 다듬으세요. 정한 순서대로 PowerPoint나 정적 웹페이지를 만들 수 있습니다.</Text>
      </VStack>
    </LayoutHeader>}>
      <LayoutContent padding={6}>
        <VStack gap={4} style={{minWidth:0,overflowWrap:'anywhere'}}>
          <VStack as="section" gap={2}>
            <Heading level={2}>발표 원자료</Heading>
            <Text weight="semibold">{sample ? '가상 예제 데이터' : '내 자료'} · {cards.length}개 본문 슬라이드</Text>
            {sample && <SampleMaterials/>}
            {!sample && <VStack gap={2}>
              {sources.map(group => <HStack key={group.id} gap={2} wrap="wrap" align="center">
                <Text>{group.label} · {group.cards.length}장</Text>
                <Button label="빼기" aria-label={group.label+' 빼기'} size="sm" variant="ghost" isDisabled={busy} onClick={() => remove(group)}/>
              </HStack>)}
              <HStack><Button label="가상 예제로 돌아가기" isDisabled={busy} onClick={() => {
                update(initialDraft(),'가상 예제 구성안을 열었습니다.'); setResetCount(n => n+1);
              }}/></HStack>
            </VStack>}
            <SourceInput key={resetCount} sample={sample} disabled={busy} onBusy={setReading} onRead={append}/>
          </VStack>
          <Divider/>
          <VStack as="section" gap={2}>
            <Heading level={2}>표지 제목</Heading>
            <HStack gap={3} wrap="wrap" align="end">
              <Selector label="제목 형식" value={mode} isDisabled={busy || !cards.length} options={[
                {value:'question',label:'질문형'},{value:'conclusion',label:'결론형'},
              ]} onChange={value => {if (value==='question' || value==='conclusion') update({...draft,mode:value});}}/>
              {mode==='question' ? <TextInput label="발표 질문" value={question} width="min(100%, 42rem)" isDisabled={busy || !cards.length}
                onChange={value => update({...draft,question:value})}/>
                : <Selector label="근거를 확인한 결론" value={conclusionId} options={conclusionOptions} isDisabled={busy || !cards.length}
                  width="min(100%, 42rem)" onChange={value => {if (value) update({...draft,conclusionId:value,customConclusion:undefined});}}/>}
            </HStack>
          </VStack>
          <Divider/>
          <VStack as="section" gap={3}>
            <HStack gap={3} justify="between" align="center" wrap="wrap">
              <VStack gap={1}><Heading level={2}>슬라이드 구성안</Heading>
                <Text color="secondary">표지 1장 · 본문 {cards.length}장</Text></VStack>
              <HStack gap={2} wrap="wrap">
                <Button label="구성안 복사" isDisabled={busy || !cards.length || !cover.trim()} onClick={copyOutline}/>
                <Button label="PPT 만들기" variant="primary" isDisabled={busy || !canGenerate}
                  isLoading={generating==='ppt'} onClick={() => generate('ppt')}/>
                <Button label="정적 웹 만들기" isDisabled={busy || !canGenerate}
                  isLoading={generating==='web'} onClick={() => generate('web')}/>
              </HStack>
            </HStack>
            <section aria-live="polite" aria-atomic="true">
              {notice && <Text>{notice}</Text>}
              {(deckUrl || webUrl) && <HStack gap={4} wrap="wrap">
                {deckUrl && <Link href={deckUrl} download="발표자료.pptx">PowerPoint 다운로드</Link>}
                {webUrl && <>
                  <Link href={webUrl} target="_blank" rel="noopener noreferrer">웹 미리보기 (새 창)</Link>
                  <Link href={webUrl} download="index.html">HTML 다운로드</Link>
                </>}
              </HStack>}
            </section>
            {showCopyText && <TextArea label="복사할 구성안" value={outlineText()} isReadOnly rows={5} onChange={() => {}}/>}
            {error && <Text role="alert">{error}</Text>}
            {cards.length ? <>
              {missingTitle!==-1 && <Text>{missingTitle+2}장의 제목을 입력하면 파일을 만들 수 있습니다.</Text>}
              <VStack gap={1}>
                <Text><strong>01 · 표지</strong>　{cover.trim() || '표지 제목을 입력하세요.'}</Text>
                {coverMessage && <Text color="secondary" style={{whiteSpace:'pre-line'}}>{coverMessage}</Text>}
                <SlideTextEditor slideNumber={1} title={cover} message={coverMessage} isDisabled={busy} onEdit={editCover}/>
              </VStack>
              <SlideOutline cards={cards} busy={busy} move={move} edit={editCard}/>
            </> : <Text>자료를 가져오거나 가상 예제로 돌아가 구성안을 시작하세요.</Text>}
          </VStack>
        </VStack>
      </LayoutContent>
    </Layout>
  </AppShell>;
}
