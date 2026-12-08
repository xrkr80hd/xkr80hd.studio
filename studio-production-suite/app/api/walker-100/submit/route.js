import { NextResponse } from 'next/server';
import { sameOrigin, siteOrigin } from '../../../../lib/progress';
import { classDay, cleanAnswers, getWalker100Db, readSettings, sendCopyEmail, WALKER100_TABLE } from '../../../../lib/walker100';
import { sessionFrom, surveyOpen } from '../access';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Not allowed.' }, { status: 403 });
  if (!(await surveyOpen(request))) return NextResponse.json({ error: 'The survey is closed right now.' }, { status: 403 });
  const session = sessionFrom(request);
  if (!session) return NextResponse.json({ error: 'Your session ended. Scan the QR code again.', signedOut: true }, { status: 401 });
  const raw = await request.json().catch(() => ({}));
  const answers = cleanAnswers(raw.answers);
  if (!answers.word) return NextResponse.json({ error: 'Pick your word for 2027.' }, { status: 400 });
  const db = getWalker100Db();
  if (!db) return NextResponse.json({ error: 'Saving is unavailable right now.' }, { status: 503 });
  const { email, name } = session;
  const { error } = await db
    .from(WALKER100_TABLE)
    .upsert({ class_day: classDay(), email, name, answers, updated_at: new Date().toISOString() }, { onConflict: 'class_day,email' });
  if (error) return NextResponse.json({ error: 'Saving is not set up yet. Ask Travis to run the Walker 100 SQL.' }, { status: 503 });
  let emailed = false;
  if (raw.emailCopy !== false) {
    try {
      const { defaultCommission } = await readSettings(db);
      await sendCopyEmail({ to: email, name, answers, defaultCommission, handoutUrl: `${siteOrigin(request)}/walker-100/walker-100-sales-handout.pdf` });
      emailed = true;
    } catch {
      emailed = false;
    }
  }
  return NextResponse.json({ ok: true, emailed, answers });
}
