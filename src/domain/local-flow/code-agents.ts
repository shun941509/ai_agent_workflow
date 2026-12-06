import {agentModule, type ModuleSetup, type Value} from './syntax-agents-code';
import type {Feature, FlowEdge, FlowNode, SourceFile} from './types';

type Definition = {module:ModuleSetup; name:string; node:FlowNode; options:Map<string,Value>};
type Scope = Pick<ModuleSetup,'path'|'python'|'imports'>;
type Alias = {module:ModuleSetup; ref:string};
const sdk = new Set(['agents.Agent','@openai/agents#Agent','@openai/agents-core#Agent']);
const handoff = new Set(['agents.handoff','@openai/agents#handoff','@openai/agents-core#handoff']);
const functionTools = new Set(['agents.function_tool','agents.tool.function_tool','@openai/agents#tool','@openai/agents-core#tool']);
const graphBuilders = new Set(['langgraph.graph.StateGraph','@langchain/langgraph#StateGraph']);
const maxNodes = 180;
const maxEdges = 800;

function warn(warnings: Set<string>, message: string) {
  if (warnings.size < 80) warnings.add(message);
  else warnings.add('Agent 분석 경고가 많아 앞의 80개만 표시합니다.');
}

function boundGraph(graph: Feature, warnings: Set<string>) {
  if (graph.nodes.length <= maxNodes && graph.edges.length <= maxEdges) return graph;
  const nodes = graph.nodes.slice(0, maxNodes);
  const ids = new Set(nodes.map(node => node.id));
  const edges: FlowEdge[] = [];
  for (const edge of graph.edges) {
    if (ids.has(edge.from) && ids.has(edge.to)) edges.push(edge);
    if (edges.length === maxEdges) break;
  }
  warnings.add(`${graph.path}의 큰 Agent 흐름도는 단계 ${maxNodes}개와 연결 ${maxEdges}개까지만 표시합니다.`);
  return {...graph, nodes, edges};
}

function qualified(module: Scope, name: string) {
  const [head,...tail]=name.split('.');
  const imported=Object.hasOwn(module.imports,head) ? module.imports[head] : undefined;
  if (!imported) return;
  if (!module.python && imported.endsWith('#*')) return imported.slice(0,-1)+tail.join('.');
  return [imported,...tail].join('.');
}

function normalize(base:string[], path:string) {
  const parts=[...base];
  for (const part of path.split('/')) {
    if (part==='..') { if (!parts.length) return; parts.pop(); }
    else if (part && part!=='.') parts.push(part);
  }
  return parts.join('/');
}

/** Module paths and local binding names, rather than display names, identify agent references. */
function bindingResolver(files:SourceFile[], modules:ModuleSetup[], aliases:Map<string,Alias>) {
  const paths=new Set(files.map(file => file.path));
  const parsed=new Map(modules.map(module => [module.path,module]));
  function binding(module:Scope, name:string) {
    const full=qualified(module,name);
    if (!full) return name.includes('.') ? undefined : module.path+'#'+name;
    if (!module.python) {
      const [specifier,symbol]=full.split('#');
      if (!specifier.startsWith('.') || !symbol) return;
      const path=normalize(module.path.split('/').slice(0,-1),specifier);
      if (!path) return;
      const stem=path.replace(/\.(?:jsx?|mjs|cjs)$/, '');
      const candidates=paths.has(path) ? [path] : ['.ts','.tsx','.js','.jsx','.mts','.mjs','.cts','.cjs']
        .flatMap(ext => [stem+ext,stem+'/index'+ext]).filter(p => paths.has(p));
      if (candidates.length!==1) return;
      const destination=parsed.get(candidates[0]);
      const local=destination?.exports.get(symbol);
      return local ? candidates[0]+'#'+local : undefined;
    }
    const relative=full.match(/^\.+/)?.[0].length ?? 0;
    const parts=full.slice(relative).split('.');
    const symbol=parts.pop();
    const parent=module.path.split('/').slice(0,-1);
    if (!symbol || relative>parent.length+1) return;
    const stem=[...(relative ? parent.slice(0,parent.length-relative+1) : []),...parts].join('/');
    const stems=relative ? [stem] : [stem,'src/'+stem];
    const candidates=stems.flatMap(s => [s+'.py',s+'/__init__.py']).filter(p => paths.has(p));
    return candidates.length===1 ? candidates[0]+'#'+symbol : undefined;
  }
  return (module:Scope, name:string|undefined) => {
    let key=name && binding(module,name);
    const seen=new Set<string>();
    while (key && aliases.has(key)) {
      if (seen.has(key)) return;
      seen.add(key);
      const alias=aliases.get(key)!;
      key=binding(alias.module,alias.ref);
    }
    return key;
  };
}

function toolDeclaration(module: ModuleSetup, value:Value, fallbackName:string|undefined) {
  const call=value.call;
  const name=call?.name ?? value.ref;
  if (!name || !functionTools.has(qualified(module,name) ?? '')) return;
  const options=call?.options;
  const enabled=options?.get(module.python ? 'is_enabled':'isEnabled');
  if (enabled?.ref==='False' || enabled?.ref==='false') return;
  return options?.get(module.python ? 'name_override':'name')?.literal ?? fallbackName ?? call?.args[0]?.ref;
}

function graphFeatures(module:ModuleSetup,resolve:(m:ModuleSetup,s?:string)=>Definition|undefined,warnings:Set<string>) {
  const builders=new Map<string,Feature>();
  const nodeIndices=new Map<Feature,Map<string,FlowNode>>();
  type Prerequisite = {key:string; line:number};
  const deferred=new Map<Feature,{from:string | Prerequisite[]; to:string; label?:string; line:number}[]>();
  function graphKey(value:Value|undefined) {
    if (value?.literal!==undefined) return value.literal;
    const imported=value?.ref && qualified(module,value.ref);
    if (imported==='langgraph.graph.START' || imported==='@langchain/langgraph#START') return '__start__';
    if (imported==='langgraph.graph.END' || imported==='@langchain/langgraph#END') return '__end__';
  }
  function addNode(graph:Feature,key:string,line:number,kind:FlowNode['kind'],label:string,path=module.path) {
    const index=nodeIndices.get(graph)!;
    if (index.has(key)) return;
    const node={id:graph.id+'#'+key,kind,label,path,line};
    index.set(key,node);
    graph.nodes.push(node);
  }
  function register(graph:Feature,op:string,expr:Value) {
    const {args, options}=expr.call!;
    if (op==='addNode' || op==='add_node') {
      const node=args[0] ?? options.get('node');
      const action=args[1] ?? options.get('action');
      const implicit=module.python && !action ? node?.ref?.split('.').at(-1) : undefined;
      const key=graphKey(node) ?? implicit;
      if (!key) return;
      const agent=resolve(module,(action ?? node)?.ref);
      addNode(graph,key,agent?.node.line ?? expr.line,agent ? 'agent':'call',key,agent?.node.path);
      return;
    }
    const start=args[0] ?? options.get('source') ?? options.get('start_key');
    const from=graphKey(start);
    if (op==='addEdge' || op==='add_edge') {
      const to=graphKey(args[1] ?? options.get('end_key'));
      if (to && from) deferred.get(graph)!.push({from,to,line:expr.line});
      else if (to && start?.items?.length) {
        const prerequisites: Prerequisite[]=[];
        for (const item of start.items) {
          const key=graphKey(item);
          if (key===undefined) break;
          prerequisites.push({key,line:item.line});
        }
        if (prerequisites.length===start.items.length) deferred.get(graph)!.push({from:prerequisites,to,line:expr.line});
        else warn(warnings,module.path+':'+expr.line+'의 합류 조건에서 일부 선행 단계를 확인할 수 없습니다.');
      } else warn(warnings,module.path+':'+expr.line+'의 그래프 연결은 실행 시 결정됩니다.');
    } else if (op==='addConditionalEdges' || op==='add_conditional_edges') {
      if (!from) return;
      const route=args[1] ?? options.get('path');
      const router=route?.ref ?? route?.preview ?? '분기';
      const map=args[2] ?? options.get('path_map');
      const choices=map?.fields ? [...map.fields] : (map?.items ?? []).map((item):[string,Value] => [graphKey(item) ?? '',item]);
      if (!choices.length) {
        const key='?:'+expr.line+':'+from;
        addNode(graph,key,expr.line,'dynamic','실행 시 결정 · '+router);
        deferred.get(graph)!.push({from,to:key,line:expr.line,label:router});
      }
      for (const [condition,item] of choices) {
        const to=graphKey(item);
        if (to) deferred.get(graph)!.push({from,to,label:router+' → '+condition,line:item.line});
        else warnings.add(module.path+'의 일부 분기 목적지는 실행 시 결정됩니다.');
      }
    }
  }
  for (const {value,binding} of module.setup) {
    const chained: Value[] = [];
    let base = value;
    while (base.call?.receiver) {
      chained.push(base);
      base = base.call.receiver;
    }
    if (!base.call) continue;
    let graph: Feature | undefined;
    if (binding && graphBuilders.has(qualified(module,base.call.name) ?? '')) {
      const id='code-graph:'+module.path+'#'+binding+':'+base.line;
      graph={id,kind:'agents',name:'LangGraph · '+binding,path:module.path,line:base.line,nodes:[],edges:[]};
      builders.set(binding,graph);
      nodeIndices.set(graph,new Map());
      deferred.set(graph,[]);
    } else {
      const [receiver,method]=base.call.name.split('.');
      graph=builders.get(receiver);
      if (graph) register(graph,method,base);
      if (binding && builders.has(binding)) builders.delete(binding);
    }
    if (graph) for (const member of chained.reverse()) register(graph,member.call!.name,member);
  }
  for (const [graph,edges] of deferred) {
    const nodes=nodeIndices.get(graph)!;
    for (const {from,to,label,line} of edges) {
      if (from==='__start__') addNode(graph,from,line,'entry','시작');
      if (to==='__end__') addNode(graph,to,line,'return','종료');
      if (Array.isArray(from) && nodes.has(to) && from.every(item=>nodes.has(item.key))) {
        const display=from.slice(0,4).map(item=>item.key).join(', ');
        const remaining=from.length>4 ? ' 외 '+(from.length-4)+'개' : '';
        const condition=display+remaining+' 모두 완료';
        for (const item of from) graph.edges.push({from:nodes.get(item.key)!.id,to:nodes.get(to)!.id,
          label:condition,path:module.path,line:item.line});
      } else if (typeof from==='string' && nodes.has(from) && nodes.has(to))
        graph.edges.push({from:nodes.get(from)!.id,to:nodes.get(to)!.id,label,path:module.path,line});
      else warnings.add(module.path+'의 일부 그래프 연결에서 등록된 단계를 찾을 수 없습니다.');
    }
    graph.nodes.sort((a,b) => Number(b.kind==='entry')-Number(a.kind==='entry'));
  }
  return [...deferred.keys()].filter(graph => graph.nodes.length);
}

export function readCodeAgents(files:SourceFile[]) {
  const modules:ModuleSetup[]=[], warnings=new Set<string>();
  const definitions=new Map<string,Definition>();
  const tools=new Map<string,FlowNode>();
  const aliases=new Map<string,Alias>();
  const duplicate=new Set<string>();
  for (const file of files) {
    if (!/\.(?:py|[cm]?[jt]sx?)$/i.test(file.path) || !/\bagents\b|\blanggraph\b|\bhandoffs\b/.test(file.text)) continue;
    let module:ModuleSetup;
    try {module=agentModule(file);} catch {warn(warnings,file.path+'의 Agent 선언을 해석할 수 없습니다.');continue;}
    modules.push(module);
    const declared = new Set<string>();
    for (const stmt of module.setup) {
      if (!stmt.binding || stmt.binding.includes('.')) continue;
      const id=module.path+'#'+stmt.binding;
      if (declared.has(stmt.binding)) duplicate.add(id);
      declared.add(stmt.binding);
      const call=stmt.value.call;
      if (stmt.value.ref) aliases.set(id,{module,ref:stmt.value.ref});
      const factory=call ? stmt.value : stmt.decorators?.length===1 ? stmt.decorators[0] : undefined;
      const toolName=factory && toolDeclaration(module,factory,stmt.binding);
      if (toolName) tools.set(id,{id,kind:'tool',label:toolName,path:module.path,line:stmt.line});
      if (!call || !sdk.has(qualified(module,call.name) ?? '')) continue;
      const label=call.options.get('name')?.literal ?? stmt.binding;
      const instructions=call.options.get('instructions')?.literal?.trim();
      const description=instructions && (instructions.length>480 ? instructions.slice(0,479)+'…' : instructions);
      definitions.set(id,{module,name:stmt.binding,options:call.options,node:{id,kind:'agent',label,path:module.path,line:stmt.line,
        ...(description && {description})}});
    }
  }
  for (const key of duplicate) {
    aliases.delete(key);
    tools.delete(key);
    if (definitions.delete(key)) warn(warnings,key+'의 Agent 변수가 다시 할당되어 연결을 생략했습니다.');
  }
  const binding=bindingResolver(files,modules,aliases);
  function resolve(module:Scope, name:string|undefined) {
    const key=binding(module,name);
    return key ? definitions.get(key) : undefined;
  }
  function resolveAgent(path:string, imports:Record<string,string>, ref:string) {
    return resolve({path,python:/\.py$/i.test(path),imports},ref)?.node;
  }
  const features=modules.flatMap(module => graphFeatures(module,resolve,warnings));
  const outgoing=new Map<Definition,FlowEdge[]>();
  const agentTools=new Map<string,FlowNode[]>();
  const agentToolLinks=new Map<string,FlowEdge[]>();
  function registerTools(source:Definition,module:ModuleSetup,members:Value[]|undefined,line:number,append=false) {
    const id=source.node.id;
    const nodes=append ? agentTools.get(id) ?? [] : [];
    const links=append ? agentToolLinks.get(id) ?? [] : [];
    agentTools.set(id,nodes);
    agentToolLinks.set(id,links);
    if (!members) warn(warnings,module.path+':'+line+'의 도구 목록은 실행 시 결정됩니다.');
    for (const member of members ?? []) {
      const key=binding(module,member.ref);
      let node=key ? tools.get(key) : undefined;
      if (!node && member.call) {
        const name=toolDeclaration(module,member,undefined);
        if (name) node={id:id+':tool:'+line+':'+links.length,kind:'tool',label:name,path:module.path,line:member.line};
      }
      if (!node) {
        warn(warnings,module.path+':'+member.line+'의 도구 선언을 정적으로 확인할 수 없습니다.');
        continue;
      }
      nodes.push(node);
      links.push({from:id,to:node.id,label:'AI가 선택',path:module.path,line:member.line});
    }
  }
  function options(source:Definition, module:ModuleSetup, members:Value[]|undefined,line:number, append=false) {
    const edges=append ? outgoing.get(source) ?? [] : [];
    outgoing.set(source,edges);
    if (!members) warn(warnings,module.path+':'+line+'의 전달 대상은 실행 시 결정됩니다.');
    for (const member of members ?? []) {
      let target=member.ref, guard:Value|undefined;
      const call=member.call;
      if (call && handoff.has(qualified(module,call.name) ?? '')) {
        target=(call.options.get('agent') ?? call.args[0])?.ref;
        guard=module.python ? call.options.get('is_enabled') : call.args[1]?.fields?.get('isEnabled');
      }
      if (guard?.ref==='False' || guard?.ref==='false') continue;
      const agent=resolve(module,target);
      if (!agent) {warn(warnings,module.path+':'+member.line+'의 전달 대상을 정적으로 확인할 수 없습니다.');continue;}
      const condition=guard?.preview ?? guard?.ref;
      edges.push({from:source.node.id,to:agent.node.id,label:condition ? 'AI가 선택 · '+condition : 'AI가 선택',
        path:module.path,line:member.line});
    }
  }
  for (const def of definitions.values()) {
    const handoffs=def.options.get('handoffs');
    if (handoffs) options(def,def.module,handoffs.items,handoffs.line);
    const listed=def.options.get('tools');
    if (listed) registerTools(def,def.module,listed.items,listed.line);
  }
  for (const module of modules) for (const stmt of module.setup) {
    const assignment=stmt.binding?.match(/^(.+)\.(handoffs|tools)$/);
    const append=stmt.value.call?.name.match(/^(.+)\.(handoffs|tools)\.(?:append|push)$/);
    const change=assignment ?? append;
    if (!change) continue;
    const source=resolve(module,change[1]);
    if (!source) continue;
    const write=change[2]==='tools' ? registerTools : options;
    write(source,module,assignment ? stmt.value.items : stmt.value.call?.args,stmt.line,Boolean(append));
  }
  // Keep definitions from one module on one map. Only an identified cross-module handoff joins maps.
  const perFile=new Map<string,Definition[]>();
  const neighbors=new Map<string,Set<string>>();
  for (const def of definitions.values()) {
    const file=def.module.path;
    if (!perFile.has(file)) {perFile.set(file,[]);neighbors.set(file,new Set());}
    perFile.get(file)!.push(def);
  }
  for (const [source,edges] of outgoing) for (const edge of edges) {
    const a=source.module.path,b=definitions.get(edge.to)!.module.path;
    neighbors.get(a)!.add(b); neighbors.get(b)!.add(a);
  }
  const seen=new Set<string>();
  for (const path of perFile.keys()) {
    if (seen.has(path)) continue;
    const nodes:FlowNode[]=[], edges:FlowEdge[]=[], queue=[path];
    seen.add(path);
    while (queue.length) {
      const p=queue.pop()!;
      for (const def of perFile.get(p)!) {
        nodes.push(def.node);
        for (const edge of outgoing.get(def) ?? []) edges.push(edge);
      }
      for (const next of neighbors.get(p)!) if (!seen.has(next)) {seen.add(next);queue.push(next);}
    }
    const receiving=new Set(edges.map(e=>e.to));
    const sending=new Set(edges.map(e=>e.from));
    function priority(node:FlowNode) {
      if (sending.has(node.id)) return receiving.has(node.id) ? 1 : 0;
      return receiving.has(node.id) ? 2 : 3;
    }
    nodes.sort((a,b)=>priority(a)-priority(b));
    const root=nodes[0];
    features.push({id:'code-agents:'+path,kind:'agents',name:'Agent 전달 · '+root.label,path:root.path,line:root.line,nodes,edges});
  }
  const agentNodes=new Map([...definitions].map(([id,def]) => [id,def.node]));
  const agentRoutes=new Map([...outgoing].map(([def,edges]) => [def.node.id,edges]));
  return {features:features.map(graph => boundGraph(graph,warnings)),warnings:[...warnings],
    resolveAgent,agentNodes,agentRoutes,agentTools,agentToolLinks};
}
