import { readSkillGuide } from '../../../server/skill-guide-store';

// The guides run their own inline scripts. Skill Atlas renders its chapters in srcdoc frames.
const guidePolicy = [
  'sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox',
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  'img-src data:',
  'font-src data:',
  'frame-src about:',
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const book = await readSkillGuide(id);
  if (!book) return new Response('가이드를 찾을 수 없습니다.', { status: 404 });
  const { guide, content } = book;
  const headers = new Headers({
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': guidePolicy,
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-cache',
  });
  if (new URL(request.url).searchParams.get('download') === '1') {
    const encoded = encodeURIComponent(guide.fileName).replace(/['()*]/g, char => '%' + char.charCodeAt(0).toString(16));
    headers.set('Content-Disposition', `attachment; filename="${guide.id}.html"; filename*=UTF-8''${encoded}`);
  }
  return new Response(content, { headers });
}
