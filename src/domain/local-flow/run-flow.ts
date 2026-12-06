import type { readCodeAgents } from './code-agents';
import type { Feature, FlowEdge, FlowEvent, FlowNode } from './types';

type Invocation = NonNullable<Exclude<FlowEvent, {kind:'branch'}>['agentRun']>;
type AgentIndex = ReturnType<typeof readCodeAgents>;
export type Endpoint = Pick<FlowEdge, 'from' | 'label' | 'path' | 'line'>;

// Each invocation owns its possible handoffs. Reusing these nodes at a second call
// site would let its return jump into a different branch of the caller.
export function appendRun(feature:Feature, index:AgentIndex, path:string, imports:Record<string,string>,
  line:number, agentRun:Invocation, incoming:Endpoint[], warnings:Set<string>):Endpoint[] {
  const first = agentRun.ref && index.resolveAgent(path, imports, agentRun.ref);
  const seen = new Map<string, string>();
  function add(node:FlowNode) {
    const id = String(feature.nodes.length + 1);
    feature.nodes.push({...node, id});
    return id;
  }
  function connect(from:string, to:string, evidence:Omit<FlowEdge, 'from' | 'to'>) {
    if (feature.edges.length < 800) feature.edges.push({...evidence, from, to});
    else warnings.add(feature.name + '의 연결 표시 한도에 도달했습니다.');
  }
  const start = first
    ? add({...first, path, line, definition:{path:first.path, line:first.line}})
    : add({id:'', kind:'dynamic', label:'실행 시 결정 · ' + (agentRun.ref ?? '시작 Agent'), path, line});
  for (const edge of incoming) {
    const label = [edge.label, agentRun.detached ? '완료를 기다리지 않고 시작' : ''].filter(Boolean).join(' · ');
    connect(edge.from, start, {path, line, ...edge, label:label || undefined});
  }
  const completed:Endpoint[] = [{from:start, label:'실행 결과', path, line}];
  if (!first) return agentRun.detached ? incoming : completed;
  seen.set(first.id, start);
  const pending = [first];
  for (const agent of pending) {
    const owner = seen.get(agent.id)!;
    for (const route of index.agentRoutes.get(agent.id) ?? []) {
      const target = index.agentNodes.get(route.to);
      if (!target) continue;
      let to = seen.get(target.id);
      if (!to) {
        if (feature.nodes.length >= 180) { warnings.add(feature.name + '의 Agent 경로 일부를 생략했습니다.'); continue; }
        to = add(target);
        seen.set(target.id, to);
        pending.push(target);
        completed.push({from:to, label:'실행 결과', path, line});
      }
      connect(owner, to, {...route, optional:true});
    }
    const registrations = new Map((index.agentToolLinks.get(agent.id) ?? []).map(edge => [edge.to, edge]));
    for (const tool of index.agentTools.get(agent.id) ?? []) {
      if (feature.nodes.length >= 180) { warnings.add(feature.name + '의 도구 후보 일부를 생략했습니다.'); break; }
      const registration = registrations.get(tool.id);
      connect(owner, add(tool), {label:'사용 가능한 도구', optional:true, path:registration?.path ?? tool.path, line:registration?.line ?? tool.line});
    }
  }
  return agentRun.detached ? incoming : completed;
}
