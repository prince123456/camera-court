import { C, clamp, label, shuffle, path, disc, text } from '../draw.js';

// Names the detector knows (COCO) mapped to what we ask for.
export const ITEMS = { cup: 'a cup or mug', bottle: 'a bottle', book: 'a book', 'cell phone': 'a phone', keyboard: 'a keyboard', mouse: 'a computer mouse', remote: 'a remote control', spoon: 'a spoon', fork: 'a fork', scissors: 'scissors', chair: 'a chair', 'potted plant': 'a potted plant', backpack: 'a backpack', banana: 'a banana', apple: 'an apple', orange: 'an orange', laptop: 'a laptop', 'teddy bear': 'a teddy bear', toothbrush: 'a toothbrush', clock: 'a clock', bowl: 'a bowl', handbag: 'a handbag', umbrella: 'an umbrella', 'wine glass': 'a wine glass', tie: 'a tie' };
const EASY = ['cup', 'bottle', 'book', 'cell phone', 'chair', 'keyboard', 'mouse', 'laptop', 'remote', 'spoon'];

export default {
  id: 'hunt', name: 'Scavenger Hunt', bg: C.court, fg: C.line, tracker: 'objects', duration: 60, rear: true, dim: 0,
  frame: 'Uses things around your home',
  blurb: 'Race to show the camera what it asks for. Every find buys you more time.',
  steps: ['Fetch the item and hold it up to the camera.', 'Each find adds 10 seconds. After four, you need two things at once.', 'Don’t own one? Press S to skip for 5 seconds.'],

  create(S) {
    let easy = shuffle(EASY), rest = shuffle(Object.keys(ITEMS).filter(k => !EASY.includes(k))), done = 0, want = [], held = 0, t = 0, seen = [];
    const draw = () => {
      if (!easy.length) easy = shuffle(EASY.filter(k => !want.includes(k)));
      if (!rest.length) rest = shuffle(Object.keys(ITEMS).filter(k => !EASY.includes(k)));
      return done > 2 && Math.random() < .4 ? rest.pop() : easy.pop();
    };
    const next = () => { want = []; const a = draw(); want = [a]; if (done >= 4) { let b; do b = draw(); while (b === a); want.push(b); } held = t = 0; S.sfx.say('Find ' + want.map(k => ITEMS[k]).join(' and ')); };
    next();
    return {
      get debug() { return { want, held }; },
      skip() { S.timeLeft -= 5; S.sfx.bad(); next(); },
      update(dt, { objects }) {
        t += dt;
        seen = want.map(k => objects.some(o => o.label === k && o.score > .4));
        held = seen.every(Boolean) ? held + dt : Math.max(0, held - dt);
        if (held > .45) {
          done++; S.timeLeft = Math.min(90, S.timeLeft + 10);
          const pts = 50 * want.length + Math.round(Math.max(0, 20 - t) * 3);
          S.add(pts, S.w / 2, S.h * .4, `Found it +${pts}`); S.sfx.good(done); S.burst(S.w / 2, S.h * .4, C.maize, 24); next();
        }
      },
      draw(g, { objects }) {
        const u = S.u;
        for (const o of objects) {
          const hit = want.includes(o.label);
          if (o.label === 'person') continue;
          brackets(g, o.x, o.y, o.w, o.h, hit ? C.maize : C.line, u * (hit ? 1.4 : .6));
          label(g, o.label, clamp(o.x, 0, S.w - 20 * u), Math.max(o.y, 4 * u), 3.6 * u, hit ? C.maize : C.ink, hit ? C.ink : C.line, 'left');
        }
        label(g, 'Show me', S.w / 2, S.h - 25 * u, 4.5 * u);
        want.forEach((k, i) => label(g, ITEMS[k], S.w / 2 + (want.length > 1 ? (i ? 1 : -1) * Math.min(S.w * .24, 40 * u) : 0), S.h - 14 * u, Math.min(want.length > 1 ? 6.5 * u : 10 * u, S.w * .07), seen[i] ? C.maize : C.line, C.ink));
      },
    };
  },
  art(g, w, h, t) {
    const i = Math.floor(t / 1.5) % 3, k = clamp((t / 1.5 % 1) * 4, 0, 1), s = Math.min(w, h * 1.2) * .2, x = w / 2, y = h * .52, m = 1.9 - .45 * k;
    g.fillStyle = C.line; g.strokeStyle = C.line; g.lineWidth = s * .2;
    if (i === 0) { g.fillRect(x - s * .8, y - s * .7, s * 1.3, s * 1.4); g.beginPath(); g.arc(x + s * .5, y, s * .4, -1.57, 1.57); g.stroke(); }
    if (i === 1) { g.fillRect(x - s * .7, y - s * .9, s * 1.4, s * 1.8); g.fillStyle = C.orange; g.fillRect(x - s * .5, y - s * .9, s * .16, s * 1.8); g.fillStyle = C.court; g.fillRect(x - s * .1, y - s * .5, s * .6, s * .16); g.fillRect(x - s * .1, y - s * .2, s * .4, s * .16); }
    if (i === 2) { g.fillStyle = C.orange; g.fillRect(x - s * .5, y + s * .1, s, s * .8); g.strokeStyle = C.mint; g.lineCap = 'round'; [-.7, 0, .7].forEach(a => { g.beginPath(); g.moveTo(x, y + s * .05); g.quadraticCurveTo(x + a * s * .2, y - s * .6, x + a * s, y - s * .85); g.stroke(); }); }
    brackets(g, x - s * m, y - s * m * .82, s * m * 2, s * m * 1.64, C.maize, s * .13);
  },
};
function brackets(g, x, y, w, h, color, lw) {
  const c = Math.min(w, h) * .22;
  for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x + w, y + h, -1, -1], [x, y + h, 1, -1]])
    path(g, [{ x: cx + dx * c, y: cy }, { x: cx, y: cy }, { x: cx, y: cy + dy * c }], color, lw);
}
