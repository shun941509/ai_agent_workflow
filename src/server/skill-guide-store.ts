import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { ExternalSkillGuide } from '../domain/external-skill-guides';
import { discoverSkillGuides } from './skill-guide-discovery.ts';

export const skillGuideSnapshotPath = 'server/skill-books';

function guideDirectory() {
  return process.env.NODE_ENV === 'production'
    ? join(process.cwd(), process.env.STUDIO_NEXT_DIR || '.next', skillGuideSnapshotPath)
    : join(process.cwd(), 'docs', 'skill-books');
}

export async function listSkillGuides(): Promise<ExternalSkillGuide[]> {
  const directory = guideDirectory();
  if (process.env.NODE_ENV !== 'production') return discoverSkillGuides(directory);
  const catalog = await readFile(join(directory, 'catalog.json'), 'utf8');
  return JSON.parse(catalog) as ExternalSkillGuide[];
}

export async function readSkillGuide(id: string) {
  const guide = (await listSkillGuides()).find(item => item.id === id);
  if (!guide) return undefined;
  try {
    const content = await readFile(join(guideDirectory(), guide.fileName));
    return { guide, content };
  } catch (error) {
    // A locally discovered file may be removed between the listing and this read.
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
}
