import { isMap, isScalar, isSeq, LineCounter, parseDocument } from 'yaml';
import type { Analysis, Feature, FlowEdge, FlowNode, SourceFile } from './types';

interface Handoff {
  target: string;
  label: string;
  line: number;
}

interface Profile {
  name: string;
  key: string;
  path: string;
  line: number;
  handoffs: Handoff[];
}

const folders = /^(.*?)(\.(?:github|claude|codex|opencode))\/(agents?)\/([^/]+)$/i;
const names: Record<string, string> = {'.github':'GitHub Copilot', '.claude':'Claude Code', '.codex':'Codex', '.opencode':'OpenCode'};

function scalar(value: unknown): string {
  return isScalar(value) && typeof value.value === 'string' ? value.value.trim() : '';
}

function yamlMap(text: string) {
  const counter = new LineCounter();
  const doc = parseDocument(text, {lineCounter:counter, logLevel:'silent'});
  if (doc.errors.length || !isMap(doc.contents)) throw Error('YAML');
  return {map:doc.contents, line:(offset?:number) => counter.linePos(offset ?? 0).line};
}

function markdownProfile(file: SourceFile, key: string, copilot: boolean): Profile {
  const rows = file.text.replace(/^\uFEFF/, '').split(/\r\n?|\n/);
  const opening = rows[0]?.trim() === '---';
  const end = opening ? rows.findIndex((row, i) => i > 0 && /^(?:---|\.\.\.)\s*$/.test(row)) : -1;
  const profile: Profile = {name:key, key, path:file.path, line:1, handoffs:[]};
  if (!opening) {
    const heading = rows.findIndex(row => row.trim());
    profile.line = Math.max(1, heading + 1);
    return profile;
  }
  if (end < 0) throw Error('frontmatter');
  const {map, line} = yamlMap(rows.slice(1, end).join('\n'));
  const name = map.get('name', true);
  if (isScalar(name) && scalar(name)) {
    profile.name = scalar(name);
    profile.line = 1 + line(name.range?.[0]);
  }
  const choices = map.get('handoffs', true);
  if (copilot && isSeq(choices)) for (const choice of choices.items) {
    if (!isMap(choice)) continue;
    const agent = choice.get('agent', true);
    const label = scalar(choice.get('label', true));
    if (isScalar(agent) && scalar(agent) && label) {
      profile.handoffs.push({target:scalar(agent), label:'사용자 선택 · ' + label, line:1 + line(agent.range?.[0])});
    }
  }
  return profile;
}

function codexProfile(file: SourceFile, key: string): Profile | undefined {
  const rows = file.text.replace(/^\uFEFF/, '').split(/\r\n?|\n/);
  let multiline = '';
  let instructions = 0;
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i].trim();
    if (multiline) {
      if (row.includes(multiline)) multiline = '';
      continue;
    }
    if (!row || row.startsWith('#')) continue;
    if (row.startsWith('[')) break;
    const field = /^(\w+)\s*=\s*(.*)$/.exec(row);
    if (!field) continue;
    const [, property, value] = field;
    if (property === 'developer_instructions') instructions = i + 1;
    const delimiter = /^(?:"""|''')/.exec(value)?.[0];
    if (delimiter) {
      if (!value.slice(3).includes(delimiter)) multiline = delimiter;
      continue;
    }
    if (property === 'name') {
      const name = /^(?:"([^"\\]+)"|'([^']+)')\s*(?:#.*)?$/.exec(value);
      if (name) return {name:name[1] ?? name[2], key, path:file.path, line:i + 1, handoffs:[]};
    }
  }
  if (instructions) return {name:key, key, path:file.path, line:instructions, handoffs:[]};
}

function crewProfiles(file: SourceFile): Profile[] {
  const {map, line} = yamlMap(file.text);
  return map.items.flatMap(({key, value}) => {
    if (!isScalar(key) || !scalar(key) || !isMap(value)) return [];
    const role = value.get('role', true);
    if (!isScalar(role) || !scalar(role) || !value.has('goal')) return [];
    return [{key:scalar(key), name:scalar(role), path:file.path, line:line(role.range?.[0]), handoffs:[]}];
  });
}

export function readAgentProfiles(files: SourceFile[]): Analysis {
  const groups = new Map<string, {name:string; roles:Profile[]}>();
  const warnings = new Set<string>();
  for (const file of files) {
    try {
      const match = folders.exec(file.path);
      let scope: string, groupName: string, roles: Profile[];
      if (match) {
        const [, root, directory, agentFolder, filename] = match;
        if (root && !root.endsWith('/')) continue;
        const provider = directory.toLowerCase();
        if (agentFolder.toLowerCase() !== 'agents' && provider !== '.opencode') continue;
        if (!(provider === '.github' ? /\.agent\.md$/i : provider === '.codex' ? /\.toml$/i : /\.md$/i).test(filename)) continue;
        const key = filename.replace(/(?:\.agent\.md|\.md|\.toml)$/i, '');
        const role = provider === '.codex' ? codexProfile(file, key) : markdownProfile(file, key, provider === '.github');
        if (!role) continue;
        scope = root + directory;
        groupName = names[provider];
        roles = [role];
      } else if (/(?:^|\/)agents\.ya?ml$/i.test(file.path)) {
        roles = crewProfiles(file);
        if (!roles.length) continue;
        groupName = 'CrewAI';
        scope = file.path;
      } else continue;
      const group = groups.get(scope) ?? {name:groupName, roles:[]};
      group.roles.push(...roles);
      groups.set(scope, group);
    } catch {
      warnings.add(file.path + '의 Agent 설정 형식을 읽을 수 없습니다.');
    }
  }
  const features: Feature[] = [];
  for (const [scope, group] of groups) {
    const roles = group.roles.slice(0, 200);
    if (roles.length < group.roles.length) warnings.add(scope + '의 Agent 중 앞의 200개를 표시합니다.');
    const nodes: FlowNode[] = roles.map((p, i) => ({id:String(i + 1), kind:'agent', label:p.name, path:p.path, line:p.line}));
    const lookup = new Map<string, Set<number>>();
    roles.forEach((role, i) => {
      for (const alias of [role.name, role.key]) {
        const key = alias.toLowerCase();
        if (!lookup.has(key)) lookup.set(key, new Set());
        lookup.get(key)!.add(i);
      }
    });
    const edges: FlowEdge[] = [];
    roles.forEach((p, i) => {
      for (const handoff of p.handoffs) {
        if (edges.length >= 600) { warnings.add(scope + '의 전달 경로 중 앞의 600개를 표시합니다.'); break; }
        const candidates = lookup.get(handoff.target.toLowerCase());
        if (candidates?.size !== 1) {
          warnings.add(`${p.path}:${handoff.line}에서 지정한 ‘${handoff.target}’의 정의를 하나로 확인할 수 없습니다.`);
          continue;
        }
        const [target] = candidates;
        edges.push({from:nodes[i].id, to:nodes[target].id, label:handoff.label, path:p.path, line:handoff.line});
      }
    });
    const first = nodes[0];
    features.push({kind:'agents', id:'profile:' + scope, name:group.name + (edges.length ? ' Agent 전달 흐름' : ' Agent 역할'),
      path:first.path, line:first.line, nodes, edges});
  }
  return {features, warnings:[...warnings]};
}
