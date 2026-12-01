import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildManagementReport, reportColumns, sampleReportRows, validateReportRows} from '../src/domain/management-report-data';

test('제조 월마감 예제는 24개월·3개 사업부·26종 보고서를 재현한다',()=>{
  const sample = sampleReportRows();
  assert.equal(sample.length,72);
  assert.equal(new Set(sample.map(r=>r.month)).size,24);
  const slides = buildManagementReport(sample);
  assert.equal(slides.length,26);
  assert.equal(new Set(slides.map(s=>s.section)).size,26);
  for (const slide of slides) {
    assert.equal(slide.kpis.length,4);
    assert.equal(slide.charts.length,2);
    assert.ok(slide.table.rows.length>0);
    assert.ok(slide.table.rows.every(row=>row.length===slide.table.headers.length));
    assert.match(slide.source,/가상 제조사 예제 데이터/);
    assert.ok(slide.notes.includes(slide.hypothesis));
    assert.ok(slide.notes.includes(slide.action));
    for (const chart of slide.charts) {
      assert.ok(chart.categories.length);
      assert.ok(chart.series.every(s=>s.values.length===chart.categories.length && s.values.every(Number.isFinite)));
    }
  }
  assert.deepEqual(buildManagementReport([...sample].reverse()),slides);
});

test('금액·가중비율·전년 비교가 원천 수치와 일치한다',()=>{
  const rows = sampleReportRows();
  const slides = buildManagementReport(rows);
  const last = rows.filter(r=>r.month==='2025-12');
  const prior = rows.filter(r=>r.month==='2024-12');
  const sales = last.reduce((a,r)=>a+r.sales,0), previous = prior.reduce((a,r)=>a+r.sales,0);
  const revenueRate = sales/last.reduce((a,r)=>a+r.salesTarget,0)*100;
  assert.equal(slides[0].kpis[0].value,sales.toFixed(1)+'억');
  assert.equal(slides[0].kpis[1].value,revenueRate.toFixed(1)+'%');
  const earnings = last.reduce((a,r)=>a+r.sales-r.material-r.labor-r.other,0);
  assert.equal(slides[0].kpis[3].value,(earnings/sales*100).toFixed(1)+'%');
  assert.equal(slides[4].kpis[1].value,'+'+((sales-previous)/previous*100).toFixed(1)+'%');
  const cumulative = slides[13].charts[1].series[0].values;
  assert.equal(cumulative.at(-1),100);
  assert.ok(cumulative.every((v,i)=>i===0 || v>=cumulative[i-1]));
});

test('한글 헤더·사용자 데이터로 다시 만든 PPT가 값, 제목, 차트와 대본까지 갱신한다',()=>{
  const rows = sampleReportRows();
  const sample = buildManagementReport(rows);
  const row = rows.find(r=>r.month==='2025-12' && r.division==='산업센서')!;
  row.sales += 100;
  const koreanRows = rows.map(r=>Object.fromEntries(reportColumns.map(c=>[c.label,r[c.key]])));
  const changed = buildManagementReport(validateReportRows(koreanRows),'사용자 통합문서');
  assert.notEqual(changed[0].title,sample[0].title);
  assert.notEqual(changed[0].notes,sample[0].notes);
  assert.notEqual(changed[0].kpis[0].value,sample[0].kpis[0].value);
  assert.notDeepEqual(changed[0].charts[0],sample[0].charts[0]);
  assert.notDeepEqual(changed[0].table,sample[0].table);
  assert.match(changed[5].title,/산업센서/);
  assert.ok(changed.every(s=>s.source.startsWith('사용자 통합문서 · 월별실적 |') && !s.source.includes('가상')));
  assert.deepEqual(changed[13].charts,sample[13].charts);
});

test('집계할 수 없는 비율은 빈 계열 및 산출 불가로 보존한다',()=>{
  const rows = sampleReportRows().map(row=>({...row,sales:0,salesTarget:0}));
  const slides = buildManagementReport(rows);
  assert.equal(slides[0].kpis[1].value,'산출 불가');
  assert.equal(slides[0].kpis[3].value,'산출 불가');
  assert.equal(slides[4].kpis[0].value,'산출 불가');
  const rateChart = slides[5].charts[1];
  assert.deepEqual(rateChart.categories,[]);
  assert.deepEqual(rateChart.series[0].values,[]);
  assert.doesNotMatch(JSON.stringify(slides),/NaN|Infinity/);
});

test('결측·문자 수치·오류 행과 중복·기간 불연속을 명시적으로 거부한다',()=>{
  const rows=sampleReportRows();
  const first=rows[0];
  for (const change of [{sales:null},{sales:'2'},{sales:Number.NaN},{running:first.scheduled+1},{done:first.steps+1},{sizeDefect:first.units+1},{month:'2024-13'},{duration:0}]) {
    assert.throws(()=>validateReportRows([{...first,...change},...rows.slice(1)]),/월별실적 2행/);
  }
  assert.throws(()=>validateReportRows([...rows,first]),/중복/);
  assert.throws(()=>validateReportRows(rows.slice(1)),/모든 기준월/);
  assert.throws(()=>validateReportRows(rows.filter(r=>r.month!=='2025-01')),/연속 24개월/);
});

test('시나리오와 회피비용은 명시된 기간·단가·가정을 사용한다',()=>{
  const rows=sampleReportRows();
  const latest=rows.filter(r=>r.month>='2025-10');
  const reference = latest.reduce((v,r)=>v+r.sales,0)/3;
  const slides=buildManagementReport(rows);
  const scenario=slides[24].charts[0].series[0].values;
  for (const [i,factor] of [.95,1,1.05].entries()) assert.ok(Math.abs(scenario[i]-reference*factor)<.0001);
  const expected = rows.filter(r=>r.month==='2025-12').reduce((v,r)=>{
    const bad = latest.filter(x=>x.division===r.division).reduce((n,x)=>n+x.sizeDefect+x.surfaceDefect+x.assemblyDefect+x.otherDefect,0);
    return v+bad*4*r.reduction/100*r.unitLoss/10000;
  },0);
  assert.equal(slides[21].kpis[0].value,expected.toFixed(1)+'억');
  assert.ok(slides[20].title.includes('%p'));
  assert.ok(!slides[20].title.includes('+0.0%p'));
});

test('종료 전 완료한 과제와 기한 경과 과제를 일정표에서 구분한다',()=>{
  const rows=sampleReportRows();
  const last=rows.filter(r=>r.month==='2025-12');
  const [finished,late,pending]=last;
  Object.assign(finished,{done:finished.steps,start:'2025-10',duration:3});
  Object.assign(late,{done:0,start:'2025-01',duration:3});
  Object.assign(pending,{done:0,start:'2025-12',duration:2});
  const schedule=buildManagementReport(rows)[22];
  assert.equal(schedule.kpis[1].value,'1개');
  assert.deepEqual(schedule.table.rows.find(r=>r[0]===finished.project)?.slice(1),['완료','—','—','—']);
  assert.deepEqual(schedule.table.rows.find(r=>r[0]===late.project)?.slice(1),['기한 경과','—','—','—']);
  assert.deepEqual(schedule.table.rows.find(r=>r[0]===pending.project)?.slice(1),['진행','종료 예정','—','—']);
});
