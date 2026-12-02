import {Drawing} from './template-drawing';
import {attachLessonSkill} from './lesson-skills';
import type {Lesson} from './types';

const question = [
  '팀 회의에서 다음 두 장을 순서대로 발표합니다. 각 장의 핵심 메시지가 수치와 출처에 맞는지 검토해 주세요.',
  '1. 이용 건수는 4월 800건에서 5월 1,000건으로 늘었다. 출처: 가상 예제, 월간 이용 집계 Excel.',
  '2. 5월의 추가 이용 200건 중 재방문 이용이 150건이다. 출처: 가상 예제, 이용 유형별 SQL 조회 결과.',
].join('\n');

const d = new Drawing('여러 자료의 수치를 검토하고 장별 제목, 핵심 메시지, 근거와 출처를 발표 순서대로 정리합니다.');
d.node('input','input.user_request','원자료 또는 발표 구성안',0,0,{question});
d.node('analysis','ai.single_task','발표 근거 검토',1,0,{
  goal:'분석 질문을 자료에 대조해 장별로 확인할 수 있는 근거를 정리합니다.',
  instruction:'발표 구성안이 있으면 모든 장의 순서와 제목을 유지하고 각 장의 출처·수치·비교 기준을 원문에서 검산하세요. 원자료만 있으면 실제 필드로 답할 수 있는 질문과 장별 근거를 제안하세요. 출처 간 차이가 있으면 기간, 집계 대상, 갱신 시점을 대조하세요. 해소되지 않은 차이가 결론을 바꾸면 두 값과 출처를 제시해 판단을 요청하세요.',
  criterion:'각 장에 해당 자료의 출처와 확인된 근거가 남습니다.',
});
d.node('outline','ai.single_task','발표 구성안 정리',2,0,{
  goal:'청중이 각 장에서 확인할 핵심 메시지와 근거를 발표 순서대로 정리합니다.',
  instruction:'각 장의 제목, 핵심 메시지, 근거 수치와 출처를 한 행에 담으세요. 사용자가 정한 제목, 메시지와 장 순서를 보존하세요. 수치를 확인하기 어려운 장에는 추가로 필요한 자료를 적으세요. 표지에는 분석 질문이나 사용자가 선택한 제목을 쓰세요.',
  criterion:'구성안의 각 장에서 제목, 핵심 메시지와 이를 뒷받침하는 근거를 함께 확인할 수 있습니다.',
});
d.node('output','output.answer','발표 구성안 전달',3,0);
d.step('input','analysis'); d.step('analysis','outline'); d.step('outline','output');
attachLessonSkill(d,'verification-before-completion',{
  title:'발표 근거 검산', example:'발표할 수치의 기간과 단위를 원자료에서 확인합니다.',
},1,1,'analysis');
attachLessonSkill(d,'internal-comms',{
  title:'핵심 메시지 정리', example:'청중이 판단할 내용을 각 장의 근거 수치와 연결합니다.',
},2,1,'outline');

export const dataPresentationTemplate:Lesson = {
  id:'data-presentation', title:'데이터를 분석하고 발표 자료를 만들기', topic:'업무 글쓰기', level:'고급',
  description:'여러 출처의 데이터를 분석하고, 각 장의 핵심 메시지와 근거를 담은 PowerPoint 또는 정적 웹페이지를 만듭니다.',
  goal:'청중에게 보여 줄 근거와 순서를 정하고, 같은 구성안으로 슬라이드 또는 웹페이지를 완성합니다.',
  task:'발표 자료 만들기를 열어 예제 구성안을 보거나 내 자료를 추가하세요. 장별 제목과 핵심 메시지를 고치고 발표할 순서대로 파일을 만드세요.',
  question, steps:[
    '‘발표 자료 만들기 열기’에서 각 장의 제목과 근거를 읽으세요. 내 자료로 발표하려면 파일, 웹 주소 또는 복사한 원문을 추가하세요.',
    '구성안에서 ‘내용 편집’을 열어 장 제목과 핵심 메시지를 고치세요. 청중에게 먼저 보여 줄 장을 위로 옮기고 근거와 출처를 확인하세요.',
    '표지에는 분석 질문을 사용하거나 근거가 확인된 결론을 선택하세요. 슬라이드로 발표하려면 ‘PPT 만들기’를 누르세요. 웹페이지로 보려면 ‘정적 웹 만들기’를 누르고 미리보기를 열거나 HTML 파일을 내려받으세요.',
    '작업실 Agent의 검토가 필요하면 사본에서 원자료나 확정한 구성안을 질문으로 보내세요. Agent가 수치를 대조하고 장별 메시지와 근거를 발표 순서대로 정리합니다.',
  ], checks:['수정한 제목과 핵심 메시지가 PowerPoint와 웹페이지에 표시됩니다.','내려받은 HTML의 목차로 원하는 장을 찾아 근거와 출처를 확인할 수 있습니다.','장을 옮기면 그 장의 표와 차트도 함께 이동합니다.'],
  example:'매출 증가율을 설명하는 장을 전체 현황 앞으로 옮기면 PowerPoint의 첫 본문과 웹 목차의 첫 본문이 모두 매출 증가율로 시작합니다.',
  examples:[], graph:d.graph,
};
