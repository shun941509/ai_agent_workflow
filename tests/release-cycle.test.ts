import assert from 'node:assert/strict';
import test from 'node:test';
import {validateGraph} from '../src/domain/graph';
import {assessReleaseCycle, releaseCyclePlan} from '../src/domain/release-cycle-evidence';
import {releaseReviewCycleTemplate as lesson} from '../src/domain/release-cycle-template';
import {executeGraph, type EngineResult, type EngineServices} from '../src/engine';
import {completedRunFiles} from '../src/engine/legacy-files';
import {scopeModel} from './scope-fixture';

const normal = {case:'R1',input:'  오후  예약  ',error:'',requests:1,saved:'오후  예약'};
const blank = {case:'R2',input:'   ',error:'메모를 입력해 주세요',requests:0,saved:null};
const broken = {...blank,requests:1,saved:''};
function captured(candidate:string, observations:unknown[]) {return JSON.stringify({candidate,observations});}

function session() {
  const memory = new Map<string,string>();
  const roles:string[] = [];
  const plannerInputs:string[] = [];
  const improvements:string[] = [];
  let index = 0;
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
      roles.push(role);
      const skill = role === '검증 근거 검토 담당' ? 'code-review' :
        ['검증 계획 담당','개선 계획 담당'].includes(role) ? 'ruflo-review-coordinator' : 'tdd';
      assert.ok(request.instruction.includes(skill+' 원본'),role);
      if (role === '검증 계획 담당') plannerInputs.push(request.input);
      if (role.endsWith('설계 담당')) assert.ok(request.input.includes('검증 계획 담당의 인계'));
      if (role === '예약 메모 개발 담당') assert.ok(request.input.includes('설계 담당의 인계'));
      if (role === '검증 근거 검토 담당') assert.match(request.input,/후보 [CD] 검증 보고서/);
      if (role === '개선 계획 담당') {
        assert.ok(request.input.includes('검증 근거 검토 담당의 인계'));
        assert.match(request.input,/"observations"/,'확인된 원본 관찰까지 인계');
        const proposal = '다음 계획 제안 · 담당자 기록 ' + (improvements.length + 1) + '번의 전송 본문을 대조하세요.';
        improvements.push(proposal);
        return {text:proposal};
      }
      return {text:role+'의 인계'};
    },
  };
  return {roles,memory,plannerInputs,improvements,async turn(input:string) {
    const run = {runId:'cycle-'+(++index),input};
    const result = await executeGraph(lesson.graph,run,services);
    return {result,async reply(value:string) {
      assert.equal(result.status,'waiting',result.error ?? result.status);
      assert.ok(result.wait);
      const done = await executeGraph(lesson.graph,{...run,checkpoint:result.checkpoint,
        reply:{waitId:result.wait.id,value:JSON.stringify({'검증 기록':value})}},services);
      assert.equal(done.status,'completed',done.error ?? done.status);
      const files = completedRunFiles(lesson.graph,done.checkpoint);
      assert.deepEqual(files.map(file=>[file.fileName,file.content]),[['후보-검증-보고서.md',done.output]]);
      return done;
    }};
  }};
}

function waitingPrompt(result:EngineResult) {
  assert.equal(result.status,'waiting',result.error ?? result.status);
  assert.ok(result.wait);
  return result.wait.prompt;
}

test('같은 기억을 읽는 다음 후보는 실제 실패부터 검증하고, 재시도 후 해결한 실패의 우선순위를 해제한다', async () => {
  assert.deepEqual(validateGraph(lesson.graph),[]);
  const run = session();
  const initial = await run.turn(lesson.question);
  assert.match(waitingPrompt(initial.result),/첫 검증 · R1 정상 메모/);
  const c = await initial.reply(captured('C',[normal,broken]));
  assert.match(c.output,/배포 보류/);
  const previous = [...run.memory.values()];
  const completedStages = c.events.filter(event=>event.kind === 'result').map(event=>event.nodeId);
  const required = ['assess','reviewer','remember-observations','learn','improvement','remember'];
  assert.deepEqual(completedStages.filter(id=>required.includes(id)),required);
  const firstProposal = run.improvements[0];
  assert.match(c.output,/담당자 기록 1번/);
  assert.ok(previous.some(value=>JSON.parse(value).improvement === firstProposal));
  assert.ok(previous.some(value=>value.includes('"candidate":"C"') && value.includes('"requests":1')));
  for (const invalid of [captured('C',[normal,broken]),captured('D',[normal]),captured('D',[normal,blank])]) {
    const d = await run.turn('후보 D를 검토해 주세요.');
    assert.ok(run.plannerInputs.at(-1)?.includes(firstProposal),'이전 실제 개선 제안을 다음 계획 담당자에게 전달');
    assert.match(waitingPrompt(d.result),/근거 · 후보 C[^\n]+저장 요청 1회/);
    assert.match(d.result.wait!.prompt,/첫 검증 · R2 공백 입력/);
    const held = await d.reply(invalid);
    assert.match(held.output,/배포 보류/);
    assert.deepEqual([...run.memory.values()],previous);
    assert.deepEqual(run.improvements,[firstProposal],'잘못된 재시험 기록에서 새 제안을 학습하지 않음');
  }
  const d = await run.turn('후보 D를 검토해 주세요.');
  const fixed = await d.reply(captured('D',[blank,normal]));
  assert.match(fixed.output,/R2 공백 입력[^\n]+저장 요청 0회[^\n]+통과/);
  assert.match(fixed.output,/배포 권고/);
  const completedProposal = run.improvements.at(-1)!;
  assert.match(waitingPrompt((await run.turn('후보 D를 검토해 주세요.')).result),/첫 검증 · R1 정상 메모/);
  assert.ok(run.plannerInputs.at(-1)?.includes(completedProposal));
  assert.ok(!run.plannerInputs.at(-1)?.includes(firstProposal));
  assert.ok(run.roles.includes('기본 검증 설계 담당') && run.roles.includes('회귀 검증 설계 담당'));
});

test('새 대화 또는 실패 없는 C는 D에 실패 기억을 만들지 않으며, 대상 후보가 불명확하면 실행할 후보를 묻는다', async () => {
  assert.equal(releaseCyclePlan('이제 후보 D는 배포해도 될까요?', undefined).candidate, 'D');
  assert.equal(releaseCyclePlan('후보 C를 볼까요, 후보 D를 볼까요?', undefined).candidate, '');
  assert.equal(releaseCyclePlan('후보 C와 D를 비교해 주세요.', undefined).candidate, '');
  const run = session();
  const first = await run.turn('검증 순서를 계획해 주세요.');
  assert.equal(first.result.status,'completed',first.result.error ?? first.result.status);
  assert.match(first.result.output,/검토할 후보판을 지정/);
  assert.deepEqual(run.roles,[]);
  const d = await run.turn('후보 D를 검토해 주세요.');
  assert.match(waitingPrompt(d.result),/이전 실패 기록 없음/);
  assert.doesNotMatch(run.plannerInputs.at(-1)!,/담당자 기록|previousImprovement/);
  const c = await run.turn(lesson.question);
  await c.reply(captured('C',[normal,blank]));
  const later = (await run.turn('후보 D를 검토해 주세요.')).result;
  assert.match(waitingPrompt(later),/이전 실패 기록 없음/);
});

test('실제 R1 실패는 R1 회귀로 라우팅하고 형식·본문·후보판 오류를 통과 근거에서 제외한다', () => {
  const failedNormal = {...normal,saved:'오후 예약'};
  const plan = releaseCyclePlan('후보 D 검토',captured('C',[failedNormal,blank]));
  assert.equal(plan.regression,true);
  assert.match(plan.prompt,/근거 · 후보 C · R1 정상 메모/);
  const assess = (value:string) => assessReleaseCycle({'검증 기록':value},plan);
  for (const invalid of ['임의 메모',captured('C',[normal,blank]),captured('D',[normal,normal]),
    captured('D',[{...normal,requests:-1},blank]),captured('D',[{...normal,input:'다른 입력'},blank])]) {
    assert.match(assess(invalid).report,/배포 보류/);
    assert.equal(assess(invalid).remember,false);
  }
  assert.match(assess(captured('D',[failedNormal,blank])).report,/R1 정상 메모[^\n]+실패/);
  assert.match(assess(captured('D',[failedNormal,blank])).report,/배포 보류/);
  assert.match(assess(captured('D',[normal])).report,/R2 공백 입력 · 미확인/);
});
