'use client';
// One shared Web Audio analyser for the Merry Chrih-Muss player.
// Colors map to slices of the music: red = bass, green = low mids, blue = upper mids, yellow = highs.
const BANDS = { red: [1, 6], green: [7, 22], blue: [23, 70], yellow: [71, 180] };
let graph = null;
let cache = { at: -1, bands: null };
const peaks = { red: 60, green: 60, blue: 60, yellow: 60 };

// createMediaElementSource can only run once per <audio>, and only after a tap.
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

// Returns { red, green, blue, yellow } from 0 to 1, or null when nothing is playing.
export function readMerryBands(audioEl, now) {
  if (!graph || graph.el !== audioEl || audioEl.paused) return null;
  if (cache.at === now) return cache.bands;
  graph.analyser.getByteFrequencyData(graph.bins);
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
