import { C, clamp, rand, shuffle, label, text, wrap, disc, path, face, lerp } from '../draw.js';
import { needFace } from './common.js';

const LINES = [
  'A pigeon has been promoted to regional manager.', 'Your left sock has filed a complaint about your right sock.',
  'Please remain calm. The potato can sense fear.', 'Local cheese refuses to comment.',
  'This is a very serious moustache.', 'Say "wobbly spoon" in your head. Slowly.',
  'A goose is now your emergency contact.', 'Scientists confirm: elbows are just arm knees.',
  'Your microwave knows what you did.', 'The meeting could have been a sandwich.',
  'Somewhere, a cow is wearing your jumper.', 'Your spirit animal is a damp towel.',
  'Breaking news: man defeated by fitted sheet.', 'The penguins have voted. You are not invited.',
  'Think about how fish say good morning.', 'Your shadow has asked for a day off.',
  'A tiny man in your fridge switches the light off.', 'Grandma just beat the final boss.',
  'The banana has been watching this whole time.', 'You are being judged by three hamsters in suits.',
  'Your chair makes that noise on purpose.', 'An owl has requested your wifi password. Who? Exactly.',
];
export const grin = s => Math.max((s.mouthSmileLeft + s.mouthSmileRight) / 2, (s.jawOpen || 0) * .6);

export default {
  id: 'laugh', name: 'Don’t Laugh', bg: C.green, fg: C.line, tracker: 'face', suffix: 's', dim: .05,
  frame: 'Works sitting at a desk',
  blurb: 'Keep a straight face through terrible jokes and silly props. One grin ends it.',
  steps: ['Relax your face during the countdown. That’s your neutral.', 'The meter on the left shows how close you are to cracking.', 'It gets stricter every 10 seconds.'],
  ready: needFace,

  create(S) {
    let base = null, n = 0, level = 0, over = 0, t = 0, prop = -1, bag = shuffle(LINES), line = '';
    const next = () => { if (!bag.length) bag = shuffle(LINES); line = bag.pop(); prop++; t = 0; S.sfx.say(line); };
    return {
      get debug() { return { base, level }; },
      update(dt, { face: f }) {
        if (!f) return;
        const v = grin(f.shapes);
        if (n < 20) { base = ((base ?? 0) * n + v) / (n + 1); n++; S.t = 0; return; }  // measure neutral first
        if (!line) next();
        base = Math.min(base, .45);
        t += dt; if (t > 5) next();
        const limit = Math.max(.2, .42 - Math.floor(S.t / 10) * .035);
        level = lerp(level, clamp((v - base) / limit, 0, 1.2), .4);
        S.score = Math.floor(S.t);
        over = level >= 1 ? over + dt : 0;
        if (over > .18) S.end('You cracked');
      },
      draw(g, { face: f }) {
        const u = S.u;
        if (f) props[Math.max(0, prop) % props.length](g, f, S.t);
        const x = 5 * u, y = S.h * .22, h = S.h * .5, k = clamp(level, 0, 1);
        g.fillStyle = C.ink; g.fillRect(x - u, y - u, 7 * u, h + 2 * u);
        g.fillStyle = k > .7 ? C.orange : k > .4 ? C.maize : C.mint; g.fillRect(x, y + h * (1 - k), 5 * u, h * k);
        face(g, x + 2.5 * u, y - 6 * u, 4 * u, { smile: 1 });
        if (!line) return label(g, 'Neutral face', S.w / 2, S.h - 16 * u, 7 * u, C.line, C.ink);
        const size = 6.4 * u, rows = wrap(g, line, S.w * .7, size);
        rows.forEach((r, i) => label(g, r, S.w / 2, S.h - 8 * u - (rows.length - 1 - i) * size * 1.34, size, C.line, C.ink));
      },
    };
  },
  art(g, w, h, t) {
    const r = Math.min(w * .3, h * .38), k = Math.max(0, Math.sin(t * 1.3)) ** 6, x = w / 2 + Math.sin(t * 40) * k * 2, y = h * .52;
    face(g, x, y, r, { smile: k * .7 });
    eyes(g, { x: x - r * .36, y: y - r * .14 }, { x: x + r * .36, y: y - r * .14 }, r * .24, t);
    tache(g, x, y + r * .22, r * .5, 0);
  },
};
/* Cartoon stickers that follow the face */
function eyes(g, a, b, r, t) { [a, b].forEach((p, i) => { disc(g, p.x, p.y, r, '#fff', C.ink, r * .12); disc(g, p.x + Math.cos(t * 5 + i * 2) * r * .45, p.y + Math.sin(t * 6 + i) * r * .45, r * .45, C.ink); }); }
function tache(g, x, y, s, roll) {
  g.save(); g.translate(x, y); g.rotate(roll * Math.PI / 180); g.fillStyle = C.ink;
  for (const d of [-1, 1]) { g.beginPath(); g.moveTo(0, -s * .12); g.bezierCurveTo(d * s * .5, -s * .5, d * s * .8, s * .3, d * s * 1.25, -s * .3); g.bezierCurveTo(d * s * 1.1, s * .55, d * s * .3, s * .5, 0, s * .15); g.fill(); }
  g.restore();
}
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const props = [
  (g, f) => { const p = mid(f.pts[1], f.pts[0]); tache(g, p.x, p.y, f.size * .24, f.roll); },
  (g, f, t) => eyes(g, mid(f.pts[33], f.pts[133]), mid(f.pts[362], f.pts[263]), f.size * .15, t),
  (g, f, t) => { // propeller hat
    g.save(); g.translate(f.pts[10].x, f.pts[10].y); g.rotate(f.roll * Math.PI / 180); const s = f.size * .34;
    [C.orange, C.maize, C.sky, C.pink].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, s, Math.PI + i * Math.PI / 4, Math.PI + (i + 1) * Math.PI / 4); g.fill(); });
    g.fillStyle = C.ink; g.fillRect(-s * .04, -s * 1.3, s * .08, s * .35); g.beginPath(); g.ellipse(0, -s * 1.3, s * Math.abs(Math.cos(t * 9)), s * .08, 0, 0, 7); g.fill(); g.restore();
  },
  (g, f) => { disc(g, f.pts[1].x, f.pts[1].y, f.size * .12, C.orange, C.ink, f.size * .012); disc(g, f.pts[1].x - f.size * .04, f.pts[1].y - f.size * .04, f.size * .025, C.line); },
  (g, f, t) => { // a small duck commuting across the forehead
    const w = f.size * .7, x = f.pts[10].x + ((t * .25 % 1) - .5) * w, y = f.pts[10].y - f.size * .06 + Math.abs(Math.sin(t * 9)) * -f.size * .03, s = f.size * .09;
    disc(g, x, y, s, C.maize); disc(g, x + s, y - s * .9, s * .6, C.maize); disc(g, x + s * 1.15, y - s, s * .12, C.ink);
    g.fillStyle = C.orange; g.beginPath(); g.moveTo(x + s * 1.5, y - s * 1.1); g.lineTo(x + s * 2.1, y - s * .8); g.lineTo(x + s * 1.5, y - s * .6); g.fill();
  },
];
