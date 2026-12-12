// Procedural WebAudio blips — no audio files. Created on first user gesture.
let ctx = null;
export function ensureAudio() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}
function tone(freq, dur, type = 'sine', gain = 0.08, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}
export function playSound(name, muted) {
  if (muted || !ctx) return;
  if (name === 'hit') { tone(160, 0.14, 'sawtooth', 0.09); tone(90, 0.2, 'square', 0.06, 0.03); }
  else if (name === 'play') tone(520, 0.12, 'triangle', 0.07);
  else if (name === 'denied') tone(130, 0.18, 'square', 0.06);
  else if (name === 'turn') tone(330, 0.14, 'triangle', 0.06);
  else if (name === 'win') [523, 659, 784].forEach((f, i) => tone(f, 0.24, 'triangle', 0.09, i * 0.11));
  else if (name === 'victory') [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.34, 'triangle', 0.09, i * 0.14));
  else if (name === 'dead') [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.09, i * 0.2));
  else if (name === 'coin') { tone(990, 0.1, 'sine', 0.07); tone(1320, 0.16, 'sine', 0.06, 0.06); }
}
