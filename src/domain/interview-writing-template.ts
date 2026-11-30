import {attachLessonSkill} from './lesson-skills';
import {Drawing} from './template-drawing';
import type {Lesson} from './types';

const question = '현장 인터뷰에서 첫 근무에 쓸 만한 소재를 골라 주세요. 제가 도입을 고르면 그 문장으로 시작하는 짧은 신입 안내문을 작성해 주세요.';
const notes = [
  '문구점 포장대에서 교대 근무자 두 명을 인터뷰한 메모입니다.',
  '지수(오전 근무) “교대할 때 수첩 맨 끝에 송장을 기다리는 주문 번호를 적어 둬요.”',
  '민호(오후 근무) “첫날엔 주황 바구니에 든 상자를 또 포장할 뻔했어요. 이미 포장은 끝났고 송장만 기다리는 상자였거든요.”',
  '지수 “주황 바구니에서 상자를 꺼내기 전에 수첩의 주문 번호와 상자 옆면의 번호를 맞춰 보세요.”',
].join('\n');
const audience = '문구점 포장대에서 처음 오후 근무를 맡은 직원입니다. 주문 번호가 무엇인지는 알지만, 교대 수첩과 주황 바구니의 쓰임은 아직 모릅니다.';
const guideFile = '신입-안내문.md';

function interviewWritingGraph() {
  const d = new Drawing('현장 인터뷰에서 근거가 있는 글감을 골라 두고, 학습자가 선택한 도입을 살려 신입 직원이 실제로 읽을 안내문을 작성합니다.');
  d.node('request', 'input.user_request', '신입 안내문 요청', 0, 1, {question});
  d.node('fragments', 'agent.delegate', '인터뷰 소재 정리 담당', 1, 1, {
    role:'인터뷰 소재 정리 담당',
    instruction:[
      '현장 인터뷰 메모와 예상 독자를 읽고 첫 근무에서 쓸 수 있는 장면, 표현, 행동을 각각 독립된 글감으로 모으세요. 누가 겪거나 말했는지 메모에 있는 근거를 곁에 적으세요. 따옴표 안의 직접 인용은 원문을 그대로 옮기세요.',
      '한국어 Markdown으로 임시 제목 한 줄과 글감들을 작성하고 글감 사이는 구분선으로 나누세요. 소재를 독자가 읽을 순서로 배열하는 일은 다음 담당자가 맡습니다. 소재의 원문은 다음 단계에서 인터뷰-소재.md로 보관합니다.',
    ].join('\n'),
  });
  d.node('fragment-file', 'file.create', '인터뷰 소재 보관', 2, 1, {fileName:'인터뷰-소재.md', format:'markdown'});
  d.node('openings', 'agent.delegate', '도입 후보 작성 담당', 3, 1, {
    role:'도입 후보 작성 담당',
    instruction:'전달받은 소재와 원문 메모, 예상 독자를 읽으세요. 하나는 인터뷰 속 장면으로, 다른 하나는 신입이 먼저 할 행동으로 시작하는 한국어 도입 후보 두 개를 쓰세요. 각 후보에 번호를 붙이고 실제 첫 문장과 그 문장 뒤에 이어질 내용을 보여 주세요. 독자가 번호를 고르거나 직접 첫 문장을 쓸 수 있게 물으면 다음 단계에서 회신을 받습니다.',
  });
  d.node('reply', 'input.form', '도입 고르기', 4, 1, {prompt:'{{input}}', fields:['선택한 도입']});
  d.node('materials', 'data.transform', '소재와 도입 선택 모으기', 5, 1, {operation:'text'});
  d.node('writer', 'agent.delegate', '신입 안내문 작성 담당', 6, 1, {
    role:'신입 안내문 작성 담당',
    instruction:[
      '학습자의 ‘선택한 도입’을 기준으로 시작하세요. 번호를 골랐으면 그 후보의 첫 문장을, 첫 문장을 직접 적었으면 그 문장을 제목 다음에 두세요. 독자가 처음 접하는 현장 용어는 처음 쓰는 문단에서 설명하세요.',
      '인터뷰 메모와 소재를 대조해 그 첫 문장에 이어질 행동과 이유를 짧은 문단으로 쓰세요. 메모에서 확인할 수 없는 세부 절차는 만들어 내지 마세요. 직접 인용할 때는 말한 사람과 원래 표현을 보존하세요.',
      '제목과 본문만 담은 한국어 Markdown 안내문을 반환하세요. 이어지는 파일 만들기 단계가 신입-안내문.md로 저장합니다.',
    ].join('\n'),
  });
  d.node('guide-file', 'file.create', '신입 안내문 파일 만들기', 7, 1, {fileName:guideFile, format:'markdown'});
  d.node('answer', 'output.answer', '신입 안내문 전달', 8, 1, {format:'markdown'});

  d.doc('notes', '현장 인터뷰 메모', notes, 1, 0, 'fragments');
  d.doc('audience', '예상 독자', audience, 3, 0, 'fragments');
  for (const role of ['openings', 'writer']) {
    d.edge('notes', role, 'reference', 'ref', 'context');
    d.edge('audience', role, 'reference', 'ref', 'context');
  }
  attachLessonSkill(d, 'writing-fragments', {title:'writing-fragments',
    example:'근무자의 일화, 인용, 확인 행동을 각각 독립된 소재로 모아 둡니다.'}, 1, 2, 'fragments');
  attachLessonSkill(d, 'writing-shape', {title:'writing-shape',
    example:'서로 다른 도입을 제시하고 학습자가 고른 첫 문장에서 출발해 문단을 엮습니다.'}, 5, 2, 'openings', 'writer');

  d.step('request', 'fragments');
  d.step('fragments', 'fragment-file');
  d.step('fragment-file', 'openings');
  d.step('openings', 'reply');
  d.data('fragments', 'materials');
  d.data('openings', 'materials');
  d.step('reply', 'materials');
  d.step('materials', 'writer');
  d.step('writer', 'guide-file');
  d.step('guide-file', 'answer');
  return d.graph;
}

export const interviewWritingTemplate: Lesson = {
  id:'interview-onboarding-guide', title:'현장 인터뷰로 신입 안내문 쓰기', topic:'업무 글쓰기', level:'중급',
  skillGuide:{bookId:'matt-pocock', title:'Matt Pocock의 Skill Atlas'},
  description:'포장대 근무자의 인터뷰에서 첫날에 필요한 글감을 모으고, 도입을 골라 신입 직원이 읽을 안내문을 만듭니다.',
  goal:'인터뷰 속 장면과 행동을 근거로 보관하고, 같은 메모에서 선택한 도입에 따라 안내문의 설명 순서를 구성합니다.',
  task:'도입 후보 두 개를 읽고 첫날 근무자에게 먼저 들려주고 싶은 문장을 고르세요. 안내문의 첫 문장과 행동 설명을 원래 메모에 대조하세요.',
  question,
  steps:[
    '‘내 사본으로 시작’을 누르고 ‘현장 인터뷰 메모’와 ‘예상 독자’를 읽으세요. 내 사례로 연습하려면 두 자료의 본문을 바꾸세요.',
    '‘시험 실행’에서 예시 질문을 보내세요. ‘도입 고르기’에 나타난 두 후보를 비교하고 ‘선택한 도입’에 번호나 직접 쓴 첫 문장을 입력한 뒤 ‘같은 실행 이어가기’를 누르세요.',
    '신입-안내문.md를 내려받아 첫 문장을 선택한 도입과 대조하세요. 독자가 다음에 할 행동을 어느 근무자의 말에서 가져왔는지 메모에서 찾아보세요. 새 대화에서 다른 도입을 골라 두 안내문의 문단 순서를 비교하세요.',
  ],
  skillSteps:['소재를 모으는 담당자에게 연결된 writing-fragments와 도입 후보·안내문 담당자에게 연결된 writing-shape의 역할을 비교하세요.'],
  checks:[
    '도입 후보에는 현장의 장면으로 시작하는 문장과 신입이 할 행동으로 시작하는 문장이 있고, 학습자가 회신할 때까지 안내문 작성이 기다립니다.',
    '화면과 신입-안내문.md의 첫 문장이 고른 도입과 일치하며, 이어지는 설명의 근거를 인터뷰 메모에서 찾을 수 있습니다.',
  ],
  sampleCase:{title:'포장대에서 보내는 첫 오후', expected:'교대 수첩과 주황 바구니에 관한 두 도입 후보를 보고 하나를 고르면, 선택한 첫 문장으로 시작하는 신입 안내문을 받습니다.'},
  example:'“교대 수첩에서 송장을 기다리는 주문 번호를 먼저 읽어 보세요.”로 시작했다면 다음 문단에서 주황 바구니에 어떤 상자가 있는지 설명하고 두 번호를 맞춰 보는 행동으로 이어갑니다.',
  examples:[],
  graph:interviewWritingGraph(),
};
