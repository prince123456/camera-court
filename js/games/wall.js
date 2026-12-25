import { C, clamp, lerp, dist, text, label, joints, path, disc, skeleton, figure, mixPose, pick, shuffle } from '../draw.js';
import { needUpperBody } from './common.js';

const P = {
  t: { l: [90, 90], r: [90, 90] }, y: { l: [145, 160], r: [145, 160] }, goal: { l: [90, 180], r: [90, 180] },
  cactus: { l: [90, 0], r: [90, 0] }, hero: { l: [48, -50], r: [48, -50] }, disco: { l: [140, 140], r: [40, 40] }, disco2: { l: [40, 40], r: [140, 140] },
  teapot: { l: [48, -50], r: [105, 165] }, zig: { l: [90, 180], r: [90, 0] }, zag: { l: [90, 0], r: [90, 180] },
  crown: { l: [125, 228], r: [125, 228] }, plane: { l: [90, 90], r: [90, 90], lean: 16 }, plane2: { l: [90, 90], r: [90, 90], lean: -16 },
};
const EASY = [P.t, P.y, P.goal, P.cactus, P.hero];

/** 0..1: how well the player's joints sit inside the hole. */
export function fit(b, j, sw) {
  let sum = 0, tot = 0;
  const near = (a, c, w) => { sum += w * clamp((sw * .95 - dist(a, c)) / (sw * .55), 0, 1); tot += w; };
  for (const s of ['left', 'right']) { near(b[s].wr, j[s].wr, 2); near(b[s].el, j[s].el, 1.5); near(b[s].sh, j[s].sh, .75); }
  near(b.nose, j.nose, 1);
  return sum / tot;
}

export default {
  id: 'wall', name: 'Hole in the Wall', bg: C.sky, fg: C.ink, tracker: 'pose', lives: 3, dim: .1,
  frame: 'Room for both arms',
  blurb: 'A wall is coming at you with a person-shaped hole. Be that person.',
  steps: ['Copy the outline before the wall arrives.', 'You may need to sidestep to line up.', 'Fit at least 65% of your joints to get through.'],
  ready: (inp, S) => needUpperBody(inp, S) || (inp.pose.sw > S.w * .2 ? 'Step back so your arms fit in the picture.' : ''),
  preview: (g, inp, S) => inp.pose && skeleton(g, inp.pose, S.u),

  create(S, first) {
    let n = 0, w = null, sw = first?.pose?.sw || S.h * .2, home = first?.pose ? { x: first.pose.cx, y: first.pose.cy } : { x: S.w / 2, y: S.h * .5 }, bag = [];
    const cv = document.createElement('canvas');
    const colors = [C.maize, C.orange, C.pink, C.mint, C.sky];
    function next(b) {
      if (b) { sw = b.sw; home.y = b.cy; }
      if (!bag.length) bag = shuffle(n < 4 ? EASY : Object.values(P));
      const pose = bag.pop(), reach = sw * 2.15;
      const slide = n < 2 ? 0 : pick([-1, 0, 1]) * sw * 1.1;
      const lo = Math.min(reach, S.w / 2), x = clamp(home.x + slide, lo, S.w - lo);
      w = { j: joints(pose, x, home.y, sw), t: 0, T: Math.max(2.4, 5 - n * .2), color: colors[n % colors.length], fit: 0 };
      cut();
    }
    function cut() { // solid wall with the silhouette erased from it
      cv.width = S.w; cv.height = S.h;
      const c = cv.getContext('2d');
      c.fillStyle = w.color; c.fillRect(0, 0, S.w, S.h);
      c.strokeStyle = 'rgba(16,32,47,.18)'; c.lineWidth = S.u * .5;
      const bh = 9 * S.u;
      for (let y = 0, r = 0; y < S.h; y += bh, r++) { c.strokeRect(-9, y, S.w + 18, bh); for (let x = r % 2 * bh; x < S.w; x += bh * 2) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + bh); c.stroke(); } }
      c.globalCompositeOperation = 'destination-out'; hole(c, '#000', 0);
    }
    function hole(c, color, extra) {
      const { j } = w, lw = sw * .56 + extra;
      for (const s of [j.left, j.right]) path(c, [s.sh, s.el, s.wr], color, lw);
      path(c, [j.left.sh, j.right.sh], color, lw);
      path(c, [j.neck, j.hips, { x: j.hips.x, y: S.h + sw }], color, sw * 1.15 + extra);
      disc(c, j.nose.x, j.nose.y, sw * .5 + extra / 2, color);
      path(c, [j.nose, j.neck], color, sw * .45 + extra);
    }
    return {
      get debug() { return { w, sw }; },
      update(dt, { pose: b }) {
        if (!b) return;
        if (!w) next(b);
        w.t += dt;
        if (!w.result) {
          w.fit = fit(b, w.j, sw);
          if (w.t >= w.T) {
            const pct = Math.round(w.fit * 100), ok = pct >= 65;
            w.result = ok ? 'pass' : 'crash'; w.t = 0;
            if (ok) { n++; S.sfx.good(n); S.add(pct, S.w / 2, S.h * .3, `${pct >= 92 ? 'Perfect fit' : 'Through'} +${pct}`); }
            else { S.pop(S.w / 2, S.h * .3, `Splat. Only ${pct}%`, C.brick); S.loseLife(); }
          }
        } else if (w.t > 1) next(b);
      },
      draw(g, { pose: b }) {
        if (!w) return;
        const u = S.u, k = w.result ? 1 : clamp(w.t / w.T, 0, 1);
        const z = w.result === 'pass' ? 1 + w.t * 3 : lerp(.12, 1, k ** 2.2), cx = w.j.neck.x, cy = w.j.neck.y;
        // final outline is always visible, so the target is clear from the first moment
        if (!w.result) {
          const o = w.outline ??= (() => { const c = document.createElement('canvas'); c.width = S.w; c.height = S.h; const q = c.getContext('2d'); hole(q, C.line, u * 1.6); q.globalCompositeOperation = 'destination-out'; hole(q, '#000', 0); return c; })();
          g.drawImage(o, 0, 0, S.w, S.h);
        }
        if (b) skeleton(g, b, u, w.fit >= .65 ? C.mint : 'rgba(247,249,244,.75)');
        g.save();
        g.globalAlpha = w.result === 'pass' ? clamp(1 - w.t * 1.6, 0, 1) : lerp(.55, .95, k);
        g.translate(cx, cy); g.scale(z, z); g.translate(-cx, -cy);
        g.drawImage(cv, 0, 0, S.w, S.h);
        g.restore();
        if (!w.result) label(g, `${Math.round(w.fit * 100)}% in`, S.w / 2, S.h - 8 * u, 8 * u, w.fit >= .65 ? C.mint : C.ink, w.fit >= .65 ? C.ink : C.line);
      },
    };
  },

  art(g, w, h, t) {
    const list = [P.t, P.goal, P.disco, P.y], i = Math.floor(t / 1.6), k = t / 1.6 % 1, s = Math.min(w, h * 1.3) * .125, cx = w / 2, cy = h * .47;
    const target = list[i % 4], from = list[(i + 3) % 4];
    g.fillStyle = C.court; g.fillRect(w * .08, h * .1, w * .84, h);
    figure(g, { ...target }, cx, cy, s, C.sky, null, s * .6);
    figure(g, mixPose(from, target, clamp(k * 2.2, 0, 1)), cx, cy, s, C.ink, C.sky, s * .24);
  },
};
