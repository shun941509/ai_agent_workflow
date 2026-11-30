import {bookingMemoExampleHtml} from '../../../domain/booking-memo-example';
import {StudioError} from '../../../server/errors';
import {readJsonBody} from '../../../server/request-json';

export function GET() {
  return new Response(bookingMemoExampleHtml, {headers:{'Content-Type':'text/html; charset=utf-8'}});
}

// A same-origin practice receiver acknowledges the memo that reached it, without storing it.
export async function POST(request:Request) {
  try {
    const body = await readJsonBody(request, 128);
    if (typeof body?.memo !== 'string') return new Response(null, {status:400});
    return Response.json({saved:body.memo}, {headers:{'Cache-Control':'no-store'}});
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof StudioError) {
      return new Response(null, {status:error instanceof StudioError ? error.status : 400});
    }
    throw error;
  }
}
