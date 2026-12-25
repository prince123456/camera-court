import { C, clamp, lerp, rand, text, label, skeleton, figure, pick } from '../draw.js';
import { needUpperBody } from './common.js';

function lavaTop(g, x, w, y, H, t, color, u) {
  g.fillStyle = color; g.beginPath(); g.moveTo(x, H);
  for (let i = 0; i <= 24; i++) g.lineTo(x + w * i / 24, y + Math.sin(i * .9 + t * 4) * u);
  g.lineTo(x + w, H); g.fill();
}
export default {
  id: 'lava', name: 'Floor Is Lava', bg: C.brick, fg: C.line, tracker: 'pose', lives: 3,
  frame: 'Stand back, space to sidestep',
  blurb: 'One strip of floor is safe. Get your whole self there before the lava does.',
  steps: ['Sidestep until your arrow is in the safe strip.', 'Fire from above? Crouch under the line.', 'Clear some space first. You will move quickly.'],
  ready: (inp, S) => needUpperBody(inp, S) || (inp.pose.sw > S.w * .17 ? 'Step further back. You need room to move.' : ''),
  preview: (g, inp, S) => inp.pose && skeleton(g, inp.pose, S.u),

  create(S) {
    let n = 0, r = null, headY = null, sw = 0;
    const colOf = x => clamp(Math.floor(x / S.w * r.cols), 0, r.cols - 1);
    function next(b) {
      const old = r, cols = n < 5 ? 3 : n < 12 ? 4 : 5;
      const now = clamp(Math.floor(b.cx / S.w * cols), 0, cols - 1);
      const low = n >= 4 && !old?.low && Math.random() < .35;
      const opts = [...Array(cols).keys()].filter(i => i !== now && Math.abs(i - now) <= 2);
      r = { cols, low, safe: pick(opts), t: 0, T: Math.max(1.35, 3.3 - n * .12) };
      if (low) r.y = headY + sw * .4;
      S.sfx.warn();
    }
    return {
      get debug() { return { r, headY }; },
      update(dt, { pose: b }) {
        if (!b) return;
        sw = b.sw;
        if (headY == null) headY = b.nose.y;
        if (!r?.low) headY = lerp(headY, b.nose.y, dt * 1.5);
        if (!r) next(b);
        r.t += dt;
        r.ok = r.low ? b.nose.y > r.y : colOf(b.cx) === r.safe;
        if (!r.done && r.t > r.T) {
          r.done = true; r.t = 0; r.passed = r.ok; S.sfx.whoosh();
          if (r.ok) { n++; S.add(10 + Math.min(n, 20), b.cx, b.nose.y, 'Safe +' + (10 + Math.min(n, 20)), C.mint); S.sfx.good(n); }
          else { S.pop(b.cx, b.nose.y, 'Toasted', C.maize); S.burst(b.cx, b.cy, C.orange, 30); S.loseLife(); }
        } else if (r.done && r.t > .9) next(b);
      },
      draw(g, { pose: b }) {
        const u = S.u;
        if (!r) return;
        const k = r.done ? 1 : clamp(r.t / r.T, 0, 1), A = r.done ? .9 : .62;
        g.save(); g.globalAlpha = A;
        if (r.low) {
          g.fillStyle = C.orange; g.fillRect(0, 0, S.w, r.y * k);
          g.globalAlpha = .25; g.fillRect(0, 0, S.w, r.y);
        } else {
          const cw = S.w / r.cols;
          for (let i = 0; i < r.cols; i++) if (i !== r.safe) {
            const y = lerp(S.h * .97, r.done ? S.h * .05 : S.h * .3, k ** 1.5);
            lavaTop(g, i * cw, cw + 1, y, S.h, S.t + i, C.brick, u * 1.4); lavaTop(g, i * cw, cw + 1, y + 5 * u, S.h, S.t * 1.3 + i, C.orange, u * 1.2);
          }
        }
        g.restore();
        if (r.low) { g.fillStyle = C.line; g.fillRect(0, r.y - u * .5, S.w, u); label(g, 'GET UNDER', S.w / 2, clamp(r.y + 12 * u, 0, S.h * .85), 11 * u, C.line, C.brick); }
        else {
          const cw = S.w / r.cols, x = r.safe * cw;
          g.strokeStyle = C.mint; g.lineWidth = u * 1.6; g.strokeRect(x + u, u, cw - 2 * u, S.h - 2 * u);
          label(g, 'SAFE', x + cw / 2, S.h - 10 * u, 10 * u, C.mint, C.ink);
        }
        if (b) {
          skeleton(g, b, u);
          const y = b.nose.y - b.sw * .75, c = r.ok ? C.mint : C.maize;
          g.fillStyle = c; g.strokeStyle = C.ink; g.lineWidth = u * .7;
          g.beginPath(); g.moveTo(b.cx - 4 * u, y - 6 * u); g.lineTo(b.cx + 4 * u, y - 6 * u); g.lineTo(b.cx, y); g.closePath(); g.fill(); g.stroke();
        }
      },
    };
  },

  art(g, w, h, t) {
    const cols = 3, order = [1, 0, 2, 0, 1, 2], i = Math.floor(t / 1.5), k = clamp((t / 1.5 % 1) * 2.4, 0, 1), cw = w / cols;
    const a = order[i % 6], b = order[(i + 1) % 6], s = Math.min(w, h * 1.3) * .095, x = lerp(a, b, k) + .5, jump = Math.sin(k * Math.PI) * h * .1;
    for (let c = 0; c < cols; c++) if (c !== b) lavaTop(g, c * cw, cw + 1, lerp(h * .98, h * .55, t / 1.5 % 1), h, t + c, C.orange, h * .02);
    g.fillStyle = C.mint; g.fillRect(b * cw + cw * .1, h * .93, cw * .8, h * .04);
    figure(g, { l: [90 + 40 * (jump ? 1 : 0), 110], r: [90 + 40 * (jump ? 1 : 0), 110] }, x * cw, h * .57 - jump, s, C.line, C.brick);
  },
};
