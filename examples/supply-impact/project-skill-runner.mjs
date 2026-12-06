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

function parseInput(raw) {
  const input = raw.trim();
  if (!input) return [];
  const match = /^([^\s"']+)(?:[ \t]+(?:"([^"\r\n]+)"|'([^'\r\n]+)'|([^"'\s]+)))?$/u.exec(input);
  if (!match) throw new Error('부품 ID와 CSV 경로를 입력하세요. 예제는 /' + name + '만 입력하세요.');
  const [, partId, doubleQuoted, singleQuoted, unquoted] = match;
  const path = doubleQuoted ?? singleQuoted ?? unquoted;
  if (!path) return [partId];
  const localPath = resolve(directory, path);
  if (/^[\\/]{2}/u.test(localPath)) throw new Error('이 PC에 저장한 CSV 파일을 지정하세요.');
  return [partId, localPath];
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
    const outputPath = /^output=(.+)$/u.exec(stdout.trim().split(/\r?\n/).at(-1))?.[1];
    if (!outputPath) throw new Error('Missing ZIP');
    const file = await realpath(outputPath);
    const root = await realpath(directory);
    if (relative(resolve(root, output), file) !== '' || !(await stat(file)).isFile()) {
      throw new Error('Unexpected output file');
    }
    const summary = JSON.parse(/^summary=(.+)$/mu.exec(stdout)?.[1] ?? 'null');
    if (!summary || !['complete', 'hold'].includes(summary.status) ||
        !Array.isArray(summary.products) || !Array.isArray(summary.issues)) {
      throw new Error('Missing impact summary');
    }
    return { status: 'saved', output: file, summary };
  } catch (error) {
    const message = error.code === 'ENOENT' ? 'Python 3.11 이상과 결과 폴더를 확인하세요.'
      : error.stderr?.trim() || '공급 영향 결과를 생성하지 못했습니다. 입력 CSV와 결과 폴더를 확인하세요.';
    return { status: 'failed', error: message };
  }
}

function preview(value, limit) {
  const line = String(value ?? '').replace(/\s+/gu, ' ').trim();
  return line.length > limit ? line.slice(0, limit) + '…' : line;
}

function summarize({ output: file, summary }) {
  const { status, partId, partName, directCount, indirectCount, reviewCount, products, issues } = summary;
  const part = partName ? `${preview(partName, 100)} (${preview(partId, 70)})` : preview(partId, 70);
  const lines = ['output=' + file, `기준 품목: ${part}`];
  if (status === 'hold') {
    lines.push('분석 보류: 표시된 원본 행의 관계를 확인하세요.');
  } else {
    lines.push(`직접 영향 ${directCount}건 · 간접 영향 ${indirectCount}건`);
    for (const product of products) {
      lines.push(`${product.impact} | ${preview(product.productName, 100)} (${preview(product.productId, 70)})` +
        ` | ${preview(product.path, 240)} | 원본 행 ${preview(product.sourceRows, 160)}`);
    }
    lines.push('ZIP의 impact-products.csv와 impact-paths.csv에서 전체 제품과 경로별 근거를 확인할 수 있습니다.');
  }
  if (reviewCount > 0) {
    lines.push(`입력 확인 ${reviewCount}건`);
    for (const issue of issues) {
      lines.push(`${preview(issue.type, 60)} | 원본 행 ${preview(issue.sourceRows, 160)} | ${preview(issue.message, 190)}`);
    }
    lines.push('ZIP의 input-issues.csv에서 전체 확인 항목을 확인할 수 있습니다.');
  }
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
  title: '공급 영향 결과 ZIP',
  requireSkill: true,
  summarize,
});
