import { createReadStream } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Parser } from 'htmlparser2';
import type { ExternalSkillGuide } from '../domain/external-skill-guides';

// These guides were published before folder discovery. Their URLs and order are public.
const publishedIds = new Map([
  ['archify-visual-guidebook.html', 'archify'],
  ['HyperFrames_Visual_Guidebook_KO.html', 'hyperframes'],
  ['Skill-Atlas-Standalone.html', 'matt-pocock'],
  ['ffmpeg-skill_초보자_시각가이드.html', 'ffmpeg'],
]);

function guideId(fileName: string) {
  const published = publishedIds.get(fileName);
  if (published) return published;
  if (/^[A-Za-z0-9_-]+\.html$/.test(fileName)) return 'file-' + fileName.slice(0, -5);
  return 'book-' + Buffer.from(fileName).toString('base64url');
}

function text(value: unknown) {
  return typeof value === 'string' ? value.trim() || undefined : undefined;
}

function sourceUrl(value: unknown) {
  const source = text(value);
  if (!source || !URL.canParse(source)) return undefined;
  const url = new URL(source);
  return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined;
}

function isMissing(error: unknown) {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

type Details = Pick<ExternalSkillGuide, 'description' | 'source' | 'useCase'> & {name?: string};

async function readSidecar(path: string): Promise<Details> {
  try {
    const raw: unknown = JSON.parse((await readFile(path, 'utf8')).replace(/^\uFEFF/, ''));
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const fields = raw as Record<string, unknown>;
    return {
      name: text(fields.name),
      description: text(fields.description),
      useCase: text(fields.useCase),
      source: sourceUrl(fields.source),
    };
  } catch (error) {
    if (error instanceof SyntaxError || isMissing(error)) return {};
    throw error;
  }
}

const headElements = new Set(['html', 'head', 'base', 'link', 'meta', 'title', 'style', 'script']);

async function readHead(path: string): Promise<Details> {
  let name: string | undefined;
  let description: string | undefined;
  let titleText: string | undefined;
  let inertDepth = 0;
  let finished = false;
  const parser = new Parser({
    onopentag(tag, attrs) {
      if (tag === 'template' || tag === 'noscript') {
        inertDepth++;
      } else if (!inertDepth) {
        if (!headElements.has(tag)) {
          finished = true;
          parser.pause();
        } else if (tag === 'title' && !name) {
          titleText = '';
        } else if (tag === 'meta' && !description && attrs.name?.trim().toLowerCase() === 'description') {
          description = text(attrs.content);
        }
      }
    },
    ontext(chunk) {
      if (titleText !== undefined) titleText += chunk;
    },
    onclosetag(tag) {
      if (tag === 'template' || tag === 'noscript') {
        inertDepth--;
      } else if (!inertDepth && tag === 'title' && titleText !== undefined) {
        name = text(titleText.replace(/\s+/g, ' '));
        titleText = undefined;
      } else if (!inertDepth && tag === 'head') {
        finished = true;
        parser.pause();
      }
    },
  });
  // Read through the head even if it contains a large inline stylesheet. Skip the guide body.
  for await (const chunk of createReadStream(path, {encoding: 'utf8'})) {
    parser.write(chunk as string);
    if (finished || (name && description)) break;
  }
  if (!finished) parser.end();
  return {name, description};
}

export async function discoverSkillGuides(directory: string): Promise<ExternalSkillGuide[]> {
  const entries = await readdir(directory, {withFileTypes: true}).catch(error => {
    if (isMissing(error)) return [];
    throw error;
  });
  const files = new Set(entries.filter(entry => entry.isFile()).map(entry => entry.name));
  const fileNames = [
    ...Array.from(publishedIds.keys()).filter(name => files.has(name)),
    ...Array.from(files).filter(name => /\.html$/i.test(name) && !publishedIds.has(name)).sort(),
  ];

  const guides: ExternalSkillGuide[] = [];
  for (const fileName of fileNames) {
    const stem = fileName.slice(0, -5);
    const sidecar = stem + '.meta.json';
    const overrides: Details = files.has(sidecar) ? await readSidecar(join(directory, sidecar)) : {};
    let defaults: Details = {};
    if (!overrides.name || !overrides.description) {
      try {
        defaults = await readHead(join(directory, fileName));
      } catch (error) {
        if (isMissing(error)) continue;
        throw error;
      }
    }
    const description = overrides.description ?? defaults.description;
    guides.push({
      id: guideId(fileName),
      fileName,
      name: overrides.name ?? defaults.name ?? (stem || fileName),
      ...(description && {description}),
      ...(overrides.useCase && {useCase: overrides.useCase}),
      ...(overrides.source && {source: overrides.source}),
    });
  }
  return guides;
}
