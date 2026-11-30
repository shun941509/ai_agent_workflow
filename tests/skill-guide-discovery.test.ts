import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, rmdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { discoverSkillGuides } from '../src/server/skill-guide-discovery';

async function fixtureFolder(
  context: TestContext,
  files: Readonly<Record<string, string>>,
  subdirectories: readonly string[] = [],
) {
  const folder = await mkdtemp(join(tmpdir(), 'skill-guide-discovery-'));
  context.after(async () => {
    await Promise.all(Object.keys(files).map(name => rm(join(folder, name), { force: true })));
    await Promise.all(subdirectories.map(name => rmdir(join(folder, name))));
    await rmdir(folder);
  });
  await Promise.all(Object.entries(files).map(([name, content]) => writeFile(join(folder, name), content)));
  await Promise.all(subdirectories.map(name => mkdir(join(folder, name))));
  return folder;
}

test('HTML alone supplies catalog names and descriptions with filename fallback', async context => {
  const folder = await fixtureFolder(context, {
    'layout.html': `<!DOCTYPE html><HTML><HEAD>
    <!-- <title>주석 속 제목</title> -->
    <template><title>템플릿 제목</title><meta name="description" content="템플릿 설명"></template>
    <script>const ignored = '<title>스크립트 제목</title>';</script>
    <META data-hint="a > b" CONTENT='일감 &quot;정리&quot; &amp; 확인' NAME=Description>
    <TITLE>  틀 &amp; 모양 &#xB3C4;  </TITLE>
    <BODY><h1>본문</h1><svg><title>그림 제목</title></svg>`,
    '초보자 안내.html': `<html><head><meta charset="utf-8"></head>
    <body><svg><title>카탈로그에 쓰지 않을 제목</title></svg>
    <meta name="description" content="본문의 설명">
    <h1>안내</h1></body></html>`,
    'draft.meta.json': '{"name":"HTML 없는 항목"}',
    'notes.txt': '<title>다른 종류의 파일</title>',
  }, ['directory.html']);

  const guides = await discoverSkillGuides(folder);
  const byFile = new Map(guides.map(guide => [guide.fileName, guide]));
  assert.equal(guides.length, 2);
  assert.equal(byFile.get('layout.html')?.name, '틀 & 모양 도');
  assert.equal(byFile.get('layout.html')?.description, '일감 "정리" & 확인');
  assert.equal(byFile.get('초보자 안내.html')?.name, '초보자 안내');
  assert.equal(byFile.get('초보자 안내.html')?.description, undefined);
});

test('optional JSON overrides only supplied fields and ignores malformed values', async context => {
  const html = '<head><title>HTML 기본 이름</title><meta name=description content="기본 설명"></head>';
  const folder = await fixtureFolder(context, {
    'outline.v2.html': html,
    'outline.v2.meta.json': JSON.stringify({
      name: '  추천 목록 이름  ',
      description: '언제 쓰는지와 결과물',
      useCase: '코드 탐색',
      source: 'https://example.com/project',
    }),
    'partial.html': html,
    'partial.meta.json': JSON.stringify({ name: '다른 이름', source: 'javascript:void(0)', description: 37 }),
    'broken.html': html,
    'broken.meta.json': '{',
  });
  const guides = await discoverSkillGuides(folder);
  const byFile = new Map(guides.map(({id, fileName, ...details}) => [fileName, details]));
  assert.deepEqual(byFile.get('outline.v2.html'), {
    name: '추천 목록 이름',
    description: '언제 쓰는지와 결과물',
    useCase: '코드 탐색',
    source: 'https://example.com/project',
  });
  assert.equal(byFile.get('partial.html')?.name, '다른 이름');
  assert.equal(byFile.get('partial.html')?.description, '기본 설명');
  assert.equal(byFile.get('partial.html')?.source, undefined);
  assert.equal(byFile.get('broken.html')?.name, 'HTML 기본 이름');
  assert.equal(byFile.get('broken.html')?.description, '기본 설명');
});

test('file names produce stable, distinct routes and preserve the reserved Archify route', async context => {
  const html = '<title>같은 제목</title>';
  const folder = await fixtureFolder(context, {
    'archify-visual-guidebook.html': html,
    'archify.html': html,
    'Quick Start.html': html,
    'Quick-Start.html': html,
    '가이드 #1%.html': html,
  });
  const guides = await discoverSkillGuides(folder);
  const ids = guides.map(guide => guide.id);
  assert.equal(guides.length, 5);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual((await discoverSkillGuides(folder)).map(guide => guide.id), ids);
  for (const id of ids) {
    assert.notEqual(id, '');
    assert.equal(new URL('/skill-books/' + id, 'http://localhost').pathname, '/skill-books/' + id);
    assert.equal(encodeURIComponent(id), id);
  }
  assert.equal(guides.find(guide => guide.fileName === 'archify-visual-guidebook.html')?.id, 'archify');
  await rm(join(folder, 'Quick Start.html'));
  await rm(join(folder, 'archify-visual-guidebook.html'));
  assert.deepEqual(
    (await discoverSkillGuides(folder)).map(({id, fileName}) => [id, fileName]),
    guides.filter(guide => !['Quick Start.html', 'archify-visual-guidebook.html'].includes(guide.fileName))
      .map(({id, fileName}) => [id, fileName]),
  );
});

test('each scan observes added files, edited descriptions, and removed guides', async context => {
  const folder = await fixtureFolder(context, { 'original.html': '<title>기존 안내</title>' });
  const added = join(folder, 'added.html');
  const metadata = join(folder, 'added.meta.json');
  try {
    assert.equal((await discoverSkillGuides(folder)).length, 1);
    await writeFile(added, '<title>추가한 안내</title>');
    const firstScan = (await discoverSkillGuides(folder)).find(guide => guide.fileName === 'added.html');
    assert.ok(firstScan);
    assert.equal(firstScan.name, '추가한 안내');
    assert.equal(firstScan.description, undefined);

    await writeFile(metadata, JSON.stringify({ description: '새 추천 설명' }));
    const updated = (await discoverSkillGuides(folder)).find(guide => guide.fileName === 'added.html');
    assert.ok(updated);
    assert.equal(updated.id, firstScan.id);
    assert.equal(updated.description, '새 추천 설명');

    await rm(added);
    assert.deepEqual((await discoverSkillGuides(folder)).map(guide => guide.fileName), ['original.html']);
  } finally {
    await Promise.all([rm(added, { force: true }), rm(metadata, { force: true })]);
  }
});

test('existing guide addresses and order are preserved', async () => {
  const guides = await discoverSkillGuides(join('docs', 'skill-books'));
  assert.deepEqual(guides.slice(0, 4).map(({id, fileName}) => [id, fileName]), [
    ['archify', 'archify-visual-guidebook.html'],
    ['hyperframes', 'HyperFrames_Visual_Guidebook_KO.html'],
    ['matt-pocock', 'Skill-Atlas-Standalone.html'],
    ['ffmpeg', 'ffmpeg-skill_초보자_시각가이드.html'],
  ]);
});
