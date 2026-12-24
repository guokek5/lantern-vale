// Tiny synthesized chimes and hoofbeats: no audio files, everything is WebAudio.
let ctx = null;
function ensure() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { /* silent */ } }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur = 0.18, type = 'sine', gain = 0.08, delay = 0) {
  const c = ensure(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  const t = c.currentTime + delay;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  start: () => { tone(523, 0.25); tone(659, 0.25, 'sine', 0.08, 0.12); tone(784, 0.4, 'sine', 0.09, 0.24); },
  shard: () => { tone(1318, 0.22, 'triangle', 0.09); tone(1760, 0.3, 'triangle', 0.07, 0.08); },
  quest: () => { [587, 740, 880, 1175].forEach((f, i) => tone(f, 0.3, 'triangle', 0.09, i * 0.11)); },
  beacon: () => { tone(392, 0.7, 'sine', 0.1); tone(587, 0.7, 'sine', 0.08, 0.15); tone(784, 0.9, 'sine', 0.08, 0.3); },
  mount: () => { tone(330, 0.15, 'triangle', 0.08); tone(440, 0.2, 'triangle', 0.08, 0.1); },
  step: ride => tone(ride ? 140 : 190, 0.07, 'triangle', 0.025),
  win: () => { [523, 659, 784, 1047, 1318].forEach((f, i) => tone(f, 0.5, 'triangle', 0.1, i * 0.16)); },
};
