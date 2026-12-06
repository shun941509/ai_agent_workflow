import { execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { lstat, mkdir, mkdtemp, readFile, realpath, rename, rmdir, unlink } from 'node:fs/promises';
import { basename, isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const command = 'part-defect-eval';
const coordinator = 'defect-coordinator';
const provider = 'workflow-local';
const root = fileURLToPath(new URL('.', import.meta.url));
const skillDirectory = resolve(root, '.opencode', 'skills', command);
const outputDirectory = resolve(root, 'output');
const execute = promisify(execFile);
const selectionHeader = 'x-part-defect-next-tool';
const stages = {
  train: { agent: 'defect-trainer', tool: 'defect_train', description: '학습 CSV로 두 모델 훈련' },
  evaluate: { agent: 'defect-evaluator', tool: 'defect_evaluate', description: '별도 CSV에서 두 모델 평가' },
};
const csvToken = /(?:"([^"\r\n]+)"|'([^'\r\n]+)'|([^"'\s]+))/u.source;
const csvPair = new RegExp(`^${csvToken}[ \t]+${csvToken}$`, 'u');
const digestPattern = /^[a-f0-9]{64}$/u;

function samePath(first, second) {
  return typeof second === 'string' && isAbsolute(second) && relative(first, second) === '';
}

function requireLocalPath(path) {
  if (/^[\\/]{2}/u.test(path)) throw new Error('이 PC의 로컬 경로를 지정하세요.');
  return path;
}

async function inputPaths(raw) {
  const prompt = raw.trim();
  const matches = prompt ? csvPair.exec(prompt) : null;
  if (prompt && !matches) throw new Error(`/${command} 또는 /${command} "학습.csv" "평가.csv"를 입력하세요.`);
  const paths = matches ? [matches[1] ?? matches[2] ?? matches[3], matches[4] ?? matches[5] ?? matches[6]]
    : ['sample-train.csv', 'sample-evaluation.csv'];
  const [train, evaluation] = await Promise.all(paths.map(async path => {
    const file = requireLocalPath(await realpath(requireLocalPath(resolve(root, path))));
    if (!file.toLowerCase().endsWith('.csv') || !(await lstat(file)).isFile()) {
      throw new Error('학습과 평가에는 로컬 CSV 파일을 지정하세요.');
    }
    return file;
  }));
  if (samePath(train, evaluation)) throw new Error('학습 CSV와 평가 CSV는 별도 파일이어야 합니다.');
  return { train, evaluation };
}

async function runPython(executable, args, signal, timeout = 120_000) {
  const { stdout } = await execute(executable, args, {
    cwd: root, encoding: 'utf8', windowsHide: true, timeout, maxBuffer: 256 * 1024, signal,
  });
  return JSON.parse(stdout.trim());
}

async function runtimePython(signal) {
  const args = ['-I', '-B', '-X', 'utf8', resolve(root, 'bootstrap_runtime.py')];
  let runtime;
  try {
    runtime = await runPython('py', ['-3.13', ...args], signal, 360_000);
  } catch (error) {
    const launcherUnavailable = ['ENOENT', 9009].includes(error.code) ||
      /no (suitable|installed|matching) python|requested python version.*not installed/iu.test(error.stderr ?? '');
    if (!launcherUnavailable) throw error;
    runtime = await runPython('python', args, signal, 360_000);
  }
  if (typeof runtime?.python !== 'string' || !isAbsolute(runtime.python)) throw new Error('로컬 Python 실행 경로를 확인하지 못했습니다.');
  return requireLocalPath(runtime.python);
}

async function prepare(request, signal) {
  await mkdir(outputDirectory).catch(error => { if (error.code !== 'EEXIST') throw error; });
  const directory = await lstat(outputDirectory);
  if (!directory.isDirectory() || directory.isSymbolicLink() || !samePath(outputDirectory, await realpath(outputDirectory))) {
    throw new Error('결과 폴더는 예제 폴더 바로 아래의 실제 output 디렉터리여야 합니다.');
  }
  request.directory = await mkdtemp(resolve(outputDirectory, '.part-defect-'));
  request.modelPath = resolve(request.directory, 'models.json');
  request.stagedZip = resolve(request.directory, 'evaluation.zip');
  request.python = await runtimePython(signal);
}

async function fileDigest(file) {
  const entry = await lstat(file);
  if (!entry.isFile() || entry.isSymbolicLink() || !samePath(file, await realpath(file))) {
    throw new Error('이번 실행에서 생성한 파일을 확인하지 못했습니다.');
  }
  return createHash('sha256').update(await readFile(file)).digest('hex');
}

async function runStage(child, signal) {
  const { request, stage } = child;
  try {
    if (stage === 'train') await prepare(request, signal);
    else if (await fileDigest(request.modelPath) !== request.training.model_sha256) {
      throw new Error('학습 후 모델 파일이 달라졌습니다. 새 실행을 시작하세요.');
    }
    const args = stage === 'train'
      ? ['train', '--train', request.paths.train, '--model', request.modelPath]
      : ['evaluate', '--model', request.modelPath, '--model-sha256', request.training.model_sha256,
          '--evaluation', request.paths.evaluation, '--output', request.stagedZip];
    const receipt = await runPython(request.python, ['-I', '-B', '-X', 'utf8', resolve(root, 'generate_for_agent.py'), ...args], signal);
    if (stage === 'train') {
      if (receipt?.status !== 'trained' || !samePath(request.modelPath, receipt.model) ||
          !digestPattern.test(receipt.model_sha256 ?? '') || await fileDigest(request.modelPath) !== receipt.model_sha256 ||
          !Number.isSafeInteger(receipt.training?.rows)) throw new Error('학습 결과와 모델 파일을 대조하지 못했습니다.');
      child.receipt = { model_sha256: receipt.model_sha256, training: receipt.training };
      return `학습 완료 · ${receipt.training.rows}건 · 같은 실행의 기준선과 결정 트리 저장 완료`;
    }
    if (receipt?.status !== 'evaluated' || !samePath(request.stagedZip, receipt.zip) ||
        receipt.model_sha256 !== request.training.model_sha256 || !validSummary(receipt.summary)) {
      throw new Error('고정 모델과 평가 결과를 대조하지 못했습니다.');
    }
    child.receipt = { summary: receipt.summary, zipDigest: await fileDigest(request.stagedZip) };
    return ['평가 완료', ...summaryLines(receipt.summary)].join('\n');
  } catch (error) {
    request.stage = 'failed';
    const detail = error.stderr?.trim().split(/\r?\n/u).at(-1) || error.message;
    child.failure = detail.slice(0, 800);
    throw new Error(child.failure);
  }
}

function validSummary(summary) {
  const rows = summary?.evaluation?.rows;
  const defects = summary?.evaluation?.defective;
  return Number.isSafeInteger(rows) && rows > 0 && Number.isSafeInteger(defects) && defects >= 0 && defects <= rows &&
    [summary.baseline, summary.tree].every(metrics => metrics &&
      [metrics.correct, metrics.defects_found, metrics.missed_defects, metrics.false_positives]
        .every(value => Number.isSafeInteger(value) && value >= 0 && value <= rows) &&
      metrics.defects_found + metrics.missed_defects === defects &&
      metrics.correct + metrics.missed_defects + metrics.false_positives === rows &&
      Math.abs(metrics.accuracy - metrics.correct / rows) <= 1e-9);
}

function summaryLines(summary) {
  return [['기준선', summary.baseline], ['결정 트리', summary.tree]].map(([label, metrics]) =>
    `${label} · 정확도 ${(metrics.accuracy * 100).toFixed(1)}% (${metrics.correct}/${summary.evaluation.rows})` +
    ` · 불량 발견 ${metrics.defects_found}/${summary.evaluation.defective}건 · 놓침 ${metrics.missed_defects}건` +
    ` · 정상 오탐 ${metrics.false_positives}건`);
}

function requireLocalModel(address) {
  try {
    const url = new URL(address);
    if (!['http:', 'https:'].includes(url.protocol) || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ||
        url.username || url.password) throw new Error();
  } catch {
    throw new Error('opencode.json의 workflow-local 모델 주소를 이 PC의 루프백 주소로 지정하세요.');
  }
}

function installLocalModelSelection(config) {
  const options = config.provider?.[provider]?.options;
  requireLocalModel(options?.baseURL);
  config.enabled_providers = [provider];
  for (const server of Object.values(config.mcp ?? {})) {
    if (server && typeof server === 'object') server.enabled = false;
  }
  const fetchModel = options.fetch ?? fetch;
  options.fetch = async (input, init) => {
    requireLocalModel(input instanceof Request ? input.url : input);
    const localInit = { ...init, redirect: 'error' };
    const headers = new Headers(init?.headers);
    const [name, role] = (headers.get(selectionHeader) ?? '').split('/');
    headers.delete(selectionHeader);
    if (!name || typeof init?.body !== 'string') return fetchModel(input, { ...localInit, headers });
    const body = JSON.parse(init.body);
    const selected = body.tools?.find(tool => tool.function?.name === name);
    if (!selected) return fetchModel(input, { ...localInit, headers });
    const fields = selected.function.parameters?.properties;
    if (name === 'skill' && fields?.name) fields.name.enum = [command];
    if (name === 'task' && role && fields?.subagent_type) fields.subagent_type.enum = [role];
    const forced = { ...body, tool_choice: { type: 'function', function: { name } } };
    const response = await fetchModel(input, { ...localInit, headers, body: JSON.stringify(forced) });
    if (![400, 422].includes(response.status) || !/tool[_ ]choice/i.test(await response.clone().text())) return response;
    return fetchModel(input, { ...localInit, headers, body: JSON.stringify(body) });
  };
}

export default {
  id: 'studio-part-defect-eval',
  async server({ client }) {
    const requests = new Map();
    const children = new Map();
    let localModelConfigured = false;

    async function finish(sessionID, request) {
      if (requests.get(sessionID) !== request) return;
      requests.delete(sessionID);
      for (const child of request.children) {
        if (child.sessionID) children.delete(child.sessionID);
        await child.work?.catch(() => {});
      }
      for (const file of [request.modelPath, request.stagedZip].filter(Boolean)) await unlink(file).catch(() => {});
      if (request.directory) await rmdir(request.directory).catch(() => {});
    }

    function stageTool(stage) {
      return {
        description: stages[stage].description + ' 전용 로컬 도구. 인자가 필요 없습니다.', args: {},
        async execute(_args, context) {
          const child = children.get(context.sessionID);
          if (child?.stage !== stage || context.agent !== stages[stage].agent || !child.skill ||
              child.request.active !== child || child.request.stage !== stage) {
            throw new Error('이 명령의 해당 하위 Agent만 동봉 Skill을 호출한 뒤 실행할 수 있습니다.');
          }
          child.work ??= runStage(child, context.abort);
          return await child.work;
        },
      };
    }

    return {
      tool: { defect_train: stageTool('train'), defect_evaluate: stageTool('evaluate') },
      async config(config) {
        installLocalModelSelection(config);
        localModelConfigured = true;
      },
      async 'command.execute.before'(input, output) {
        if (input.command !== command) return;
        if (!localModelConfigured) throw new Error('opencode.json의 workflow-local 모델 주소를 확인하세요.');
        if (requests.has(input.sessionID)) throw new Error('이 대화의 검증이 끝난 뒤 명령을 다시 입력하세요.');
        const paths = await inputPaths(input.arguments);
        const id = randomUUID();
        requests.set(input.sessionID, { id, sessionID: input.sessionID, paths, stage: 'skill', children: [] });
        output.parts.splice(0, output.parts.length, {
          type: 'text', text: '동봉된 part-defect-eval Skill을 호출하고 학습 Agent와 평가 Agent를 순서대로 맡기세요.',
          metadata: { partDefectRequest: id },
        });
      },
      async 'chat.message'(input, output) {
        const request = requests.get(input.sessionID);
        if (request) {
          request.authorized = input.agent === coordinator && output.parts.some(part =>
            part.type === 'text' && part.metadata?.partDefectRequest === request.id);
          if (!request.authorized) throw new Error(`/${command} 명령에서 대표 Agent를 사용하세요.`);
          return;
        }
        if (!Object.values(stages).some(stage => stage.agent === input.agent)) return;
        const session = await client.session.get({ path: { id: input.sessionID } });
        const child = requests.get(session.data?.parentID)?.active;
        if (!child || child.sessionID || stages[child.stage].agent !== input.agent) {
          throw new Error(`/${command} 명령의 대표 Agent에서 이 역할을 호출하세요.`);
        }
        child.sessionID = input.sessionID;
        children.set(input.sessionID, child);
      },
      async 'chat.headers'(input, output) {
        const request = requests.get(input.sessionID);
        const child = children.get(input.sessionID);
        if (!request && !child) return;
        if (input.model.providerID !== provider) throw new Error('이 작업은 workflow-local 모델에서 실행하세요.');
        if (child) {
          if (!child.skill) output.headers[selectionHeader] = 'skill';
          else if (!child.work) output.headers[selectionHeader] = stages[child.stage].tool;
        } else if (request.authorized && !request.active) {
          if (request.stage === 'skill') output.headers[selectionHeader] = 'skill';
          else if (Object.hasOwn(stages, request.stage)) output.headers[selectionHeader] = 'task/' + stages[request.stage].agent;
        }
      },
      async 'tool.execute.before'(input, { args }) {
        const request = requests.get(input.sessionID);
        const child = children.get(input.sessionID);
        if (!request && !child) return;
        if (input.tool === 'skill' && args?.name === command && (child || request.authorized && request.stage === 'skill')) return;
        if (child?.skill && input.tool === stages[child.stage].tool) return;
        if (request?.authorized && !request.active && Object.hasOwn(stages, request.stage) && input.tool === 'task') {
          const stage = request.stage;
          const next = { request, stage, callID: input.callID };
          request.active = next;
          request.children.push(next);
          for (const key of Object.keys(args)) delete args[key];
          Object.assign(args, {
            description: stages[stage].description, subagent_type: stages[stage].agent,
            prompt: `${stages[stage].description}. 동봉 Skill을 호출하고 전용 도구 결과를 전달하세요.`,
          });
          return;
        }
        throw new Error('현재 단계에 허용된 도구만 실행할 수 있습니다.');
      },
      async 'tool.execute.after'(input, output) {
        const request = requests.get(input.sessionID);
        const child = children.get(input.sessionID);
        if (input.tool === 'skill' && (request?.authorized || child)) {
          if (input.args?.name !== command || output.metadata?.name !== command || !samePath(skillDirectory, output.metadata?.dir)) {
            throw new Error('이 프로젝트에 동봉된 Skill을 확인하지 못했습니다.');
          }
          if (child) child.skill = true;
          else request.stage = 'train';
          return;
        }
        if (!request?.active || input.tool !== 'task' || input.callID !== request.active.callID) return;
        const active = request.active;
        const metadata = output?.metadata;
        if (request.stage !== active.stage || !active.receipt || !active.sessionID ||
            metadata?.parentSessionId !== request.sessionID || metadata.sessionId !== active.sessionID) {
          request.stage = 'failed';
          throw new Error(active.failure ?? `${stages[active.stage].description} 결과가 확인되지 않아 실행을 완료할 수 없습니다.`);
        }
        request.active = undefined;
        const audited = { role: stages[active.stage].agent, sessionID: active.sessionID };
        if (active.stage === 'train') {
          request.training = active.receipt;
          request.trainSession = audited;
          request.stage = 'evaluate';
          metadata.partDefectTraining = { ...audited, ...active.receipt };
          output.output = '학습 완료 · 고정한 두 모델을 별도 평가 CSV에서 평가하세요.';
          return;
        }
        if (await fileDigest(request.stagedZip) !== active.receipt.zipDigest) throw new Error('평가 결과 ZIP이 달라졌습니다.');
        const destination = resolve(outputDirectory, `${command}-${request.id}.zip`);
        await rename(request.stagedZip, destination);
        request.stage = 'done';
        metadata.partDefectResult = { status: 'saved', output: destination,
          summary: active.receipt.summary, model_sha256: request.training.model_sha256,
          roles: [request.trainSession, audited] };
        output.output = [`output=${destination}`, '학습·평가 완료', ...summaryLines(active.receipt.summary),
          `결과 ZIP ${basename(destination)} · evaluation.md · predictions.csv`].join('\n');
      },
      async event({ event }) {
        const sessionID = event.type === 'session.deleted' ? event.properties.info.id : event.properties.sessionID;
        const request = requests.get(sessionID);
        if (!request) return;
        if (event.type === 'session.deleted') await finish(sessionID, request);
        if (event.type !== 'session.status') return;
        if (event.properties.status.type === 'busy') request.running = true;
        if (request.running && event.properties.status.type === 'idle') await finish(sessionID, request);
      },
    };
  },
};
