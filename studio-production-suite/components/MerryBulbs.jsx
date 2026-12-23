'use client';
import { useEffect, useRef } from 'react';
import { MERRY_BULBS } from '../lib/merry-bulbs';
import styles from '../app/merry-chrih-muss/merry.module.css';

// Each color listens to its own slice of the music:
// red = bass (the thump), green = low mids, blue = upper mids, yellow = highs (the sparkle).
const BANDS = { red: [1, 6], green: [7, 22], blue: [23, 70], yellow: [71, 180] };
const GLOW = { red: '#ff2a2a', green: '#22ff5a', blue: '#3d8bff', yellow: '#ffe14a', dud: '#ffcf8a' };

// Bulb order within each color, so more of that color light up as the band gets louder.
const RANKS = (() => {
  const counts = {};
  return MERRY_BULBS.map((b) => {
    counts[b.c] = (counts[b.c] || 0) + 1;
    return counts[b.c] - 1;
  });
})();
const COUNTS = MERRY_BULBS.reduce((acc, b) => ({ ...acc, [b.c]: (acc[b.c] || 0) + 1 }), {});

let shared = null; // one audio graph per <audio> element (createMediaElementSource can only run once)

function connect(audioEl) {
  if (shared?.el === audioEl) return shared;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  try {
    const ctx = new Ctx();
    const source = ctx.createMediaElementSource(audioEl);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.55;
    source.connect(analyser);
    analyser.connect(ctx.destination);
    shared = { el: audioEl, ctx, analyser, bins: new Uint8Array(analyser.frequencyBinCount) };
    return shared;
  } catch {
    return null;
  }
}

export default function MerryBulbs({ audioRef, playing }) {
  const els = useRef([]);
  const state = useRef({ peaks: { red: 60, green: 60, blue: 60, yellow: 60 }, shift: 0, lastBass: 0, levels: MERRY_BULBS.map(() => 0) });

  // Start the analyser on first play (browsers only allow audio graphs after a tap).
  useEffect(() => {
    if (!playing || !audioRef.current) return;
    const graph = connect(audioRef.current);
    if (graph?.ctx.state === 'suspended') graph.ctx.resume().catch(() => {});
  }, [playing, audioRef]);

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let last = 0;
    const s = state.current;

    function setBulb(i, level) {
      const el = els.current[i];
      if (!el) return;
      const prev = s.levels[i];
      // quick on, slower fade off, like a real bulb
      const next = level > prev ? level : prev * 0.82 + level * 0.18;
      s.levels[i] = next;
      el.style.setProperty('--lit', next.toFixed(3));
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (now - last < 33) return; // about 30 updates a second is plenty
      last = now;
      const graph = shared && audioRef.current && shared.el === audioRef.current ? shared : null;
      const live = graph && !audioRef.current.paused;

      if (!live) {
        // Idle: slow, random twinkle so the lights still look plugged in.
        MERRY_BULBS.forEach((b, i) => {
          if (b.c === 'dud') { setBulb(i, Math.random() < 0.006 ? 0.6 : 0); return; }
          const wave = reduced ? 0.55 : 0.35 + 0.3 * Math.sin(now / 900 + i * 1.7);
          setBulb(i, wave);
        });
        return;
      }

      graph.analyser.getByteFrequencyData(graph.bins);
      const band = {};
      for (const [color, [from, to]] of Object.entries(BANDS)) {
        let sum = 0;
        for (let k = from; k <= to; k += 1) sum += graph.bins[k];
        const avg = sum / (to - from + 1);
        // adaptive loudness, so quiet and loud parts both light up
        s.peaks[color] = Math.max(avg, s.peaks[color] * 0.995, 25);
        band[color] = Math.min(1, avg / s.peaks[color]);
      }

      // A bass hit shuffles which bulbs lead, so the lights chase around the frame.
      if (band.red > 0.9 && s.lastBass <= 0.9) s.shift += 1;
      s.lastBass = band.red;

      MERRY_BULBS.forEach((b, i) => {
        if (b.c === 'dud') { setBulb(i, band.red > 0.97 && Math.random() < 0.15 ? 0.7 : 0); return; }
        const n = COUNTS[b.c];
        const rank = (RANKS[i] + s.shift) % n;
        const need = 0.25 + (rank / n) * 0.65; // lower ranks light first
        const lvl = reduced ? 0.6 + band[b.c] * 0.4 : band[b.c] >= need ? 0.55 + band[b.c] * 0.45 : 0.08;
        setBulb(i, lvl);
      });
    }

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [audioRef]);

  return <div className={styles.bulbs} aria-hidden="true">
    {MERRY_BULBS.map((b, i) => (
      <span key={i} ref={(el) => { els.current[i] = el; }} className={`${styles.bulb} ${b.c === 'dud' ? styles.dud : ''}`}
        style={{ left: `${b.x}%`, top: `${b.y}%`, '--g': GLOW[b.c] }}>
        <i className={styles.bulbDim} />
        <i className={styles.bulbGlow} />
      </span>
    ))}
  </div>;
}
