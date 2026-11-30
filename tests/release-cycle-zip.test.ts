import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {strFromU8, unzipSync} from 'fflate';
import {GET, POST} from '../src/app/examples/booking-memo.html/route';
import {releaseReviewCycleTemplate} from '../src/domain/release-cycle-template';
import {releaseCycleRuleInstructions} from '../src/domain/release-cycle-evidence';
import {buildAgentZip} from '../src/server/agent-zip';

test('예약 메모 수신기는 실습 본문을 확인하고 빈 본문과 전송 한도를 검사한다', async () => {
  assert.match(await GET().text(), /검증 기록 JSON/);
  const post = (body:string) => POST(new Request('http://localhost/examples/booking-memo.html', {method:'POST', body}));
  for (const memo of ['', '오후  예약', '오후 예약']) {
    const response = await post(JSON.stringify({memo}));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {saved:memo});
  }
  assert.equal((await post('{}')).status, 400);
  assert.equal((await post('')).status, 400);
  assert.equal((await post('x'.repeat(129))).status, 413);
});

test('ZIP의 후보 C 실패를 기억하고 원본을 수정한 후 같은 명령에서 D의 회귀 시험부터 통과한다', t => {
  const lesson = releaseReviewCycleTemplate;
  const files = unzipSync(buildAgentZip({lesson:lesson.id, title:lesson.title, graph:lesson.graph, resources:[], files:[]}));
  const readme = strFromU8(files['README.md']);
  assert.ok(readme.includes('node --test booking-memo.test.mjs') && readme.includes('review-memory.json'));
  assert.doesNotMatch(readme, /order-management\.html|equipment-inspection\.html/);
  assert.deepEqual(Object.keys(files).filter(path => path.endsWith('.mjs')).sort(), ['booking-memo.mjs','booking-memo.test.mjs']);
  const instructions = Object.entries(files).filter(([path]) => path.endsWith('.md')).map(([,bytes]) => strFromU8(bytes)).join('\n');
  for (const rule of Object.values(releaseCycleRuleInstructions)) assert.ok(instructions.includes(rule));
  assert.match(instructions, /이 기억은 작업 폴더의 review-observations\.json입니다/);
  assert.match(instructions, /이 기억은 작업 폴더의 review-memory\.json입니다/);

  const folder = mkdtempSync(join(tmpdir(), 'studio-booking-cycle-'));
  t.after(() => rmSync(folder, {recursive:true, force:true}));
  for (const name of ['booking-memo.mjs', 'booking-memo.test.mjs']) writeFileSync(join(folder, name), files[name]);
  function testCandidate() {
    const env = {...process.env};
    delete env.NODE_TEST_CONTEXT;
    const result = spawnSync(process.execPath, ['--test', '--test-reporter=tap', 'booking-memo.test.mjs'], {
      cwd:folder, env, encoding:'utf8', timeout:30_000, windowsHide:true,
    });
    assert.ifError(result.error);
    const observations = [...result.stdout.matchAll(/^# (\{"case":.+\})\r?$/gm)].map(match => JSON.parse(match[1]));
    assert.equal(observations.length, 2, result.stderr + result.stdout);
    return {observations, status:result.status};
  }
  const c = testCandidate();
  assert.equal(c.status, 1);
  assert.deepEqual(c.observations, [
    {case:'R1',input:'  오후  예약  ',error:'',requests:1,saved:'오후  예약'},
    {case:'R2',input:'   ',error:'메모를 입력해 주세요',requests:1,saved:''},
  ]);
  writeFileSync(join(folder,'review-memory.json'), JSON.stringify({
    candidate:'C', observations:c.observations, improvement:'요구사항 검토 담당이 공백 입력에서 오류 문구와 저장 요청 횟수를 함께 확인한다.',
  }));
  const target = join(folder, 'booking-memo.mjs');
  const source = readFileSync(target, 'utf8');
  const corrected = source.replace('await sendSave(memo);', 'if (!error) await sendSave(memo);');
  assert.notEqual(source, corrected);
  writeFileSync(target, corrected);
  const d = testCandidate();
  assert.equal(d.status, 0);
  assert.deepEqual(d.observations, [
    {case:'R2',input:'   ',error:'메모를 입력해 주세요',requests:0,saved:null},
    c.observations[0],
  ]);
  assert.deepEqual(readFileSync(join(folder,'booking-memo.test.mjs')), Buffer.from(files['booking-memo.test.mjs']));
});
