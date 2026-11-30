import assert from 'node:assert/strict';
import test from 'node:test';
import {assessWeeklyReport, recordWeeklyReportLearning, weeklyReportPackets, weeklyReportPlan} from '../src/domain/weekly-report-review';

test('3주차까지 같은 기억을 읽으면 기본 순서, 합계 오류 우선, 가장 최근 근거 누락 우선으로 바뀐다', () => {
  const w1 = weeklyReportPlan('1주차 보고서를 검토해 주세요.',undefined);
  assert.equal(w1.firstReviewer,'evidence');
  assert.deepEqual(w1.counts,{sumErrors:0,missingEvidence:0});
  const initial = assessWeeklyReport(w1,undefined);
  assert.equal(initial.verified,false);
  assert.match(initial.report,/8 \+ 7 \+ 5 = 20건 · 보고된 합계 22건/);
  const fixed = assessWeeklyReport(w1,undefined,{reportedTotal:20,claimSources:{'W1-C1':'W1-S1'}});
  assert.equal(fixed.verified,true);
  assert.equal(fixed.sumError,true,'교정 후에도 최초 검산에서 발견한 오류를 유지한다');
  const learned = recordWeeklyReportLearning(fixed,'다음 검토자는 처리 원장의 합계를 먼저 대조하세요.');
  const w2 = weeklyReportPlan('2주차를 검토해 주세요.',JSON.stringify(learned.history));
  assert.equal(w2.numbersFirst,true);
  assert.match(w2.previousImprovement,/처리 원장의 합계/);
  assert.match(w2.previousImprovement,/항목별 처리 건수/);
  assert.deepEqual(w2.counts,{sumErrors:1,missingEvidence:0});
  const second = assessWeeklyReport(w2,learned.history,{reportedTotal:27,claimSources:{'W2-C1':'W2-S1'}});
  assert.equal(second.missingEvidence,true);
  assert.match(second.report,/W2-C1.*기재 없음 · 근거 누락/);
  assert.equal(second.verified,true);
  const w3 = weeklyReportPlan('3주차',second.history);
  assert.equal(w3.firstReviewer,'evidence');
  assert.deepEqual(w3.counts,{sumErrors:1,missingEvidence:1});
  assert.match(w3.reason,/동률.*2주차에 근거 누락/);
  assert.match(w3.previousImprovement,/근거 ID/);
  const third = assessWeeklyReport(w3,second.history);
  assert.equal(third.verified,true);
  assert.equal(third.sumError,false);
  assert.equal(third.missingEvidence,false);
  assert.equal(weeklyReportPlan('3주차',undefined).firstReviewer,'evidence');
  assert.deepEqual(weeklyReportPlan('2주차',undefined).counts,{sumErrors:0,missingEvidence:0});
});

test('같은 주차의 오류를 중복 집계하지 않고 초안이 바뀌면 교체하며 미래 기록은 보존한다', () => {
  const p = weeklyReportPlan('1주차',undefined);
  const first = assessWeeklyReport(p,undefined);
  const second = assessWeeklyReport(weeklyReportPlan('2주차',first.history),first.history);
  const again = weeklyReportPlan('1주차',second.history);
  assert.deepEqual(again.counts,{sumErrors:0,missingEvidence:0});
  assert.deepEqual(assessWeeklyReport(again,second.history).history,second.history);
  const edited = structuredClone(weeklyReportPackets[0]);
  edited.draft.reportedTotal = 20;
  const replacement = assessWeeklyReport(weeklyReportPlan('1주차',second.history,[edited]),second.history);
  assert.equal(replacement.history.weeks.length,2);
  assert.deepEqual(replacement.history.weeks[1],second.history.weeks[1]);
  assert.deepEqual(weeklyReportPlan('3주차',replacement.history).counts,{sumErrors:0,missingEvidence:1});
});

test('배정 근거는 과거 4주만 반영하고 같은 주의 두 오류가 동률이면 근거 검토를 먼저 배정한다', () => {
  const sample = {...weeklyReportPackets[2],week:7};
  const make = (week:number,sumError:boolean,missingEvidence:boolean) => ({week,sumError,missingEvidence,improvement:week+'주차 계획'});
  const memory = {weeks:[make(1,false,true),make(2,false,true),make(3,true,false),
    make(4,false,true),make(5,false,false),make(6,true,true),make(7,true,false),make(8,true,false)]};
  const plan = weeklyReportPlan('7주차',memory,[sample]);
  assert.deepEqual(plan.counts,{sumErrors:2,missingEvidence:2});
  assert.equal(plan.firstReviewer,'evidence');
  assert.match(plan.reason,/6주차에 두 오류/);
  assert.equal(plan.previousImprovement,'6주차 계획');
  const recentNumber = weeklyReportPlan('7주차',{weeks:[make(3,false,true),make(6,true,false)]},[sample]);
  assert.equal(recentNumber.firstReviewer,'numbers');
  assert.match(recentNumber.reason,/6주차에 합계 오류/);
});

test('빈 인용·누락·임의의 ID·다른 주장의 근거를 최초 근거 오류로 판단하고 교정안을 원자료로 재검증한다', () => {
  const edited = structuredClone(weeklyReportPackets[0]);
  edited.sources.push({id:'OTHER',text:'새 양식을 도입했다.'});
  for (const bad of [undefined,'','  ','UNKNOWN','OTHER']) {
    edited.draft.claimSources = bad === undefined ? {} : {'W1-C1':bad};
    const plan = weeklyReportPlan('1주차',undefined,[edited]);
    const review = assessWeeklyReport(plan,undefined,{reportedTotal:20,claimSources:{'W1-C1':'W1-S1'}});
    assert.ok(review.sumError && review.missingEvidence);
    assert.equal(review.verified,true);
    for (const correction of ['검토 완료',null,{reportedTotal:22,claimSources:{'W1-C1':'W1-S1'}},
      {reportedTotal:20,claimSources:{'W1-C1':'OTHER'}},{reportedTotal:20,claimSources:{'W1-C1':'W1-S1',invented:'OTHER'}},
      {reportedTotal:20,claimSources:{'W1-C1':'W1-S1'},text:'다음 주 고객 증가율도 32%로 확정되었다.'}]) {
      const result = assessWeeklyReport(plan,undefined,correction);
      assert.equal(result.verified,false);
      assert.match(result.report,/교정안 검증 · 보류/);
      assert.deepEqual(result.history,review.history);
    }
    assert.ok(assessWeeklyReport(plan,undefined,JSON.stringify({reportedTotal:20,claimSources:{'W1-C1':'W1-S1'}})).verified);
  }
});

test('불분명한 요청·누락되거나 손상된 주차 자료는 이전 기억을 유지하고 검증을 보류한다', () => {
  const previous = assessWeeklyReport(weeklyReportPlan('1주차',undefined),undefined).history;
  const invalid = ['검토','1~3주차','1주차와 2주차','1 또는 2주차','4.1주차','4주차','-1주차'].map(q => weeklyReportPlan(q,previous));
  const p = weeklyReportPackets[1];
  for (const packets of [undefined,null,[],[p,p],[{...p,rows:[]}],[{...p,claims:[]}],[{...p,sources:[]}],
    [{...p,rows:[{label:'결제',count:-1}]}],[{...p,draft:{claimSources:{}}}]]) {
    invalid.push(weeklyReportPlan('2주차',previous,packets));
  }
  for (const plan of invalid) {
    assert.equal(plan.week,0);
    const review = assessWeeklyReport(plan,previous);
    assert.equal(review.remember,false);
    assert.equal(review.verified,false);
    assert.deepEqual(recordWeeklyReportLearning(review,'표를 만들어 주세요.').history,previous);
  }
  const good = weeklyReportPlan('2주차',{weeks:[null,{},...previous.weeks,...previous.weeks]});
  assert.deepEqual(good.counts,{sumErrors:1,missingEvidence:0});
});
