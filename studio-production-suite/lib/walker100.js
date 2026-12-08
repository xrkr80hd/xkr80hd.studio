import { createHmac, timingSafeEqual } from 'crypto';
import { getPageVisibility, getPageVisibilityDb } from './page-visibility';

export const WALKER100_TABLE = 'walker100_responses';
export const WALKER100_PAGE_KEY = 'walker-100';
export const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
// Smallest class size before the room's combined income goal is shown,
// so no one person's number can be worked out from the total.
export const MIN_FOR_GROUP_TOTAL = 5;

export const WALKER100_SQL = `create table if not exists public.${WALKER100_TABLE} (
  id bigint generated always as identity primary key,
  class_day date not null,
  email text not null,
  name text not null,
  answers jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (class_day, email)
);
alter table public.${WALKER100_TABLE} enable row level security;
revoke all on public.${WALKER100_TABLE} from anon, authenticated;
grant select, insert, update, delete on public.${WALKER100_TABLE} to service_role;`;

export function getWalker100Db() {
  return getPageVisibilityDb();
}

export async function walker100Enabled() {
  const { enabled } = await getPageVisibility();
  return enabled[WALKER100_PAGE_KEY] !== false;
}

// The class day in Central time, as YYYY-MM-DD.
export function classDay(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

const text = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const money = (v) => {
  const n = parseFloat(String(v ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) && n >= 0 && n < 1e9 ? Math.round(n * 100) / 100 : null;
};

export function normalizeEmail(v) {
  const email = text(v, 200).toLowerCase();
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? email : '';
}

export function cleanAnswers(raw = {}) {
  const word = text(raw.word, 24).split(' ')[0] || '';
  return {
    word,
    why: text(raw.why, 600),
    notice: text(raw.notice, 600),
    expensive: [0, 1, 2].map((i) => text(raw.expensive?.[i], 80)),
    goal: money(raw.goal),
    months: MONTHS.map((_, i) => money(raw.months?.[i])),
    projection: money(raw.projection),
    mtdTarget: money(raw.mtdTarget),
    ytdActual: money(raw.ytdActual),
  };
}

const usd = (n) => (n == null ? '—' : `$${Math.round(n).toLocaleString('en-US')}`);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function buildCopy({ name, answers, handoutUrl }) {
  const a = answers;
  const gap = a.mtdTarget != null && a.ytdActual != null ? Math.max(0, a.mtdTarget - a.ytdActual) : null;
  const monthly = a.goal != null ? a.goal / 12 : null;
  const lines = [
    `WALKER 100 — Sales meeting handout`,
    `${name}`,
    '',
    `My word for 2027: ${a.word}`,
    `Why: ${a.why || '—'}`,
    `What someone will notice: ${a.notice || '—'}`,
    '',
    'Three most expensive things in sales:',
    ...a.expensive.map((x, i) => `${i + 1}. ${x || '—'}`),
    '',
    'Income Justification Audit',
    `2027 annual income goal: ${usd(a.goal)}`,
    `Monthly target: ${usd(monthly)}`,
    ...MONTHS.map((m, i) => `${m}: ${usd(a.months[i])}`),
    '',
    `6-month projection: ${usd(a.projection)}`,
    `Month-to-date target: ${usd(a.mtdTarget)}`,
    `Year-to-date actual: ${usd(a.ytdActual)}`,
    `Wasted time (income gap): ${usd(gap)}`,
    '',
    `Handout: ${handoutUrl}`,
  ];
  const row = (k, v) => `<tr><td style="padding:6px 10px;background:#efefef;font-size:12px;font-weight:bold;letter-spacing:1px">${esc(k)}</td><td style="padding:6px 10px;text-align:right">${esc(v)}</td></tr>`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;color:#000;max-width:560px">
<p style="display:inline-block;background:#000;color:#fff;font-size:11px;font-weight:bold;letter-spacing:3px;padding:4px 10px;margin:0 0 16px">WALKER 100</p>
<h1 style="font-size:28px;line-height:1.1;margin:0 0 6px">Your sales meeting answers</h1>
<p style="margin:0 0 18px;color:#555">${esc(name)}</p>
<p style="font-size:12px;font-weight:bold;letter-spacing:1px;margin:0">MY WORD FOR 2027</p>
<p style="font-size:36px;font-weight:bold;margin:0 0 10px">${esc(a.word)}</p>
<p style="margin:0 0 6px"><b>Why:</b> ${esc(a.why || '—')}</p>
<p style="margin:0 0 18px"><b>What someone will notice:</b> ${esc(a.notice || '—')}</p>
<p style="font-size:12px;font-weight:bold;letter-spacing:1px;margin:0 0 6px">THREE MOST EXPENSIVE THINGS IN SALES</p>
<ol style="margin:0 0 18px;padding-left:22px">${a.expensive.map((x) => `<li>${esc(x || '—')}</li>`).join('')}</ol>
<p style="font-size:12px;font-weight:bold;letter-spacing:1px;margin:0 0 6px">THE INCOME JUSTIFICATION AUDIT</p>
<table style="border-collapse:separate;border-spacing:0 3px;width:100%">${row('2027 ANNUAL GOAL', usd(a.goal))}${row('MONTHLY TARGET', usd(monthly))}${MONTHS.map((m, i) => row(m, usd(a.months[i]))).join('')}${row('6-MONTH PROJECTION', usd(a.projection))}${row('MONTH-TO-DATE TARGET', usd(a.mtdTarget))}${row('YEAR-TO-DATE ACTUAL', usd(a.ytdActual))}${row('WASTED TIME (INCOME GAP)', usd(gap))}</table>
<p style="margin:20px 0"><a href="${esc(handoutUrl)}" style="display:inline-block;background:#000;color:#fff;font-weight:bold;text-decoration:none;padding:12px 20px;border-radius:4px">Download the handout</a></p>
<p style="font-size:13px;color:#555">“The highest level of selling is earning someone’s trust and giving them every reason to be glad they gave their business to you.” — Cortez Lilly</p>
</div>`;
  return { html, text: lines.join('\n') };
}

export async function sendCopyEmail({ to, name, answers, handoutUrl }) {
  if (!process.env.RESEND_API_KEY || !process.env.PROGRESS_EMAIL_FROM) throw new Error('Email is not set up.');
  const { html, text } = buildCopy({ name, answers, handoutUrl });
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.PROGRESS_EMAIL_FROM, to: [to], subject: 'Your Walker 100 answers', html, text }),
  });
  if (!response.ok) throw new Error('Email could not be sent.');
}

const norm = (s) => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();

// Class readout: words and "most expensive things" only. No names, no emails,
// and income only as one combined total once the room is big enough.
export function summarize(rows) {
  const words = {};
  const things = {};
  let goalSum = 0;
  let goalCount = 0;
  for (const r of rows) {
    const a = r.answers || {};
    const w = norm(a.word);
    if (w) words[w] = (words[w] || 0) + 1;
    for (const x of a.expensive || []) {
      const k = norm(x);
      if (k) things[k] = (things[k] || 0) + 1;
    }
    if (typeof a.goal === 'number' && a.goal > 0) { goalSum += a.goal; goalCount += 1; }
  }
  const sort = (o) => Object.entries(o).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).map(([label, count]) => ({ label, count }));
  return {
    count: rows.length,
    words: sort(words).slice(0, 40),
    things: sort(things).slice(0, 8),
    roomGoal: goalCount >= MIN_FOR_GROUP_TOTAL ? Math.round(goalSum) : null,
    minForRoomGoal: MIN_FOR_GROUP_TOTAL,
  };
}

// ---- QR gate and 3-hour sessions ----
// The QR code carries WALKER100_QR_KEY (a Vercel env var, never in the repo).
// Entering an email with a valid key starts a signed 3-hour session cookie.

export const WALKER100_COOKIE = 'w100_session';
export const SESSION_SECONDS = 3 * 60 * 60;

function qrKey() {
  return process.env.WALKER100_QR_KEY || '';
}

export function gateReady() {
  return qrKey().length >= 16;
}

export function validQrKey(value) {
  const key = qrKey();
  const given = String(value || '');
  if (!key || given.length !== key.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(key));
}

function sign(body) {
  return createHmac('sha256', `walker100-session-v1:${qrKey()}`).update(body).digest('base64url');
}

export function makeSession({ email, name }, now = Date.now()) {
  const body = Buffer.from(JSON.stringify({ e: email, n: name, x: now + SESSION_SECONDS * 1000 })).toString('base64url');
  return `${body}.${sign(body)}`;
}

export function readSession(token, now = Date.now()) {
  if (!gateReady() || !token) return null;
  const [body, sig] = String(token).split('.');
  if (!body || !sig) return null;
  const expected = Buffer.from(sign(body));
  const got = Buffer.from(sig);
  if (expected.length !== got.length || !timingSafeEqual(expected, got)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!p.e || !p.x || p.x < now) return null;
    return { email: p.e, name: p.n || '', expiresAt: p.x };
  } catch {
    return null;
  }
}
