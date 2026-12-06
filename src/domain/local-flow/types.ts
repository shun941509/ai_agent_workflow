export interface SourceFile {
  path: string;
  text: string;
}

export interface FlowExample {
  id: 'project' | 'python' | 'typescript' | 'agents';
  label: string;
  files: SourceFile[];
}

export type FlowEvent =
  | {kind: 'model' | 'tool' | 'dynamic' | 'call' | 'return'; line: number; label: string; target?: string;
      when?: string; stops?: boolean; possible?: FlowEvent[]; agentRun?: {ref?:string; detached?:boolean};
      agentMethod?:true; unjoined?:true; background?:true}
  | {kind: 'branch'; line: number; label: string; yes: FlowEvent[]; no: FlowEvent[]};

export interface ParsedFunction {
  name: string;
  line: number;
  events: FlowEvent[];
  isDefault?: boolean;
  imports?: Record<string, string>;
  async?: boolean;
}

export interface ParsedModule {
  functions: ParsedFunction[];
  imports: Record<string, string>;
}

export interface FlowNode {
  id: string;
  kind: FlowEvent['kind'] | 'entry' | 'agent' | 'input' | 'output';
  label: string;
  path: string;
  line: number;
  definition?: {path:string; line:number};
  description?: string;
}

export interface FlowEdge {
  from: string;
  to: string;
  label?: string;
  optional?: boolean;
  path?: string;
  line?: number;
}

export interface Feature {
  kind?: 'agents' | 'workflow';
  id: string;
  name: string;
  path: string;
  line: number;
  nodes: FlowNode[];
  edges: FlowEdge[];
}

export interface Analysis {
  features: Feature[];
  warnings: string[];
}
