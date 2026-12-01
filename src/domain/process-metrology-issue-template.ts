import { attachLessonSkill } from './lesson-skills';
import { processCriteriaCsv, processHistoryCsv, processMeasurementsCsv } from './process-metrology-issue-evidence';
import { processMetrologyMethod, processMetrologyReadingLinks, semiconductorReadingList } from './process-metrology-references';
import { Drawing } from './template-drawing';
import type { Lesson } from './types';

const title = 'TNC·OCD·CD·OVL·INS 기록으로 어느 LOT부터 검토할까?';
const question = '식각 후 CD 경보가 발생했습니다. TNC·OCD·CD·OVL·INS 기록과 공정 이력을 대조해 어느 LOT에서 경보를 확인했는지, 어느 LOT를 추가 확인할지 알려 주세요. 보완할 자료와 제 판단을 이슈 카드에 기록해 주세요.';
const caseField = '실습 사례';
const reviewFields = ['품질 판단', '판단 이유', '다음 담당자', '기한'] as const;
const roles = [
  {
    id: 'modeler', title: '계측 기준 정리 담당', skill: 'domain-modeling',
    example: '항목마다 측정 대상과 단위를 밝히고, 같은 치수를 대조할 조건을 설명합니다.',
    task: '측정 기록에서 TNC(Thickness & Composition)의 막 두께와 원소 조성, OCD(Optical Critical Dimension)의 모델 기반 형상, CD(Critical Dimension)의 CD-SEM 치수, OVL(Overlay)의 층간 정렬, INS(Inspection)의 검사 범위를 확인하세요. OCD와 CD-SEM이 같은 이름의 치수를 산출하더라도 타깃과 치수 정의가 맞는지 확인 대상으로 남기세요. 계산값과 기준판을 바꾸지 마세요.',
  },
  {
    id: 'records', title: '공정 이력 추적 담당', skill: 'observability-and-instrumentation',
    example: 'LOT·공정 단계·시각을 연결하고 판정 근거를 원본 기록 ID까지 따라갑니다.',
    task: '증착·노광·식각 이력을 해당 LOT의 측정 시각과 레이어에 대조하세요. OVL은 기준 레이어와 이번 레이어를 노광 이력에서 확인하세요. 추가 확인 LOT가 경보 LOT와 공유하는 식각 장비·챔버·레시피·레이어·시간 구간을 원본 ID로 설명하세요.',
  },
  {
    id: 'triage', title: '공정 검토 담당', skill: 'debugging-and-error-recovery',
    example: 'CD 경보를 직접 확인한 LOT를 먼저 제시하고, 같은 식각 조건을 거친 LOT의 추가 확인 방법을 제안합니다.',
    task: 'directAlarmLot에 기록된 LOT를 먼저 제시하고 최초 CD와 재측정값을 관리선과 제품 규격에 대조하세요. additionalReviewLots는 공정 이력이 일치한 LOT입니다. 이 LOT에서 확인할 측정을 제안하세요. missingEvidence의 보완 요청은 이미 확인된 CD 신호와 함께 전달하세요. 해당 근거가 없으면 확인에 필요한 자료를 적으세요.',
  },
  {
    id: 'verify', title: '근거 대조 담당', skill: 'verification-before-completion',
    example: '원본 행과 기준판을 검토안에 대조하고 품질 담당자가 답할 선택지를 제시합니다.',
    task: '원본 세 CSV에서 어느 LOT에 실제 CD 측정값이 있고 어느 LOT에는 이력만 있는지 검토안과 대조하세요. 적용 조건이 맞지 않는 기록이나 미수집 검사를 표시하세요. 남은 자료를 누가 확인해야 최종 영향 범위를 판단할 수 있는지 한국어 Markdown으로 작성하세요.',
  },
] as const;

function issueGraph() {
  const d = new Drawing('식각 후 CD 알림을 시작으로 TNC·OCD·CD·OVL·INS 기준과 공정 이력을 대조하고, 품질 담당자의 판단과 다음 조치를 공정 이슈 카드에 남깁니다.');
  d.node('request', 'input.user_request', '식각 후 CD 알림 확인 요청', 0, 1, {question});
  d.node('case', 'input.form', '실습 사례 선택', 1, 1, {
    prompt: '두 사례 모두 식각 후 CD 경보가 발생했습니다. 사례 A에는 다섯 항목의 기록이 있고, B는 OCD 모델판이 기준과 다르고 INS 기록이 빠져 있습니다. 실습 사례에 A 또는 B를 입력하세요.',
    fields: [caseField],
  });
  d.node('analyze', 'data.validate', '계측 기준과 영향 검토 LOT 대조', 2, 1, {
    processIssueRule: 'analyze', requiredFields: [caseField], types: {[caseField]: 'string'},
  });
  const sources = [
    ['measurements', 'TNC·OCD·CD·OVL·INS 계측·검사 CSV', processMeasurementsCsv],
    ['history', '공정·정비 이력 CSV', processHistoryCsv],
    ['criteria', '계측 기준 등록표 CSV', processCriteriaCsv],
  ] as const;
  for (const [index, [id, label, content]] of sources.entries()) {
    d.node(id, 'resource.context', label, index, 0, {version: '1', content});
    d.data(id, 'analyze', id);
    d.edge(id, 'verify', 'reference', 'ref', 'context');
  }
  d.step('request', 'case');
  d.step('case', 'analyze');
  d.node('review-summary', 'data.transform', '품질 담당자가 확인할 계측 대조 결과', 3, 0, {operation: 'select', path: 'reviewSummary'});
  d.step('analyze', 'review-summary');
  d.doc('method', 'AX 공정 이슈 대응과 계측 참고', processMetrologyMethod, 5, 0, 'modeler');
  d.doc('shift-note', '공정 교대 메모', [
    '사례 A · 전 교대가 C2 정비 후 CD 알림을 접수했습니다. 같은 시간대의 C1 작업도 검토 범위에 들어가는지 공정 이력을 보고 확인해 주세요.',
    '사례 B · 품질 담당자가 CD 재측정 결과와 같은 조건을 거친 LOT부터 알려 달라고 했습니다. 계측 담당자에게 요청할 OCD 모델판과 INS 검사 파일도 함께 정리해 주세요.',
  ].join('\n'), 7, 0, 'records');
  d.edge('history', 'records', 'reference', 'ref', 'context');

  let previous = 'analyze';
  for (const [index, role] of roles.entries()) {
    const column = 3 + index * 2;
    d.node(role.id, 'agent.delegate', role.title, column, 1, {
      role: role.title,
      instruction: role.task + '\n앞 단계에 있는 실습 자료를 사용해 맡은 결과만 반환하세요. 이 단계의 질문이나 실습 처리는 작업실 흐름에서 진행합니다.',
    });
    attachLessonSkill(d, role.skill, {title: role.skill, example: role.example}, column, 2, role.id);
    d.step(previous, role.id);
    d.data('request', role.id, 'question');
    if (role.id !== 'modeler') d.edge('method', role.id, 'reference', 'ref', 'context');
    if (role.id === 'verify') break;
    const bundle = role.id + '-bundle';
    d.node(bundle, 'data.transform', role.title.replace(' 담당', '') + ' 근거 모으기', column + 1, 1, {operation: 'text'});
    d.data(previous, bundle);
    d.step(role.id, bundle);
    previous = bundle;
  }

  d.node('review-input', 'data.transform', '계측 대조 결과와 검토 의견 모으기', 10, 0, {operation: 'text'});
  d.step('review-summary', 'review-input');
  d.step('verify', 'review-input');
  d.node('quality-review', 'input.form', '품질 담당자 판단 받기', 10, 1, {
    prompt: '{{input}}\n\n품질 판단에 ‘보류 검토’ 또는 ‘추가 확인’을 입력한 뒤 이유, 다음 담당자, 기한을 적으세요.',
    fields: [reviewFields[0], {name: reviewFields[1], multiline: true}, ...reviewFields.slice(2)],
  });
  d.node('decision', 'data.validate', '품질 판단과 후속 담당 확정 기록', 11, 1, {
    processIssueRule: 'decision', requiredFields: [...reviewFields],
    types: Object.fromEntries(reviewFields.map(field => [field, 'string'])),
  });
  d.node('write-input', 'data.transform', '원본 대조와 품질 판단 모으기', 12, 1, {operation: 'text'});
  d.node('writer', 'agent.delegate', '이슈 카드 작성 담당', 13, 1, {
    role: '이슈 카드 작성 담당',
    instruction: [
      '이슈 카드의 마지막 절인 ‘## 다음 교대에서 확인할 사항’을 한국어 Markdown으로 작성하세요. 작업실이 앞에 붙이는 품질 판단 기록과 계측 대조 결과에 이어질 해석과 확인 방법만 적으세요.',
      '직접 경보 LOT의 관찰에 맞춰 초동 조치를 제안하고, 공정 이력만 확인된 LOT의 추가 측정 계획과 보완할 자료를 적으세요. 적용 기준판과 원본 ID를 인용하세요. 최종 영향 범위와 LOT 처분은 품질 담당자가 판단합니다. 설비 조작이나 공지 발송을 수행했다고 쓰지 마세요.',
      '업무 방식과 계측 원리를 다시 확인할 수 있는 AXBook 이슈 카드 장과 ProcessBook 계측 장 링크를 추가하세요.',
    ].join('\n'),
  });
  d.doc('reading-list', '반도체 교과서 참고 목록', semiconductorReadingList, 13, 0, 'writer');
  d.edge('method', 'writer', 'reference', 'ref', 'context');
  attachLessonSkill(d, 'internal-comms', {
    title: 'internal-comms', example: '담당자가 확인한 판단, 다음 조치와 기한을 한 장으로 공유할 이슈 카드에 기록합니다.',
  }, 13, 2, 'writer');
  d.step('review-input', 'quality-review');
  d.step('quality-review', 'decision');
  d.data('analyze', 'decision', 'issue');
  d.data('analyze', 'write-input');
  d.data('verify', 'write-input');
  d.step('decision', 'write-input');
  d.step('write-input', 'writer');
  d.data('request', 'writer', 'question');

  d.node('card-content', 'data.transform', '품질 판단과 계측 근거를 이슈 카드에 기록', 14, 0, {operation: 'text'});
  d.data('decision', 'card-content');
  d.data('review-summary', 'card-content');
  d.step('writer', 'card-content');
  d.node('comparison-rows', 'data.transform', 'LOT 대조표 행 읽기', 14, 2, {operation: 'select', path: 'comparisonRows'});
  d.order('writer', 'comparison-rows');
  d.data('analyze', 'comparison-rows');
  for (const [id, name, source, row, format] of [
    ['card', '공정-이슈-카드.md', 'card-content', 0, 'markdown'],
    ['record', '품질-판단-기록.md', 'decision', 1, 'markdown'],
    ['lots', 'LOT-대조표.csv', 'comparison-rows', 2, 'csv'],
  ] as const) {
    const file = id + '-file';
    const answer = id + '-answer';
    d.node(file, 'file.create', name + ' 만들기', 15, row, {fileName: name, format});
    d.node(answer, 'output.answer', name + ' 전달', 16, row, {format: 'markdown'});
    d.order(id === 'record' ? 'writer' : source, file);
    d.data(source, file);
    d.step(file, answer);
  }
  return d.graph;
}

export const processMetrologyIssueTemplate: Lesson = {
  id: 'process-metrology-issue', title, topic: '반도체 계측', level: '전문가',
  readingLinks: processMetrologyReadingLinks,
  description: '식각 후 CD 경보를 받은 교대에서 직접 측정한 LOT와 같은 공정 조건을 거친 LOT의 확인 순서를 정합니다.',
  goal: 'CD 경보의 근거와 이력상 추가 확인 대상을 설명하고, 사람의 품질 판단과 후속 담당자·기한을 한 장에 기록합니다.',
  task: '두 사례에서 각 LOT를 확인하는 이유를 찾고, 사례 B에서 추가로 필요한 계측 자료를 지정하세요.',
  question,
  steps: [
    '‘내 사본으로 시작 → 시험 실행 → 질문 실행’을 누르세요. ‘실습 사례’에 A를 입력해 ‘같은 실행 이어가기’를 누르세요.',
    'L202의 두 CD 값과 관리 상한을 대조하고 L203이 어떤 식각 이력을 공유하는지 확인하세요. ‘품질 판단’에 ‘보류 검토’ 또는 ‘추가 확인’을 입력하고 판단 이유, 다음 담당자와 기한을 적으세요.',
    '공정-이슈-카드.md, LOT-대조표.csv와 품질-판단-기록.md를 내려받으세요. 새 질문에서 B를 실행해 두 LOT의 확인 순서와 최종 영향 범위를 판단하기 전에 보완할 자료를 읽으세요.',
  ],
  skillSteps: ['다섯 담당자의 원본 Skill과 ‘AX 공정 이슈 대응과 계측 참고’, ‘반도체 교과서 참고 목록’을 열어 맡은 역할과 근거 출처를 확인하세요.'],
  checks: [
    'A와 B 모두 L202의 같은 지점에서 측정한 CD 21.4 nm와 21.5 nm가 관리 상한 20.8 nm를 넘어 L202부터 확인합니다. L203은 같은 식각 이력을 근거로 추가 확인합니다.',
    'B에서는 OCD 모델판 불일치와 INS 기록 누락도 표시됩니다. 품질 담당자가 필요한 자료를 보완한 뒤 최종 영향 범위와 LOT 처분을 판단합니다.',
    'TNC의 두께와 조성 기록이 각각 기준판의 항목과 연결됩니다. 품질 판단, 이유, 다음 담당자, 기한은 사람의 회신에 따라 저장됩니다.',
  ],
  sampleCase: {title: '식각 후 CD 경보와 다섯 종류의 공정 근거', expected: '직접 경보 LOT와 같은 식각 조건을 거친 LOT를 순서대로 제시하고, 부족한 자료를 품질 담당자에게 인계합니다.'},
  example: '“L202의 CD 경보를 먼저 확인해 주세요. L203은 같은 챔버를 거쳤으니 추가 측정을 요청합니다. 계측 담당자가 OCD 모델판과 INS 기록을 보내면 품질 담당자가 최종 영향 범위를 판단합니다.”처럼 사례 B를 인계할 수 있습니다.',
  examples: [], graph: issueGraph(),
};
