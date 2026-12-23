'use client';
// One shared Web Audio analyser for the Merry Chrih-Muss player.
// Colors map to slices of the music: red = bass, green = low mids, blue = upper mids, yellow = highs.
const BANDS = { red: [1, 6], green: [7, 22], blue: [23, 70], yellow: [71, 180] };
let graph = null;
let cache = { at: -1, bands: null };
const peaks = { red: 60, green: 60, blue: 60, yellow: 60 };

// Call this right inside the play tap: iPhones only start audio graphs during a tap.
// createMediaElementSource can only run once per <audio>.
export function connectMerryAudio(audioEl) {
  if (!audioEl) return null;
  if (graph?.el === audioEl) {
    if (graph.ctx.state === 'suspended') graph.ctx.resume().catch(() => {});
    return graph;
  }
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
    graph = { el: audioEl, ctx, analyser, bins: new Uint8Array(analyser.frequencyBinCount) };
    return graph;
  } catch {
    return null;
  }
}

let silentFrames = 0;

// Some phones play the track but hand the analyser nothing but zeros.
// Then the lights fake it: a steady party beat built from the track's own clock.
export function fakeMerryBands(t) {
  const beat = (t * 2.1) % 1; // about 126 beats a minute
  const kick = Math.exp(-beat * 6);
  const wob = (k) => 0.5 + 0.5 * Math.sin(t * k + Math.sin(t * k * 0.37) * 2);
  return { red: kick, green: 0.35 + 0.65 * wob(3.1) * (0.6 + kick * 0.4), blue: 0.3 + 0.7 * wob(4.7), yellow: 0.25 + 0.75 * wob(7.3) };
}

// Returns { red, green, blue, yellow } from 0 to 1, or null when nothing is playing.
export function readMerryBands(audioEl, now) {
  if (!audioEl || audioEl.paused) return null;
  if (cache.at === now) return cache.bands;
  if (!graph || graph.el !== audioEl || graph.ctx.state !== 'running' || silentFrames > 20) {
    if (graph && graph.el === audioEl && graph.ctx.state === 'running' && silentFrames > 20) {
      // keep checking now and then in case real data shows up
      graph.analyser.getByteFrequencyData(graph.bins);
      if (graph.bins.some((v) => v > 0)) silentFrames = 0;
    }
    cache = { at: now, bands: fakeMerryBands(audioEl.currentTime || 0) };
    return cache.bands;
  }
  graph.analyser.getByteFrequencyData(graph.bins);
  if (graph.bins.every((v) => v === 0)) { silentFrames += 1; } else { silentFrames = 0; }
  const bands = {};
  for (const [color, [from, to]] of Object.entries(BANDS)) {
    let sum = 0;
    for (let k = from; k <= to; k += 1) sum += graph.bins[k];
    const avg = sum / (to - from + 1);
    peaks[color] = Math.max(avg, peaks[color] * 0.995, 25); // adaptive, so quiet parts still move
    bands[color] = Math.min(1, avg / peaks[color]);
  }
  cache = { at: now, bands };
  return bands;
}
