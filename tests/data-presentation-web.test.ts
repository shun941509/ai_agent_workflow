import assert from 'node:assert/strict';
import test from 'node:test';
import {DomUtils,parseDocument} from 'htmlparser2';
import {samplePresentationCards,type PresentationCard} from '../src/domain/data-presentation';
import {renderPresentationWeb} from '../src/domain/data-presentation-web';

const card:PresentationCard = {id:'외부 자료',title:'두 사업부의 매출',message:'수도권에서 증가했습니다.',
  evidence:'판매 기록 2건',source:'영업팀 집계',
  table:{headers:['지역','금액'],rows:[['수도권','420'],['강원','250']]}};

type Nodes = ReturnType<typeof parseDocument>['children'];
const byTag = (nodes:Nodes,tag:string) => DomUtils.getElementsByTagName(tag,nodes);
const byClass = (nodes:Nodes,name:string) => DomUtils.findAll(el=>el.attribs.class?.split(' ').includes(name) ?? false,nodes);
const texts = (nodes:Nodes) => nodes.map(el=>DomUtils.textContent(el));

test('수정한 장의 제목과 메시지, 원자료를 목차와 본문에 확정된 순서로 싣는다', () => {
  const [example] = samplePresentationCards();
  const report = {...example.report!,title:'교체된 이전 제목',summary:'교체된 이전 메시지',source:'교체된 이전 출처',notes:'교체된 이전 대본',facts:['교체된 이전 근거']};
  const edited = {...example,report,title:card.title,message:'편집한 한 줄',source:'편집한 출처',evidence:'편집한 근거'};
  const cover = '분기 매출은 어떻게 달라졌나?';
  const intro = {message:'매출 흐름을 살펴봅니다.'};
  const doc = parseDocument(renderPresentationWeb(cover,[card,edited],intro)).children;
  const nav = byTag(doc,'nav')[0];
  assert.equal(nav.attribs['aria-label'],'발표 목차');
  const links = byTag(nav.children,'a');
  assert.deepEqual(links.map(el=>el.attribs.href),['#slide-1','#slide-2','#slide-3']);
  assert.deepEqual(texts(links),[cover,card.title,edited.title]);
  for (const [index,item] of [{title:cover,...intro},card,edited].entries()) {
    const slide = DomUtils.getElementById(`slide-${index+1}`,doc)!;
    assert.deepEqual(texts(byTag(slide.children,index===0?'h1':'h2')),[item.title]);
    assert.deepEqual(texts(byClass(slide.children,'message')),[item.message]);
  }
  const generic = DomUtils.getElementById('slide-2',doc)!.children;
  const sourceTable = byClass(generic,'source-table')[0];
  assert.deepEqual(texts(byTag(sourceTable.children,'th')),['지역','금액']);
  assert.deepEqual(texts(byTag(sourceTable.children,'td')),['수도권','420','강원','250']);
  const rich = DomUtils.getElementById('slide-3',doc)!.children;
  assert.deepEqual(texts(byClass(rich,'evidence')),[edited.evidence]);
  assert.deepEqual(texts(byClass(rich,'source')),[edited.source]);
  const content = DomUtils.textContent(rich);
  assert.doesNotMatch(content,/교체된 이전/);
  for (const kpi of report.kpis) for (const value of [kpi.label,kpi.value,kpi.detail]) assert.ok(content.includes(value));
  for (const value of [report.hypothesis,report.action,report.conclusion,...report.table.headers]) assert.ok(content.includes(value));
  assert.equal(byClass(rich,'web-chart').length,report.charts.length);
});

test('입력에 포함된 HTML 문자와 긴 셀을 원문 그대로 표시하고 외부 자원을 참조하지 않는다', () => {
  const literal = `<em data-kind="편집">A & B '원문'</em>`;
  const long = literal.repeat(22);
  const report = {...samplePresentationCards()[0].report!,section:literal,kpis:[{label:literal,value:literal,detail:literal}],
    hypothesis:literal,action:literal,conclusion:literal};
  const input = {...card,id:literal,title:literal,message:literal,evidence:literal,source:literal,
    report,table:{headers:[literal],rows:[[long]]}};
  const doc = parseDocument(renderPresentationWeb(literal,[input],{message:literal})).children;
  assert.equal(byTag(doc,'em').length,0);
  assert.equal(byTag(doc,'script').length,0);
  assert.deepEqual(texts(byTag(byTag(doc,'head')[0].children,'title')),[literal]);
  const table = byClass(doc,'source-table')[0];
  assert.deepEqual(texts(byTag(table.children,'td')),[long]);
  assert.deepEqual(texts(byClass(doc,'source')),[literal]);
  assert.equal(byTag(doc,'a').every(link=>/^#[\w-]+$/.test(link.attribs.href)),true);
  assert.equal(DomUtils.findAll(el=>Boolean(el.attribs.src) || el.name==='link' || 'onclick' in el.attribs,doc).length,0);
});

test('예제나 이전 구성안에 발표자용 문구가 있어도 웹에는 차트 데이터만 펼쳐 보인다', () => {
  const cards = samplePresentationCards();
  const oldCard = {...card,notes:'기존 가져오기 자료 발표자 메모'};
  const oldCover = {message:'표지 핵심 메시지',notes:'기존 표지 발표자 메모'};
  const html = renderPresentationWeb('매출 변화',[...cards,oldCard],oldCover);
  const doc = parseDocument(html).children;
  assert.doesNotMatch(html,/발표 대본|기존 가져오기 자료 발표자 메모|기존 표지 발표자 메모/);
  const chartCount = cards.reduce((count,item)=>count+(item.report?.charts.length ?? 0),0);
  assert.ok(chartCount>0);
  assert.deepEqual(texts(byTag(doc,'summary')),Array(chartCount).fill('차트 데이터 보기'));
  assert.equal(byClass(doc,'notes').length,0);
});

test('빈 핵심 메시지는 생략하고 제목이 없거나 비어 있는 구성안은 거절한다', () => {
  const cover = '판매량은 어떻게 변했나?';
  const empty = {message:''};
  const doc = parseDocument(renderPresentationWeb(cover,[{...card,...empty}],empty)).children;
  assert.equal(byClass(doc,'message').length,0);
  const defaults = parseDocument(renderPresentationWeb(cover,[card])).children;
  assert.deepEqual(texts(byClass(defaults,'message')),[card.message]);
  assert.throws(()=>renderPresentationWeb('   ',[card]),/제목/);
  assert.throws(()=>renderPresentationWeb(cover,[]),/장/);
  assert.throws(()=>renderPresentationWeb(cover,[card,{...card,title:' '}]),/3장/);
});
