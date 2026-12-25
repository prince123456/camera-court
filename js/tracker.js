// Camera + MediaPipe. Turns raw landmarks into smoothed, mirrored screen coordinates
// so games only ever deal with canvas pixels.
const BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
const MODELS = 'https://storage.googleapis.com/mediapipe-models/';
const KINDS = {
  pose: { cls: 'PoseLandmarker', path: 'pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task', opts: { numPoses: 1 } },
  hands: { cls: 'HandLandmarker', path: 'hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task', opts: { numHands: 2 } },
  face: { cls: 'FaceLandmarker', path: 'face_landmarker/face_landmarker/float16/1/face_landmarker.task', opts: { numFaces: 1, outputFaceBlendshapes: true } },
  objects: { cls: 'ObjectDetector', path: 'object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite', opts: { scoreThreshold: .35, maxResults: 8 } },
};
const video = document.getElementById('cam');
const cache = {};
let lib, fileset, stream, mirror = true;

export async function startCamera(preferRear) {
  if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error(), { name: 'Insecure' });
  stopCamera();
  const s = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: { ideal: preferRear ? 'environment' : 'user' } },
  });
  stream = s;
  mirror = s.getVideoTracks()[0].getSettings().facingMode !== 'environment';
  video.srcObject = s;
  await video.play();
}
export function stopCamera() {
  stream?.getTracks().forEach(t => t.stop());
  stream = null; video.srcObject = null;
}
export const cameraLive = () => !!stream?.active && stream.getVideoTracks()[0]?.readyState === 'live';

export async function loadModel(kind) {
  if (!kind || cache[kind]) return;
  lib ??= await import(`${BASE}/vision_bundle.mjs`);
  fileset ??= await lib.FilesetResolver.forVisionTasks(`${BASE}/wasm`);
  const k = KINDS[kind];
  const make = delegate => lib[k.cls].createFromOptions(fileset, {
    baseOptions: { modelAssetPath: MODELS + k.path, delegate }, runningMode: 'VIDEO', ...k.opts,
  });
  try { cache[kind] = await make('GPU'); }
  catch (e) { console.warn('GPU tracking unavailable, using CPU', e); cache[kind] = await make('CPU'); }
}

/* --- screen mapping: video covers the canvas --- */
let map = { ox: 0, oy: 0, dw: 1, dh: 1 };
export function layout(W, H) {
  const vw = video.videoWidth || 16, vh = video.videoHeight || 9, s = Math.max(W / vw, H / vh);
  map = { dw: vw * s, dh: vh * s, ox: (W - vw * s) / 2, oy: (H - vh * s) / 2 };
}
const X = n => map.ox + (mirror ? 1 - n : n) * map.dw;
const Y = n => map.oy + n * map.dh;
export function drawVideo(g) {
  if (video.readyState < 2) return;
  g.save();
  if (mirror) { g.translate(map.ox * 2 + map.dw, 0); g.scale(-1, 1); }
  g.drawImage(video, map.ox, map.oy, map.dw, map.dh);
  g.restore();
}
/** Average colour of a square around the middle of the camera image. */
const probe = Object.assign(document.createElement('canvas'), { width: 16, height: 16 });
const pg = probe.getContext('2d', { willReadFrequently: true });
export function sampleCentre(sizePx) {
  if (video.readyState < 2) return null;
  const s = sizePx / map.dw * video.videoWidth;
  pg.drawImage(video, (video.videoWidth - s) / 2, (video.videoHeight - s) / 2, s, s, 0, 0, 16, 16);
  const d = pg.getImageData(0, 0, 16, 16).data, c = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) c[j] += d[i + j] / 256;
  return c;
}

/* --- per-frame detection --- */
const blank = () => ({ fresh: false, pose: null, hands: [], face: null, objects: [] });
let out = blank(), lastTime = -1, lastStamp = 0, lastRun = 0;
export function resetTracking() { out = blank(); lastTime = -1; }

export function track(kind) {
  if (window.__fakeInput) return window.__fakeInput();   // used by automated tests
  out.fresh = false;
  const det = cache[kind], now = performance.now();
  if (!det || video.readyState < 2 || video.currentTime === lastTime) return out;
  if (kind === 'objects' && now - lastRun < 140) return out;
  lastTime = video.currentTime;
  const dt = Math.min(.2, Math.max(.008, (now - lastRun) / 1000));
  lastRun = now;
  lastStamp = Math.max(lastStamp + 1, now);              // must strictly increase
  const r = det.detectForVideo(video, lastStamp);
  out.fresh = true;
  if (kind === 'pose') out.pose = readPose(r, dt);
  else if (kind === 'hands') out.hands = readHands(r, dt);
  else if (kind === 'face') out.face = readFace(r);
  else out.objects = r.detections.map(({ categories: [c], boundingBox: b }) => {
    const x0 = X(b.originX / video.videoWidth), x1 = X((b.originX + b.width) / video.videoWidth);
    return { label: c.categoryName, score: c.score, x: Math.min(x0, x1), y: Y(b.originY / video.videoHeight), w: Math.abs(x1 - x0), h: b.height / video.videoHeight * map.dh };
  });
  return out;
}
function smooth(prev, x, y, v, dt) {
  if (!prev) return { x, y, v, vx: 0, vy: 0, px: x, py: y };
  const a = .65, nx = prev.x + (x - prev.x) * a, ny = prev.y + (y - prev.y) * a;
  return { x: nx, y: ny, v, vx: prev.vx * .3 + (nx - prev.x) / dt * .7, vy: prev.vy * .3 + (ny - prev.y) / dt * .7, px: prev.x, py: prev.y };
}
function readPose(r, dt) {
  const L = r.landmarks[0];
  if (!L) return null;
  const p = L.map((l, i) => smooth(out.pose?.p[i], X(l.x), Y(l.y), l.visibility ?? 1, dt));
  return { p, ...bodyFrame(p) };
}
/** Handy anchors: shoulder centre, shoulder width, nose and extended fists. */
export function bodyFrame(p) {
  const l = p[11], r = p[12];
  const fist = (w, e) => ({ x: p[w].x + (p[w].x - p[e].x) * .3, y: p[w].y + (p[w].y - p[e].y) * .3, vx: p[w].vx, vy: p[w].vy, v: p[w].v });
  // "left"/"right" mean sides of the screen, so games work mirrored or not
  const lm = l.x <= r.x;
  const A = lm ? [11, 13, 15, 23] : [12, 14, 16, 24], B = lm ? [12, 14, 16, 24] : [11, 13, 15, 23];
  return {
    cx: (l.x + r.x) / 2, cy: (l.y + r.y) / 2, sw: Math.hypot(l.x - r.x, l.y - r.y), nose: p[0],
    left: { sh: p[A[0]], el: p[A[1]], wr: p[A[2]], hip: p[A[3]], fist: fist(A[2], A[1]) },
    right: { sh: p[B[0]], el: p[B[1]], wr: p[B[2]], hip: p[B[3]], fist: fist(B[2], B[1]) },
  };
}
function readHands(r, dt) {
  const old = [...out.hands];
  return r.landmarks.map(L => {
    const pts = L.map(l => ({ x: X(l.x), y: Y(l.y) }));
    const c = pts[9], size = Math.hypot(pts[0].x - c.x, pts[0].y - c.y);
    let bi = -1, bd = map.dw * .25;
    old.forEach((h, i) => { const d = Math.hypot(h.x - c.x, h.y - c.y); if (d < bd) { bd = d; bi = i; } });
    const prev = bi >= 0 ? old.splice(bi, 1)[0] : null;
    return { pts, r: size, ...smooth(prev, c.x, c.y, 1, dt) };
  });
}
function readFace(r) {
  const L = r.faceLandmarks[0];
  if (!L) return null;
  const pts = L.map(l => ({ x: X(l.x), y: Y(l.y) })), shapes = {};
  for (const c of r.faceBlendshapes[0].categories) shapes[c.categoryName] = c.score;
  let [a, b] = [pts[33], pts[263]];                       // outer eye corners
  if (a.x > b.x) [a, b] = [b, a];
  const top = pts[10], chin = pts[152];
  return { pts, shapes, roll: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI, x: (top.x + chin.x) / 2, y: (top.y + chin.y) / 2, size: Math.hypot(top.x - chin.x, top.y - chin.y) };
}
