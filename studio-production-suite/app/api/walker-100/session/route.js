import { NextResponse } from 'next/server';
import { sameOrigin } from '../../../../lib/progress';
import { gateReady, makeSession, normalizeEmail, SESSION_SECONDS, validQrKey, WALKER100_COOKIE } from '../../../../lib/walker100';
import { sessionFrom, surveyOpen } from '../access';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const session = sessionFrom(request);
  if (!session) return NextResponse.json({ signedIn: false });
  return NextResponse.json({ signedIn: true, ...session });
}

// Scan the QR, enter an email: a 3-hour session starts. No password, no account.
export async function POST(request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Not allowed.' }, { status: 403 });
  if (!(await surveyOpen(request))) return NextResponse.json({ error: 'The survey is closed right now.' }, { status: 403 });
  if (!gateReady()) return NextResponse.json({ error: 'The survey is not set up yet.' }, { status: 503 });
  const raw = await request.json().catch(() => ({}));
  if (!validQrKey(raw.k)) return NextResponse.json({ error: 'Scan the QR code in the room to get in.' }, { status: 403 });
  const email = normalizeEmail(raw.email);
  const name = String(raw.name || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!email || !name) return NextResponse.json({ error: 'Add your name and a working email.' }, { status: 400 });
  const response = NextResponse.json({ ok: true, email, name });
  response.cookies.set(WALKER100_COOKIE, makeSession({ email, name }), {
    httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: SESSION_SECONDS,
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(WALKER100_COOKIE, '', { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 0 });
  return response;
}
