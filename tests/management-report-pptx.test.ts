import assert from 'node:assert/strict';
import test from 'node:test';
import {strFromU8, unzipSync} from 'fflate';
import type {ReportSlide} from '../src/domain/management-report-data';
import {renderManagementPptx} from '../src/server/management-report-pptx';

const page: ReportSlide = {
  section: '매출 및 수익성', title: '테스트 영업이익은 12.8억 원', summary: '거래 자료와 계획값을 비교한다.',
  kpis: ['매출', '비용', '영업이익', '목표'].map(label => ({label, value: '12.8억 원', detail: '비교용 수치'})),
  charts: [
    {kind: 'column', title: '매출 비교', unit: '억 원', categories: ['사업 A', '사업 B'], series: [{name: '매출', values: [0, 12.8]}]},
    {kind: 'line', title: '기간별 이익', unit: '억 원', categories: ['당월', '전월'], series: [{name: '이익', values: [12.8, 8]}]},
  ],
  table: {headers: ['구분', '실적'], rows: [['사업 A', '0'], ['사업 B', '12.8']]},
  facts: ['비교 결과를 확인했다.'], hypothesis: '제품 구성이 영향을 주었을 수 있다.',
  action: '제품별 자료를 점검한다.', conclusion: '측정 기준을 확정한다.',
  source: '테스트 자료', notes: '발표용 설명문', purpose: '실적 검토',
};

function slideFiles(bytes: Uint8Array) {
  const entries = unzipSync(bytes);
  const charts = Object.entries(entries).filter(([name]) => /^ppt\/charts\/chart\d+\.xml$/.test(name)).map(([, file]) => strFromU8(file));
  const sheets = Object.entries(entries).filter(([name]) => /^ppt\/embeddings\/.*\.xlsx$/.test(name))
    .map(([, file]) => strFromU8(unzipSync(file)['xl/worksheets/sheet1.xml']));
  return {charts, sheets, slide: strFromU8(entries['ppt/slides/slide1.xml']), notes: strFromU8(entries['ppt/notesSlides/notesSlide1.xml'])};
}

test('editable PowerPoint includes native charts, numeric zero in Excel, a comparison table and speaker notes', async () => {
  const file = slideFiles(await renderManagementPptx([page]));
  assert.equal(file.charts.length, 2);
  assert.equal(file.sheets.length, 2);
  assert.match(file.sheets[0], /<c r="B2"><v>0<\/v><\/c>/);
  assert.match(file.sheets[0], /<c r="B3"><v>12\.8<\/v><\/c>/);
  assert.match(file.charts[0], /<c:barChart>/);
  assert.match(file.slide, /<a:tbl>/);
  assert.match(file.slide, /테스트 영업이익은 12\.8억 원/);
  assert.match(file.notes, /발표용 설명문/);
});

test('blank PowerPoint preserves the chart and table structure while clearing numeric source cells and notes', async () => {
  const datedPage = {...page, table: {...page.table, headers: ['과제', '25-12']}};
  const file = slideFiles(await renderManagementPptx([datedPage], true));
  assert.equal(file.charts.length, 2);
  assert.equal(file.sheets.length, 2);
  assert.match(file.slide, /<a:tbl>/);
  assert.doesNotMatch([file.slide, file.notes, ...file.charts, ...file.sheets].join('\n'), /12\.8|발표용 설명문|테스트 영업이익/);
  for (const xml of file.sheets) assert.match(xml, /<c r="B2"><v><\/v><\/c>/);
  assert.match(file.slide, /기준월/);
  assert.doesNotMatch(file.slide, /25-12/);
  assert.match(file.notes, /이번 장에서 필요한 판단/);
});

test('stacked charts omit unsupported outside-end labels so desktop PowerPoint can open the deck', async () => {
  const stacked: ReportSlide = {...page, charts: [{...page.charts[0], kind: 'stack'}, page.charts[1]]};
  const file = slideFiles(await renderManagementPptx([stacked]));
  assert.match(file.charts[0], /<c:grouping val="stacked"/);
  assert.doesNotMatch(file.charts[0], /<c:dLblPos val="outEnd"/);
});
