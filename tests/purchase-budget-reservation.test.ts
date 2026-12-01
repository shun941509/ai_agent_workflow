import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {templates, validateGraph} from '../src/domain';
import {executeGraph, type EngineServices} from '../src/engine';
import {completedRunFiles} from '../src/engine/legacy-files';
import {scopeModel} from './scope-fixture';

const ownerField = '예산 확보를 확정할 시스템';
const reasonField = '선택 이유와 감수할 점';
const contractSkill = 'api-and-interface-design';
const decisionSkill = 'documentation-and-adrs';
const originals = new Map([contractSkill, decisionSkill].map(name => [
  name, readFileSync(new URL(`../.agents/skills/${name}/SKILL.md`, import.meta.url), 'utf8'),
]));

function getLesson() {
  const lesson = templates.find(item => item.id === 'purchase-budget-reservation');
  assert.ok(lesson, '구매 결재와 예산 확보 실습을 카탈로그에서 찾을 수 있어야 합니다.');
  return lesson;
}

const scenarios = [
  {owner:'예산 시스템', reason:'다른 지출과 잔액을 함께 관리합니다. 원격 응답을 기다리는 시간이 필요합니다.'},
  {owner:'구매 시스템', reason:'배정받은 구매 전용 한도 안에서 즉시 판단할 수 있습니다. 다른 지출과 한도를 조정하는 절차가 필요합니다.'},
];

for (const {owner, reason} of scenarios) {
  test(`예산 확보 권한을 선택하면 계약서와 결정 기록을 내려받는다 · ${owner}`, async () => {
    const lesson = getLesson();
    assert.equal(lesson.title, '구매 결재가 끝나면 예산도 확보된 걸까?');
    assert.equal(lesson.topic, '소프트웨어 개발');
    assert.equal(lesson.level, '고급');
    assert.deepEqual(validateGraph(lesson.graph), []);
    const materials = lesson.graph.nodes.find(node => node.title === '구매·예산 사례');
    assert.ok(materials?.config.content);

    const contract = `# 예산 확보 API 계약서\n\n${owner}이 예산 확보를 확정합니다.\n\n두 요청 중 한 건만 성공하고, 나머지는 예산 부족으로 응답합니다. 같은 요청을 다시 보내면 최초 처리 결과를 반환합니다.`;
    const decision = `# 예산 확보 결정 기록\n\n확정 책임은 ${owner}에 있습니다.\n\n${reason}`;
    const calls: string[] = [];
    const services: EngineServices = {
      scopeModel,
      asset:async (id, version) => {
        const content = originals.get(id);
        assert.ok(content, id);
        assert.equal(version, '1');
        return {id, version, title:id, content};
      },
      tool:async name => { throw Error('예기치 않은 도구 호출 ' + name); },
      model:async request => {
        assert.ok(request.context.includes(materials.title));
        assert.ok(request.context.includes(JSON.stringify(materials.config.content).slice(1, -1)));
        assert.ok(request.context.includes(lesson.question));
        assert.ok(request.input.includes(owner));
        assert.ok(request.input.includes(reason));
        if (request.instruction.includes('역할: API 계약 설계 담당')) {
          calls.push('contract');
          assert.ok(request.instruction.includes(originals.get(contractSkill)!));
          assert.ok(!request.instruction.includes(originals.get(decisionSkill)!));
          return {text:contract};
        }
        assert.ok(request.instruction.includes('역할: 설계 결정 기록 담당'));
        calls.push('decision');
        assert.ok(request.instruction.includes(originals.get(decisionSkill)!));
        assert.ok(!request.instruction.includes(originals.get(contractSkill)!));
        assert.ok(request.input.includes(contract));
        return {text:decision};
      },
    };
    const run = {runId:'purchase-budget-reservation', input:lesson.question};
    const waiting = await executeGraph(lesson.graph, run, services);
    assert.equal(waiting.status, 'waiting', waiting.error ?? waiting.status);
    assert.ok(waiting.wait);
    assert.deepEqual(waiting.wait.fields, [
      {name:ownerField, required:true}, {name:reasonField, required:true, multiline:true},
    ]);
    assert.deepEqual(calls, []);
    assert.deepEqual(completedRunFiles(lesson.graph, waiting.checkpoint), []);

    const result = await executeGraph(lesson.graph, {...run, checkpoint:waiting.checkpoint,
      reply:{waitId:waiting.wait.id, value:JSON.stringify({[ownerField]:owner, [reasonField]:reason})},
    }, services);
    assert.equal(result.status, 'completed', result.error ?? result.status);
    assert.deepEqual(calls, ['contract', 'decision']);
    assert.ok(result.output.includes(contract));
    assert.ok(result.output.includes(decision));
    assert.deepEqual(Object.fromEntries(completedRunFiles(lesson.graph, result.checkpoint)
      .map(file => [file.fileName, file.content])), {
      '예산-확보-API-계약서.md':contract,
      '예산-확보-결정-기록.md':decision,
    });
  });
}

test('예산 확보 책임을 고르지 않으면 선택 방법을 안내한다', async () => {
  const lesson = getLesson();
  const services: EngineServices = {
    scopeModel,
    tool:async name => { throw Error('예기치 않은 도구 호출 ' + name); },
    model:async () => { throw Error('시스템이 정해지기 전에 문서를 생성합니다.'); },
  };
  const run = {runId:'purchase-budget-no-owner', input:lesson.question};
  const waiting = await executeGraph(lesson.graph, run, services);
  assert.equal(waiting.status, 'waiting', waiting.error ?? waiting.status);
  assert.ok(waiting.wait);
  const result = await executeGraph(lesson.graph, {...run, checkpoint:waiting.checkpoint,
    reply:{waitId:waiting.wait.id, value:JSON.stringify({[ownerField]:'아직 미정', [reasonField]:'논의가 필요합니다.'})},
  }, services);
  assert.equal(result.status, 'completed', result.error ?? result.status);
  assert.match(result.output, /예산 시스템/);
  assert.match(result.output, /구매 시스템/);
  assert.deepEqual(completedRunFiles(lesson.graph, result.checkpoint), []);
});
