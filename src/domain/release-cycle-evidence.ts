type Candidate = 'C' | 'D';
type Check = 'R1' | 'R2';
type Observation = {case:Check; input:string; error:string; requests:number; saved:string|null};
type Evidence = {candidate:Candidate; observations:Observation[]};
const checkNames = {R1:'R1 정상 메모', R2:'R2 공백 입력'};
const inputs = {R1:'  오후  예약  ', R2:'   '};
const checks:Check[] = ['R1','R2'];

// The same rules are included in portable Agent instructions.
export const releaseCycleRuleInstructions = {
  plan:'이번 질문에서 검토할 후보 C 또는 D를 확인하세요. 두 후보를 함께 언급하거나 어느 판인지 불명확하면 한 후보를 지정해 새 질문을 보내도록 안내하세요. 기본 순서는 R1 정상 메모, R2 공백 입력입니다. 후보 D의 이전 검증 기록에 실제 실패한 관찰이 있으면 그 항목을 첫 시험으로 정하고 후보·입력·저장 요청 횟수를 인용하세요. 반환할 값은 candidate, regression, prompt, previousImprovement입니다. prompt에는 근거와 첫 검증, 다음 검증을 명시하세요. previousImprovement에는 같은 기억에서 확인한 이전 담당자의 다음 계획 제안을 넘기세요.',
  observations:'이번 검증 계획과 같은 후보판의 관찰 JSON만 검사하세요. R1은 “  오후  예약  ” 입력, 오류 없음, 저장 1회, 전송 본문 “오후  예약”입니다. R2는 공백 세 칸, 오류 “메모를 입력해 주세요”, 저장 0회, 전송 본문 null입니다. 각 시험은 한 번씩 포함되어야 하며 지난 실패를 우선하도록 배정했다면 해당 시험 관찰이 첫 행이어야 합니다. 배포 권고는 두 조건과 재현 순서가 확인된 때만 가능합니다. 반환할 값은 verifiedRecord(현재 후보와 관찰 배열), remember(이번 관찰을 기억에 반영할지), report(순서·근거·현재 관찰·권고)입니다. 현재 판의 유효 관찰이 있어야 기억을 갱신합니다. 이전 실패를 재현할 때는 두 항목을 올바른 순서로 관찰할 때까지 이전 기억을 보존하세요.',
  improvement:'검증된 현재 후보와 관찰 배열에 개선 계획 담당의 제안을 improvement로 덧붙입니다. candidate, observations, improvement를 같은 기억에 함께 저장한 뒤 다음 후보의 검증 계획 담당에게 넘기세요. 제안은 검증할 방법과 담당 배정에 활용하세요. 실제 관찰로 확인할 첫 시험과 배포 권고를 제안만으로 바꾸지 마세요.',
};

function object(value:unknown):Record<string,unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string,unknown> : {};
}

function readEvidence(value:unknown):Evidence|undefined {
  if (typeof value === 'string') {
    try { value = JSON.parse(value); } catch { return; }
  }
  const {candidate, observations} = object(value);
  if ((candidate !== 'C' && candidate !== 'D') || !Array.isArray(observations) || observations.length > checks.length) return;
  const rows:Observation[] = [];
  for (const item of observations) {
    const {case:id,input,error,requests,saved} = object(item);
    if ((id !== 'R1' && id !== 'R2') || rows.some(row => row.case === id) || input !== inputs[id] ||
      typeof requests !== 'number' || !Number.isSafeInteger(requests) || requests < 0 || typeof error !== 'string' ||
      (typeof saved !== 'string' && saved !== null)) return;
    rows.push({case:id,input,error,requests,saved});
  }
  return {candidate,observations:rows};
}

function passed(row:Observation) {
  return row.case === 'R1' ? row.error === '' && row.requests === 1 && row.saved === '오후  예약'
    : row.error === '메모를 입력해 주세요' && row.requests === 0 && row.saved === null;
}

function describe(row:Observation) {
  return [checkNames[row.case], '입력 ' + JSON.stringify(row.input), '오류 ' + JSON.stringify(row.error),
    '저장 요청 ' + row.requests + '회', '전송 본문 ' + JSON.stringify(row.saved)].join(' · ');
}

export function releaseCyclePlan(request:unknown, memory:unknown) {
  const question = typeof request === 'string' ? request.trim() : '';
  const namesCandidate = /후보판?\s*[CD](?![a-z0-9_])|^[CD](?=\s|[가-힣.!?]|$)/i.test(question);
  const names = new Set(Array.from(question.matchAll(/\b[CD]\b/gi), match => match[0].toUpperCase()));
  const candidate = namesCandidate && names.size === 1 ? [...names][0] as Candidate : undefined;
  if (!candidate) return {candidate:'', regression:false, prompt:'검토할 후보판을 지정해 주세요. “후보 C를 검토해 주세요.” 또는 “후보 D를 검토해 주세요.”로 새 질문을 시작하세요.'};
  const previous = candidate === 'D' ? readEvidence(memory) : undefined;
  const failure = previous?.observations.find(row => !passed(row));
  const first:Check = failure?.case ?? 'R1';
  const second:Check = first === 'R2' ? 'R1' : 'R2';
  const reason = failure ? '후보 ' + previous!.candidate + ' · ' + describe(failure) + ' · 실패' : '이전 실패 기록 없음 · 기본 검증 순서를 사용합니다.';
  const prompt = ['후보 ' + candidate + ' 검증 계획', '근거 · ' + reason, '첫 검증 · ' + checkNames[first],
    '다음 검증 · ' + checkNames[second], '예약 메모 실습에서 해당 후보를 선택하고 위 순서로 두 검증을 수행하세요. 복사한 검증 기록 JSON을 아래에 붙여 넣으세요.'].join('\n');
  const improvement = object(memory).improvement;
  return {candidate, regression:Boolean(failure), first, reason, prompt,
    ...(previous?.observations.length && typeof improvement === 'string' ? {previousImprovement:improvement} : {})};
}

export function assessReleaseCycle(reply:unknown, rawPlan:unknown) {
  const {candidate, first, regression, reason} = object(rawPlan);
  if ((candidate !== 'C' && candidate !== 'D') || (first !== 'R1' && first !== 'R2')) throw Error('이번 후보판의 검증 계획을 연결하세요.');
  const evidence = readEvidence(object(reply)['검증 기록']);
  const rows = evidence?.candidate === candidate ? evidence.observations : [];
  const missing = checks.filter(id => !rows.some(row => row.case === id));
  const permittedOrder = !regression || rows[0]?.case === first;
  const pass = !missing.length && permittedOrder && rows.every(passed);
  const lines = ['# 후보 ' + candidate + ' 검증 보고서', '', '근거 · ' + reason, '첫 검증 · ' + checkNames[first], ''];
  if (evidence && evidence.candidate !== candidate) lines.push('제출된 기록은 후보 ' + evidence.candidate + '의 관찰입니다.');
  if (!evidence) lines.push('이번 후보의 관찰 JSON을 확인할 수 없습니다.');
  for (const row of rows) lines.push('- ' + describe(row) + ' · ' + (passed(row) ? '통과' : '실패'));
  for (const id of missing) lines.push('- ' + checkNames[id] + ' · 미확인');
  if (rows.length && !permittedOrder) lines.push('지난 실패를 재현하는 첫 검증의 순서를 확인하지 못했습니다.');
  lines.push('', pass ? '배포 권고' : '배포 보류');
  // An incomplete or out-of-order retest must not erase the evidence that gave it priority.
  const remember = rows.length > 0 && (!regression || (permittedOrder && !missing.length));
  return {verifiedRecord:{candidate,observations:rows}, remember, report:lines.join('\n')};
}
