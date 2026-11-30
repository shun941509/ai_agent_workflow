import {byType} from './catalog';
import {isDelegatedRole, modelBlocks} from './agent-context';
import type {Block, Graph} from './types';

/** The web runner always uses the Studio model. This choice belongs to an exported step. */
export function canSetExportModel(node:Block):boolean {
  return modelBlocks.has(node.type) || (!node.graph && isDelegatedRole(node.type));
}

export interface ExportModelBinding {
  stepPath:string[];
  step:string;
  modelId?:string;
  envVar?:string;
}

// A model ID is a name, possibly provider-qualified. It is never a URL or a credential.
const modelIdPattern = /^[a-z\d][a-z\d._:@-]*(?:\/[a-z\d][a-z\d._:@-]*)*$/i;
const credentialPrefix = /^(?:sk-|[sr]k_(?:live|test)_[a-z\d]{12}|gh[pousr]_[a-z\d]{20}|github_pat_[a-z\d_]{30}|glpat-|xox[baprs]-|(?:AKIA|ASIA)[A-Z\d]{16}|AIza[\w-]{30}|(?:hf_|gsk_)[a-z\d]{20}|eyJ[a-z\d_-]+\.[a-z\d_-]+\.)/i;
const reservedEnvironmentNames = new Set([
  'PATH','PATHEXT','HOME','USERPROFILE','SYSTEMROOT','COMSPEC','TEMP','TMP','TMPDIR','SHELL','PWD','IFS','ENV','BASH_ENV',
  'LD_PRELOAD','LD_LIBRARY_PATH','DYLD_INSERT_LIBRARIES','DYLD_LIBRARY_PATH','NODE_ENV','NODE_OPTIONS','NODE_PATH','PORT',
  'OPENAI_MODEL','STUDIO_ADMIN_IDS','STUDIO_DATA_DIR','STUDIO_DISABLE_MODEL','STUDIO_GUEST_DESIGNS','STUDIO_GUEST_RUNS',
  'STUDIO_HTTPS','STUDIO_MCP_PORT','STUDIO_MCP_TOKEN','STUDIO_NEXT_DIR','STUDIO_TEST_DATA_DIR','STUDIO_TEST_URL',
]);

export function exportModelBindingError(modelId:string,envVar:string):string|undefined {
  if (modelId && (modelId.length > 200 || !modelIdPattern.test(modelId)
    || modelId.split(/[/:@]/).some(part=>credentialPrefix.test(part)))) {
    return '모델 ID에는 자격 증명이나 주소 대신 실행 도구에서 사용하는 모델 이름을 입력하세요.';
  }
  if (envVar && (!/^[A-Za-z_][A-Za-z\d_]{0,127}$/.test(envVar) || reservedEnvironmentNames.has(envVar.toUpperCase())
    || credentialPrefix.test(envVar))) {
    return 'API 키를 읽을 환경변수 이름을 입력하세요. 예: REVIEW_MODEL_API_KEY';
  }
}

export interface ExportPreparation {
  step: string;
  /** Positions in the previewed graph, independent of labels and selected resources. */
  stepPath?: string[];
  action: string;
  reason: string;
  when?: {key: string; selected: boolean; unlessSelected?:string};
}

export function exportStepPaths(graph: Graph, parent: string[] = []): Map<string,string[]> {
  return new Map(graph.nodes.map((node, index) => [node.id, [...parent, String(index)]]));
}

export function sharedEditionLabel(version:unknown,path:string[]) {
  return '공유 하위 Workflow '+version+'판 ('+path.join('.')+')';
}

/** Canonical addresses let all call sites attach preparation to the same saved stage. */
export function sharedExportDefinitions(root:Graph) {
  const definitions=new Map<string,{graph:Graph;ids:string[];titles:string[];stepPath:string[]}>();
  function visit(graph:Graph,ids:string[],titles:string[],parentPath:string[]){
    const names=exportStepNames(graph), paths=exportStepPaths(graph,parentPath);
    for(const node of graph.nodes){
      if(!node.graph)continue;
      const childIds=[...ids,node.id], stepPath=paths.get(node.id)!;
      const edition=node.config.exportSharedEdition;
      const childTitles=edition?[sharedEditionLabel(node.config.version,stepPath)]:[...titles,names.get(node.id)!];
      if(edition)definitions.set(edition,{graph:node.graph,ids:childIds,titles:childTitles,stepPath});
      visit(node.graph,childIds,childTitles,stepPath);
    }
  }
  visit(root,[],[],[]);
  return definitions;
}

/** These labels are safe to include even when the corresponding MCP connection was omitted. */
export function exportStepNames(graph: Graph): Map<string,string> {
  const counts = new Map<string,number>();
  const labels = graph.nodes.map(node => {
    const label = node.type === 'connection.mcp' ? 'MCP 연결' :
      node.title.trim().replace(/\s+/g, ' ') || byType.get(node.type)?.name || '이름 없는 단계';
    counts.set(label, (counts.get(label) ?? 0) + 1);
    return label;
  });
  const seen = new Map<string,number>();
  return new Map(graph.nodes.map((node, i) => {
    const label = labels[i];
    if (counts.get(label) === 1) return [node.id, label];
    let number = (seen.get(label) ?? 0) + 1;
    while (counts.has(label + ' (' + number + ')')) number++;
    seen.set(label, number);
    return [node.id, label + ' (' + number + ')'];
  }));
}

export function activeExportPreparation(items: ExportPreparation[], selected: readonly string[]): ExportPreparation[] {
  type Entry = {item: ExportPreparation; omitted: Set<string>};
  const keys = new Set(selected);
  const groups = new Map<string, Map<string, Entry>>();
  for (const item of items) {
    if (item.when && keys.has(item.when.key) !== item.when.selected) continue;
    if (item.when?.unlessSelected && keys.has(item.when.unlessSelected)) continue;
    const stepKey = JSON.stringify(item.stepPath ?? item.step);
    const group = groups.get(stepKey) ?? new Map<string, Entry>();
    groups.set(stepKey, group);
    const description = JSON.stringify([item.action, item.reason]);
    const entry = group.get(description) ?? {item, omitted:new Set<string>()};
    if (item.when?.selected === false) entry.omitted.add(item.when.key);
    group.set(description, entry);
  }
  return [...groups.values()].flatMap(group => [...group.values()].map(({item, omitted}) =>
    omitted.size > 1 ? {...item, reason:item.reason + ' 이 단계에서 빠진 항목은 ' + omitted.size + '개입니다.'} : item));
}

export interface ExportResource {
  key: string;
  name: string;
  kind: 'document' | 'skill' | 'knowledge' | 'mcp' | 'workflow';
  version: string;
  steps: string[];
  available: boolean;
  mcpMode?: 'remote' | 'manual';
  mcpUrl?: string;
  requiresAuth?: boolean;
  linkedFiles?: {path:string; target?:string; actualPath?:string}[];
  unavailableReason?: 'recursive-workflow' | 'workflow-limit' | 'unpublished' | 'unindexed';
}

export interface ExportMcp {
  id: string;
  tools: string[];
  url?: string;
  tokenEnv?: string;
  readOnlyTools?: string[];
}

export interface ExportPackage {
  title: string;
  lesson?: string;
  graph: Graph;
  modelBindings?: ExportModelBinding[];
  preparation?: ExportPreparation[];
  resources: (ExportResource & {included: boolean; files: string[]; mcp?: ExportMcp;
    skillName?:string; source?: {id:string; assetId?:string; location?:string; candidateOnly?:boolean}})[];
  files: {path: string; data: string}[];
}
