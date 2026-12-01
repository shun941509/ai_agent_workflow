import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {templates, validateGraph} from '../src/domain';
import {executeGraph, type EngineServices} from '../src/engine';
import {completedRunFiles} from '../src/engine/legacy-files';
import {scopeModel} from './scope-fixture';

const interview = 'interview-me';
const writing = 'internal-comms';
const originalPaths = new Map([
  [interview, new URL('../.agents/skills/interview-me/SKILL.md', import.meta.url)],
  [writing, new URL('../vendor/lesson-skills/internal-comms/SKILL.md', import.meta.url)],
]);
const audience = '기존 공지를 받은 신청자 24명에게 알립니다.';
const action = '새 장소를 메모하고 시작 시각 확정 안내는 사내 교육 게시판에서 확인해 주세요.';
const scenarios = [
  {
    title:'시작 시각이 조정 중인 공지',
    schedule:'시작 시각은 아직 조정 중입니다. 15시는 검토안입니다.',
    notice:'# 사내 교육 장소 변경\n\n금요일 교육 장소가 별관 2층 교육실 B로 바뀌었습니다. 새 장소를 메모하고 확정 안내를 사내 교육 게시판에서 확인해 주세요.\n\n시작 시각은 확인 중입니다.',
    confirmation:'예',
  },
  {
    title:'새 시작 시각이 확정된 공지',
    schedule:'담당자가 새 시작 시각을 15시로 확정했습니다.',
    notice:'# 사내 교육 장소 및 시작 시각 변경\n\n새 강의실은 별관 2층 교육실 B이며, 교육은 금요일 15시에 시작합니다. 사내 교육 게시판에서 변경 공지를 확인해 주세요.',
    confirmation:'예',
  },
  {
    title:'공지 의도가 아직 맞지 않는 경우',
    schedule:'시작 시각은 아직 조정 중입니다.',
    notice:undefined,
    confirmation:'수신인을 다시 확인해야 합니다.',
  },
];

for (const scenario of scenarios) {
  test(`사내 교육 공지의 문답과 같은 실행에서 받는 초안 · ${scenario.title}`, async () => {
    const lesson = templates.find(item => item.id === 'internal-training-change-notice');
    assert.ok(lesson, '사내 교육 변경 공지 실습이 예제 템플릿에 있어야 합니다.');
    assert.equal(lesson.title, '사내 교육 장소가 바뀌면 어떻게 다시 알릴까?');
    assert.equal(lesson.topic, '업무 글쓰기');
    assert.equal(lesson.level, '고급');
    assert.deepEqual(validateGraph(lesson.graph), []);

    const rounds = [
      {role:'공지 대상 질문', field:'공지 대상', prompt:'기존에 공지를 받은 신청자에게 다시 알리면 될까요?', reply:audience},
      {role:'시작 시각 확인 질문', field:'시작 시각 확인', prompt:'새 시작 시각이 이미 확정됐나요?', reply:scenario.schedule},
      {role:'참석자가 할 일 질문', field:'참석자가 할 일', prompt:'참석자가 지금 무엇을 확인하면 될까요?', reply:action},
      {role:'공지 의도 확인', field:'공지 작성 확인',
        prompt:`# 공지 작성 내용 확인\n\n${audience}\n${scenario.schedule}\n${action}`, reply:scenario.confirmation},
    ];
    const originals = new Map([...originalPaths].map(([name, path]) => [name, readFileSync(path, 'utf8')]));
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
        const step = calls.length;
        const round = rounds[step];
        const role = round?.role ?? '사내 공지 작성 담당';
        calls.push(role);
        assert.deepEqual(request.tools, []);
        assert.ok(request.instruction.includes('역할: '+role));
        assert.ok(request.context.includes(lesson.question));
        assert.ok(request.context.includes('기존 공지와 변경 메모'));
        assert.match(request.context, /별관 2층 교육실 B/);
        assert.match(request.context, /15:00은 조정안/);
        assert.ok(request.instruction.includes(originals.get(round ? interview : writing)!));
        assert.ok(!request.instruction.includes(originals.get(round ? writing : interview)!));
        for (const prior of rounds.slice(0,step)) {
          assert.ok((request.input+'\n'+request.context).includes(prior.reply), '이전 회신 전달 · '+prior.field);
          for (const line of prior.prompt.split('\n').filter(Boolean)) {
            assert.ok((request.input+'\n'+request.context).includes(line), '이전 질문과 확인 내용 전달 · '+prior.role);
          }
        }
        if (round) return {text:round.prompt};
        assert.ok(scenario.notice, '내용을 승인하기 전에 초안을 작성했습니다.');
        assert.match(request.input, /공지 작성 확인[^가-힣]+예/);
        assert.ok(request.context.includes('일반 공지 작성 지침'));
        assert.match(request.instruction, /시작 시각은 확인 중입니다/);
        return {text:scenario.notice};
      },
    };
    const run = {runId:'internal-training-change-notice', input:lesson.question};
    let result = await executeGraph(lesson.graph, run, services);
    for (const [index, round] of rounds.entries()) {
      assert.equal(result.status, 'waiting', result.error ?? result.status);
      assert.ok(result.wait);
      assert.ok(result.wait.prompt.includes(round.prompt));
      assert.equal(result.wait.kind, 'question');
      assert.deepEqual(result.wait.fields, [{name:round.field, required:true, ...(index<3 ? {multiline:true} : {})}]);
      assert.deepEqual(calls, rounds.slice(0,index+1).map(item => item.role));
      assert.deepEqual(completedRunFiles(lesson.graph, result.checkpoint), []);
      result = await executeGraph(lesson.graph, {...run, checkpoint:result.checkpoint,
        reply:{waitId:result.wait.id, value:JSON.stringify({[round.field]:round.reply})},
      }, services);
    }

    assert.equal(result.status, 'completed', result.error ?? result.status);
    const files = completedRunFiles(lesson.graph, result.checkpoint).map(file => [file.fileName, file.content]);
    if (scenario.notice) {
      assert.deepEqual(calls, [...rounds.map(round => round.role), '사내 공지 작성 담당']);
      assert.equal(result.output, scenario.notice);
      assert.deepEqual(files, [['사내-교육-변경-공지.md', scenario.notice]]);
    } else {
      assert.deepEqual(calls, rounds.map(round => round.role));
      assert.match(result.output, /공지/);
      assert.deepEqual(files, []);
    }
  });
}
