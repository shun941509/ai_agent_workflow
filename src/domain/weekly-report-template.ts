import {attachLessonSkill} from './lesson-skills';
import {Drawing} from './template-drawing';
import type {Lesson} from './types';
import {weeklyReportPackets} from './weekly-report-review';

const question = '1주차를 검토해 주세요.';
const memoryKey = '주간 운영 보고서 검토 이력';
const handoff = '실습 자료는 입력에 있고 결과 파일은 주간-운영-검토.md로 정해져 있습니다. 추가 질문 없이 이 단계가 지정한 형식으로 다음 담당자에게 반환하세요.';

function weeklyReportGraph() {
  const d = new Drawing('주간 운영 보고서의 합계와 주장별 근거를 검증하고, 이전 주차의 오류 이력으로 다음 보고서의 첫 검토자를 배정합니다.');
  d.node('request','input.user_request','검토할 주차 받기',0,2,{question});
  d.node('current','data.transform','이번 주차 요청 구분',1,2,{operation:'rename',target:'request'});
  d.step('request','current');
  d.node('recall','memory.access','지난 주차의 검토 이력 읽기',2,2,{operation:'read',key:memoryKey});
  d.order('current','recall');
  d.node('packets','resource.context','주차별 운영 원자료와 제출 초안',2,0,{
    version:'1',content:JSON.stringify(weeklyReportPackets,null,2)});
  d.node('plan','data.validate','누적 오류로 검토 순서 계획',3,2,{
    weeklyReportRule:'plan',requiredFields:['request'],types:{request:'string'}});
  d.order('recall','plan');
  d.data('current','plan');
  d.data('recall','plan','previous');
  d.data('packets','plan','packets');
  d.node('known','control.branch','검토할 주차가 정해졌나요?',4,2,{
    operator:'truthy',path:'week',yesLabel:'주차 확인',noLabel:'주차 안내'});
  d.step('plan','known');
  d.node('clarify','data.transform','주차 선택 안내 읽기',5,4,{operation:'select',path:'prompt'});
  d.order('known','clarify','no');
  d.data('plan','clarify');
  d.node('clarify-answer','output.answer','주차 선택 안내 전달',6,4);
  d.step('clarify','clarify-answer');

  d.node('priority','control.branch','첫 검토자 배정',5,1,{
    operator:'truthy',path:'numbersFirst',yesLabel:'합계 먼저',noLabel:'근거 먼저'});
  d.order('known','priority','yes');
  d.data('plan','priority');
  for (const [id,role,route,row,task] of [
    ['first-numbers','합계 검토자','yes',0,'처리 건수의 항목과 제출 합계를 나란히 놓고 검산 순서를 설계하세요.'],
    ['first-evidence','근거 검토자','no',2,'초안의 주장을 원자료의 출처와 짝지어 확인할 순서를 설계하세요.'],
  ] as const) {
    d.node(id,'agent.delegate',role,6,row,{role,instruction:task+' 첫 검토자로 배정된 이유와 지난 개선 제안을 확인하고, 이번 보고서 작성자에게 확인 순서와 주의할 부분을 짧게 인계하세요. '+handoff});
    d.order('priority',id,route);
    d.data('plan',id);
  }
  d.node('design','data.transform','첫 검토자의 설계 인계',7,1,{operation:'text'});
  d.step('first-numbers','design');
  d.step('first-evidence','design');
  d.data('plan','design');
  d.node('writer','agent.delegate','보고서 작성 담당',8,1,{role:'보고서 작성 담당',
    instruction:'첫 검토자의 설계와 이번 주 원자료를 읽고 운영팀이 읽을 검토용 보고서 초안을 쓰세요. 제출된 합계와 주장별 출처를 그대로 드러내고, 대조가 필요한 곳을 표시하세요. 항목별 재계산과 출처 대조는 다음 검증 단계에서 이뤄집니다. '+handoff});
  d.step('design','writer');
  d.node('inspect','data.validate','제출된 합계와 주장별 근거 대조',9,1,{
    weeklyReportRule:'inspect',requiredFields:['week','packet'],types:{week:'number',packet:'object'}});
  d.order('writer','inspect');
  d.data('plan','inspect');
  d.data('recall','inspect','previous');
  d.node('edit-notes','data.transform','작성한 초안과 검증 근거 모으기',9,3,{operation:'text'});
  d.step('inspect','edit-notes');
  d.data('plan','edit-notes');
  d.data('writer','edit-notes');
  d.node('split','control.parallel','오류별 보완 담당 배정',10,1,{maxConcurrency:2,failurePolicy:'stop'});
  d.order('edit-notes','split');
  d.data('inspect','split');
  for (const [flag,id,role,row,task] of [
    ['sumError','fix-numbers','수치 정정 담당',0,'원자료의 행별 처리 건수를 합산하고 보고서에서 고칠 합계와 산식을 편집 담당에게 전달하세요.'],
    ['missingEvidence','fix-evidence','근거 보완 담당',2,'근거가 빠졌거나 어긋난 주장을 찾아 원자료에서 이를 뒷받침하는 출처 ID를 주장 ID와 함께 편집 담당에게 전달하세요.'],
  ] as const) {
    const gate = id+'-needed';
    d.node(gate,'control.branch',flag==='sumError'?'합계가 틀렸나요?':'근거가 빠졌나요?',11,row,{
      operator:'truthy',path:flag,yesLabel:'담당자 배정',noLabel:'보완 생략'});
    d.step('split',gate);
    d.node(id,'agent.delegate',role,12,row,{role,instruction:task+' 작성 담당의 초안과 기계 검증에서 확인된 원문을 함께 읽으세요. '+handoff});
    d.order(gate,id,'yes');
    d.data('edit-notes',id);
    d.order(gate,'review','no');
  }
  d.node('handoff','control.join','배정한 담당자의 보완안 모으기',13,1,{merge:'text',partialFailure:'fail'});
  d.step('fix-numbers','handoff');
  d.step('fix-evidence','handoff');
  d.data('edit-notes','handoff');
  d.node('correction','agent.delegate','보고서 편집 담당',14,1,{role:'보고서 편집 담당',
    instruction:'보완안과 이번 주 원자료를 대조하여 운영 보고서의 합계와 모든 주장에 적용할 출처를 완성하세요. 이미 맞았던 항목도 유지하세요. {"reportedTotal":정수,"claimSources":{"주장 ID":"출처 ID"}} 형식의 JSON 객체만 답하세요. '+handoff});
  d.step('handoff','correction');
  d.node('review','data.validate','원자료로 최종 보고서 재검증',15,1,{
    weeklyReportRule:'review',requiredFields:['week','packet'],types:{week:'number',packet:'object'}});
  d.order('correction','review');
  d.data('plan','review');
  d.data('recall','review','previous');
  d.data('correction','review','correction');
  d.node('history','data.transform','이번 주차까지의 검증 이력',16,1,{operation:'select',path:'history'});
  d.step('review','history');
  d.node('remember','memory.access','이번 주차의 관찰 기억',17,1,{operation:'write',key:memoryKey});
  d.step('history','remember');
  d.node('learn','agent.delegate','다음 주 검토 계획 담당',18,1,{role:'다음 주 검토 계획 담당',
    instruction:'이번 주의 제출 오류, 원자료 대조 결과와 누적 이력을 읽으세요. 다음 주에 누가 어떤 자료부터 확인하면 좋을지 근거를 붙여 한 문장으로 제안하세요. 이번 주 결과를 바꾸거나 확인하지 않은 사실을 보태지 마세요. '+handoff});
  d.order('remember','learn');
  d.data('review','learn');
  d.node('improvement','data.validate','다음 계획에 반영할 개선 제안 기록',19,1,{
    weeklyReportRule:'learn',requiredFields:['week','history','report'],types:{week:'number',history:'object',report:'string'}});
  d.order('learn','improvement');
  d.data('review','improvement');
  d.data('learn','improvement','suggestion');
  d.node('learned-history','data.transform','개선 제안을 담은 이력',20,1,{operation:'select',path:'history'});
  d.step('improvement','learned-history');
  d.node('save-plan','memory.access','다음 주 검토를 위해 이력 저장',21,1,{operation:'write',key:memoryKey});
  d.step('learned-history','save-plan');
  d.node('report','data.transform','배정 이유와 검증 결과 읽기',22,1,{operation:'select',path:'report'});
  d.order('save-plan','report');
  d.data('improvement','report');
  d.node('file','file.create','주간 운영 검토 보고서 만들기',23,1,{format:'markdown',fileName:'주간-운영-검토.md'});
  d.node('answer','output.answer','첫 검토자와 다음 계획 전달',24,1);
  d.step('report','file');
  d.step('file','answer');
  attachLessonSkill(d,'writing-fragments',{title:'writing-fragments',example:'수치와 근거 검토자는 원자료에서 검산할 항목과 주장별 출처를 찾아 인계합니다.'},9,4,
    'first-numbers','first-evidence','fix-numbers','fix-evidence');
  attachLessonSkill(d,'writing-shape',{title:'writing-shape',example:'보고서 작성·편집 담당이 검토 내용을 엮고, 다음 주 담당자가 실행할 개선안을 한 문장으로 정리합니다.'},15,4,
    'writer','correction','learn');
  return d.graph;
}

export const weeklyOperationsReviewTemplate:Lesson = {
  id:'weekly-operations-review',topic:'업무 글쓰기',level:'전문가',title:'이번 주 운영 보고서에서 무엇부터 검토할까?',
  description:'같은 시험 대화에서 세 주의 운영 보고서를 검토하며, 누적된 합계 오류와 근거 누락이 다음 주 첫 검토자 배정에 미치는 영향을 확인합니다.',
  goal:'이전 주의 검증 기록으로 첫 검토자를 정하고, 이번 주에 실제 발견한 오류를 담당자에게 배정할 수 있습니다.',
  task:'시험 대화 한 곳에서 1주차부터 3주차까지 차례로 보내고, 매주 배정 전 누적 오류와 첫 검토자를 비교하세요.',
  question,steps:[
    '내 사본으로 시작해 시험 실행에서 “1주차를 검토해 주세요.”를 보내세요. 근거 검토자가 먼저 배정된 이유와 8 + 7 + 5의 합계가 제출본과 일치하는지 확인하세요.',
    '같은 시험 대화에 “2주차”를 보내세요. 지난주 합계 오류가 첫 검토자를 어떻게 바꾸는지 보고, 이번 주에 어느 주장의 근거가 빠졌는지 확인하세요.',
    '이어서 “3주차”를 보내세요. 누적 오류가 1건씩일 때 어느 주차의 오류가 우선순위를 정하는지, 이번 주에 보완 담당자가 배정되는지 살펴보세요.',
    '세 답변의 배정 이유를 비교하세요. 새 시험 대화에서 “3주차”만 다시 보내면 지난 기록 없이 시작할 때의 배정 이유도 확인할 수 있습니다.',
  ],skillSteps:['설계에서 첫 검토자와 오류별 보완 담당자의 writing-fragments, 보고서 작성·편집과 다음 주 계획 담당자의 writing-shape 연결을 확인하세요.'],
  checks:['1주차는 기본 순서로 근거를, 2주차는 누적 합계 오류로 수치를, 3주차는 동률일 때 더 최근에 빠진 근거를 먼저 봅니다.',
    '매주 두 항목을 모두 검증하고, 실제 오류가 있는 항목에만 보완 담당자를 배정합니다. 같은 주차를 다시 검토하면 그 주의 기록을 갱신합니다.'],
  sampleCase:{title:'1주차부터 이어지는 운영 검토',expected:'1주차 합계 오류와 2주차 근거 누락이 누적되어 3주차에는 최근에 빠진 근거부터 검토합니다.'},
  example:'첫 검토자가 수치를 먼저 살피는 2주차에도 모든 주장의 출처를 대조합니다. 근거 누락이 발견되면 근거 보완 담당자가 해당 주장을 맡습니다.',
  examples:['2주차','3주차'],graph:weeklyReportGraph(),
};
