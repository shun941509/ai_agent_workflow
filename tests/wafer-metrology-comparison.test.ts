import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {templates, validateGraph} from '../src/domain';
import {executeGraph, type EngineServices} from '../src/engine';
import {completedRunFiles} from '../src/engine/legacy-files';
import {scopeModel} from './scope-fixture';

const roles = [
  {name:'측정 조건 정리 담당', skill:'domain-modeling'},
  {name:'계측 차이 분석 담당', skill:'debugging-and-error-recovery'},
  {name:'측정 기록 설계 담당', skill:'observability-and-instrumentation'},
  {name:'재측정 계획 담당', skill:'planning-and-task-breakdown'},
  {name:'원본 대조 검증 담당', skill:'verification-before-completion'},
  {name:'교대 인계 작성 담당', skill:'internal-comms'},
] as const;

const scenarios = [
  {name:'사례 A', id:'A', priority:'장비 B 측정 조건 확인', firstCheck:'B의 점검용 시편 기록을 먼저 확인합니다.'},
  {name:'사례 B', id:'B', priority:'웨이퍼 측정 위치·레시피 확인', firstCheck:'같은 웨이퍼의 측정 지점을 먼저 대조합니다.'},
  {name:'사본에서 B 점검 기록을 지운 경우', id:'A', priority:'비교 근거 추가 확보', firstCheck:'누락된 점검 기록을 찾습니다.', omitCheck:true},
] as const;

const originals = new Map(roles.map(({skill}) => [
  skill, readFileSync(new URL(skill === 'internal-comms'
    ? '../vendor/lesson-skills/internal-comms/SKILL.md'
    : '../.agents/skills/'+skill+'/SKILL.md', import.meta.url), 'utf8'),
]));

for (const {name,id,priority,firstCheck,...edits} of scenarios) {
  test('계측 사례를 회신하면 원본을 토대로 여섯 역할이 세 파일을 작성한다 · '+name, async () => {
    const lesson = templates.find(item => item.id === 'wafer-metrology-comparison');
    assert.ok(lesson, '반도체 계측 실습을 예제 목록에서 찾을 수 있어야 합니다.');
    assert.equal(lesson.title, '같은 웨이퍼인데 계측기마다 값이 다르면 무엇부터 확인할까?');
    assert.equal(lesson.topic, '반도체 계측');
    assert.equal(lesson.level, '전문가');
    const graph = structuredClone(lesson.graph);
    if ('omitCheck' in edits) {
      const source = graph.nodes.find(node => node.title === '점검용 시편 CSV');
      assert.ok(source);
      source.config.content = String(source.config.content).split('\n').filter(row => !row.startsWith('A,B,')).join('\n');
    }
    assert.deepEqual(validateGraph(graph), []);

    const draft = '# 재측정 계획 초안\n\n'+priority+'부터 수행합니다.';
    const verified = '# 재측정 계획\n\n'+priority+'부터 수행합니다.\n\n## 원본 대조 결과\n비교 가능한 지점 두 곳에서 B−A는 각각 +3 nm입니다.';
    const handoff = '# 교대 인계서\n\n먼저 확인할 일은 '+priority+'입니다. 원인은 확인 중입니다.';
    const replies = [
      'LOT, 웨이퍼, 측정 지점, 측정 축과 레시피를 대조합니다.',
      '우선 항목은 '+priority+'입니다. 관찰만으로 원인은 확정할 수 없습니다.',
      '장비 ID, 레시피 버전과 측정 시각을 남깁니다.',
      draft,
      verified,
      handoff,
    ];
    const calls: string[] = [];
    const services: EngineServices = {
      scopeModel,
      asset:async (skillId, version) => {
        const content = originals.get(skillId as typeof roles[number]['skill']);
        assert.ok(content, skillId);
        assert.equal(version, '1');
        return {id:skillId, version, title:skillId, content};
      },
      tool:async name => { throw new Error('예기치 않은 도구 호출 '+name); },
      model:async request => {
        const index = calls.length;
        const role = roles[index];
        assert.ok(role, '정의된 여섯 담당자 외의 모델 호출입니다.');
        assert.ok(request.instruction.includes('역할: '+role.name));
        assert.deepEqual(request.tools, []);
        assert.ok(request.context.includes(lesson.question));
        assert.ok(request.input.includes(priority));
        assert.ok(request.input.includes(firstCheck));
        if (role.name === '원본 대조 검증 담당') {
          assert.match(request.context, /웨이퍼 반복 측정 CSV/);
          assert.match(request.context, /점검용 시편 CSV/);
        }
        for (const [skill, source] of originals) {
          assert.equal(request.instruction.includes(source), skill === role.skill, role.name+' · '+skill);
        }
        if (index > 0) assert.ok(request.input.includes(replies[index-1]), '이전 담당자의 결과 전달 · '+role.name);
        calls.push(role.name);
        return {text:replies[index]};
      },
    };
    const run = {runId:'wafer-metrology-'+id, input:lesson.question};
    const waiting = await executeGraph(graph, run, services);
    assert.equal(waiting.status, 'waiting', waiting.error ?? waiting.status);
    assert.ok(waiting.wait);
    assert.deepEqual(waiting.wait.fields, [
      {name:'실습 사례', required:true}, {name:'먼저 확인할 항목', required:true, multiline:true},
    ]);
    assert.deepEqual(calls, []);
    assert.deepEqual(completedRunFiles(graph, waiting.checkpoint), []);

    const result = await executeGraph(graph, {...run, checkpoint:waiting.checkpoint,
      reply:{waitId:waiting.wait.id, value:JSON.stringify({'실습 사례':id, '먼저 확인할 항목':firstCheck})},
    }, services);
    assert.equal(result.status, 'completed', result.error ?? result.status);
    assert.deepEqual(calls, roles.map(({name}) => name));

    const files = new Map(completedRunFiles(graph, result.checkpoint).map(({fileName, content}) => [fileName, content]));
    assert.equal(files.size, 3);
    assert.equal(files.get('재측정-계획.md'), verified);
    assert.equal(files.get('교대-인계서.md'), handoff);
    const comparison = files.get('측정값-대조표.csv');
    assert.ok(comparison);
    const [header, ...rows] = comparison.split(/\r?\n/);
    const difference = header.split(',').indexOf('"B−A (nm)"');
    assert.notEqual(difference, -1);
    const paired = rows.filter(row => row.startsWith('"웨이퍼 대조",'));
    assert.equal(paired.length, 2);
    assert.match(paired[0], /"P1"/);
    assert.match(paired[1], /"P2"/);
    assert.deepEqual(paired.map(row => Number(row.split(',')[difference].slice(1,-1))), [3, 3]);
    assert.ok(rows.some(row => row.startsWith('"비교 제외",') && row.includes('"P3"')));
    if ('omitCheck' in edits) assert.match(comparison, /장비 B의 점검용 시편 기록이 누락됐습니다/);
  });
}
