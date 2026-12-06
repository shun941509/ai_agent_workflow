import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { renderReport } from '../examples/opencode-workflow-map/src/report';
import type { Analysis } from '../src/domain/local-flow/types';

test('offline report retains evidence anchors and excerpts across a conditional return loop', () => {
  const path = 'src/team.ts';
  const label = '검토 <후속> & "게시"';
  const analysis: Analysis = {
    warnings: ['<확인>'],
    features: [{
      kind: 'agents', id: 'team', name: '역할', path, line: 3,
      nodes: [
        { id: 'draft', kind: 'agent', label: '작성', path, line: 3 },
        { id: 'review', kind: 'agent', label, path, line: 5, definition: { path, line: 2 } },
      ],
      edges: [
        { from: 'draft', to: 'review', label: '초안 완료', path, line: 3 },
        { from: 'review', to: 'draft', label: '수정 요청', optional: true, path, line: 6 },
      ],
    }],
  };
  const lines = Array.from({ length: 18 }, (_, i) => 'line ' + (i + 1));
  lines[2] = 'text = "</script><article>literal</article>"';
  lines[16] = 'unrelated-private-line';
  const html = renderReport('<내 프로젝트>', [{ path, text: lines.join('\r\n') }], analysis);
  assert.ok(!html.includes('unrelated-private-line'));
  assert.ok(!html.includes('<article>literal</article>'));
  assert.ok(html.includes('검토 &lt;후속&gt; &amp; &quot;게시&quot;'));
  assert.ok(html.includes('<title>&lt;내 프로젝트&gt;'));
  assert.ok(html.includes('<li>&lt;확인&gt;</li>'));
  assert.equal(html.match(/class="node agent"/g)?.length, 2);
  assert.equal(html.match(/class="edge optional"/g)?.length, 1);
  assert.ok(html.includes('수정 요청'));
  const data = JSON.parse(html.match(/id="report-data">([\s\S]+?)<\/script>/)![1]);
  const [draft, review] = data.features[0].nodes;
  const [send, back] = data.features[0].edges;
  assert.equal(draft.source, send.source);
  assert.deepEqual(data.excerpts[send.source], { path, line: 3, start: 1, lines: lines.slice(0, 5) });
  assert.equal(data.excerpts[back.source].line, 6);
  assert.equal(data.excerpts[review.definition].line, 2);
  const script = html.match(/<script>([\s\S]+?)<\/script>/)![1];
  const digest = createHash('sha256').update(script).digest('base64');
  assert.ok(html.includes("script-src 'sha256-" + digest + "'"));
});

test('empty report explains the result and keeps the analysis warnings', () => {
  const html = renderReport('empty', [], { features: [], warnings: ['제외된 파일'] });
  assert.ok(html.includes('확인된 흐름이 없습니다'));
  assert.ok(html.includes('제외된 파일'));
  assert.ok(!html.includes('<select'));
});
