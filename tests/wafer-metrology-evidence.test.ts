import assert from 'node:assert/strict';
import {test} from 'node:test';
import {compareWaferMetrology, waferCheckSamplesCsv, waferMeasurementsCsv} from '../src/domain/wafer-metrology-evidence';

const form = {'실습 사례':' a ', '먼저 확인할 항목':'측정 설정과 점검 기록을 확인합니다. '};

test('같은 위치에서 장비 B가 3 nm 높고 점검용 시편에서도 B의 값이 올라갔다', () => {
  const result = compareWaferMetrology(form, waferMeasurementsCsv, waferCheckSamplesCsv);

  assert.equal(result.caseId, 'A');
  assert.equal(result.learnerPriority, form['먼저 확인할 항목']);
  assert.deepEqual(result.pairs.map(pair => [pair.site, pair.aMeanNm, pair.bMeanNm, pair.deltaNm]), [
    ['P1', 0.9, 3.9, 3], ['P2', -0.1, 2.9, 3],
  ]);
  assert.deepEqual(result.pairs.map(pair => [pair.aRangeNm, pair.bRangeNm, pair.aRepeatCount, pair.bRepeatCount]), [[0.2, 0.2, 2, 2], [0.2, 0.2, 2, 2]]);
  assert.equal(result.pairCount, 2);
  assert.equal(result.meanDeltaNm, 3);
  assert.deepEqual(result.exclusions.map(entry => [entry.site, entry.sourceRecords]), [['P3', [10, 11]]]);
  assert.deepEqual(result.checks.map(check => [check.tool, check.deltaNm, check.outsideBand]), [['A', 0.2, false], ['B', 3, true]]);
  assert.equal(result.priority, 'equipment');
  assert.equal(result.priorityLabel, '장비 B 측정 조건 확인');
  assert.deepEqual(result.comparisonRows.map(row => row['종류']), ['웨이퍼 대조', '웨이퍼 대조', '점검용 시편', '점검용 시편', '비교 제외']);
});

test('웨이퍼의 차이가 같아도 시편이 각 장비의 범위 안이면 측정 조건을 비교한다', () => {
  const result = compareWaferMetrology({...form,'실습 사례':'B'}, waferMeasurementsCsv, waferCheckSamplesCsv);

  assert.equal(result.meanDeltaNm, 3);
  assert.deepEqual(result.checks.map(check => [check.tool, check.baselineNm, check.currentNm, check.outsideBand]), [['A', 0, 0.2, false], ['B', 0.5, 0.7, false]]);
  assert.equal(result.priority, 'conditions');
  assert.equal(result.priorityLabel, '웨이퍼 측정 위치·레시피 확인');
});

test('반복 번호가 중복되거나 레시피가 다른 측정은 대조 건수에 넣지 않는다', () => {
  const records = waferMeasurementsCsv.replaceAll('P2,X,R1,B','P2,X,R2,B') + '\nL14,W01,P1,X,R1,B,01,9';
  const result = compareWaferMetrology(form, records, waferCheckSamplesCsv);

  assert.deepEqual(result.pairs, []);
  assert.equal(result.pairCount, 0);
  assert.equal(result.meanDeltaNm, null);
  assert.match(result.exclusions.find(row => row.site==='P1')!.reason, /중복/);
  assert.deepEqual(result.exclusions.filter(row => row.site==='P2').map(row => row.recipe), ['R1','R2']);
  assert.equal(result.priority, 'missing');
});

test('선택한 사례의 점검용 시편 기록이 누락되거나 중복되면 우선순위를 보류한다', () => {
  const lackingA = waferCheckSamplesCsv.replace('A,A,CHK01,X,R1,0,0.2,1\n','');
  const result = compareWaferMetrology(form, waferMeasurementsCsv, lackingA + '\nA,B,CHK01,X,R1,0.5,3.5,1');

  assert.equal(result.pairCount, 2);
  assert.deepEqual(result.checks, []);
  assert.deepEqual(result.exclusions.filter(row => row.source==='점검용 시편').map(row => row.reason), [
    '장비 A의 점검용 시편 기록이 누락됐습니다.', '장비 B의 점검용 시편 기록이 중복됐습니다.',
  ]);
  assert.equal(result.priority, 'missing');
});

test('형식이 잘못된 측정값은 숫자로 추정하지 않고 출처와 함께 제외한다', () => {
  const invalid = waferMeasurementsCsv.replace('P1,X,R1,A,1,0.8','P1,X,R1,A,1,NaN');
  const result = compareWaferMetrology(form, invalid, waferCheckSamplesCsv);

  assert.deepEqual(result.pairs.map(row => row.site), ['P2']);
  assert.deepEqual(result.exclusions.find(row => row.site==='P1')?.sourceRecords, [2,3,4,5]);
  assert.throws(() => compareWaferMetrology(form, invalid.replace('NaN','1"2"'), waferCheckSamplesCsv), /따옴표/);
});
