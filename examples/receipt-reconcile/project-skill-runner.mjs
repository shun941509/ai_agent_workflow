import { execFile } from 'node:child_process';
import { readFile, realpath, stat } from 'node:fs/promises';
import { relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { createSkillAction } from './skill-action.mjs';

const directory = fileURLToPath(new URL('.', import.meta.url));
const { name, output } = JSON.parse(await readFile(new URL('project-skill.json', import.meta.url), 'utf8'));
const script = fileURLToPath(new URL('generate_for_agent.py', import.meta.url));
const execute = promisify(execFile);
const pathToken = /(?:"([^"\r\n]+)"|'([^'\r\n]+)'|([^"'\s]+))/u.source;
const inputPair = new RegExp(`^${pathToken}[ \t]+${pathToken}$`, 'u');
const statusLabels = { complete: '대조 완료', partial: '일부 항목 보류', hold: '대조 보류' };

function parseInput(raw) {
  const input = raw.trim();
  if (!input) return [];
  const match = inputPair.exec(input);
  if (!match) throw new Error('발주 CSV와 입고 CSV 경로를 순서대로 입력하세요. 샘플은 /' + name + '만 입력하세요.');
  const [, firstDouble, firstSingle, firstBare, secondDouble, secondSingle, secondBare] = match;
  return [firstDouble ?? firstSingle ?? firstBare, secondDouble ?? secondSingle ?? secondBare].map(path => {
    const local = resolve(directory, path);
    if (/^[\\/]{2}/u.test(local)) throw new Error('이 PC에 저장한 CSV 파일을 지정하세요.');
    return local;
  });
}

async function python(args) {
  const options = { cwd: directory, encoding: 'utf8', windowsHide: true };
  const scriptArgs = ['-B', '-X', 'utf8', script, '--', ...args];
  try {
    return await execute('python', scriptArgs, options);
  } catch (error) {
    if (process.platform !== 'win32' || !['ENOENT', 9009].includes(error.code)) throw error;
    return await execute('py', ['-3', ...scriptArgs], options);
  }
}

async function generate(args) {
  try {
    const { stdout } = await python(args);
    const lines = stdout.trim().split(/\r?\n/u);
    const outputLine = lines.at(-1);
    if (!outputLine?.startsWith('output=') || outputLine === 'output=') throw new Error('Missing ZIP');
    const file = await realpath(outputLine.slice('output='.length));
    const root = await realpath(directory);
    if (relative(resolve(root, output), file) !== '' || !(await stat(file)).isFile()) {
      throw new Error('Unexpected output file');
    }
    const summaryLine = lines.find(line => line.startsWith('summary='));
    const summary = JSON.parse(summaryLine?.slice('summary='.length) ?? 'null');
    if (!summary || !Object.hasOwn(statusLabels, summary.status) ||
        !Array.isArray(summary.items) || !Array.isArray(summary.issues)) {
      throw new Error('Missing reconciliation summary');
    }
    return { status: 'saved', output: file, summary };
  } catch (error) {
    const message = error.code === 'ENOENT' ? 'Python 3.11 이상과 결과 폴더를 확인하세요.'
      : error.stderr?.trim() || '대조 결과를 생성하지 못했습니다. 입력 CSV와 결과 폴더를 확인하세요.';
    return { status: 'failed', error: message };
  }
}

function preview(value, limit) {
  const line = String(value ?? '').replace(/\s+/gu, ' ').trim();
  return line.length > limit ? line.slice(0, limit) + '…' : line;
}

function rowEvidence({ orderRows, receiptRows }) {
  return `발주 원본 행 ${preview(orderRows, 100) || '없음'} · 입고 원본 행 ${preview(receiptRows, 160) || '없음'}`;
}

function summarize({ output: file, summary }) {
  const { status, orderFile, receiptFile, orderCount, reconciledCount, holdCount,
    totalOutstanding, totalExcess, reviewCount, unmatchedCount, items, issues } = summary;
  const lines = [
    'output=' + file,
    `발주 CSV ${preview(orderFile, 120)} · 입고 CSV ${preview(receiptFile, 120)}`,
    `${statusLabels[status]} · 발주 항목 ${orderCount}건 · 대조 ${reconciledCount}건 · 합계 보류 ${holdCount}건`,
  ];
  if (reconciledCount > 0) {
    lines.push(`확정 항목 합계 | 미입고 ${totalOutstanding} · 초과입고 ${totalExcess}`);
  }
  for (const item of items) {
    const key = `${preview(item.orderId, 70)}/${preview(item.lineId, 70)}`;
    const quantities = item.received === null ? `발주 ${item.ordered ?? '확인 필요'} · 수량 합계 보류`
      : `발주 ${item.ordered} · 입고 합계 ${item.received} · 미입고 ${item.outstanding} · 초과입고 ${item.excess}`;
    lines.push(`${item.status} | ${key} (${preview(item.itemCode, 70)}) | ${quantities} | ${rowEvidence(item)}`);
  }
  if (reviewCount > 0) {
    lines.push(`확인 필요 ${reviewCount}건 · 미연결 입고 ${unmatchedCount}건`);
    for (const issue of issues) {
      const references = [issue.orderId && `${preview(issue.orderId, 70)}/${preview(issue.lineId, 70)}`,
        issue.receiptId && preview(issue.receiptId, 70)].filter(Boolean).join(' · ');
      lines.push(`${preview(issue.type, 70)}${references ? ' | ' + references : ''}` +
        ` | ${rowEvidence(issue)} | ${preview(issue.message, 170)}`);
    }
  }
  lines.push('ZIP의 reconciliation.csv, receipt-evidence.csv, review.csv에서 전체 내역과 원본 행을 확인할 수 있습니다.');
  return lines.join('\n');
}

export default createSkillAction({
  id: 'studio-project-skill',
  command: name,
  agent: 'project-builder',
  skill: name,
  skillDirectory: resolve(directory, '.opencode', 'skills', name),
  parseInput,
  generate,
  resultKey: 'projectResult',
  title: '발주·입고 대조 결과 ZIP',
  requireSkill: true,
  summarize,
});
