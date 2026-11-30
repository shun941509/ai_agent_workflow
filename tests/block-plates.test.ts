import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { palette } from '../src/domain/catalog';
import { basicPlates } from '../src/ui/guide/block-plates-basic';
import { advancedPlates } from '../src/ui/guide/block-plates-advanced';
import photos from '../src/ui/guide/block-photos.json';

test('편집기 32종마다 설정 절차와 고유한 예제 흐름도가 있다', () => {
  const plates = {...basicPlates, ...advancedPlates};
  assert.deepEqual(Object.keys(plates).sort(), palette.map(item => item.type).sort());
  const drawings = new Set<string>();
  for (const [id, plate] of Object.entries(plates)) {
    assert.ok(plate.purpose && plate.note && plate.steps.length >= 2, id);
    assert.equal(new Set(plate.diagram.nodes).size, 4, id);
    assert.ok(plate.diagram.title && plate.diagram.nodes.every(label => label.trim()), id);
    drawings.add(plate.diagram.nodes.join('|'));
  }
  assert.equal(drawings.size, palette.length);
});

test('모든 블록 속성 화면과 팀 내부 캔버스에는 각각 실제 WebP 파일과 화면 안의 표시가 있다', () => {
  assert.deepEqual(Object.keys(photos).sort(), [...palette.map(item => item.type), 'agent.team.inner'].sort());
  const distinctPictures = new Set<string>();
  for (const [id, photo] of Object.entries(photos)) {
    const file = readFileSync(new URL('../public/guide/blocks/' + id + '.webp', import.meta.url));
    assert.equal(file.toString('ascii', 0, 4), 'RIFF', id);
    assert.equal(file.toString('ascii', 8, 12), 'WEBP', id);
    assert.ok(photo.width > 0 && photo.height > 0 && photo.marks.length > 0, id);
    for (const {x,y,label} of photo.marks) {
      assert.ok(x > 0 && x < 100 && y > 0 && y < 100 && label.trim(), id);
    }
    distinctPictures.add(createHash('sha256').update(file).digest('hex'));
  }
  assert.equal(distinctPictures.size, palette.length + 1);
});
