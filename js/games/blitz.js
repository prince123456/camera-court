import { C, clamp, pick, text, label, disc, face, TAU } from '../draw.js';
import { needFace } from './common.js';

const avg = (s, k) => ((s[k + 'Left'] || 0) + (s[k + 'Right'] || 0)) / 2;
// Each reading is 0..1 where 1 means "that's the face".
export const FACES = [
  { name: 'Big smile', art: { smile: 1 }, read: f => avg(f.shapes, 'mouthSmile') / .55 },
  { name: 'Jaw drop', art: { jaw: 1, brow: .6 }, read: f => f.shapes.jawOpen / .5 },
  { name: 'Kiss', art: { pucker: 1 }, read: f => (f.shapes.jawOpen > .3 ? 0 : f.shapes.mouthPucker / .75) },
  { name: 'Eyebrows up', art: { brow: 1 }, read: f => (f.shapes.browInnerUp + avg(f.shapes, 'browOuterUp')) / 2 / .5 },
  { name: 'Eyes shut', art: { blinkL: 1, blinkR: 1 }, read: f => Math.min(f.shapes.eyeBlinkLeft, f.shapes.eyeBlinkRight) / .5 },
  { name: 'Wink', art: { blinkL: 1, smile: .4 }, read: f => Math.abs(f.shapes.eyeBlinkLeft - f.shapes.eyeBlinkRight) / .28 },
  { name: 'Tilt left', art: { roll: -24 }, read: f => -f.roll / 17 },
  { name: 'Tilt right', art: { roll: 24 }, read: f => f.roll / 17 },
];
export default {
  id: 'blitz', name: 'Face Blitz', bg: C.maize, fg: C.ink, tracker: 'face', duration: 45, dim: .08,
  frame: 'Works sitting at a desk',
  blurb: 'Copy each face as fast as you can. Dignity is not scored.',
  steps: ['Match the face shown and hold it for a moment.', 'Faster matches score more.', 'Stuck on one? It moves on after 6 seconds, or press S.'],
  ready: needFace,

  create(S) {
    const draw = prev => pick(FACES.filter(f => f !== prev));
    let cur = draw(), next = draw(cur), t = 0, held = 0, level = 0, streak = 0, rest = 0;
    const advance = () => { cur = next; next = draw(cur); t = held = level = 0; rest = .25; };
    return {
      get debug() { return { cur, level }; },
      skip() { streak = 0; advance(); },
      update(dt, { face: f }) {
        if (!f) return;
        if ((rest -= dt) > 0) return;
        t += dt; level = clamp(cur.read(f) || 0, 0, 1);
        held = level >= 1 ? held + dt : Math.max(0, held - dt);
        if (held > .3) {
          streak++;
          const pts = 10 + Math.round(Math.max(0, 4 - t) * 5) + Math.min(streak, 10);
          S.add(pts, f.x, f.y - f.size * .7); S.burst(f.x, f.y, C.maize, 20); S.sfx.good(streak); advance();
        } else if (t > 6) { S.pop(f.x, f.y - f.size * .7, 'Next one', C.line); this.skip(); }
      },
      draw(g) {
        const u = S.u, wide = S.w > S.h * 1.2, r = (wide ? 17 : 12) * u, x = wide ? 25 * u : S.w / 2, y = wide ? S.h * .48 : 38 * u;
        disc(g, x, y, r * 1.16, C.ink);
        g.strokeStyle = C.mint; g.lineWidth = r * .14; g.beginPath(); g.arc(x, y, r * 1.1, -TAU / 4, -TAU / 4 + TAU * level); g.stroke();
        face(g, x, y, r, cur.art); label(g, cur.name, x, y + r * 1.6, 7 * u, C.line, C.ink);
        const nx = wide ? x : S.w - 14 * u, ny = wide ? y + r * 2.5 : y;
        face(g, nx, ny, r * .34, next.art, C.line);
      },
    };
  },
  art(g, w, h, t) {
    const r = Math.min(w * .3, h * .38), f = FACES[Math.floor(t / 1.1) % FACES.length], k = Math.min(1, (t / 1.1 % 1) * 5);
    const e = Object.fromEntries(Object.entries(f.art).map(([n, v]) => [n, v * k]));
    face(g, w / 2, h * .52, r, e, C.line);
  },
};
