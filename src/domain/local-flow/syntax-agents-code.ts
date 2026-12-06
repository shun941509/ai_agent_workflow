import {parse} from '@babel/parser';
import {groups, recordImports, statements, topLevel, type Token} from './python';
import type {SourceFile} from './types';

/** Only literal configuration, references and calls are retained. Source code is never evaluated. */
export interface Value {
  line: number;
  ref?: string;
  literal?: string;
  items?: Value[];
  fields?: Map<string,Value>;
  call?: {name: string; args: Value[]; options: Map<string,Value>; receiver?: Value};
  preview?: string;
}
export interface Setup {
  line: number;
  binding?: string;
  value: Value;
  decorators?: Value[];
}
export interface ModuleSetup {
  path: string;
  python: boolean;
  imports: Record<string,string>;
  exports: Map<string,string>;
  setup: Setup[];
}

const identifier = /^[\p{L}_][\p{L}\p{N}_]*$/u;
const open = new Set(['(', '[', '{']);
const close = new Set([')', ']', '}']);
function reference(tokens: Token[]) {
  if (!tokens.length || tokens.length % 2 !== 1) return;
  if (tokens.every((t,i) => i % 2 === 0 ? identifier.test(t.text) : t.text === '.'))
    return tokens.map(t => t.text).join('');
}
function endGroup(tokens:Token[], start:number) {
  let depth = 0;
  for (let i = start; i < tokens.length; i++) {
    if (open.has(tokens[i].text)) depth++;
    if (close.has(tokens[i].text) && --depth === 0) return i;
  }
  return -1;
}
function sourcePreview(source:string, start:number|undefined|null, end:number|undefined|null) {
  if (start == null || end == null) return;
  const preview=source.slice(start, Math.min(end,start+100)).replace(/\s*\r?\n\s*/g, ' ');
  return end-start > 100 ? preview+'…' : preview;
}

function pythonValue(tokens: Token[], source:string, depth=0): Value {
  const line = tokens[0]?.line ?? 1;
  const basic: Value = {line};
  if (!tokens.length || depth > 28) return basic;
  const read = (part: Token[]) => pythonValue(part, source, depth+1);
  const ref = reference(tokens);
  if (ref) return {line,ref};
  if (tokens.length === 1 && tokens[0].preview) {
    const raw = tokens[0].preview;
    // Escaped or prefixed Python strings can be interpreted differently at runtime.
    if (!raw.includes('\\') && !/^('{3}|"{3})/.test(raw)) return {line,literal:raw.slice(1,-1)};
  }
  const first = tokens[0].text;
  if ((first === '[' || first === '{' || first === '(') && endGroup(tokens,0) === tokens.length-1) {
    const parts = groups(tokens.slice(1,-1), ',');
    if (first === '(' && parts.length === 1) return read(parts[0]);
    if (first !== '{') return {line,items:parts.map(read)};
    const fields = new Map<string,Value>();
    for (const part of parts) {
      const colon = topLevel(part, ':');
      if (colon < 1) continue;
      const literal = read(part.slice(0,colon)).literal;
      const scalar = colon === 1 && /^(?:True|False|\d+)$/.test(part[0].text) ? part[0].text : undefined;
      const key = literal ?? scalar;
      if (key !== undefined) fields.set(key,read(part.slice(colon+1)));
    }
    return {line,fields};
  }
  let opening = topLevel(tokens, '(');
  if (opening > 0) {
    let head = tokens.slice(0,opening);
    const subscript = topLevel(head,'[');
    if (subscript > 0 && endGroup(head,subscript) === head.length-1) head = head.slice(0,subscript);
    let name = reference(head), receiver: Value|undefined;
    while (name) {
      const end = endGroup(tokens,opening);
      if (end < 0) break;
      const args: Value[] = [], options = new Map<string,Value>();
      for (const part of groups(tokens.slice(opening+1,end), ',')) {
        const equal = topLevel(part,'=');
        if (equal === 1 && identifier.test(part[0].text)) {
          const name=part[0].text;
          const value=read(part.slice(2));
          if (name==='is_enabled') value.preview=sourcePreview(source,part[2]?.start,part.at(-1)?.end);
          if (name==='instructions' && part.length===3 && part[2].text==="'…'" && part[2].end!==undefined) {
            const raw=source.slice(part[2].start,part[2].end);
            const quote=raw.match(/^(?:"""|'''|"|')/)?.[0];
            if (quote && raw.endsWith(quote) && !raw.includes('\\')) value.literal=raw.slice(quote.length,-quote.length);
          }
          options.set(name,value);
        } else args.push(read(part));
      }
      const expr: Value = {line:tokens[opening-1].line,call:{name,args,options,receiver}};
      if (end+1 === tokens.length) return expr;
      if (tokens[end+1]?.text !== '.' || tokens[end+3]?.text !== '(') break;
      receiver = expr;
      name = tokens[end+2].text;
      opening = end+3;
    }
  }
  return {line,preview:tokens.slice(0,18).map(t => t.preview ?? t.text).join(' ').slice(0,90)};
}

function pythonModule(file: SourceFile): ModuleSetup {
  const imports: Record<string,string> = Object.create(null);
  const setup: Setup[] = [];
  const localNames = new Set<string>();
  const source=file.text.replace(/^\uFEFF/, '').replace(/\r\n?/g,'\n');
  let decorators: Value[] = [];
  for (const stmt of statements(source,true)) {
    const tokens = stmt.tokens;
    if (tokens[0].text === '@') {
      decorators.push(pythonValue(tokens.slice(1),source));
      continue;
    }
    const attached = decorators;
    decorators = [];
    if (tokens[0].text === 'from' || tokens[0].text === 'import') {
      recordImports(tokens,imports);
      continue;
    }
    if (stmt.body.length) {
      const head = tokens[0].text === 'async' ? 1 : 0;
      if (tokens[head]?.text === 'def' || tokens[head]?.text === 'class') {
        const binding=tokens[head+1]?.text;
        if (binding) {
          const line=tokens[0].line;
          localNames.add(binding);
          setup.push({binding,line,value:{line},decorators:tokens[head].text==='def' ? attached : undefined});
        }
      }
      continue;
    }
    const equal = topLevel(tokens,'=');
    const colon = topLevel(tokens,':');
    const binding = equal > 0 ? reference(tokens.slice(0,colon > 0 && colon < equal ? colon : equal)) : undefined;
    if (equal >= 0 && !binding) continue;
    if (binding) localNames.add(binding);
    setup.push({line:tokens[0].line,binding,value:pythonValue(tokens.slice(equal+1),source)});
  }
  // A rebound import may no longer refer to the SDK or the imported agent.
  for (const name of localNames) delete imports[name];
  return {path:file.path,python:true,imports,exports:new Map(),setup};
}

type Statement = ReturnType<typeof parse>['program']['body'][number];
type Expr = Extract<Statement,{type:'ExpressionStatement'}>['expression'];
type Call = Extract<Expr,{type:'NewExpression'|'CallExpression'}>;
type Arg = Call['arguments'][number];
type Source = Expr | Arg | Call['callee'] | Extract<Expr,{type:'MemberExpression'}>['object'|'property'];

function javascriptModule(file: SourceFile): ModuleSetup {
  const {program} = parse(file.text,{sourceType:'unambiguous',attachComment:false,
    plugins:[...(/\.[cm]?tsx?$/i.test(file.path) ? ['typescript' as const] : []),
      ...(/\.(?:jsx?|tsx)$/i.test(file.path) ? ['jsx' as const] : []),'decorators-legacy']});
  const imports: Record<string,string> = Object.create(null), exported = new Map<string,string>();
  const setup: Setup[] = [];
  function read(node: Source, depth=0): Value {
    const line = node.loc?.start.line ?? 1;
    const next = (value: Source) => read(value,depth+1);
    if (depth > 40) return {line};
    switch (node.type) {
      case 'StringLiteral': return {line,literal:node.value};
      case 'BooleanLiteral': return {line,ref:String(node.value)};
      case 'Identifier': return {line,ref:node.name};
      case 'TSAsExpression': case 'TSSatisfiesExpression': case 'TSNonNullExpression': return next(node.expression);
      case 'MemberExpression': {
        const base = next(node.object).ref;
        if (base && !node.computed && node.property.type === 'Identifier') return {line,ref:base+'.'+node.property.name};
        break;
      }
      case 'ArrayExpression': return {line,items:node.elements.flatMap(e => e ? [next(e)] : [])};
      case 'ObjectExpression': {
        const fields = new Map<string,Value>();
        for (const p of node.properties) {
          if (p.type !== 'ObjectProperty' || p.computed) continue;
          const key = p.key.type === 'Identifier' ? p.key.name
            : p.key.type === 'StringLiteral' || p.key.type === 'NumericLiteral' ? String(p.key.value) : undefined;
          if (key !== undefined) {
            const value=next(p.value as Expr);
            if (key==='isEnabled') value.preview=sourcePreview(file.text,p.value.start,p.value.end);
            fields.set(key,value);
          }
        }
        return {line,fields};
      }
      case 'NewExpression': case 'CallExpression': {
        const links: {name:string; args:Arg[]; line:number}[] = [];
        let call: Call = node;
        while (call.callee.type === 'MemberExpression' && !call.callee.computed
          && call.callee.property.type === 'Identifier'
          && (call.callee.object.type === 'NewExpression' || call.callee.object.type === 'CallExpression')) {
          links.push({name:call.callee.property.name,args:call.arguments,line:call.callee.property.loc?.start.line ?? line});
          call=call.callee.object;
        }
        const name=next(call.callee).ref;
        if (!name) break;
        const args=call.arguments.map(next);
        const anchor=call.callee.type==='MemberExpression' ? call.callee.property : call.callee;
        let result:Value={line:anchor.loc?.start.line ?? line,call:{name,args,options:args[0]?.fields ?? new Map()}};
        for (const link of links.reverse()) {
          const args=link.args.map(next);
          result={line:link.line,call:{name:link.name,args,options:args[0]?.fields ?? new Map(),receiver:result}};
        }
        return result;
      }
    }
    return {line,preview:file.text.slice(node.start ?? 0, Math.min(node.end ?? 0,(node.start ?? 0)+100)).replace(/\s+/g,' ')};
  }
  for (const item of program.body) {
    if (item.type === 'ImportDeclaration' && item.importKind !== 'type') {
      for (const spec of item.specifiers) {
        if (spec.type === 'ImportSpecifier' && spec.importKind === 'type') continue;
        const field = spec.type === 'ImportDefaultSpecifier' ? 'default' : spec.type === 'ImportNamespaceSpecifier' ? '*'
          : spec.imported.type === 'Identifier' ? spec.imported.name : spec.imported.value;
        imports[spec.local.name]=item.source.value+'#'+field;
      }
    }
    if (item.type === 'ExportNamedDeclaration' && !item.source)
      for (const spec of item.specifiers) if (spec.type === 'ExportSpecifier' && spec.exportKind !== 'type')
        exported.set(spec.exported.type === 'Identifier' ? spec.exported.name : spec.exported.value,spec.local.name);
    if (item.type === 'ExportDefaultDeclaration' && item.declaration.type === 'Identifier')
      exported.set('default',item.declaration.name);
    const decl = item.type === 'ExportNamedDeclaration' ? item.declaration : item;
    if (decl?.type === 'VariableDeclaration') for (const variable of decl.declarations) {
      if (variable.id.type !== 'Identifier' || !variable.init) continue;
      const name=variable.id.name;
      setup.push({line:variable.id.loc?.start.line ?? 1,binding:name,value:read(variable.init)});
      if (item.type==='ExportNamedDeclaration') exported.set(name,name);
    }
    if (decl?.type === 'ExpressionStatement') {
      const expr=decl.expression;
      if (expr.type === 'CallExpression') setup.push({line:expr.loc?.start.line ?? 1,value:read(expr)});
      if (expr.type === 'AssignmentExpression' && expr.operator==='=' &&
        (expr.left.type==='MemberExpression' || expr.left.type==='Identifier'))
        setup.push({line:expr.loc?.start.line ?? 1,binding:read(expr.left).ref,value:read(expr.right)});
    }
  }
  return {path:file.path,python:false,imports,exports:exported,setup};
}

export function agentModule(file:SourceFile) {
  return /\.py$/i.test(file.path) ? pythonModule(file) : javascriptModule(file);
}
