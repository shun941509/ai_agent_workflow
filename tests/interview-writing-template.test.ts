import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {validateGraph} from '../src/domain/graph';
import {interviewWritingTemplate as lesson} from '../src/domain/interview-writing-template';
import {executeGraph, type EngineServices} from '../src/engine';
import {completedRunFiles} from '../src/engine/legacy-files';
import {scopeModel} from './scope-fixture';

const sources = new Map(['writing-fragments', 'writing-shape'].map(name => [
  name, readFileSync(new URL('../.agents/skills/' + name + '/SKILL.md', import.meta.url), 'utf8'),
]));
const originalSkill: NonNullable<EngineServices['asset']> = async (id, version) => {
  const content = sources.get(id);
  assert.ok(content, id);
  assert.equal(version, '1');
  return {id, title:id, version, content};
};

const packingMemo = {
  material:'민호가 첫날 주황 바구니에 담긴 상자를 다시 포장할 뻔했다.',
  openings:['민호는 첫날 같은 상자를 두 번 포장할 뻔했습니다.', '교대 수첩의 주문 번호부터 확인하세요.'],
  nextParagraph:'주황 바구니에는 포장은 끝났지만 송장을 기다리는 상자가 있습니다.',
};
const scenarios = [
  {...packingMemo, title:'기본 메모에서 경험으로 시작', choice:'1번', selected:packingMemo.openings[0]},
  {...packingMemo, title:'같은 메모에서 행동으로 시작', choice:'2번', selected:packingMemo.openings[1]},
  {title:'다른 메모와 독자에게 직접 쓴 도입 사용',
    custom:{notes:'우산 대여 담당 유진 “마감할 때 손잡이 번호와 대장 번호를 대조해요. 어제는 7번 자리에 8번이 꽂혀 있었어요.”',
      audience:'놀이공원의 첫 마감 근무자입니다. 우산 꽂이를 보았지만 대여 대장은 처음 봅니다.'},
    material:'유진이 마감할 때 7번 자리에 꽂힌 8번 우산을 발견했다.',
    openings:['마감 직전에 7번 자리에서 8번 우산이 나왔습니다.', '우산 손잡이 번호부터 보세요.'],
    choice:'우산이 제자리에 있는지 번호로 확인해 볼까요?', selected:'우산이 제자리에 있는지 번호로 확인해 볼까요?',
    nextParagraph:'손잡이에 적힌 번호와 대여 대장의 번호를 대조하세요.'},
];

for (const scenario of scenarios) {
  test('인터뷰 원문과 학습자의 도입 선택으로 안내문을 만든다 · ' + scenario.title, async () => {
    const graph = structuredClone(lesson.graph);
    assert.deepEqual(validateGraph(graph), []);
    const notes = graph.nodes.find(node => node.id === 'notes')!;
    const audience = graph.nodes.find(node => node.id === 'audience')!;
    if (scenario.custom) {
      notes.config.content = scenario.custom.notes;
      audience.config.content = scenario.custom.audience;
    }
    const candidates = scenario.openings.map((opening, i) => (i + 1) + '. ' + opening).join('\n');
    const calls: string[] = [];
    const article = '# 첫 근무 안내\n\n' + scenario.selected + '\n\n' + scenario.nextParagraph;
    const services: EngineServices = {
      scopeModel, asset:originalSkill, tool:async name => {throw new Error('예기치 않은 도구 호출 ' + name);},
      model:async request => {
        for (const line of String(notes.config.content).split('\n')) assert.ok(request.context.includes(line));
        assert.ok(request.context.includes(audience.config.content));
        if (scenario.custom) assert.doesNotMatch(request.context, /주황 바구니|문구점/);
        if (request.instruction.includes('역할: 인터뷰 소재 정리 담당')) {
          assert.equal(request.input, lesson.question);
          assert.ok(request.instruction.includes(sources.get('writing-fragments')!));
          assert.ok(!request.instruction.includes(sources.get('writing-shape')!));
          calls.push('fragments');
          return {text:scenario.material};
        }
        assert.ok(request.instruction.includes(sources.get('writing-shape')!));
        assert.ok(!request.instruction.includes(sources.get('writing-fragments')!));
        if (request.instruction.includes('역할: 도입 후보 작성 담당')) {
          assert.equal(request.input, scenario.material);
          calls.push('openings');
          return {text:candidates};
        }
        assert.ok(request.instruction.includes('역할: 신입 안내문 작성 담당'));
        assert.ok(request.input.includes(scenario.material));
        assert.ok(request.input.includes(candidates));
        assert.ok(request.input.includes(scenario.choice));
        calls.push('writer');
        return {text:article};
      },
    };
    const run = {runId:crypto.randomUUID(), input:lesson.question};
    const waiting = await executeGraph(graph, run, services);
    assert.equal(waiting.status, 'waiting', waiting.error ?? waiting.status);
    assert.ok(waiting.wait);
    assert.equal(waiting.wait.prompt, candidates);
    assert.deepEqual(waiting.wait.fields, [{name:'선택한 도입', required:true}]);
    assert.deepEqual(calls, ['fragments', 'openings']);
    assert.deepEqual(waiting.checkpoint.steps['root/fragment-file'].values.value,
      {fileName:'인터뷰-소재.md', format:'markdown', content:scenario.material});

    const finished = await executeGraph(graph, {...run, checkpoint:waiting.checkpoint,
      reply:{waitId:waiting.wait.id, value:JSON.stringify({'선택한 도입':scenario.choice})}}, services);
    assert.equal(finished.status, 'completed', finished.error ?? finished.status);
    assert.deepEqual(calls, ['fragments', 'openings', 'writer']);
    assert.equal(finished.output, article);
    assert.deepEqual(completedRunFiles(graph, finished.checkpoint).map(f => [f.fileName, f.content]),
      [['신입-안내문.md', article]]);
  });
}
