import assert from 'node:assert/strict';
import test from 'node:test';
import type { Block } from '../src/domain/types';
import { evaluate } from '../src/engine/operations';
import { Session } from '../src/engine/session';

function runBlock(type: string, config: Block['config'], input: unknown, modelReply?: string) {
  const session = new Session({runId:'block-test', input:''}, {
    model:async () => ({text:modelReply ?? assert.fail('예상하지 않은 모델 호출')}),
    tool:async () => assert.fail('예상하지 않은 도구 호출'),
  });
  const block = {id:'sample', title:type, type, config, x:0, y:0};
  return evaluate(block, {path:'root', depth:0, context:[], input, permissions:undefined},
    {input}, session, async () => assert.fail('예상하지 않은 하위 설계 실행'));
}

test('권수가 기준을 초과할 때만 맞음 출구를 선택한다', async () => {
  const config = {path:'권수', operator:'greater', expected:3};
  const atLimit = await runBlock('control.branch', config, '{"권수":3}');
  const overLimit = await runBlock('control.branch', config, '{"권수":4}');
  assert.deepEqual(atLimit.routes, ['no']);
  assert.deepEqual(overLimit.routes, ['yes']);
});

test('JSON 파일에서 읽은 목록을 CSV와 JSON으로 저장한다', async () => {
  const rows = [{지점:'중앙관', 권수:3}];
  const parsed = await runBlock('document.read', {format:'auto'}, {fileName:'대출.json', content:JSON.stringify(rows)});
  assert.deepEqual(parsed.values.value, rows);
  for (const [format, expected] of [
    ['csv', '"지점","권수"\r\n"중앙관","3"'],
    ['json', JSON.stringify(rows, null, 2)],
  ]) {
    const fileName = '대출.' + format;
    const result = await runBlock('file.create', {fileName, format}, parsed.values.value);
    const file = result.values.value as {fileName:string; content:string};
    assert.equal(file.fileName, fileName);
    assert.equal(file.content, expected);
  }
});

test('값 변환에서 중첩된 JSON의 번호와 지점을 각각 선택할 수 있다', async () => {
  const input = '{"예약":{"번호":"R-17","지점":"중앙관"}}';
  for (const [path, expected] of [['예약.번호', 'R-17'], ['예약.지점', '중앙관']]) {
    const result = await runBlock('data.transform', {operation:'select', path}, input);
    assert.equal(result.values.value, expected);
  }
});

test('문맥을 압축할 때 보존하기로 한 원문 위치가 빠지면 실패한다', async () => {
  const input = '{"fileName":"안내.txt","location":"3행","content":"토요일 10시 개관"}';
  const config = {preserve:'파일 이름, 원문 위치', maxLength:100};
  const summary = '안내.txt 3행, 토요일 10시 개관';
  const result = await runBlock('context.compress', config, input, summary);
  assert.equal(result.values.value, summary);
  await assert.rejects(runBlock('context.compress', config, input, '안내.txt, 토요일 10시 개관'), /원문 위치/);
});
