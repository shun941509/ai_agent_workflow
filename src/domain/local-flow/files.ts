import type { SourceFile } from './types';

const excludedFolders = new Set(['node_modules', 'vendor', 'dist', 'build', 'coverage',
  '__pycache__', 'venv', 'site-packages', 'out', 'bower_components', 'target', 'obj', 'pods']);
const sourceExtension = /\.(?:py|[cm]?[jt]sx?)$/i;
const generatedSource = /(?:\.min\.[cm]?js|\.d\.[cm]?ts)$/i;
const allowedHidden = /^(?:\.github\/agents\/[^/]+\.agent\.md|\.codex\/agents\/[^/]+\.toml|\.claude\/agents\/[^/]+\.md|\.opencode\/agents?\/[^/]+\.md)$/i;
const allowedHiddenDirectory = /^(?:\.github(?:\/agents)?|\.codex(?:\/agents)?|\.claude(?:\/agents)?|\.opencode(?:\/agents?)?)$/i;
const fileLimit = 800;
const fileBytes = 512 * 1024;
const totalBytes = 12 * 1024 * 1024;

export function isCodeFile(path: string) {
  return sourceExtension.test(path) && !generatedSource.test(path);
}

// Only recognized agent files are read from hidden tool folders. The rest of the project stays outside the viewer.
function agentFilePriority(path: string): number | undefined {
  if (/(?:^|\/)AGENTS\.md$/i.test(path)) return 0;
  if (/(?:^|\/)(?:workflow|agents)\/[^/]+\.md$/i.test(path)) return 1;
  if (/(?:^|\/)\.codex\/agents\/[^/]+\.toml$/i.test(path)) return 1;
  if (/(?:^|\/)\.opencode\/agent\/[^/]+\.md$/i.test(path)) return 1;
  if (/(?:^|\/)agents\.ya?ml$/i.test(path)) return 1;
}

function allowedPath(path:string, hidden:RegExp):boolean {
  const parts = path.split('/');
  return parts.every((part,i) => part && !excludedFolders.has(part.toLowerCase()) &&
    (!part.startsWith('.') || hidden.test(parts.slice(i).join('/'))));
}

export function canScanDirectory(path:string):boolean {
  return allowedPath(path, allowedHiddenDirectory);
}

export function sourceFilePriority(path:string):number|undefined {
  if (!allowedPath(path, allowedHidden)) return;
  const priority = agentFilePriority(path);
  if (priority !== undefined) return priority;
  if (isCodeFile(path)) return 2;
}

export interface SourceCandidate {
  path:string;
  priority:number;
  size:number;
  text:() => Promise<string>;
}

export async function readSourceCandidates(candidates:SourceCandidate[]):Promise<{files:SourceFile[]; warnings:string[]}> {
  candidates.sort((a, b) => a.priority - b.priority || a.path.localeCompare(b.path));
  const files: SourceFile[] = [];
  const warnings: string[] = [];
  let bytes = 0;
  let omitted = 0;
  let unreadable = 0;
  for (const candidate of candidates) {
    if (candidate.size > fileBytes || bytes + candidate.size > totalBytes || files.length >= fileLimit) {
      omitted++;
      continue;
    }
    try {
      const text = await candidate.text();
      if (text.includes('\0')) { unreadable++; continue; }
      files.push({path:candidate.path, text});
      bytes += candidate.size;
    } catch { unreadable++; }
  }
  if (omitted) warnings.push(`크기 제한으로 소스 파일 ${omitted}개를 건너뛰었습니다. 하위 폴더를 선택하면 더 자세히 볼 수 있습니다. (파일당 512 KiB, 전체 12 MiB, 최대 800개)`);
  if (unreadable) warnings.push(`텍스트로 읽을 수 없는 파일 ${unreadable}개를 건너뛰었습니다.`);
  return {files, warnings};
}

export function readLocalFolder(selection: File[]):Promise<{files:SourceFile[]; warnings:string[]}> {
  const candidates:SourceCandidate[] = [];
  for (const file of selection) {
    // Directory inputs include the selected root; anchors start below it.
    const parts = (file.webkitRelativePath || file.name).replaceAll('\\', '/').split('/');
    if (parts.length > 1) parts.shift();
    const path = parts.join('/');
    const priority = sourceFilePriority(path);
    if (priority !== undefined) candidates.push({path, size:file.size, priority, text:() => file.text()});
  }
  return readSourceCandidates(candidates);
}
