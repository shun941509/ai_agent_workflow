import { attachLessonSkill } from './lesson-skills';
import { Drawing } from './template-drawing';
import type { Lesson } from './types';

const question = '예약 메모 저장 방식을 바꾼 후보 B를 배포해도 될까요? 코드 품질과 요구사항을 나누어 검토하고, 판단 근거가 부족한 항목은 제게 물어보세요.';
const fileName = '배포-판단-보고서.md';
const requirements = [
  '예약 화면 변경 요청 42 · 기준판 A에서 배포 후보 B로',
  'R1 · 메모 앞뒤의 공백은 제거해 저장한다. 메모 안쪽의 공백은 유지한다.',
  'R2 · 공백만 입력하면 “메모를 입력해 주세요”를 표시하고 저장 요청을 보내지 않는다.',
  '코딩 규칙 · 입력은 제출 시 한 번 정리한다. 검사한 값과 저장하는 값은 같아야 한다.',
  '배포 기준 · 후보 B의 코드가 위 규칙에 맞고, 각 요구사항의 기대 결과가 후보 B의 테스트 기록에서 확인되어야 한다.',
].join('\n');
const diff = [
  '예약 화면 · 기준판 A → 후보 B · booking.js 변경 부분',
  ' function submitBooking(rawMemo) {',
  '-  return saveBooking({ memo: rawMemo });',
  '+  const memo = rawMemo.trim();',
  '+  if (memo.length === 0) {',
  '+    showError("메모를 입력해 주세요");',
  '+    return;',
  '+  }',
  '+  return saveBooking({ memo });',
  ' }',
].join('\n');
const testRecord = [
  '후보 B · 예약 화면 시험 기록 (실습용)',
  'R1 · “  오후 예약  ”을 제출했다. 저장 요청 1회, 전송한 메모는 “오후 예약”이었다.',
  'R2 · 공백 세 칸을 제출했다. 화면에 “메모를 입력해 주세요”가 표시됐고 저장 요청은 0회였다.',
].join('\n');

function releaseReviewGraph() {
  const d = new Drawing('배포할 변경안의 검토를 코드 품질과 요구사항으로 분담하고, 담당자별 근거와 학습자 회신으로 배포 여부를 권고합니다.');
  d.node('request', 'input.user_request', '배포 검토 요청', 0, 2, {question});
  d.node('brief', 'agent.delegate', '검토 분담 담당', 1, 2, {
    role:'검토 분담 담당',
    instruction:'이번 배포 요청과 연결된 세 자료에서 비교할 기준판·후보판, 요구사항과 품질 규칙을 읽으세요. “코드 품질 검토 담당”에게 맡길 규칙·코드 위치와 “요구사항 검토 담당”에게 맡길 사용자 동작·기대 결과를 나누어 한국어로 짧게 적으세요. 두 담당자가 같은 후보를 검토하도록 판 이름을 명시하세요. 다음 병렬 작업 블록이 이 분담을 두 담당자에게 전달합니다.',
  });
  d.step('request', 'brief');
  d.node('split', 'control.parallel', '두 담당자에게 병렬로 배정', 2, 2, {maxConcurrency:2, failurePolicy:'stop'});
  d.step('brief', 'split');

  const reviewers = [
    {id:'quality', role:'코드 품질 검토 담당', row:1,
      instruction:'제출된 코드 변경을 품질 규칙과 대조하고 적용한 코드 구절을 인용하세요. 같은 입력을 검사와 저장에 쓰는지처럼 변경에서 판단할 수 있는 항목은 코드로 판단하세요. 규칙을 어긴 코드가 있으면 위치와 영향을 보고하세요.'},
    {id:'spec', role:'요구사항 검토 담당', row:3,
      instruction:'각 요구사항의 기대 결과를 제출된 코드와 같은 후보판의 테스트 기록에 각각 대조하세요. 코드에서 예상되는 동작과 테스트에서 관찰한 동작을 구별하세요. 한 요구사항의 기록으로 다른 요구사항의 통과를 추정하지 마세요.'},
  ];
  d.node('gaps', 'control.join', '두 검토의 부족한 근거 모으기', 6, 2, {merge:'array', partialFailure:'fail'});
  for (const reviewer of reviewers) {
    d.node(reviewer.id, 'agent.delegate', reviewer.role, 3, reviewer.row, {
      role:reviewer.role,
      instruction:[
        '대표의 분담 중 맡은 관점만 독립적으로 검토하세요. 이번 실행에서 읽을 변경과 시험 근거는 연결된 자료와 사용자가 제공한 내용입니다. 코드 실행, 저장소 변경, 배포를 수행했다고 쓰지 마세요.',
        reviewer.instruction,
        'report에는 담당 이름, 기준별 판단(확인됨·문제 발견·미확인), 그 판단을 뒷받침하는 자료 구절을 적으세요. 자료와 판이 다르거나 관찰이 빠져 판단할 수 없는 항목은 missing에 담당자가 더 제출해야 할 근거를 문자열로 적으세요. 근거로 확인한 결함은 문제 발견으로 보고하세요. 이미 근거가 있는 결함 자체는 추가 질문 대상이 아닙니다.',
        'report(문자열)와 missing(문자열 배열)을 갖는 JSON 객체 하나만 반환하세요. 확인이 더 필요하지 않으면 missing은 빈 배열로 두세요. 코드 울타리를 생략하세요.',
      ].join('\n'),
    });
    d.step('split', reviewer.id);
    d.data('request', reviewer.id, 'question');
    const checked = d.node(reviewer.id + '-review', 'data.validate', reviewer.role + ' 결과 확인', 4, reviewer.row, {
      requiredFields:['report'], types:{report:'string', missing:'array'},
    });
    d.step(reviewer.id, checked);
    const gaps = d.node(reviewer.id + '-gaps', 'data.transform', reviewer.role + '의 미확인 항목', 5, reviewer.row, {
      operation:'select', path:'missing',
    });
    d.step(checked, gaps);
    d.step(gaps, 'gaps');
  }

  d.node('needs-reply', 'control.branch', '추가 근거가 필요한가요?', 7, 2, {
    operator:'truthy', yesLabel:'추가 근거 필요', noLabel:'판단 근거 충분',
  });
  d.step('gaps', 'needs-reply');
  d.node('questionnaire', 'agent.delegate', '근거 질문 담당', 8, 3, {
    role:'근거 질문 담당',
    instruction:'수신인은 이번 변경을 맡은 배포 요청자입니다. 두 검토에서 남은 미확인 항목만 한국어 질문으로 작성하세요. 중복 항목은 묶고, 어떤 후보의 어느 동작을 어떻게 확인한 자료가 필요한지 한 문항에 한 가지씩 물으세요. 이미 실패가 확인된 항목의 해결책을 새 요구사항으로 제시하지 마세요. 다음 단계에서 요청자가 답할 수 있도록 질문 본문을 반환하세요.',
  });
  d.order('needs-reply', 'questionnaire', 'yes');
  d.data('gaps', 'questionnaire');
  d.data('request', 'questionnaire', 'question');
  d.node('reply', 'input.form', '추가 검증 근거 받기', 9, 3, {
    prompt:'{{input}}', fields:[{name:'추가 검증 근거', multiline:true}],
  });
  d.step('questionnaire', 'reply');

  d.node('packet', 'data.transform', '분담·검토 결과와 회신 모으기', 10, 2, {operation:'text'});
  d.order('needs-reply', 'packet', 'no');
  d.order('reply', 'packet');
  for (const source of ['brief', 'quality-review', 'spec-review', 'questionnaire', 'reply']) d.data(source, 'packet');
  d.node('lead', 'agent.delegate', '배포 판단 담당', 11, 2, {
    role:'배포 판단 담당',
    instruction:[
      '대표 담당자로서 처음 분담한 기준과 두 담당자의 실제 검토 결과를 대조하여 한국어 Markdown 보고서 한 건을 작성하세요. 검토 대상 후보, 코드 품질 판단, 요구사항별 판단과 해당 자료의 인용, 최종 권고와 이유를 포함하세요.',
      '추가 질문을 보냈다면 최초 미확인 항목, 요청자가 회신에서 제공한 관찰, 갱신한 판단을 구별하세요. 질문 문구는 증거가 아닙니다. 다른 판의 결과, 단순한 동의, 아직 모른다는 회신은 확인 근거가 될 수 없습니다. 회신이 일부 항목만 뒷받침하면 나머지는 미확인으로 남기세요.',
      '현재 배포 기준을 모두 충족한다는 근거가 있으면 “배포 권고”, 확인된 결함이나 필요한 근거가 남으면 “배포 보류”라고 쓰세요. 실패가 기록된 시험은 실패로, 실행 여부를 알 수 없는 시험은 미확인으로 표시하세요. 제출된 기록을 토대로 한 검토 의견임을 밝히세요.',
    ].join('\n'),
  });
  d.step('packet', 'lead');
  d.data('request', 'lead', 'question');
  d.node('file', 'file.create', '배포 판단 보고서 파일 만들기', 12, 2, {fileName, format:'markdown'});
  d.node('answer', 'output.answer', '배포 판단 보고서 전달', 13, 2, {format:'markdown'});
  d.step('lead', 'file');
  d.step('file', 'answer');

  d.doc('requirements', '배포 요구사항', requirements, 1, 0, 'brief');
  d.doc('diff', '코드 변경 내역', diff, 2, 0, 'brief');
  d.doc('tests', '테스트 기록', testRecord, 3, 0, 'brief');
  for (const source of ['requirements', 'diff', 'tests']) {
    for (const target of ['quality', 'spec', 'lead']) d.edge(source, target, 'reference', 'ref', 'context');
  }
  attachLessonSkill(d, 'ruflo-review-coordinator', {title:'Ruflo식 검토팀 조율',
    example:'Ruflo의 공식 swarm-init을 참고한 Studio용 지침입니다. 대표가 검토를 분담하면 Studio의 병렬 작업 블록이 두 담당자를 실행하고, 대표가 근거를 모아 배포를 권고하거나 보류합니다.'}, 6, 0, 'brief', 'lead');
  attachLessonSkill(d, 'code-review', {title:'code-review',
    example:'코드 품질 담당은 변경과 코딩 규칙을, 요구사항 담당은 기대 결과와 시험 관찰을 대조합니다.'}, 3, 2, 'quality', 'spec');
  attachLessonSkill(d, 'to-questionnaire', {title:'to-questionnaire',
    example:'두 검토자가 근거를 찾지 못한 항목을 배포 요청자가 답할 질문으로 정리합니다.'}, 8, 4, 'questionnaire');
  return d.graph;
}

export const releaseChangeReviewTemplate: Lesson = {
  id:'release-change-review', topic:'소프트웨어 개발', level:'고급', title:'이 변경을 배포해도 될까?',
  description:'코드 품질 담당과 요구사항 담당이 같은 변경을 병렬로 검토합니다. 빠진 테스트 기록을 보완한 뒤 대표 Agent의 배포 판단을 확인하세요.',
  goal:'확인된 결함과 아직 검증할 항목을 구별하고, 테스트 기록과 학습자 회신이 배포 권고에 어떤 영향을 주는지 설명합니다.',
  task:'같은 변경으로 테스트 기록 한 줄을 뺀 경우와 그대로 둔 경우를 실행해, 검토자별 근거와 대표 Agent의 권고를 비교하세요.',
  question,
  steps:[
    '‘내 사본으로 시작’을 누르고 ‘배포 요구사항’, ‘코드 변경 내역’, ‘테스트 기록’을 읽으세요. ‘시험 실행’에서 예시 질문을 보내고, 두 담당자가 같은 예약 화면 후보 B를 각자 어느 관점에서 검토했는지 확인하세요.',
    '‘배포-판단-보고서.md’를 내려받으세요. 코드 품질 판단에서 검사한 값과 저장한 값이 같은지, 요구사항 판단에서 R1과 R2를 확인한 관찰이 각각 어느 줄에 있는지 찾아보세요.',
    '사본의 ‘테스트 기록’에서 R2로 시작하는 줄만 지우고 변경을 적용하세요. 새 대화에서 같은 질문을 보내세요. ‘추가 검증 근거’에 “후보 B에서 공백 세 칸을 입력하니 오류 문구는 보였지만 저장 요청이 1회 발생했습니다.”라고 적고 ‘같은 실행 이어가기’를 누르세요.',
    '새 보고서에서 R1의 근거가 유지되고 R2에 대한 회신이 배포 판단에 반영됐는지 비교하세요. 내 변경으로 연습할 때는 세 자료를 같은 후보판의 요구사항, 코드 변경, 시험 기록으로 바꾸세요.',
  ],
  skillSteps:['‘Ruflo식 검토팀 조율’을 공유하는 검토 분담 담당과 배포 판단 담당, ‘code-review’를 공유하는 두 검토자, ‘to-questionnaire’가 연결된 근거 질문 담당을 확인하세요.'],
  checks:[
    '두 검토 결과에서 같은 후보판과 서로 다른 판단 근거를 찾을 수 있습니다. 결정에 필요한 근거가 갖춰져 있으면 보고서를 바로 받습니다.',
    '근거가 빠지면 회신을 기다립니다. 회신으로 문제가 확인되거나 판단 근거가 여전히 부족하면 보고서에 배포 보류 이유가 남습니다.',
    '화면과 배포-판단-보고서.md에 같은 권고와 근거가 표시됩니다.',
  ],
  sampleCase:{title:'후보 B의 예약 메모 변경 검토', expected:'후보 B의 코드와 R1·R2 테스트 기록에서 두 요구사항과 코딩 규칙을 모두 확인합니다. 추가 질문 없이 배포 권고와 근거를 담은 배포-판단-보고서.md를 받습니다.'},
  example:'같은 코드 변경을 읽어도 품질 담당은 trim() 결과가 검사와 저장에 쓰인다는 점을 확인하고, 요구사항 담당은 공백만 입력했을 때 저장 요청이 0회였다는 시험 기록을 찾습니다.',
  examples:[], graph:releaseReviewGraph(),
};
