import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
  analyzeProcessMetrologyIssue, processCriteriaCsv, processHistoryCsv,
  processMeasurementsCsv, recordProcessMetrologyDecision,
} from '../src/domain/process-metrology-issue-evidence';

const caseA = {'실습 사례':' A '};

test('다섯 종류의 근거와 재측정이 일치할 때 같은 챔버의 검토 후보를 찾는다', () => {
  const result = analyzeProcessMetrologyIssue(caseA, processMeasurementsCsv, processHistoryCsv, processCriteriaCsv);
  assert.equal(result.issueId, 'AX-ETCH-A');
  assert.equal(result.priorityLabel, '직접 경보 LOT 우선 확인');
  assert.deepEqual(result.candidateLots, ['L202','L203']);
  assert.deepEqual(result.missingEvidence, []);
  assert.match(result.reviewSummary, /AX-ETCH-A/);
  assert.match(result.reviewSummary, /직접 경보 LOT \(1순위\): L202/);
  assert.match(result.reviewSummary, /동일 공정 이력 추가 확인 LOT: L203/);
  assert.match(result.reviewSummary, /관리 상한 20\.8 nm/);
  assert.match(result.reviewSummary, /규격 상한 22 nm/);
  for (const observation of [
    /TNC[^\n]*20\.1 nm[^\n]*TNC-THK@1[^\n]*A-TNC-THK/,
    /TNC[^\n]*56\.8 at% N[^\n]*TNC-COMP@1[^\n]*A-TNC-COMP/,
    /OCD[^\n]*88\.5 deg[^\n]*OCD-M1/,
    /CD 최초 측정[^\n]*21\.4 nm[^\n]*관리선 이탈[^\n]*제품 규격 범위 안[^\n]*CD-TOP@2[^\n]*A-CD-1/,
    /CD 재측정[^\n]*21\.5 nm[^\n]*관리선 이탈[^\n]*제품 규격 범위 안[^\n]*CD-TOP@2[^\n]*A-CD-2/,
    /OVL X[^\n]*0\.7 nm[^\n]*M0-M1/, /OVL Y[^\n]*-0\.4 nm[^\n]*M0-M1/,
    /INS[^\n]*4 count[^\n]*100%[^\n]*P02, P04, P10, P13/,
  ]) assert.match(result.reviewSummary, observation);
  const composition = result.evidence.find(item => item.metric==='COMPOSITION');
  assert.equal(composition?.category, 'TNC');
  assert.equal(composition?.unit, 'at% N');
  assert.equal(composition?.value, 56.8);
  assert.deepEqual(result.evidence.find(item=>item.category==='INS')?.defectSites,['P02','P04','P10','P13']);
  assert.ok(result.comparisonRows.some(row=>row['분류']==='INS'&&row['결함 위치']==='P02, P04, P10, P13'));
  const cd = result.evidence.filter(item => item.category==='CD');
  assert.deepEqual(cd.map(record => [record.value, record.controlOutside, record.specOutside]), [[21.4,true,false],[21.5,true,false]]);
  assert.ok(result.comparisonRows.some(row => row.LOT==='L205'&&row['상태']==='검토 구간 밖'));
});

test('OCD 모델이 바뀌고 INS 기록이 빠지면 유효한 관찰은 보존하고 범위 확정을 미룬다', () => {
  const result = analyzeProcessMetrologyIssue({'실습 사례':'B'}, processMeasurementsCsv, processHistoryCsv, processCriteriaCsv);
  assert.equal(result.priorityLabel, '직접 경보 LOT 우선 확인');
  assert.equal(result.directAlarmLot,'L202');
  assert.deepEqual(result.additionalReviewLots,['L203']);
  assert.deepEqual(result.candidateLots, ['L202','L203']);
  assert.match(result.missingEvidence.join('\n'), /OCD.*모델판 항목이 적용 기준과 다릅니다/);
  assert.match(result.missingEvidence.join('\n'), /INS.*누락/);
  assert.match(result.reviewSummary, /AX-ETCH-B/);
  assert.match(result.reviewSummary, /최종 영향 범위:.*보완.*품질 담당자 판단/);
  assert.match(result.reviewSummary, /B-PM-7/);
  for (const reason of result.missingEvidence) assert.ok(result.reviewSummary.includes(reason));
  assert.doesNotMatch(result.reviewSummary, /88\.5 deg|4 count/);
  assert.equal(result.evidence.find(item=>item.category==='INS')?.value, null);
  assert.ok(result.evidence.filter(item=>item.category==='CD').every(item=>item.controlOutside===true&&item.specOutside===false));
});

test('식각 이력이 다른 레이어이면 같은 LOT와 챔버여도 검토 후보에서 제외한다', () => {
  const history = processHistoryCsv.replaceAll(',M1,', ',M2,');
  const result = analyzeProcessMetrologyIssue(caseA, processMeasurementsCsv, history, processCriteriaCsv);
  assert.deepEqual(result.candidateLots, []);
  assert.match(result.missingEvidence.join('\n'), /식각.*레이어/);
});

test('CD 최초 및 재측정 지점과 장비를 대조표에 싣고 둘 중 하나만 달라도 후보를 보류한다', () => {
  const result = analyzeProcessMetrologyIssue(caseA, processMeasurementsCsv, processHistoryCsv, processCriteriaCsv);
  const cdRows = result.comparisonRows.filter(row => row['분류']==='CD');
  assert.deepEqual(cdRows.map(row => [row['측정 지점'],row['장비']]), [['P01','SEM-01'],['P01','SEM-01']]);
  const repeat = processMeasurementsCsv.split('\n').find(row => row.startsWith('A,A-CD-2,'))!;
  for (const [original, changed] of [['P01', 'P99'], ['SEM-01', 'SEM-02']]) {
    const measurements = processMeasurementsCsv.replace(repeat, repeat.replace(original, changed));
    const edited = analyzeProcessMetrologyIssue(caseA, measurements, processHistoryCsv, processCriteriaCsv);
    assert.deepEqual(edited.candidateLots, []);
    assert.match(edited.missingEvidence.join('\n'), /CD.*지점.*장비/);
  }
});

test('달력에 없는 측정일과 공정일을 다음 달의 유효한 이력으로 처리하지 않는다', () => {
  const measurements = processMeasurementsCsv.replaceAll('2026-11-30', '2026-11-31');
  const history = processHistoryCsv.replaceAll('2026-11-30', '2026-11-31');
  const result = analyzeProcessMetrologyIssue(caseA, measurements, history, processCriteriaCsv);
  assert.deepEqual(result.candidateLots, []);
  assert.match(result.missingEvidence.join('\n'), /측정 시각/);
  assert.match(result.missingEvidence.join('\n'), /시간 이력/);
});

test('구버전 CSV의 CD 관측값을 유지하고 재측정 지점과 장비를 보완하도록 안내한다', () => {
  const [header, ...records] = processMeasurementsCsv.split('\n').map(line => line.split(','));
  const keep = header.map(name => name!=='site_id'&&name!=='measurement_tool');
  const older = [header, ...records].map(line => line.filter((_, index) => keep[index]).join(',')).join('\n');
  const result = analyzeProcessMetrologyIssue(caseA, older, processHistoryCsv, processCriteriaCsv);
  assert.deepEqual(result.candidateLots, []);
  assert.match(result.reviewSummary, /CD.*site_id.*measurement_tool/);
  assert.deepEqual(result.evidence.filter(item => item.category==='CD').map(item => item.value), [21.4,21.5]);
});

test('중복 기록과 다른 측정 타깃은 비교를 보완할 사유로 남긴다', () => {
  const measurement = processMeasurementsCsv.split('\n').find(row=>row.startsWith('A,A-CD-2,'));
  assert.ok(measurement);
  const duplicate = analyzeProcessMetrologyIssue(caseA, processMeasurementsCsv+'\n'+measurement, processHistoryCsv, processCriteriaCsv);
  assert.equal(duplicate.priority,'evidence-gap');
  assert.match(duplicate.missingEvidence.join('\n'), /중복/);
  const changed = analyzeProcessMetrologyIssue(caseA, processMeasurementsCsv.replace(measurement,measurement.replace('CD-TOP','CD-BOTTOM')), processHistoryCsv, processCriteriaCsv);
  assert.deepEqual(changed.candidateLots, []);
  assert.match(changed.missingEvidence.join('\n'), /타깃/);
  const incompleteIns = analyzeProcessMetrologyIssue(caseA, processMeasurementsCsv.replace('P02|P04|P10|P13','P02|P04|P13'), processHistoryCsv, processCriteriaCsv);
  assert.deepEqual(incompleteIns.candidateLots, ['L202','L203']);
  assert.match(incompleteIns.missingEvidence.join('\n'), /INS.*결함 위치/);
});

test('품질 담당자의 판단과 이유, 다음 담당자와 기한을 기록한다', () => {
  const analysis = analyzeProcessMetrologyIssue(caseA, processMeasurementsCsv, processHistoryCsv, processCriteriaCsv);
  const reply = {'품질 판단':'보류 검토','판단 이유':'두 차례 CD 신호를 비교했습니다.\n정비 시점과 다시 대조합니다.','다음 담당자':'식각 공정 담당','기한':'다음 근무조 14:00'};
  const result = recordProcessMetrologyDecision(reply, analysis);
  assert.ok(result.startsWith('# AX-ETCH-A · 식각 후 CD 경보\n'));
  assert.match(result, /^## 품질 판단 기록$/m);
  for (const answer of Object.values(reply)) assert.ok(result.includes(answer));
  assert.match(result, /직접 경보 LOT \(1순위\): L202/);
  assert.match(result, /동일 공정 이력 추가 확인 LOT: L203/);
  assert.throws(()=>recordProcessMetrologyDecision({...reply,'품질 판단':'재개 완료'},analysis), /보류 검토.*추가 확인/);
});

test('이름순이 뒤인 직접 경보 LOT를 공정 이력으로만 연결된 LOT보다 먼저 확인한다', () => {
  const result = analyzeProcessMetrologyIssue(caseA,processMeasurementsCsv.replaceAll('L202','L999'),
    processHistoryCsv.replaceAll('L202','L999'),processCriteriaCsv);
  assert.deepEqual(result.candidateLots,['L999','L203']);
  assert.ok(result.comparisonRows.some(row=>row.LOT==='L999'&&row['상태']==='직접 경보 LOT (1순위)'));
  assert.ok(result.comparisonRows.some(row=>row.LOT==='L203'&&row['상태']==='동일 공정 이력 추가 확인 LOT'));
});

test('OVL 자체 기준판과 값이 함께 바뀌어도 해당 LOT의 노광 레이어 쌍으로 확인한다', () => {
  for(const pair of ['M3-M4','M7-M1','M1-M0']){
    const result=analyzeProcessMetrologyIssue(caseA,processMeasurementsCsv.replaceAll('M0-M1',pair),
      processHistoryCsv,processCriteriaCsv.replaceAll('M0-M1',pair));
    assert.deepEqual(result.candidateLots,['L202','L203']);
    assert.ok(result.evidence.filter(item=>item.category==='OVL').every(item=>item.status==='보완 필요'));
    assert.match(result.missingEvidence.join('\n'), /OVL.*A-LITHO-202.*M0-M1/);
    assert.doesNotMatch(result.reviewSummary,/OVL [XY] [\d-]/);
  }
});

test('증착·노광 이력은 해당 단계 완료부터 식각 시작까지의 측정과 연결한다', () => {
  const measurements=processMeasurementsCsv.replace('T08:42:00','T08:00:00').replaceAll('T09:03:00','T08:15:00');
  const result=analyzeProcessMetrologyIssue(caseA,measurements,processHistoryCsv,processCriteriaCsv);
  assert.deepEqual(result.candidateLots,['L202','L203']);
  assert.match(result.missingEvidence.join('\n'),/TNC.*A-DEP-202/);
  assert.match(result.missingEvidence.join('\n'),/OVL.*A-LITHO-202/);
  const older=processHistoryCsv.split('\n').filter(row=>!row.includes(',upstream,')).map(row=>row.split(',').slice(0,10).join(',')).join('\n');
  const oldResult=analyzeProcessMetrologyIssue(caseA,processMeasurementsCsv,older,processCriteriaCsv);
  assert.deepEqual(oldResult.candidateLots,['L202','L203']);
  assert.match(oldResult.missingEvidence.join('\n'), /TNC.*증착/);
  assert.match(oldResult.missingEvidence.join('\n'), /OVL.*노광/);
});

test('노광이 시작된 뒤의 TNC와 순서가 뒤바뀐 증착·노광 이력을 보완한다', () => {
  const lateTnc=processMeasurementsCsv.replace('T08:42:00','T08:56:00');
  const late=analyzeProcessMetrologyIssue(caseA,lateTnc,processHistoryCsv,processCriteriaCsv);
  assert.deepEqual(late.candidateLots,['L202','L203']);
  assert.match(late.missingEvidence.join('\n'),/TNC.*A-LITHO-202/);
  assert.doesNotMatch(late.reviewSummary,/TNC 막 두께 20\.1/);
  const passes=processHistoryCsv.replace('T08:35:00','T08:56:00');
  const overlap=analyzeProcessMetrologyIssue(caseA,processMeasurementsCsv,passes,processCriteriaCsv);
  assert.deepEqual(overlap.candidateLots,['L202','L203']);
  assert.ok(overlap.evidence.filter(item=>['TNC','OVL'].includes(item.category)).every(item=>item.status==='보완 필요'));
});

test('직접 CD 경보가 유효해도 정비 구간을 연결할 수 없으면 추가 LOT는 미확정으로 남긴다', () => {
  const noWindow=processHistoryCsv.split('\n').filter(line=>!line.startsWith('A,A-PM-7,')).join('\n');
  const issue=analyzeProcessMetrologyIssue(caseA,processMeasurementsCsv,noWindow,processCriteriaCsv);
  assert.deepEqual(issue.candidateLots,['L202']);
  assert.deepEqual(issue.additionalReviewLots,[]);
  assert.match(issue.reviewSummary,/동일 공정 이력 추가 확인 LOT: 미확정/);
});

test('기존 체크포인트의 이름순 후보 목록을 직접 경보 순위로 해석하지 않는다', () => {
  const record=recordProcessMetrologyDecision({'품질 판단':'보류 검토','판단 이유':'다시 확인','다음 담당자':'계측','기한':'교대 전'},
    {issueId:'AX-ETCH-A',priorityLabel:'영향 검토 LOT 확인',candidateLots:['L203','L999']});
  assert.match(record,/영향 검토 후보: L203, L999/);
  assert.doesNotMatch(record,/직접 경보 LOT \(1순위\): L203/);
});
