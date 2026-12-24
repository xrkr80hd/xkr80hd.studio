import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '../../../../lib/supabase-admin';
import { MERRY_EVENTS } from '../../../../lib/merry-stats';
export const dynamic = 'force-dynamic';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function sameOrigin(request) {
  const origin = request.headers.get('origin');
  return !origin || origin === new URL(request.url).origin;
}
export async function POST(request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Invalid origin.' }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const { request_id, event } = body;
  if (!UUID.test(request_id || '') || !MERRY_EVENTS.includes(event)) return NextResponse.json({ error: 'Invalid event.' }, { status: 400 });
  // Where the visit came from: a site name like facebook.com, or "direct". Nothing else about the visitor is kept.
  const source = event === 'visit' ? String(body.source || 'direct').toLowerCase().replace(/[^a-z0-9.\-]/g, '').slice(0, 60) || 'direct' : null;
  const db = getSupabaseAdmin();
  if (!db) return NextResponse.json({ error: 'Tracking unavailable.' }, { status: 503 });
  const { error } = await db.from('merry_events').insert({ request_id, event, source });
  if (error && error.code !== '23505') return NextResponse.json({ error: 'Tracking unavailable.' }, { status: 503 });
  return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
}
