'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import s from '../app/walker-100/walker100.module.css';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const HANDOUT = '/walker-100/walker-100-sales-handout.pdf';
const EMPTY = { word: '', why: '', notice: '', expensive: ['', '', ''], goal: '', months: Array(12).fill(''), projection: '', mtdTarget: '', ytdActual: '' };

// Room for a "what this means" teaching section on the results screen.
// Each entry: { title, body }. Empty for now, so nothing shows.
const INSIGHTS = [];

const money = (v) => {
  const n = parseFloat(String(v ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) ? n : 0;
};
const usd = (n) => `$${Math.round(n).toLocaleString('en-US')}`;
const cap = (x) => String(x).replace(/\b\w/g, (c) => c.toUpperCase());
const draftKey = (email) => `w100-draft:${email}`;
const fromSaved = (a) => (a ? {
  ...EMPTY,
  ...a,
  goal: a.goal ?? '',
  projection: a.projection ?? '',
  mtdTarget: a.mtdTarget ?? '',
  ytdActual: a.ytdActual ?? '',
  months: (a.months || []).map((m) => m ?? '').concat(Array(12).fill('')).slice(0, 12),
  expensive: (a.expensive || []).concat(['', '', '']).slice(0, 3),
} : EMPTY);

function Money({ id, label, value, onChange }) {
  return (
    <div className={s.f}>
      <label className={s.lab} htmlFor={id}>{label}</label>
      <div className={s.money}><input id={id} inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} /></div>
    </div>
  );
}

export default function Walker100Survey({ fontClass, offPreview, ready, session: initialSession, qrKey, startOnResults }) {
  const [session, setSession] = useState(initialSession);
  const [view, setView] = useState(startOnResults ? 'results' : initialSession ? 'survey' : qrKey ? 'signin' : 'gate');
  const [step, setStep] = useState(0);
  const [a, setA] = useState(EMPTY);
  const [form, setForm] = useState({ email: '', name: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [emailed, setEmailed] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [res, setRes] = useState(null);

  const set = (k, v) => setA((p) => ({ ...p, [k]: v }));
  const setIdx = (k, i, v) => setA((p) => ({ ...p, [k]: p[k].map((x, j) => (j === i ? v : x)) }));

  const signedOut = useCallback(() => {
    setSession(null);
    setView(qrKey ? 'signin' : 'gate');
    setErr('Your 3-hour session ended. Scan the QR code again.');
  }, [qrKey]);

  // Keep the QR key out of the address bar once the page has it.
  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('k=')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.hash);
    }
  }, []);

  // Load saved answers (or a local draft) once signed in.
  useEffect(() => {
    if (!session) return;
    let gone = false;
    (async () => {
      try {
        const r = await fetch('/api/walker-100/mine', { cache: 'no-store' });
        const j = await r.json();
        if (r.status === 401) return signedOut();
        if (!gone && j.answers) { setA(fromSaved(j.answers)); setSubmitted(true); setView((v) => (v === 'survey' ? 'done' : v)); return; }
      } catch { /* fall back to draft */ }
      try {
        const d = JSON.parse(localStorage.getItem(draftKey(session.email)) || 'null');
        if (!gone && d) setA(fromSaved(d));
      } catch { /* no storage */ }
    })();
    return () => { gone = true; };
  }, [session, signedOut]);

  useEffect(() => {
    if (!session) return;
    try { localStorage.setItem(draftKey(session.email), JSON.stringify(a)); } catch { /* no storage */ }
  }, [a, session]);

  // End the session on the clock, even if the page stays open.
  useEffect(() => {
    if (!session?.expiresAt) return undefined;
    const t = setTimeout(signedOut, Math.max(0, session.expiresAt - Date.now()));
    return () => clearTimeout(t);
  }, [session, signedOut]);

  const loadResults = useCallback(async () => {
    setErr('');
    try {
      const r = await fetch('/api/walker-100/results', { cache: 'no-store' });
      const j = await r.json();
      if (r.status === 401) return signedOut();
      if (!r.ok) { setErr(j.error || 'Results are unavailable right now.'); return; }
      setRes(j);
    } catch { setErr('Results are unavailable right now.'); }
  }, [signedOut]);

  useEffect(() => {
    if (view !== 'results') return undefined;
    loadResults();
    const t = setInterval(loadResults, 15000);
    return () => clearInterval(t);
  }, [view, loadResults]);

  async function signIn(e) {
    e.preventDefault();
    setErr(''); setBusy(true);
    try {
      const r = await fetch('/api/walker-100/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, k: qrKey }) });
      const j = await r.json();
      if (!r.ok) { setErr(j.error || 'Could not sign in.'); return; }
      const me = await fetch('/api/walker-100/session', { cache: 'no-store' }).then((x) => x.json());
      setSession(me.signedIn ? me : { email: j.email, name: j.name, expiresAt: Date.now() + 3 * 3600 * 1000 });
      setStep(0); setView('survey');
    } catch { setErr('Could not sign in. Check your connection.'); } finally { setBusy(false); }
  }

  async function submit() {
    setErr(''); setBusy(true);
    try {
      const r = await fetch('/api/walker-100/submit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ answers: a }) });
      const j = await r.json();
      if (r.status === 401) return signedOut();
      if (!r.ok) { setErr(j.error || 'Could not submit.'); return; }
      setEmailed(j.emailed); setSubmitted(true); setView('done');
    } catch { setErr('Could not submit. Check your connection.'); } finally { setBusy(false); }
  }

  function next() {
    setErr('');
    if (step === 0 && !/^\S+$/.test(a.word.trim())) return setErr('Pick one word.');
    if (step === 1 && a.expensive.some((x) => !x.trim())) return setErr('Name all three.');
    if (step < 4) return setStep(step + 1);
    return submit();
  }

  const monthly = money(a.goal) / 12;
  const gap = Math.max(0, money(a.mtdTarget) - money(a.ytdActual));
  const until = session?.expiresAt ? new Date(session.expiresAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '';
  const first = (session?.name || '').split(' ')[0];
  const page = { gate: '01', signin: '01', survey: `0${step + 2}`, done: '06', results: '06' }[view];
  const wordMax = res?.words?.[0]?.count || 1;
  const thingMax = res?.things?.[0]?.count || 1;
  const myWordCount = useMemo(() => {
    const w = a.word.trim().toLowerCase();
    return res?.words?.find((x) => x.label === w)?.count || 0;
  }, [res, a.word]);

  return (
    <div className={`${s.root} ${fontClass}`}>
      <div className={s.wrap}>
        <div className={s.top}>
          <span className={s.tag}>WALKER 100</span><span className={s.rule} />
          {session && view !== 'results' ? <button type="button" className={s.link} onClick={() => setView('results')}>Class results</button> : null}
        </div>
        {offPreview ? <p className={s.off}>This page is OFF. Only you can see it because you are signed in. <a href="/admin?open=pages#page-switches">Turn it on</a></p> : null}

        <div className={s.main}>
          {view === 'gate' || view === 'signin' ? (
            <div className={`${s.hero} ${s.card}`}>
              <div>
                <p className={s.big}>IS BUSINESS BETTER BECAUSE OF YOU?</p>
                <div className={s.bar} /><p className={s.lab}>CORTEZ LILLY</p>
                <p className={s.note}>One Family | One Dealer | One Century</p>
                {view === 'gate' ? (
                  <div className={s.f} style={{ marginTop: 18 }}>
                    <p className={s.lab}>SCAN TO JOIN</p>
                    <p style={{ margin: 0 }}>{ready ? 'Scan the QR code in the room to take the survey.' : 'The survey is not set up yet.'}</p>
                    {err ? <p className={s.err}>{err}</p> : null}
                  </div>
                ) : (
                  <form className={s.f} style={{ marginTop: 18 }} onSubmit={signIn}>
                    <label className={s.lab} htmlFor="w100-email">YOUR EMAIL</label>
                    <input id="w100-email" type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                    <label className={s.lab} htmlFor="w100-name" style={{ marginTop: 14 }}>NAME</label>
                    <input id="w100-name" autoComplete="name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                    <div className={s.row}><button className={s.btn} type="submit" disabled={busy}>{busy ? 'Starting…' : 'Start the survey'}</button></div>
                    <p className={s.note}>No password. You stay in for 3 hours.</p>
                    <p className={s.err}>{err}</p>
                  </form>
                )}
              </div>
              <div className={s.blk}><img alt="Walker winged W" src="/walker-100/logo.png" /><hr /><span className={s.bw}>WALKER</span><span className={s.bn}>100</span></div>
            </div>
          ) : null}

          {view === 'survey' ? (
            <div>
              <div className={s.steps}>{[0, 1, 2, 3, 4].map((i) => <i key={i} className={i <= step ? s.on : ''} />)}</div>
              {step === 0 ? (
                <div className={s.card}>
                  <h2 className={s.h2}>What&apos;s your word for 2027?</h2>
                  <div className={s.f}><label className={s.lab} htmlFor="w100-word">MY WORD FOR 2027</label><input id="w100-word" maxLength={24} placeholder="One word" value={a.word} onChange={(e) => set('word', e.target.value)} /></div>
                  <div className={s.g2} style={{ marginTop: 14 }}>
                    <div><label className={s.lab} htmlFor="w100-why">WHY IS THIS YOUR WORD?</label><textarea id="w100-why" maxLength={600} value={a.why} onChange={(e) => set('why', e.target.value)} /></div>
                    <div><label className={s.lab} htmlFor="w100-notice">WHAT WILL SOMEONE NOTICE YOU DOING DIFFERENTLY?</label><textarea id="w100-notice" maxLength={600} value={a.notice} onChange={(e) => set('notice', e.target.value)} /></div>
                  </div>
                </div>
              ) : null}
              {step === 1 ? (
                <div className={s.card}>
                  <h2 className={s.h2}>What are the three most expensive things in sales?</h2>
                  {[0, 1, 2].map((i) => (
                    <div className={s.num} key={i}><b>{i + 1}</b><input aria-label={`Expensive thing ${i + 1}`} maxLength={80} value={a.expensive[i]} onChange={(e) => setIdx('expensive', i, e.target.value)} /></div>
                  ))}
                </div>
              ) : null}
              {step === 2 ? (
                <div className={s.card}>
                  <h2 className={s.h2}>The Income Justification Audit</h2>
                  <div className={s.g2}>
                    <Money id="w100-goal" label="2027 ANNUAL INCOME GOAL" value={a.goal} onChange={(v) => set('goal', v)} />
                    <div className={s.f}><span className={s.lab}>MONTHLY TARGET (GOAL ÷ 12)</span><p className={s.calc}>{usd(monthly)}</p></div>
                  </div>
                  <p className={s.lab} style={{ marginTop: 16 }}>MONTHLY AMOUNTS</p>
                  <div className={s.mon}>
                    {MONTHS.map((m, i) => (
                      <div key={m}><span>{m}</span><input inputMode="decimal" aria-label={`${m} amount`} placeholder="$" value={a.months[i]} onChange={(e) => setIdx('months', i, e.target.value)} /></div>
                    ))}
                  </div>
                  <p className={s.note}>Private. Your income numbers are in your own copy only and never show by name on the class screen.</p>
                </div>
              ) : null}
              {step === 3 ? (
                <div className={s.card}>
                  <h2 className={s.h2}>Income check-in</h2>
                  <div className={s.g2}>
                    <Money id="w100-c1" label="6-MONTH PROJECTION" value={a.projection} onChange={(v) => set('projection', v)} />
                    <Money id="w100-c2" label="MONTH-TO-DATE TARGET" value={a.mtdTarget} onChange={(v) => set('mtdTarget', v)} />
                    <Money id="w100-c3" label="YEAR-TO-DATE ACTUAL" value={a.ytdActual} onChange={(v) => set('ytdActual', v)} />
                    <div className={s.f}><span className={s.lab}>WASTED TIME (INCOME GAP)</span><p className={s.calc}>{usd(gap)}</p></div>
                  </div>
                </div>
              ) : null}
              {step === 4 ? (
                <div className={`${s.hero} ${s.card}`}>
                  <div>
                    <div className={s.bar} />
                    <p className={s.quote}>“The highest level of selling is <b>earning someone’s trust</b> and giving them every reason to be glad they gave their <b>business to you.</b>”</p>
                    <p className={s.lab}>CORTEZ LILLY</p>
                    <p>Ready? Submitting saves your answers and emails a copy to <b>{session?.email}</b>.</p>
                  </div>
                  <div className={s.photo}><img alt="Cortez Lilly speaking" src="/walker-100/cortez.jpg" /></div>
                </div>
              ) : null}
              <p className={s.err}>{err}</p>
              <div className={s.row}>
                <button type="button" className={`${s.btn} ${s.ghost}`} disabled={step === 0 || busy} onClick={() => { setErr(''); setStep(step - 1); }}>Back</button>
                <button type="button" className={s.btn} disabled={busy} onClick={next}>{step === 4 ? (busy ? 'Submitting…' : submitted ? 'Update my answers' : 'Submit') : 'Next'}</button>
              </div>
            </div>
          ) : null}

          {view === 'done' ? (
            <div className={s.card}>
              <h1 className={s.h1}>You&apos;re in{first ? `, ${first}` : ''}.</h1>
              <div className={s.f}><span className={s.lab}>YOUR WORD FOR 2027</span><p className={s.word}>{a.word}</p></div>
              <p>
                {emailed === false ? 'Saved. The email copy did not go out, so download it below.' : emailed ? <>A copy of your answers is on its way to <b>{session?.email}</b>.</> : 'Your answers are saved.'}
                {until ? <span className={s.note}> You can come back until {until}.</span> : null}
              </p>
              <div className={s.row}>
                <button type="button" className={s.btn} onClick={() => setView('results')}>See class results</button>
                <a className={`${s.btn} ${s.ghost}`} href="/api/walker-100/mine?download=1">Download my answers</a>
                <a className={`${s.btn} ${s.ghost}`} href={HANDOUT} download>Download the handout</a>
                <button type="button" className={`${s.btn} ${s.ghost}`} onClick={() => { setStep(0); setView('survey'); }}>Edit my answers</button>
              </div>
            </div>
          ) : null}

          {view === 'results' ? (
            <div className={s.card}>
              <h1 className={s.h1}>What we&apos;re all in it for</h1>
              {res ? (
                <>
                  <div className={s.stat}>
                    <div><b>{res.count}</b><span className={s.note}>people answered</span></div>
                    <div><b>{res.words.length}</b><span className={s.note}>different words</span></div>
                    <div><b className={s.sm}>{res.words[0] ? cap(res.words[0].label) : '–'}</b><span className={s.note}>the room&apos;s top word</span></div>
                    {res.roomGoal ? <div><b className={s.sm}>{usd(res.roomGoal)}</b><span className={s.note}>the room&apos;s combined 2027 goal</span></div> : null}
                  </div>
                  <div className={s.g2}>
                    <div>
                      <p className={s.lab}>OUR WORDS FOR 2027</p>
                      <div className={s.cloud}>
                        {res.words.length ? res.words.map((w) => (
                          <span key={w.label} style={{ fontSize: `${16 + (28 * w.count) / wordMax}px`, opacity: 0.45 + (0.55 * w.count) / wordMax }}>{cap(w.label)}</span>
                        )) : <span className={s.empty}>Waiting for the first answers…</span>}
                      </div>
                      {submitted && a.word ? <p className={s.note}>Your word, {cap(a.word.trim())}, is shared by {myWordCount > 1 ? `${myWordCount - 1} other${myWordCount > 2 ? 's' : ''}` : 'no one else yet'}.</p> : null}
                    </div>
                    <div>
                      <p className={s.lab}>MOST EXPENSIVE THINGS IN SALES</p>
                      <div className={s.rank}>
                        {res.things.map((t) => (
                          <div key={t.label}><p><i style={{ width: `${(100 * t.count) / thingMax}%` }} /><em>{cap(t.label)}</em></p><b>{t.count}</b></div>
                        ))}
                      </div>
                    </div>
                  </div>
                  {INSIGHTS.length ? (
                    <div style={{ marginTop: 18 }}>
                      <p className={s.lab}>WHAT THIS MEANS</p>
                      <div className={s.g2}>{INSIGHTS.map((x) => <div className={s.f} key={x.title}><b>{x.title}</b><p style={{ margin: '6px 0 0' }}>{x.body}</p></div>)}</div>
                    </div>
                  ) : null}
                  <p className={s.note} style={{ marginTop: 12 }}>No names or emails show here. Income only shows as one room total once {res.minForRoomGoal} or more people answer. Updates every 15 seconds.</p>
                </>
              ) : <p className={s.note}>{err || 'Loading the room…'}</p>}
              {res && err ? <p className={s.err}>{err}</p> : null}
              <div className={s.row}>
                {session ? <button type="button" className={`${s.btn} ${s.ghost}`} onClick={() => setView(submitted ? 'done' : 'survey')}>{submitted ? 'Back to my answers' : 'Back to the survey'}</button> : null}
              </div>
            </div>
          ) : null}
        </div>
        <div className={s.foot}><span>SALES MEETING HANDOUT</span><span>{page}</span></div>
      </div>
    </div>
  );
}
