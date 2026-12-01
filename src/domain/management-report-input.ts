export const REPORT_SAMPLE_PERIOD = '2024-01 ~ 2025-12';

const textColumns = [
  ['month', '기준월', 'YYYY-MM', '실적 마감월. 사업부마다 같은 24개월을 입력합니다.'],
  ['division', '사업부', '명칭', '월별 집계의 단위. 한 달에 사업부당 한 행입니다.'],
  ['product', '제품군', '명칭', '해당 행 매출을 귀속할 제품군입니다.'],
  ['customer', '고객군', '명칭', '해당 행 매출을 귀속할 고객군입니다.'],
  ['region', '매출 지역', '명칭', '해당 행 매출을 귀속할 지역입니다.'],
  ['project', '개선 과제', '명칭', '사업부의 대표 품질 개선 과제입니다.'],
  ['owner', '담당 조직', '명칭', '실행 책임을 맡는 팀입니다.'],
  ['start', '착수월', 'YYYY-MM', '과제 일정의 첫 달입니다.'],
] as const;

const numberColumns = [
  ['sales', '매출', '억원', '당월 인식한 매출입니다.'],
  ['salesTarget', '매출 목표', '억원', '당월 승인 목표입니다.'],
  ['material', '재료비', '억원', '당월 손익 중 매출량에 비례한다고 가정하는 비용입니다.'],
  ['labor', '인건비', '억원', '당월 손익의 인건비입니다.'],
  ['other', '기타 영업비용', '억원', '재료비와 인건비를 제외한 영업비용 전체입니다.'],
  ['budget', '투자 예산', '억원', '당월 승인한 투자 집행 한도입니다.'],
  ['spend', '투자 집행액', '억원', '당월 투자 지출입니다. 손익 산식과 별도로 집계합니다.'],
  ['units', '생산수량', '개', '검사 대상인 완성품 전수입니다.'],
  ['unitsTarget', '생산 목표', '개', '당월 생산 계획입니다.'],
  ['workHours', '직접 작업시간', '인시', '투입 인원별 직접 작업시간의 합입니다.'],
  ['scheduled', '설비 계획시간', '시간', '공장 설비별 예정 가동시간의 합입니다.'],
  ['running', '실가동시간', '시간', '계획시간 내에서 실제로 가동한 시간입니다.'],
  ['sizeDefect', '치수 불량', '개', '불량품당 대표 원인 유형을 한 번만 집계합니다.'],
  ['surfaceDefect', '표면 불량', '개', '서로 중복되지 않는 불량품 수입니다.'],
  ['assemblyDefect', '조립 불량', '개', '서로 중복되지 않는 불량품 수입니다.'],
  ['otherDefect', '기타 불량', '개', '서로 중복되지 않는 불량품 수입니다.'],
  ['orders', '납기 도래 주문', '건', '당월 약속 납기가 도래한 주문입니다.'],
  ['onTime', '정시 납품', '건', '납기 도래 주문 중 기한 내 납품한 건입니다.'],
  ['requests', '업무 접수', '건', '당월 신규 접수한 운영 요청입니다.'],
  ['closed', '업무 처리', '건', '이월분을 포함해 당월 처리 완료한 요청입니다.'],
  ['leadDays', '총 처리일수', '건·일', '당월 완료 요청별 처리 소요일수의 합입니다.'],
  ['steps', '전체 단계', '개', '대표 과제 기준 전체 검수 단계 수입니다.'],
  ['done', '완료 단계', '개', '월말 현재 누적 검수 완료 단계입니다.'],
  ['planned', '계획 단계', '개', '월말까지 완료 예정이었던 누적 단계입니다.'],
  ['duration', '계획 기간', '개월', '착수월 포함 계획 기간입니다. 1~36개월입니다.'],
  ['cost', '개선 소요액', '억원', '향후 비교할 개선안의 일회성 투입 가정입니다.'],
  ['reduction', '불량 감축 가정', '%', '1년간 줄일 수 있다고 가정한 불량품 비율입니다. 20은 20%입니다.'],
  ['unitLoss', '건당 회피비용', '만원/개', '불량품 1개 감소 시 회피할 수 있는 비용 가정입니다.'],
] as const;

type TextKey = typeof textColumns[number][0];
export type NumberKey = typeof numberColumns[number][0];
export type ReportRow = Record<TextKey, string> & Record<NumberKey, number>;
export const reportColumns = [...textColumns, ...numberColumns].map(([key, label, unit, description]) => ({key, label, unit, description}));

export function monthIndex(value: string): number {
  const [year, month] = value.split('-').map(Number);
  return year * 12 + month - 1;
}
export function monthName(index: number): string {
  return String(Math.floor(index / 12)) + '-' + String(index % 12 + 1).padStart(2, '0');
}

export function defects(row: ReportRow): number {
  return row.sizeDefect + row.surfaceDefect + row.assemblyDefect + row.otherDefect;
}

export function sampleReportRows(): ReportRow[] {
  const segments = [
    ['정밀부품', '구동 모듈', '장비사', '국내', '치구 교정', '생산기술팀'],
    ['산업센서', '압력 센서', '자동차사', '유럽', '표면 검사', '품질팀'],
    ['제어장치', '제어 보드', '자동화사', '북미', '조립 표준화', '제조팀'],
  ];
  const round = (v: number) => Math.round(v * 100) / 100;
  return Array.from({length:24}, (_, i) => segments.map(([division, product, customer, region, project, owner], d) => {
    const month = monthName(monthIndex('2024-01') + i);
    const cycle = Math.sin((i % 12 - 2) * Math.PI / 6);
    const volume = 1 + i * [0.009, 0.006, 0.004][d] + cycle * .065 + (i % 12 === 11 ? .09 : 0);
    const units = Math.round([32400, 21100, 15400][d] * volume);
    const sales = round(units * [0.00189, 0.00226, 0.00248][d]);
    const idle = Math.round([220, 195, 160][d] + Math.abs(cycle) * 40 + (d === 1 && i >= 20 ? 65 : 0));
    const scheduled = [1860, 1580, 1220][d] + (i % 3) * 24;
    const orders = Math.round(units / [245, 182, 153][d]);
    const requests = [82, 68, 55][d] + i % 6;
    const closed = requests + (i % 4 - 1) * 2 - (d === 1 ? 4 : 0);
    const yearStart = month.slice(0, 4) + '-' + ['07', '08', '09'][d];
    const phase = Math.max(0, monthIndex(month) - monthIndex(yearStart) + 1);
    const steps = [12, 10, 8][d];
    const planned = Math.min(steps, phase * 2);
    return {
      month, division, product, customer, region, project, owner, start:yearStart,
      sales, salesTarget:round([66, 49, 40][d] * (1 + .006 * i)),
      material:round(sales * ([.47,.53,.50][d] + .009 * cycle)), labor:round([16.2,11.6,9.3][d] * (1 + .003 * i)),
      other:round([8.1,6.1,5.2][d] * (1 + .004 * i)), budget:round([3.2,2.6,2.0][d] + .15 * (i % 3)),
      spend:round([3.03,2.73,1.76][d] + .18 * (i % 3)), units, unitsTarget:Math.round([34100,22500,16500][d] * (1 + i * .004)),
      workHours:Math.round(units / ([6.5,5.7,5.2][d] + i * .023)), scheduled, running:scheduled - idle,
      sizeDefect:Math.round(units * [.009,.005,.003][d] * (1 - .011 * i)),
      surfaceDefect:Math.round(units * [.003,.009,.002][d] * (d === 1 && i > 20 ? 1.24 : 1)),
      assemblyDefect:Math.round(units * [.002,.002,.007][d] * (1 - .007 * i)), otherDefect:Math.round(units * .0018),
      orders, onTime:Math.round(orders * ([.965,.925,.95][d] + cycle * .009)), requests, closed, leadDays:Math.round(closed * ([3.9,5.2,4.7][d] - .02 * i)),
      steps, planned, done:Math.max(0, planned - (phase > 2 ? [1,2,0][d] : 0)), duration:[8,10,14][d], cost:[.92,.68,.63][d],
      reduction:[18,25,14][d], unitLoss:[5.6,8.4,7.2][d],
    };
  })).flat();
}

const integers = new Set<NumberKey>(['units','unitsTarget','sizeDefect','surfaceDefect','assemblyDefect','otherDefect','orders','onTime','requests','closed','steps','planned','done','duration']);

export function validateReportRows(raw: unknown): ReportRow[] {
  if (!Array.isArray(raw) || !raw.length || raw.length > 96) throw new Error('연속 24개월의 월별실적을 입력하세요. 월별로 1~4개 사업부를 지원합니다.');
  const byMonth = new Map<string, Set<string>>();
  const records = raw.map((item, index) => {
    const location = '월별실적 ' + (index + 2) + '행';
    if (item === null || typeof item !== 'object' || Array.isArray(item)) throw new Error(location + ' 형식을 확인하세요.');
    const value = (key:string, label:string): unknown => Object.hasOwn(item,key) ? item[key] : item[label];
    const row = {} as ReportRow;
    for (const [key,label] of textColumns) {
      const field = value(key,label);
      if (typeof field !== 'string' || !field.trim() || field.trim().length > 24 || /[\u0000-\u001f]/.test(field)) throw new Error(location + '의 ' + label + '에 1~24자의 텍스트가 필요합니다.');
      row[key] = field.trim();
    }
    for (const key of ['month','start'] as const) {
      if (!/^(?:19|20)\d{2}-(?:0[1-9]|1[0-2])$/.test(row[key])) throw new Error(location + '의 기준월·착수월은 YYYY-MM으로 입력하세요.');
    }
    for (const [key,label] of numberColumns) {
      const field = value(key,label);
      if (typeof field !== 'number' || !Number.isFinite(field) || field < 0 || field > 1e12 || (integers.has(key) && !Number.isInteger(field))) throw new Error(location + '의 ' + label + ' 숫자를 확인하세요. 누락과 음수는 허용하지 않습니다.');
      row[key] = field;
    }
    if (row.running > row.scheduled || row.onTime > row.orders || defects(row) > row.units || row.done > row.steps || row.planned > row.steps || row.reduction > 100 || row.duration < 1 || row.duration > 36 || (!row.closed && row.leadDays)) throw new Error(location + '의 부분합, 감축 가정 또는 계획 기간이 허용 범위를 벗어났습니다.');
    const divisions = byMonth.get(row.month) ?? new Set<string>();
    if (divisions.has(row.division)) throw new Error(location + '에 같은 기준월과 사업부가 중복되었습니다.');
    divisions.add(row.division);
    byMonth.set(row.month, divisions);
    return row;
  });
  const months = [...byMonth.keys()].sort();
  if (months.length !== 24 || monthIndex(months[23]) - monthIndex(months[0]) !== 23) throw new Error('전년·전월 비교를 위해 연속 24개월이 필요합니다.');
  const first = byMonth.get(months[0])!;
  if (first.size > 4 || [...byMonth.values()].some(group => group.size !== first.size || [...first].some(value => !group.has(value)))) throw new Error('모든 기준월에 같은 1~4개 사업부를 각각 한 번씩 입력하세요.');
  return records.sort((a,b) => a.month.localeCompare(b.month) || a.division.localeCompare(b.division, 'ko'));
}

export const reportDefinitions = [
  ['영업이익', '매출 − 재료비 − 인건비 − 기타 영업비용', '억원'],
  ['영업이익률', '영업이익 합계 ÷ 매출 합계 × 100. 각 사업부 비율의 단순평균은 사용하지 않습니다.', '%'],
  ['목표 달성률', '동일 범위 실적 합계 ÷ 목표 합계 × 100', '%'],
  ['증감률', '(당기 − 비교기) ÷ 비교기 × 100. 비교기가 0이면 산출 불가로 표기합니다.', '%'],
  ['비율 차이', '당기 비율 − 비교기 비율. 비율 간의 차이는 퍼센트포인트로 표시합니다.', '%p'],
  ['투자 집행률', '투자 집행액 ÷ 투자 예산 × 100. 손익 비용과 별도입니다.', '%'],
  ['생산성 / 가동률', '생산수량 ÷ 직접 작업시간 / 실가동시간 ÷ 계획시간 × 100', '개/인시, %'],
  ['불량률 / 누적 점유율', '대표 유형별 불량품 합 ÷ 생산수량 × 100 / 내림차순 누적 불량품 ÷ 전체 불량품 × 100', '%'],
  ['납기 준수율 / 처리 소요일', '정시 납품 ÷ 납기 도래 주문 × 100 / 총 처리일수 ÷ 처리 건수', '%, 일'],
  ['요청 순증', '당월 접수 − 당월 처리. 기초 잔량이 없어 월말 미결 잔량은 산출하지 않습니다.', '건'],
  ['과제 진척률', '월말 누적 완료 단계 ÷ 전체 단계 × 100. 단계별 동일 가중을 가정합니다.', '%'],
  ['감축 수량 추정', '사업부별 최근 3개월 불량 합계 × 4 × 해당 사업부의 최신 감축 가정 ÷ 100', '개/년'],
  ['연간 회피비용 / 순효과', '감축 수량 × 건당 회피비용(만원) ÷ 10,000 / 연간 회피비용 − 일회성 소요액', '억원'],
  ['편익비 / 회수기간', '연간 회피비용 ÷ 일회성 소요액 / 일회성 소요액 ÷ 연간 회피비용 × 12', '배, 개월'],
  ['시나리오', '최근 3개월 월평균 매출·재료비에 각각 95%, 100%, 105%를 적용합니다. 인건비와 기타 비용은 고정합니다.', '억원/월'],
  ['비교 기간', '당월은 최종 기준월, 전월은 1개월 전, 전년 동월은 12개월 전입니다. 개선 비교는 직전 3개월과 최근 3개월입니다.', '월'],
].map(([name,formula,unit]) => ({name,formula,unit}));

export const reportQuestions = [
  ['실적이 목표를 넘었는데 이익률이 하락할 수 있습니까?', '가능합니다. 매출·손익 장에서 매출 증가분과 재료비·인건비·기타비용 증가분을 같은 기간으로 비교하세요.'],
  ['불량 유형 1위가 곧 근본 원인입니까?', '유형은 관찰된 현상입니다. 해당 사업부의 로트·설비·교대별 검사 기록으로 가설을 검증해야 합니다.'],
  ['개선 전후 변화가 해당 과제의 효과입니까?', '두 기간의 실적 차이입니다. 제품 믹스와 물량 영향을 통제하고 비교군을 확보한 다음 인과관계를 평가합니다.'],
  ['기대효과가 손익에 실제 반영되었습니까?', '회피비용은 가정에 따른 전망입니다. 개선 소요액, 검증된 불량 감소분, 결산 전표를 대조한 뒤 실현액을 보고하세요.'],
  ['Excel의 매출만 바꾸면 무엇이 달라집니까?', '변경한 파일로 다시 생성하면 매출, 이익률, 달성률, 관련 차트·표·제목·대본이 함께 갱신됩니다. PPTX에서 직접 고친 설명은 재생성본에 따로 반영하세요.'],
].map(([question,answer]) => ({question,answer}));
