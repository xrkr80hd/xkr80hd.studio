'use client';

import { useEffect, useState } from 'react';
import s from '../app/walker-100/walker100.module.css';

// Admin: the class-average commission, and the June check-in send button.
export default function Walker100AdminTools() {
  const [info, setInfo] = useState(null);
  const [commission, setCommission] = useState('');
  const [day, setDay] = useState('');
  const [only, setOnly] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const r = await fetch('/api/walker-100/admin', { cache: 'no-store' });
      const j = await r.json();
      if (!r.ok) { setMsg(j.error || 'Could not load.'); return; }
      setInfo(j);
      setCommission(j.defaultCommission ? String(j.defaultCommission) : '');
      setDay((d) => d || j.days?.[0]?.day || '');
    } catch { setMsg('Could not load.'); }
  }
  useEffect(() => { load(); }, []);

  async function post(body) {
    setBusy(true); setMsg('');
    try {
      const r = await fetch('/api/walker-100/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json();
      if (!r.ok) { setMsg(j.error || 'That did not work.'); return null; }
      return j;
    } catch { setMsg('That did not work. Check your connection.'); return null; } finally { setBusy(false); }
  }

  async function saveDefault(e) {
    e.preventDefault();
    const j = await post({ action: 'settings', defaultCommission: commission });
    if (j) { setMsg(j.defaultCommission ? `Saved. People who skip it use $${j.defaultCommission} a car.` : 'Cleared. No default commission.'); load(); }
  }

  async function sendFollowup() {
    const picked = info?.days?.find((d) => d.day === day);
    const left = picked ? picked.count - picked.sent : 0;
    const who = only.trim() ? only.trim() : `${left} ${left === 1 ? 'person' : 'people'} from ${day}`;
    if (!window.confirm(`Email the 6-month check-in to ${who}? Each person gets only their own answers.`)) return;
    const j = await post({ action: 'followup', day, only: only.trim() || undefined });
    if (j) { setMsg(`Sent ${j.sent}.`); load(); }
  }

  const picked = info?.days?.find((d) => d.day === day);

  return (
    <div className={s.g2} style={{ marginTop: 28 }}>
      <form className={s.f} onSubmit={saveDefault}>
        <label className={s.lab} htmlFor="w100-default">CLASS AVERAGE COMMISSION PER CAR</label>
        <div className={s.money}><input id="w100-default" inputMode="decimal" placeholder="Optional" value={commission} onChange={(e) => setCommission(e.target.value)} /></div>
        <p className={s.note}>Used for anyone who leaves their own commission blank, to turn their goal into cars a day.</p>
        <button className={s.btn} type="submit" disabled={busy}>Save</button>
      </form>
      <div className={s.f}>
        <p className={s.lab}>JUNE CHECK-IN EMAIL</p>
        {info?.days?.length ? (
          <>
            <select aria-label="Class day" value={day} onChange={(e) => setDay(e.target.value)} className={s.sel}>
              {info.days.map((d) => <option key={d.day} value={d.day}>{d.day}: {d.count} answered, {d.sent} sent</option>)}
            </select>
            <input aria-label="Send to one email only" type="email" placeholder="Only this email (optional, for a test)" value={only} onChange={(e) => setOnly(e.target.value)} style={{ marginTop: 8 }} />
            <p className={s.note}>Each person gets their own answers back: here is what you said, here is where you are. Nothing sends until you press this.</p>
            <button type="button" className={s.btn} disabled={busy || !day || (!only.trim() && picked && picked.sent >= picked.count)} onClick={sendFollowup}>
              {busy ? 'Sending…' : only.trim() ? 'Send to that email' : 'Send the check-in'}
            </button>
          </>
        ) : <p className={s.note}>{info ? 'No answers yet.' : 'Loading…'}</p>}
      </div>
      {msg ? <p className={s.err} style={{ color: '#000', gridColumn: '1 / -1' }}>{msg}</p> : null}
    </div>
  );
}
