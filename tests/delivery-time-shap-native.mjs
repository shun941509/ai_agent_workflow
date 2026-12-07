// node tests/delivery-time-shap-native.mjs <absolute OpenCode executable> [release ZIP]
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { cp, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { unzipSync } from 'fflate';

const [executable, archive = 'public/delivery-time-shap.zip'] = process.argv.slice(2);
assert.ok(executable && isAbsolute(executable), 'OpenCode 실행 파일의 절대 경로가 필요합니다.');
const temporaryRoot = await realpath(tmpdir());
const scratch = await mkdtemp(join(temporaryRoot, 'delivery-shap-native-'));
const command = 'delivery-time-shap';
const project = join(scratch, command);
const mockTraffic = [];
const requests = { rejectNamedSelection: false };
const mock = createServer(async (req, res) => {
  try {
    if (req.method !== 'POST' || !req.url.endsWith('/chat/completions')) {
      res.writeHead(404).end();
      return;
    }
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const raw = Buffer.concat(chunks).toString('utf8');
    assert.doesNotMatch(raw, /네이티브_사용자_데이터|A-017|delivery-time-child:/u);
    const body = JSON.parse(raw);
    const offered = body.tools?.map(tool => tool.function.name) ?? [];
    const role = offered.includes('delivery_explain') ? 'explainer' : offered.includes('delivery_verify') ? 'verifier'
      : offered.includes('task') ? 'coordinator' : 'other';
    const history = body.messages.flatMap(message => message.tool_calls ?? []);
    const count = name => history.filter(call => call.function.name === name).length;
    const next = body.tool_choice?.function?.name;
    if (requests.rejectNamedSelection && next) {
      res.writeHead(400).end('Named tool_choice is unavailable in this fixture');
      return;
    }
    const choice = next ?? (offered.includes('skill') && !count('skill') ? 'skill'
      : role === 'coordinator' && !count('delivery_train') ? 'delivery_train'
      : role === 'coordinator' && count('task') < 2 ? 'task'
      : role === 'explainer' && !count('delivery_explain') ? 'delivery_explain'
      : role === 'verifier' && !count('delivery_verify') ? 'delivery_verify' : undefined);
    mockTraffic.push({ role, offered, choice });
    if (choice) assert.ok(offered.includes(choice));
    const args = choice === 'skill' ? { name: command } : choice === 'task' ? {
      description: 'Run local role', prompt: 'Run the assigned role.',
      subagent_type: count('task') ? 'delivery-verifier' : 'delivery-explainer',
    } : {};
    const call = { index: 0, id: 'call_' + randomUUID(), type: 'function', function: { name: choice, arguments: JSON.stringify(args) } };
    const delta = choice ? { role: 'assistant', tool_calls: [call] } : { role: 'assistant', content: '로컬 단계 결과를 확인했습니다.' };
    const packet = { id: 'delivery-fixture-' + randomUUID(), created: 1, model: body.model,
      usage: { prompt_tokens: 5, completion_tokens: 1, total_tokens: 6 } };
    const reason = choice ? 'tool_calls' : 'stop';
    if (body.stream) {
      const event = (data, finish) => 'data: ' + JSON.stringify({ ...packet, object: 'chat.completion.chunk',
        choices: [{ index: 0, delta: data, finish_reason: finish }] }) + '\n\n';
      res.writeHead(200, { 'content-type': 'text/event-stream' }).end(event(delta, null) + event({}, reason) + 'data: [DONE]\n\n');
    } else {
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ ...packet, object: 'chat.completion',
        choices: [{ index: 0, message: delta, finish_reason: reason }] }));
    }
  } catch (error) {
    res.writeHead(500).end(String(error));
    process.exitCode = 1;
  }
});

try {
  const files = unzipSync(await readFile(archive));
  for (const [name, data] of Object.entries(files)) {
    if (name.endsWith('/')) continue;
    assert.ok(name.startsWith(command + '/'));
    assert.doesNotMatch(name, /[:\\]|(?:^|\/)\.\.(?:\/|$)/u);
    const target = join(scratch, name);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, data);
  }
  mock.listen(0, '127.0.0.1');
  await once(mock, 'listening');
  const configPath = join(project, 'opencode.json');
  const config = JSON.parse(await readFile(configPath, 'utf8'));
  assert.equal(config.mcp, undefined);
  assert.equal(config.skills, undefined);
  config.provider['workflow-local'].options.baseURL = `http://127.0.0.1:${mock.address().port}/v1`;
  await writeFile(configPath, JSON.stringify(config));

  const profile = join(scratch, 'profile');
  await mkdir(profile);
  // Reuse the OpenCode installation's bundled-SDK cache on an offline test host.
  // A fresh OpenCode installation can also provision this itself before the probe.
  const dependencyCache = process.env.DELIVERY_SHAP_NATIVE_OPENCODE_DEPENDENCIES;
  if (dependencyCache) {
    for (const target of [join(project, '.opencode'), join(profile, 'config', 'opencode')]) {
      await mkdir(target, { recursive: true });
      for (const entry of ['package.json', 'package-lock.json', 'node_modules']) {
        await cp(join(dependencyCache, entry), join(target, entry), { recursive: true });
      }
    }
  }
  const env = Object.fromEntries(['Path', 'PATH', 'PATHEXT', 'SystemRoot', 'windir', 'COMSPEC', 'TEMP', 'TMP',
    'ProgramFiles', 'ProgramFiles(x86)'].flatMap(key => Object.hasOwn(process.env, key) ? [[key, process.env[key]]] : []));
  Object.assign(env, {
    OPENCODE_TEST_HOME: profile, HOME: profile, USERPROFILE: profile, APPDATA: join(profile, 'roaming'), LOCALAPPDATA: join(profile, 'local'),
    OPENCODE_CONFIG_DIR: join(profile, 'config', 'opencode'), XDG_CONFIG_HOME: join(profile, 'config'),
    XDG_STATE_HOME: join(profile, 'state'), XDG_DATA_HOME: join(profile, 'data'), XDG_CACHE_HOME: join(profile, 'cache'),
    OPENCODE_DISABLE_AUTOUPDATE: '1', OPENCODE_DISABLE_MODELS_FETCH: '1', OPENCODE_DISABLE_EXTERNAL_SKILLS: '1',
    OPENCODE_DISABLE_CLAUDE_CODE: '1', OPENCODE_DISABLE_LSP_DOWNLOAD: '1', OPENCODE_EXPERIMENTAL_DISABLE_FILEWATCHER: '1',
    NO_PROXY: '127.0.0.1,localhost',
  });

  async function check(args) {
    const child = spawn(executable, ['run', '--format', 'json', '--command', command, ...args],
      { cwd: project, env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    const stdoutChunks = [];
    const stderrChunks = [];
    child.stdout.on('data', data => stdoutChunks.push(data));
    child.stderr.on('data', data => stderrChunks.push(data));
    const timeout = setTimeout(() => child.kill(), 480_000);
    let code;
    try { [code] = await once(child, 'close'); } finally { clearTimeout(timeout); }
    const stdout = Buffer.concat(stdoutChunks).toString('utf8');
    const stderr = Buffer.concat(stderrChunks).toString('utf8');
    if (code !== 0) {
      const log = await readFile(join(profile, 'data', 'opencode', 'log', 'opencode.log'), 'utf8').catch(() => '');
      assert.equal(code, 0, [stderr.slice(-2500), stdout.slice(-3500), log.slice(-4500), JSON.stringify(mockTraffic.slice(-12))].join('\n'));
    }
    const events = stdout.split(/\r?\n/u).flatMap(line => { try { return [JSON.parse(line)]; } catch { return []; } });
    const toolEvents = events.filter(event => event.type === 'tool_use' && event.part.state.status === 'completed');
    const skill = toolEvents.find(event => event.part.tool === 'skill' && event.part.state.input.name === command);
    assert.equal(resolve(skill?.part.state.metadata.dir ?? ''), join(project, '.opencode', 'skills', command), stdout.slice(-2200));
    const tasks = toolEvents.filter(event => event.part.tool === 'task');
    assert.equal(tasks.length, 2, stdout.slice(-3500));
    const training = toolEvents.find(event => event.part.tool === 'delivery_train');
    assert.ok(training && toolEvents.indexOf(skill) < toolEvents.indexOf(training) &&
      toolEvents.indexOf(training) < toolEvents.indexOf(tasks[0]), stdout.slice(-3000));
    const explanation = tasks[0].part.state.metadata.deliveryExplanation;
    const result = tasks[1].part.state.metadata.deliveryResult;
    assert.equal(explanation?.role, 'delivery-explainer', stdout.slice(-2500));
    assert.equal(result?.status, 'saved', stdout.slice(-2500));
    assert.deepEqual(result.roles.map(role => role.role), ['delivery-explainer', 'delivery-verifier']);
    assert.equal(new Set(result.roles.map(role => role.sessionID)).size, 2);
    assert.equal(result.roles[0].sessionID, tasks[0].part.state.metadata.sessionId);
    assert.equal(result.roles[1].sessionID, tasks[1].part.state.metadata.sessionId);
    assert.equal(explanation.model_sha256, result.model_sha256);
    assert.equal(explanation.explanations_sha256, result.explanations_sha256);
    assert.equal(dirname(result.output), join(project, 'output'));
    assert.match(basename(result.output), /^delivery-time-shap-[a-f0-9-]+\.zip$/u);
    const report = unzipSync(await readFile(result.output));
    assert.deepEqual(JSON.parse(Buffer.from(report['summary.json']).toString('utf8')), result.summary);
    assert.ok(report['validation.md']?.length > 100);
    assert.ok(report['contributions.csv']?.length > 100);
    const { summary } = result;
    assert.equal(summary.training.rows, 40);
    assert.equal(summary.evaluation.rows, 4);
    assert.ok(Math.abs(summary.mean_absolute_error_minutes - 2.5) < 1e-6);
    assert.ok(summary.max_additivity_error_minutes < 1e-6);
    assert.equal(summary.sample.order_id, 'A-017');
    const { sample } = summary;
    assert.ok(Math.abs(sample.base_minutes - 35) < 1e-6);
    assert.ok(Math.abs(sample.contributions.distance_km + 5) < 1e-6);
    assert.ok(Math.abs(sample.contributions.queued_orders - 10) < 1e-6);
    assert.ok(Math.abs(sample.predicted_minutes - 40) < 1e-6);
    assert.equal(sample.actual_minutes, 43);
    assert.ok(Math.abs(sample.absolute_error_minutes - 3) < 1e-6);
    return { result, predictions: Buffer.from(report['predictions.csv']).toString('utf8') };
  }

  const first = await check([]);
  const custom = ['학습 & 네이티브_사용자_데이터.csv', '평가 & 네이티브_사용자_데이터.csv'].map(name => join(scratch, name));
  await Promise.all(custom.map(async (file, index) => {
    const sample = await readFile(join(project, index ? 'sample-evaluation-deliveries.csv' : 'sample-train-deliveries.csv'), 'utf8');
    await writeFile(file, index ? sample.replace(/^(?!A-017,)(A-\d+),/mu, '네이티브_사용자_데이터,') : sample);
  }));
  requests.rejectNamedSelection = true;
  const second = await check(custom);
  assert.notEqual(first.result.output, second.result.output);
  assert.match(second.predictions, /네이티브_사용자_데이터/u);
  for (const [role, expected] of [['explainer', 'delivery_explain'], ['verifier', 'delivery_verify']]) {
    const roles = mockTraffic.filter(entry => entry.role === role);
    assert.equal(roles.filter(entry => entry.choice === expected).length, 2);
    assert.equal(roles.filter(entry => entry.choice === 'skill').length, 2);
    assert.ok(roles.every(entry => !entry.offered.includes('task') && !entry.offered.includes('bash') && !entry.offered.includes('read')));
  }
  console.log('PASS: Native OpenCode, bundled Skill, ordered child sessions, cold offline bootstrap and default/quoted CSV paths.');
} finally {
  mock.closeAllConnections();
  mock.close();
  const path = await realpath(scratch);
  assert.equal(relative(temporaryRoot, dirname(path)), '');
  assert.match(basename(path), /^delivery-shap-native-/u);
  await rm(path, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
}
