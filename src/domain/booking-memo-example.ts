import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {lessonPageStyles} from './lesson-page-styles';

// The browser's candidate C and the editable module in the ZIP share this source.
export const bookingMemoSource = readFileSync(join(process.cwd(), 'src/domain/booking-memo.mjs'), 'utf8');

export const bookingMemoExampleHtml = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>예약 메모 검증 실습</title>
<style>
  ${lessonPageStyles}
  main { max-width:64rem; margin:auto; padding:clamp(1rem,4vw,3rem); }
  section { margin-block:2rem; }
  fieldset { min-width:0; margin:1.5rem 0 0; padding:1rem; background:var(--lesson-surface); border:1px solid var(--lesson-border); border-radius:var(--lesson-radius); }
  legend { padding-inline:.4rem; font-weight:700; }
  button,select { margin-block:.25rem; }
  select { padding:.4rem .75rem; }
  textarea { display:block; width:100%; margin:.35rem 0 .5rem; padding:.65rem; resize:vertical; font-family:Consolas,ui-monospace,monospace; }
  .scroll { margin:0; overflow:auto; border:1px solid var(--lesson-border); border-radius:var(--lesson-radius); }
  table { border-collapse:collapse; width:100%; background:var(--lesson-surface); }
  th,td { text-align:left; padding:.55rem .7rem; border-block-end:1px solid var(--lesson-border); overflow-wrap:anywhere; }
  td:last-child { white-space:pre-wrap; }
  tbody tr:last-child td { border-block-end:0; }
  [role="status"] { min-height:1.6em; }
</style>
</head>
<body><main>
<header><h1>예약 메모 검증 실습</h1>
<p>후보판을 고르고 검증할 순서대로 입력을 시험하세요. 공백 입력은 오류 문구와 저장 요청 0회, 정상 메모는 앞뒤 공백을 제거한 값과 저장 요청 1회가 기대 결과입니다.</p></header>
<fieldset id="controls"><legend>후보별 시험</legend>
<label>후보판 <select id="candidate"><option value="C">후보 C</option><option value="D">후보 D</option></select></label>
<p><button type="button" class="primary" data-check="R2">공백 입력 검증</button> 공백 세 칸을 제출합니다.</p>
<p><button type="button" class="primary" data-check="R1">정상 메모 검증</button> “오후”와 “예약” 사이, 앞뒤에 각각 공백 두 칸을 넣어 제출합니다.</p>
<button type="button" id="reset">이 후보의 기록 지우기</button>
</fieldset>
<section aria-labelledby="records"><h2 id="records">검증 결과</h2>
<section class="scroll" tabindex="0" aria-label="검증 결과 표 영역"><table><thead><tr><th scope="col">첫 실행 순서</th><th scope="col">검증</th><th scope="col">오류 문구</th><th scope="col">저장 요청</th><th scope="col">저장된 값</th></tr></thead>
<tbody id="results"></tbody></table></section>
<p role="status" id="notice"></p>
</section>
<section aria-labelledby="evidence"><h2 id="evidence">검토팀에 전달할 기록</h2>
<p>선택한 후보의 검증 기록을 복사해 작업실의 같은 시험 대화로 돌아가세요.</p>
<label for="record">검증 기록 JSON</label>
<textarea id="record" rows="6" readonly spellcheck="false"></textarea>
<button type="button" id="copy" disabled>검증 기록 복사</button>
</section>
</main>
<script type="module">
${bookingMemoSource}

async function submitCandidateD(rawMemo, sendSave) {
  const memo = rawMemo.trim();
  if (memo.length === 0) return {error:'메모를 입력해 주세요'};
  await sendSave(memo);
  return {error:''};
}
const candidate = document.getElementById('candidate');
const results = document.getElementById('results');
const record = document.getElementById('record');
const copy = document.getElementById('copy');
const controls = document.getElementById('controls');
const notice = document.getElementById('notice');
const histories = {C:[], D:[]};
const inputs = {R2:'   ', R1:'  오후  예약  '};

function render() {
  const observations = histories[candidate.value];
  results.replaceChildren();
  observations.forEach((item, index) => {
    const row = results.insertRow();
    const saved = item.saved === null ? '저장 안 됨' : item.saved === '' ? '빈 문자열' : item.saved;
    for (const value of [index + 1, item.case, item.error || '없음', item.requests + '회', saved]) {
      row.insertCell().textContent = String(value);
    }
  });
  record.value = JSON.stringify({candidate:candidate.value, observations}, null, 2);
  copy.disabled = observations.length === 0;
}

async function verify(check) {
  const version = candidate.value;
  const submit = version === 'C' ? submitBooking : submitCandidateD;
  const input = inputs[check];
  const receipts = [];
  controls.disabled = true;
  copy.disabled = true;
  try {
    const {error} = await submit(input, async memo => {
      const response = await fetch(location.pathname, {
        method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({memo}),
      });
      if (!response.ok) throw Error();
      const receipt = await response.json();
      if (typeof receipt.saved !== 'string') throw Error();
      receipts.push(receipt.saved);
    });
    const observed = {case:check, input, error, requests:receipts.length, saved:receipts.at(-1) ?? null};
    const observations = histories[version];
    const previous = observations.findIndex(item => item.case === check);
    if (previous < 0) observations.push(observed);
    else observations[previous] = observed;
    render();
    notice.textContent = '후보 ' + version + ' · ' + check + ' · 저장 요청 ' + observed.requests + '회';
  } catch {
    histories[version] = histories[version].filter(item => item.case !== check);
    render();
    notice.textContent = '저장 요청의 응답을 확인할 수 없습니다. 연결을 확인한 뒤 다시 검증하세요.';
  } finally {
    controls.disabled = false;
  }
}
candidate.addEventListener('change', () => { notice.textContent = ''; render(); });
for (const button of controls.querySelectorAll('[data-check]')) {
  button.addEventListener('click', () => verify(button.dataset.check));
}
document.getElementById('reset').addEventListener('click', () => {
  histories[candidate.value] = [];
  notice.textContent = '후보 ' + candidate.value + '의 검증 기록을 지웠습니다.';
  render();
});
copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(record.value);
    notice.textContent = '검증 기록을 복사했습니다.';
  } catch {
    record.focus();
    record.select();
    notice.textContent = '검증 기록을 선택했습니다. Ctrl+C로 복사하세요.';
  }
});
render();
</script></body></html>`;
