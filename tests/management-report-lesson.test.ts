import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {templates, validateGraph} from '../src/domain';
import {executeGraph, type EngineServices} from '../src/engine';
import {completedRunFiles} from '../src/engine/legacy-files';
import {scopeModel} from './scope-fixture';

const roles = [
  ['지표 정의 담당', 'domain-modeling'],
  ['수치 검산 담당', 'verification-before-completion'],
  ['차트 구성 담당', 'frontend-design'],
  ['개선안 비교 담당', 'idea-refine'],
  ['경영회의 질문 담당', 'to-questionnaire'],
  ['발표 대본 작성 담당', 'internal-comms'],
] as const;

for (const input of [undefined, '실적 파일의 서비스 사업부 행을 검토해 주세요. 2026년 11월 매출은 55백만원이고 목표는 50백만원입니다. 전월·전년 자료는 미집계입니다.']) {
  test('경영 발표 원자료를 여섯 역할에 인계하고 대본을 내려받는다 · ' + (input ? '교체 자료' : '기본 자료'), async () => {
    const lesson = templates.find(item => item.id === 'management-report');
    assert.ok(lesson);
    const source = input ?? lesson.question;
    assert.ok(lesson.question.includes('제어장치 | '));
    assert.ok(lesson.question.includes('45.52 | 42.66'));
    assert.deepEqual(validateGraph(lesson.graph), []);
    assert.equal(lesson.skills?.length, roles.length);
    const assets = new Map(roles.map(([, skill]) => {
      const directory = skill === 'internal-comms' ? 'vendor/lesson-skills' : '.agents/skills';
      return [String(skill), readFileSync(directory + '/' + skill + '/SKILL.md', 'utf8')];
    }));
    const calls = new Set<string>();
    const script = '경영진 보고\n' + source;
    const services: EngineServices = {
      scopeModel, tool:async () => {throw new Error('외부 도구 호출');},
      asset:async (id, version) => {
        assert.equal(version, '1');
        const content = assets.get(id);
        assert.ok(content);
        return {id, title:id, version:'1', content};
      },
      model:async request => {
        const owner = roles.find(([role]) => request.instruction.includes('역할: ' + role));
        assert.ok(owner);
        const [role, skill] = owner;
        assert.ok(request.instruction.includes(assets.get(skill)!));
        assert.ok((request.input + request.context).includes(source), role);
        if (input) assert.ok(!(request.input + request.context).includes(lesson.question));
        if (role === '수치 검산 담당') assert.match(request.input, /지표 정의 담당 인계/);
        if (['차트 구성 담당', '개선안 비교 담당', '경영회의 질문 담당'].includes(role)) assert.match(request.input, /수치 검산 담당 인계/);
        calls.add(role);
        if (role === '발표 대본 작성 담당') {
          for (const [upstream] of roles.slice(1, -1)) assert.ok(request.input.includes(upstream + ' 인계'), upstream);
          return {text:script};
        }
        return {text:role + ' 인계'};
      },
    };
    const result = await executeGraph(lesson.graph, {runId:crypto.randomUUID(), input:source}, services);
    assert.equal(result.status, 'completed', result.error ?? result.status);
    assert.deepEqual([...calls].sort(), roles.map(([role]) => role).sort());
    assert.equal(result.output, script);
    assert.deepEqual(completedRunFiles(lesson.graph, result.checkpoint).map(file => [file.fileName, file.content]), [['경영회의-발표대본.md', script]]);
  });
}
