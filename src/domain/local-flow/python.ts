import type {FlowEvent, ParsedFunction, ParsedModule, SourceFile} from './types';

export interface Token {text: string; line: number; preview?: string; start?: number; end?: number}
interface Statement {tokens: Token[]; body: Statement[]}
interface Context {
  imports: Record<string, string>;
  providers: Set<string>;
  receivers: Map<string, string>;
  classes: Set<string>;
  instances: Map<string, {classRef:string; agent:boolean; declared:number}>;
  shadowed: Set<string>;
  className?: string;
}

const namePattern = /^[\p{L}_][\p{L}\p{N}_]*$/u;
const open = new Set(['(', '[', '{']);
const close = new Set([')', ']', '}']);
const compound = new Set(['def', 'class', 'if', 'elif', 'else', 'for', 'while', 'with', 'try', 'except', 'finally', 'match', 'case', 'async']);
const keywords = new Set('if elif else return await yield class def lambda in is not and or for while with as assert del raise from import async'.split(' '));
const maxNesting = 64;

export function topLevel(tokens: Token[], value: string) {
  let depth = 0;
  for (let i = 0; i < tokens.length; i++) {
    const part = tokens[i].text;
    if (!depth && part === value) return i;
    if (open.has(part)) depth++;
    if (close.has(part)) depth--;
  }
  return -1;
}

export function groups(tokens: Token[], delimiter: string) {
  const parts: Token[][] = [[]];
  let depth = 0;
  for (const token of tokens) {
    if (!depth && token.text === delimiter) parts.push([]);
    else parts[parts.length - 1].push(token);
    if (open.has(token.text)) depth++;
    if (close.has(token.text)) depth--;
  }
  return parts.filter(part => part.length);
}

/** Keep physical line numbers while joining continuations and masking comments and strings. */
export function statements(source: string, offsets = false): Statement[] {
  const root: Statement[] = [];
  const suites = [{indent: -1, body: root}];
  let pending: Token[] = [], indent = 0, depth = 0, quote = '', quoteStart = 0;
  const lexeme = /#.*|'''|"""|'|"|[\p{L}_][\p{L}\p{N}_]*|\d[\w.]*|==|!=|>=|<=|:=|[^\s]/gu;

  function finish() {
    if (!pending.length) return;
    while (suites.length > 1 && suites[suites.length - 1].indent >= indent) suites.pop();
    const siblings = suites[suites.length - 1].body;
    const colon = compound.has(pending[0].text) ? topLevel(pending, ':') : -1;
    if (colon >= 0) {
      const suite: Statement = {tokens: pending.slice(0, colon + 1), body: []};
      siblings.push(suite);
      for (const part of groups(pending.slice(colon + 1), ';')) suite.body.push({tokens: part, body: []});
      suites.push({indent, body: suite.body});
    } else {
      for (const part of groups(pending, ';')) siblings.push({tokens: part, body: []});
    }
    pending = [];
  }

  const physical = source.replace(/^\uFEFF/, '').split(/\r\n?|\n/);
  let lineStart = 0;
  for (let i = 0; i < physical.length; i++) {
    const raw = physical[i];
    if (!pending.length) indent = raw.match(/^[ \t]*/)![0].replace(/\t/g, '        ').length;
    lexeme.lastIndex = 0;
    while (lexeme.lastIndex < raw.length) {
      if (quote) {
        let j = lexeme.lastIndex;
        while (j < raw.length && !raw.startsWith(quote, j)) j += raw[j] === '\\' ? 2 : 1;
        if (j >= raw.length) break;
        lexeme.lastIndex = j + quote.length;
        const literal = pending.at(-1);
        if (offsets && literal) literal.end = lineStart + lexeme.lastIndex;
        if (literal?.line === i + 1 && lexeme.lastIndex - quoteStart <= 55) {
          literal.preview = raw.slice(quoteStart, lexeme.lastIndex);
        }
        quote = '';
        continue;
      }
      const match = lexeme.exec(raw);
      if (!match || match[0][0] === '#') break;
      let value = match[0];
      if (value[0] === "'" || value[0] === '"') {
        quote = value;
        quoteStart = match.index;
        value = "'…'";
      }
      const token: Token = {text:value, line:i+1};
      if (offsets) {token.start=lineStart+match.index;token.end=lineStart+lexeme.lastIndex;}
      pending.push(token);
      if (open.has(value)) depth++;
      if (close.has(value)) depth = Math.max(0, depth - 1);
    }
    // A single-quoted literal may cross a physical newline only with backslash continuation.
    if (quote.length === 1 && !raw.endsWith('\\')) quote = '';
    if (pending.at(-1)?.text === '\\') pending.pop();
    else if (!depth && !quote) finish();
    lineStart += raw.length+1;
  }
  finish();
  return root;
}

export function recordImports(tokens: Token[], bindings: Record<string, string>) {
  const index = tokens.findIndex(token => token.text === 'import');
  if (index < 0) return;
  const parent = tokens[0].text === 'from' ? tokens.slice(1, index).map(t => t.text).join('') : '';
  const names = tokens.slice(index + 1).filter(t => t.text !== '(' && t.text !== ')');
  for (const group of groups(names, ',')) {
    const alias = group.findIndex(token => token.text === 'as');
    const imported = group.slice(0, alias < 0 ? group.length : alias).map(t => t.text).join('');
    if (!imported || imported === '*') continue;
    const local = alias < 0 ? imported.split('.')[0] : group[alias + 1]?.text;
    if (!local) continue;
    if (parent) bindings[local] = parent + (parent.endsWith('.') ? '' : '.') + imported;
    else bindings[local] = alias < 0 ? local : imported;
  }
}

function display(tokens: Token[]) {
  return tokens.map(t => t.preview ?? t.text).join(' ').replace(/\s*\.\s*/g, '.')
    .replace(/([\w\]])\s+\[/g, '$1[').replace(/\[\s+|\s+\]/g, part => part.trim()).slice(0, 110);
}

function qualified(target: string, imports: Record<string, string>) {
  const [head, ...tail] = target.split('.');
  return [imports[head] ?? head, ...tail].join('.');
}

function providerContext(body: Statement[], imports: Record<string, string>, parent?: Context, shadowed = new Set<string>()): Context {
  const receivers = new Map(parent?.receivers);
  for (const name of shadowed) receivers.delete(name);
  const counts = bindingCounts(body);
  const classes = parent?.classes ?? new Set(body.filter(s => s.tokens[0].text === 'class' && counts.get(s.tokens[1]?.text) === 1)
    .map(s => s.tokens[1].text));
  const instances: Context['instances'] = new Map();
  if (parent) for (const [name, instance] of parent.instances) {
    const type = instance.classRef.split('.')[0];
    if (!shadowed.has(name) && !shadowed.has(type) && imports[type] === parent.imports[type] && imports[name] === parent.imports[name])
      instances.set(name, {...instance, declared:0});
  }
  // A constructor assigned to a name is stronger evidence than another SDK imported in the same file.
  for (const stmt of body) {
    const tokens = stmt.tokens, assignment = topLevel(tokens, '=');
    if (assignment < 1) continue;
    const variable = tokens.slice(0, assignment).map(t => t.text).join('');
    const after = tokens.slice(assignment + 1);
    const paren = after.findIndex(t => t.text === '(');
    if (paren <= 0) continue;
    const constructor = after.slice(0, paren).map(t => t.text).join('');
    if (/^[\w.]+$/.test(variable) && /^[\w.]+$/.test(constructor) && imports[constructor.split('.')[0]]) {
      receivers.set(variable, qualified(constructor, imports).split('.')[0]);
    }
    const name = tokens[0].text;
    if (counts.get(name) !== 1 || (assignment !== 1 && tokens[1].text !== ':')) continue;
    const head = after.slice(0, paren);
    if (head.length % 2 === 0 || !head.every((t,i) => i % 2 ? t.text === '.' : namePattern.test(t.text))
        || after.at(-1)?.text !== ')' || topLevel(after.slice(paren + 1, -1), ')') !== -1 || shadowed.has(head[0].text)) continue;
    const type = qualified(constructor, imports);
    if (!classes.has(constructor) && (!imports[head[0].text] || !/^\p{Lu}/u.test(type.split('.').at(-1)!))) continue;
    if (/^agents\.(?:Agent|Runner)$/.test(type)) continue;
    instances.set(name, {classRef:constructor, agent:type.endsWith('Agent'), declared:tokens[0].line});
  }
  return {imports, receivers, classes, instances, shadowed, providers: new Set(Object.values(imports).map(name => name.split('.')[0]))};
}

function invocation(target: string, line: number, context: Context): FlowEvent {
  const fullName = qualified(target, context.imports);
  if (fullName === 'asyncio.gather' && Object.hasOwn(context.imports, target.split('.')[0])) {
    return {kind:'dynamic', line, label:'동시 실행 · asyncio.gather', possible:[]};
  }
  function fromSDK(pattern: RegExp, providers: string[]) {
    const match = pattern.exec(target);
    if (!match) return false;
    const receiver = target.slice(0, match.index);
    const source = context.receivers.get(receiver) ?? context.imports[receiver]?.split('.')[0];
    if (source) return providers.includes(source);
    return !context.shadowed.has(receiver.split('.')[0]) && providers.some(sdk => context.providers.has(sdk));
  }
  const modelCall = fromSDK(/\.chat\.completions\.(?:create|parse|stream)$/, ['openai', 'groq', 'azure', 'cerebras', 'together'])
    || fromSDK(/\.models\.(?:generate_content|generate_content_stream)$/, ['google'])
    || fromSDK(/\.responses\.(?:create|parse|stream)$|\.embeddings\.create$|\.ChatCompletion\.create$/, ['openai'])
    || fromSDK(/\.messages\.(?:create|stream)$/, ['anthropic'])
    || (Object.hasOwn(context.imports, target.split('.')[0]) && /^(?:litellm\.(?:completion|acompletion)|ollama\.(?:chat|generate))$/.test(fullName));
  if (modelCall) return {kind: 'model', label: '모델 호출 · ' + target, line};
  if (fromSDK(/\.call_tool$/, ['mcp'])) return {kind: 'tool', label: '도구 호출 · ' + target, line};
  const [head, method, extra] = target.split('.');
  const instance = context.instances.get(head);
  if (instance && instance.declared <= line && method && !extra) return {
    kind:'call', line, target:instance.classRef + '.' + method, label:target + ' 호출', ...(instance.agent && {agentMethod:true}),
  };
  if (context.className && /^(?:self|cls)\./.test(target)) target = target.replace(/^[^.]+/, context.className);
  else if (context.shadowed.has(target.split('.')[0])) return {kind:'call', line, label:target + ' 호출'};
  return {kind: 'call', line, target, label: target + ' 호출'};
}

function startingAgent(tokens: Token[], context: Context): string | undefined {
  const args = groups(tokens, ',');
  const named = args.find(part => part[0].text === 'starting_agent' && part[1]?.text === '=');
  const first = named ? named.slice(2) : args[0];
  if (!first?.length || first.length % 2 === 0 || context.shadowed.has(first[0].text)) return;
  if (first.every((t, i) => i % 2 ? t.text === '.' : namePattern.test(t.text)))
    return first.map(t => t.text).join('');
}

/** Closing parentheses put argument calls before the enclosing call in execution order. */
function calls(tokens: Token[], context: Context): FlowEvent[] {
  const events: FlowEvent[] = [], stack: {
    start: number; argumentStart: number; event?: FlowEvent; scheduler?: string; joined?:boolean; runner?: 'joined' | 'detached'
  }[] = [];
  const openings = new Map<number, number>();
  for (let i = 0; i < tokens.length; i++) {
    const value = tokens[i].text;
    if (open.has(value)) {
      let event: FlowEvent | undefined;
      let scheduler: string | undefined, runner: 'joined' | 'detached' | undefined, joined = false;
      const previous = tokens[i - 1];
      if (value === '(' && previous && namePattern.test(previous.text) && !keywords.has(previous.text)) {
        let start = i - 1;
        while (start >= 2 && tokens[start - 1].text === '.' && namePattern.test(tokens[start - 2].text)) start -= 2;
        const target = tokens.slice(start, i).map(t => t.text).join('');
        event = invocation(target, previous.line, context);
        const name = context.imports[tokens[start].text] && qualified(target, context.imports);
        let before = start - 1;
        while (before >= 0 && tokens[before].text === '(') before--;
        const outer = stack.at(-1);
        joined = tokens[before]?.text === 'await' || outer?.scheduler === 'asyncio.run' || Boolean(outer?.scheduler && outer.joined);
        const background = !joined && Boolean(outer?.scheduler);
        if (name && /^asyncio\.(?:run|gather|create_task|ensure_future)$/.test(name)) scheduler = name;
        if (name && /^agents\.(?:run\.)?Runner\.run(?:_sync)?$/.test(name)) {
          if (name.endsWith('_sync') || joined) runner = 'joined';
          else if (background) runner = 'detached';
          // Calling an async Python method alone constructs a coroutine; it may never run.
          if (!runner) event = undefined;
        } else if (event.kind === 'call' && !joined) {
          event.unjoined = true;
          if (background) event.background = true;
        } else if (event.kind === 'dynamic' && scheduler === 'asyncio.gather') {
          event.label = joined ? '동시 실행 · asyncio.gather 전체 결과 대기' : '동시 실행 · asyncio.gather 시작';
          if (!joined) event.background = true;
        }
      }
      if (value === '(' && previous?.text === ']') {
        const bracket = openings.get(i - 1);
        if (bracket !== undefined && bracket > 0) {
          const indexed = tokens[bracket - 1];
          event = {kind: 'dynamic', line: indexed.line, label: '실행 시 결정 · ' + indexed.text + '[…] 호출'};
        }
      }
      stack.push({start: i, event, argumentStart: events.length, scheduler, runner, joined});
    } else if (close.has(value)) {
      const frame = stack.pop();
      if (frame) {
        openings.set(i, frame.start);
        if (frame.runner && frame.event?.kind === 'call') {
          const ref = startingAgent(tokens.slice(frame.start + 1, i), context);
          frame.event.agentRun = {...(ref && {ref}), ...(frame.runner === 'detached' && {detached:true})};
        }
        if (frame.event?.kind === 'dynamic' && frame.event.possible) {
          frame.event.possible = events.splice(frame.argumentStart);
        }
        if (frame.event) events.push(frame.event);
      }
    }
  }
  return events;
}

function expression(tokens: Token[], context: Context, depth = 0): FlowEvent[] {
  if (!tokens.length || depth >= maxNesting || tokens.some(t => t.text === 'lambda')) return [];
  const condition = topLevel(tokens, 'if'), alternative = topLevel(tokens, 'else');
  if (condition > 0 && alternative > condition) {
    const test = tokens.slice(condition + 1, alternative);
    return [...calls(test, context), {kind: 'branch', line: tokens[condition].line, label: display(test),
      yes: expression(tokens.slice(0, condition), context, depth + 1),
      no: expression(tokens.slice(alternative + 1), context, depth + 1)}];
  }
  for (const operator of ['or', 'and']) {
    const split = topLevel(tokens, operator);
    if (split > 0) {
      const left = tokens.slice(0, split), right = expression(tokens.slice(split + 1), context, depth + 1);
      const events = expression(left, context, depth + 1);
      if (right.length) events.push({kind: 'branch', line: tokens[split].line, label: display(left),
        yes: operator === 'and' ? right : [], no: operator === 'or' ? right : []});
      return events;
    }
  }
  // Nested comprehensions and conditional expressions may skip calls or defer them.
  if (tokens.some(t => ['for', 'if', 'and', 'or'].includes(t.text))) {
    return [{kind: 'dynamic', line: tokens[0].line, label: '표현식 내부의 호출 여부는 실행 시 결정',
      possible: calls(tokens, context)}];
  }
  return calls(tokens, context);
}

/** Preserve call locations in exception handlers and pattern cases without inventing their order. */
function possibleCalls(suites: Statement[], context: Context, depth: number) {
  const possible: FlowEvent[] = [];
  function collect(events: FlowEvent[]) {
    const queue = [...events];
    while (queue.length) {
      const event = queue.pop()!;
      if (event.kind === 'branch') {
        for (const child of event.yes) queue.push(child);
        for (const child of event.no) queue.push(child);
      } else if (event.kind === 'model' || event.kind === 'tool' || event.kind === 'call') possible.push(event);
      else if (event.kind === 'dynamic') for (const child of event.possible ?? []) queue.push(child);
    }
  }
  for (const suite of suites) collect(bodyEvents(suite.body, context, depth + 1));
  return possible.sort((left, right) => left.line - right.line);
}

function bodyEvents(body: Statement[], context: Context, depth = 0): FlowEvent[] {
  if (depth >= maxNesting) return [];
  const events: FlowEvent[] = [];
  for (let i = 0; i < body.length; i++) {
    const stmt = body[i], tokens = stmt.tokens;
    const start = tokens[0].text === 'async' ? 1 : 0;
    const kind = tokens[start]?.text, line = tokens[0].line;
    if (['def', 'class', '@', 'import', 'from'].includes(kind)) continue;
    if (kind === 'if' || kind === 'elif') {
      const branches: Statement[] = [stmt];
      while (body[i + 1]?.tokens[0].text === 'elif') branches.push(body[++i]);
      let otherwise: FlowEvent[] = [];
      if (body[i + 1]?.tokens[0].text === 'else') otherwise = bodyEvents(body[++i].body, context, depth + 1);
      for (const branch of branches.reverse()) {
        const test = branch.tokens.slice(1, -1), label = display(test);
        const agentChooses = test.some(t => ['tool_calls', 'function_call', 'tool_use'].includes(t.text));
        otherwise = [...expression(test, context), {kind: 'branch', line: branch.tokens[0].line,
          label: agentChooses ? 'AI가 선택 · ' + label : label,
          yes: bodyEvents(branch.body, context, depth + 1), no: otherwise}];
      }
      events.push(...otherwise);
    } else if (kind === 'while' || kind === 'for') {
      const test = tokens.slice(start + 1, -1);
      events.push(...expression(test, context), {kind: 'branch', line, label: '반복 조건 · ' + display(test),
        yes: bodyEvents(stmt.body, context, depth + 1), no: []});
    } else if (kind === 'with') {
      events.push(...expression(tokens.slice(start + 1, -1), context), ...bodyEvents(stmt.body, context, depth + 1));
    } else if (stmt.body.length) {
      const suites = [stmt];
      if (kind === 'try') {
        while (['except', 'else', 'finally'].includes(body[i + 1]?.tokens[0].text)) suites.push(body[++i]);
      }
      events.push({kind: 'dynamic', line, label: '실행 시 결정 · ' + kind, possible: possibleCalls(suites, context, depth)});
    } else if (kind === 'raise' || kind === 'break' || kind === 'continue') {
      if (kind === 'raise') events.push(...expression(tokens.slice(1), context));
      events.push({kind: 'dynamic', line, label: '실행 시 결정 · ' + kind, ...(kind === 'raise' && {stops:true})});
      break;
    } else {
      const assigned = topLevel(tokens, '=');
      const expr = kind === 'return' ? tokens.slice(1) : tokens.slice(assigned + 1);
      events.push(...expression(expr, context));
      if (kind === 'return') {
        events.push({kind: 'return', line, label: '반환'});
        break;
      }
    }
  }
  return events;
}

// A binding anywhere in a Python function can hide a module import, even inside an if suite.
function bindingCounts(body: Statement[]) {
  const counts = new Map<string,number>(), pending = [...body];
  const add = (name:string) => counts.set(name,(counts.get(name) ?? 0) + 1);
  function targets(tokens:Token[]) {
    // Tuple/list unpacking can replace an earlier instance. Member and subscript writes do not rebind the receiver.
    const parts = [tokens];
    while (parts.length) {
      const part = parts.pop()!;
      if (part.length === 1 && namePattern.test(part[0].text)) add(part[0].text);
      else if (part[0]?.text === '*') parts.push(part.slice(1));
      else if (topLevel(part,',') >= 0) for (const item of groups(part,',')) parts.push(item);
      else if ((part[0]?.text === '(' && part.at(-1)?.text === ')') || (part[0]?.text === '[' && part.at(-1)?.text === ']'))
        parts.push(part.slice(1,-1));
    }
  }
  while (pending.length) {
    const stmt = pending.pop()!, t = stmt.tokens;
    const i = t[0].text === 'async' ? 1 : 0;
    const head = t[i]?.text;
    if (head === 'def' || head === 'class') {
      if (t[i + 1]) add(t[i + 1].text);
      continue;
    }
    if (t[1]?.text === ':' && namePattern.test(t[0].text)) add(t[0].text);
    else {
      const assignment = topLevel(t,'=');
      if (assignment > 0) targets(t.slice(0,assignment));
    }
    if (head === 'for') targets(t.slice(i + 1,t.findIndex(token => token.text === 'in')));
    if (head === 'with' || head === 'except') {
      for (let k = i + 1; k + 1 < t.length; k++) if (t[k].text === 'as') add(t[k + 1].text);
    }
    for (const child of stmt.body) pending.push(child);
  }
  return counts;
}

export function parsePython(file: SourceFile): ParsedModule {
  const body = statements(file.text), imports: Record<string, string> = Object.create(null);
  for (const stmt of body) {
    if (['import', 'from'].includes(stmt.tokens[0].text)) recordImports(stmt.tokens, imports);
  }
  for (const name of bindingCounts(body).keys()) delete imports[name];
  const functions: ParsedFunction[] = [];
  const moduleContext = providerContext(body, imports);
  function definitions(block: Statement[], enclosing: Context, className?: string) {
    for (const stmt of block) {
      const tokens = stmt.tokens, index = tokens[0].text === 'async' ? 1 : 0;
      if (tokens[index]?.text === 'class' && !className) {
        const init = stmt.body.find(member => member.tokens[0].text === 'def' && member.tokens[1]?.text === '__init__');
        const classContext = providerContext(init?.body ?? [], imports, enclosing);
        classContext.instances = enclosing.instances;
        definitions(stmt.body, classContext, tokens[index + 1]?.text);
      }
      if (tokens[index]?.text !== 'def' || !tokens[index + 1]) continue;
      const name = [className, tokens[index + 1].text].filter(Boolean).join('.');
      const localImports = Object.assign(Object.create(null), imports);
      const closeParen = tokens.findLastIndex(t => t.text === ')');
      const parameters = groups(tokens.slice(index + 3, closeParen), ',').map(part => part.filter(t => t.text !== '*'));
      const shadowed = new Set(bindingCounts(stmt.body).keys());
      for (const parameter of parameters) if (parameter[0]) shadowed.add(parameter[0].text);
      const declared = stmt.body.filter(item => ['import', 'from'].includes(item.tokens[0].text));
      for (const child of declared) recordImports(child.tokens, localImports);
      for (const binding of shadowed) delete localImports[binding];
      const context = providerContext(stmt.body, localImports, enclosing, shadowed);
      for (const parameter of parameters) {
        if (parameter[1]?.text !== ':') continue;
        const end = parameter.findIndex(t => t.text === '=');
        const type = parameter.slice(2, end < 0 ? undefined : end).map(t => t.text).join('');
        if (localImports[type.split('.')[0]]) context.receivers.set(parameter[0].text, qualified(type, localImports).split('.')[0]);
      }
      context.className = className;
      functions.push({name, line: tokens[index].line, events: bodyEvents(stmt.body, context), ...(index === 1 && {async:true}),
        ...(declared.length > 0 && {imports:localImports})});
    }
  }
  definitions(body, moduleContext);
  const top = bodyEvents(body, moduleContext);
  if (top.length) {
    const entry = top.find(event => event.kind !== 'call' || !event.target
      || !/^agents\.(?:Agent|Runner|handoff)$/.test(qualified(event.target, imports)));
    functions.push({name: '<module>', line: (entry ?? top[0]).line, events: top});
  }
  return {functions, imports};
}
