'use client';
import { useEffect, useRef } from 'react';
import { MERRY_BULBS } from '../lib/merry-bulbs';
import { connectMerryAudio, readMerryBands, fakeMerryBands } from '../lib/merry-audio';
import styles from '../app/merry-chrih-muss/merry.module.css';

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

export default function MerryBulbs({ audioRef, playing }) {
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const els = useRef([]);
  const state = useRef({ shift: 0, lastBass: 0, levels: MERRY_BULBS.map(() => 0) });

  // Start the analyser on first play (browsers only allow audio graphs after a tap).
  useEffect(() => {
    if (!playing || !audioRef.current) return;
    connectMerryAudio(audioRef.current);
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
      const next = level > prev ? level : prev * 0.6 + level * 0.4; // snap on, quick fade
      s.levels[i] = next;
      el.style.setProperty('--lit', next.toFixed(3));
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (now - last < 33) return; // about 30 updates a second is plenty
      last = now;
      const el = audioRef.current;
      const isPlaying = playingRef.current || (el && !el.paused);
      const band = isPlaying ? (el && readMerryBands(el, now)) || fakeMerryBands(el?.currentTime || now / 1000) : null;

      if (!band) {
        // Idle: slow, random twinkle so the lights still look plugged in.
        MERRY_BULBS.forEach((b, i) => {
          if (b.c === 'dud') { setBulb(i, Math.random() < 0.006 ? 0.6 : 0); return; }
          setBulb(i, reduced ? 0.55 : 0.35 + 0.3 * Math.sin(now / 900 + i * 1.7));
        });
        return;
      }

      // A bass hit shuffles which bulbs lead, so the lights chase around the frame.
      if (band.red > 0.9 && s.lastBass <= 0.9) s.shift += 1;
      s.lastBass = band.red;

      MERRY_BULBS.forEach((b, i) => {
        if (b.c === 'dud') { setBulb(i, band.red > 0.97 && Math.random() < 0.15 ? 0.7 : 0); return; }
        const n = COUNTS[b.c];
        const rank = (RANKS[i] + s.shift) % n;
        const need = 0.2 + (rank / n) * 0.7; // lower ranks light first
        const lvl = band[b.c] >= need ? 0.75 + band[b.c] * 0.25 : 0;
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
