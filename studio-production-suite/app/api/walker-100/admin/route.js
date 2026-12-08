import { NextResponse } from 'next/server';
import { ADMIN_SESSION_COOKIE, ADMIN_SESSION_USER_COOKIE, isAdminSessionValid, isOwnerUsername } from '../../../../lib/admin-auth';
import { sameOrigin, siteOrigin } from '../../../../lib/progress';
import { getWalker100Db, normalizeEmail, readSettings, saveSettings, sendFollowups, SETTINGS_DAY, WALKER100_TABLE } from '../../../../lib/walker100';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function owner(request) {
  return isAdminSessionValid(request.cookies.get(ADMIN_SESSION_COOKIE)?.value || '')
    && isOwnerUsername(request.cookies.get(ADMIN_SESSION_USER_COOKIE)?.value || '');
}

// GET: the class days on file, how many answered, how many got the June check-in.
export async function GET(request) {
  if (!owner(request)) return NextResponse.json({ error: 'Owner only.' }, { status: 403 });
  const db = getWalker100Db();
  if (!db) return NextResponse.json({ error: 'Unavailable right now.' }, { status: 503 });
  const { data, error } = await db.from(WALKER100_TABLE).select('class_day, answers').neq('class_day', SETTINGS_DAY).limit(5000);
  if (error) return NextResponse.json({ error: 'Not set up yet.' }, { status: 503 });
  const days = {};
  for (const r of data || []) {
    const d = (days[r.class_day] ||= { day: r.class_day, count: 0, sent: 0 });
    d.count += 1;
    if (r.answers?.followupSentAt) d.sent += 1;
  }
  const settings = await readSettings(db);
  return NextResponse.json({ ...settings, days: Object.values(days).sort((x, y) => y.day.localeCompare(x.day)) });
}

// POST { action: 'settings', defaultCommission }
// POST { action: 'followup', day, only?: email } — emails each person their own answers.
// Nothing sends on its own: this only runs when Travis presses the button.
export async function POST(request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Not allowed.' }, { status: 403 });
  if (!owner(request)) return NextResponse.json({ error: 'Owner only.' }, { status: 403 });
  const db = getWalker100Db();
  if (!db) return NextResponse.json({ error: 'Unavailable right now.' }, { status: 503 });
  const body = await request.json().catch(() => ({}));

  if (body.action === 'settings') {
    try {
      await saveSettings({ defaultCommission: body.defaultCommission }, db);
      return NextResponse.json({ ok: true, ...(await readSettings(db)) });
    } catch (e) {
      return NextResponse.json({ error: e.message }, { status: 500 });
    }
  }

  if (body.action === 'followup') {
    const day = String(body.day || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day === SETTINGS_DAY) return NextResponse.json({ error: 'Pick a class day.' }, { status: 400 });
    let query = db.from(WALKER100_TABLE).select('id, class_day, email, name, answers').eq('class_day', day);
    const only = body.only ? normalizeEmail(body.only) : '';
    if (body.only && !only) return NextResponse.json({ error: 'That email does not look right.' }, { status: 400 });
    if (only) query = query.eq('email', only);
    const { data, error } = await query.limit(1000);
    if (error) return NextResponse.json({ error: 'Could not read the answers.' }, { status: 500 });
    const rows = (data || []).filter((r) => only || body.resend || !r.answers?.followupSentAt);
    if (!rows.length) return NextResponse.json({ error: only ? 'No answers from that email on that day.' : 'Everyone from that day already got it.' }, { status: 400 });
    const { defaultCommission } = await readSettings(db);
    try {
      const sent = await sendFollowups({ rows, defaultCommission, handoutUrl: `${siteOrigin(request)}/walker-100/walker-100-sales-handout.pdf` });
      const at = new Date().toISOString();
      for (const r of rows.slice(0, sent)) {
        await db.from(WALKER100_TABLE).update({ answers: { ...r.answers, followupSentAt: at } }).eq('id', r.id);
      }
      return NextResponse.json({ ok: true, sent });
    } catch (e) {
      return NextResponse.json({ error: e.message }, { status: 502 });
    }
  }

  return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
}
