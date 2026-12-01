import { attachLessonSkill } from './lesson-skills';
import { Drawing } from './template-drawing';
import type { Lesson } from './types';

const title = '사내 교육 장소가 바뀌면 어떻게 다시 알릴까?';
const question = '이미 보낸 사내 교육 공지를 고치려고 합니다. 새 교육실은 확정됐고 시작 시각은 조정 중입니다. 누구에게 무엇을 알릴지 저와 확인한 뒤 변경 공지 초안을 작성해 주세요.';
const notes = [
  '이미 보낸 공지: 사내 업무 도구 교육은 금요일 14:00에 본관 3층 교육실 A에서 시작한다고 안내했습니다.',
  '운영팀 변경 메모: 새 장소는 별관 2층 교육실 B로 확정됐습니다. 15:00은 조정안으로 검토 중이며 새 시작 시각은 아직 확정되지 않았습니다.',
  '교육 운영 담당자가 공지를 받을 대상과 참석자가 지금 할 일을 확인합니다. 공지는 간결한 사내 안내 말투로 전달할 수 있도록 Markdown 초안으로 준비합니다.',
].join('\n');
const writingGuide = [
  'internal-comms의 examples/general-comms.md를 사내 일정 변경 실습에 적용한 안내입니다.',
  '쓰기 전에 공지를 읽을 사람, 공지 목적, 말투와 형식을 확인합니다. 앞선 문답과 학습자가 확인한 요약에서 이 정보를 읽습니다.',
  '가장 중요한 내용을 먼저 쓰고, 능동형의 짧고 명확한 문장을 사용합니다. 확인된 링크나 참조가 있으면 포함하고 사내 공지에 맞는 말투를 유지합니다.',
].join('\n');
const rounds = [
  {id: 'audience', title: '공지 대상 질문', field: '공지 대상', instruction: '첫 질문은 변경을 알릴 대상 한 가지에 집중하세요. 예를 들어 기존 공지를 받은 교육 신청자에게 보낼지 확인할 수 있습니다.'},
  {id: 'schedule', title: '시작 시각 확인 질문', field: '시작 시각 확인', instruction: '이미 확정된 장소는 활용하고, 시작 시각이 여전히 조정 중인지 또는 담당자가 새 시각을 확정했는지 한 가지만 물으세요. 검토안의 시각을 확정 사실로 제시하지 마세요.'},
  {id: 'action', title: '참석자가 할 일 질문', field: '참석자가 할 일', instruction: '대상과 시각에 관한 실제 답을 바탕으로, 참석자가 지금 무엇을 하면 되는지 한 가지만 물으세요. 시각이 미정이면 새 장소를 알리고 시각 확정 안내를 확인하는 행동을 제안할 수 있습니다.'},
] as const;
const confirmField = '공지 작성 확인';
const noticeFile = '사내-교육-변경-공지.md';

function noticeGraph() {
  const d = new Drawing('이미 보낸 사내 교육 공지의 변경 사항과 참석자에게 요청할 행동을 담당자와 확인하고, 사내 변경 공지 초안을 작성합니다.');
  d.node('request', 'input.user_request', '교육 변경 공지 요청', 0, 1, {question});
  let previous = 'request';
  for (const [index, round] of rounds.entries()) {
    const column = 1 + index * 3;
    const ask = round.id + '-question';
    const reply = round.id + '-reply';
    const transcript = round.id + '-transcript';
    d.node(ask, 'agent.delegate', round.title, column, 1, {
      role: round.title,
      instruction: [
        '교육 운영 담당자에게 공지를 작성하는 데 필요한 사항을 확인합니다. 기존 공지와 변경 메모, 실제로 받은 답변을 읽으세요.',
        round.instruction,
        '이미 답한 내용은 되풀이하지 말고, 필요한 결정이나 앞선 답에서 불명확한 점 한 가지만 확인하세요. 권장 답을 한 문장으로 제시하되 학습자의 답변으로 간주하지 마세요. 짧은 한국어 질문과 권장 답만 반환하면 작업실이 회신을 기다립니다.',
      ].join('\n'),
    });
    d.node(reply, 'input.form', round.field + ' 받기', column + 1, 1, {
      prompt: '{{input}}', fields: [{name: round.field, multiline: true}],
    });
    d.node(transcript, 'data.transform', round.field + ' 문답 모으기', column + 2, 1, {operation: 'text'});
    d.step(previous, ask);
    if (index > 0) {
      d.data('request', ask, 'question');
      d.data(previous, transcript);
    }
    d.step(ask, reply);
    d.data(ask, transcript);
    d.step(reply, transcript);
    previous = transcript;
  }

  d.node('confirm-brief', 'agent.delegate', '공지 의도 확인', 10, 1, {
    role: '공지 의도 확인',
    instruction: [
      '기존 공지, 변경 메모와 실제 문답을 대조하세요. 공지 대상, 공지 목적, 확정된 장소와 시각, 아직 확인할 사항, 참석자가 할 일, 말투와 형식을 짧게 정리하세요. 시각이 여전히 조정 중이라면 그대로 표시하고 검토안을 새 시각으로 적지 마세요.',
      '학습자의 답에 없는 행동·후속 안내 시각·연락처를 추가하지 마세요. “이 내용으로 공지 초안을 작성할까요?”라고 한 번만 묻고 동의하면 공지 작성 확인에 “예”를 입력하라고 안내하세요. 아직 공지 초안을 작성하지 마세요.',
    ].join('\n'),
  });
  d.node('confirm-reply', 'input.form', '공지 의도 확인 받기', 11, 1, {prompt: '{{input}}', fields: [confirmField]});
  d.node('confirmed', 'control.branch', '공지 초안 작성에 동의했나요?', 12, 1, {
    path: confirmField, operator: 'equals', expected: '예', yesLabel: '작성 동의', noLabel: '수정 필요',
  });
  d.node('revise', 'control.terminate', '공지 의도 수정 안내', 13, 2, {
    status: 'success', message: '공지에 반영할 내용을 고친 뒤 새 질문에 수정 사항을 포함해 주세요. 확인한 내용이 맞으면 공지 작성 확인에 “예”를 입력하세요.',
  });
  d.node('confirmed-brief', 'data.transform', '문답과 확인한 공지 의도 모으기', 13, 1, {operation: 'text'});
  d.node('writer', 'agent.delegate', '사내 공지 작성 담당', 14, 1, {
    role: '사내 공지 작성 담당',
    instruction: [
      '기존 공지와 변경 메모, 일반 공지 작성 지침, 담당자의 실제 회신과 확인한 공지 의도를 사용하세요. 일반 공지 작성 지침은 internal-comms가 참조하는 examples/general-comms.md의 실습용 안내입니다. 대상, 목적, 말투, 형식은 확인한 내용에 맞추세요.',
      '직원이 제목과 첫 문단에서 변경된 장소와 지금 할 일을 찾을 수 있게 쓰세요. 이미 받은 공지의 어떤 항목을 고치는지도 알아볼 수 있게 하세요. 시각을 확정했다고 명시한 회신이 있으면 확정 시각을 안내하고, 여전히 미정이면 “시작 시각은 확인 중입니다”라고 쓰세요. 미정일 때는 검토 중인 시각을 공지에 넣지 마세요.',
      '후속 안내 시점, 연락처, 링크와 추가 행동은 확인한 내용만 반영하세요. 담당자가 검토할 한국어 Markdown 초안의 제목과 본문만 반환하세요.',
    ].join('\n'),
  });
  d.node('file', 'file.create', '교육 변경 공지 파일 만들기', 15, 1, {fileName: noticeFile, format: 'markdown'});
  d.node('answer', 'output.answer', '교육 변경 공지 초안 전달', 16, 1, {format: 'markdown'});

  const interviewStages = [...rounds.map(({id}) => id + '-question'), 'confirm-brief'];
  d.doc('notes', '기존 공지와 변경 메모', notes, 1, 0, interviewStages[0]);
  for (const role of [...interviewStages.slice(1), 'writer']) d.edge('notes', role, 'reference', 'ref', 'context');
  d.doc('writing-guide', '일반 공지 작성 지침', writingGuide, 14, 0, 'writer');
  attachLessonSkill(d, 'interview-me', {
    title: 'interview-me', example: '공지 대상과 확정된 시작 시각, 참석자가 할 일을 한 번에 하나씩 묻고 작성할 내용에 동의를 받습니다.',
  }, 4, 0, ...interviewStages);
  attachLessonSkill(d, 'internal-comms', {
    title: 'internal-comms', example: '확인한 대상에게 새 장소와 참석자가 할 일을 먼저 알려 주는 사내 변경 공지 초안을 작성합니다.',
  }, 14, 2, 'writer');

  d.step(previous, 'confirm-brief');
  d.data('request', 'confirm-brief', 'question');
  d.step('confirm-brief', 'confirm-reply');
  d.step('confirm-reply', 'confirmed');
  d.order('confirmed', 'revise', 'no');
  d.order('confirmed', 'confirmed-brief', 'yes');
  d.data(previous, 'confirmed-brief');
  d.data('confirm-brief', 'confirmed-brief');
  d.data('confirm-reply', 'confirmed-brief');
  d.step('confirmed-brief', 'writer');
  d.data('request', 'writer', 'question');
  d.step('writer', 'file');
  d.step('file', 'answer');
  return d.graph;
}

export const internalTrainingChangeNoticeTemplate: Lesson = {
  id: 'internal-training-change-notice', title, topic: '업무 글쓰기', level: '고급',
  description: '이미 안내한 사내 교육의 강의실이 바뀌었습니다. 대상, 시작 시각, 참석자가 할 일을 확인해 사내 변경 공지 초안을 작성합니다.',
  goal: '확정된 변경 사항과 확인 중인 내용을 구별하고, 참석자가 바로 할 수 있는 일을 공지 앞부분에 넣습니다.',
  task: '교육 운영 담당자 역할로 질문에 답하세요. 확인한 내용을 바탕으로 작성된 공지에서 새 장소와 참석자가 할 일을 찾을 수 있는지 확인하세요.',
  question,
  steps: [
    '‘내 사본으로 시작 → 시험 실행 → 질문 실행’을 누르세요. ‘기존 공지와 변경 메모’에서 옛 장소, 확정된 새 장소와 조정 중인 시작 시각을 읽으세요.',
    '각 질문에 답하고 ‘같은 실행 이어가기’를 누르세요. 기본 사례에서는 “기존 공지를 받은 교육 신청자”, “시작 시각은 아직 미정입니다”, “새 장소를 메모하고 시작 시각 확정 안내를 확인해 주세요”라고 답할 수 있습니다.',
    '요약이 맞으면 ‘공지 작성 확인’에 “예”를 입력하고 ‘같은 실행 이어가기’를 누르세요. 사내-교육-변경-공지.md에서 확정된 새 장소, 참석자가 할 일, 시작 시각의 상태를 확인하세요.',
    '다른 새 질문에서 “15시에 시작하기로 확정했습니다”라고 답하고 공지를 다시 작성해 첫 결과와 비교하세요.',
  ],
  skillSteps: ['질문과 확인 단계에 연결된 interview-me와 사내 공지 작성 담당에 연결된 internal-comms를 열어, 앞에서 확인한 내용이 초안에 어떻게 이어지는지 확인하세요.'],
  checks: [
    '대상, 시간, 행동을 하나씩 묻고, 정리된 공지 내용을 학습자가 확인하면 문서를 작성합니다.',
    '화면과 다운로드 파일에 같은 공지가 표시됩니다. 새 장소와 참석자가 할 일을 앞부분에서 읽을 수 있고, 시작 시각은 실제 회신에 따라 확인 중 또는 확정 시각으로 표시됩니다.',
  ],
  sampleCase: {title: '강의실은 바뀌었고 시작 시각은 미정', expected: '새 장소인 별관 2층 교육실 B와 참석자가 할 일을 먼저 안내합니다. 시작 시각은 확인 중으로 표시합니다.'},
  example: '“금요일 사내 교육 장소가 별관 2층 교육실 B로 변경됐습니다. 새 장소를 메모하고 시작 시각 확정 안내를 확인해 주세요. 시작 시각은 확인 중입니다.”',
  examples: [],
  graph: noticeGraph(),
};
