import { parseJavaScript } from './javascript';
import { parsePython } from './python';
import { isCodeFile } from './files';
import { readStudioAgents } from './studio-agents';
import { readCodeAgents } from './code-agents';
import { readAgentProfiles } from './profiles';
import { appendRun, type Endpoint } from './run-flow';
import type { Analysis, Feature, FlowEvent, FlowNode, ParsedFunction, ParsedModule, SourceFile } from './types';

interface Routine {
  path: string;
  fn: ParsedFunction;
  module: ParsedModule;
}

// Index only unambiguous declarations. Two same-named methods are never resolved by filename order.
function indexUnique(index: Map<string, Routine | null>, key: string, routine: Routine) {
  index.set(key, index.has(key) ? null : routine);
}

function relativePath(origin: string, specifier: string) {
  const parts = origin.split('/').slice(0, -1);
  for (const part of specifier.split('/')) {
    if (part === '..') { if (!parts.length) return; parts.pop(); }
    else if (part && part !== '.') parts.push(part);
  }
  return parts.join('/');
}

function resolver(routines: Routine[], files: SourceFile[]) {
  const symbols = new Map<string, Routine | null>();
  const python = new Map<string, Routine | null>();
  const paths = new Set(files.map(file => file.path));
  for (const routine of routines) {
    const {path, fn} = routine;
    indexUnique(symbols, path + '#' + fn.name, routine);
    if (fn.isDefault && fn.name !== 'default') {
      const method = fn.name.indexOf('.');
      indexUnique(symbols, path + '#default' + (method < 0 ? '' : fn.name.slice(method)), routine);
    }
    if (/\.py$/i.test(path)) {
      const module = path.replace(/\.py$/i, '').replace(/\/__init__$/, '').replaceAll('/', '.');
      indexUnique(python, module + '.' + fn.name, routine);
      if (module.startsWith('src.')) indexUnique(python, module.slice(4) + '.' + fn.name, routine);
    }
  }
  return (origin: Routine, target: string) => {
    const [first, ...tail] = target.split('.');
    const bindings = origin.fn.imports ?? origin.module.imports;
    const imported = Object.hasOwn(bindings, first) ? bindings[first] : undefined;
    if (!imported) return symbols.get(origin.path + '#' + target);
    if (/\.py$/i.test(origin.path)) {
      const name = [imported, ...tail].join('.');
      if (!name.startsWith('.')) return python.get(name);
      const dots = name.match(/^\.+/)![0].length;
      const prefix = origin.path.split('/').slice(0, -dots);
      return python.get([...prefix, name.slice(dots)].filter(Boolean).join('.'));
    }
    const [specifier, member] = imported.split('#');
    if (!specifier.startsWith('.') || !member) return;
    const base = relativePath(origin.path, specifier);
    if (!base) return;
    const symbol = (member === '*' ? tail : [member, ...tail]).join('.');
    if (paths.has(base)) return symbols.get(base + '#' + symbol);
    const stem = base.replace(/\.(?:[cm]?js|jsx)$/, '');
    for (const ext of ['.ts', '.tsx', '.js', '.jsx', '.mts', '.mjs', '.cts', '.cjs']) {
      for (const path of [stem + ext, stem + '/index' + ext]) {
        if (paths.has(path)) return symbols.get(path + '#' + symbol);
      }
    }
  };
}

type TargetMap = Map<FlowEvent, Routine>;

/** Stop after a return, including when both arms of a branch return. */
function visitReachable(events: FlowEvent[], visit: (event: FlowEvent) => void): boolean {
  for (const event of events) {
    visit(event);
    if (event.kind !== 'branch' && event.possible) visitReachable(event.possible, visit);
    if (event.kind !== 'branch' && (event.kind === 'return' || event.stops) && !event.when) return false;
    if (event.kind === 'branch') {
      const yes = visitReachable(event.yes, visit);
      const no = visitReachable(event.no, visit);
      if (!yes && !no) return false;
    }
  }
  return true;
}

function drawFeature(root: Routine, targets: TargetMap, relevant:Set<Routine>, agents:ReturnType<typeof readCodeAgents>, warnings: Set<string>): Feature {
  const feature: Feature = {
    id: root.path + '#' + root.fn.line + ':' + root.fn.name, name: root.fn.name,
    path: root.path, line: root.fn.line, nodes: [], edges: [],
  };
  const active = new Set<Routine>([root]);
  function node(kind: FlowNode['kind'], label: string, path: string, line: number, incoming: Endpoint[], definition?: FlowNode['definition']) {
    const id = String(feature.nodes.length + 1);
    feature.nodes.push({id, kind, label, path, line, ...(definition && {definition})});
    for (const end of incoming) {
      if (feature.edges.length >= 800) { warnings.add(root.fn.name + '의 연결 표시 한도에 도달했습니다.'); break; }
      feature.edges.push({path, line, ...end, to:id});
    }
    return [{from:id}];
  }
  function callStep(event:Exclude<FlowEvent, {kind:'branch'}>, routine:Routine, incoming:Endpoint[]) {
    const target = targets.get(event);
    if (target && relevant.has(target) && (event.agentMethod || /^[^.]*Agent\./.test(target.fn.name))) {
      feature.kind = 'workflow';
      return node('agent', target.fn.name, routine.path, event.line, incoming, {path:target.path, line:target.fn.line});
    }
    return node(event.kind, event.label, routine.path, event.line, incoming);
  }
  function atLimit(depth: number) {
    if (feature.nodes.length < 180 && depth < 40) return false;
    warnings.add(`${root.fn.name}의 표시 한도에 도달했습니다. 흐름도에는 일부 단계만 표시됩니다.`);
    return true;
  }
  // Exception handlers and concurrent jobs may contain calls whose order is unknowable.
  // Their evidence hangs off the region; possible calls are never chained into an invented sequence.
  function candidates(events: FlowEvent[], routine: Routine, origin: string, depth: number) {
    visitReachable(events, event => {
      if (atLimit(depth)) return;
      if (event.kind !== 'branch' && event.agentRun) {
        feature.kind = 'workflow';
        appendRun(feature, agents, routine.path, routine.fn.imports ?? routine.module.imports,
          event.line, event.agentRun, [{from:origin, label:'호출 후보'}], warnings);
        return;
      }
      const callee = targets.get(event);
      if (event.kind === 'branch' || (event.kind !== 'model' && event.kind !== 'tool' && !callee)) return;
      const [step] = callStep(event, routine, [{from:origin, label:'호출 후보'}]);
      if (callee && !active.has(callee)) {
        active.add(callee);
        candidates(callee.fn.events, callee, step.from, depth + 1);
        active.delete(callee);
      }
    });
  }
  // Each frame collects explicit returns separately so an early return cannot enter its sibling branch.
  function walk(events: FlowEvent[], routine: Routine, incoming: Endpoint[], returned: Endpoint[], depth: number): Endpoint[] {
    let pending = incoming;
    for (const event of events) {
      if (!pending.length) break;
      if (atLimit(depth)) return [];
      if (event.kind === 'branch') {
        const [condition] = node('branch', event.label, routine.path, event.line, pending);
        const split = {...condition, path:routine.path, line:event.line};
        const yes = walk(event.yes, routine, [{...split, label:'참'}], returned, depth + 1);
        const no = walk(event.no, routine, [{...split, label:'거짓'}], returned, depth + 1);
        pending = [...yes, ...no];
        continue;
      }
      const target = targets.get(event);
      // In a command-line entry point, input and output are observable steps of the request.
      if (routine === root && root.fn.name === '<module>' && event.kind === 'call' && event.target && !target) {
        const python = /\.py$/i.test(root.path);
        const bindings = root.fn.imports ?? root.module.imports;
        const builtin = !Object.hasOwn(bindings, event.target.split('.')[0]);
        if (builtin && python && event.target === 'input') {
          pending = node('input', '콘솔 입력', root.path, event.line, pending);
          continue;
        }
        if (builtin && event.target === (python ? 'print' : 'console.log')) {
          pending = node('output', '콘솔 출력', root.path, event.line, pending);
          continue;
        }
      }
      if (event.kind === 'call' && !event.agentRun && !target) continue;
      const skipped: Endpoint[] = [];
      if (event.when) {
        const [condition] = node('branch', event.when, routine.path, event.line, pending);
        const split = {...condition, path:routine.path, line:event.line};
        skipped.push({...split, label:'거짓'});
        pending = [{...split, label:'참'}];
      }
      if (event.agentRun) {
        feature.kind = 'workflow';
        pending = appendRun(feature, agents, routine.path, routine.fn.imports ?? routine.module.imports,
          event.line, event.agentRun, pending, warnings);
        pending.push(...skipped);
        continue;
      }
      const background = (event.kind === 'dynamic' && event.background) ||
        (target?.fn.async && (event.background || event.unjoined)) ? pending : undefined;
      if (background) pending = background.map(edge => ({...edge,
        label:[edge.label, '완료를 기다리지 않고 시작'].filter(Boolean).join(' · ')}));
      pending = callStep(event, routine, pending);
      if (event.possible) candidates(event.possible, routine, pending[0].from, depth + 1);
      if (event.stops) {
        pending = [];
      } else if (event.kind === 'return') {
        returned.push(...pending);
        pending = [];
      } else if (target) {
        if (!active.has(target)) {
          active.add(target);
          const exits: Endpoint[] = [];
          const end = walk(target.fn.events, target, pending, exits, depth + 1);
          pending = [...end, ...exits];
          active.delete(target);
        } else {
          warnings.add(`${root.fn.name}의 재귀 호출은 호출 위치까지만 표시됩니다.`);
        }
      }
      pending = [...(background ?? pending), ...skipped];
    }
    return pending;
  }
  const entryLabel = root.fn.name === '<module>' ? '스크립트 시작 · ' + root.path : root.fn.name;
  const entry = node('entry', entryLabel, root.path, root.fn.line, []);
  walk(root.fn.events, root, entry, [], 0);
  if (root.fn.name === '<module>' && feature.kind === 'workflow') feature.name = entryLabel;
  return feature;
}

export function analyzeProject(files: SourceFile[]): Analysis {
  const studio = readStudioAgents(files);
  const otherFiles = files.filter(file => !studio.consumed.has(file.path));
  const codeFiles = otherFiles.filter(file => isCodeFile(file.path));
  const profiles = readAgentProfiles(otherFiles);
  const agentCode = readCodeAgents(codeFiles);
  const warnings = new Set([...studio.warnings, ...profiles.warnings, ...agentCode.warnings]);
  const routines: Routine[] = [];
  for (const file of codeFiles) {
    try {
      const module = /\.py$/i.test(file.path) ? parsePython(file) : parseJavaScript(file);
      for (const fn of module.functions) routines.push({path:file.path, fn, module});
    } catch {
      warnings.add(`${file.path}의 구문을 읽을 수 없어 건너뛰었습니다.`);
    }
  }
  const resolve = resolver(routines, codeFiles);
  const targets: TargetMap = new Map();
  const callers = new Map<Routine, Set<Routine>>();
  const callees = new Map<Routine, Set<Routine>>();
  const relevant = new Set<Routine>();
  for (const routine of routines) {
    visitReachable(routine.fn.events, event => {
      if (event.kind === 'model' || (event.kind !== 'branch' && event.agentRun)) relevant.add(routine);
      if (event.kind !== 'call' || !event.target) return;
      const target = resolve(routine, event.target);
      if (!target) return;
      // Calling a Python async def only constructs a coroutine. Its body runs
      // when it is awaited or scheduled, unlike a JS async function.
      if (target.fn.async && event.unjoined && !event.background && /\.py$/i.test(routine.path)) return;
      targets.set(event, target);
      if (!callers.has(target)) callers.set(target, new Set());
      if (!callees.has(routine)) callees.set(routine, new Set());
      callers.get(target)!.add(routine);
      callees.get(routine)!.add(target);
    });
  }
  // Set iteration also visits newly added callers, reaching entry points across files.
  for (const routine of relevant) for (const caller of callers.get(routine) ?? []) relevant.add(caller);
  const features: Feature[] = [];
  const covered = new Set<Routine>();
  function addFeature(root: Routine) {
    const queue = [root];
    while (queue.length) {
      const routine = queue.pop()!;
      if (covered.has(routine)) continue;
      covered.add(routine);
      for (const next of callees.get(routine) ?? []) if (relevant.has(next)) queue.push(next);
    }
    if (features.length >= 100) {
      warnings.add('표시할 수 있는 기능 100개를 초과했습니다. 살펴볼 하위 폴더를 선택하세요.');
      return;
    }
    const feature = drawFeature(root, targets, relevant, agentCode, warnings);
    // An explicit caller that schedules model-backed functions also describes a workflow
    // in projects that implement their own agents without an orchestration SDK.
    if (root.fn.name === '<module>' || [...callees.get(root) ?? []].some(next => next !== root && relevant.has(next))) {
      feature.kind = 'workflow';
      if (root.fn.name === '<module>') feature.name = feature.nodes[0].label;
    }
    features.push(feature);
  }
  const entryCandidates = [...routines].sort((a, b) => Number(b.fn.name === '<module>') - Number(a.fn.name === '<module>'));
  for (const routine of entryCandidates) {
    if (relevant.has(routine) && !(callers.get(routine)?.size)) addFeature(routine);
  }
  // A recursive component can have no independent caller.
  for (const routine of routines) if (relevant.has(routine) && !covered.has(routine)) addFeature(routine);
  const declared:Feature[] = studio.features.map(feature => ({...feature, kind:'workflow'}));
  const agentFeatures = [...profiles.features];
  for (const feature of agentCode.features) {
    if (feature.id.startsWith('code-graph:') && feature.edges.length) declared.push({...feature, kind:'workflow'});
    else agentFeatures.push(feature);
  }
  // Show graphs with known transfers before role catalogs, then the function-level code flows.
  agentFeatures.sort((a, b) => Number(b.edges.length > 0) - Number(a.edges.length > 0));
  return {features:[...features.filter(f => f.kind === 'workflow'), ...declared, ...agentFeatures,
    ...features.filter(f => f.kind !== 'workflow')], warnings:[...warnings]};
}
