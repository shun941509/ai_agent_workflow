import {attachLessonSkill} from './lesson-skills';
import {monthIndex, monthName, sampleReportRows} from './management-report-input';
import {Drawing} from './template-drawing';
import type {Lesson} from './types';

function exampleQuestion() {
  const rows = sampleReportRows();
  const month = rows.at(-1)!.month;
  const current = rows.filter(row => row.month === month);
  const salesAt = (division:string, offset:number) =>
    rows.find(row => row.division === division && row.month === monthName(monthIndex(month) - offset))!.sales;
  return [
    '월말 경영회의에서 아래 실적을 60초로 보고합니다. 전체 목표 달성 여부와 사업부별 격차를 설명하고, 다음 회의 전에 확인할 사항을 정리해 주세요.',
    month + ' · 매출 단위 억원 · 출처 경영 보고 예제 Excel의 월별실적 시트(가상 자료)',
    '사업부 | 전년 동월 | 전월 | 당월 목표 | 당월 실적',
    ...current.map(row => [row.division, salesAt(row.division, 12), salesAt(row.division, 1), row.salesTarget, row.sales].join(' | ')),
    '사업부별 판매 단가와 출하 수량은 이 표에 없습니다.',
  ].join('\n');
}
const question = exampleQuestion();

const roles = [
  {id:'metrics', title:'지표 정의 담당', skill:'domain-modeling', column:1, row:2,
    example:'각 KPI의 기간·단위·집계 범위와 비교 분모를 적습니다.',
    task:'원자료에서 실적, 목표, 비교 기간의 뜻을 정하세요. 사용 가능한 지표별로 단위·집계 범위·산식·출처를 적고, 비율의 단순 평균이 합계의 비율과 달라지는 경우를 짚으세요.'},
  {id:'verify', title:'수치 검산 담당', skill:'verification-before-completion', column:2, row:2,
    example:'원자료를 다시 합산해 합계, 목표 차이, 달성률과 증감률을 검산합니다.',
    task:'원래 질문의 숫자를 직접 대조해 지표 정의를 점검하세요. 합계는 행의 합으로, 전체 달성률은 실적 합계÷목표 합계로 구하세요. 가능한 기간 비교와 차이의 산식을 적으세요. 금액·%·%p를 구분하고 분모가 0이거나 값이 없으면 산출 불가와 이유를 표시하세요. 관측치와 가정도 구분하세요.'},
  {id:'charts', title:'차트 구성 담당', skill:'frontend-design', column:4, row:0,
    example:'결론을 읽는 순서에 맞춰 추세와 항목 비교 차트의 축·단위·레이블을 정합니다.',
    task:'원자료와 검산 기록으로 이 한 장에서 경영진이 읽을 순서를 정하세요. 서로 다른 질문을 푸는 편집형 차트 두 개의 유형·축·계열·단위를 제안하고 각각 어느 숫자를 강조할지 명시하세요. 시점이 부족한 추세에는 대체 비교 방식을 쓰세요. 색 이외에도 값과 기호로 유불리를 나타내고 상세표에는 분모를 남기세요.'},
  {id:'options', title:'개선안 비교 담당', skill:'idea-refine', column:4, row:2,
    example:'실적 격차를 설명할 가설을 세우고 조사와 실행을 포함한 대안의 비용·조건을 비교합니다.',
    task:'입증된 실적 차이를 기준으로 결정해야 할 문제를 한 문장으로 쓰세요. 실질적으로 다른 개선 또는 조사 방안 두 가지를 비교하고, 선택을 바꿀 가정과 이를 검증할 자료를 명시하세요. 비용과 효과는 원문에 있을 때만 수치화하세요. 추천을 제안으로 표시하고 승인 여부는 경영진에게 남기세요.'},
  {id:'questions', title:'경영회의 질문 담당', skill:'to-questionnaire', column:4, row:4,
    example:'원인·대안을 확인할 질문에 우선순위를 매기고 답할 수 있는 범위와 필요한 증빙을 적습니다.',
    task:'발표자가 경영진 앞에서 받을 질문 두 개를 결정에 미치는 영향 순으로 정리하세요. 각 질문마다 원자료로 지금 답할 내용과, 답이 부족할 때 어느 자료 담당자에게 어떤 근거를 요청할지 적으세요. 원자료에 없는 인과관계나 담당자의 답변을 가정하지 마세요.'},
  {id:'script', title:'발표 대본 작성 담당', skill:'internal-comms', column:6, row:2,
    example:'수치와 근거, 차트 두 개의 읽는 순서, 의사결정 요청과 질의응답을 60초 대본으로 엮습니다.',
    task:'월말 경영회의 참석 임원에게 보고할 한국어 Markdown을 작성하세요. 결론형 제목과 출처·기간·단위를 먼저 쓰세요. 60초 대본은 현황, 차트 두 개에서 가리킬 값, 의사결정 요청 순서로 구성하세요. 검산 결과 표와 제안의 근거·가정도 보존하세요. 마지막에 예상 질문과 답변 또는 확인할 자료를 적으세요. 불확실한 효과는 추정으로 남기세요.'},
] as const;

function reportGraph() {
  const d = new Drawing('보고자가 입력한 경영 실적에서 지표를 정의하고 수치를 검산한 뒤, 차트 구성·개선안·예상 질문을 모아 경영회의 발표 대본을 작성합니다.');
  d.node('source', 'input.user_request', '보고 목적과 원자료 받기', 0, 2, {question});
  for (const role of roles) {
    d.node(role.id, 'agent.delegate', role.title, role.column, role.row, {
      role:role.title, instruction:role.task + '\n입력에 있는 자료로 이 단계의 결과를 작성해 다음 담당자에게 전달하세요. 문서 저장은 마지막 파일 블록이 맡습니다.',
    });
    attachLessonSkill(d, role.skill, {title:role.skill, example:role.example}, role.column, role.row + 1, role.id);
    if (role.id !== 'metrics') d.data('source', role.id, 'question');
  }
  d.step('source', 'metrics');
  d.step('metrics', 'verify');
  d.node('split', 'control.parallel', '검산 기록을 세 담당자에게 전달', 3, 2, {maxConcurrency:3, failurePolicy:'stop'});
  d.step('verify', 'split');
  d.node('combine', 'control.join', '차트·개선안·예상 질문 모으기', 5, 2, {merge:'text', partialFailure:'fail'});
  for (const id of ['charts', 'options', 'questions']) {
    d.step('split', id);
    d.step(id, 'combine');
  }
  d.data('verify', 'combine');
  d.step('combine', 'script');
  d.doc('brief', '경영회의 보고 형식',
    '청중은 월말 경영회의의 임원입니다. 중요한 판단과 필요한 조치를 먼저 듣고 한 장의 숫자를 확인합니다. 정중한 구어체 대본을 쓰고 각 예상 질문에는 한두 문장으로 응답하세요. 새로운 사실이 필요하면 확인할 출처를 적으세요.',
    6, 0, 'script');
  d.node('file', 'file.create', '경영회의 발표 대본 저장', 7, 2, {fileName:'경영회의-발표대본.md', format:'markdown'});
  d.node('answer', 'output.answer', '대본과 예상 질문 전달', 8, 2);
  d.step('script', 'file');
  d.step('file', 'answer');
  return d.graph;
}

export const managementReportTemplate: Lesson = {
  id:'management-report', title:'경영 실적을 어떤 차트와 결론으로 보고할까?', topic:'업무 글쓰기', level:'고급',
  description:'월별 원자료로 편집 가능한 경영 보고용 PowerPoint 26장을 만들고, 한 장을 골라 경영진 발표와 예상 질문을 준비합니다.',
  goal:'Excel에서 바꾼 값이 보고 자료의 차트·표·결론에 어떻게 반영되는지 확인하고, 근거를 짚어 60초 안에 의사결정을 요청합니다.',
  task:'경영 보고·발표 생성기에서 완성본과 빈 양식을 열어 보세요. Excel 원자료를 바꿔 다시 생성한 뒤 집중해서 발표할 한 장을 고르세요.',
  question,
  steps:[
    '‘경영 보고·발표 생성기 열기’에서 예제 Excel과 완성형 PowerPoint를 받으세요. 프레젠테이션의 첫 장에서 보고 기간, 매출 실적과 목표를 읽으세요.',
    'Excel 사본에서 마지막 달의 한 사업부 매출을 고치고 생성기에 올리세요. 수정 전후 PowerPoint의 같은 장을 열어 KPI, 차트, 비교표와 결론을 대조하세요.',
    '발표자 수첩에서 발표할 장의 ‘작업실에 복사할 보고 근거’를 펼쳐 내용을 복사하세요. ‘내 사본으로 시작 → 시험 실행’에서 질문에 붙여 넣으세요. 기본 질문에는 같은 예제 Excel의 마지막 달 사업부별 매출이 들어 있습니다.',
    '경영회의-발표대본.md를 열어 결론과 의사결정 요청을 읽고, 원자료만으로 답하기 어려운 예상 질문을 찾아보세요. 대본을 읽으며 PowerPoint의 해당 차트를 짚어 보세요.',
  ],
  skillSteps:['설계에서 지표 정의와 검산을 확인한 뒤 세 갈래의 차트 구성·개선안 비교·질문 작성이 대본에 어떻게 합쳐지는지 따라가세요. 각 담당자에 연결된 원본 Skill을 열 수 있습니다.'],
  checks:[
    '수정한 원자료로 다시 생성한 26장 보고서의 해당 지표·차트·표가 같은 값을 사용합니다. 빈 PowerPoint에서 차트와 표를 직접 편집할 수 있습니다.',
    '발표 대본에서 실적·목표·단위와 원자료 출처를 찾을 수 있고, 검증되지 않은 원인은 질문이나 가설로 남습니다.',
  ],
  sampleCase:{title:'전체 목표 미달을 어느 사업부가 설명할까?', expected:'가상 예제의 마지막 달 매출은 173.56억원으로 목표 176.39억원보다 2.83억원 낮습니다. 제어장치의 목표 격차가 가장 큽니다.'},
  example:'예제 Excel에서 제어장치 매출은 42.66억원, 목표는 45.52억원입니다. 2.86억원의 격차를 확인하고, 단가와 출하량 중 어느 쪽의 영향인지 설명하려면 추가 자료를 요청합니다.',
  examples:[], graph:reportGraph(),
};
