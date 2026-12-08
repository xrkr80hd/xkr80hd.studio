import { NextResponse } from 'next/server';
import { siteOrigin } from '../../../../lib/progress';
import { buildCopy, classDay, getWalker100Db, readSettings, WALKER100_TABLE } from '../../../../lib/walker100';
import { sessionFrom } from '../access';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// GET: your own saved answers for today. ?download=1 returns a file to keep.
export async function GET(request) {
  const session = sessionFrom(request);
  if (!session) return NextResponse.json({ error: 'Your session ended. Scan the QR code again.', signedOut: true }, { status: 401 });
  const db = getWalker100Db();
  if (!db) return NextResponse.json({ error: 'Unavailable right now.' }, { status: 503 });
  const { data, error } = await db.from(WALKER100_TABLE).select('name, answers').eq('class_day', classDay()).eq('email', session.email).maybeSingle();
  if (error) return NextResponse.json({ error: 'Not set up yet.' }, { status: 503 });
  const url = new URL(request.url);
  if (url.searchParams.get('download') !== '1') return NextResponse.json({ answers: data?.answers || null });
  if (!data) return NextResponse.json({ error: 'Submit the survey first.' }, { status: 404 });
  const { defaultCommission } = await readSettings(db);
  const { html } = buildCopy({ name: data.name, answers: data.answers, defaultCommission, handoutUrl: `${siteOrigin(request)}/walker-100/walker-100-sales-handout.pdf` });
  const page = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>My Walker 100 answers</title></head><body style="margin:24px">${html}</body></html>`;
  return new NextResponse(page, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Disposition': `attachment; filename="walker-100-my-answers-${classDay()}.html"`,
      'Cache-Control': 'no-store',
    },
  });
}
