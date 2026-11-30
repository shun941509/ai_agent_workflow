import {attachLessonSkill} from './lesson-skills';
import {Drawing} from './template-drawing';
import type {Lesson} from './types';

const question = '후보 C를 검토해 주세요.';
const memory = '예약 메모 후보 검증';
const fileName = '후보-검증-보고서.md';

function releaseCycleGraph() {
  const d = new Drawing('예약 메모 변경의 검증 순서를 계획하고, 후보별 관찰로 배포 여부를 권고하며, 지난 실패를 다음 후보의 첫 시험에 반영합니다.');
  d.node('request','input.user_request','검토할 후보판 받기',0,2,{question});
  d.node('current','data.transform','현재 요청 구분',1,3,{operation:'rename',target:'request'});
  d.step('request','current');
  d.node('recall','memory.access','지난 후보의 검증 기록 읽기',1,1,{operation:'read',key:memory});
  d.order('current','recall');
  d.node('plan','data.validate','후보판과 기억으로 첫 검증 정하기',2,2,{releaseCycleRule:'plan',requiredFields:['request'],types:{request:'string'}});
  d.order('recall','plan');
  d.data('current','plan');
  d.data('recall','plan','previous');
  d.node('known','control.branch','대상 후보가 정해졌나요?',3,2,{operator:'truthy',path:'candidate',yesLabel:'후보 확인',noLabel:'후보 지정 필요'});
  d.step('plan','known');
  d.node('clarify','data.transform','후보 지정 방법 안내',4,4,{operation:'select',path:'prompt'});
  d.order('known','clarify','no');
  d.data('plan','clarify');
  d.node('clarify-answer','output.answer','후보 지정 안내 전달',5,4);
  d.step('clarify','clarify-answer');

  d.node('planner','agent.delegate','검증 계획 담당',4,1,{
    role:'검증 계획 담당',instruction:'이번 후보와 첫 검증, 이전 실패 근거를 읽고 개발 담당이 고칠 범위와 검토 담당이 재현할 두 시험을 분담하세요. 이전 담당자의 다음 계획 제안(previousImprovement)이 있으면 어느 검증 방법이나 담당 배정에 반영했는지 밝혀 주세요. 주어진 첫 시험을 유지하고 이전 기록이 비어 있으면 기본 순서를 사용하세요.'});
  d.order('known','planner','yes');
  d.data('plan','planner');
  d.node('priority','control.branch','지난 실패를 먼저 검증할까요?',5,1,{
    operator:'truthy',path:'regression',yesLabel:'회귀 검증 설계',noLabel:'기본 검증 설계'});
  d.order('planner','priority');
  d.data('plan','priority');
  for (const [id,role,route,row,instruction] of [
    ['baseline','기본 검증 설계 담당','no',2,'정상 메모를 먼저, 공백 입력을 다음에 검사하도록 설계하세요. 각 시험의 입력·기대 결과와 저장 횟수를 전달하세요.'],
    ['regression','회귀 검증 설계 담당','yes',0,'대표가 지난 판의 실제 실패로 배정한 시험을 먼저 재현하고 나머지 한 항목을 회귀 검사하도록 설계하세요. 어떤 관찰 때문에 순서가 바뀌었는지 명시하세요.'],
  ] as const) {
    d.node(id,'agent.delegate',role,6,row,{role,instruction});
    d.order('priority',id,route);
    d.data('planner',id);
    d.data('plan',id,'question');
  }
  d.node('design','data.transform','선택된 설계 인계',7,1,{operation:'text'});
  d.step('baseline','design');
  d.step('regression','design');
  d.node('developer','agent.delegate','예약 메모 개발 담당',8,1,{
    role:'예약 메모 개발 담당',instruction:[
      '설계에서 넘긴 대상 후보, 시험 순서와 기대값을 받아 입력을 정리하고 저장 호출을 중단할 위치를 검토하세요. 작업실에서는 예제의 조작 절차와 기대값을 제공하고 실제 관찰은 다음 단계에서 받습니다.',
      '내보낸 Agent에서 후보 C를 요청하면 booking-memo.mjs를 수정하기 전에 node --test booking-memo.test.mjs로 현재 실패와 저장 호출 횟수를 기록하세요. 후보 D를 요청하면 같은 파일에 수정을 적용하고 같은 시험을 재실행하세요. 기대값을 유지하고 실제 관찰을 검증 담당에게 인계하세요.',
    ].join('\n')});
  d.step('design','developer');
  d.data('plan','developer','question');
  d.node('test-prompt','data.transform','첫 검증과 필요한 근거 안내',9,1,{operation:'select',path:'prompt'});
  d.order('developer','test-prompt');
  d.data('plan','test-prompt');
  d.node('observations','input.form','후보별 저장 요청 횟수 받기',10,1,{
    prompt:'{{input}}',fields:[{name:'검증 기록',multiline:true}]});
  d.step('test-prompt','observations');
  d.node('assess','data.validate','이번 후보의 실측과 검증 순서 대조',11,1,{releaseCycleRule:'observations',requiredFields:['검증 기록'],types:{'검증 기록':'string'}});
  d.step('observations','assess');
  d.data('plan','assess','plan');
  d.node('report','data.transform','현재 판의 배포 근거 꺼내기',12,1,{operation:'select',path:'report'});
  d.step('assess','report');
  d.node('reviewer','agent.delegate','검증 근거 검토 담당',13,1,{
    role:'검증 근거 검토 담당',instruction:'이번 후보의 검증 보고서를 개발 담당의 변경안과 대조하세요. R1과 R2에서 실제 관찰이 있는 항목만 인용하고, 기대값이나 이전 후보의 결과로 빠진 관찰을 채우지 마세요. 확정한 권고와 다음에 확인할 근거를 개선 담당에게 전달하세요.'});
  d.step('report','reviewer');
  d.data('developer','reviewer','question');
  d.node('has-record','control.branch','이번 후보에 남길 실측이 있나요?',14,1,{
    operator:'truthy',path:'remember',yesLabel:'실측과 개선 제안 저장',noLabel:'이전 기록 유지'});
  d.order('reviewer','has-record');
  d.data('assess','has-record');
  d.node('record','data.transform','현재 판의 관찰만 선택',15,0,{operation:'select',path:'verifiedRecord'});
  d.order('has-record','record','yes');
  d.data('assess','record');
  d.node('remember-observations','memory.access','확인된 원본 관찰 기억하기',16,0,{operation:'write',key:'예약 메모 검증 원문'});
  d.step('record','remember-observations');
  d.node('learning-input','data.transform','원본 관찰과 검토 결과 전달',17,0,{operation:'text'});
  d.step('remember-observations','learning-input');
  d.data('reviewer','learning-input');
  d.node('learn','agent.delegate','개선 계획 담당',18,0,{role:'개선 계획 담당',instruction:[
    '검토 결과에서 다음 변경에도 다시 확인할 점검 기준 한 가지를 근거와 함께 도출하세요. 재현할 입력·확인할 요청 횟수·담당자를 지정해 다음 계획으로 넘기세요.',
    '본문은 “다음 계획 제안”으로 시작하세요. 미확인 항목은 미확인으로 남기고 배포 권고를 새로 판정하거나 실제 배포를 수행하지 마세요.',
  ].join('\n')});
  d.step('learning-input','learn');
  d.data('report','learn','question');
  d.node('improvement','data.validate','검증된 관찰과 개선 제안 묶기',19,0,{
    releaseCycleRule:'improvement',requiredFields:['candidate','observations'],types:{candidate:'string',observations:'array'}});
  d.order('learn','improvement');
  d.data('remember-observations','improvement');
  d.data('learn','improvement','improvement');
  d.node('remember','memory.access','이번 관찰과 다음 계획을 함께 기억하기',20,0,{operation:'write',key:memory});
  d.step('improvement','remember');
  d.node('summary','data.transform','이번 판단과 다음 계획 모으기',21,1,{operation:'text'});
  d.order('remember','summary');
  d.order('has-record','summary','no');
  d.data('report','summary');
  d.data('learn','summary');
  d.node('file','file.create','후보 검증 보고서 만들기',22,1,{format:'markdown',fileName});
  d.node('answer','output.answer','다음 계획과 검증 보고서 전달',23,1);
  d.step('summary','file');
  d.step('file','answer');

  d.doc('criteria','예약 메모의 두 배포 기준','R1 · “  오후  예약  ”을 입력하면 오류 없이 “오후  예약”을 한 번 저장한다. 내부 공백 두 칸을 유지한다.\nR2 · 공백 세 칸을 입력하면 “메모를 입력해 주세요”를 표시하고 저장 요청을 보내지 않는다.',7,4,'developer');
  for (const id of ['planner','baseline','regression','reviewer']) d.edge('criteria',id,'reference','ref','context');
  attachLessonSkill(d,'ruflo-review-coordinator',{title:'Ruflo식 검토팀 조율',example:'대표가 이전 실패로 검증 순서를 바꾸고 개선 담당이 이번 관찰을 다음 계획에 넘깁니다.'},4,0,'planner','learn');
  attachLessonSkill(d,'tdd',{title:'tdd',example:'두 설계 담당과 개발 담당이 같은 입력·기대값으로 수정 전 실패와 수정 후 결과를 비교합니다.'},7,3,'baseline','regression','developer');
  attachLessonSkill(d,'code-review',{title:'code-review',example:'검증 담당이 현재 후보의 오류 문구와 실제 저장 요청 횟수를 함께 대조합니다.'},13,3,'reviewer');
  return d.graph;
}

export const releaseReviewCycleTemplate:Lesson = {
  id:'release-review-cycle',topic:'소프트웨어 개발',level:'전문가',title:'지난 검토로 다음 변경 계획을 어떻게 세울까?',
  description:'후보 C의 저장 요청을 직접 세고, 같은 시험 대화에서 그 실패가 후보 D의 첫 검증과 개발 담당의 수정 계획을 어떻게 바꾸는지 확인합니다.',
  goal:'계획·라우팅·설계·개발·검증·기억·학습·개선의 결과가 다음 계획에 전달되는 경로를 설명합니다.',
  task:'후보 C에서 공백 입력의 실패를 관찰하고, 같은 대화에서 후보 D의 첫 검증과 두 후보의 배포 권고를 비교하세요.',
  question,steps:[
    '내 사본으로 시작한 뒤 시험 실행에서 “후보 C를 검토해 주세요.”를 보내세요. 첫 검증과 다음 검증을 확인하세요.',
    '예약 메모 실습에서 후보 C를 고르고 정상 메모 검증과 공백 입력 검증을 차례로 실행하세요. 오류 문구와 저장 요청 횟수를 확인한 뒤 검증 기록 JSON을 복사해 대기 중인 ‘검증 기록’에 붙여 넣고 같은 실행을 이어가세요.',
    '같은 시험 대화에서 “후보 D를 검토해 주세요.”를 새 질문으로 보내세요. C의 관찰을 근거로 공백 입력이 첫 검증에 배정되었는지 확인하세요. 실습의 후보를 D로 바꾸어 두 검증을 그 순서로 실행하고 D의 기록을 제출하세요.',
    '두 후보의 검증 보고서에서 저장 횟수와 배포 권고를 대조하세요. 내보낸 Agent에서는 동봉한 booking-memo.mjs를 수정하고 node --test booking-memo.test.mjs로 같은 시험을 다시 실행하세요.',
  ],skillSteps:['검증 계획 담당과 개선 계획 담당의 Ruflo식 검토팀 조율, 설계·개발 담당의 tdd, 검증 담당의 code-review를 확인하세요.'],
  checks:['C의 실패 입력과 저장 요청 횟수가 D의 첫 검증 근거에 나옵니다. 새 시험 대화에서 D부터 시작하면 기본 순서로 계획합니다.',
    '현재 후보의 두 관찰, 저장한 본문과 요청 횟수를 검증합니다. 다른 판의 기록이나 누락된 관찰은 배포 보류의 사유가 됩니다.'],
  sampleCase:{title:'예약 메모 후보 C의 저장 요청 검토',expected:'두 검증을 실행해 공백 입력에도 저장을 시도한 관찰을 제출하면 후보 C의 배포를 보류합니다. 같은 시험 대화의 후보 D는 공백 입력을 첫 검증으로 배정합니다.'},
  example:'후보 C의 공백 입력에서 저장 요청이 1회 발생하면 다음 후보의 첫 시험으로 그 입력을 배정합니다. 후보 D의 요청이 0회이고 정상 메모도 기대대로 저장되었는지 직접 확인하세요.',
  examples:[],graph:releaseCycleGraph(),
};
