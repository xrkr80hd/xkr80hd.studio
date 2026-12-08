import { NextResponse } from 'next/server';
import { classDay, getWalker100Db, readSettings, summarize, WALKER100_TABLE } from '../../../../lib/walker100';
import { isAdmin, sessionFrom, surveyOpen } from '../access';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Class stats for anyone in today's session (or an admin). No names or emails.
export async function GET(request) {
  if (!(await surveyOpen(request))) return NextResponse.json({ error: 'The survey is closed right now.' }, { status: 403 });
  if (!sessionFrom(request) && !isAdmin(request)) return NextResponse.json({ error: 'Scan the QR code to see the class results.', signedOut: true }, { status: 401 });
  const db = getWalker100Db();
  if (!db) return NextResponse.json({ error: 'Results are unavailable right now.' }, { status: 503 });
  const day = classDay();
  const { data, error } = await db.from(WALKER100_TABLE).select('name, answers').eq('class_day', day).limit(500);
  if (error) return NextResponse.json({ error: 'Results are not set up yet.', needsSetup: true }, { status: 503 });
  const { defaultCommission } = await readSettings(db);
  return NextResponse.json({ day, defaultCommission, ...summarize(data || [], defaultCommission) });
}
