import {tableCard} from './data-presentation-cards';

// Read literal export records as data. Statements are never sent to a database.
export function sqlCards(text:string,label:string) {
  const schemas = new Map<string,string[]>();
  const tables = new Map<string,{name:string;columns:string[];rows:string[][]}>();
  const tokens = text.matchAll(/--[^\n\r]*|\/\*[\s\S]*?\*\/|'(?:''|[^'])*'|"(?:""|[^"])*"|`(?:``|[^`])*`|\[[^\]]*\]|[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|[\p{L}_$][\p{L}\p{N}_$]*|[^\s]/gu);
  const unquote = (s:string) => /^['"`\[]/.test(s) ? s.slice(1,-1).replaceAll(s[0]+s[0],s[0]) : s;
  const invalid = () => Error('SQL의 INSERT … VALUES 데이터 행을 확인하세요. 수식 또는 질의가 있는 경우 SQL 조회 결과를 CSV나 표로 제공하세요.');
  function consume(statement:string[]) {
    let pos = 0;
    const skip = (word:string) => statement[pos]?.toUpperCase() === word && Boolean(++pos);
    function name() {
      let value = unquote(statement[pos++] || '');
      while (skip('.')) value += '.' + unquote(statement[pos++] || '');
      return value;
    }
    if (skip('CREATE') && skip('TABLE')) {
      if (skip('IF')) { skip('NOT'); skip('EXISTS'); }
      const table = name(), columns:string[] = [];
      if (!skip('(')) return;
      let depth = 1, start = true;
      for (const tok of statement.slice(pos)) {
        if (start && depth === 1 && !/^(?:primary|foreign|constraint|check|unique)$/i.test(tok)) columns.push(unquote(tok));
        start = tok === ',' && depth === 1;
        if (tok === '(') depth++;
        if (tok === ')' && --depth === 0) break;
      }
      schemas.set(table,columns);
      return;
    }
    pos = 0;
    if (!skip('INSERT')) return;
    if (!skip('INTO')) throw invalid();
    const table = name();
    let columns = schemas.get(table) || [];
    if (skip('(')) {
      columns = [];
      do { columns.push(name()); } while (skip(','));
      if (!skip(')')) throw invalid();
    }
    if (!skip('VALUES')) throw invalid();
    do {
      if (!skip('(')) throw invalid();
      const values:string[] = [];
      do {
        const tok = statement[pos++];
        if (!tok || !/^(?:'(?:[^']|'')*'|[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|true|false|null)$/is.test(tok)) throw invalid();
        values.push(/^null$/i.test(tok) ? '' : unquote(tok));
      } while (skip(','));
      if (!skip(')')) throw invalid();
      if (!columns.length) columns = values.map((_,i)=>`열 ${i+1}`);
      if (columns.length !== values.length) throw invalid();
      const key = JSON.stringify([table,columns]);
      if (!tables.has(key)) tables.set(key,{name:table,columns,rows:[]});
      tables.get(key)!.rows.push(values);
    } while (skip(','));
    if (pos !== statement.length) throw invalid();
  }
  let statement:string[] = [];
  for (const [tok] of tokens) {
    if (tok.startsWith('--') || tok.startsWith('/*')) continue;
    if (tok === ';') { consume(statement); statement = []; }
    else statement.push(tok);
  }
  if (statement.length) consume(statement);
  if (!tables.size) throw invalid();
  return [...tables.values()].map(({name,columns,rows},i) => ({...tableCard(`${label} · ${name}`,name,[columns,...rows]),id:`${label} · SQL ${i+1}`}));
}
