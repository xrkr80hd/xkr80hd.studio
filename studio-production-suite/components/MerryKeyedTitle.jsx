'use client';
import { useEffect, useRef, useState } from 'react';

// Plays the title video on a canvas with its black background taken out, so the page shows through.
// It plays once, holds the last frame, then plays again. Works on iPhone (muted, inline).
// The finished title shows as a still until the first video frame is drawn, and stays if the video can't play
// (for example in Low Power Mode), so the spot is never empty.
const HOLD_MS = 5000;

export default function MerryKeyedTitle({ video, fallback, title, className = '', canvasClassName = '' }) {
  const vRef = useRef(null);
  const cRef = useRef(null);
  const [useFallback, setUseFallback] = useState(false);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const v = vRef.current, c = cRef.current;
    if (!v || !c) return;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    let raf = 0, holdTimer = 0, stuckTimer = 0, drewFrame = false, stopped = false;

    const draw = () => {
      if (v.readyState >= 2 && v.videoWidth) {
        if (c.width !== v.videoWidth) { c.width = v.videoWidth; c.height = v.videoHeight; }
        ctx.drawImage(v, 0, 0, c.width, c.height);
        const img = ctx.getImageData(0, 0, c.width, c.height);
        const d = img.data;
        for (let i = 0; i < d.length; i += 4) {
          const m = d[i] > d[i + 1] ? (d[i] > d[i + 2] ? d[i] : d[i + 2]) : (d[i + 1] > d[i + 2] ? d[i + 1] : d[i + 2]);
          const a = m <= 18 ? 0 : m >= 60 ? 255 : ((m - 18) * 255) / 42;
          d[i + 3] = a;
        }
        ctx.putImageData(img, 0, 0);
        if (!drewFrame) { drewFrame = true; setLive(true); }
      }
    };
    const loop = () => { if (stopped) return; draw(); raf = requestAnimationFrame(loop); };
    const start = () => {
      v.currentTime = 0;
      const p = v.play();
      if (p && p.catch) p.catch(() => setUseFallback(true));
    };
    const onEnded = () => { draw(); clearTimeout(holdTimer); holdTimer = setTimeout(start, HOLD_MS); };
    v.addEventListener('ended', onEnded);
    v.muted = true;
    start();
    raf = requestAnimationFrame(loop);
    // No picture after a few seconds means the video is blocked: show the animated image instead.
    stuckTimer = setTimeout(() => { if (!drewFrame) setUseFallback(true); }, 4000);
    // iPhones can pause a video when the page is hidden; pick it back up when it comes back.
    const onVisible = () => { if (!document.hidden && v.paused && !holdTimer) start(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true; cancelAnimationFrame(raf); clearTimeout(holdTimer); clearTimeout(stuckTimer);
      v.removeEventListener('ended', onEnded); document.removeEventListener('visibilitychange', onVisible);
    };
  }, [video]);

  if (useFallback) return <img className={className} src={fallback} alt={title} />;
  return <div className={className} style={{ position: 'relative' }} role="img" aria-label={title}>
    <canvas ref={cRef} className={canvasClassName} style={{ opacity: live ? 1 : 0 }} />
    {!live && <img src={fallback} alt="" aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain' }} />}
    <video ref={vRef} src={video} muted playsInline autoPlay preload="auto" aria-hidden="true"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, pointerEvents: 'none' }} />
  </div>;
}
