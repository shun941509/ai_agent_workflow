import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {test} from 'node:test';
import {submitBooking} from './booking-memo.mjs';

const checks = [
  {case:'R1', input:'  오후  예약  ', error:'', requests:1, saved:'오후  예약'},
  {case:'R2', input:'   ', error:'메모를 입력해 주세요', requests:0, saved:null},
];

// The Agent stores observations from candidate C beside this file before starting candidate D.
let history;
try {
  history = JSON.parse(await readFile(new URL('./review-memory.json', import.meta.url), 'utf8'));
} catch (error) {
  if (error instanceof SyntaxError) console.warn('이전 관찰을 읽을 수 없어 기본 순서로 검증합니다.');
  else if (error.code !== 'ENOENT') throw error;
}

function priorFailure(record) {
  if ((record?.candidate !== 'C' && record?.candidate !== 'D') || !Array.isArray(record.observations) ||
      record.observations.length > checks.length) return;
  const seen = new Set();
  let failed;
  for (const row of record.observations) {
    const expected = checks.find(check => check.case === row?.case && check.input === row.input);
    if (!expected || seen.has(row.case) || typeof row.error !== 'string' || !Number.isSafeInteger(row.requests) ||
        row.requests < 0 || (row.saved !== null && typeof row.saved !== 'string')) return;
    seen.add(row.case);
    if (!failed && (row.error !== expected.error || row.requests !== expected.requests || row.saved !== expected.saved)) failed = row.case;
  }
  return failed;
}
const regression = priorFailure(history);
const order = [...checks];
if (regression) order.sort((a, b) => Number(b.case === regression) - Number(a.case === regression));

for (const expected of order) {
  test(expected.case + (expected.case === 'R2' ? ' 공백 입력 시 저장 요청 0회' : ' 정상 메모 안쪽 공백 보존'), async t => {
    const received = [];
    const receiver = createServer(async (request, response) => {
      if (request.method !== 'POST' || request.url !== '/bookings') {
        response.writeHead(404).end();
        return;
      }
      const chunks = [];
      for await (const data of request) chunks.push(data);
      received.push(JSON.parse(Buffer.concat(chunks).toString('utf8')).memo);
      response.writeHead(204).end();
    });
    receiver.listen(0, '127.0.0.1');
    await once(receiver, 'listening');
    t.after(() => new Promise((resolve, reject) => receiver.close(error => error ? reject(error) : resolve())));
    const endpoint = 'http://127.0.0.1:' + receiver.address().port + '/bookings';
    const {error} = await submitBooking(expected.input, async memo => {
      const response = await fetch(endpoint, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({memo})});
      assert.equal(response.status, 204);
    });
    const observed = {case:expected.case, input:expected.input, error, requests:received.length, saved:received.at(-1) ?? null};
    t.diagnostic(JSON.stringify(observed));
    assert.deepEqual(observed, expected);
  });
}
