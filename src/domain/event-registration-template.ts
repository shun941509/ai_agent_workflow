import { attachLessonSkill } from './lesson-skills';
import { Drawing } from './template-drawing';
import type { Lesson } from './types';

const question = '저는 도서관 행사 접수 담당자입니다. 정원 20명의 토요 책 만들기 수업에 21번째 신청이 들어왔습니다. 이 신청자에게 안내하기 전에, 제가 아는 내용을 확인하고 행사 운영팀이 정해야 할 사항을 질문지로 만들어 주세요.';
const fileName = '운영팀-질문지.md';

function registrationGraph() {
  const d = new Drawing('행사 접수 담당자에게 현재 아는 내용을 확인하고, 운영팀의 결정이 필요한 사항을 질문지로 작성합니다.');
  d.node('request', 'input.user_request', '행사 접수 상황', 0, 1, { question });
  d.node('interviewer', 'agent.delegate', '접수 기준 확인 담당', 1, 1, {
    role: '접수 기준 확인 담당',
    instruction: '실제 요청에 적힌 행사, 신청 상황과 결정할 일을 읽고, 접수 담당자가 이미 아는 것과 운영팀에 확인해야 할 것을 가를 질문 하나를 하세요. 정원 초과 사례라면 대기 접수를 받기로 했는지부터 확인하세요. 요청에 답이 있으면 그다음 미정인 기준을 물으세요. 사용자가 답할 수 있도록 질문을 남기세요.',
  });
  d.node('reply', 'input.form', '접수 담당자에게 확인하기', 2, 1, {
    prompt: '{{input}}', fields: ['접수 담당자 답변'],
  });
  d.node('exchange', 'data.transform', '확인 질문과 답변 모으기', 3, 1, { operation: 'text' });
  d.node('writer', 'agent.delegate', '운영팀 질문지 작성 담당', 4, 1, {
    role: '운영팀 질문지 작성 담당',
    instruction: [
      '처음 요청에 적힌 행사·신청 상황, 확인 질문, 실제 접수 담당자의 답변을 읽으세요. 요청과 답변에서 확인된 기준은 배경에 적으세요. 질문에 제시된 보기는 담당자가 확인한 사실로 취급하지 마세요.',
      '행사 운영팀이 앞선 대화를 읽지 않아도 답할 수 있도록 보내는 사람, 묻는 이유, 답변을 어디에 쓸지를 밝히세요. 운영팀의 결정이 필요한 사항부터 한 문항에 한 가지씩 묻고 문항마다 빈 답변란을 두세요. 미정인 규칙은 열린 질문으로 남기세요. 답변으로 모든 사항이 해결됐다면 확인된 내용과 추가 질문이 없음을 적으세요.',
      '한국어 Markdown 질문지 본문을 반환하세요. 이어지는 파일 만들기 단계가 이 본문을 저장합니다.',
    ].join('\n'),
  });
  d.node('file', 'file.create', '운영팀 질문지 만들기', 5, 1, { fileName, format: 'markdown' });
  d.node('answer', 'output.answer', '운영팀 질문지 전달', 6, 1);
  attachLessonSkill(d, 'grilling', {
    title: 'grilling', example: '대기 접수 여부가 이미 결정됐는지 접수 담당자에게 물어봅니다.',
  }, 1, 2, 'interviewer');
  attachLessonSkill(d, 'to-questionnaire', {
    title: 'to-questionnaire', example: '접수 담당자가 확인한 규칙을 배경에 적고 운영팀이 아직 정해야 하는 내용을 질문으로 남깁니다.',
  }, 4, 2, 'writer');
  d.step('request', 'interviewer');
  d.step('interviewer', 'reply');
  d.data('interviewer', 'exchange');
  d.step('reply', 'exchange');
  d.step('exchange', 'writer');
  d.data('request', 'writer', 'question');
  d.step('writer', 'file');
  d.step('file', 'answer');
  return d.graph;
}

export const eventRegistrationTemplate: Lesson = {
  id: 'event-registration-questions', title: '행사 신청이 정원을 넘으면 어떻게 할까?', topic: '도서관', level: '중급',
  description: '정원 20명인 수업에 21번째 신청이 들어왔습니다. 접수 담당자가 확인한 규칙과 운영팀에 물을 내용을 나눠 질문지를 만듭니다.',
  goal: '담당자가 이미 답한 내용은 배경에 남기고, 아직 결정할 일만 운영팀에 묻습니다.',
  skillGuide: { bookId: 'matt-pocock', title: 'Matt Pocock의 Skill Atlas' },
  task: '대기 신청을 받기로 했는지 답하세요. 답변을 바꿨을 때 운영팀이 결정할 첫 질문도 달라지는지 비교하세요.',
  question,
  steps: [
    '‘내 사본으로 시작’에서 ‘시험 실행’을 여세요. ‘Agent에게 보낼 질문’에 있는 도서관 사례를 사용하거나 직접 맡은 행사와 신청 상황을 적고 ‘질문 실행’을 누르세요.',
    '확인 질문이 나오면 ‘접수 담당자 답변’에 이미 정한 규칙과 아직 모르는 점을 적으세요. 예를 들어 “대기 접수는 받습니다. 취소 자리를 누구에게 먼저 줄지는 미정입니다.”라고 답하고 ‘같은 실행 이어가기’를 누르세요.',
    '운영팀-질문지.md를 내려받아 화면에서 본 질문지와 대조하세요. 새 대화에서 같은 행사를 다시 실행하고 “대기 접수를 받을지부터 미정입니다.”라고 답해 첫 문항을 비교하세요.',
  ],
  skillSteps: ['‘접수 기준 확인 담당’의 grilling과 ‘운영팀 질문지 작성 담당’의 to-questionnaire를 열어, 접수 담당자에게 한 질문과 운영팀에 보낼 문항이 어떻게 다른지 살펴보세요.'],
  checks: [
    '접수 담당자가 답변하기 전에는 운영팀 질문지를 작성하지 않고 기다립니다.',
    '대기 접수를 받기로 했다는 답은 질문지의 배경에 들어갑니다. 대기 접수 여부도 미정이라고 답하면 운영팀이 답할 문항으로 남습니다.',
    '최종 화면과 운영팀-질문지.md에 같은 질문과 답변란이 담깁니다.',
  ],
  sampleCase: { title: '책 만들기 수업의 21번째 신청', expected: '대기 접수는 확정이고 취소 자리 배정 순서는 미정이라고 답하면, 운영팀에는 취소 자리를 어떤 순서로 배정할지 묻습니다.' },
  example: '접수 담당자가 “대기 신청은 받기로 했습니다”라고 확인하면, 질문지에서 그 규칙을 읽은 운영팀은 “취소 자리가 생기면 대기자 중 누구에게 먼저 연락할까요?”에 답할 수 있습니다.',
  examples: [],
  graph: registrationGraph(),
};
