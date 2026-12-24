'use client';
import { useEffect, useRef } from 'react';
import { readMerryBands, fakeMerryBands } from '../lib/merry-audio';
import { KART, KART_CRASH } from '../lib/merry-kart';
import styles from '../app/merry-chrih-muss/merry.module.css';

// "Kart Run": an original, tiny pseudo-3D racing scene. The world is drawn on a very
// low-res canvas (big chunky pixels); Trav and the crash effects go on a sharper layer on top.
const W = 128;
const H = 28;
const HORIZON = 8;
const W2 = 240; // sprite layer
const H2 = 52;
const F = W2 / W;
const DS = 1; // Trav at full sprite size
const KART_BOTTOM = H2 - 3; // wheels sit near the bottom edge of the screen
const PAL = { d0: '#071a07', d1: '#1f5a1f', d2: '#8bc34a', d3: '#c8f07a', red: '#ff2a2a', yel: '#ffe14a', blu: '#3d8bff', wht: '#f4ffe8', ice: '#9fe8ff' };
const LIGHTS = [PAL.red, PAL.yel, PAL.blu, '#22ff5a'];

// Inflatable yard Santa and a snowman, as rows of palette keys ('.' = empty).
const BLOWUP = [
  '...rrr...',
  '..rrrrr..',
  '..wwwww..',
  '..sssss..',
  '.wwwwwww.',
  '.rwwwwwr.',
  'rrrrrrrrr',
  'rkkkykkkr',
  'rrrrrrrrr',
  '.rrr.rrr.',
  '.kkk.kkk.',
];
const SNOWMAN = [
  '..kkk..',
  '..kkk..',
  '.kkkkk.',
  '..www..',
  '.wwkww.',
  '..wow..',
  '.wwwww.',
  'wwwkwww',
  'wwwwwww',
  '.wwwww.',
];
const KEYS = { r: PAL.red, w: PAL.wht, y: PAL.yel, k: '#111111', s: '#ffcc99', o: '#ff8a1c' };

function drawSprite(ctx, rows, x, y, scale = 1) {
  for (let r = 0; r < rows.length; r += 1) {
    for (let c = 0; c < rows[r].length; c += 1) {
      const k = rows[r][c];
      if (k === '.') continue;
      ctx.fillStyle = KEYS[k];
      ctx.fillRect(Math.round(x + c * scale), Math.round(y + r * scale), Math.ceil(scale), Math.ceil(scale));
    }
  }
}

function drawTree(ctx, x, base, s, t) {
  const h = Math.max(2, Math.round(10 * s));
  const w = Math.max(1, Math.round(6 * s));
  ctx.fillStyle = PAL.d1;
  for (let i = 0; i < h; i += 1) {
    const half = Math.round((w * (i + 1)) / h);
    ctx.fillRect(Math.round(x - half), Math.round(base - h + i), half * 2 + 1, 1);
  }
  if (s > 0.35) {
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = LIGHTS[(i + Math.floor(t / 250)) % 4];
      ctx.fillRect(Math.round(x - w / 2 + ((i * 3) % (w + 1))), Math.round(base - h * (0.25 + i * 0.25)), 1, 1);
    }
  }
}

function drawHouse(ctx, x, base, s, t, hue) {
  const w = Math.max(2, Math.round(12 * s));
  const h = Math.max(2, Math.round(7 * s));
  ctx.fillStyle = PAL.d0;
  ctx.fillRect(Math.round(x - w / 2), Math.round(base - h), w, h);
  ctx.fillStyle = PAL.d1;
  for (let i = 0; i < Math.ceil(h / 2) + 1; i += 1) ctx.fillRect(Math.round(x - w / 2 + i), Math.round(base - h - i), Math.max(1, w - i * 2), 1);
  if (s > 0.3) {
    ctx.fillStyle = PAL.yel;
    ctx.fillRect(Math.round(x - w / 4), Math.round(base - h / 2), Math.max(1, Math.round(2 * s)), Math.max(1, Math.round(2 * s)));
    for (let i = 0; i < w; i += 2) {
      ctx.fillStyle = LIGHTS[(i + hue + Math.floor(t / 180)) % 4];
      ctx.fillRect(Math.round(x - w / 2 + i), Math.round(base - h - 1), 1, 1);
    }
  }
}

const CRASHES = ['santa', 'ice', 'snowman'];
const APPROACH = 800; // ms the obstacle rushes toward him
const AFTER = 2400; // ms of chaos after impact, ending with a dazed beat

const ROAD_TURN = 19; // seconds of song per road before switching to the other one
const HORIZON_FX = 0.31; // where the horizon sits in the road videos, as a share of the screen height

export default function MerrySleighRun({ audioRef, playing, driverSprite, backdrop, roads = [] }) {
  const roadEls = useRef([]);
  const useVideo = roads.length > 0;
  const backdropEl = useRef(null);
  const hasBackdrop = Boolean(backdrop);
  const world = useRef(null);
  const fx = useRef(null);
  const sheet = useRef(null);
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const crashSheet = useRef(null);
  const sim = useRef({ swayPhase: 0, pos: 0, speed: 0.6, bounce: 0, curve: 0, curveTarget: 0, snow: null, frozen: false, crash: null, nextCrash: 0, parts: [] });

  // SLOT: Trav's sprite sheet (3 frames: straight, lean left, lean right). Override with driverSprite in lib/merry-chrih-muss.js.
  useEffect(() => {
    const img = new Image();
    img.onload = () => { sheet.current = img; sim.current.frozen = false; }; // redraw the still frame with Trav in it
    img.src = driverSprite || KART.src;
    const crash = new Image();
    crash.onload = () => { crashSheet.current = crash; };
    crash.src = KART_CRASH.src;
  }, [driverSprite]);

  useEffect(() => {
    const ctx = world.current?.getContext('2d');
    const fctx = fx.current?.getContext('2d');
    if (!ctx || !fctx) return undefined;
    fctx.imageSmoothingEnabled = false;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const crashTest = new URLSearchParams(window.location.search).has('crashtest'); // ?crashtest = a crash every few seconds, for checking
    const s = sim.current;
    s.snow ||= Array.from({ length: 16 }, () => ({ x: Math.random() * W, y: Math.random() * H, v: 0.2 + Math.random() * 0.4 }));
    let raf = 0;
    let last = 0;

    function renderWorld(t, crashT) {
      if (hasBackdrop) {
        ctx.clearRect(0, 0, W, HORIZON); // Trav's backdrop shows through here
      } else {
      ctx.fillStyle = PAL.d0; ctx.fillRect(0, 0, W, HORIZON);
      ctx.fillStyle = PAL.d1;
      for (let i = 0; i < 9; i += 1) ctx.fillRect((i * 37 + 11) % W, (i * 5) % (HORIZON - 3), 1, 1);
      ctx.fillStyle = PAL.d3; ctx.fillRect(110, 1, 4, 4); ctx.fillStyle = PAL.d0; ctx.fillRect(112, 1, 2, 2);
      ctx.fillStyle = PAL.d1;
      for (let x = 0; x < W; x += 1) {
        const hh = 2 + Math.round(1.5 * Math.sin((x + s.curve * 30) / 10) + Math.sin((x + s.curve * 40) / 4));
        ctx.fillRect(x, HORIZON - hh, 1, hh);
      }
      }
      let dx = 0;
      for (let y = HORIZON; y < H; y += 1) {
        const p = (y - HORIZON + 1) / (H - HORIZON);
        const z = 1 / p;
        dx += s.curve * (1 - p) * 0.9;
        const cx = W / 2 + dx * 4;
        const half = 4 + p * 50;
        const stripe = Math.floor(z * 3 + s.pos * 6) % 2 === 0;
        ctx.fillStyle = stripe ? PAL.d3 : PAL.d2;
        ctx.fillRect(0, y, W, 1);
        ctx.fillStyle = stripe ? PAL.red : PAL.wht; // candy-cane curbs
        ctx.fillRect(Math.round(cx - half - 3 * p - 1), y, Math.ceil(4 * p) + 1, 1);
        ctx.fillRect(Math.round(cx + half), y, Math.ceil(4 * p) + 1, 1);
        ctx.fillStyle = PAL.d1;
        ctx.fillRect(Math.round(cx - half), y, Math.round(half * 2), 1);
        if (stripe) { ctx.fillStyle = PAL.yel; ctx.fillRect(Math.round(cx - p), y, Math.max(1, Math.round(2 * p)), 1); }
      }
      for (let k = 7; k >= 0; k -= 1) {
        const seg = Math.floor(s.pos) + k;
        const dist = k - (s.pos % 1) + 1.2;
        const p = Math.min(1, 1.4 / dist);
        const y = HORIZON + p * (H - HORIZON);
        if (y > H + 6) continue;
        const x = W / 2 + s.curve * (1 - p) * 20 + (5 + p * 60) * (seg % 2 === 0 ? -1 : 1);
        if (seg % 3 === 0) drawHouse(ctx, x, y, p * 1.6, t, seg % 4);
        else if (seg % 3 === 1) { const sc = p * 1.2; drawSprite(ctx, BLOWUP, x - 4.5 * sc, y - 11 * sc, sc); }
        else drawTree(ctx, x, y, p * 1.6, t);
      }

      // the thing he is about to hit, rushing down the middle of the road
      if (s.crash && crashT < APPROACH) {
        const k = 0.15 + 0.85 * (crashT / APPROACH);
        const y = HORIZON + k * (H - HORIZON);
        const sc = 0.4 + k * 1.3;
        if (s.crash.type === 'ice') {
          ctx.fillStyle = PAL.ice;
          ctx.fillRect(Math.round(W / 2 - 8 * sc), Math.round(y - 1), Math.round(16 * sc), Math.max(1, Math.round(2 * sc)));
        } else {
          const rows = s.crash.type === 'santa' ? BLOWUP : SNOWMAN;
          drawSprite(ctx, rows, W / 2 - (rows[0].length / 2) * sc, y - rows.length * sc, sc);
        }
      }
      ctx.fillStyle = PAL.wht;
      for (const f of s.snow) ctx.fillRect(Math.round(f.x), Math.round(f.y), 1, 1);
    }

    function renderFx(t, beat, crashT) {
      fctx.clearRect(0, 0, W2, H2);
      const img = sheet.current;
      // weave side to side across the road; lean into the turn he is steering
      const sway = Math.sin(s.swayPhase) * 26;
      const steer = Math.cos(s.swayPhase) + s.curve * 0.8;
      const lean = steer > 0.35 ? 2 : steer < -0.35 ? 1 : 0;
      const bob = Math.round(Math.sin(t / 120) * 0.8 - s.bounce * 3);
      let kx = W2 / 2 + sway - s.curve * 3 * F;
      let ky = KART_BOTTOM - KART.height * DS + bob;
      let angle = 0;
      let frame = lean;
      const hit = s.crash && crashT >= APPROACH ? (crashT - APPROACH) / AFTER : -1;
      // Which crash frame to show: spin-out on ice, tipped up after a hit, then dazed for a beat.
      let crashFrame = -1;
      let flip = false;
      if (hit >= 0) {
        if (s.crash.type === 'ice') {
          if (hit < 0.55) { crashFrame = 0; flip = Math.floor(hit * 20) % 2 === 1; angle = Math.sin(hit * 40) * 0.15; }
          else crashFrame = 2;
        } else if (hit < 0.45) {
          crashFrame = 1; angle = -0.2 + Math.sin(hit * 30) * 0.12;
          ky -= Math.round(Math.sin(Math.min(1, hit / 0.45) * Math.PI) * 6);
        } else crashFrame = 2;
        if (crashFrame === 2) angle = Math.sin(t / 90) * 0.06; // woozy wobble
        kx += Math.round(Math.sin(hit * 30) * 3 * (1 - hit));
      }
      const csheet = crashSheet.current;
      if (crashFrame >= 0 && csheet) {
        fctx.save();
        fctx.translate(Math.round(kx), Math.round(ky + (KART.height * DS) / 2));
        fctx.rotate(angle);
        fctx.scale(DS, DS);
        if (flip) fctx.scale(-1, 1);
        fctx.drawImage(csheet, crashFrame * KART_CRASH.cell, 0, KART_CRASH.cell, KART_CRASH.height, -KART_CRASH.cell / 2, -KART_CRASH.height / 2, KART_CRASH.cell, KART_CRASH.height);
        fctx.restore();
      } else if (img) {
        fctx.save();
        fctx.translate(Math.round(kx), Math.round(ky + (KART.height * DS) / 2));
        fctx.rotate(angle);
        fctx.scale(DS, DS);
        fctx.drawImage(img, frame * KART.cell, 0, KART.cell, KART.height, -KART.cell / 2, -KART.height / 2, KART.cell, KART.height);
        // string lights on the kart chase with the beat
        const lights = KART.lights[frame] || [];
        const step = Math.floor(t / (beat ? 70 : 200));
        lights.forEach(([lx, ly], i) => {
          const on = (i + step) % 3 !== 0;
          fctx.fillStyle = on ? LIGHTS[(i + step) % 4] : '#202020';
          fctx.fillRect(lx - KART.cell / 2, ly - KART.height / 2, 1, 1);
        });
        fctx.restore();
      }

      // with the road videos, the thing he's about to hit rushes at him on this layer
      if (useVideo && s.crash && crashT < APPROACH) {
        const k = 0.1 + 0.9 * (crashT / APPROACH);
        const y = H2 * (HORIZON_FX + k * (0.86 - HORIZON_FX));
        const sc = 0.4 + k * 3.2;
        if (s.crash.type === 'ice') {
          fctx.fillStyle = '#bff4ffdd';
          fctx.fillRect(Math.round(W2 / 2 - 9 * sc), Math.round(y - sc), Math.round(18 * sc), Math.max(1, Math.round(2 * sc)));
        } else {
          const rows = s.crash.type === 'santa' ? BLOWUP : SNOWMAN;
          drawSprite(fctx, rows, W2 / 2 - (rows[0].length / 2) * sc, y - rows.length * sc, sc);
        }
      }

      // the crash itself
      if (hit >= 0) {
        if (s.crash.type === 'santa') {
          // the inflatable Santa gets launched over the hills
          const sc = 2.6 - hit * 1.8;
          fctx.save();
          fctx.translate(W2 / 2 + hit * 160, H2 - 30 - Math.sin(hit * Math.PI) * 60);
          fctx.rotate(hit * 9);
          drawSprite(fctx, BLOWUP, -4.5 * sc, -5.5 * sc, sc);
          fctx.restore();
        }
        for (const p of s.parts) { fctx.fillStyle = p.c; fctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s); }
        if (hit < 0.22) {
          fctx.font = 'bold 13px monospace';
          fctx.lineWidth = 3; fctx.strokeStyle = '#000';
          const word = s.crash.type === 'ice' ? 'WHOA!' : 'BONK!';
          fctx.strokeText(word, kx + 16, ky + 10);
          fctx.fillStyle = PAL.yel; fctx.fillText(word, kx + 16, ky + 10);
        }
      }
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      try { step(now); } catch (err) { if (!s.warned) { s.warned = true; console.error('Merry kart scene:', err); } }
    }

    function step(now) {
      if (now - last < 40) return; // ~25 fps: chunky on purpose, light on phones
      const dt = Math.min(100, now - last) / 1000;
      last = now;
      // Keep driving whenever the track is playing, even if the phone won't share the music data.
      const el = audioRef.current;
      const isPlaying = playingRef.current || (el && !el.paused);
      const band = isPlaying ? (el && readMerryBands(el, now)) || fakeMerryBands(el?.currentTime || now / 1000) : null;
      if (!band) {
        if (!s.frozen) { if (!useVideo) renderWorld(now, 0); renderFx(now, false, 0); s.frozen = true; } // paused: hold a still frame
        roadEls.current.forEach((v) => { if (v && !v.paused) v.pause(); });
        s.nextCrash = 0;
        return;
      }
      s.frozen = false;

      // random goofy crashes, every 15 to 30 seconds (the first one a bit sooner)
      if (!s.nextCrash) s.nextCrash = now + (crashTest ? 2000 : 8000 + Math.random() * 7000);
      const roadIdx = useVideo ? Math.floor((el?.currentTime || 0) / ROAD_TURN) % roads.length : 0;
      const onHazard = useVideo && roads[roadIdx]?.hazard;
      if (!s.crash && now > s.nextCrash) {
        // the hazard road means ice; the snowy road means Santas and snowmen in the way
        const pool = !useVideo ? CRASHES : onHazard ? ['ice'] : ['santa', 'snowman'];
        s.crash = { type: pool[Math.floor(Math.random() * pool.length)], t0: now, burst: false };
      }
      const crashT = s.crash ? now - s.crash.t0 : 0;
      if (s.crash && crashT >= APPROACH && !s.crash.burst) {
        s.crash.burst = true;
        const colors = s.crash.type === 'snowman' ? [PAL.wht, PAL.wht, '#111', '#ff8a1c'] : s.crash.type === 'ice' ? [PAL.ice, PAL.wht] : [PAL.red, PAL.wht, PAL.yel];
        const n = s.crash.type === 'snowman' ? 46 : 24;
        s.parts = Array.from({ length: n }, () => ({ x: W2 / 2 + (Math.random() - 0.5) * 20, y: KART_BOTTOM - 14, vx: (Math.random() - 0.5) * 9, vy: -Math.random() * 7, s: 1 + Math.floor(Math.random() * 3), c: colors[Math.floor(Math.random() * colors.length)] }));
      }
      if (s.crash && crashT > APPROACH + AFTER) {
        s.crash = null; s.parts = [];
        s.nextCrash = now + (crashTest ? 2500 : 15000 + Math.random() * 15000);
      }

      const beat = band.red > 0.9;
      const crashing = s.crash && crashT >= APPROACH;
      const target = crashing ? 0.15 : 0.6 + band.red * 1.6 + band.green * 0.4;
      s.speed += (target - s.speed) * (crashing ? 0.4 : 0.2);
      s.pos += s.speed * dt * 3;
      s.bounce = beat ? 1 : s.bounce * 0.75;
      if (Math.random() < 0.025) s.curveTarget = (Math.random() - 0.5) * 2.4;
      s.swayPhase += dt * (1.6 + band.red * 1.4) * (crashing ? 0.2 : 1);
      if (backdropEl.current) backdropEl.current.style.backgroundPositionX = `calc(50% + ${Math.round(-s.curve * 14)}px)`; // the far view slides a little on curves
      s.curve += (s.curveTarget - s.curve) * 0.03;
      for (const f of s.snow) {
        f.y += f.v * (1 + band.yellow); f.x -= s.speed * 0.3 + s.curve * 0.2;
        if (f.y > H) { f.y = 0; f.x = Math.random() * W; }
        if (f.x < 0) f.x += W;
        if (f.x > W) f.x -= W;
      }
      for (const p of s.parts) { p.x += p.vx; p.y += p.vy; p.vy += 0.6; }

      // screen shake right at the hit
      const shake = !reduced && crashing && crashT < APPROACH + 350 ? `translate(${(Math.random() - 0.5) * 8}px, ${(Math.random() - 0.5) * 6}px)` : '';
      world.current.style.transform = shake;
      fx.current.style.transform = shake;

      if (useVideo) {
        roadEls.current.forEach((v, i) => {
          if (!v) return;
          v.style.opacity = i === roadIdx ? '1' : '0';
          if (v.paused) v.play().catch(() => {});
          // the road rushes faster on big beats and crawls during a crash
          v.playbackRate = crashing ? 0.4 : Math.min(1.6, Math.max(0.8, 0.85 + (s.speed - 0.6) * 0.35));
        });
      } else {
        renderWorld(now, crashT);
      }
      renderFx(now, beat, crashT);
    }

    if (!useVideo) renderWorld(0, 0);
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [audioRef, hasBackdrop, useVideo, roads]);

  return <>
    {useVideo ? roads.map((r, i) => (
      <video key={r.src} ref={(v) => { roadEls.current[i] = v; }} className={styles.roadVideo} src={r.src} poster={r.poster} muted loop playsInline preload="auto" style={{ opacity: i === 0 ? 1 : 0 }} aria-hidden="true" />
    )) : null}
    {/* SLOT: Trav's looping pixel backdrop behind the road. Set backdrop in lib/merry-chrih-muss.js. */}
    {backdrop ? <div ref={backdropEl} className={styles.backdrop} style={{ backgroundImage: `url(${backdrop})` }} aria-hidden="true" /> : null}
    <canvas ref={world} hidden={useVideo} className={`${styles.sleighRun} ${playing ? styles.sleighOn : ''}`} width={W} height={H} aria-hidden="true" />
    <canvas ref={fx} className={`${styles.sleighRun} ${styles.sleighFx}`} width={W2} height={H2} aria-hidden="true" />
  </>;
}
