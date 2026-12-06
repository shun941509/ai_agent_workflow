import { constants } from 'node:fs';
import { lstat, mkdir, open, opendir, realpath, rename, unlink } from 'node:fs/promises';
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { randomUUID } from 'node:crypto';
import { analyzeProject } from '../../../src/domain/local-flow/analyze';
import { classifyFlowCoverage } from '../../../src/domain/local-flow/coverage';
import { canScanDirectory, readSourceCandidates, sourceFilePriority, type SourceCandidate } from '../../../src/domain/local-flow/files';
import type { Analysis } from '../../../src/domain/local-flow/types';
import { renderReport } from './report';

const usage = '프로젝트 폴더 경로 하나와 선택 사항인 --output "<결과.html>"을 지정하세요.';
const maxDirectoryEntries = 40_000;
class InputError extends Error {}

function parseArguments(args:string[]) {
  let folder:string | undefined;
  let output:string | undefined;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--output' && !output && args[i+1] && !args[i+1].startsWith('--')) output = args[++i];
    else if (arg.startsWith('--') || folder || !arg.trim()) throw new InputError(usage);
    else folder = arg;
  }
  if (!folder) throw new InputError(usage);
  return {folder, output};
}

function isMissing(error:unknown) {
  return (error as NodeJS.ErrnoException | null)?.code === 'ENOENT';
}

function isWithin(root:string, path:string) {
  const fromRoot = relative(root,path);
  return fromRoot !== '..' && !fromRoot.startsWith('..' + sep) && !isAbsolute(fromRoot);
}

async function projectRoot(folder:string) {
  try {
    const info = await lstat(folder);
    if (info.isDirectory() && !info.isSymbolicLink()) return await realpath(folder);
  } catch { /* report an actionable error without a stack or source data */ }
  throw new InputError('읽을 수 있는 프로젝트 폴더의 실제 경로를 지정하세요. 경로에 공백이 있으면 큰따옴표로 감싸세요.');
}

// The shared reader has already budgeted exactly this many bytes. Bound the read
// even if a source file grows between directory enumeration and analysis.
async function readSnapshot(path:string, size:number) {
  if (relative(path, await realpath(path)) !== '') throw new Error('changed file location');
  const handle = await open(path, constants.O_RDONLY | (constants.O_NOFOLLOW || 0));
  try {
    const info = await handle.stat();
    if (!info.isFile() || info.size !== size) throw new Error('changed file');
    const data = Buffer.alloc(size + 1);
    let count = 0;
    while (count < data.length) {
      const {bytesRead} = await handle.read(data,count,data.length-count,count);
      if (!bytesRead) break;
      count += bytesRead;
    }
    if (count !== size) throw new Error('changed file');
    return new TextDecoder().decode(data.subarray(0,count));
  } finally { await handle.close(); }
}

async function scan(root:string) {
  const folders = [''];
  const candidates:SourceCandidate[] = [];
  let visited = 0;
  let unreadable = 0;
  while (folders.length && visited < maxDirectoryEntries) {
    const folder = folders.pop()!;
    const location = join(root,folder);
    try {
      if (relative(location, await realpath(location)) !== '') continue;
      for await (const entry of await opendir(location)) {
        if (++visited > maxDirectoryEntries) break;
        const path = folder ? folder + '/' + entry.name : entry.name;
        if (entry.isSymbolicLink()) continue;
        if (entry.isDirectory()) {
          if (canScanDirectory(path)) folders.push(path);
        } else if (entry.isFile()) {
          const priority = sourceFilePriority(path);
          if (priority === undefined) continue;
          const absolute = join(location,entry.name);
          try {
            const info = await lstat(absolute);
            if (info.isFile()) candidates.push({path, priority, size:info.size, text:() => readSnapshot(absolute,info.size)});
          } catch { unreadable++; }
        }
      }
    } catch {
      if (!folder) throw new InputError('프로젝트 폴더의 파일 목록을 읽을 수 없습니다. 폴더 접근 권한을 확인하세요.');
      unreadable++;
    }
  }
  const result = await readSourceCandidates(candidates);
  if (visited > maxDirectoryEntries || folders.length) result.warnings.push('탐색 항목 40,000개 제한에 도달했습니다. 자세히 볼 하위 폴더를 선택하세요.');
  if (unreadable) result.warnings.push('접근할 수 없는 파일 또는 폴더 ' + unreadable + '개를 건너뛰었습니다.');
  return result;
}

// Resolve the nearest existing ancestor before creating any directory. This also
// protects a source tree reached via a junction in the requested output path.
async function outputLocation(root:string, requested:string) {
  const absolute = resolve(requested);
  if (extname(absolute).toLowerCase() !== '.html') throw new InputError('결과 파일의 확장자는 .html이어야 합니다.');
  if (isWithin(root,absolute)) throw new InputError('읽기 전용 프로젝트 폴더 밖에 결과 파일을 지정하세요.');
  let ancestor = dirname(absolute);
  for (;;) {
    try {
      await lstat(ancestor);
      break;
    } catch (error) {
      if (!isMissing(error) || dirname(ancestor) === ancestor) throw error;
      ancestor = dirname(ancestor);
    }
  }
  const destination = resolve(await realpath(ancestor), relative(ancestor,absolute));
  if (isWithin(root,destination)) throw new InputError('읽기 전용 프로젝트 폴더 밖에 결과 파일을 지정하세요.');
  try {
    const existing = await lstat(destination);
    if (!existing.isFile()) throw new InputError('결과 파일은 일반 HTML 파일이어야 합니다.');
  } catch (error) { if (!isMissing(error)) throw error; }
  return destination;
}

async function writeReport(root:string, output:string, html:string) {
  const destination = await outputLocation(root,output);
  await mkdir(dirname(destination),{recursive:true});
  if (relative(dirname(destination),await realpath(dirname(destination))) !== '') throw new InputError('저장할 폴더가 변경됐습니다. 다시 시도하세요.');
  const temporary = join(dirname(destination),'.workflow-' + randomUUID() + '.tmp');
  const handle = await open(temporary,'wx',0o600);
  try {
    try { await handle.writeFile(html,'utf8'); } finally { await handle.close(); }
    await rename(temporary,destination);
  } finally {
    await unlink(temporary).catch(error => { if (!isMissing(error)) throw error; });
  }
  return destination;
}

export async function generateWorkflowReport(args:string[], directory:string) {
  const {folder,output} = parseArguments(args);
  const root = await projectRoot(folder);
  const destination = await outputLocation(root,output ?? join(directory,'output','workflow.html'));
  const {files,warnings} = await scan(root);
  let analysis:Analysis;
  try { analysis = analyzeProject(files); }
  catch { analysis = {features:[], warnings:['정적 분석을 마치지 못했습니다.']}; }
  analysis.warnings = [...warnings,...analysis.warnings];
  const coverage = classifyFlowCoverage(analysis,files);
  if (!files.length) {
    analysis.warnings.push('분석할 소스 파일이 없습니다. Agent 프로젝트의 루트 또는 소스 폴더를 선택하세요.');
  } else if (coverage === 'partial') {
    analysis.warnings.push('소스에서 확인할 수 있는 일부 실행 경로를 표시합니다.');
  } else if (coverage === 'none' && analysis.features.length) {
    analysis.warnings.push('표시된 역할·개별 기능을 잇는 프로젝트 실행 순서는 확인되지 않았습니다.');
  }
  const html = renderReport(basename(root) || root, files, analysis);
  return {coverage, output:await writeReport(root,destination,html)};
}

if (typeof require !== 'undefined' && require.main === module) {
  const args = process.argv.slice(2);
  if (args.length === 1 && ['--help','-h'].includes(args[0])) console.log(usage);
  else generateWorkflowReport(args,__dirname).then(result => {
    console.log('coverage=' + result.coverage + '\noutput=' + result.output);
  }).catch(error => {
    console.error(error instanceof InputError ? error.message : '흐름도를 생성하지 못했습니다. 프로젝트와 결과 폴더의 접근 권한을 확인하세요.');
    process.exitCode = 1;
  });
}
