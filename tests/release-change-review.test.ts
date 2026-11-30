import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {setImmediate as nextTurn} from 'node:timers/promises';
import {validateGraph} from '../src/domain/graph';
import {releaseChangeReviewTemplate as lesson} from '../src/domain/release-review-template';
import {executeGraph, type EngineResult, type EngineServices} from '../src/engine';
import {completedRunFiles} from '../src/engine/legacy-files';
import {scopeModel} from './scope-fixture';
import {codeReviewSource, originalSkill, questionnaireSource} from './web-design-skill-fixture';

const coordinatorSource = readFileSync(new URL('../vendor/lesson-skills/ruflo-review-coordinator/SKILL.md', import.meta.url), 'utf8');
const reportName = '배포-판단-보고서.md';
const changeRequest = '이번 쿠폰 입력 변경안을 배포할 수 있는지 주어진 기록으로 검토해 주세요.';
const requirements = '쿠폰 양끝 공백을 제거해 전송한다. 공백뿐이면 오류를 표시하고 전송하지 않는다.';
const diff = 'applyCoupon(input)에서 trimmed = input.trim()을 구한 뒤, 빈 값이면 오류를 표시하고 반환한다. 나머지는 sendCoupon(trimmed)에 전달한다.';
const qualityCheck = 'Q1 내부 호출 기록 · 유효한 입력에서 sendCoupon 호출 1회';
const acceptanceCheck = 'R2 화면 시험 기록 · 공백뿐인 쿠폰에서 오류 표시, 전송 0회';
const failedAcceptance = 'R2 실패 기록 · 공백뿐인 쿠폰에서 오류 표시, 전송 1회 관찰';
const qualityGap = '유효한 쿠폰의 전송 횟수를 확인할 호출 기록';
const acceptanceGap = '공백만 입력했을 때 오류 표시와 전송 횟수를 확인할 화면 기록';
const assignment = '코드 담당은 유효한 쿠폰의 호출 횟수를 대조하고, 요구사항 담당은 공백 입력의 오류 표시와 전송 횟수를 대조하세요.';
const roles = {
  brief:'검토 분담 담당',
  quality:'코드 품질 검토 담당',
  spec:'요구사항 검토 담당',
  questionnaire:'근거 질문 담당',
  lead:'배포 판단 담당',
};
type Role = keyof typeof roles;

function practice(records: string[], invalidQuality = false) {
  const graph = structuredClone(lesson.graph);
  const documents = {requirements, diff, tests:records.join('\n')};
  for (const [id, content] of Object.entries(documents)) {
    const resource = graph.nodes.find(node => node.id === id);
    assert.ok(resource, id);
    resource.config.content = content;
  }
  const reviewed = new Map<string, string>();
  const calls: Role[] = [];
  const questions: string[] = [];
  let pending = 0, peak = 0;
  let leadInput = '';
  const services: EngineServices = {
    scopeModel,
    tool:async name => {throw Error('예상 밖의 도구 호출 ' + name);},
    asset:async (id, version) => {
      if (id !== 'ruflo-review-coordinator') return originalSkill(id, version);
      assert.equal(String(version), '1');
      return {id, title:id, version:String(version), content:coordinatorSource};
    },
    model:async request => {
      const role = (Object.keys(roles) as Role[]).find(key => request.instruction.includes('역할: ' + roles[key] + '\n'));
      assert.ok(role, '예상 밖의 모델 호출');
      calls.push(role);
      assert.deepEqual(request.tools, []);
      const reviewer = role === 'quality' || role === 'spec';
      assert.equal(request.instruction.includes(codeReviewSource), reviewer);
      assert.equal(request.instruction.includes(questionnaireSource), role === 'questionnaire');
      assert.equal(request.instruction.includes(coordinatorSource), role === 'brief' || role === 'lead');
      const received = request.input + '\n' + request.context;
      if (role !== 'questionnaire') {
        assert.ok(received.includes(changeRequest));
        for (const text of [requirements, diff, ...records]) assert.ok(received.includes(text), text);
      }
      if (role === 'brief') return {text:assignment};
      if (reviewer) {
        assert.ok(request.input.includes(assignment));
        pending++;
        peak = Math.max(peak, pending);
        await nextTurn();
        pending--;
        const check = role === 'quality' ? qualityCheck : acceptanceCheck;
        const failure = role === 'spec' && received.includes(failedAcceptance);
        const missing = received.includes(check) || failure ? [] : [role === 'quality' ? qualityGap : acceptanceGap];
        const finding = failure ? '결함 확인 · ' + failedAcceptance : missing.length ? '미확인 · ' + missing[0] : '확인 · ' + check;
        const report = roles[role] + ' · ' + finding;
        reviewed.set(role, report);
        if (role === 'quality' && invalidQuality) return {text:JSON.stringify({report})};
        return {text:JSON.stringify({report, missing})};
      }
      assert.equal(reviewed.size, 2);
      if (role === 'questionnaire') {
        const gaps = [qualityGap, acceptanceGap].filter(gap => request.input.includes(gap));
        assert.ok(gaps.length);
        const text = gaps.map(gap => gap + '을 제공할 수 있나요?').join('\n');
        questions.push(text);
        return {text};
      }
      leadInput = received;
      for (const report of reviewed.values()) assert.ok(received.includes(report), report);
      const decision = received.includes('QA-37번에서 확인했습니다') ? '추가 근거 확인'
        : received.includes('아직 확인하지 못했습니다') || received.includes('결함 확인') ? '배포 보류' : '제공된 기록 확인';
      return {text:'# 배포 판단\n\n' + decision + '\n\n' + [...reviewed.values()].join('\n')};
    },
  };
  const run = {runId:'release-review', input:changeRequest};
  return {
    graph, calls, questions, peak:() => peak, leadInput:() => leadInput,
    begin:() => executeGraph(graph, run, services),
    resume:(waiting:EngineResult, reply:string) => {
      assert.ok(waiting.wait);
      return executeGraph(graph, {...run, checkpoint:waiting.checkpoint,
        reply:{waitId:waiting.wait.id, value:JSON.stringify({'추가 검증 근거':reply})}}, services);
    },
    files:(result:EngineResult) => completedRunFiles(graph, result.checkpoint).map(file => [file.fileName, file.content]),
  };
}

test('두 원본 검토 결과에 근거가 있으면 병렬 실행 뒤 바로 한 파일로 판단을 전달한다', async () => {
  const run = practice([qualityCheck, acceptanceCheck]);
  assert.deepEqual(validateGraph(run.graph), []);
  assert.ok(!run.graph.nodes.some(node => node.type === 'connection.mcp' || node.type === 'tool.invoke'));
  assert.equal(lesson.id, 'release-change-review');
  assert.equal(lesson.level, '고급');
  assert.equal(lesson.topic, '소프트웨어 개발');
  const completed = await run.begin();
  assert.equal(completed.status, 'completed', completed.error ?? completed.status);
  assert.equal(run.peak(), 2);
  assert.equal(run.calls[0], 'brief');
  assert.deepEqual([...run.calls].sort(), ['brief','lead','quality','spec']);
  assert.equal(run.calls.at(-1), 'lead');
  assert.match(completed.output, /제공된 기록 확인/);
  assert.deepEqual(run.files(completed), [[reportName, completed.output]]);
});

test('실패 기록으로 확인된 결함은 근거 요청을 생략하고 보류 보고서까지 전달한다', async () => {
  const run = practice([qualityCheck, failedAcceptance]);
  const done = await run.begin();
  assert.equal(done.status, 'completed', done.error ?? done.status);
  assert.equal(run.questions.length, 0);
  assert.ok(run.leadInput().includes('결함 확인 · ' + failedAcceptance));
  assert.match(done.output, /배포 보류/);
  assert.deepEqual(run.files(done), [[reportName, done.output]]);
});

for (const scenario of [
  {title:'요구사항 담당의 누락 근거를 보완함', records:[qualityCheck], gaps:[acceptanceGap],
    reply:'QA-37번에서 확인했습니다. 공백 입력 오류가 표시되고 전송은 0회였습니다.', outcome:'추가 근거 확인'},
  {title:'코드 품질 담당의 누락 근거가 남음', records:[acceptanceCheck], gaps:[qualityGap],
    reply:'유효한 입력의 전송 횟수는 아직 확인하지 못했습니다.', outcome:'배포 보류'},
  {title:'두 담당자 모두 근거가 빠짐', records:['시험 계획만 작성했습니다.'], gaps:[qualityGap, acceptanceGap],
    reply:'두 동작의 기록을 아직 확인하지 못했습니다.', outcome:'배포 보류'},
]) {
  test('두 검토 중 어느 쪽에 근거가 빠져도 회신을 받아 같은 실행을 완료한다 · ' + scenario.title, async () => {
    const run = practice(scenario.records);
    const waiting = await run.begin();
    assert.equal(waiting.status, 'waiting', waiting.error ?? waiting.status);
    assert.ok(waiting.wait);
    assert.deepEqual(waiting.wait.fields?.map(field => [field.name, field.required]), [['추가 검증 근거', true]]);
    assert.equal(run.peak(), 2);
    assert.deepEqual([...run.calls].sort(), ['brief','quality','questionnaire','spec']);
    assert.deepEqual(run.files(waiting), []);
    assert.equal(run.questions.length, 1);
    assert.equal(waiting.wait.prompt, run.questions[0]);
    for (const gap of [qualityGap, acceptanceGap]) assert.equal(waiting.wait.prompt.includes(gap), scenario.gaps.includes(gap));

    const empty = await run.resume(waiting, ' ');
    assert.equal(empty.status, 'waiting', empty.error ?? empty.status);
    assert.equal(empty.wait?.id, waiting.wait.id);
    const completed = await run.resume(empty, scenario.reply);
    assert.equal(completed.status, 'completed', completed.error ?? completed.status);
    assert.deepEqual([...run.calls].sort(), ['brief','lead','quality','questionnaire','spec']);
    assert.ok(run.leadInput().includes(scenario.reply));
    for (const line of run.questions[0].split('\n')) assert.ok(run.leadInput().includes(line));
    assert.ok(completed.output.includes(scenario.outcome));
    assert.deepEqual(run.files(completed), [[reportName, completed.output]]);
  });
}

test('검토 결과에 누락 근거 목록이 없으면 판단 보고서를 내보내지 않는다', async () => {
  const run = practice([qualityCheck, acceptanceCheck], true);
  const invalid = await run.begin();
  assert.equal(invalid.status, 'failed', invalid.error ?? invalid.status);
  assert.match(invalid.error ?? '', /missing/);
  assert.ok(!run.calls.includes('lead') && !run.calls.includes('questionnaire'));
  assert.deepEqual(run.files(invalid), []);
});
