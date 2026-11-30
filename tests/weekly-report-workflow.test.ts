import assert from 'node:assert/strict';
import test from 'node:test';
import {validateGraph} from '../src/domain/graph';
import {weeklyOperationsReviewTemplate as lesson} from '../src/domain/weekly-report-template';
import {weeklyReportPackets} from '../src/domain/weekly-report-review';
import {executeGraph, type EngineServices} from '../src/engine';
import {completedRunFiles} from '../src/engine/legacy-files';
import {scopeModel} from './scope-fixture';

function conversation(packets = weeklyReportPackets, badCorrection = false) {
  const graph = structuredClone(lesson.graph);
  graph.nodes.find(node => node.id === 'packets')!.config.content = JSON.stringify(packets);
  const memory = new Map<string,string>();
  const calls:{role:string;input:string}[] = [];
  let proposals = 0;
  let turns = 0;
  const services:EngineServices = {
    scopeModel,tool:async () => assert.fail('외부 도구 호출'),
    asset:async (id,version) => ({id,title:id,version:String(version),content:id+' 원본'}),
    memory:async (key,value) => {
      if (value !== undefined) memory.set(key,value);
      return memory.get(key);
    },
    model:async request => {
      const role = request.instruction.match(/^역할: (.+)$/m)?.[1];
      assert.ok(role);
      calls.push({role,input:request.input});
      const writing = ['보고서 작성 담당','보고서 편집 담당','다음 주 검토 계획 담당'].includes(role);
      assert.ok(request.instruction.includes((writing ? 'writing-shape' : 'writing-fragments')+' 원본'));
      if (role === '다음 주 검토 계획 담당') return {text:'상담 일지의 항목과 대조하는 제안 '+(++proposals)+'번'};
      if (role === '보고서 편집 담당') {
        if (badCorrection) return {text:'검증을 통과했습니다.'};
        const packet = packets.find(p => request.input.includes('W'+p.week+'-C1'));
        assert.ok(packet,'선택된 주차의 자료가 편집 담당에게 인계됨');
        return {text:JSON.stringify({reportedTotal:packet.rows.reduce((n,row) => n+row.count,0),
          claimSources:Object.fromEntries(packet.claims.map(c => [c.id,c.sourceIds[0]]))})};
      }
      return {text:role+'의 업무 인계'};
    },
  };
  return {graph,memory,async turn(input:string) {
    const since = calls.length;
    const done = await executeGraph(graph,{runId:'주간-'+(++turns),input},services);
    assert.equal(done.status,'completed',done.error ?? done.status);
    return {output:done.output,roles:calls.slice(since).map(c => c.role),calls:calls.slice(since),
      files:completedRunFiles(graph,done.checkpoint),steps:done.events.filter(e => e.kind === 'result').map(e => e.nodeId)};
  }};
}

test('같은 대화에서 첫 검토자, 실제 보완 담당과 다음 검토에 넘긴 개선을 구분한다', async () => {
  const chat = conversation();
  assert.deepEqual(validateGraph(chat.graph),[]);
  const w1 = await chat.turn(lesson.question);
  assert.deepEqual(w1.roles,['근거 검토자','보고서 작성 담당','수치 정정 담당','보고서 편집 담당','다음 주 검토 계획 담당']);
  assert.match(w1.output,/배정 전 누적 · 합계 오류 0건 · 근거 누락 0건/);
  assert.match(w1.output,/8 \+ 7 \+ 5 = 20건 · 보고된 합계 22건/);
  assert.match(w1.output,/교정안 검증 · 통과/);
  const w2 = await chat.turn('2주차');
  assert.deepEqual(w2.roles,['합계 검토자','보고서 작성 담당','근거 보완 담당','보고서 편집 담당','다음 주 검토 계획 담당']);
  assert.match(w2.calls[0].input,/상담 일지의 항목과 대조하는 제안 1번/);
  assert.match(w2.calls[1].input,/합계 검토자의 업무 인계/);
  for (const role of ['근거 보완 담당','보고서 편집 담당']) {
    const input = w2.calls.find(c => c.role === role)!.input;
    assert.match(input,/W2-S1/);
    assert.match(input,/상담 일지에서 자동 안내를 이용한 배송 문의 6건을 확인했다/);
    assert.match(input,/보고서 작성 담당의 업무 인계/);
  }
  assert.match(w2.calls.find(c => c.role === '보고서 편집 담당')!.input,/근거 보완 담당의 업무 인계/);
  assert.match(w2.output,/배정 전 누적 · 합계 오류 1건 · 근거 누락 0건/);
  assert.match(w2.output,/근거 재검증 · W2-C1 · W2-S1 · 근거 확인/);
  const w3 = await chat.turn('3주차');
  assert.deepEqual(w3.roles,['근거 검토자','보고서 작성 담당','다음 주 검토 계획 담당']);
  assert.match(w3.output,/배정 전 누적 · 합계 오류 1건 · 근거 누락 1건/);
  assert.match(w3.output,/배정 이유 · [^\n]*2주차/);
  assert.match(w3.output,/직전 검토에서 넘긴 개선 · [\s\S]*제안 2번/);
  assert.match(w3.output,/원문 검증 · 통과/);
  for (const result of [w1,w2,w3]) {
    assert.deepEqual(result.files.map(f => [f.fileName,f.content]),[['주간-운영-검토.md',result.output]]);
    const order = ['plan','priority','design','writer','inspect','review','remember','learn','improvement','save-plan','file','answer'];
    assert.deepEqual(result.steps.filter(id => order.includes(id)),order);
  }
  const replay = await chat.turn('2주차');
  assert.equal(replay.roles[0],'합계 검토자');
  assert.match(replay.output,/배정 전 누적 · 합계 오류 1건 · 근거 누락 0건/);
  const saved = JSON.parse([...chat.memory.values()][0]);
  assert.deepEqual(saved.weeks.map((week:{week:number}) => week.week),[1,2,3]);
  const clean = await conversation().turn('3주차');
  assert.match(clean.output,/배정 전 누적 · 합계 오류 0건 · 근거 누락 0건/);
});

test('같은 주에 두 오류가 있으면 양쪽 담당자가 일하고 실제 교정안이 틀리면 보류한다', async () => {
  const packets = structuredClone(weeklyReportPackets);
  packets[0].draft.claimSources = {};
  const chat = conversation(packets,true);
  const before = await chat.turn('1주차');
  assert.deepEqual(before.roles.filter(role => role === '수치 정정 담당' || role === '근거 보완 담당').sort(),
    ['수치 정정 담당','근거 보완 담당'].sort());
  const editor = before.calls.find(c => c.role === '보고서 편집 담당')!;
  assert.match(editor.input,/수치 정정 담당의 업무 인계/);
  assert.match(editor.input,/근거 보완 담당의 업무 인계/);
  assert.match(before.output,/교정안 검증 · 보류/);
  assert.match(before.output,/이번 검토까지 · 합계 오류 1건 · 근거 누락 1건/);
  const saved = [...chat.memory];
  const invalid = await chat.turn('4주차');
  assert.match(invalid.output,/주차.*지정/);
  assert.deepEqual(invalid.roles,[]);
  assert.deepEqual(invalid.files,[]);
  assert.deepEqual([...chat.memory],saved);
});
