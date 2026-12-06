import { execFile } from 'node:child_process';
import { readFile, realpath, stat } from 'node:fs/promises';
import { extname, relative, resolve } from 'node:path';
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
  const match = /^(?:"([^"\r\n]+)"|'([^'\r\n]+)'|([^"'\s]+))$/u.exec(input);
  if (!match) throw new Error('파일 경로 한 곳을 큰따옴표로 감싸 지정하세요. 샘플은 /' + name + '만 입력하세요.');
  return [resolve(directory, match[1] ?? match[2] ?? match[3])];
}

async function python(args) {
  const options = { cwd: directory, encoding: 'utf8', windowsHide: true };
  const scriptArgs = ['-B', '-X', 'utf8', script, ...args];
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
    if (!outputPath || extname(outputPath).toLowerCase() !== '.zip') throw new Error('Missing ZIP');
    const file = await realpath(outputPath);
    const root = await realpath(directory);
    if (relative(resolve(root, output), file) !== '') {
      throw new Error('Unexpected output path');
    }
    if (!(await stat(file)).isFile()) throw new Error('Missing ZIP');
    const rows = /^rows=(\d+)$/m.exec(stdout)?.[1];
    const review = /^review=([\p{L}\p{N} ,]+)$/mu.exec(stdout)?.[1];
    return { status: 'saved', output: file, rows, review };
  } catch (error) {
    const message = error.code === 'ENOENT' ? 'Python 3.11 이상과 결과 폴더를 확인하세요.'
      : error.stderr?.trim() || '결과 ZIP을 생성하지 못했습니다. 입력 파일과 템플릿 폴더를 확인하세요.';
    return { status: 'failed', error: message };
  }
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
  title: '프로젝트 ZIP',
  requireSkill: true,
  summarize: result => [
    'output=' + result.output,
    result.rows === undefined ? '' : '처리한 행 수: ' + result.rows,
    result.review ? '입력에서 확인해야 할 항목: ' + result.review : '',
  ].filter(Boolean).join('\n'),
});
