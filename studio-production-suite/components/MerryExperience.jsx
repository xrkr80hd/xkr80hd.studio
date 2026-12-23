'use client';
import { useRef, useState } from 'react';
import styles from '../app/merry-chrih-muss/merry.module.css';

function time(value) {
  const s = Math.floor(Number.isFinite(value) ? value : 0);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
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

function TitleArt({ src, title }) {
  // SLOT: Trav's animated lit-up title. Set titleArt in lib/merry-chrih-muss.js.
  if (src) {
    const isVideo = /\.(webm|mp4|mov)$/i.test(src);
    return <div className={styles.titleArt} data-slot="title-art">
      {isVideo
        ? <video src={src} autoPlay muted loop playsInline aria-label={title} />
        : <img src={src} alt={title} />}
    </div>;
  }
  return <div className={styles.titleArt} data-slot="title-art">
    <LightString count={BULBS.length} />
    <h1 className={styles.placeholderTitle} aria-label="Merry Chrih-Muss"><span className={styles.line}><Silly text="MERRY" /></span><span className={styles.line}><Silly text="CHRIH-MUSS!!" /></span></h1>
  </div>;
}

export default function MerryExperience({ fontClass = '', title, artist, audioSrc, downloadName, titleArt, playerSkin, videoSrc, videoPoster }) {
  const audio = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [muted, setMuted] = useState(false);
  const [status, setStatus] = useState('');
  const pct = duration > 0 ? Math.min(100, (current / duration) * 100) : 0;

  async function toggle() {
    const el = audio.current;
    if (!el) return;
    if (playing) { el.pause(); return; }
    setStatus('');
    try { el.volume = volume; await el.play(); }
    catch { setStatus('Playback could not start. Tap play to try again.'); }
  }
  function stop() {
    const el = audio.current; if (!el) return;
    el.pause(); el.currentTime = 0; setCurrent(0); setPlaying(false);
  }
  function restart() {
    const el = audio.current; if (!el) return;
    el.currentTime = 0; setCurrent(0);
  }
  function changeVolume(value) {
    setVolume(value); setMuted(value === 0);
    if (audio.current) { audio.current.volume = value; audio.current.muted = value === 0; }
  }
  function toggleMute() {
    const next = !muted; setMuted(next);
    if (audio.current) audio.current.muted = next;
  }

  return <div className={`${styles.page} ${fontClass}`}>
    <div className={styles.snow} aria-hidden="true" />
    <LightString count={22} className={styles.topLights} />
    <div className={styles.eyebrow}><span className={styles.dot} /> A VERY SILLY CHRISTMAS TRACK <span className={styles.issue}>{artist} / HOLIDAY 2026</span></div>

    <section className={styles.stage} aria-label={`${title} player`}>
      <TitleArt src={titleArt} title={title} />

      {/* SLOT: Trav's player skin image. Set playerSkin in lib/merry-chrih-muss.js. */}
      <div className={styles.playerWrap}>
      <LightString count={16} className={styles.playerLightsTop} />
      <div className={`${styles.player} ${playerSkin ? styles.skinned : ''}`} style={playerSkin ? { '--skin': `url(${playerSkin})` } : undefined} data-slot="player-skin">
        <div className={styles.display}>
          <div className={styles.readout}>
            <span className={styles.readoutTop}>{playing ? '♪ NOW PLAYING' : current > 0 ? 'PAUSED' : 'READY'} · TRK 01/01</span>
            <strong>{title}</strong>
            <span className={styles.readoutArtist}>{artist}</span>
          </div>
          <div className={`${styles.eq} ${playing ? styles.eqOn : ''}`} aria-hidden="true">
            {[60, 90, 45, 100, 70, 85, 50, 95, 65, 80].map((h, i) => <i key={i} style={{ '--h': `${h}%`, '--d': `${i * 0.07}s` }} />)}
          </div>
        </div>

        <div className={styles.progress}>
          <span>{time(current)}</span>
          <input aria-label="Track position" type="range" min="0" max={Number.isFinite(duration) ? duration : 0} step="0.1"
            value={Math.min(current, Number.isFinite(duration) ? duration : 0)} disabled={!duration}
            style={{ '--progress': `${pct}%` }}
            onChange={(e) => { const v = Number(e.target.value); audio.current.currentTime = v; setCurrent(v); }} />
          <span>{time(duration)}</span>
        </div>

        <div className={styles.controls}>
          <button type="button" className={styles.btn} onClick={restart} aria-label="Back to start" title="Back to start"><Icon type="back" /></button>
          <button type="button" className={`${styles.btn} ${styles.play}`} onClick={toggle} aria-label={playing ? `Pause ${title}` : `Play ${title}`} title={playing ? 'Pause' : 'Play'}><Icon type={playing ? 'pause' : 'play'} /></button>
          <button type="button" className={styles.btn} onClick={stop} aria-label="Stop" title="Stop"><Icon type="stop" /></button>
          <div className={styles.volume}>
            <button type="button" className={styles.btn} onClick={toggleMute} aria-label={muted ? 'Unmute' : 'Mute'} title={muted ? 'Unmute' : 'Mute'}><Icon type={muted ? 'mute' : 'volume'} /></button>
            <input aria-label="Volume" type="range" min="0" max="1" step="0.01" value={muted ? 0 : volume} style={{ '--progress': `${(muted ? 0 : volume) * 100}%` }} onChange={(e) => changeVolume(Number(e.target.value))} />
          </div>
          <a className={`${styles.btn} ${styles.download}`} href={audioSrc} download={downloadName} aria-label={`Download ${title}`} title="Download the track">
            <Icon type="download" /><span>GIMME IT</span>
          </a>
        </div>
        <audio ref={audio} src={audioSrc} preload="metadata"
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => { setPlaying(false); setCurrent(0); }}
          onTimeUpdate={() => setCurrent(audio.current.currentTime)}
          onLoadedMetadata={() => setDuration(audio.current.duration)} onDurationChange={() => setDuration(audio.current.duration)}
          onError={() => { setPlaying(false); setStatus('The track could not load. Please refresh and try again.'); }} />
      </div>
      <LightString count={16} className={styles.playerLightsBottom} />
      </div>
      <p className={styles.status} role="status" aria-live="polite">{status}</p>
    </section>

    {/* SLOT: music video. Set videoSrc in lib/merry-chrih-muss.js. */}
    <section className={styles.videoSection} aria-label={`${title} video`} data-slot="video">
      <div className={styles.sectionLabel}><span>02 / THE VIDEO</span><span>FREE DOWNLOAD ABOVE · YOURS TO KEEP</span></div>
      {videoSrc
        ? <video className={styles.video} src={videoSrc} poster={videoPoster || undefined} controls playsInline preload="metadata" />
        : <div className={styles.videoPlaceholder}><span className={styles.reel} aria-hidden="true" /><p>The video is on its way. Probably. Santa's editing it.</p></div>}
    </section>

    <footer className={styles.footer}><span>MERRY CHRIH-MUSS FROM XRKR80HD</span><span>TURN IT UP. ANNOY YOUR NEIGHBORS.</span></footer>
  </div>;
}
