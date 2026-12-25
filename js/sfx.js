// All sounds are synthesised, so there are no audio files to load.
let ac, on = localStorage.getItem('court.sound') !== 'off';
const ctx = () => { ac ??= new AudioContext(); if (ac.state === 'suspended') ac.resume(); return ac; };

function tone(f0, f1, dur, type = 'triangle', vol = .2, delay = 0) {
  if (!on) return;
  const c = ctx(), t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t); o.stop(t + dur);
}
function noise(dur, freq, vol = .25) {
  if (!on) return;
  const c = ctx(), b = c.createBuffer(1, c.sampleRate * dur, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
  s.connect(f).connect(g).connect(c.destination); s.start();
}
export const sfx = {
  get on() { return on; },
  toggle() { on = !on; localStorage.setItem('court.sound', on ? 'on' : 'off'); if (!on) window.speechSynthesis?.cancel(); return on; },
  unlock() { if (on) ctx(); },
  tick() { tone(660, 660, .09, 'square', .08); },
  go() { tone(990, 1320, .3, 'square', .1); },
  hit(n = 0) { noise(.12, 900, .5); tone(180 + n * 14, 70, .14, 'sine', .5); },
  bounce() { tone(320, 620, .13, 'sine', .3); },
  pop() { noise(.09, 5000, .4); },
  good(n = 0) { const f = 520 * 2 ** (Math.min(n, 12) / 12); tone(f, f, .12); tone(f * 1.5, f * 1.5, .2, 'triangle', .2, .09); },
  bad() { tone(200, 80, .35, 'sawtooth', .16); },
  warn() { tone(440, 440, .1, 'square', .1); tone(440, 440, .1, 'square', .1, .17); },
  whoosh() { noise(.45, 700, .4); },
  over() { [523, 440, 349, 262].forEach((f, i) => tone(f, f, .22, 'triangle', .2, i * .15)); },
  win() { [392, 523, 659, 784].forEach((f, i) => tone(f, f, .2, 'triangle', .2, i * .11)); },
  say(text) {
    if (!on || !window.speechSynthesis) return;
    speechSynthesis.cancel();
    speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  },
};
