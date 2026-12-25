import { sfx } from './sfx.js';
import * as cam from './tracker.js';
import { C, clamp, rand, disc, label, text } from './draw.js';
import boxing from './games/boxing.js';
import wall from './games/wall.js';
import lava from './games/lava.js';
import balloon from './games/balloon.js';
import blitz from './games/blitz.js';
import laugh from './games/laugh.js';
import colour from './games/colour.js';
import hunt from './games/hunt.js';

const GAMES = [boxing, wall, lava, balloon, blitz, laugh, colour, hunt];
const $ = id => document.getElementById(id);
const canvas = $('stage'), g = canvas.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const best = id => +localStorage.getItem('court.best.' + id) || 0;

/* ---------------- dashboard ---------------- */
const tiles = GAMES.map(game => {
  const el = document.createElement('button');
  el.className = 'tile'; el.type = 'button';
  el.style.cssText = `--bg:${game.bg};--fg:${game.fg}`;
  el.innerHTML = `<canvas aria-hidden="true"></canvas><div class="txt"><h2>${game.name}</h2><p class="blurb">${game.blurb}</p><div class="foot"><span class="need"></span><span class="go">Play</span></div></div>`;
  el.onclick = () => launch(game);
  $('grid').append(el);
  const cv = el.querySelector('canvas');
  return { game, el, cv, g: cv.getContext('2d') };
});
function refreshTiles() {
  for (const t of tiles) {
    const b = best(t.game.id);
    t.el.querySelector('.need').textContent = b ? `Best ${b}${t.game.suffix || ''}` : t.game.frame;
  }
}
function drawTiles(now) {
  const d = Math.min(devicePixelRatio, 2);
  for (const { game, cv, g: tg } of tiles) {
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) continue;
    if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    tg.setTransform(d, 0, 0, d, 0, 0); tg.clearRect(0, 0, w, h);
    tg.save(); game.art(tg, w, h, calm ? 1.2 : now / 1000); tg.restore();
  }
}
function syncSound() { document.querySelectorAll('.sound').forEach(b => { b.textContent = sfx.on ? 'Sound on' : 'Sound off'; b.setAttribute('aria-pressed', sfx.on); }); }
document.querySelectorAll('.sound').forEach(b => b.onclick = () => { sfx.toggle(); syncSound(); });

/* ---------------- session passed to every game ---------------- */
let run = 0, game = null, play = null, phase = 'home', S = null;
let hold = 0, count = 0, lastBeep = 0, lost = 0, overAt = 0, banner = '';

function newSession() {
  return {
    w: innerWidth, h: innerHeight, u: Math.min(innerWidth, innerHeight) / 100, t: 0,
    score: 0, lives: game.lives || 0, timeLeft: game.duration || 0, sfx, fx: [], shake: 0,
    add(n, x, y, msg, color = C.maize) {
      this.score = Math.max(0, this.score + n);
      if (x != null) this.pop(x, y, msg ?? (n > 0 ? `+${n}` : `${n}`), color);
    },
    pop(x, y, msg, color = C.line) { this.fx.push({ msg, x, y, color, t: 0, life: .9 }); },
    burst(x, y, color, n = 16) {
      if (calm) n = 5;
      for (let i = 0; i < n; i++) { const a = rand(0, 6.28), v = rand(20, 90) * this.u; this.fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rand(.6, 1.8) * this.u, color, t: 0, life: rand(.3, .7) }); }
    },
    loseLife() { this.lives--; this.shake = calm ? 0 : .3; sfx.bad(); if (this.lives <= 0) this.end('Out of lives'); },
    end(reason) { if (phase === 'play') finish(reason); },
  };
}

/* ---------------- flow ---------------- */
async function launch(next) {
  const id = ++run;
  game = next; sfx.unlock();
  S = newSession(); play = null; phase = 'loading';
  $('home').hidden = true; $('play').hidden = false; $('skip').hidden = true;
  $('play').style.cssText = `--bg:${game.bg};--fg:${game.fg}`;
  $('lifebox').hidden = !game.lives; $('clockbox').hidden = !game.duration && !game.clock;
  resize(); setBanner(''); hud();
  panel(`<h2>${game.name}</h2><p class="status" style="margin-top:14px">Allow the camera if your browser asks.</p>`);
  try {
    await cam.startCamera(game.rear);
    if (id !== run) { if (phase === 'home') cam.stopCamera(); return; }
    if (game.tracker) {
      $('panel').querySelector('.status').textContent = 'Loading motion tracking. The first time takes a few seconds.';
      await cam.loadModel(game.tracker);
      if (id !== run) return;
    }
    ready();
  } catch (e) {
    if (id !== run) return;
    console.error(e); cam.stopCamera(); phase = 'error';
    const msg = {
      NotAllowedError: 'Camera access is blocked. Click the camera icon in the address bar, allow it, then try again.',
      NotFoundError: 'No camera was found. Plug one in, then try again.',
      NotReadableError: 'Another app is using the camera. Close it (Zoom, Teams, Camera), then try again.',
      Insecure: 'This page can’t use the camera. Start the games with start.bat so they open on localhost.',
    }[e.name] || 'Motion tracking could not load. Check your internet connection, then try again.';
    panel(`<h2>Can’t start</h2><p class="status" style="margin-top:14px">${msg}</p><div class="row"><button class="btn" data-a="retry">Try again</button><button class="btn" data-a="home">All games</button></div>`);
  }
}
function ready() {
  phase = 'ready'; hold = 0; cam.resetTracking();
  panel(`<h2>${game.name}</h2><ul>${game.steps.map(s => `<li>${s}</li>`).join('')}</ul>
    <p class="status"></p>${game.ready ? '<div class="bar"><i></i></div>' : ''}<div class="row"><button class="btn" data-a="start">Start now</button></div>`);
  $('panel').querySelector('.status').textContent = game.ready ? '' : 'Start when you’re ready.';
}
function countdown() { phase = 'count'; count = 3.2; lastBeep = 4; panel(''); S = newSession(); hud(); }
function begin(inp) {
  phase = 'play'; lost = 0;
  play = game.create(S, inp);
  $('skip').hidden = !play.skip;
  sfx.go();
}
function finish(reason) {
  phase = 'over'; overAt = 0; hold = 0; $('skip').hidden = true; setBanner('');
  window.speechSynthesis?.cancel();
  S.score = Math.round(S.score);
  const old = best(game.id), record = S.score > old;
  if (record) localStorage.setItem('court.best.' + game.id, S.score);
  record ? sfx.win() : sfx.over();
  const gesture = game.tracker === 'pose' ? 'Or raise both hands to play again.' : game.tracker === 'hands' ? 'Or hold up both hands to play again.' : '';
  panel(`<h2>${reason}</h2><div class="big">${S.score}${game.suffix || ''}</div><p class="status">${record ? 'New best score.' : `Your best is ${old}${game.suffix || ''}.`}</p>
    ${gesture ? `<p style="margin-top:12px">${gesture}</p><div class="bar"><i></i></div>` : ''}
    <div class="row"><button class="btn" data-a="again">Play again</button><button class="btn" data-a="home">All games</button></div>`);
  hud();
}
function home() {
  run++; phase = 'home'; play = null; cam.stopCamera(); window.speechSynthesis?.cancel();
  if (document.fullscreenElement) document.exitFullscreen();
  $('play').hidden = true; $('home').hidden = false; refreshTiles();
  tiles.find(t => t.game === game)?.el.focus({ preventScroll: true });
}
const actions = { home, retry: () => launch(game), start: countdown, again: countdown };
$('panel').onclick = e => actions[e.target.dataset?.a]?.();
$('exit').onclick = home;
$('skip').onclick = () => { if (phase === 'play') play.skip?.(); $('skip').blur(); };
$('full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : $('play').requestFullscreen();
addEventListener('keydown', e => {
  if (phase === 'home' || e.repeat) return;
  if (e.key === 'Escape') home();
  else if (e.key.toLowerCase() === 's' && phase === 'play') play.skip?.();
  else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') { if (phase === 'ready' || phase === 'over') countdown(); }
});

/* ---------------- per-frame ---------------- */
let lastPanel = null;
function panel(html) { if (html !== lastPanel) { $('panel').innerHTML = html; lastPanel = html; } }
function setBar(v) { const i = $('panel').querySelector('.bar i'); if (i) i.style.width = clamp(v, 0, 1) * 100 + '%'; }
function setBanner(m) { if (m === banner) return; banner = m; $('banner').textContent = m; $('banner').hidden = !m; }
const put = (id, v) => { if ($(id).textContent !== String(v)) $(id).textContent = v; };
function hud() {
  put('score', Math.round(S.score) + (game.suffix || ''));
  put('clock', Math.ceil(Math.max(0, S.timeLeft)));
  put('lives', '●'.repeat(Math.max(0, S.lives)) + '○'.repeat(Math.max(0, (game.lives || 0) - S.lives)));
}
function resize() {
  const d = Math.min(devicePixelRatio, 1.5);
  canvas.width = innerWidth * d; canvas.height = innerHeight * d;
  if (S) { S.w = innerWidth; S.h = innerHeight; S.u = Math.min(S.w, S.h) / 100; }
}
addEventListener('resize', resize);

const inFrame = inp => game.tracker === 'pose' ? !!inp.pose && inp.pose.left.sh.v > .4 && inp.pose.right.sh.v > .4
  : game.tracker === 'face' ? !!inp.face : true;
const replay = (inp) => game.tracker === 'pose'
  ? !!inp.pose && [inp.pose.left, inp.pose.right].every(s => s.wr.v > .4 && s.wr.y < inp.pose.nose.y - inp.pose.sw * .2)
  : game.tracker === 'hands' && inp.hands.length === 2 && inp.hands.every(h => h.y < S.h * .55);

let prev = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - prev) / 1000, 0, .15); prev = now;
  if (phase === 'home') return drawTiles(now);
  tick(dt);
}
function tick(dt) {
  const d = canvas.width / S.w;
  g.setTransform(d, 0, 0, d, 0, 0);
  g.fillStyle = C.ink; g.fillRect(0, 0, S.w, S.h);
  if (phase === 'loading' || phase === 'error') return;
  cam.layout(S.w, S.h);
  if (!cam.cameraLive() && !window.__fakeInput) return cameraLost();
  const inp = cam.track(game.tracker);
  g.save();
  if (S.shake > 0) { S.shake -= dt; g.translate(rand(-1, 1) * S.u, rand(-1, 1) * S.u); }
  cam.drawVideo(g);
  if (game.dim !== 0) { g.fillStyle = `rgba(16,32,47,${game.dim ?? .22})`; g.fillRect(0, 0, S.w, S.h); }

  if (phase === 'ready') {
    if (game.ready) {
      const hint = game.ready(inp, S);
      hold = hint ? Math.max(0, hold - dt * 2) : hold + dt;
      const st = $('panel').querySelector('.status'), m = hint || 'Got you. Starting.';
      if (st.textContent !== m) st.textContent = m;
      setBar(hold / 3);
      game.preview?.(g, inp, S);
      if (hold > 3) countdown();
    }
  } else if (phase === 'count') {
    count -= dt;
    const n = Math.ceil(count);
    if (n !== lastBeep && n > 0) { sfx.tick(); lastBeep = n; }
    game.preview?.(g, inp, S);
    if (count > 0) { disc(g, S.w / 2, S.h / 2, 17 * S.u, game.bg); text(g, String(Math.min(3, n)), S.w / 2, S.h / 2 + S.u, 26 * S.u, game.fg); }
    else begin(inp);
  } else if (phase === 'play') {
    lost = inFrame(inp) ? 0 : lost + dt;
    const paused = lost > .8;
    setBanner(paused ? (game.tracker === 'face' ? 'Paused. Face the camera' : 'Paused. Step back into view') : '');
    if (!paused) {
      S.t += dt;
      play.update(dt, inp);
      if (phase === 'play' && game.duration) {
        const before = Math.ceil(S.timeLeft); S.timeLeft -= dt;
        if (S.timeLeft < 5 && Math.ceil(S.timeLeft) !== before && S.timeLeft > 0) sfx.tick();
        if (S.timeLeft <= 0) S.end('Time’s up');
      }
    }
    play.draw(g, inp);
    hud();
  } else if (phase === 'over') {
    overAt += dt;
    if (overAt > 1.5) { hold = replay(inp) ? hold + dt : Math.max(0, hold - dt * 2); setBar(hold / 1.2); if (hold > 1.2) countdown(); }
  }
  drawFx(dt);
  g.restore();
}
function drawFx(dt) {
  S.fx = S.fx.filter(f => (f.t += dt) < f.life);
  for (const f of S.fx) {
    const k = f.t / f.life;
    if (f.msg) label(g, f.msg, f.x, f.y - k * 9 * S.u, 4.6 * S.u, f.color, f.color === C.brick || f.color === C.ink ? C.line : C.ink);
    else { f.x += f.vx * dt; f.y += f.vy * dt; disc(g, f.x, f.y, f.r * (1 - k), f.color); }
  }
}
function cameraLost() {
  phase = 'error'; setBanner(''); cam.stopCamera();
  panel(`<h2>Camera stopped</h2><p class="status" style="margin-top:14px">The camera was disconnected or turned off.</p><div class="row"><button class="btn" data-a="retry">Try again</button><button class="btn" data-a="home">All games</button></div>`);
}
window.__court = { GAMES, launch, tick, get S() { return S; }, get phase() { return phase; }, get play() { return play; } };
syncSound(); refreshTiles(); requestAnimationFrame(frame);
