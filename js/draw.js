export const C = { ink: '#10202f', line: '#f7f9f4', court: '#2459a6', orange: '#f0652f', maize: '#f6b92e', green: '#17735a', sky: '#8cc8ea', pink: '#f49bb0', brick: '#b8322a', mint: '#bfe3c8' };
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = a => a[Math.random() * a.length | 0];
export const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function segDist(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}
export function disc(g, x, y, r, fill, stroke, lw = 4) {
  g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}
export function text(g, str, x, y, size, fill = C.line, align = 'center', max) {
  g.font = `800 ${size}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = fill;
  g.fillText(str, x, y, max);
}
/** Text on a solid block, readable over any camera image. Returns its height. */
export function label(g, str, x, y, size, bg = C.ink, fg = C.line, align = 'center') {
  g.font = `800 ${size}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  const w = g.measureText(str).width + size * .8, h = size * 1.35;
  const x0 = align === 'left' ? x : align === 'right' ? x - w : x - w / 2;
  g.fillStyle = bg; g.fillRect(x0, y - h / 2, w, h);
  text(g, str, x0 + w / 2, y + size * .04, size, fg);
  return h;
}
export function wrap(g, str, maxW, size) {
  g.font = `800 ${size}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  const lines = ['']; 
  for (const w of str.split(' ')) {
    const t = (lines.at(-1) + ' ' + w).trim();
    if (g.measureText(t).width > maxW && lines.at(-1)) lines.push(w); else lines[lines.length - 1] = t;
  }
  return lines;
}
export function path(g, pts, color, lw) {
  g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y));
  g.strokeStyle = color; g.lineWidth = lw; g.lineCap = g.lineJoin = 'round'; g.stroke();
}

/* --- Stick figure. Arm/leg angles: 0 = straight down, 90 = out to the side, 180 = up. --- */
export function joints({ l = [20, 10], r = [20, 10], lean = 0, legs = [[12, 6], [12, 6]] }, cx, cy, sw) {
  const rot = p => { // lean pivots around the hips
    const a = lean * Math.PI / 180, hy = cy + sw * 1.45, dx = p.x - cx, dy = p.y - hy;
    return { x: cx + dx * Math.cos(a) - dy * Math.sin(a), y: hy + dx * Math.sin(a) + dy * Math.cos(a) };
  };
  const step = (p, side, deg, len) => { const a = deg * Math.PI / 180; return { x: p.x + side * Math.sin(a) * len, y: p.y + Math.cos(a) * len }; };
  const arm = (side, [a, b]) => {
    const sh = { x: cx + side * sw / 2, y: cy }, el = step(sh, side, a, sw * .82), wr = step(el, side, b, sw * .74);
    return { sh: rot(sh), el: rot(el), wr: rot(wr) };
  };
  const leg = (side, [a, b]) => { const hip = { x: cx + side * sw * .3, y: cy + sw * 1.45 }, kn = step(hip, side, a, sw * 1.1), an = step(kn, side, b, sw * 1.1); return { hip, kn, an }; };
  return { left: { ...arm(-1, l), ...leg(-1, legs[0]) }, right: { ...arm(1, r), ...leg(1, legs[1]) }, nose: rot({ x: cx, y: cy - sw * .72 }), neck: rot({ x: cx, y: cy }), hips: { x: cx, y: cy + sw * 1.45 } };
}
export function figure(g, pose, cx, cy, sw, color = C.line, dot = C.ink, lw = sw * .26) {
  const j = joints(pose, cx, cy, sw);
  for (const s of [j.left, j.right]) { path(g, [s.hip, s.kn, s.an], color, lw); }
  path(g, [j.left.sh, j.right.sh, j.right.hip, j.left.hip, j.left.sh], color, lw);
  g.fillStyle = color; g.fill();
  for (const s of [j.left, j.right]) path(g, [s.sh, s.el, s.wr], color, lw);
  disc(g, j.nose.x, j.nose.y, sw * .42, color);
  if (dot) for (const s of [j.left, j.right]) for (const k of ['sh', 'el', 'wr', 'hip', 'kn', 'an']) disc(g, s[k].x, s[k].y, lw * .22, dot);
  return j;
}
export const mixPose = (a, b, t) => ({ l: a.l.map((v, i) => lerp(v, b.l[i], t)), r: a.r.map((v, i) => lerp(v, b.r[i], t)), lean: lerp(a.lean || 0, b.lean || 0, t) });

/** Tracking overlay so players can see what the camera sees. */
export function skeleton(g, b, u, color = 'rgba(247,249,244,.75)') {
  for (const s of [b.left, b.right]) if (s.el.v > .3) path(g, s.wr.v > .3 ? [s.sh, s.el, s.wr] : [s.sh, s.el], color, u * .7);
  path(g, [b.left.sh, b.right.sh], color, u * .7);
  for (const s of [b.left, b.right]) for (const k of ['sh', 'el', 'wr']) if (s[k].v > .3) disc(g, s[k].x, s[k].y, u * .9, C.line, C.ink, u * .3);
}

/* --- Flat cartoon face used for both the menu art and the game prompts --- */
export function face(g, x, y, r, e = {}, fill = C.maize) {
  const { smile = 0, jaw = 0, pucker = 0, blinkL = 0, blinkR = 0, brow = 0, roll = 0 } = e;
  g.save(); g.translate(x, y); g.rotate(roll * Math.PI / 180);
  disc(g, 0, 0, r, fill);
  g.strokeStyle = g.fillStyle = C.ink; g.lineWidth = r * .09; g.lineCap = 'round';
  [[-1, blinkL], [1, blinkR]].forEach(([s, bl]) => {
    const ex = s * r * .36, ey = -r * .12;
    g.beginPath();
    if (bl > .5) { g.moveTo(ex - r * .14, ey); g.quadraticCurveTo(ex, ey + r * .1, ex + r * .14, ey); g.stroke(); }
    else { g.ellipse(ex, ey, r * .1, r * .15, 0, 0, TAU); g.fill(); }
    const by = -r * (.44 + .16 * Math.max(0, brow)), tilt = Math.min(0, brow) * r * .2;
    g.beginPath(); g.moveTo(ex - s * r * .16, by - tilt); g.lineTo(ex + s * r * .16, by + tilt * .4); g.stroke();
  });
  g.beginPath();
  if (pucker > .5) { g.ellipse(0, r * .45, r * .11, r * .13, 0, 0, TAU); g.stroke(); }
  else if (jaw > .3) { g.ellipse(0, r * .48, r * .24, r * .32 * jaw, 0, 0, TAU); g.fill(); }
  else { const w = r * (.3 + .15 * Math.abs(smile)), my = r * .42; g.moveTo(-w, my - smile * r * .1); g.quadraticCurveTo(0, my + smile * r * .38, w, my - smile * r * .1); g.stroke(); }
  g.restore();
}
