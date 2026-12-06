import {parse} from '@babel/parser';
import type {FlowEvent, ParsedFunction, ParsedModule, SourceFile} from './types';

type Statement = ReturnType<typeof parse>['program']['body'][number];
type Expression = Extract<Statement, {type: 'ExpressionStatement'}>['expression'];
type Argument = Extract<Expression, {type: 'CallExpression'}>['arguments'][number];
type Reference = Expression | Extract<Expression, {type: 'CallExpression'}>['callee']
  | Extract<Expression, {type: 'MemberExpression'}>['property' | 'object'];
type FunctionExpression = Extract<Expression, {type: 'ArrowFunctionExpression' | 'FunctionExpression'}>;
type FunctionBody = FunctionExpression['body'];
type ClassMethod = Extract<Extract<Statement, {type: 'ClassDeclaration'}>['body']['body'][number], {type:'ClassMethod'}>;
type Parameter = ClassMethod['params'][number];
type Binding = Parameter | Expression | Extract<Parameter, {type:'RestElement'}>['argument'];
type Location = Pick<Statement, 'start' | 'end' | 'loc'>;

function line(node: Location) {
  return node.loc?.start.line ?? 1;
}

function isFunction(value: Expression | null | undefined): value is FunctionExpression {
  return value?.type === 'FunctionExpression' || value?.type === 'ArrowFunctionExpression';
}

function bindings(param: Binding): string[] {
  switch (param.type) {
    case 'Identifier': return [param.name];
    case 'AssignmentPattern': return bindings(param.left);
    case 'RestElement': return bindings(param.argument);
    case 'ObjectPattern': return param.properties.flatMap(property =>
      bindings(property.type === 'RestElement' ? property : property.value));
    case 'ArrayPattern': return param.elements.flatMap(item => item ? bindings(item) : []);
    case 'TSParameterProperty': return bindings(param.parameter);
    default: return [];
  }
}

function reference(node: Reference): string | undefined {
  switch (node.type) {
    case 'Identifier': return node.name;
    case 'ThisExpression': return 'this';
    case 'MemberExpression':
    case 'OptionalMemberExpression': {
      const object = reference(node.object);
      const property = node.computed
        ? node.property.type === 'StringLiteral' && node.property.value
        : node.property.type === 'Identifier' && node.property.name;
      if (object && property) return object + '.' + property;
      break;
    }
    case 'TSAsExpression':
    case 'TSSatisfiesExpression':
    case 'TSNonNullExpression':
    case 'TSTypeAssertion': return reference(node.expression);
  }
}

function argumentExpression(node: Argument): Expression | undefined {
  if (node.type === 'SpreadElement') return node.argument;
  if (node.type !== 'ArgumentPlaceholder') return node;
}

function optionNames(args: Argument[]) {
  const options = args.find(arg => arg.type === 'ObjectExpression');
  return new Set(options?.type === 'ObjectExpression' ? options.properties.flatMap(property => {
    if (property.type !== 'ObjectProperty' || property.computed) return [];
    if (property.key.type === 'Identifier') return [property.key.name];
    return property.key.type === 'StringLiteral' ? [property.key.value] : [];
  }) : []);
}

const aiFunctions = new Set([
  'generateText', 'streamText', 'generateObject', 'streamObject', 'embed', 'embedMany', 'generateImage',
]);
const agentPackages = new Set(['@openai/agents', '@openai/agents-core']);
const promiseGroups = new Map([
  ['Promise.all', '모든 작업의 성공을 기다림'], ['Promise.allSettled', '모든 작업의 종료를 기다림'],
  ['Promise.any', '처음 성공한 결과를 기다림'], ['Promise.race', '가장 먼저 끝난 결과를 기다림'],
]);
interface Receiver {
  source?: string;
  sdkRunner?: boolean;
  classRef?: string;
  agentClass?: boolean;
}

/** Only visits syntax that executes in the current function. Callback bodies have their own entry point. */
export function parseJavaScript(file: SourceFile): ParsedModule {
  const typed = /\.[cm]?tsx?$/i.test(file.path);
  const jsx = /\.(?:[jt]sx|[cm]?js)$/i.test(file.path);
  const {program} = parse(file.text, {
    sourceType: 'unambiguous',
    attachComment: false,
    plugins: [...(typed ? ['typescript' as const] : []), ...(jsx ? ['jsx' as const] : []), 'decorators-legacy'],
  });
  const imports: Record<string, string> = Object.create(null);
  const functions: ParsedFunction[] = [];
  const clients = new Map<string, Receiver>();
  const classes = new Set<string>();

  for (const statement of program.body) {
    const declared = statement.type === 'ExportNamedDeclaration' || statement.type === 'ExportDefaultDeclaration'
      ? statement.declaration : statement;
    if (declared?.type === 'ClassDeclaration' && declared.id) classes.add(declared.id.name);
    if (statement.type === 'VariableDeclaration') {
      for (const {id, init} of statement.declarations) {
        if (init?.type !== 'CallExpression' || reference(init.callee) !== 'require' || init.arguments[0]?.type !== 'StringLiteral') continue;
        const source = init.arguments[0].value;
        if (id.type === 'Identifier') imports[id.name] = source + '#*';
        if (id.type === 'ObjectPattern') {
          for (const prop of id.properties) {
            if (prop.type === 'ObjectProperty' && !prop.computed && prop.key.type === 'Identifier' && prop.value.type === 'Identifier')
              imports[prop.value.name] = source + '#' + prop.key.name;
          }
        }
      }
    }
    if (statement.type !== 'ImportDeclaration' || statement.importKind === 'type') continue;
    for (const spec of statement.specifiers) {
      if (spec.type === 'ImportSpecifier' && spec.importKind === 'type') continue;
      const name = spec.type === 'ImportDefaultSpecifier' ? 'default' : spec.type === 'ImportNamespaceSpecifier' ? '*'
        : spec.imported.type === 'Identifier' ? spec.imported.name : spec.imported.value;
      imports[spec.local.name] = statement.source.value + '#' + name;
    }
  }

  function imported(name: string) {
    const [base, ...rest] = name.split('.');
    const spec = imports[base];
    if (!spec) return;
    const [source, original] = spec.split('#');
    return {source, symbol: [original === '*' ? '' : original, ...rest].filter(Boolean).join('.')};
  }

  function snippet(node: Location) {
    return file.text.slice(node.start ?? 0, node.end ?? 0).trim().replace(/\s+/g, ' ').slice(0, 110);
  }

  function conditionLabel(test: Expression): string {
    const label = snippet(test);
    return /\b(?:tool_calls|toolCalls|function_call|tool_use)\b/.test(label) ? 'AI가 선택 · ' + label : label;
  }

  function branch(node: Location, label: string, yes: FlowEvent[], no: FlowEvent[] = []): FlowEvent[] {
    return yes.length || no.length ? [{kind: 'branch', line: line(node), label, yes, no}] : [];
  }

  type Context = {clients: Map<string, Receiver>; shadowed: Set<string>; owner?: string; moduleTop?: boolean};

  function registerClient(node: Extract<Statement, {type: 'VariableDeclaration'}>, known: Map<string, Receiver>, shadowed: Set<string>) {
    for (const decl of node.declarations) {
      if (decl.id.type !== 'Identifier' || decl.init?.type !== 'NewExpression') continue;
      const ctor = reference(decl.init.callee);
      if (!ctor || shadowed.has(ctor.split('.')[0])) continue;
      const binding = imported(ctor);
      if (node.kind === 'const' && (classes.has(ctor) || binding?.source.startsWith('.'))) {
        const symbol = binding && binding.symbol !== 'default' ? binding.symbol : ctor;
        known.set(decl.id.name, {classRef:ctor, agentClass:symbol.endsWith('Agent')});
      } else if (binding) {
        const sdkRunner = agentPackages.has(binding.source) && binding.symbol === 'Runner' && node.kind === 'const';
        known.set(decl.id.name, {source:binding.source, sdkRunner});
      }
    }
  }

  function isAgentRun(target: string, context: Context) {
    const binding = context.shadowed.has(target.split('.')[0]) ? undefined : imported(target);
    if (binding && agentPackages.has(binding.source) && binding.symbol === 'run') return true;
    const parts = target.split('.');
    return parts.length === 2 && parts[1] === 'run' && context.clients.get(parts[0])?.sdkRunner === true;
  }

  function classify(target: string, args: Argument[], context: Context): 'model' | 'tool' | 'call' {
    const binding = context.shadowed.has(target.split('.')[0]) ? undefined : imported(target);
    if (binding?.source === 'ai' && aiFunctions.has(binding.symbol)) return 'model';
    const client = context.clients.get(target.split('.')[0])?.source;
    const fields = optionNames(args);
    const modelInput = fields.has('model');
    if (/\.chat\.completions\.(?:create|stream|parse)$/.test(target)) return 'model';
    if (/\.responses\.(?:create|stream|parse)$/.test(target)
        && (client === 'openai' || modelInput && fields.has('input'))) return 'model';
    if (/\.messages\.(?:create|stream)$/.test(target)
        && (client === '@anthropic-ai/sdk' || modelInput && fields.has('messages'))) return 'model';
    if (/\.models\.generateContent(?:Stream)?$/.test(target) && (client === '@google/genai' || fields.has('contents'))) return 'model';
    if (client && /^@langchain\/(?:openai|anthropic|google-genai|ollama|mistralai|groq)$/.test(client)
        && /\.(?:invoke|batch|stream)$/.test(target)) return 'model';
    if (client === '@modelcontextprotocol/sdk/client/index.js' && target.endsWith('.callTool')) return 'tool';
    if (target === 'fetch' && !context.shadowed.has('fetch') && args[0]?.type === 'StringLiteral' && args[1]?.type === 'ObjectExpression'
        && /^https:\/\/(?:api\.openai\.com\/v1\/(?:chat\/completions|responses)|api\.anthropic\.com\/v1\/messages)(?:[?#]|$)/.test(args[0].value)) {
      const post = args[1].properties.some(prop => prop.type === 'ObjectProperty' && !prop.computed
        && (prop.key.type === 'Identifier' && prop.key.name === 'method' || prop.key.type === 'StringLiteral' && prop.key.value === 'method')
        && prop.value.type === 'StringLiteral' && prop.value.value.toUpperCase() === 'POST');
      if (post) return 'model';
    }
    return 'call';
  }

  function unorderedEvidence(events: FlowEvent[]): FlowEvent[] {
    return events.flatMap((event): FlowEvent[] => {
      if (event.kind === 'branch') return unorderedEvidence([...event.yes, ...event.no]);
      if (event.kind === 'return' || event.stops) return [];
      return event.kind === 'dynamic' && event.possible ? event.possible : [event];
    });
  }

  function nestedContext(parent: Context, names: string[] = []) {
    const context = {...parent, moduleTop: false, clients: new Map(parent.clients), shadowed: new Set(parent.shadowed)};
    for (const name of names) {
      context.clients.delete(name);
      context.shadowed.add(name);
    }
    return context;
  }

  function callbackEvents(callback: FunctionExpression, parent: Context) {
    const context = nestedContext(parent,callback.params.flatMap(bindings));
    return callback.body.type === 'BlockStatement' ? statements(callback.body.body, context) : expression(callback.body, context, true);
  }

  function expression(node: Expression, context: Context, joined = false): FlowEvent[] {
    const visit = (part: Expression) => expression(part, context);
    switch (node.type) {
      case 'SequenceExpression': return node.expressions.flatMap((part, i) => expression(part, context, joined && i === node.expressions.length - 1));
      case 'AwaitExpression': return expression(node.argument, context, true);
      case 'TSNonNullExpression':
      case 'TSAsExpression':
      case 'TSTypeAssertion':
      case 'TSSatisfiesExpression': return expression(node.expression, context, joined);
      case 'UnaryExpression': return visit(node.argument);
      case 'AssignmentExpression': return expression(node.right, context, joined);
      case 'BinaryExpression': return [...(node.left.type === 'PrivateName' ? [] : visit(node.left)), ...visit(node.right)];
      case 'LogicalExpression': {
        const condition = conditionLabel(node.left);
        const label = node.operator === '??' ? condition + ' 값 없음' : condition;
        const right = expression(node.right, context, joined);
        return [...visit(node.left), ...branch(node.left, label, node.operator === '||' ? [] : right, node.operator === '||' ? right : [])];
      }
      case 'ConditionalExpression':
        return [...visit(node.test), ...branch(node.test, conditionLabel(node.test),
          expression(node.consequent, context, joined), expression(node.alternate, context, joined))];
      case 'ObjectExpression': return node.properties.flatMap(property => {
        if (property.type === 'SpreadElement') return visit(property.argument);
        if (property.type === 'ObjectProperty' && property.value.type !== 'AssignmentPattern'
            && property.value.type !== 'ObjectPattern' && property.value.type !== 'ArrayPattern'
            && property.value.type !== 'RestElement' && property.value.type !== 'VoidPattern') return visit(property.value);
        return [];
      });
      case 'ArrayExpression': return node.elements.flatMap(item => item ? visit(item.type === 'SpreadElement' ? item.argument : item) : []);
      case 'MemberExpression':
      case 'OptionalMemberExpression':
        return [...(node.object.type === 'Super' ? [] : visit(node.object)),
          ...(node.computed && node.property.type !== 'PrivateName' ? visit(node.property) : [])];
      case 'TemplateLiteral': return node.expressions.flatMap(part => part.type.startsWith('TS') ? [] : visit(part as Expression));
      case 'CallExpression':
      case 'OptionalCallExpression': {
        const callee = node.callee;
        let target = reference(callee);
        const group = target && !context.shadowed.has('Promise') ? promiseGroups.get(target) : undefined;
        const continuation = callee.type === 'MemberExpression' && !callee.computed && callee.property.type === 'Identifier'
          && ['then','catch','finally'].includes(callee.property.name) && callee.object.type !== 'Super' ? callee.object : undefined;
        const nested = continuation ? expression(continuation, context, joined)
          : callee.type === 'Super' || callee.type === 'V8IntrinsicIdentifier' ? [] : visit(callee);
        const args = node.arguments.flatMap((arg, index) => {
          const value = argumentExpression(arg);
          // The aggregate subscribes to each promise in the iterable, irrespective of which result wins.
          if (index === 0 && group && value?.type === 'ArrayExpression')
            return value.elements.flatMap(item => item ? expression(item.type === 'SpreadElement' ? item.argument : item, context, true) : []);
          return value ? visit(value) : [];
        });
        if (target?.startsWith('this.') && context.owner) target = context.owner + target.slice(4);
        if (group) {
          const collection = node.arguments[0];
          if (collection?.type === 'CallExpression' && collection.callee.type === 'MemberExpression'
              && !collection.callee.computed && collection.callee.property.type === 'Identifier'
              && ['map', 'flatMap'].includes(collection.callee.property.name)) {
            const mapper = collection.arguments[0];
            if (mapper?.type === 'ArrowFunctionExpression' || mapper?.type === 'FunctionExpression')
              args.push(...callbackEvents(mapper, context));
          }
          return [{kind:'dynamic', line:line(callee), label:target + ' · ' + (joined ? group : '백그라운드 시작'),
            possible:unorderedEvidence(args), ...(!joined && {background:true})}];
        }
        if (continuation) {
          const callbacks = node.arguments.flatMap(arg =>
            arg.type === 'ArrowFunctionExpression' || arg.type === 'FunctionExpression' ? callbackEvents(arg, context) : []);
          if (callbacks.length) return [...nested, ...args, {kind:'dynamic', line:line(callee),
            label:'비동기 콜백 · 실행 시 결정', possible:unorderedEvidence(callbacks)}];
        }
        if (!target) {
          const computed = (callee.type === 'MemberExpression' || callee.type === 'OptionalMemberExpression') && callee.computed;
          if (computed) args.push({kind: 'dynamic', line: line(callee), label: '실행 시 결정 · ' + snippet(callee)});
          return [...nested, ...args];
        }
        const runner = isAgentRun(target, context);
        const parts = target.split('.');
        const receiver = parts.length === 2 ? context.clients.get(parts[0]) : undefined;
        const method = receiver?.classRef ? receiver.classRef + '.' + parts[1] : undefined;
        const kind = method ? 'call' : classify(target, node.arguments, context);
        if (!runner && !method && kind === 'call' && context.shadowed.has(parts[0]) && (!target.includes('.') || imports[parts[0]]))
          return [...nested, ...args];
        const event: FlowEvent = {kind, target:method ?? target, line:line(callee), label:target,
          ...(!joined && !runner && kind === 'call' && {unjoined:true}),
          ...(method && receiver?.agentClass && {agentMethod:true})};
        if (runner) {
          const first = node.arguments[0];
          const ref = first && first.type !== 'SpreadElement' && first.type !== 'ArgumentPlaceholder' ? reference(first) : undefined;
          const visible = ref && !context.shadowed.has(ref.split('.')[0]);
          event.agentRun = {...(visible && {ref}), ...(!joined && {detached:true})};
        }
        if (node.type === 'OptionalCallExpression') return [...nested, ...branch(callee, '호출 대상이 있을 때 · ' + target, [...args, event])];
        return [...nested, ...args, event];
      }
      default: return [];
    }
  }

  function statements(items: Statement[], context: Context): FlowEvent[] {
    const events: FlowEvent[] = [];
    if (!context.moduleTop) for (const item of items) {
      if ((item.type === 'FunctionDeclaration' || item.type === 'ClassDeclaration') && item.id) {
        context.shadowed.add(item.id.name);
        context.clients.delete(item.id.name);
      }
    }
    for (const item of items) {
      events.push(...statementEvents(item, context));
      if (item.type === 'ReturnStatement' || item.type === 'ThrowStatement') break;
    }
    return events;
  }

  function statementEvents(node: Statement, context: Context): FlowEvent[] {
    switch (node.type) {
      case 'BlockStatement': return statements(node.body, nestedContext(context));
      case 'ExpressionStatement': return expression(node.expression, context);
      case 'VariableDeclaration': {
        if (!context.moduleTop) {
          for (const decl of node.declarations) {
            for (const name of bindings(decl.id)) {
              context.shadowed.add(name);
              context.clients.delete(name);
            }
          }
        }
        registerClient(node, context.clients, context.shadowed);
        return node.declarations.flatMap(decl => decl.init ? expression(decl.init, context) : []);
      }
      case 'ReturnStatement': return [...(node.argument ? expression(node.argument, context, true) : []), {kind: 'return', label: '결과 반환', line: line(node)}];
      case 'ThrowStatement': return [...expression(node.argument, context),
        {kind: 'dynamic', label: '오류 전달 · 호출한 곳으로 이동', line: line(node), stops: true}];
      case 'IfStatement':
        return [...expression(node.test, context), ...branch(node.test, conditionLabel(node.test), statementEvents(node.consequent, context),
          node.alternate ? statementEvents(node.alternate, context) : [])];
      case 'WhileStatement':
      case 'ForStatement':
      case 'ForOfStatement':
      case 'ForInStatement': {
        const condition = node.type === 'ForOfStatement' || node.type === 'ForInStatement' ? node.right : node.test;
        const init = node.type === 'ForStatement' ? node.init : 'left' in node ? node.left : undefined;
        const names = init?.type === 'VariableDeclaration' ? init.declarations.flatMap(decl => bindings(decl.id)) : [];
        const scope = nestedContext(context,names);
        return [...(condition ? expression(condition, scope) : []), ...branch(node,
          '반복 조건 · ' + (condition ? snippet(condition) : '실행 시 결정'), statementEvents(node.body, scope))];
      }
      case 'TryStatement': {
        const body = statementEvents(node.block, context);
        const handler = node.handler ? statementEvents(node.handler.body,
          nestedContext(context, node.handler.param ? bindings(node.handler.param) : [])) : [];
        const finalizer = node.finalizer ? statementEvents(node.finalizer, context) : [];
        return [{kind: 'dynamic', line: line(node), label: '예외 처리 · 다음 단계는 실행 시 결정',
          possible: unorderedEvidence([...body, ...handler, ...finalizer])}];
      }
      case 'SwitchStatement': {
        const choices = node.cases.flatMap(choice => statements(choice.consequent, context));
        return [...expression(node.discriminant, context), {kind: 'dynamic', line: line(node),
          label: 'switch 분기 · 선택된 case에서 진행', possible: unorderedEvidence(choices)}];
      }
      case 'ExportNamedDeclaration': return node.declaration ? statementEvents(node.declaration, context) : [];
      default: return [];
    }
  }

  function addFunction(name: string, site: Location, fn: {body:FunctionBody; params:Parameter[]; async?:boolean}, isDefault = false, owner?: string) {
    const {body,params} = fn;
    const shadowed = new Set(params.flatMap(bindings));
    const visibleClients = new Map(clients);
    for (const name of shadowed) visibleClients.delete(name);
    const context = {clients: visibleClients, shadowed, owner};
    const events = body.type === 'BlockStatement' ? statements(body.body, context)
      : [...expression(body, context, true), {kind: 'return' as const, label: '결과 반환', line: line(body)}];
    functions.push({name, line: line(site), events, ...(isDefault && {isDefault}), ...(fn.async && {async:true})});
  }

  for (const item of program.body) {
    const decl = item.type === 'ExportNamedDeclaration' ? item.declaration : item;
    if (decl?.type === 'VariableDeclaration') registerClient(decl, clients, new Set());
  }
  let defaultName: string | undefined;
  for (const item of program.body) {
    const isDefault = item.type === 'ExportDefaultDeclaration';
    const decl = item.type === 'ExportNamedDeclaration' || isDefault ? item.declaration : item;
    if (!decl) continue;
    if (decl.type === 'FunctionDeclaration' || decl.type === 'FunctionExpression' || decl.type === 'ArrowFunctionExpression') {
      addFunction('id' in decl && decl.id ? decl.id.name : 'default', decl, decl, isDefault);
    } else if (decl.type === 'VariableDeclaration') {
      for (const variable of decl.declarations) {
        if (variable.id.type === 'Identifier' && isFunction(variable.init))
          addFunction(variable.id.name, variable.id, variable.init);
      }
    } else if (decl.type === 'ClassDeclaration' && decl.id) {
      for (const member of decl.body.body) {
        if (member.type === 'ClassMethod' && !member.computed && member.key.type === 'Identifier')
          addFunction(decl.id.name + '.' + member.key.name, member.key, member, isDefault, decl.id.name);
      }
    } else if (isDefault && decl.type === 'Identifier') defaultName = decl.name;
    else if (decl.type === 'ExpressionStatement' && decl.expression.type === 'AssignmentExpression') {
      const {left, right} = decl.expression;
      if (left.type !== 'MemberExpression') continue;
      const target = reference(left);
      if (!target) continue;
      if (target === 'module.exports' && right.type === 'Identifier') defaultName = right.name;
      if (isFunction(right) && (target === 'module.exports' || /^(?:module\.)?exports\.[^.]+$/.test(target))) {
        const name = target === 'module.exports' ? 'default' : target.split('.').at(-1)!;
        addFunction(name, left, right, target === 'module.exports');
      }
    } else if (decl.type === 'ExpressionStatement' && decl.expression.type === 'CallExpression') {
      const call = decl.expression;
      const method = reference(call.callee)?.split('.').pop();
      const path = call.arguments[0];
      if (method && /^(get|post|put|patch|delete|all)$/i.test(method) && path?.type === 'StringLiteral') {
        for (const arg of call.arguments.slice(1)) {
          const value = argumentExpression(arg);
          if (isFunction(value)) addFunction(method.toUpperCase() + ' ' + path.value, value, value);
        }
      }
    }
  }
  const assignedDefault = functions.find(fn => fn.name === defaultName);
  if (assignedDefault) assignedDefault.isDefault = true;
  const top = statements(program.body, {clients:new Map(), shadowed: new Set(), moduleTop:true});
  if (top.length) functions.push({name: '<module>', line: top[0].line, events: top});
  return {functions, imports};
}
