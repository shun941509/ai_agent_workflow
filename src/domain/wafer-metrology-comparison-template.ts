import { attachLessonSkill } from './lesson-skills';
import { Drawing } from './template-drawing';
import type { Lesson } from './types';
import { waferCheckSamplesCsv, waferMeasurementsCsv } from './wafer-metrology-evidence';

const title = '같은 웨이퍼인데 계측기마다 값이 다르면 무엇부터 확인할까?';
const question = '같은 웨이퍼의 X 방향 오버레이를 장비 A와 B에서 반복 측정했습니다. 장비 간 차이와 점검용 시편 결과를 대조해 무엇부터 다시 확인할지 정리해 주세요.';
const caseInstructions = [
  '이 실습에서 오버레이는 웨이퍼 층 사이의 위치 차이를 뜻합니다. X 방향의 부호 있는 값과 단위 nm를 사용합니다. 두 CSV의 수치와 점검 범위는 실습용입니다.',
  '웨이퍼 비교에서는 LOT, 웨이퍼, 지점, 축, 레시피가 같은 기록을 묶고, 장비별 반복 평균의 차이를 B−A로 읽습니다. 같은 장비의 반복 범위는 그 묶음에서 최댓값과 최솟값의 차이입니다.',
  '점검용 시편은 장비가 평소와 다르게 측정하는지 살피는 데 씁니다. 한 장비의 이번 측정값을 그 장비의 과거 기준값과 비교합니다. 시편의 점검 범위와 생산 웨이퍼의 제품 판정 기준은 서로 다른 기준입니다.',
  '사례 A와 B는 같은 웨이퍼 CSV를 사용합니다. A에서는 장비 B의 점검용 시편 결과도 평소 범위를 벗어납니다. B에서는 두 장비의 점검용 시편 결과가 각각 평소 범위에 있습니다.',
  '참고: NIST/SEMATECH 장비 비교 https://itl.nist.gov/div898/handbook/mpc/section4/mpc41.htm 및 점검 표준 https://itl.nist.gov/div898/handbook/mpc/section1/mpc12.htm',
].join('\n');
const stages = [
  {
    id: 'modeler', role: '측정 조건 정리 담당', skill: 'domain-modeling',
    example: '같은 장비 내 반복 범위, 장비 간 평균 차이, 점검용 시편의 과거 대비 차이를 구별합니다.',
    instruction: '계산 결과와 실습 기준을 읽고 비교 단위, 장비 간 차이, 장비별 반복 범위, 점검용 시편의 뜻을 짧게 정의하세요. 짝이 없거나 조건이 달라 제외된 행은 사유를 설명하세요. 범위의 목적을 섞지 말고 한국어 메모로 반환하세요.',
  },
  {
    id: 'diagnose', role: '계측 차이 분석 담당', skill: 'debugging-and-error-recovery',
    example: '같은 웨이퍼에서 보인 차이에 점검용 시편 결과를 더해 다음에 확인할 조건을 좁힙니다.',
    instruction: '일치하는 지점의 B−A, 장비별 반복 범위, 점검용 시편의 장비별 과거 대비 차이를 읽으세요. 실제 CSV가 뒷받침하는 관찰, 가능한 설명, 먼저 할 확인을 구분하세요. 결과의 priorityLabel을 먼저 확인할 항목으로 제시하고, 학습자의 선택이 다르면 관찰 근거를 들어 차이를 설명하세요. 장비 고장, 교정 오류, 웨이퍼 공정 이상은 검증할 가능성으로만 적으세요.',
  },
  {
    id: 'records', role: '측정 기록 설계 담당', skill: 'observability-and-instrumentation',
    example: '재측정 때 두 장비의 기록을 대조할 수 있도록 장비 ID와 측정 조건을 연결합니다.',
    instruction: '이번 기록에 있는 식별 정보와 추가로 확보할 값을 구분하세요. 다음 측정에서 원본 행을 찾을 수 있도록 LOT·웨이퍼·지점·축·레시피 버전·장비·반복 번호를 지정하세요. 필요하면 측정 시각, 작업자, 측정 순서, 점검 이력도 각각 어떤 가설을 확인하는 데 쓸지 적으세요. 값이 주어지지 않은 기록은 확보할 항목으로만 남기세요.',
  },
  {
    id: 'planner', role: '재측정 계획 담당', skill: 'planning-and-task-breakdown',
    example: '재측정 전에 확보할 조건과 점검 순서, 각 단계에서 확인할 결과를 계획에 담습니다.',
    instruction: '비교 결과, 먼저 확인할 항목, 필요한 기록을 바탕으로 교대 중 실행할 재측정 계획 초안을 쓰세요. priorityLabel을 첫 확인 항목으로 두고 각 단계의 담당 역할, 선행 조건, 남길 기록, 확인 기준을 작성하세요. 현재 관찰과 예정된 조치를 구별하고, 계획을 실행한 것처럼 결과를 쓰지 마세요. 한국어 Markdown으로 반환하세요.',
  },
  {
    id: 'verify', role: '원본 대조 검증 담당', skill: 'verification-before-completion',
    example: 'CSV의 유효한 지점, 반복 평균, 점검용 시편의 편차를 초안에 적힌 주장과 대조합니다.',
    instruction: '두 원본 CSV와 선택한 사례, 작업실 계산값을 계획 초안에 대조하세요. 비교 가능한 지점 수, 제외 사유, B−A의 부호와 단위, 각 장비의 점검용 시편 기준 대비 차이를 확인하세요. 원자료와 다른 숫자나 원인 단정을 바로잡고 확인이 부족한 항목을 표시하세요. 첫 확인 항목과 담당자, 순서, 확인 기준을 포함한 전체 재측정 계획에 ‘원본 대조 결과’ 절을 붙여 한국어 Markdown 본문만 반환하세요.',
  },
  {
    id: 'handoff', role: '교대 인계 작성 담당', skill: 'internal-comms',
    example: '다음 근무조가 다시 측정할 위치와 조건을 찾을 수 있도록 관찰 결과와 확인할 일을 인계합니다.',
    instruction: '검증을 거친 재측정 계획과 계산 결과를 읽고 다음 교대의 계측 담당자가 바로 쓸 인계서를 작성하세요. 일반 사내 공지의 원칙에 따라 첫 문단에 선택 사례와 먼저 확인할 항목, 누가 무엇을 남겨야 하는지 적으세요. 이어서 확인된 관찰, 비교에서 제외된 지점과 아직 검증할 원인 후보를 적으세요. 외부 전송이나 장비 조치를 수행한 것으로 기록하지 말고 한국어 Markdown 본문만 반환하세요.',
  },
] as const;

function metrologyGraph() {
  const d = new Drawing('웨이퍼 오버레이 반복 측정값과 장비 점검용 시편을 CSV로 대조해 재측정 우선순위, 계획과 교대 인계서를 작성합니다.');
  d.node('request', 'input.user_request', '웨이퍼 계측 차이 확인 요청', 0, 1, {question});
  d.node('case', 'input.form', '실습 사례와 첫 확인 항목 고르기', 1, 1, {
    prompt: '웨이퍼의 같은 지점을 장비 A와 B에서 측정했습니다. 사례 A는 장비 B의 점검용 시편도 평소 범위를 벗어난 경우입니다. 사례 B는 두 장비의 점검용 시편이 각각 평소 범위 안인 경우입니다. 실습 사례에 A 또는 B를 입력하고, 먼저 확인할 항목과 이유를 적으세요.',
    fields: ['실습 사례', {name: '먼저 확인할 항목', multiline: true}],
  });
  d.node('compare', 'data.validate', '같은 조건의 반복 측정과 점검값 비교', 2, 1, {
    metrologyRule: 'compare', requiredFields: ['실습 사례', '먼저 확인할 항목'],
    types: {'실습 사례': 'string', '먼저 확인할 항목': 'string'},
  });
  d.node('measurements', 'resource.context', '웨이퍼 반복 측정 CSV', 1, 0, {version: '1', content: waferMeasurementsCsv});
  d.node('checks', 'resource.context', '점검용 시편 CSV', 2, 0, {version: '1', content: waferCheckSamplesCsv});
  d.step('request', 'case');
  d.step('case', 'compare');
  d.data('measurements', 'compare', 'measurements');
  d.data('checks', 'compare', 'checks');
  d.doc('method', '실습의 계측 비교 기준', caseInstructions, 3, 0, 'modeler');
  d.doc('handoff-guide', '교대 인계 작성 지침', 'internal-comms의 일반 공지 지침을 참고해, 다음 근무조를 대상으로 가장 중요한 행동을 먼저 적고 출처와 단위를 밝혀 주세요. 짧은 능동형 문장을 사용하세요.', 13, 0, 'handoff');

  let previous = 'compare';
  for (const [index, stage] of stages.entries()) {
    const column = 3 + index * 2;
    d.node(stage.id, 'agent.delegate', stage.role, column, 1, {
      role: stage.role,
      instruction: stage.instruction + '\n작업실의 실습 자료와 앞 단계가 전달한 결과를 사용하세요. 질문이나 명령 실행은 별도 단계에서 처리하므로 이 단계에는 맡은 결과만 반환하세요.',
    });
    attachLessonSkill(d, stage.skill, {title: stage.skill, example: stage.example}, column, 2, stage.id);
    d.step(previous, stage.id);
    d.data('request', stage.id, 'question');
    if (stage.id !== 'modeler') d.edge('method', stage.id, 'reference', 'ref', 'context');
    if (stage.id === 'handoff') break;
    const bundle = stage.id + '-bundle';
    d.node(bundle, 'data.transform', '계측 근거와 ' + stage.role.replace(' 담당', '') + ' 결과 모으기', column + 1, 1, {operation: 'text'});
    d.data(previous, bundle);
    d.step(stage.id, bundle);
    previous = bundle;
  }
  d.edge('measurements', 'verify', 'reference', 'ref', 'context');
  d.edge('checks', 'verify', 'reference', 'ref', 'context');

  d.node('comparison-rows', 'data.transform', '검산한 대조표 행 읽기', 14, 0, {operation: 'select', path: 'comparisonRows'});
  d.order('handoff', 'comparison-rows');
  d.data('compare', 'comparison-rows');
  for (const [id, name, source, row, format] of [
    ['plan', '재측정-계획.md', 'verify', 0, 'markdown'],
    ['handoff', '교대-인계서.md', 'handoff', 1, 'markdown'],
    ['comparison', '측정값-대조표.csv', 'comparison-rows', 2, 'csv'],
  ] as const) {
    const file = id + '-file';
    const answer = id + '-answer';
    d.node(file, 'file.create', name + ' 만들기', 15, row, {fileName: name, format});
    d.node(answer, 'output.answer', name + ' 전달', 16, row, {format: 'markdown'});
    d.order(id === 'comparison' ? source : 'handoff', file);
    d.data(source, file);
    d.step(file, answer);
  }
  return d.graph;
}

export const waferMetrologyComparisonTemplate: Lesson = {
  id: 'wafer-metrology-comparison', title, topic: '반도체 계측', level: '전문가',
  description: '같은 웨이퍼 지점을 두 장비로 반복 측정한 가상 CSV와 점검용 시편 결과를 비교해 재측정 계획과 교대 인계서를 작성합니다.',
  goal: '같은 장비의 반복 변동과 두 장비의 평균 차이를 구별하고, 점검용 시편 결과에 맞춰 다음 확인을 계획합니다.',
  task: '사례 A와 B를 각각 실행해 웨이퍼에서 관찰한 차이와 먼저 재확인할 항목을 비교하세요.',
  question,
  steps: [
    '‘내 사본으로 시작 → 시험 실행 → 질문 실행’을 누르세요. ‘실습 사례’에 A를 넣고 ‘먼저 확인할 항목’에 확인할 조건과 이유를 적은 뒤 ‘같은 실행 이어가기’를 누르세요.',
    '측정값-대조표.csv에서 비교 가능한 두 지점의 B−A와 제외된 지점, 두 장비의 점검용 시편 결과를 대조하세요. 재측정-계획.md에는 첫 확인 항목, 선행 조건과 원본 대조 결과가 담깁니다.',
    '‘같은 대화의 새 질문’이나 새 시험 대화에서 사례 B로 실행하세요. 교대-인계서.md를 두 경우에 받아 장비 간 차이가 같은데도 먼저 할 일이 왜 달라지는지 확인하세요.',
  ],
  skillSteps: ['실행 경로에서 측정 조건 정리, 계측 차이 분석, 측정 기록 설계, 재측정 계획, 원본 대조, 교대 인계가 어떤 원본 Skill을 읽는지 확인하세요.'],
  checks: [
    '두 사례의 비교 가능한 지점은 두 곳이며 각 지점의 장비 간 평균 차이는 B−A +3.0 nm입니다. 짝이 없거나 조건이 다른 지점은 제외 사유를 표시합니다.',
    '사례 A는 장비 B 측정 조건, 사례 B는 웨이퍼 측정 위치와 레시피를 먼저 확인합니다. 재측정 계획과 교대 인계서에서는 아직 확인하지 않은 원인을 열린 질문으로 남깁니다.',
  ],
  sampleCase: {title: '같은 웨이퍼 차이, 서로 다른 점검 결과', expected: '두 사례에서 B−A가 같아도 점검용 시편 기록에 따라 첫 재확인 항목이 달라집니다.'},
  example: '사례 A에서는 “두 지점에서 B−A는 각각 +3.0 nm입니다. B의 점검용 시편도 과거 기준보다 높으므로 B의 측정 조건을 먼저 확인합니다.”라고 인계할 수 있습니다.',
  examples: [], graph: metrologyGraph(),
};
