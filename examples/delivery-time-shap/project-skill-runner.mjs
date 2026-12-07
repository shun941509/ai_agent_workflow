import { execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { lstat, mkdir, mkdtemp, readFile, realpath, rename, rmdir, unlink } from 'node:fs/promises';
import { basename, isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const command = 'delivery-time-shap';
const coordinator = 'delivery-coordinator';
const provider = 'workflow-local';
const root = fileURLToPath(new URL('.', import.meta.url));
const skillDirectory = resolve(root, '.opencode', 'skills', command);
const outputDirectory = resolve(root, 'output');
const execute = promisify(execFile);
const selectionHeader = 'x-delivery-time-next-tool';
const stages = {
  explain: { agent: 'delivery-explainer', tool: 'delivery_explain', description: '주문별 예상 배송 시간과 SHAP 기여도 계산' },
  verify: { agent: 'delivery-verifier', tool: 'delivery_verify', description: '기여도 합과 실제 배송 시간 대비 오차 검증' },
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
    : ['sample-train-deliveries.csv', 'sample-evaluation-deliveries.csv'];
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
  request.directory = await mkdtemp(resolve(outputDirectory, '.delivery-time-'));
  request.modelPath = resolve(request.directory, 'model.json');
  request.explanationPath = resolve(request.directory, 'explanations.json');
  request.stagedZip = resolve(request.directory, 'verified.zip');
  request.python = await runtimePython(signal);
}

async function fileDigest(file) {
  const entry = await lstat(file);
  if (!entry.isFile() || entry.isSymbolicLink() || !samePath(file, await realpath(file))) {
    throw new Error('이번 실행에서 생성한 파일을 확인하지 못했습니다.');
  }
  return createHash('sha256').update(await readFile(file)).digest('hex');
}

function runStagePython(request, args, signal) {
  return runPython(request.python, ['-I', '-B', '-X', 'utf8', resolve(root, 'generate_for_agent.py'), ...args], signal);
}

function positiveCount(value) {
  return Number.isSafeInteger(value) && value > 0;
}

async function train(request, signal) {
  let receipt;
  try {
    await prepare(request, signal);
    receipt = await runStagePython(request, ['train', '--train', request.paths.train, '--model', request.modelPath], signal);
    if (receipt?.status !== 'trained' || !samePath(request.modelPath, receipt.model) ||
        !digestPattern.test(receipt.model_sha256 ?? '') || await fileDigest(request.modelPath) !== receipt.model_sha256 ||
        !positiveCount(receipt.training_rows)) throw new Error('모델과 학습 완료 기록이 일치하지 않습니다.');
  } catch {
    request.stage = 'failed';
    throw new Error('학습을 완료하지 못했습니다. Windows용 Python 3.13 환경과 학습 CSV 형식을 확인하세요.');
  }
  request.training = { model_sha256: receipt.model_sha256, rows: receipt.training_rows };
  request.stage = 'explain';
  return `학습 완료 · ${receipt.training_rows}건 · 이번 실행의 배송 시간 모델 고정`;
}

async function runStage(child, signal) {
  const { request, stage } = child;
  try {
    const modelHash = request.training.model_sha256;
    if (await fileDigest(request.modelPath) !== modelHash) throw new Error('학습 모델이 달라졌습니다.');
    const modelArguments = ['--model', request.modelPath, '--model-sha256', modelHash, '--evaluation', request.paths.evaluation];
    if (stage === 'explain') {
      const receipt = await runStagePython(request,
        ['explain', ...modelArguments, '--explanations', request.explanationPath], signal);
      if (receipt?.status !== 'explained' || !samePath(request.explanationPath, receipt.explanations) ||
          receipt.model_sha256 !== modelHash || !positiveCount(receipt.orders) ||
          !digestPattern.test(receipt.explanations_sha256 ?? '') ||
          await fileDigest(request.explanationPath) !== receipt.explanations_sha256) {
        throw new Error('설명 결과와 고정 파일이 일치하지 않습니다.');
      }
      child.receipt = { orders: receipt.orders, explanations_sha256: receipt.explanations_sha256 };
      return `설명 계산 완료 · 평가 주문 ${receipt.orders}건 · 주문별 기준과 거리·대기 주문 기여도 고정`;
    }

    const explanationHash = request.explanation.explanations_sha256;
    if (await fileDigest(request.explanationPath) !== explanationHash) throw new Error('설명 결과 파일이 달라졌습니다.');
    const receipt = await runStagePython(request,
      ['verify', ...modelArguments, '--explanations', request.explanationPath,
        '--explanations-sha256', explanationHash, '--output', request.stagedZip], signal);
    if (receipt?.status !== 'verified' || !samePath(request.stagedZip, receipt.zip) ||
        receipt.model_sha256 !== modelHash || !validSummary(receipt.summary, request)) {
      throw new Error('고정 모델과 검증 결과가 일치하지 않습니다.');
    }
    child.receipt = { summary: receipt.summary, zipDigest: await fileDigest(request.stagedZip) };
    return ['검증 완료', ...summaryLines(receipt.summary)].join('\n');
  } catch {
    request.stage = 'failed';
    child.failure = stage === 'explain'
      ? '설명을 완료하지 못했습니다. 평가 CSV 형식과 학습 CSV에 중복된 주문 ID가 있는지 확인하세요.'
      : '검증을 통과하지 못했습니다. 평가 CSV와 같은 실행에서 고정한 모델 및 설명 결과를 확인하세요.';
    throw new Error(child.failure);
  }
}

function closeEnough(left, right) {
  return Math.abs(left - right) <= Math.max(1e-6, 1e-6 * Math.max(Math.abs(left), Math.abs(right)));
}

function validSummary(summary, request) {
  const sample = summary?.sample;
  const contributions = sample?.contributions;
  return summary?.training?.rows === request.training.rows &&
    summary?.evaluation?.rows === request.explanation.orders &&
    [summary.mean_absolute_error_minutes, summary.max_additivity_error_minutes]
      .every(value => Number.isFinite(value) && value >= 0) &&
    typeof sample?.order_id === 'string' && sample.order_id.length > 0 &&
    [sample.distance_km, sample.queued_orders, sample.base_minutes, sample.predicted_minutes,
      sample.actual_minutes, sample.absolute_error_minutes].every(value => Number.isFinite(value) && value >= 0) &&
    [contributions?.distance_km, contributions?.queued_orders].every(Number.isFinite) &&
    closeEnough(sample.base_minutes + contributions.distance_km + contributions.queued_orders, sample.predicted_minutes) &&
    closeEnough(Math.abs(sample.actual_minutes - sample.predicted_minutes), sample.absolute_error_minutes);
}

function summaryLines(summary) {
  const { sample } = summary;
  return [
    `평가 주문 ${summary.evaluation.rows}건 · 평균 절대오차 ${summary.mean_absolute_error_minutes.toFixed(2)}분`,
    `기여도 합 대조 통과 · 최대 잔차 ${summary.max_additivity_error_minutes.toPrecision(3)}분`,
    `대표 주문 · 예상 ${sample.predicted_minutes.toFixed(2)}분 · 실제 ${sample.actual_minutes.toFixed(2)}분 · 절대오차 ${sample.absolute_error_minutes.toFixed(2)}분`,
    `기준 ${sample.base_minutes.toFixed(2)}분 · 배송 거리 ${signedMinutes(sample.contributions.distance_km)} · 대기 주문 ${signedMinutes(sample.contributions.queued_orders)}`,
  ];
}

function signedMinutes(value) {
  return (value > 0 ? '+' : '') + value.toFixed(2) + '분';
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
  id: 'studio-delivery-time-shap',
  async server({ client }) {
    const requests = new Map();
    const children = new Map();
    let localModelConfigured = false;

    async function finish(sessionID, request) {
      if (requests.get(sessionID) !== request) return;
      requests.delete(sessionID);
      await request.trainingWork?.catch(() => {});
      for (const child of request.children) {
        if (child.sessionID) children.delete(child.sessionID);
        await child.work?.catch(() => {});
      }
      for (const file of [request.modelPath, request.explanationPath, request.stagedZip].filter(Boolean)) {
        await unlink(file).catch(() => {});
      }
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
      tool: {
        delivery_train: {
          description: '학습 CSV로 배송 시간 모델을 고정하는 대표 Agent 전용 로컬 도구. 인자가 필요 없습니다.',
          args: {},
          async execute(_args, context) {
            const request = requests.get(context.sessionID);
            if (context.agent !== coordinator || !request?.authorized || request.stage !== 'train') {
              throw new Error('이 명령의 대표 Agent에서 동봉 Skill을 호출한 뒤 학습하세요.');
            }
            request.trainingWork ??= train(request, context.abort);
            return await request.trainingWork;
          },
        },
        delivery_explain: stageTool('explain'),
        delivery_verify: stageTool('verify'),
      },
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
          type: 'text', text: '동봉된 delivery-time-shap Skill을 호출하고 모델 학습 뒤 설명 Agent와 검증 Agent를 순서대로 맡기세요.',
          metadata: { deliveryRequest: id },
        });
      },
      async 'chat.message'(input, output) {
        const request = requests.get(input.sessionID);
        if (request) {
          request.authorized = input.agent === coordinator && output.parts.some(part =>
            part.type === 'text' && part.metadata?.deliveryRequest === request.id);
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
          else if (request.stage === 'train') output.headers[selectionHeader] = 'delivery_train';
          else if (Object.hasOwn(stages, request.stage)) output.headers[selectionHeader] = 'task/' + stages[request.stage].agent;
        }
      },
      async 'tool.execute.before'(input, { args }) {
        const request = requests.get(input.sessionID);
        const child = children.get(input.sessionID);
        if (!request && !child) return;
        if (input.tool === 'skill' && args?.name === command && (child || request.authorized && request.stage === 'skill')) return;
        if (child?.skill && input.tool === stages[child.stage].tool) return;
        if (request?.authorized && request.stage === 'train' && input.tool === 'delivery_train') return;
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
        if (active.stage === 'explain') {
          request.explanation = active.receipt;
          request.explainSession = audited;
          request.stage = 'verify';
          metadata.deliveryExplanation = { ...audited, ...active.receipt, model_sha256: request.training.model_sha256 };
          output.output = '설명 계산 완료 · 평가 주문의 예측 시간과 항목별 기여도를 검증하세요.';
          return;
        }
        if (await fileDigest(request.stagedZip) !== active.receipt.zipDigest) throw new Error('검증 결과 ZIP이 달라졌습니다.');
        const destination = resolve(outputDirectory, `${command}-${request.id}.zip`);
        await rename(request.stagedZip, destination);
        request.stage = 'done';
        metadata.deliveryResult = { status: 'saved', output: destination,
          summary: active.receipt.summary, model_sha256: request.training.model_sha256,
          explanations_sha256: request.explanation.explanations_sha256, roles: [request.explainSession, audited] };
        output.output = [`output=output/${basename(destination)}`, '설명·검증 완료', ...summaryLines(active.receipt.summary),
          'ZIP 구성 · predictions.csv · contributions.csv · validation.md · summary.json'].join('\n');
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
