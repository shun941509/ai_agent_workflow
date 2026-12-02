'use client';

import {useEffect, useState} from 'react';
import {AppShell} from '@astryxdesign/core/AppShell';
import {TopNav, TopNavHeading} from '@astryxdesign/core/TopNav';
import {AspectRatio} from '@astryxdesign/core/AspectRatio';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {FileInput} from '@astryxdesign/core/FileInput';
import {Divider} from '@astryxdesign/core/Divider';
import {Grid} from '@astryxdesign/core/Grid';
import {VStack, HStack} from '@astryxdesign/core/Stack';
import {Link} from '@astryxdesign/core/Link';
import StudioMark from '../../../ui/StudioMark';

const base = '/report-examples/management/';
const resources = [
  ['완성형 보고서','26장 · 편집 가능한 PowerPoint','sample.pptx'],
  ['빈 발표 양식','같은 주제의 차트·표·본문 자리','blank.pptx'],
  ['예제 Excel','월별실적 · 입력 사전 · KPI 산식','source.xlsx'],
  ['발표자 수첩','장별 대본 · 보고 근거 · 예상 질문','presenter.html'],
] as const;

type Generated = {deck:string; guide:string; month:string; count:number; title:string};

function WorkbookForm() {
  const [file,setFile] = useState<File | null>(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [result,setResult] = useState<Generated>();
  useEffect(() => () => {
    if (result) { URL.revokeObjectURL(result.deck); URL.revokeObjectURL(result.guide); }
  },[result]);
  async function generate() {
    if (!file || busy) return;
    setBusy(true);
    setError('');
    setResult(undefined);
    try {
      const {readReportWorkbook} = await import('../../../domain/management-report-workbook');
      const rows = await readReportWorkbook(await file.arrayBuffer());
      const [{buildManagementReport},{renderManagementPptx},{managementPresenterGuide}] = await Promise.all([
        import('../../../domain/management-report-data'), import('../../../server/management-report-pptx'),
        import('../../../domain/management-report-guide'),
      ]);
      const slides = buildManagementReport(rows,'사용자 통합문서');
      const deck = new Uint8Array(await renderManagementPptx(slides));
      const guide = managementPresenterGuide(slides);
      setResult({
        deck:URL.createObjectURL(new Blob([deck],{type:'application/vnd.openxmlformats-officedocument.presentationml.presentation'})),
        guide:URL.createObjectURL(new Blob([guide],{type:'text/html;charset=utf-8'})),
        month:rows.at(-1)!.month, count:slides.length, title:slides[0].title,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : '파일을 처리할 수 없습니다. 예제 Excel의 시트와 열을 확인하세요.');
    } finally {
      setBusy(false);
    }
  }
  return <VStack as="section" gap={3}>
    <Heading level={2}>내 실적으로 보고하기</Heading>
    <Text>예제 Excel의 ‘월별실적’을 수정하세요. 같은 사업부의 연속 24개월이 있어야 전월과 전년 동월을 비교할 수 있습니다.</Text>
    <FileInput label="수정한 Excel 통합문서" placeholder="XLSX 파일 선택" accept=".xlsx" value={file}
      isDisabled={busy} maxSize={2*1024*1024} onChange={next => {setFile(Array.isArray(next) ? next[0] ?? null : next); setResult(undefined); setError('');}}/>
    <Text color="secondary" type="supporting">최대 2 MB · 이 브라우저에서 처리합니다.</Text>
    <HStack><Button variant="primary" label="보고 자료 만들기" isDisabled={!file || busy} isLoading={busy} onClick={generate}/></HStack>
    <section aria-live="polite">
      {busy && <Text>슬라이드와 발표 대본을 계산하고 있습니다.</Text>}
      {error && <p role="alert">{error}</p>}
      {result && <VStack gap={2}><Heading level={3}>{result.month} 보고서 · {result.count}장</Heading><Text>{result.title}</Text>
        <HStack gap={4} wrap="wrap"><Link href={result.deck} download={'경영보고-'+result.month+'.pptx'}>새 PowerPoint 다운로드</Link>
          <Link href={result.guide} download={'발표자수첩-'+result.month+'.html'}>새 발표자 수첩 다운로드</Link></HStack></VStack>}
    </section>
  </VStack>;
}

export function ReportWorkbench() {
  return <AppShell height="auto" variant="surface" topNav={
    <TopNav label="작업실 탐색" heading={<TopNavHeading logo={<StudioMark/>} heading="Workflow Studio" headingHref="/"/>}
      endContent={<Link href="/?view=templates">예제 템플릿으로</Link>}/>
  }>
    <VStack gap={6} maxWidth="76rem" padding={6} style={{marginInline:'auto'}}>
      <Grid columns={{minWidth:350,max:2}} gap={6}>
        <VStack justify="center" gap={3}>
          <Text color="accent" weight="bold">업무 글쓰기 · 경영 보고</Text>
          <Heading level={1} type="display-2">경영 보고·발표 생성기</Heading>
          <Text type="large">월별 실적에서 경영진이 결정할 안건까지, Excel 한 권으로 편집 가능한 보고 슬라이드 26장을 만드세요.</Text>
          <HStack gap={3} wrap="wrap"><Button variant="primary" label="전체 자료 ZIP 받기" href={base+'management-report.zip'}/>
            <Button label="26장 미리보기" href={base+'preview.pdf'}/></HStack>
        </VStack>
        <VStack as="figure" gap={2} style={{margin:0}}>
          <AspectRatio ratio={16/9} fit="contain"><img src={base+'cover.png'} alt="실제 보고서 첫 장. 경영 KPI, 두 개의 차트, 비교표와 실행 제안을 한 페이지에 배치했습니다."/></AspectRatio>
          <Text type="supporting" color="secondary">가상 제조사 예제 · 2024년 1월~2025년 12월 · 3개 사업부</Text>
        </VStack>
      </Grid>
      <Divider/>
      <Grid columns={{minWidth:350,max:2}} gap={6}>
        <VStack as="section" gap={3}>
          <Heading level={2}>예제 자료</Heading>
          {resources.map(([label,hint,name])=><VStack key={name} gap={1}>
            <HStack wrap="wrap" gap={2} align="center"><Link href={base+name} download={name !== 'presenter.html'} weight="semibold">{label}</Link>
              <Text type="supporting" color="secondary">{hint}</Text></HStack><Divider/></VStack>)}
        </VStack>
        <WorkbookForm/>
      </Grid>
    </VStack>
  </AppShell>;
}
