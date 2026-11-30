import assert from 'node:assert/strict';
import test from 'node:test';
import { eventRegistrationTemplate as lesson } from '../src/domain/event-registration-template';
import { validateGraph } from '../src/domain/graph';
import { executeGraph, type EngineServices } from '../src/engine';
import { completedRunFiles } from '../src/engine/legacy-files';
import { scopeModel } from './scope-fixture';
import { grillingSource, originalSkill, questionnaireSource } from './web-design-skill-fixture';

const waitingListQuestion = '정원을 넘긴 신청을 대기 명단에 받기로 했나요?';
const cases = [
  {
    title: '대기 접수를 이미 결정한 도서관',
    input: lesson.question,
    question: waitingListQuestion,
    reply: '대기 접수는 받기로 했습니다. 취소 자리 배정 순서는 아직 정하지 않았습니다.',
    openQuestion: '취소 자리가 생기면 대기자 중 누구에게 먼저 연락할까요?',
  },
  {
    title: '대기 접수 여부부터 미정인 도서관',
    input: lesson.question,
    question: waitingListQuestion,
    reply: '대기 접수를 받을지부터 운영팀 확인이 필요합니다.',
    openQuestion: '정원 밖의 신청자를 대기 명단에 받을까요?',
  },
  {
    title: '직접 입력한 행사와 회신',
    input: '미술관 도슨트입니다. 야간 해설은 정원 8명인데 예약 없이 온 관람객이 있습니다. 현장 입장 규칙을 운영팀에 묻고 싶습니다.',
    question: '예약자가 오지 않으면 현장 입장이 가능한가요?',
    reply: '빈자리가 있으면 현장 입장은 가능합니다. 입장 마감 시각은 아직 모릅니다.',
    openQuestion: '현장 입장은 몇 시에 마감하나요?',
  },
];

for (const scenario of cases) {
  test('접수 담당자에게 묻고 실제 답변으로 운영팀 질문지를 만든다 · ' + scenario.title, async () => {
    assert.deepEqual(validateGraph(lesson.graph), []);
    const calls: string[] = [];
    const questionnaire = [
      '# 운영팀 질문지', '', scenario.reply, '', '## 운영팀이 정할 사항', scenario.openQuestion, '', '답변:',
    ].join('\n');
    const services: EngineServices = {
      scopeModel, asset: originalSkill,
      tool: async name => { throw Error('예기치 않은 도구 호출 ' + name); },
      model: async request => {
        if (request.instruction.includes('역할: 접수 기준 확인 담당')) {
          calls.push('interviewer');
          assert.equal(request.input, scenario.input);
          assert.ok(request.instruction.includes(grillingSource));
          assert.ok(!request.instruction.includes(questionnaireSource));
          return { text: scenario.question };
        }
        calls.push('writer');
        assert.ok(request.instruction.includes('역할: 운영팀 질문지 작성 담당'));
        assert.ok(request.instruction.includes(questionnaireSource));
        assert.ok(!request.instruction.includes(grillingSource));
        assert.ok(request.context.includes(scenario.input));
        assert.ok(request.input.includes(scenario.question));
        assert.ok(request.input.includes(scenario.reply));
        if (scenario.input !== lesson.question) assert.ok(!request.context.includes(lesson.question));
        return { text: questionnaire };
      },
    };
    const run = { runId: 'event-questions', input: scenario.input };
    const waiting = await executeGraph(lesson.graph, run, services);
    assert.equal(waiting.status, 'waiting', waiting.error ?? waiting.status);
    assert.deepEqual(calls, ['interviewer']);
    assert.ok(waiting.wait);
    assert.equal(waiting.wait.prompt, scenario.question);
    assert.deepEqual(waiting.wait.fields, [{ name: '접수 담당자 답변', required: true }]);
    assert.deepEqual(completedRunFiles(lesson.graph, waiting.checkpoint), []);

    const finished = await executeGraph(lesson.graph, {
      ...run, checkpoint: waiting.checkpoint,
      reply: { waitId: waiting.wait.id, value: JSON.stringify({ '접수 담당자 답변': scenario.reply }) },
    }, services);
    assert.equal(finished.status, 'completed', finished.error ?? finished.status);
    assert.deepEqual(calls, ['interviewer', 'writer']);
    assert.equal(finished.output, questionnaire);
    assert.deepEqual(completedRunFiles(lesson.graph, finished.checkpoint).map(file => [file.fileName, file.content]),
      [['운영팀-질문지.md', questionnaire]]);
  });
}
