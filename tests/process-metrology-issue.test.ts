import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {templates, validateGraph} from '../src/domain';
import {parseCsv} from '../src/domain/csv';
import {executeGraph, type EngineServices} from '../src/engine';
import {completedRunFiles} from '../src/engine/legacy-files';
import {scopeModel} from './scope-fixture';

const roles = [
  {name:'계측 기준 정리 담당', skill:'domain-modeling'},
  {name:'공정 이력 추적 담당', skill:'observability-and-instrumentation'},
  {name:'공정 검토 담당', skill:'debugging-and-error-recovery'},
  {name:'근거 대조 담당', skill:'verification-before-completion'},
  {name:'이슈 카드 작성 담당', skill:'internal-comms'},
] as const;

const originals = new Map(roles.map(({skill}) => [skill, readFileSync(new URL(skill === 'internal-comms'
  ? '../vendor/lesson-skills/internal-comms/SKILL.md' : '../.agents/skills/'+skill+'/SKILL.md', import.meta.url), 'utf8')]));

const scenarios = [
  {id:'A', decision:'보류 검토', reason:'교대 메모의 {{input}}와 $& 표기를 보존합니다.\n다음 근무조가 이어서 확인합니다.'},
  {id:'B', decision:'추가 확인', reason:'담당자에게 원본 재확인을 요청했습니다.'},
] as const;
const priority = '직접 경보 LOT 우선 확인';

for (const {id, decision, reason} of scenarios) {
  test('다섯 계측·검사 기록을 대조한 뒤 품질 담당자의 판단을 파일에 남긴다 · 사례 '+id, async () => {
    const lesson = templates.find(item => item.id === 'process-metrology-issue');
    assert.ok(lesson, '공정 계측 이슈 실습을 예제 목록에서 찾을 수 있어야 합니다.');
    assert.equal(lesson.title, 'TNC·OCD·CD·OVL·INS 기록으로 어느 LOT부터 검토할까?');
    assert.equal(lesson.topic, '반도체 계측');
    assert.equal(lesson.level, '전문가');
    assert.deepEqual(validateGraph(lesson.graph), []);

    const owner = id === 'A' ? '식각 공정 담당' : '계측 담당';
    const due = '다음 교대 14:00';
    const proposal = '다음 교대에서 원본과 대조할 사항을 확인해 주세요.';
    const writerNotes = '다음 교대에서는 원본 기록의 적용 범위를 다시 대조합니다.';
    const replies = ['계측 분류와 적용 기준 버전을 확인했습니다.', 'LOT별 공정 이력과 계측 원본을 연결했습니다.',
      '먼저 확인할 근거는 '+priority+'입니다.', proposal, writerNotes];
    const calls:string[] = [];
    const services:EngineServices = {
      scopeModel,
      asset:async (skillId, version) => {
        const content = originals.get(skillId as typeof roles[number]['skill']);
        assert.ok(content, skillId);
        assert.equal(version,'1');
        return {id:skillId, version, title:skillId, content};
      },
      tool:async name => {throw Error('예기치 않은 도구 호출 '+name);},
      model:async request => {
        const index = calls.length;
        const role = roles[index];
        assert.ok(role);
        assert.ok(request.instruction.includes('역할: '+role.name));
        assert.deepEqual(request.tools, []);
        const evidence = request.input+'\n'+request.context;
        assert.ok(evidence.includes(priority));
        for (const [skill, source] of originals) {
          assert.equal(request.instruction.includes(source), skill === role.skill, role.name+' · '+skill);
        }
        if (role.name === '이슈 카드 작성 담당') {
          for (const value of [decision, reason, owner, due]) assert.ok(evidence.includes(value), value);
        }
        calls.push(role.name);
        return {text:replies[index]};
      },
    };
    const run = {runId:'process-metrology-issue-'+id,input:lesson.question};
    const waiting = await executeGraph(lesson.graph,run,services);
    assert.equal(waiting.status,'waiting',waiting.error ?? waiting.status);
    assert.ok(waiting.wait);
    assert.deepEqual(waiting.wait.fields, [{name:'실습 사례', required:true}]);
    assert.deepEqual(calls, []);
    assert.deepEqual(completedRunFiles(lesson.graph,waiting.checkpoint), []);

    const proposed = await executeGraph(lesson.graph, {...run, checkpoint:waiting.checkpoint,
      reply:{waitId:waiting.wait.id,value:JSON.stringify({'실습 사례':id})}},services);
    assert.equal(proposed.status,'waiting',proposed.error ?? proposed.status);
    assert.ok(proposed.wait);
    const lotRoles = [/직접 경보 LOT \(1순위\): L202/, /동일 공정 이력 추가 확인 LOT: L203/, /최종 영향 범위[^\n]*품질 담당자/];
    const caseEvidence = id === 'B' ? [/OCD[^\n]*모델판/, /INS[^\n]*누락/] : [];
    const reviewEvidence = [...lotRoles, ...caseEvidence, /CD[^\n]*21\.4 nm/, /CD[^\n]*21\.5 nm/,
      /관리 상한 20\.8 nm/, /규격 상한 22 nm/, /관리선 이탈/, /제품 규격 범위 안/];
    for (const pattern of reviewEvidence) assert.match(proposed.wait.prompt,pattern);
    assert.ok(proposed.wait.prompt.includes(priority));
    assert.ok(proposed.wait.prompt.includes(proposal));
    assert.deepEqual(proposed.wait.fields, [
      {name:'품질 판단', required:true}, {name:'판단 이유', required:true, multiline:true},
      {name:'다음 담당자', required:true}, {name:'기한', required:true},
    ]);
    assert.deepEqual(calls, roles.slice(0,4).map(({name})=>name));
    assert.deepEqual(completedRunFiles(lesson.graph,proposed.checkpoint), []);

    const result = await executeGraph(lesson.graph, {...run, checkpoint:proposed.checkpoint,
      reply:{waitId:proposed.wait.id,value:JSON.stringify({'품질 판단':decision,'판단 이유':reason,'다음 담당자':owner,'기한':due})}},services);
    assert.equal(result.status,'completed',result.error ?? result.status);
    assert.deepEqual(calls, roles.map(({name})=>name));
    const files = new Map(completedRunFiles(lesson.graph,result.checkpoint).map(({fileName,content})=>[fileName,content]));
    assert.deepEqual([...files.keys()].sort(), ['LOT-대조표.csv','공정-이슈-카드.md','품질-판단-기록.md'].sort());
    const issueCard = files.get('공정-이슈-카드.md')!;
    assert.ok(issueCard.includes(writerNotes));
    for (const pattern of reviewEvidence) assert.match(issueCard,pattern);
    const decisionRecord = files.get('품질-판단-기록.md')!;
    for (const pattern of [...lotRoles, ...caseEvidence]) assert.match(decisionRecord,pattern);
    for (const content of [issueCard, decisionRecord]) {
      for (const value of ['AX-ETCH-'+id, priority, decision, reason, owner, due]) assert.ok(content.includes(value), value);
    }
    const rows = parseCsv(files.get('LOT-대조표.csv')!);
    for (const category of ['TNC','OCD','CD','OVL','INS']) assert.ok(rows.some(row=>row.includes(category)), category);
    assert.ok(rows.some(row=>row.includes('TNC') && row.includes('at% N')), 'TNC 질소 조성의 단위');
    assert.ok(rows.some(row=>row.includes('TNC') && row.includes('nm')), 'TNC 박막 두께의 단위');
    assert.ok(rows.some(row=>row.includes('LOT 이력') && row.includes('L202') && row.some(cell=>cell.includes('직접 경보'))));
    assert.ok(rows.some(row=>row.includes('LOT 이력') && row.includes('L203') && row.some(cell=>cell.includes('추가 확인'))));
    if(id === 'B') {
      assert.ok(rows.some(row=>row.includes('INS') && row.some(cell=>/누락|미수집|없음/.test(cell))));
    }
  });
}
