import { getSupabaseAdmin } from './supabase-admin';

export const MERRY_EVENTS = ['visit', 'play', 'download', 'video_play'];

// Same as supabase/migrations/20261224060000_merry_events.sql
export const MERRY_SETUP_SQL = `-- Merry Chrih-Muss counters: page visits, track plays, downloads, video plays.
create table if not exists public.merry_events (
  request_id uuid primary key,
  event text not null check (event in ('visit', 'play', 'download', 'video_play')),
  source text,
  created_at timestamptz not null default now()
);
create index if not exists merry_events_event_created on public.merry_events (event, created_at);
alter table public.merry_events enable row level security;
revoke all on public.merry_events from anon, authenticated;
grant select, insert on public.merry_events to service_role;`;
export function merrySetupSql() { return MERRY_SETUP_SQL; }

// Midnight today in Central time, as an ISO string.
function centralMidnight() {
  const now = new Date();
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false }).formatToParts(now).map(p => [p.type, p.value]));
  const offsetHours = (now.getUTCHours() - (Number(parts.hour) % 24) + 24) % 24;
  return new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), offsetHours)).toISOString();
}

// Returns { ready, totals, today, sources } or { ready: false } when the table is missing.
export async function getMerryStats() {
  const db = getSupabaseAdmin();
  if (!db) return { ready: false, reason: 'storage' };
  const since = centralMidnight();
  const count = async (event, from) => {
    let q = db.from('merry_events').select('request_id', { count: 'exact', head: true }).eq('event', event);
    if (from) q = q.gte('created_at', from);
    const { count: n, error } = await q;
    if (error) throw error;
    return n || 0;
  };
  try {
    const totals = {}, today = {};
    await Promise.all(MERRY_EVENTS.map(async (e) => { totals[e] = await count(e); today[e] = await count(e, since); }));
    const { data, error } = await db.from('merry_events').select('source').eq('event', 'visit').order('created_at', { ascending: false }).limit(5000);
    if (error) throw error;
    const tally = {};
    for (const row of data || []) { const s = row.source || 'direct'; tally[s] = (tally[s] || 0) + 1; }
    const sources = Object.entries(tally).sort((a, b) => b[1] - a[1]).slice(0, 8);
    return { ready: true, totals, today, sources };
  } catch {
    return { ready: false, reason: 'table' };
  }
}
