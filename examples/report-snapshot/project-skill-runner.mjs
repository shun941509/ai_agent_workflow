import { execFile } from 'node:child_process';
import { lstat, readFile, realpath } from 'node:fs/promises';
import { basename, dirname, isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { createSkillAction } from './skill-action.mjs';

const directory = fileURLToPath(new URL('.', import.meta.url));
const { name, output } = JSON.parse(await readFile(new URL('project-skill.json', import.meta.url), 'utf8'));
const script = fileURLToPath(new URL('generate_for_agent.py', import.meta.url));
const execute = promisify(execFile);
const pathToken = /(?:"([^"\r\n]+)"|'([^'\r\n]+)'|([^"'\s]+))/u.source;
const sourcePaths = new RegExp(`^${pathToken}[ \t]+${pathToken}$`, 'u');
const archivePath = new RegExp(`^${pathToken}$`, 'u');
const resultNames = { save: /^snapshot-([a-f0-9]{24})\.zip$/u, replay: /^replay-([a-f0-9]{24})\.zip$/u };
const failureLabels = {
  hash_mismatch: '보관 파일 해시 불일치',
  result_mismatch: '재계산 결과 불일치',
  invalid_snapshot: '스냅샷 형식 오류',
  unsupported_version: '지원하지 않는 스냅샷 판본',
};

function localPath(path) {
  const local = resolve(directory, path);
  if (/^[\\/]{2}/u.test(local)) throw new Error('이 PC에 저장한 파일을 지정하세요.');
  return local;
}

function parseInput(raw) {
  const input = raw.trim();
  if (!input) return [];
  const mode = /^(save|replay)(?=$|[ \t])/u.exec(input)?.[1];
  const paths = mode ? input.slice(mode.length).trim() : '';
  if (mode === 'save' && !paths) return [mode];
  if (mode === 'save') {
    const match = sourcePaths.exec(paths);
    if (match) {
      const [, firstDouble, firstSingle, firstBare, secondDouble, secondSingle, secondBare] = match;
      return [mode, localPath(firstDouble ?? firstSingle ?? firstBare), localPath(secondDouble ?? secondSingle ?? secondBare)];
    }
  }
  if (mode === 'replay') {
    const match = archivePath.exec(paths);
    if (match) return [mode, localPath(match[1] ?? match[2] ?? match[3])];
  }
  throw new Error('샘플은 /' + name + '으로 실행하세요. 내 파일은 save "원본.csv" "규칙.json" 또는 replay "스냅샷.zip"을 입력하세요.');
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

async function verifiedOutput(path, mode) {
  if (!isAbsolute(path)) throw new Error('Unexpected output file');
  const root = await realpath(directory);
  const outputDirectory = resolve(root, output);
  const file = resolve(path);
  const match = resultNames[mode].exec(basename(file));
  if (!match || relative(resolve(root, 'output'), outputDirectory) !== '' ||
      relative(outputDirectory, dirname(file)) !== '') {
    throw new Error('Unexpected output file');
  }
  const folder = await lstat(outputDirectory);
  if (!folder.isDirectory() || folder.isSymbolicLink()) throw new Error('Unexpected output folder');
  const entry = await lstat(file);
  if (!entry.isFile() || entry.isSymbolicLink()) throw new Error('Unexpected output file');
  const canonical = await realpath(file);
  if (relative(file, canonical) !== '') throw new Error('Unexpected output file');
  return { file: canonical, id: match[1] };
}

async function generate(args) {
  try {
    const mode = args[0] ?? 'save';
    const { stdout } = await python(args);
    const lines = stdout.trim().split(/\r?\n/u);
    const outputLine = lines.at(-1);
    if (!outputLine?.startsWith('output=') || outputLine === 'output=') throw new Error('Missing ZIP');
    const { file, id } = await verifiedOutput(outputLine.slice('output='.length), mode);
    const summaryLine = lines.find(line => line.startsWith('summary='));
    const summary = JSON.parse(summaryLine?.slice('summary='.length) ?? 'null');
    const validStatus = mode === 'save' ? summary?.status === 'saved' && summary.snapshotId === id
      : summary?.status === 'matched' || Object.hasOwn(failureLabels, summary?.status);
    if (summary?.mode !== mode || !validStatus || !Array.isArray(summary.sites) || !Array.isArray(summary.checks)) {
      throw new Error('Missing snapshot summary');
    }
    return { status: 'saved', output: file, summary };
  } catch (error) {
    const message = error.code === 'ENOENT' ? 'Python 3.11 이상과 결과 폴더를 확인하세요.'
      : error.stderr?.trim() || '스냅샷 처리 결과를 저장하지 못했습니다. 입력 파일과 결과 폴더를 확인하세요.';
    return { status: 'failed', error: message };
  }
}

function preview(value, limit) {
  const line = String(value ?? '').replace(/\s+/gu, ' ').trim();
  return line.length > limit ? line.slice(0, limit) + '…' : line;
}

function checkLabel(value) {
  if (value === true) return '일치';
  if (value === false) return '불일치';
  return '검사하지 않음';
}

function replayLabel({ status, hashesMatch, resultMatches }) {
  if (status !== 'matched') return failureLabels[status];
  if (hashesMatch === true && resultMatches === true) return '재현 성공';
  return '재현 확인 필요';
}

function summarize({ output: file, summary }) {
  const { mode, snapshotId, snapshotFile, inputFile, rulesFile, startDate, endDate, totalRows,
    includedRows, excludedRows, siteCount, totalQuantity, sites, hashesMatch, resultMatches, detail } = summary;
  const saving = mode === 'save';
  const lines = ['output=' + file, saving ? '스냅샷 저장 완료' : replayLabel(summary)];
  if (snapshotFile) lines.push(`스냅샷 ZIP ${preview(snapshotFile, 120)}`);
  if (snapshotId) lines.push(`스냅샷 ID ${preview(snapshotId, 60)}`);
  if (saving) {
    lines.push(`입력 CSV ${preview(inputFile, 120)} · 규칙 JSON ${preview(rulesFile, 120)}`);
  } else {
    lines.push(`보관 파일 해시 ${checkLabel(hashesMatch)} · 집계 결과 ${checkLabel(resultMatches)}`);
    if (detail) lines.push(preview(detail, 270));
  }
  if (saving || (hashesMatch === true && typeof resultMatches === 'boolean')) {
    lines.push(`집계 기간 ${startDate} ~ ${endDate}`);
    lines.push(`입력 ${totalRows}행 · 포함 ${includedRows}행 · 제외 ${excludedRows}행 · 지점 ${siteCount}곳`);
    lines.push(`수량 합계 ${preview(totalQuantity, 70)}`);
    for (const site of sites) {
      lines.push(`${preview(site.site, 100)} | 포함 ${site.rowCount}행 | 수량 ${preview(site.quantity, 70)}`);
    }
  }
  lines.push(saving ? '스냅샷 ZIP에 input.csv, rules.json, report.csv, manifest.json을 저장했습니다.'
    : '재현 결과 ZIP의 comparison.csv에서 비교 근거를 확인할 수 있습니다.');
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
  title: '보고서 스냅샷 결과 ZIP',
  requireSkill: true,
  summarize,
});
