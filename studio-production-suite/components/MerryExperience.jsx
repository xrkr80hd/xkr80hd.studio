'use client';
import { useEffect, useRef, useState } from 'react';
import styles from '../app/merry-chrih-muss/merry.module.css';
import MerryBulbs from './MerryBulbs';
import MerryKeyedTitle from './MerryKeyedTitle';
import { connectMerryAudio, setMerryVolume } from '../lib/merry-audio';
import { merryTrack, merrySource } from '../lib/merry-track';
import MerrySleighRun from './MerrySleighRun';

function clock(value) {
  const s = Math.max(0, Math.floor(Number.isFinite(value) ? value : 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function Icon({ type }) {
  const paths = {
    play: <path d="m8 5 11 7-11 7Z" />,
    pause: <path d="M7 5h3v14H7zM14 5h3v14h-3z" />,
    stop: <path d="M6 6h12v12H6z" />,
    back: <path d="M11 6 4 12l7 6zM20 6l-7 6 7 6z" />,
    download: <path d="M12 3v12m-5-5 5 5 5-5M5 16v5h14v-5" />,
    volume: <path d="m11 4-6 5H2v6h3l6 5ZM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" />,
    mute: <path d="m11 4-6 5H2v6h3l6 5ZM16 9l6 6m0-6-6 6" />,
  };
  const filled = ['play', 'pause', 'stop', 'back'].includes(type);
  return <svg viewBox="0 0 24 24" width="22" height="22" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[type]}</svg>;
}

const BULB_COLORS = ['#ff2020', '#18e04a', '#2b7bff', '#ffd400'];
const bulbs = (n) => Array.from({ length: n }, (_, i) => ({ color: BULB_COLORS[i % 4], delay: `${(i % 4) * 0.35}s`, tilt: `${((i * 37) % 50) - 25}deg` }));
const BULBS = bulbs(14);

function LightString({ count = 14, className = '' }) {
  return <div className={`${styles.wire} ${className}`} aria-hidden="true">
    {bulbs(count).map((b, i) => <i key={i} style={{ '--c': b.color, '--d': b.delay, '--t': b.tilt }} />)}
  </div>;
}

function Silly({ text }) {
  return [...text].map((ch, i) => ch === ' ' ? ' ' : <span key={i} style={{ '--c': BULB_COLORS[i % 4], '--r': `${((i * 53) % 18) - 9}deg`, '--d': `${(i % 5) * 0.12}s` }}>{ch}</span>);
}

// Plays the title card once, holds the last frame, fades and plays it again.
function TitleVideo({ src, poster, title }) {
  const ref = useRef(null);
  const [fade, setFade] = useState(false);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    let t1, t2;
    const onEnded = () => {
      t1 = setTimeout(() => {
        setFade(true);
        t2 = setTimeout(() => {
          v.currentTime = 0;
          v.play().catch(() => {});
          setFade(false);
        }, 450);
      }, TITLE_HOLD_MS);
    };
    v.addEventListener('ended', onEnded);
    v.play().catch(() => {});
    return () => { v.removeEventListener('ended', onEnded); clearTimeout(t1); clearTimeout(t2); };
  }, [src]);
  return <video ref={ref} className={`${styles.titleVideo} ${fade ? styles.titleFade : ''}`} src={src} poster={poster || undefined} autoPlay muted playsInline preload="auto" aria-label={title} />;
}

const TITLE_HOLD_MS = 5000;

function Cane({ src, side }) {
  if (src) return <img className={`${styles.cane} ${styles.caneArt}`} src={src} alt="" aria-hidden="true" />;
  const cls = `${styles.cane} ${side === 'right' ? styles.caneRight : ''}`;
  return <svg className={cls} viewBox="0 0 40 100" aria-hidden="true">
    <defs><pattern id={`stripe-${side}`} width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="#fff" /><rect width="5" height="10" fill="#e3001b" /></pattern></defs>
    <path d="M30 96V30a12 12 0 0 0-24 0v6" fill="none" stroke="#7a0000" strokeWidth="11" strokeLinecap="round" />
    <path d="M30 96V30a12 12 0 0 0-24 0v6" fill="none" stroke={`url(#stripe-${side})`} strokeWidth="8" strokeLinecap="round" />
  </svg>;
}

function TitleArt({ src, poster, keyVideo, title }) {
  // SLOT: Trav's animated lit-up title. Set titleArt (and titleKeyVideo) in lib/merry-chrih-muss.js.
  if (keyVideo) return <div className={styles.titleArt} data-slot="title-art"><MerryKeyedTitle video={keyVideo} fallback={src} title={title} className={styles.keyedTitle} canvasClassName={styles.keyedCanvas} /></div>;
  if (src) {
    const isVideo = /\.(webm|mp4|mov)$/i.test(src);
    return <div className={`${styles.titleArt} ${isVideo ? styles.titleArtVideo : ''}`} data-slot="title-art">
      {isVideo
        ? <TitleVideo src={src} poster={poster} title={title} />
        : <img src={src} alt={title} />}
    </div>;
  }
  return <div className={styles.titleArt} data-slot="title-art">
    <LightString count={BULBS.length} />
    <h1 className={styles.placeholderTitle} aria-label="Merry Chrih-Muss"><span className={styles.line}><Silly text="MERRY" /></span><span className={styles.line}><Silly text="CHRIH-MUSS!!" /></span></h1>
  </div>;
}

export default function MerryExperience({ fontClass = '', title, artist, audioSrc, downloadName, titleArt, titleArtPoster, titleKeyVideo, candyCanes, downloadPlate, playerSkin, skinWindow, driverSprite, backdrop, roads, videoSrc, videoPoster }) {
  const audio = useRef(null);
  const musicVideo = useRef(null);
  // Counters for the admin page: one per page visit, one per new playback, one per download tap.
  const playCounted = useRef(false);
  const videoCounted = useRef(false);
  useEffect(() => { merryTrack('visit', { source: merrySource() }); }, []);
  const [playing, setPlaying] = useState(false);
  const [transport, setTransport] = useState(null);
  const [loop, setLoop] = useState(true); // repeat on: the song goes straight back to the start
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(82);
  const [status, setStatus] = useState('');
  // The track can finish loading its length before the page wakes up, so read it once on mount too.
  useEffect(() => {
    const el = audio.current;
    if (el && el.readyState >= 1 && Number.isFinite(el.duration)) setDuration(el.duration);
  }, []);
  const pct = duration > 0 ? Math.min(100, (current / duration) * 100) : 0;

  async function play() {
    const el = audio.current; if (!el) return;
    setStatus('');
    setMerryVolume(el, volume / 100);
    connectMerryAudio(el); // must happen during the tap, before play(), for iPhones
    if (musicVideo.current && !musicVideo.current.paused) musicVideo.current.pause(); // one song at a time
    try { await el.play(); setTransport('play'); }
    catch { setStatus('Playback could not start. Tap play to try again.'); }
  }
  function stop() {
    const el = audio.current; if (!el) return;
    el.pause(); el.currentTime = 0; setCurrent(0); setTransport('stop'); playCounted.current = false;
  }
  function seekBy(delta) {
    const el = audio.current; if (!el) return;
    const max = Number.isFinite(el.duration) ? el.duration : Infinity;
    el.currentTime = Math.min(max, Math.max(0, (el.currentTime || 0) + delta));
  }
  // Only one track on this disc, so previous/next start it over.
  function restart() {
    const el = audio.current; if (!el) return;
    el.currentTime = 0; setCurrent(0);
    if (!playing) play();
  }
  function seekTo(event) {
    const el = audio.current; if (!el || !duration) return;
    const box = event.currentTarget.getBoundingClientRect();
    el.currentTime = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)) * duration;
  }
  function changeVolume(value) {
    setVolume(value);
    setMerryVolume(audio.current, value / 100);
  }
  const win = skinWindow || {};

  return <div className={`${styles.page} ${fontClass}`}>
    <div className={styles.snow} aria-hidden="true" />
    <LightString count={22} className={styles.topLights} />
    <div className={styles.eyebrow}><span className={styles.dot} /> Merry Chrih-Musss from XRKR80HD <span className={styles.dot} /></div>

    <section className={styles.stage} aria-label={`${title} player`}>
      <TitleArt src={titleArt} poster={titleArtPoster} keyVideo={titleKeyVideo} title={title} />

      <div className={styles.radio}>
        {/* SLOT: player skin with the center screen cut out. Set playerSkin + skinWindow in lib/merry-chrih-muss.js. */}
        <div className={styles.skin} data-slot="player-skin">
          <img className={styles.skinImage} src={playerSkin} alt="Merry Chrih-Muss Radio player" width="1728" height="576" />
          <MerryBulbs audioRef={audio} playing={playing} />
          <div className={styles.display} style={{ left: win.left, right: win.right, top: win.top, bottom: win.bottom }}>
            <MerrySleighRun audioRef={audio} playing={playing} driverSprite={driverSprite} backdrop={backdrop} roads={roads} />
            {/* The screen shows only the road and Trav; the time and progress sit under the player. */}
          </div>
        </div>

        <div className={styles.timeBar}>
          <span>{clock(current)}</span>
          <div className={styles.dispTrack} onClick={seekTo} role="presentation"><span style={{ width: `${pct}%` }} /></div>
          <span>{clock(duration)}</span>
        </div>

        <div className={styles.buttons} role="group" aria-label="Merry Chrih-Muss Radio controls">
          <button type="button" className={styles.btn} aria-label="Back 10 seconds" onClick={() => seekBy(-10)}>{'<<'}</button>
          <button type="button" className={styles.btn} aria-label="Previous track (starts it over)" onClick={restart}>{'<'}</button>
          <button type="button" className={`${styles.btn} ${playing ? styles.isPlaying : ''}`} aria-label={playing ? 'Pause' : 'Play'} onClick={() => (playing ? audio.current.pause() : play())}>{playing ? '\u275A\u275A' : '\u25B6'}</button>
          <button type="button" className={`${styles.btn} ${transport === 'stop' && !playing ? styles.isStopped : ''}`} aria-label="Stop" onClick={stop}>{'\u25A0'}</button>
          <button type="button" className={styles.btn} aria-label="Next track (starts it over)" onClick={restart}>{'>'}</button>
          <button type="button" className={styles.btn} aria-label="Forward 10 seconds" onClick={() => seekBy(10)}>{'>>'}</button>
          <button type="button" className={`${styles.btn} ${loop ? styles.isLoop : ''}`} aria-label={loop ? 'Repeat on' : 'Repeat off'} aria-pressed={loop} title={loop ? 'Repeat on' : 'Repeat off'} onClick={() => setLoop((v) => !v)}>{loop ? '\u221E' : '\u27F3'}</button>
        </div>

        {/* SLOT: candy canes on both sides of the download button. Set candyCane in lib/merry-chrih-muss.js (one cane, hook facing in on the left; the right one is mirrored). */}
        <div className={styles.downloadRow}>
          <Cane src={candyCanes?.left} side="left" />
          <a className={`${styles.bigDownload} ${downloadPlate ? styles.plated : ''}`} href={audioSrc} download={downloadName} onClick={() => merryTrack('download')} style={downloadPlate ? { backgroundImage: `url(${downloadPlate})` } : undefined}>
            {!downloadPlate && ['top', 'bottom'].map((edge, e) => <span key={edge} className={`${styles.chase} ${styles[edge]}`} aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} style={{ '--c': BULB_COLORS[(i + e) % 4], '--d': `${((i + e) % 4) * 0.18}s` }} />)}</span>)}
            <em>FREE</em><span className={styles.dlText}>DOWNLOAD HERE!</span><Icon type="download" />
          </a>
          <Cane src={candyCanes?.right} side="right" />
        </div>

        <div className={styles.volumeWrap}>
          <span className={styles.volLabel}>VOL {String(volume).padStart(2, '0')}</span>
          <div className={styles.volMeter} aria-hidden="true"><span style={{ width: `${volume}%` }} /></div>
          <input className={styles.volInput} type="range" min="0" max="100" step="1" value={volume} aria-label="Volume" style={{ '--progress': `${volume}%` }} onChange={(e) => changeVolume(Number(e.target.value))} />
        </div>

        <audio ref={audio} src={audioSrc} preload="auto" loop={loop}
          onPlay={() => { setPlaying(true); setTransport('play'); if (!playCounted.current) { playCounted.current = true; merryTrack('play'); } }} onPause={() => setPlaying(false)} onEnded={() => { setPlaying(false); setCurrent(0); setTransport(null); playCounted.current = false; }}
          onTimeUpdate={() => { const el = audio.current; setCurrent(el.currentTime); if (!duration && Number.isFinite(el.duration)) setDuration(el.duration); }}
          onLoadedMetadata={() => setDuration(audio.current.duration)} onDurationChange={() => setDuration(audio.current.duration)}
          onError={() => { setPlaying(false); setStatus('The track could not load. Please refresh and try again.'); }} />
      </div>
      <p className={styles.status} role="status" aria-live="polite">{status}</p>
    </section>

    {/* SLOT: music video. Set videoSrc in lib/merry-chrih-muss.js. */}
    <section className={styles.videoSection} aria-label={`${title} video`} data-slot="video">
      <div className={styles.sectionLabel}><span>Watch the video</span></div>
      {videoSrc
        ? <video ref={musicVideo} className={styles.video} src={videoSrc} poster={videoPoster || undefined} controls playsInline preload="metadata" onPlay={() => { const el = audio.current; if (el && !el.paused) { el.pause(); setTransport('pause'); } if (!videoCounted.current) { videoCounted.current = true; merryTrack('video_play'); } }} onEnded={() => { videoCounted.current = false; }} />
        : <div className={styles.videoPlaceholder} aria-hidden="true"><span className={styles.reel} /></div>}
    </section>

    <footer className={styles.footer}><span>MERRY CHRIH-MUSS FROM XRKR80HD</span><span>TURN IT UP. ANNOY YOUR NEIGHBORS.</span></footer>
  </div>;
}
