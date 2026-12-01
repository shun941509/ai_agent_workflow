import { attachLessonSkill } from './lesson-skills';
import { Drawing } from './template-drawing';
import type { Lesson } from './types';

const title = '구매 결재가 끝나면 예산도 확보된 걸까?';
const question = '같은 예산에서 결재가 끝난 두 구매 요청 중 한 건만 처리할 수 있습니다. 예산 확보를 어느 시스템이 확정할지 정하고 API 계약서와 설계 결정 기록을 작성해 주세요.';
const ownerField = '예산 확보를 확정할 시스템';
const reasonField = '선택 이유와 감수할 점';
const budgetSystem = '예산 시스템';
const purchaseSystem = '구매 시스템';
const contractFile = '예산-확보-API-계약서.md';
const decisionFile = '예산-확보-결정-기록.md';
const caseNotes = [
  '구매 시스템은 구매 요청과 결재 내역을 관리합니다. 예산 시스템은 부서별 배정 예산과 잔액을 관리하며 여러 부서의 구매가 같은 예산 항목을 사용할 수 있습니다.',
  '남은 예산은 100,000원입니다. 결재가 끝난 요청 A와 B가 각각 70,000원을 확보하려고 동시에 들어옵니다. 둘 다 유효하고 다른 잔액 변경은 없습니다.',
  '예산을 확보한 요청의 응답이 유실되어 같은 요청이 다시 올 수 있습니다. 구매 화면은 결재 상태와 별도로 예산 확보 결과를 표시해야 합니다.',
  '구매 시스템과 예산 시스템 가운데 한 곳이 예산 확보를 확정합니다. 다른 시스템은 그 결과를 전달받습니다. 확정 권한을 어느 쪽에 둘지는 실습자가 정합니다.',
].join('\n');

function purchaseBudgetGraph() {
  const d = new Drawing('구매 결재와 예산 확보를 구분하고, 두 시스템 간 예산 확보 API 계약서와 확정 권한에 관한 설계 결정 기록을 작성합니다.');
  d.node('request', 'input.user_request', '구매·예산 설계 요청', 0, 1, {question});
  d.node('owner', 'input.form', '예산 확보를 확정할 시스템 정하기', 1, 1, {
    prompt: '결재가 끝난 두 요청이 각각 70,000원을 요청했고 잔액은 100,000원입니다. 확정할 시스템에 ‘예산 시스템’ 또는 ‘구매 시스템’ 중 하나를 그대로 입력하세요. 그 시스템을 고른 이유와 선택에 따른 제약도 적으세요.',
    fields: [ownerField, {name: reasonField, multiline: true}],
  });
  d.node('budget-owner', 'control.branch', '예산 시스템을 선택했나요?', 2, 1, {
    path: ownerField, operator: 'equals', expected: budgetSystem, yesLabel: budgetSystem, noLabel: '다른 답변 확인',
  });
  d.node('purchase-owner', 'control.branch', '구매 시스템을 선택했나요?', 3, 2, {
    path: ownerField, operator: 'equals', expected: purchaseSystem, yesLabel: purchaseSystem, noLabel: '선택 다시 확인',
  });
  d.node('undecided', 'control.terminate', '확정 권한 선택 안내', 4, 2, {
    status: 'success',
    message: '예산 확보를 확정할 시스템이 정해지면 새 질문을 실행해 주세요. 양식에 ‘예산 시스템’ 또는 ‘구매 시스템’ 중 하나와 선택 이유를 입력하면 두 문서를 만들 수 있습니다.',
  });
  d.node('contract', 'agent.delegate', 'API 계약 설계 담당', 4, 1, {
    role: 'API 계약 설계 담당',
    instruction: [
      '원래 요청, 구매·예산 사례, 실습자가 확정한 시스템과 선택 이유를 읽고 한국어 Markdown API 계약서를 작성하세요. 선택한 시스템이 예산 확보를 확정하고 다른 시스템은 결과를 받아 표시하도록 책임과 요청·응답 방향을 명시하세요. 실제 시스템에 연결하거나 구현하지 않고 사례의 기대 동작을 설계합니다.',
      '요청 식별자, 예산 항목, 금액과 같은 필수 입력과 유효성 검사를 정하세요. 확보 성공, 예산 부족, 결재 미완료, 일시 오류의 응답을 구별하고 구매 화면에 보여 줄 결재 상태와 예산 확보 상태를 설명하세요.',
      '두 요청이 같은 잔액으로 동시에 들어오면 한 건만 확보하고 다른 한 건은 예산 부족으로 처리하게 하세요. 도착 순서가 주어지지 않으면 승자를 가정하지 마세요. 확정과 잔액 차감이 한 번에 반영되어 남는 잔액이 30,000원인 예를 넣으세요.',
      '응답이 유실된 뒤 같은 요청을 재시도하면 최초 결과를 돌려주고 추가 차감이 없어야 합니다. 같은 요청 식별자로 금액 등 의미 있는 입력이 달라졌을 때와 일시 오류로 결과가 아직 확정되지 않았을 때의 동작도 명시하세요.',
      '제목, 시스템 경계, 요청과 응답, 동시 요청과 재시도 예시가 담긴 한국어 Markdown 문서 본문만 반환하세요.',
    ].join('\n'),
  });
  d.node('handoff', 'data.transform', '선택 이유와 API 계약서 모으기', 5, 1, {operation: 'text'});
  d.node('decision', 'agent.delegate', '설계 결정 기록 담당', 6, 1, {
    role: '설계 결정 기록 담당',
    instruction: [
      '원래 요청, 구매·예산 사례, 실습자의 선택과 이유, 앞 단계의 API 계약서를 읽으세요. 실습자가 선택한 시스템에 예산 확보를 확정할 권한을 두는 설계 결정을 한국어 Markdown ADR로 기록하세요.',
      '맥락, 결정, 고려한 두 대안, 결과를 적으세요. 두 대안을 같은 기준으로 비교하고 선택 이유와 감수할 점에는 실습자의 실제 설명을 반영하세요. 예산 중복 확보를 막으려면 무엇을 한곳에서 처리해야 하는지, 다른 시스템이 확정 결과를 어떻게 받아야 하는지 계약서와 맞춰 설명하세요.',
      '확정한 선택을 변경하지 마세요. 입력에 없는 조직 정책과 구현·검증 결과는 가정하지 마세요. 계약서에 선택과 다른 내용이 있으면 확인할 항목으로 표시하세요. 제목부터 시작하는 Markdown 문서 본문만 반환하세요.',
    ].join('\n'),
  });
  d.node('contract-file', 'file.create', 'API 계약서 파일 만들기', 7, 0, {fileName: contractFile, format: 'markdown'});
  d.node('decision-file', 'file.create', '설계 결정 기록 파일 만들기', 7, 1, {fileName: decisionFile, format: 'markdown'});
  d.node('contract-answer', 'output.answer', 'API 계약서 전달', 8, 0, {format: 'markdown'});
  d.node('decision-answer', 'output.answer', '설계 결정 기록 전달', 8, 1, {format: 'markdown'});

  d.doc('case', '구매·예산 사례', caseNotes, 5, 0, 'contract');
  d.edge('case', 'decision', 'reference', 'ref', 'context');
  attachLessonSkill(d, 'api-and-interface-design', {
    title: 'api-and-interface-design',
    example: '동시에 들어온 구매 요청과 응답을 받지 못해 다시 보낸 요청에 각각 어떤 결과를 돌려줄지 계약서에 정의합니다.',
  }, 4, 0, 'contract');
  attachLessonSkill(d, 'documentation-and-adrs', {
    title: 'documentation-and-adrs',
    example: '예산 확보를 확정할 시스템과 다른 대안을 비교하고, 실습자가 선택한 이유와 감수할 점을 기록합니다.',
  }, 6, 2, 'decision');

  d.step('request', 'owner');
  d.step('owner', 'budget-owner');
  d.order('budget-owner', 'purchase-owner', 'no');
  d.data('owner', 'purchase-owner');
  d.order('purchase-owner', 'undecided', 'no');
  d.order('budget-owner', 'contract', 'yes');
  d.order('purchase-owner', 'contract', 'yes');
  d.data('owner', 'contract');
  d.data('owner', 'handoff');
  d.step('contract', 'handoff');
  d.step('handoff', 'decision');
  d.order('decision', 'contract-file');
  d.data('contract', 'contract-file');
  d.step('decision', 'decision-file');
  d.step('contract-file', 'contract-answer');
  d.step('decision-file', 'decision-answer');
  return d.graph;
}

export const purchaseBudgetReservationTemplate: Lesson = {
  id: 'purchase-budget-reservation', title, topic: '소프트웨어 개발', level: '고급',
  description: '예산 10만 원에 결재된 요청 두 건이 각각 7만 원을 요청합니다. 어느 시스템이 예산 확보를 확정할지 정하고 API 계약서와 설계 결정 기록을 만듭니다.',
  goal: '결재 상태와 예산 확보 결과를 구별하고, 동시 요청과 재시도에도 같은 예산을 두 번 확보하지 않도록 설계합니다.',
  task: '예산 확보를 확정할 시스템 한 곳을 고르고 이유와 감수할 점을 적으세요. 그 선택이 API 계약서와 설계 결정 기록에 어떻게 반영되는지 비교하세요.',
  question,
  steps: [
    '‘내 사본으로 시작 → 시험 실행 → 질문 실행’을 누르세요. 결재가 끝난 요청 두 건과 남은 예산은 ‘구매·예산 사례’에서 확인할 수 있습니다.',
    '‘예산 확보를 확정할 시스템’에 ‘예산 시스템’ 또는 ‘구매 시스템’을 그대로 입력하세요. ‘선택 이유와 감수할 점’에 “여러 부서가 잔액을 함께 쓰므로 예산 시스템이 한곳에서 확정합니다. 예산 시스템에 연결할 수 없을 때는 구매를 보류해야 합니다.”처럼 적고 ‘같은 실행 이어가기’를 누르세요.',
    '예산-확보-API-계약서.md와 예산-확보-결정-기록.md를 내려받으세요. 계약서의 성공·예산 부족·재시도 예시를 읽고, 두 문서에 같은 시스템이 명시됐는지 대조하세요.',
  ],
  skillSteps: ['‘API 계약 설계 담당’과 ‘설계 결정 기록 담당’의 적용 Skill을 열어, 앞 담당이 정한 요청과 응답이 뒤 담당의 결정 기록에 어떻게 이어지는지 확인하세요.'],
  checks: [
    'API 계약서에서 결재 완료와 예산 확보 상태를 구별합니다. 동시 요청 중 한 건만 확보하고, 같은 요청을 다시 보내도 추가 차감 없이 최초 결과를 돌려줍니다.',
    '설계 결정 기록에는 실습자가 고른 시스템과 선택 이유, 다른 대안, 감수할 점이 담깁니다. 계약서와 결정 기록은 확정 권한을 같은 시스템에 둡니다.',
  ],
  sampleCase: {title: '결재된 7만 원짜리 구매 요청 두 건', expected: '요청 한 건만 예산을 확보하고 다른 한 건은 예산 부족으로 처리합니다. 성공 요청을 다시 보내도 잔액은 3만 원입니다.'},
  example: '예산 시스템을 선택했다면 API 계약서는 예산 시스템이 확보 결과를 확정하고 구매 시스템이 그 결과를 표시하도록 정의할 수 있습니다. 결정 기록에는 잔액을 한곳에서 관리할 수 있는 이점과 예산 시스템 장애 시 구매를 보류해야 하는 제약을 남깁니다.',
  examples: [],
  graph: purchaseBudgetGraph(),
};
