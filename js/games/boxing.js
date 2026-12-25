import { C, clamp, rand, disc, text, label, segDist, lerp, skeleton, figure, mixPose } from '../draw.js';
import { needUpperBody } from './common.js';

const COL = { left: C.orange, right: C.sky };
export default {
  id: 'boxing', name: 'Shadow Boxing', bg: C.orange, fg: C.ink, tracker: 'pose', duration: 60,
  frame: 'Head to waist in frame',
  blurb: 'Punch the targets with the matching glove. Duck and lean when the bars swing in.',
  steps: ['Hit orange targets with your orange glove, blue with blue.', 'Wait for the ring to close in for a perfect hit.', 'Red zone over your head? Get out of it.'],
  ready: needUpperBody,
  preview: (g, inp, S) => inp.pose && skeleton(g, inp.pose, S.u),

  create(S) {
    let targets = [], hazard = null, nextT = .6, nextH = 7, combo = 0, head = null, sw = null;
    const last = {};
    const reset = () => { combo = 0; };
    return {
      get debug() { return { targets, hazard, combo }; },
      update(dt, { pose: b }) {
        if (!b) return;
        const u = S.u, prog = 1 - S.timeLeft / 60;
        sw = clamp(sw ? lerp(sw, b.sw, dt * 2) : b.sw, 12 * u, 45 * u);
        if (!hazard) head = head ? { x: lerp(head.x, b.nose.x, dt * 3), y: lerp(head.y, b.nose.y, dt * 3) } : { x: b.nose.x, y: b.nose.y };

        nextH -= dt;
        if (nextH < 0 && !hazard) {
          const duck = Math.random() < .5;
          hazard = duck ? { kind: 'DUCK', x: 0, y: 0, w: S.w, h: head.y + sw * .3 } : { kind: 'LEAN', x: head.x - sw * .5, y: 0, w: sw, h: S.h };
          hazard.t = 0; hazard.warn = lerp(1.7, 1.15, prog); S.sfx.warn();
        }
        if (hazard) {
          hazard.t += dt;
          const n = b.nose, inside = n.x > hazard.x && n.x < hazard.x + hazard.w && n.y > hazard.y && n.y < hazard.y + hazard.h;
          if (hazard.t > hazard.warn && !hazard.done) {
            hazard.done = true; S.sfx.whoosh();
            if (inside) { reset(); S.shake = .3; S.sfx.bad(); S.add(-30, n.x, n.y, 'Hit! −30', C.brick); }
            else S.add(25, n.x, n.y, 'Dodged +25', C.mint);
          }
          if (hazard.t > hazard.warn + .35) { hazard = null; nextH = rand(4.5, 7); nextT = .4; }
        }

        nextT -= dt;
        if (nextT < 0 && !hazard && nextH > 1 && targets.length < 4) {
          const hand = Math.random() < .5 ? 'left' : 'right', side = hand === 'left' ? -1 : 1, r = clamp(sw * .33, 6 * u, 11 * u);
          for (let i = 0; i < 8; i++) {
            const a = rand(65, 160) * Math.PI / 180, cross = prog > .3 && Math.random() < .2 ? -1 : 1, d = sw * rand(1.05, 1.5);
            const x = clamp(b[hand].sh.x + side * cross * Math.sin(a) * d, r + 2 * u, S.w - r - 2 * u), y = clamp(b.cy + Math.cos(a) * d, 16 * u + r, S.h - r - 2 * u);
            if (targets.every(t => Math.hypot(t.x - x, t.y - y) > r * 2.3) && Math.hypot(x - b.nose.x, y - b.nose.y) > r + sw * .4) {
              targets.push({ x, y, r, hand, t: 0, life: lerp(2.1, 1.25, prog) }); break;
            }
          }
          nextT = lerp(.95, .5, prog);
        }

        for (const hand of ['left', 'right']) {
          const f = b[hand].fist;
          if (f.v < .3) { last[hand] = null; continue; }
          const p = last[hand] || f, speed = Math.hypot(f.vx, f.vy);
          for (const t of targets) if (!t.hit && t.hand === hand && speed > sw * 1.1 && segDist(t, p, f) < t.r + sw * .16) {
            const perfect = t.t / t.life > .55;
            t.hit = true; combo++;
            const mult = 1 + Math.min(4, Math.floor(combo / 5));
            S.add((perfect ? 20 : 10) * mult, t.x, t.y, `${perfect ? 'Perfect ' : ''}+${(perfect ? 20 : 10) * mult}`);
            S.burst(t.x, t.y, COL[hand]); S.sfx.hit(combo);
          }
          last[hand] = { x: f.x, y: f.y };
        }
        targets = targets.filter(t => { t.t += dt; if (t.hit) return false; if (t.t > t.life) { reset(); S.pop(t.x, t.y, 'Miss', C.line); return false; } return true; });
      },
      draw(g, { pose: b }) {
        const u = S.u;
        if (hazard) {
          const k = clamp(hazard.t / hazard.warn, 0, 1);
          g.fillStyle = hazard.done ? C.brick : `rgba(184,50,42,${.25 + .3 * k})`; g.fillRect(hazard.x, hazard.y, hazard.w, hazard.h);
          g.fillStyle = C.brick;
          if (hazard.kind === 'DUCK') g.fillRect(0, 0, S.w * k, hazard.h); else g.fillRect(hazard.x, 0, hazard.w, S.h * k);
          label(g, hazard.kind, S.w / 2, S.h * .8, 14 * u, C.line, C.brick);
        }
        for (const t of targets) {
          const k = t.t / t.life;
          disc(g, t.x, t.y, t.r * Math.min(1, t.t * 8), COL[t.hand], C.ink, u * .8);
          disc(g, t.x, t.y, t.r * .42, C.line, C.ink, u * .5);
          disc(g, t.x, t.y, t.r * (1 + 1.1 * (1 - k)), null, C.line, u * .7);
        }
        if (b) {
          skeleton(g, b, u);
          for (const h of ['left', 'right']) if (b[h].fist.v > .3) disc(g, b[h].fist.x, b[h].fist.y, (sw || b.sw) * .2, COL[h], C.line, u);
        }
        if (combo > 1) label(g, `${combo} in a row${combo >= 5 ? `  ×${1 + Math.min(4, Math.floor(combo / 5))}` : ''}`, S.w / 2, 21 * u, 5 * u);
      },
    };
  },

  art(g, w, h, t) {
    const s = Math.min(w, h * 1.3) * .13, cx = w / 2, cy = h * .46, k = t * 1.5 % 2, left = k < 1, e = Math.sin((k % 1) * Math.PI) ** 2;
    const guard = [35, 160], jab = [95, 95], p = i => guard.map((v, j) => lerp(v, jab[j], i ? e : 0));
    const j = figure(g, { l: p(left), r: p(!left), lean: (left ? -8 : 8) * e }, cx, cy, s, C.ink, C.orange);
    [['left', left, C.line], ['right', !left, C.sky]].forEach(([n, on, c], i) => {
      const tx = cx + (i ? 1 : -1) * s * 2.45;
      if (on) { disc(g, tx, cy, s * .55 * (1 + e * .25), c, C.ink, s * .12); disc(g, tx, cy, s * .2, C.ink); }
      disc(g, j[n].wr.x, j[n].wr.y, s * .32, c, C.ink, s * .1);
    });
  },
};
