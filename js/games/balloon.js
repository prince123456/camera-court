import { C, clamp, rand, disc, path, text, label, figure, TAU } from '../draw.js';

const COLORS = [C.orange, C.maize, C.sky, C.mint];
function drawBalloon(g, b, u) {
  g.save(); g.translate(b.x, b.y); g.rotate(clamp(b.vx / (200 * u), -.4, .4));
  path(g, [{ x: 0, y: b.r }, { x: b.r * .12, y: b.r * 1.5 }, { x: -b.r * .08, y: b.r * 1.95 }], C.line, u * .35);
  g.fillStyle = b.color; g.strokeStyle = C.ink; g.lineWidth = u * .6;
  g.beginPath(); g.ellipse(0, 0, b.r * .92, b.r * 1.05, 0, 0, TAU); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(0, b.r); g.lineTo(-b.r * .16, b.r * 1.2); g.lineTo(b.r * .16, b.r * 1.2); g.closePath(); g.fill(); g.stroke();
  g.strokeStyle = C.line; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, b.r * .65, Math.PI * 1.1, Math.PI * 1.4); g.stroke();
  g.restore();
}
const LINKS = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 13, 17, 0], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
const drawHands = (g, hands, u) => hands.forEach(h => {
  LINKS.forEach(l => path(g, l.map(i => h.pts[i]), C.line, u * .7));
  [4, 8, 12, 16, 20].forEach(i => disc(g, h.pts[i].x, h.pts[i].y, u, C.maize, C.ink, u * .3));
});
export default {
  id: 'balloon', name: 'Balloon Keep-Up', bg: C.pink, fg: C.ink, tracker: 'hands', lives: 3,
  frame: 'Works sitting at a desk',
  blurb: 'Bat the balloons with your bare hands. None of them may touch the floor.',
  steps: ['Tap or swat balloons upward with either hand.', 'Another balloon joins every 8 taps, up to four.', 'Three on the floor and it’s over.'],
  ready: inp => inp.hands.length ? '' : 'Hold up a hand so the camera can see it.',
  preview: (g, inp, S) => drawHands(g, inp.hands, S.u),

  create(S) {
    let balls = [], taps = 0;
    const add = () => balls.push({ x: rand(.25, .75) * S.w, y: 8 * S.u, vx: rand(-8, 8) * S.u, vy: 0, r: 8.5 * S.u, color: COLORS[balls.length % 4], cool: 0 });
    add();
    return {
      get debug() { return { balls, taps }; },
      update(dt, { hands }) {
        const u = S.u, grav = (30 + Math.min(30, taps * .5)) * u, fall = (24 + Math.min(22, taps * .35)) * u;
        for (const b of balls) {
          b.vy += grav * dt; if (b.vy > fall) b.vy = fall;
          b.vx *= 1 - .5 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.cool -= dt;
          if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); }
          if (b.x > S.w - b.r) { b.x = S.w - b.r; b.vx = -Math.abs(b.vx); }
          if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy) * .4; }
          if (b.cool <= 0) for (const h of hands) {
            // palm plus fingertips, so a poke counts as well as a slap
            const spots = [{ x: h.x, y: h.y, r: Math.min(h.r * .75, 14 * u) }, ...[4, 8, 12, 16, 20].map(i => ({ ...h.pts[i], r: Math.min(h.r * .2, 4 * u) }))];
            const hit = spots.find(s => Math.hypot(b.x - s.x, b.y - s.y) < b.r + s.r);
            if (!hit) continue;
            let nx = (b.x - hit.x) / b.r * .8, ny = -1; const L = Math.hypot(nx, ny); nx /= L; ny /= L;
            const push = clamp(h.vx * nx + h.vy * ny, 0, 90 * u), sp = 42 * u + push * .5;
            b.vx = nx * sp + clamp(h.vx, -60 * u, 60 * u) * .3; b.vy = ny * sp; b.cool = .28;
            taps++; const pts = 5 * balls.length;
            S.add(pts, b.x, b.y - b.r); S.sfx.bounce();
            if (taps % 8 === 0 && balls.length < 4) { add(); S.pop(S.w / 2, 24 * u, 'New balloon', C.line); }
            break;
          }
          if (b.y > S.h - b.r) {
            S.burst(b.x, b.y, b.color, 26); S.sfx.pop(); S.loseLife();
            Object.assign(b, { x: rand(.25, .75) * S.w, y: 8 * u, vx: 0, vy: 0, cool: 0 });
          }
        }
      },
      draw(g, { hands }) {
        g.fillStyle = C.brick; g.fillRect(0, S.h - 1.4 * S.u, S.w, 1.4 * S.u);
        drawHands(g, hands, S.u); balls.forEach(b => drawBalloon(g, b, S.u));
      },
    };
  },

  art(g, w, h, t) {
    const s = Math.min(w, h * 1.3) * .105, k = t * .8 % 2, side = k < 1 ? -1 : 1, e = k % 1, up = 1 - (2 * e - 1) ** 2;
    const lift = i => Math.max(0, Math.cos((e - (i ? 1 : 0)) * Math.PI)) * 18;
    const L = side < 0, x = w / 2 + (L ? -1 : 1) * s * 1.75 * (1 - 2 * e), y = h * .4 - up * h * .2;
    figure(g, { l: [118 + lift(!L), 150], r: [118 + lift(L), 150] }, w / 2, h * .62, s, C.ink, C.pink);
    drawBalloon(g, { x, y: y - s * .35, vx: -side * 60, vy: 0, r: s * .72, color: C.orange }, s * .13);
  },
};
