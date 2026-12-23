'use client';
import { useEffect, useRef } from 'react';
import { readMerryBands } from '../lib/merry-audio';
import styles from '../app/merry-chrih-muss/merry.module.css';

// "Kart Run": an original, tiny pseudo-3D racing scene drawn on a low-res canvas
// and scaled up with crisp pixels. Handheld 4-shade green, plus loud Christmas colors.
const W = 128; // low res on purpose: big chunky pixels you can see on a phone
const H = 30;
const HORIZON = 9;
const PAL = { d0: '#071a07', d1: '#1f5a1f', d2: '#8bc34a', d3: '#c8f07a', red: '#ff2a2a', yel: '#ffe14a', blu: '#3d8bff', wht: '#f4ffe8' };
const LIGHTS = [PAL.red, PAL.yel, PAL.blu, '#22ff5a'];

// Sprites as rows of palette keys ('.' = empty, 'L' = a blinking Christmas light).
// Placeholder driver: Trav from behind, antlers on, plaid shirt, on his red light-up kart.
const DRIVER = [
  '.b.b.........b.b.',
  '.bbb.........bbb.',
  '..bb..hhhhh..bb..',
  '...bbbhhhhhbbb...',
  '.....hhhhhhh.....',
  '......hhhhh......',
  '....pcpcpcpcp....',
  '...pcpcpcpcpcp...',
  '...cpcpcpcpcpc...',
  '...pcpcpcpcpcp...',
  '..rrrrrrrrrrrrr..',
  '.rLrLrLrLrLrLrLr.',
  'rrrrrrkkkkkrrrrrr',
  '.oo...........oo.',
];
// Inflatable yard Santa.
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
const KEYS = { r: PAL.red, w: PAL.wht, y: PAL.yel, d: PAL.d0, g: PAL.d1, l: PAL.d2, b: '#8a4b1c', h: '#b8b8b8', p: '#8c2a2a', c: '#3a3a3a', k: '#111111', o: '#4fe3ff', s: '#ffcc99' };

function drawSprite(ctx, rows, x, y, scale = 1, blink = 0) {
  for (let r = 0; r < rows.length; r += 1) {
    for (let c = 0; c < rows[r].length; c += 1) {
      const k = rows[r][c];
      if (k === '.') continue;
      ctx.fillStyle = k === 'L' ? LIGHTS[(c + blink) % 4] : KEYS[k];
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
    // tacky roof lights, blinking
    for (let i = 0; i < w; i += 2) {
      ctx.fillStyle = LIGHTS[(i + hue + Math.floor(t / 180)) % 4];
      ctx.fillRect(Math.round(x - w / 2 + i), Math.round(base - h - 1), 1, 1);
    }
  }
}

export default function MerrySleighRun({ audioRef, playing, driverSprite }) {
  // SLOT: Trav's own pixel sprite (transparent PNG, seen from behind). Set driverSprite in lib/merry-chrih-muss.js.
  const sprite = useRef(null);
  useEffect(() => {
    if (!driverSprite) { sprite.current = null; return; }
    const img = new Image();
    img.onload = () => { sprite.current = img; };
    img.src = driverSprite;
  }, [driverSprite]);
  const canvas = useRef(null);
  const sim = useRef({ pos: 0, speed: 0.6, bounce: 0, curve: 0, curveTarget: 0, snow: null, frozen: false });

  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!ctx) return undefined;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const s = sim.current;
    s.snow ||= Array.from({ length: 16 }, () => ({ x: Math.random() * W, y: Math.random() * H, v: 0.2 + Math.random() * 0.4 }));
    let raf = 0;
    let last = 0;

    function render(t, beat) {
      // sky + stars
      ctx.fillStyle = PAL.d0; ctx.fillRect(0, 0, W, HORIZON);
      ctx.fillStyle = PAL.d1;
      for (let i = 0; i < 9; i += 1) ctx.fillRect((i * 37 + 11) % W, (i * 5) % (HORIZON - 3), 1, 1);
      // moon
      ctx.fillStyle = PAL.d3; ctx.fillRect(110, 1, 4, 4); ctx.fillStyle = PAL.d0; ctx.fillRect(112, 1, 2, 2);
      // far hills
      ctx.fillStyle = PAL.d1;
      for (let x = 0; x < W; x += 1) {
        const hh = 2 + Math.round(1.5 * Math.sin((x + s.curve * 30) / 10) + Math.sin((x + s.curve * 40) / 4));
        ctx.fillRect(x, HORIZON - hh, 1, hh);
      }

      // road, one scanline at a time (old racing-game style)
      let dx = 0;
      let cx = W / 2;
      for (let y = HORIZON; y < H; y += 1) {
        const p = (y - HORIZON + 1) / (H - HORIZON); // 0 far .. 1 near
        const z = 1 / p;
        dx += s.curve * (1 - p) * 0.9;
        cx = W / 2 + dx * 4;
        const half = 4 + p * 50;
        const stripe = Math.floor(z * 3 + s.pos * 6) % 2 === 0;
        ctx.fillStyle = stripe ? PAL.d3 : PAL.d2; // snowy fields
        ctx.fillRect(0, y, W, 1);
        ctx.fillStyle = stripe ? PAL.red : PAL.wht; // candy-cane rumble strips
        ctx.fillRect(Math.round(cx - half - 3 * p - 1), y, Math.ceil(4 * p) + 1, 1);
        ctx.fillRect(Math.round(cx + half), y, Math.ceil(4 * p) + 1, 1);
        ctx.fillStyle = PAL.d1;
        ctx.fillRect(Math.round(cx - half), y, Math.round(half * 2), 1);
        if (stripe) { ctx.fillStyle = PAL.yel; ctx.fillRect(Math.round(cx - p), y, Math.max(1, Math.round(2 * p)), 1); }
      }

      // roadside houses and trees, far to near
      for (let k = 7; k >= 0; k -= 1) {
        const seg = Math.floor(s.pos) + k;
        const frac = s.pos % 1;
        const dist = k - frac + 1.2; // world distance
        const p = Math.min(1, 1.4 / dist);
        const y = HORIZON + p * (H - HORIZON);
        if (y > H + 6) continue;
        const off = (5 + p * 60) * (seg % 2 === 0 ? -1 : 1);
        const x = W / 2 + s.curve * (1 - p) * 20 + off;
        if (seg % 3 === 0) drawHouse(ctx, x, y, p * 1.6, t, seg % 4);
        else if (seg % 3 === 1) { const sc = p * 1.2; drawSprite(ctx, BLOWUP, x - 4.5 * sc, y - 11 * sc, sc); }
        else drawTree(ctx, x, y, p * 1.6, t);
      }

      // Trav on the kart, bouncing on the beat
      const bob = Math.round(Math.sin(t / 120) * 0.6 - s.bounce * 2);
      const kx = W / 2 - s.curve * 3;
      if (sprite.current) {
        const img = sprite.current;
        const h = 16;
        const w = Math.round((img.width / img.height) * h);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, Math.round(kx - w / 2), H - h + bob, w, h);
      } else {
        drawSprite(ctx, DRIVER, kx - 8.5, H - 14 + bob, 1, Math.floor(t / 150));
      }
      if (beat) { ctx.fillStyle = PAL.yel; ctx.fillRect(kx - 9, H - 2 + bob, 1, 1); ctx.fillRect(kx + 8, H - 2 + bob, 1, 1); }

      // snow
      ctx.fillStyle = PAL.wht;
      for (const f of s.snow) ctx.fillRect(Math.round(f.x), Math.round(f.y), 1, 1);
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (now - last < 40) return; // ~25 fps: chunky on purpose, light on phones
      const dt = Math.min(100, now - last) / 1000;
      last = now;
      const band = audioRef.current ? readMerryBands(audioRef.current, now) : null;
      if (!band) {
        if (!s.frozen) { render(now, false); s.frozen = true; } // paused: hold a still frame
        return;
      }
      s.frozen = false;
      if (reduced) { render(now, false); return; }
      const beat = band.red > 0.9;
      s.speed += ((0.6 + band.red * 1.6 + band.green * 0.4) - s.speed) * 0.2;
      s.pos += s.speed * dt * 3;
      s.bounce = beat ? 1 : s.bounce * 0.75;
      if (Math.random() < 0.01) s.curveTarget = (Math.random() - 0.5) * 2.2;
      s.curve += (s.curveTarget - s.curve) * 0.03;
      for (const f of s.snow) {
        f.y += f.v * (1 + band.yellow); f.x -= s.speed * 0.3 + s.curve * 0.2;
        if (f.y > H) { f.y = 0; f.x = Math.random() * W; }
        if (f.x < 0) f.x += W; if (f.x > W) f.x -= W;
      }
      render(now, beat);
    }

    render(0, false);
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [audioRef]);

  return <canvas ref={canvas} className={`${styles.sleighRun} ${playing ? styles.sleighOn : ''}`} width={W} height={H} aria-hidden="true" />;
}
