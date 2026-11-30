type Reviewer = 'numbers' | 'evidence';
type Draft = {reportedTotal:number; claimSources:Record<string, string>};
type Packet = {
  week:number; title:string;
  rows:{label:string; count:number}[];
  sources:{id:string; text:string}[];
  claims:{id:string; text:string; sourceIds:string[]}[];
  draft:Draft;
};
type Experience = {
  week:number; sumError:boolean; missingEvidence:boolean; improvement:string;
};
type History = {weeks:Experience[]};

export const weeklyReportPackets:Packet[] = [
  {
    week:1, title:'문의 처리 현황',
    rows:[{label:'이용 문의',count:8},{label:'결제 문의',count:7},{label:'배송 문의',count:5}],
    sources:[{id:'W1-S1',text:'상담 일지에 배송 지연 안내 문의 5건을 기록했다.'}],
    claims:[{id:'W1-C1',text:'배송 지연 안내 문의는 5건이었다.',sourceIds:['W1-S1']}],
    draft:{reportedTotal:22,claimSources:{'W1-C1':'W1-S1'}},
  },
  {
    week:2, title:'문의 처리 현황',
    rows:[{label:'이용 문의',count:12},{label:'결제 문의',count:9},{label:'배송 문의',count:6}],
    sources:[{id:'W2-S1',text:'상담 일지에서 자동 안내를 이용한 배송 문의 6건을 확인했다.'}],
    claims:[{id:'W2-C1',text:'배송 문의 6건은 자동 안내를 이용했다.',sourceIds:['W2-S1']}],
    draft:{reportedTotal:27,claimSources:{}},
  },
  {
    week:3, title:'문의 처리 현황',
    rows:[{label:'이용 문의',count:10},{label:'결제 문의',count:8},{label:'배송 문의',count:6}],
    sources:[{id:'W3-S1',text:'상담 일지에 결제 문의 8건을 모두 당일 처리했다고 기록했다.'}],
    claims:[{id:'W3-C1',text:'결제 문의 8건을 모두 당일 처리했다.',sourceIds:['W3-S1']}],
    draft:{reportedTotal:24,claimSources:{'W3-C1':'W3-S1'}},
  },
];

export const weeklyReportRuleInstructions = {
  plan:'요청에서 한 주차를 지정하고 선택된 실습 자료에서 그 주차의 원문(packet)을 읽으세요. 같은 시험 대화에서 해당 주보다 앞선 4주 이내의 주차별 최초 검증 기록만 집계하세요. 합계 오류와 근거 누락이 발생한 주 수를 각각 세어 더 많은 쪽 검토자를 먼저 배정하세요. 동률이면 가장 최근 오류 유형을 우선하고, 같은 주에 두 유형이 함께 발생했거나 오류가 없으면 근거 검토자를 우선합니다. week에 주차 번호, numbersFirst에 합계 검토자가 먼저인지, reason에 배정 이유, counts에 sumErrors와 missingEvidence 누계, previousImprovement에 직전 주차의 개선을 담아 원문과 함께 반환하세요. 대상이 불명확하거나 자료가 빠지면 week를 0으로 두고 prompt에 주차와 원자료 확인 안내를 작성하세요.',
  inspect:'이번 주차 원자료의 항목별 건수 합과 초안 합계를 비교한 결과를 sumError에 기록하세요. 각 주장 옆의 근거 ID가 빠졌거나 등록된 원자료 및 해당 주장의 허용 ID와 일치하지 않으면 missingEvidence에 참을 기록하세요. 초안에서 실제로 확인된 두 불리언 값과 검산식·주장별 대조 내역을 담은 report를 보완 담당자에게 반환하세요.',
  review:'원자료의 항목별 건수를 더해 초안 합계와 비교하고 각 주장에 실제로 기재된 근거 ID가 그 주장에 허용된 원자료 ID인지 확인하세요. report에 첫 검토자, 배정 이유와 누적, 초안의 수치와 주장별 근거, 교정 검증 결과를 표시하세요. 교정안은 reportedTotal과 claimSources 두 필드만 가진 JSON이며 원문과 같은 항목 및 근거로 다시 검사합니다. 불완전하거나 틀린 교정안은 보류하세요. 주차별 최초 초안의 오류를 기준으로 history.weeks에서 해당 week의 sumError, missingEvidence, improvement 기록만 교체하고, week와 history, report를 반환하세요.',
  learn:'현재 주차의 확인된 오류와 규칙으로 만든 개선 사항을 유지하고, 학습 담당의 다음 검토 제안을 그 주차의 improvement에 덧붙이세요. 다른 주차를 보존한 history와 실제 제안을 덧붙인 report를 반환하세요. 다음 주 계획에는 직전 기록에 담긴 실제 개선 사항과 제안을 전달하세요.',
};

function record(value:unknown):Record<string,unknown>|undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string,unknown> : undefined;
}

function decoded(value:unknown):unknown {
  if (typeof value !== 'string') return value;
  const fenced = /^\s*```(?:json)?\s*\n([\s\S]*?)\n\s*```\s*$/i.exec(value);
  try {return JSON.parse(fenced?.[1] ?? value);} catch {return undefined;}
}

function nonempty(value:unknown):value is string {return typeof value === 'string' && !!value.trim();}
function count(value:unknown):value is number {return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;}

function readDraft(value:unknown):Draft|undefined {
  const input = record(value);
  const citations = record(input?.claimSources);
  if (!count(input?.reportedTotal) || !citations || Object.values(citations).some(v => typeof v !== 'string')) return;
  if (Object.keys(input).some(key => key !== 'reportedTotal' && key !== 'claimSources')) return;
  return {reportedTotal:input.reportedTotal,claimSources:citations as Draft['claimSources']};
}

function readPacket(value:unknown):Packet|undefined {
  const p = record(value);
  if (!p || !count(p.week) || p.week === 0 || !nonempty(p.title) || !Array.isArray(p.rows) || !p.rows.length ||
    !Array.isArray(p.sources) || !p.sources.length || !Array.isArray(p.claims) || !p.claims.length) return;
  const draft = readDraft(p.draft);
  if (!draft) return;
  const rows:Packet['rows'] = [], sources:Packet['sources'] = [], claims:Packet['claims'] = [];
  for (const item of p.rows) {
    const row = record(item);
    if (!nonempty(row?.label) || !count(row.count)) return;
    rows.push({label:row.label,count:row.count});
  }
  if (!Number.isSafeInteger(rows.reduce((sum,row) => sum + row.count, 0))) return;
  for (const item of p.sources) {
    const source = record(item);
    if (!nonempty(source?.id) || !nonempty(source.text) || sources.some(s => s.id === source.id)) return;
    sources.push({id:source.id,text:source.text});
  }
  for (const item of p.claims) {
    const claim = record(item);
    if (!nonempty(claim?.id) || !nonempty(claim.text) || claims.some(c => c.id === claim.id) ||
      !Array.isArray(claim.sourceIds) || !claim.sourceIds.length ||
      !claim.sourceIds.every(id => sources.some(s => s.id === id))) return;
    claims.push({id:claim.id,text:claim.text,sourceIds:claim.sourceIds});
  }
  if (Object.keys(draft.claimSources).some(id => !claims.some(claim => claim.id === id))) return;
  return {week:p.week,title:p.title,rows,sources,claims,draft};
}

function readHistory(value:unknown):History {
  const items = record(decoded(value))?.weeks;
  const byWeek = new Map<number,Experience>();
  if (Array.isArray(items)) for (const item of items) {
    const entry = record(item);
    if (!entry || !count(entry.week) || !entry.week || typeof entry.sumError !== 'boolean' ||
      typeof entry.missingEvidence !== 'boolean' || !nonempty(entry.improvement)) continue;
    byWeek.set(entry.week,{week:entry.week,sumError:entry.sumError,missingEvidence:entry.missingEvidence,improvement:entry.improvement});
  }
  return {weeks:[...byWeek.values()].sort((a,b) => a.week - b.week)};
}

function totals(weeks:Experience[]) {
  return {sumErrors:weeks.filter(w => w.sumError).length,missingEvidence:weeks.filter(w => w.missingEvidence).length};
}

function route(weeks:Experience[]):{firstReviewer:Reviewer;reason:string} {
  const {sumErrors, missingEvidence} = totals(weeks);
  if (sumErrors > missingEvidence) return {firstReviewer:'numbers',reason:`합계 오류 ${sumErrors}건이 근거 누락 ${missingEvidence}건보다 많아 합계 검토자를 먼저 배정합니다.`};
  if (missingEvidence > sumErrors) return {firstReviewer:'evidence',reason:`근거 누락 ${missingEvidence}건이 합계 오류 ${sumErrors}건보다 많아 근거 검토자를 먼저 배정합니다.`};
  const last = weeks.findLast(w => w.sumError || w.missingEvidence);
  if (!last) return {firstReviewer:'evidence',reason:'지난 4주에 확인된 오류가 없어 기본 순서인 근거 검토자를 먼저 배정합니다.'};
  const why = `합계 오류와 근거 누락이 각각 ${sumErrors}건으로 동률입니다. 가장 최근인 ${last.week}주차에 `;
  if (last.sumError && last.missingEvidence) return {firstReviewer:'evidence',reason:why+'두 오류를 함께 확인해 기본 순서인 근거 검토자를 먼저 배정합니다.'};
  return last.sumError
    ? {firstReviewer:'numbers',reason:why+'합계 오류를 확인해 합계 검토자를 먼저 배정합니다.'}
    : {firstReviewer:'evidence',reason:why+'근거 누락을 확인해 근거 검토자를 먼저 배정합니다.'};
}

function weekFromRequest(request:unknown) {
  if (typeof request !== 'string' || /\d\s*(?:[~～–—,.·/-]|부터|에서|와|과|또는)\s*\d+\s*주\s*차/.test(request)) return;
  const numbers = new Set([...request.matchAll(/(-?\d+)\s*주\s*차/g)].map(m => Number(m[1])));
  return numbers.size === 1 ? [...numbers][0] : undefined;
}

function assignment(week:number, history:History) {
  const prior = history.weeks.filter(w => w.week < week && w.week >= week - 4);
  const {firstReviewer,reason} = route(prior);
  const counts = totals(prior);
  const previousImprovement = prior.at(-1)?.improvement ?? '';
  const lines = [
    '첫 검토자 · '+(firstReviewer === 'numbers' ? '합계 검토자' : '근거 검토자'), '배정 이유 · '+reason,
    `배정 전 누적 · 합계 오류 ${counts.sumErrors}건 · 근거 누락 ${counts.missingEvidence}건`,
    ...(previousImprovement ? ['직전 검토에서 넘긴 개선 · '+previousImprovement] : []),
  ];
  return {firstReviewer,reason,counts,previousImprovement,lines};
}

export function weeklyReportPlan(request:unknown, memory:unknown, ...configuredPackets:[] | [unknown]) {
  const packets = configuredPackets.length ? configuredPackets[0] : weeklyReportPackets;
  const week = weekFromRequest(request);
  const matching = Array.isArray(packets) ? packets.filter(p => record(p)?.week === week) : [];
  const packet = matching.length === 1 ? readPacket(matching[0]) : undefined;
  const {firstReviewer,reason,counts,previousImprovement,lines} = assignment(packet?.week ?? 0,readHistory(memory));
  const prompt = packet ? [`${packet.week}주차 · ${packet.title}`,...lines,'원자료와 보고서 초안',JSON.stringify(packet)].join('\n')
    : '검토할 주차의 원자료를 확인할 수 없습니다. 1주차, 2주차, 3주차 중 한 주차를 지정해 주세요.';
  return {week:packet?.week ?? 0, firstReviewer,numbersFirst:firstReviewer === 'numbers',reason,counts,
    previousImprovement,prompt,packet:packet ?? null};
}

function citation(draft:Draft, claimId:string):string {
  return Object.hasOwn(draft.claimSources,claimId) ? draft.claimSources[claimId] : '';
}

function inspect(packet:Packet, draft:Draft) {
  const expectedTotal = packet.rows.reduce((sum,row) => sum + row.count, 0);
  const missingClaims = packet.claims.filter(claim => !claim.sourceIds.includes(citation(draft,claim.id)));
  return {expectedTotal,missingClaims,sumError:draft.reportedTotal !== expectedTotal,missingEvidence:missingClaims.length > 0};
}

function learning(sumError:boolean, missingEvidence:boolean) {
  const steps:string[] = [];
  if (sumError) steps.push('항목별 처리 건수를 다시 더해 초안 합계와 대조하세요.');
  if (missingEvidence) steps.push('각 주장 옆에 근거 ID를 붙이고 상담 일지의 해당 문장과 대조하세요.');
  return steps.length ? steps.join(' ') : '이번에 확인한 합계 계산식과 주장별 근거 ID를 다음 주에도 함께 대조하세요.';
}

export function assessWeeklyReport(rawPlan:unknown, memory:unknown, correction?:unknown) {
  const input = record(rawPlan);
  const packet = readPacket(input?.packet);
  const history = readHistory(memory);
  if (!packet || packet.week !== input?.week) {
    return {week:0,remember:false,history,report:'1주차, 2주차, 3주차 중 한 주차를 지정하고 원자료를 확인해 주세요.',
      improvement:'',sumError:false,missingEvidence:false,verified:false};
  }
  const routing = assignment(packet.week,history);
  const {expectedTotal,missingClaims,sumError,missingEvidence} = inspect(packet,packet.draft);
  const draft = correction === undefined ? packet.draft : readDraft(decoded(correction));
  const checked = draft && inspect(packet,draft);
  const extraClaims = draft ? Object.keys(draft.claimSources).filter(id => !packet.claims.some(claim => claim.id === id)) : [];
  const verified = !!checked && !checked.sumError && !checked.missingEvidence && !extraClaims.length;
  const improvement = learning(sumError,missingEvidence);
  const experience = {week:packet.week,sumError,missingEvidence,improvement};
  const weeks = [...history.weeks.filter(w => w.week !== packet.week),experience].sort((a,b) => a.week - b.week);
  const after = totals(weeks.filter(w => w.week <= packet.week));
  const lines = [`# ${packet.week}주차 운영 보고서 검토`,'',...routing.lines,'',
    `초안 합계 · ${packet.rows.map(row => row.count).join(' + ')} = ${expectedTotal}건 · 보고된 합계 ${packet.draft.reportedTotal}건 · ${sumError ? '합계 오류' : '일치'}`,
    ...packet.claims.map(claim => `초안 근거 · ${claim.id} “${claim.text}” · ${citation(packet.draft,claim.id).trim() || '기재 없음'} · ${missingClaims.includes(claim) ? '근거 누락' : '근거 확인'}`),
    '', `${correction === undefined ? '원문' : '교정안'} 검증 · ${verified ? '통과' : '보류'}`];
  if (correction !== undefined) {
    if (draft && checked) {
      lines.push(`재검산 · 교정안 ${draft.reportedTotal}건 / 원자료 ${expectedTotal}건`);
      for (const claim of packet.claims) lines.push(`근거 재검증 · ${claim.id} · ${citation(draft,claim.id).trim() || '기재 없음'} · ${checked.missingClaims.includes(claim) ? '근거 누락' : '근거 확인'}`);
      if (extraClaims.length) lines.push('원자료에 없는 주장 ID가 교정안에 포함되어 있습니다.');
    } else lines.push('제출된 교정안에서 합계와 주장별 근거 ID를 확인할 수 없습니다.');
  }
  lines.push(`이번 검토까지 · 합계 오류 ${after.sumErrors}건 · 근거 누락 ${after.missingEvidence}건`,'다음 계획에 반영할 개선 · '+improvement);
  return {week:packet.week,remember:true,history:{weeks},report:lines.join('\n'),improvement,sumError,missingEvidence,verified};
}

export function recordWeeklyReportLearning(rawReview:unknown, suggestion:unknown) {
  const review = record(rawReview);
  const history = readHistory(review?.history);
  const report = typeof review?.report === 'string' ? review.report : '';
  const entry = history.weeks.find(w => w.week === review?.week);
  if (!entry || !review?.remember || !nonempty(suggestion)) return {history,report};
  const proposal = '학습 담당 제안 · '+suggestion.trim();
  entry.improvement += '\n'+proposal;
  return {history,report:report+'\n'+proposal};
}
