import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp, realpath, rm} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {createServer} from 'node:net';
import {tmpdir} from 'node:os';
import {basename, dirname, join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';

// A private production server without a worker lets the test run each queued turn with its model fixture.
export async function withOfflineLessonServer(inspect:(baseURL:string)=>Promise<void>) {
  const parent = await realpath(tmpdir());
  const dir = await mkdtemp(join(parent,'studio-lesson-test-'));
  process.env.STUDIO_DATA_DIR = dir;
  process.env.OPENAI_API_KEY = 'offline-test';
  process.env.OPENAI_MODEL = 'offline-test';
  const socket = createServer();
  socket.listen(0,'127.0.0.1');
  await once(socket,'listening');
  const address = socket.address();
  assert.ok(address && typeof address==='object');
  const port = String(address.port);
  await new Promise<void>((resolve,reject)=>socket.close(e=>e ? reject(e) : resolve()));
  const url = 'http://127.0.0.1:'+port;
  const next = createRequire(import.meta.url).resolve('next/dist/bin/next');
  const server = spawn(process.execPath,[next,'start','-H','127.0.0.1','-p',port],{
    stdio:'inherit', windowsHide:true, env:{...process.env,NEXT_TELEMETRY_DISABLED:'1'}});
  try {
    const deadline = Date.now()+30000;
    while (!await fetch(url+'/login',{signal:AbortSignal.timeout(1500)}).then(r=>r.ok,()=>false)) {
      assert.ok(server.exitCode===null && Date.now()<deadline,'격리된 작업실 시작에 실패했습니다.');
      await sleep(200);
    }
    await inspect(url);
  } finally {
    if (server.exitCode===null && server.signalCode===null) {
      const stopped = once(server,'exit');
      server.kill();
      await stopped;
    }
    (await import('../src/server/db')).db().close();
    const target = await realpath(dir);
    assert.equal(dirname(target),parent);
    assert.ok(basename(target).startsWith('studio-lesson-test-'));
    await rm(target,{recursive:true,force:true,maxRetries:5,retryDelay:200});
  }
}
