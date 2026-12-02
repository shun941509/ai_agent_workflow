import assert from 'node:assert/strict';
import test from 'node:test';
import {strFromU8, unzipSync} from 'fflate';
import {DomUtils, parseDocument} from 'htmlparser2';
import type {PresentationCard} from '../src/domain/data-presentation';
import {buildManagementReport, sampleReportRows} from '../src/domain/management-report-data';
import {createPresentationFile} from '../src/server/data-presentation-export';
import {renderManagementPptx} from '../src/server/management-report-pptx';

const cover = '어떤 변화가 있었나요?';

function card(id:string, title:string):PresentationCard {
  return {id, title, message:`${id} 자료의 변화`, evidence:`근거 ${id}`, source:`출처 ${id}`};
}

function checkNoSpeakerNotes(zip:ReturnType<typeof unzipSync>) {
  for (const [name,bytes] of Object.entries(zip)) {
    if (!/^ppt\/notesSlides\/notesSlide\d+\.xml$/.test(name)) continue;
    const doc = parseDocument(strFromU8(bytes),{xmlMode:true});
    for (const shape of DomUtils.getElementsByTagName('p:sp',doc.children)) {
      const placeholder = DomUtils.getElementsByTagName('p:ph',shape.children)[0];
      if (placeholder?.attribs.type==='sldNum') continue;
      assert.equal(DomUtils.getElementsByTagName('a:t',shape.children).map(DomUtils.textContent).join('').trim(),'',name);
    }
  }
}

test('표지 뒤에 확정한 순서로 PPT 본문을 작성하고 모든 장의 발표자 노트를 비운다', async () => {
  const a = card('첫째', '같은 제목');
  const b = card('둘째', '집계 근거');
  const c = card('셋째', '같은 제목');
  c.table = {headers:['상품', '수량'], rows:[['기록 C', '42']]};
  const legacyCard = {...c,notes:'이전에 저장한 발표 대본'};
  const zip = unzipSync(await createPresentationFile(cover,[legacyCard,a,b]));
  const xml = (entry:string) => strFromU8(zip[entry]);
  const pptSlide = (n:number) => xml(`ppt/slides/slide${n}.xml`);

  assert.equal(Object.keys(zip).filter(k => /^ppt\/slides\/slide\d+\.xml$/.test(k)).length, 4);
  assert.ok(pptSlide(1).includes(cover));
  checkNoSpeakerNotes(zip);
  assert.ok(pptSlide(2).includes('<a:tbl>'));
  assert.ok(pptSlide(2).includes('기록 C'));
  for (const [index, item] of [c, a, b].entries()) {
    const n = index + 2;
    assert.ok(pptSlide(n).includes(item.title));
    assert.ok(pptSlide(n).includes(item.evidence));
    assert.ok(pptSlide(n).includes(item.source));
    assert.ok(pptSlide(n).includes(item.message));
  }
});

test('예제의 일정 장을 맨 앞으로 옮기면 새 쪽번호와 원래 표·차트·출처로 발표한다', async () => {
  const reports = buildManagementReport(sampleReportRows());
  const items = [22, 0].map(reportIndex => {
    const report = reports[reportIndex];
    return {...card(`example-${reportIndex + 1}`, `다시 쓴 제목 ${reportIndex+1}`), report, reportIndex};
  });
  const zip = unzipSync(await createPresentationFile(cover,items));
  const schedule = strFromU8(zip['ppt/slides/slide2.xml']);
  assert.ok(schedule.includes('월별 실행 일정'));
  assert.ok(schedule.includes('개선·실행'));
  assert.ok(schedule.includes('02  /  3'));
  assert.ok(schedule.includes('다시 쓴 제목 23'));
  assert.ok(!schedule.includes(reports[22].title));
  assert.ok(schedule.includes(items[0].source));
  assert.ok(schedule.includes(items[0].message));
  assert.ok(schedule.includes(items[0].evidence));
  assert.ok(schedule.includes('<a:tbl>'));
  assert.equal(Object.keys(zip).filter(k => /^ppt\/charts\/chart\d+\.xml$/.test(k)).length,4);
  checkNoSpeakerNotes(zip);
});

test('빈 발표 양식 26장에서 발표자 노트를 비우고 편집용 표와 차트를 제공한다', async () => {
  const reports = buildManagementReport(sampleReportRows());
  const zip = unzipSync(await renderManagementPptx(reports,true,{includeNotes:false}));
  const slides = Object.entries(zip).filter(([path])=>/^ppt\/slides\/slide\d+\.xml$/.test(path));
  assert.equal(slides.length,26);
  assert.ok(slides.every(([,bytes])=>strFromU8(bytes).includes('<a:tbl>')));
  assert.equal(Object.keys(zip).filter(path=>/^ppt\/charts\/chart\d+\.xml$/.test(path)).length,52);
  checkNoSpeakerNotes(zip);
});

test('수정한 표지와 본문의 제목·핵심 메시지를 PPT에 반영한다', async () => {
  const coverTitle = '자료 A & B는 어떻게 달라졌나요?';
  const intro = {message:'공통 지표부터 비교합니다.'};
  const item = {...card('자료', '두 지표의 변화'), message:'원문 A와 B의 차이는 3%p다.'};
  const zip = unzipSync(await createPresentationFile(coverTitle,[item],intro));
  const runs = (path:string) => {
    const doc = parseDocument(strFromU8(zip[path]), {xmlMode:true});
    return DomUtils.getElementsByTagName('a:t',doc.children).map(node=>DomUtils.textContent(node).replace(/\r\n/g,'\n'));
  };
  const front = runs('ppt/slides/slide1.xml'), content = runs('ppt/slides/slide2.xml');
  assert.ok(front.includes(coverTitle) && front.includes(intro.message));
  assert.ok(content.includes(item.title) && content.includes(item.message));
});

test('핵심 메시지를 비울 수 있고 제목이 빈 장은 확인을 요청한다', async () => {
  const item = card('확인용', '검토 결과');
  const zip = unzipSync(await createPresentationFile(cover,[{...item,message:''}],{message:''}));
  assert.ok(!strFromU8(zip['ppt/slides/slide1.xml']).includes('표지 핵심 메시지'));
  assert.ok(!strFromU8(zip['ppt/slides/slide2.xml']).includes(item.message));
  await assert.rejects(createPresentationFile(cover,[{...item,title:'  '}]),/제목/);
});

test('긴 원문 셀이 있는 표는 발췌임을 알리고 근거와 출처를 같은 장에 남긴다', async () => {
  const item = card('원문', '긴 서술형 기록');
  const long = '확인이 필요한 내용입니다. '.repeat(8);
  const headers = ['지점','기준','관측','기록','점검','비고'];
  item.table = {headers, rows:Array.from({length:6}, () => headers.map(() => long))};
  const pptx = await createPresentationFile(cover,[item]);
  const body = strFromU8(unzipSync(pptx)['ppt/slides/slide2.xml']);
  assert.ok(body.includes('긴 셀은 앞부분만 표시'));
  assert.ok(body.includes('…'));
  assert.ok(!body.includes(long));
  assert.ok(body.includes(item.source));
});
