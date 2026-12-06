import { execFile } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { createSkillAction } from './skill-action.mjs';

const execute = promisify(execFile);
const directory = fileURLToPath(new URL('.', import.meta.url));
const skillDirectory = fileURLToPath(new URL('.opencode/skills/workflow-map', import.meta.url));
const script = fileURLToPath(new URL('workflow-map.cjs', import.meta.url));
const usage = '/workflow-map "C:\\work\\my-agent"';

// OpenCode expands shell and file references in a slash command before invoking the
// command hook. An argumentless template also appends the raw arguments. The command
// declares one positional slot above the maximum JS array length ($4294967296) so it
// expands to empty; only this hook and the local generator receive the actual path.
function projectPath(raw) {
  const match = /^(?:"([^"\r\n]+)"|'([^'\r\n]+)'|([^"'\s]+))$/u.exec(raw.trim());
  if (!match) throw new Error('프로젝트 폴더 한 곳을 지정하세요. ' + usage);
  return resolve(directory, match[1] ?? match[2] ?? match[3]);
}

async function generate(folder) {
  try {
    const { stdout } = await execute('node', [script, folder], { cwd: directory, encoding: 'utf8', windowsHide: true });
    const match = /^coverage=(complete|partial|none)\r?\noutput=([^\r\n]+)$/u.exec(stdout.trim());
    if (!match) throw new Error('invalid generator receipt');
    return { status: 'saved', coverage: match[1], output: match[2] };
  } catch (error) {
    const message = error.code === 'ENOENT' ? 'Node.js 24 이상을 설치한 뒤 다시 실행하세요.'
      : error.stderr?.trim() || 'HTML을 저장하지 못했습니다. 프로젝트 경로와 템플릿 쓰기 권한을 확인하세요.';
    return { status: 'failed', error: message };
  }
}

export default createSkillAction({
  id: 'workflow-report',
  command: 'workflow-map',
  agent: 'workflow-reporter',
  skill: 'workflow-map',
  skillDirectory,
  parseInput: projectPath,
  generate,
  resultKey: 'workflowReport',
  title: 'HTML 흐름도',
  summarize: result => 'coverage=' + result.coverage + '\noutput=' + result.output,
});
