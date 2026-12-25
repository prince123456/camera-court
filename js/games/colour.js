import { C, clamp, label, text, disc, shuffle, TAU } from '../draw.js';
import { sampleCentre } from '../tracker.js';

const rad = Math.PI / 180;
export function lab([r, g, b]) {
  [r, g, b] = [r, g, b].map(v => (v /= 255) > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92);
  const f = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  const x = f((.4124 * r + .3576 * g + .1805 * b) / .95047), y = f(.2126 * r + .7152 * g + .0722 * b), z = f((.0193 * r + .1192 * g + .9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
/** CIEDE2000 colour difference. */
export function deltaE([L1, a1, b1], [L2, a2, b2]) {
  const Cm = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2, G = .5 * (1 - Math.sqrt(Cm ** 7 / (Cm ** 7 + 25 ** 7)));
  a1 *= 1 + G; a2 *= 1 + G;
  const c1 = Math.hypot(a1, b1), c2 = Math.hypot(a2, b2), hue = (a, b) => a || b ? (Math.atan2(b, a) / rad + 360) % 360 : 0;
  const h1 = hue(a1, b1), h2 = hue(a2, b2);
  let dh = c1 * c2 ? h2 - h1 : 0; if (dh > 180) dh -= 360; if (dh < -180) dh += 360;
  let hm = c1 * c2 ? (h1 + h2) / 2 : h1 + h2; if (c1 * c2 && Math.abs(h1 - h2) > 180) hm += hm < 180 ? 180 : -180;
  const dL = L2 - L1, dC = c2 - c1, dH = 2 * Math.sqrt(c1 * c2) * Math.sin(dh / 2 * rad), Lm = (L1 + L2) / 2, cm = (c1 + c2) / 2;
  const T = 1 - .17 * Math.cos((hm - 30) * rad) + .24 * Math.cos(2 * hm * rad) + .32 * Math.cos((3 * hm + 6) * rad) - .2 * Math.cos((4 * hm - 63) * rad);
  const sl = 1 + .015 * (Lm - 50) ** 2 / Math.sqrt(20 + (Lm - 50) ** 2), sc = 1 + .045 * cm, sh = 1 + .015 * cm * T;
  const rt = -Math.sin(60 * Math.exp(-(((hm - 275) / 25) ** 2)) * rad) * 2 * Math.sqrt(cm ** 7 / (cm ** 7 + 25 ** 7));
  return Math.sqrt((dL / sl) ** 2 + (dC / sc) ** 2 + (dH / sh) ** 2 + rt * dC / sc * dH / sh);
}
const TARGETS = [['Burnt orange', [196, 98, 45]], ['Denim blue', [62, 88, 128]], ['Leaf green', [78, 122, 58]], ['Tomato red', [186, 48, 42]], ['Butter yellow', [226, 194, 98]], ['Plain white', [226, 226, 222]], ['Near black', [32, 32, 35]], ['Wood brown', [128, 88, 56]], ['Sky blue', [120, 172, 210]], ['Dusty pink', [208, 140, 150]], ['Cool grey', [128, 132, 138]], ['Deep purple', [88, 58, 116]], ['Teal', [36, 122, 122]], ['Cream', [232, 218, 188]]];
const css = c => `rgb(${c.map(Math.round)})`;
export const match = d => Math.round(clamp(100 - d * 2.2, 0, 100));
const ROUND = 15, ROUNDS = 6;

export default {
  id: 'colour', name: 'Colour Chameleon', bg: C.mint, fg: C.ink, rear: true, clock: true, dim: 0,
  frame: 'Grab things from around the room',
  blurb: 'Find something in the room that matches the colour, and fill the circle with it.',
  steps: ['Hold an object so it fills the circle in the middle.', 'Your closest match in 15 seconds counts.', 'Six colours. Good light helps a lot.'],

  create(S) {
    const list = shuffle(TARGETS); let i = -1, target, best, t, cur = null, now = 0, reveal = 0, steady = 0;
    const next = () => {
      if (++i >= ROUNDS) return S.end('All six done');
      // avoid handing out a colour that is already in the circle
      if (cur) { const k = list.findIndex((c, j) => j >= i && deltaE(lab(c[1]), lab(cur)) > 25); if (k > i) [list[i], list[k]] = [list[k], list[i]]; }
      target = list[i]; best = 0; t = ROUND; steady = 0;
    };
    const radius = () => 15 * S.u;
    cur = sampleCentre(radius()); next();
    return {
      get debug() { return { target, best, now, i }; },
      skip() { if (!reveal) t = 0; },
      update(dt) {
        if (reveal > 0) { reveal -= dt; if (reveal <= 0) { reveal = 0; next(); } return; }
        cur = sampleCentre(radius()) || cur;
        now = cur ? match(deltaE(lab(target[1]), lab(cur))) : 0;
        steady = now > best ? steady + dt : 0;       // brief flickers don't count
        if (steady > .25) { best = now; steady = 0; }
        t -= dt; S.timeLeft = t;
        if (t <= 0 || best >= 93) {
          S.add(best, S.w / 2, S.h * .3, `${best >= 93 ? 'Spot on' : best > 75 ? 'Close' : best > 50 ? 'Sort of' : 'Not really'} +${best}`);
          best > 50 ? S.sfx.good(best / 10) : S.sfx.bad(); reveal = 1.4;
        }
      },
      draw(g) {
        const u = S.u, x = S.w / 2, y = S.h / 2, r = radius();
        g.lineWidth = 9 * u; g.strokeStyle = css(target[1]); g.beginPath(); g.arc(x, y, r + 4.5 * u, 0, TAU); g.stroke();
        disc(g, x, y, r + 9 * u, null, C.line, u); disc(g, x, y, r, null, C.line, u * .6);
        label(g, target[0], x, y + r + 16 * u, 8 * u, C.line, C.ink);
        label(g, `Now ${now}%   Best ${best}%`, x, y + r + 25.5 * u, 5 * u);
        label(g, `Colour ${Math.min(i + 1, ROUNDS)} of ${ROUNDS}`, x, y - r - 14 * u, 4.5 * u);
      },
    };
  },
  art(g, w, h, t) {
    const list = [C.orange, C.court, C.brick, C.maize, C.green], i = Math.floor(t / 1.4), k = clamp((t / 1.4 % 1) * 3, 0, 1), r = Math.min(w, h) * .24, x = w / 2, y = h * .52;
    disc(g, x, y, r * 1.5, list[i % 5]); disc(g, x, y, r * 1.02, C.mint);
    g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip();
    g.fillStyle = list[(i + 4) % 5]; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.fillStyle = list[i % 5]; g.fillRect(x - r, y - r, 2 * r * k, 2 * r); g.restore();
    disc(g, x, y, r, null, C.ink, r * .07);
  },
};
