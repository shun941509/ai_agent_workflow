import type {Lesson} from '../../domain/types';

type LessonResult = {
  scenario?: string;
  output: string;
  fileName?: string;
  artifact?: {href: string; label: string};
};

// Keep authored examples where they describe the output. These entries add the
// result of a later step when the lesson example starts with a reply or an instruction.
const lessonResults: Record<string, Partial<LessonResult> | undefined> = {
  intro: {scenario:'작업 지시에 원문 인용을 추가한 뒤'},
  beginner: {fileName:'대출안내.txt'},
  intermediate: {
    scenario:'중앙점 분실물 안내문을 보내 같은 실행을 마친 뒤',
    output:'중앙점에서는 분실물을 14일간 보관합니다.\n“분실물은 14일간 보관합니다.”',
  },
  'library-visit': {
    scenario:'수령 규정 2판으로 토요일 방문을 안내한 결과',
    output:'방문 시간: 중앙도서관은 토요일 오전 10시부터 오후 4시까지 엽니다.\n준비물: 등록된 학생증도 가능합니다.\n예약 내역: 어린 왕자 (중앙도서관)',
  },
  parallel: {
    scenario:'회원증 담당 자료 연결을 해제한 뒤',
    output:'토요일에는 오전 10시부터 오후 4시까지 방문할 수 있습니다. 첫 회원증 발급에 필요한 준비물은 확인이 필요합니다.',
  },
  'peer-review': {
    scenario:'두 담당자가 서로의 안내문을 검토한 뒤',
    output:'토요일에는 오전 10시부터 오후 4시까지 엽니다. 회원증을 처음 만들 때는 신분증을 가져오세요.\n사실 검토 담당: 토요일 폐관 시각을 오후 6시에서 오후 4시로 고쳤습니다.\n안내문 편집 담당: 토요일 운영시간과 신분증 안내를 도서관 원문과 대조했습니다.',
  },
  dynamic: {
    scenario:'총 2명 · 동시 1명 · 확인한 결과 수집',
    output:'중앙도서관 · 확인: “중앙도서관은 평일 오전 9시에 엽니다.”\n강변도서관 · 근거 부족: 기본 자료에서 운영 정보를 확인할 수 없습니다.\n호수도서관·숲도서관 · 선택 제외',
  },
  release: {
    scenario:'대출 한도만 바꾸기로 한 2판의 게시 판단',
    output:'게시 보류 · 1판 유지\n대출 한도는 1판 3권, 2판 5권으로 승인된 변경과 일치합니다. 일요일은 1판에서 휴관이지만 2판은 오전 10시부터 오후 4시까지 연다고 안내합니다. 2판의 일요일 규정을 고친 후 다시 시험합니다.',
  },
  'event-registration-questions': {
    output:'확정된 규칙: 정원이 찬 뒤에도 대기 신청을 받습니다.\n운영팀에 확인할 질문: 취소 자리가 생기면 대기자 중 누구에게 먼저 연락할까요?',
    fileName:'운영팀-질문지.md',
  },
  'sw-release-notes': {fileName:'업데이트안내.md'},
  'release-change-review': {
    output:'후보 B · 배포 권고\nR1: 앞뒤 공백을 제거한 메모를 한 번 저장하고, 내부 공백은 유지했습니다.\nR2: 공백 입력에는 오류를 표시했고 저장 요청은 0회였습니다.',
    fileName:'배포-판단-보고서.md',
  },
  'release-review-cycle': {
    output:'후보 C · 배포 보류: 공백 입력에서 저장 요청이 1회 발생했습니다.\n후보 D의 첫 검증 · 공백 입력: 오류를 표시했고 저장 요청은 0회였습니다. 정상 메모는 내부 공백을 유지한 채 한 번 저장했습니다.',
    fileName:'후보-검증-보고서.md',
  },
  'sw-release-impact': {
    output:'첫 조사 · 목록과 상세는 통과. 완료한 일의 예약 알림이 발송되지 않는지 확인할 기록이 없습니다.\n자료 보완 뒤 · 목록, 상세, 알림 모두 통과했습니다. 검색은 두 조사 모두 선택한 범위에서 제외됐습니다.',
  },
  'purchase-budget-reservation': {
    output:'예산 시스템이 확보를 확정합니다. 잔액 100,000원에서 70,000원 요청 한 건만 확보하고 다른 한 건에는 예산 부족을 반환합니다. 성공한 요청을 다시 보내면 최초 결과를 돌려주며 잔액은 30,000원입니다.',
    fileName:'예산-확보-API-계약서.md',
  },
  'web-design-component': {fileName:'컴포넌트-개선.md'},
  'web-design-tdd-review': {
    output:'변경 전 · 배송 중 필터를 선택해도 버튼에 선택 표시가 없어 테스트가 실패했습니다.\n변경 후 · 필터 상태를 기준으로 선택 표시를 갱신해 테스트를 통과했습니다. Tab으로 포커스를 옮겨도 배송 중 선택과 ORD-1002 한 건은 유지됩니다. ‘전체’를 선택하면 주문 3건이 돌아옵니다.',
  },
  'web-design-review-followup': {
    output:'코딩 규칙 재검토 · 선택 표시를 따로 저장하던 값을 제거하고 필터 상태에서 표시를 계산합니다.\n개선 기준 재검토 · ‘전체’를 다시 선택하면 주문 3건이 나오고 ‘전체’ 버튼에만 선택 표시가 남습니다.',
  },
  'equipment-return-questions': {
    output:'받는 사람: 반납 검수 담당자\n먼저 확인할 일: 오늘 노트북 본체만 받았을 때 창구 기록에 어떤 상태를 적어야 하나요?',
    fileName:'중급-담당자-확인-질문.md',
  },
  'equipment-return-terms': {
    output:'용어집 · 반납 접수는 본체를 받은 시점, 반납 완료는 구성품 점검을 마친 시점입니다.\n판단 규칙 · 본체만 돌아온 노트북은 접수로 기록합니다. 충전기가 없는 장비의 재대여 가능 여부는 미확정입니다.',
  },
  'equipment-return-cases': {
    scenario:'C의 정상 점검은 확인되고 재대여 기준은 합의하지 못한 경우',
    output:'C 노트북 · 반납 상태: 미확정 → 완료. 장비 담당자가 정상 점검을 마쳤다고 회신했습니다.\n재대여 가능 여부: 미확정 유지. 공통 승인 기준을 합의하지 못했습니다.',
    fileName:'사례별-최종-판정표.md',
  },
  'equipment-relending-agreement': {
    scenario:'정상 점검 결과를 재대여 승인 조건으로 합의한 경우',
    output:'기존 장비 · 점검 완료만 기록되어 있습니다. 정상 결과가 확인될 때까지 재대여 여부는 미확정입니다.\n새 장비 E · 본체와 충전기 대조, 정상 점검 결과가 기록되어 있어 재대여를 승인합니다.',
    fileName:'기존-신규-사례-재판정표.md',
  },
  'equipment-return-inventory': {
    output:'B-08 태블릿 · 검수 대기 · 재대여 보류\n최초 목록과 현재 목록이 같습니다. 수신 기록 0건, 처리 이력 0건입니다.',
    fileName:'장비-반납-목록.json',
  },
  'equipment-inspection-first': {
    output:'B-08 태블릿 · 검수 완료 · 재대여 보류\n검수 알림 한 건의 수신 기록과 처리 이력에 같은 장비 번호와 알림 ID가 남았습니다.',
    fileName:'검수-알림-1회-기록.json',
  },
  'equipment-inspection-compare': {
    output:'B-08 태블릿 · 검수 대기 → 완료. 재대여 승인은 보류로 유지됐습니다.\n처리 이력 · 0건 → 1건. 수신 기록과 처리 이력의 알림 ID가 같습니다.',
    fileName:'검수-알림-전후-검증.md',
  },
  'equipment-inspection-web': {
    output:'A-17 노트북 · 검수 완료 · 재대여 미승인\n같은 알림을 두 번 받았지만 처리 이력은 1건입니다. 다른 장비의 상태는 바뀌지 않았습니다.',
    fileName:'검수-알림-개발-보고서.md',
  },
  'equipment-inspection-recovery': {
    output:'저장 전 실패 · 첫 시도에는 상태·순번과 처리 이력이 유지됐습니다. 재전송에 처음 반영됐습니다.\n응답 유실 · 첫 시도에 검수가 완료됐습니다. 재전송은 중복으로 처리돼 이력이 추가되지 않았습니다.',
    fileName:'시도별-검증-보고서.md',
  },
  'interview-onboarding-guide': {
    output:'교대 수첩에서 송장을 기다리는 주문 번호를 먼저 읽어 보세요.\n주황 바구니에는 포장을 마치고 송장을 기다리는 상자가 있습니다. 상자를 꺼내기 전에 교대 수첩의 주문 번호와 상자 옆면의 번호를 맞춰 보세요.',
    fileName:'신입-안내문.md',
  },
  'internal-training-change-notice': {fileName:'사내-교육-변경-공지.md'},
  'management-report': {
    output:'마지막 달 매출은 173.56억원으로 목표 176.39억원보다 2.83억원 낮았습니다. 목표와의 격차가 가장 큰 제어장치 사업부는 실적 42.66억원, 목표 45.52억원입니다. 단가와 출하량이 각각 얼마나 영향을 미쳤는지 추가 자료를 요청합니다.',
    artifact:{href:'/report-examples/management/preview.pdf', label:'완성 보고서 26장 보기'},
  },
  'data-presentation': {
    scenario:'가상 제조사 데이터로 만든 본문 26장 중 첫 장',
    output:'매출 목표 달성률 98.4%, 영업이익률 16.2%\n당월 매출은 173.6억이며, 제어장치의 목표 대비 차이는 -2.9억입니다.\n출처: 가상 제조사 예제 데이터 · 월별실적, 2025년 12월',
    fileName:'발표자료.pptx',
  },
  'weekly-operations-review': {
    output:'1주차 · 근거부터 확인. 보고서의 합계 22건을 원자료의 20건으로 정정했습니다.\n2주차 · 수치부터 확인. 출처가 빠진 주장은 근거 보완 담당에게 전달했습니다.\n3주차 · 오류는 1건씩 누적됐으며, 최근에 빠진 근거부터 검토했습니다. 이번 주에 별도 보완은 필요하지 않았습니다.',
    fileName:'주간-운영-검토.md',
  },
  'wafer-metrology-comparison': {fileName:'교대-인계서.md'},
  'process-metrology-issue': {fileName:'공정-이슈-카드.md'},
};

export function lessonResult(lesson: Omit<Lesson, 'graph'>): LessonResult {
  return {
    scenario: lesson.sampleCase?.title ?? lesson.question,
    output: lesson.example,
    ...lessonResults[lesson.id],
  };
}
