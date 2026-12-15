// Coldshot Winter Games — moteur partagé
const T = window.THREE;
export { T };

// ---------------------------------------------------------------- utilitaires
export const U = {
  clamp: (v, a, b) => v < a ? a : v > b ? b : v,
  lerp: (a, b, t) => a + (b - a) * t,
  ease: t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
  smooth: (a, b, t) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); },
  wrapA: a => { while (a > Math.PI) a -= 6.283185307; while (a < -Math.PI) a += 6.283185307; return a; },
  damp: (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)),
  hash(s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; },
  rng(seed) { let a = (typeof seed === 'number' ? seed : U.hash(seed)) >>> 0 || 1; const f = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f.gauss = () => { let u = 0, v = 0; while (!u) u = f(); while (!v) v = f(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185 * v); }; f.pick = a => a[Math.floor(f() * a.length)]; f.range = (a, b) => a + (b - a) * f(); return f; },
  fmt(s, dec = 2) { if (s == null || !isFinite(s)) return '—'; const neg = s < 0; s = Math.abs(s); const m = Math.floor(s / 60), r = s - m * 60; let str = r.toFixed(dec); if (m) { if (r < 10) str = '0' + str; str = m + ':' + str; } return (neg ? '-' : '') + str.replace('.', ','); },
  gap(s, dec = 2) { return (s >= 0 ? '+' : '−') + U.fmt(Math.abs(s), dec); },
  pts(v, dec = 1) { return v == null || !isFinite(v) ? '—' : v.toFixed(dec).replace('.', ','); },
  esc: s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
  hex: c => '#' + (c >>> 0).toString(16).padStart(6, '0'),
};
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const { clamp, lerp } = U;

// ---------------------------------------------------------------- sauvegarde
export const store = {
  P: 'cwg1.',
  get(k, d) { try { const v = localStorage.getItem(this.P + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(this.P + k, JSON.stringify(v)); } catch (e) { } },
  del(k) { try { localStorage.removeItem(this.P + k); } catch (e) { } },
  dump() { const o = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(this.P)) o[k] = localStorage.getItem(k); } } catch (e) { } return o; },
  load(o) { if (!o || typeof o !== 'object') return 0; let n = 0; for (const k in o) if (k.startsWith(this.P) && typeof o[k] === 'string') { try { localStorage.setItem(k, o[k]); n++; } catch (e) { } } return n; },
};

// ---------------------------------------------------------------- rendu
const canvas = $('#gl');
const isTouch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
const lowEnd = isTouch && Math.min(screen.width, screen.height) < 900;
document.body.classList.toggle('touch', isTouch);
const R = new T.WebGLRenderer({ canvas, antialias: !lowEnd, powerPreference: 'high-performance', stencil: false, logarithmicDepthBuffer: true });
R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = true;
const TM = new URLSearchParams(location.search).get('tm'); if (TM) { R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = +TM; }
const scene = new T.Scene();
const cam = new T.PerspectiveCamera(60, 1, .1, 5000);
scene.add(cam);

const QUAL = {
  bas: { pr: .7, shadow: 512, crowd: .25, trees: .35, snow: 500, aniso: 2, mirror: 0, shadowsOn: false },
  moyen: { pr: 1, shadow: 1024, crowd: .55, trees: .65, snow: 1300, aniso: 4, mirror: 0, shadowsOn: true },
  haut: { pr: 1.5, shadow: 2048, crowd: 1, trees: 1, snow: 2400, aniso: 8, mirror: 0, shadowsOn: true },
  ultra: { pr: 2, shadow: 4096, crowd: 1.35, trees: 1.3, snow: 3600, aniso: 16, mirror: 0, shadowsOn: true },
};
const autoQ = () => lowEnd ? 'bas' : isTouch ? 'moyen' : (navigator.hardwareConcurrency || 4) >= 8 ? 'haut' : 'moyen';
let qName = store.get('quality', 'auto'), Q = QUAL[qName === 'auto' ? autoQ() : qName] || QUAL.moyen;
let drs = 1; // résolution dynamique
function applyPR() { R.setPixelRatio(Math.min(window.devicePixelRatio || 1, Q.pr) * drs); }
function resize() { applyPR(); R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// ---------------------------------------------------------------- textures & matériaux
const texCache = new Map();
function ctex(w, h, draw, key, rep) {
  if (key && texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.anisotropy = Q.aniso; t.userData = t.userData || {};
  if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; }
  if (key) { t.userData.keep = true; texCache.set(key, t); }
  return t;
}
function noiseFill(c, w, h, base, amp, scale, seed) {
  const r = U.rng(seed || 7), img = c.createImageData(w, h), d = img.data;
  const g = new Float32Array(w * h);
  for (let o = 0; o < 4; o++) { const s = scale * Math.pow(2, o), a = Math.pow(.5, o), gw = Math.ceil(w / s) + 1, gh = Math.ceil(h / s) + 1, grid = new Float32Array(gw * gh).map(() => r()); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const fx = x / s, fy = y / s, ix = fx | 0, iy = fy | 0, ux = fx - ix, uy = fy - iy; const gx = i => i % (gw - 1); const v00 = grid[iy % (gh - 1) * gw + gx(ix)], v10 = grid[iy % (gh - 1) * gw + gx(ix + 1)], v01 = grid[(iy + 1) % (gh - 1) * gw + gx(ix)], v11 = grid[(iy + 1) % (gh - 1) * gw + gx(ix + 1)]; const sx = ux * ux * (3 - 2 * ux), sy = uy * uy * (3 - 2 * uy); g[y * w + x] += a * lerp(lerp(v00, v10, sx), lerp(v01, v11, sx), sy); } }
  for (let i = 0; i < w * h; i++) { const v = (g[i] / 1.875 - .5) * amp; d[i * 4] = clamp(base[0] + v, 0, 255); d[i * 4 + 1] = clamp(base[1] + v, 0, 255); d[i * 4 + 2] = clamp(base[2] + v * 1.05, 0, 255); d[i * 4 + 3] = 255; }
  c.putImageData(img, 0, 0);
}
const TEX = {
  snow: () => ctex(512, 512, (c, w, h) => { noiseFill(c, w, h, [234, 240, 247], 26, 48, 3); const r = U.rng(9); for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(255,255,255,${.25 + r() * .5})`; c.fillRect(r() * w, r() * h, 1.2, 1.2); } for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(150,170,200,${.03 + r() * .05})`; c.beginPath(); c.arc(r() * w, r() * h, 3 + r() * 14, 0, 7); c.fill(); } }, 'snow', true),
  groomed: () => ctex(512, 512, (c, w, h) => { noiseFill(c, w, h, [236, 242, 248], 18, 40, 5); for (let y = 0; y < h; y += 16) { const g = c.createLinearGradient(0, y, 0, y + 16); g.addColorStop(0, 'rgba(255,255,255,.08)'); g.addColorStop(.5, 'rgba(140,160,185,.07)'); g.addColorStop(1, 'rgba(255,255,255,.08)'); c.fillStyle = g; c.fillRect(0, y, w, 16); } const r = U.rng(4); for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(255,255,255,${.2 + r() * .4})`; c.fillRect(r() * w, r() * h, 1, 1); } }, 'groomed', true),
  ice: () => ctex(512, 512, (c, w, h) => { noiseFill(c, w, h, [222, 236, 244], 14, 32, 11); const r = U.rng(4); c.lineCap = 'round'; for (let i = 0; i < 520; i++) { const x = r() * w, y = r() * h, a = r() * 6.28, l = 6 + r() * 70; c.strokeStyle = `rgba(255,255,255,${.06 + r() * .16})`; c.lineWidth = r() < .9 ? .6 : 1.4; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a + .3) * l * .5, y + Math.sin(a + .3) * l * .5, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); } }, 'ice', true),
  rock: () => ctex(128, 128, (c, w, h) => noiseFill(c, w, h, [92, 100, 110], 70, 8, 13), 'rock', true),
  wood: () => ctex(128, 128, (c, w, h) => { noiseFill(c, w, h, [120, 84, 52], 30, 4, 21); for (let y = 0; y < h; y += 3) { c.fillStyle = 'rgba(60,36,20,.12)'; c.fillRect(0, y, w, 1); } }, 'wood', true),
};
function label(txt, w, h, fs, bg, fg, opt = {}) {
  return ctex(w, h, c => { if (bg) { c.fillStyle = bg; c.fillRect(0, 0, w, h); } c.fillStyle = fg; c.font = `${opt.it === false ? '' : 'italic '}800 ${fs}px "Barlow Condensed",sans-serif`; c.textAlign = opt.align || 'center'; c.textBaseline = 'middle'; c.fillText(txt, opt.align === 'left' ? 12 : w / 2, h / 2 + 2); if (opt.bar) { c.fillStyle = opt.bar; c.fillRect(0, h - 6, w, 6); } }, opt.key);
}
const mats = new Map();
function mat(color, o = {}) { const k = color + JSON.stringify(o); if (mats.has(k)) return mats.get(k); const m = new T.MeshStandardMaterial(Object.assign({ color, roughness: .8, metalness: 0 }, o)); m.userData.keep = true; mats.set(k, m); return m; }

// ---------------------------------------------------------------- fusion de géométries (1 draw call par groupe)
class Builder {
  constructor() { this.parts = []; this._m = new T.Matrix4(); this._q = new T.Quaternion(); this._e = new T.Euler(); this._s = new T.Vector3(); this._p = new T.Vector3(); }
  add(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) { this._e.set(rx, ry, rz); this._q.setFromEuler(this._e); this._p.set(x, y, z); this._s.set(sx, sy, sz); const m = new T.Matrix4().compose(this._p, this._q, this._s); this.parts.push([g, m, new T.Color(color)]); return this; }
  box(w, h, d, c, x, y, z, rx, ry, rz) { return this.add(new T.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz); }
  cyl(r1, r2, h, c, x, y, z, rx, ry, rz, seg = 10) { return this.add(new T.CylinderGeometry(r1, r2, h, seg), c, x, y, z, rx, ry, rz); }
  sph(r, c, x, y, z, sx = 1, sy = 1, sz = 1, seg = 12) { return this.add(new T.SphereGeometry(r, seg, Math.max(6, seg * .7 | 0)), c, x, y, z, 0, 0, 0, sx, sy, sz); }
  geo() {
    let n = 0; const ps = this.parts.map(([g, m, c]) => { const q = g.index ? g.toNonIndexed() : g; if (q !== g) g.dispose(); q.applyMatrix4(m); n += q.attributes.position.count; return [q, c]; });
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), Cc = new Float32Array(n * 3), UV = new Float32Array(n * 2); let o = 0;
    for (const [g, c] of ps) { const cnt = g.attributes.position.count; P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) UV.set(g.attributes.uv.array, o * 2); for (let i = 0; i < cnt; i++) { Cc[(o + i) * 3] = c.r; Cc[(o + i) * 3 + 1] = c.g; Cc[(o + i) * 3 + 2] = c.b; } o += cnt; g.dispose(); }
    const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(P, 3)); G.setAttribute('normal', new T.BufferAttribute(N, 3)); G.setAttribute('color', new T.BufferAttribute(Cc, 3)); G.setAttribute('uv', new T.BufferAttribute(UV, 2)); G.computeBoundingSphere(); this.parts = []; return G;
  }
  mesh(m) { return new T.Mesh(this.geo(), m || vcMat()); }
}
const _vc = {}; function vcMat(o = {}) { const k = JSON.stringify(o); if (!_vc[k]) { _vc[k] = new T.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: .75, metalness: 0 }, o)); _vc[k].userData.keep = true; } return _vc[k]; }

function disposeTree(o) { o.traverse(c => { if (c.geometry && !c.geometry.userData.keep) c.geometry.dispose(); if (c.material) { (Array.isArray(c.material) ? c.material : [c.material]).forEach(m => { if (m.userData && m.userData.keep) return; for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap', 'alphaMap']) if (m[k] && !(m[k].userData && m[k].userData.keep)) m[k].dispose(); m.dispose(); }); } }); }

// ---------------------------------------------------------------- environnement (ciel, montagnes, lumières, météo)
const env = (() => {
  const skyG = new T.SphereGeometry(2400, 32, 18), skyC = new Float32Array(skyG.attributes.position.count * 3);
  skyG.setAttribute('color', new T.BufferAttribute(skyC, 3));
  const sky = new T.Mesh(skyG, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false }));
  sky.renderOrder = -10; sky.frustumCulled = false;
  const stG = new T.BufferGeometry(); { const n = 1200, a = new Float32Array(n * 3), r = U.rng(2); for (let i = 0; i < n; i++) { const th = r() * 6.283, ph = r() * 1.3 + .1; a.set([Math.cos(th) * Math.cos(ph) * 2200, Math.sin(ph) * 2200, Math.sin(th) * Math.cos(ph) * 2200], i * 3); } stG.setAttribute('position', new T.BufferAttribute(a, 3)); }
  const stars = new T.Points(stG, new T.PointsMaterial({ color: 0xd6e6ff, size: 1.5, sizeAttenuation: false, fog: false, transparent: true }));
  stars.frustumCulled = false;
  const orbT = ctex(128, 128, c => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.16, 'rgba(255,250,235,.95)'); g.addColorStop(.32, 'rgba(255,240,210,.22)'); g.addColorStop(1, 'rgba(255,230,200,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }, 'orb');
  const orb = new T.Sprite(new T.SpriteMaterial({ map: orbT, fog: false, depthWrite: false, transparent: true })); orb.scale.set(380, 380, 1);
  // anneaux de montagnes
  const mtnM = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, fog: false, roughness: 1 });
  const mtn = (() => {
    const N = 260, rows = [[1500, -.2, 0], [1650, .35, 1], [1760, 1, 2], [2050, .62, 3]], pos = [], col = [], idx = [], r = U.rng(31);
    const ph = [r() * 6, r() * 6, r() * 6, r() * 6];
    for (let i = 0; i <= N; i++) {
      const a = i / N * 6.2832, H = 230 + 170 * Math.sin(a * 3 + ph[0]) + 110 * Math.sin(a * 7 + ph[1]) + 60 * Math.sin(a * 13 + ph[2]) + 34 * Math.sin(a * 29 + ph[3]) + 16 * Math.sin(a * 61);
      rows.forEach(([rad, f, j]) => { const y = f < 0 ? -60 : H * f; pos.push(Math.cos(a) * rad, y, Math.sin(a) * rad); const snow = j >= 2 || (j === 1 && H > 260); col.push(...(j === 0 ? [.36, .42, .5] : snow ? (j === 3 ? [.82, .86, .91] : [.97, .98, 1]) : [.5, .56, .63])); });
      if (i < N) for (let j = 0; j < 3; j++) { const a0 = i * 4 + j, b0 = (i + 1) * 4 + j; idx.push(a0, b0, a0 + 1, b0, b0 + 1, a0 + 1); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new T.Mesh(g, mtnM); m.renderOrder = -5; m.frustumCulled = false; return m;
  })();
  const hemi = new T.HemisphereLight(0xb4d2e0, 0x2a3a44, 1);
  const sun = new T.DirectionalLight(0xffffff, .8);
  sun.castShadow = Q.shadowsOn; sun.shadow.mapSize.set(Q.shadow, Q.shadow);
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 900 });
  sun.shadow.bias = -.0002; sun.shadow.normalBias = .045;
  const fill = new T.DirectionalLight(0x9fc4ff, .18);
  const cloudT = ctex(1024, 512, (c, w, h) => { const r = U.rng(17); c.clearRect(0, 0, w, h); for (let i = 0; i < 160; i++) { const x = r() * w, y = h * .25 + r() * h * .5, rr = 30 + r() * 110; const g = c.createRadialGradient(x, y, 0, x, y, rr); const a = .05 + r() * .1; g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(x, y, rr * 1.8, rr * .55, 0, 0, 7); c.fill(); } }, 'clouds');
  cloudT.wrapS = T.RepeatWrapping;
  const clouds = new T.Mesh(new T.SphereGeometry(2200, 32, 12, 0, Math.PI * 2, 0, Math.PI * .42), new T.MeshBasicMaterial({ map: cloudT, transparent: true, fog: false, depthWrite: false, side: T.BackSide }));
  clouds.renderOrder = -8; clouds.frustumCulled = false;
  // plaine lointaine sous l'horizon : plus de vide gris au bout des pistes
  const plainM = new T.MeshStandardMaterial({ map: null, color: 0xe9eef4, roughness: 1 });
  const plain = new T.Mesh(new T.RingGeometry(260, 2300, 48, 2), plainM); plain.rotation.x = -Math.PI / 2; plain.position.y = -70; plain.renderOrder = -4;
  let baseY = 0;
  const g = new T.Group(); g.add(sky, stars, orb, clouds, mtn, plain, hemi, sun, sun.target, fill); scene.add(g);
  // neige qui tombe
  let snow = null;
  function mkSnow() {
    if (snow) { scene.remove(snow); snow.geometry.dispose(); }
    const n = Q.snow, a = new Float32Array(n * 3), r = U.rng(5); for (let i = 0; i < n; i++) a.set([(r() - .5) * 80, r() * 34, (r() - .5) * 80], i * 3);
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(a, 3));
    snow = new T.Points(sg, new T.PointsMaterial({ color: 0xffffff, size: .12, transparent: true, opacity: .85, depthWrite: false, map: orbT, alphaTest: .02 }));
    snow.frustumCulled = false; scene.add(snow);
  }
  mkSnow();
  const sunDir = new T.Vector3(-.4, .75, -.35).normalize();
  const WX = {
    soleil: { name: 'Grand soleil', zen: 0x2e6fc4, hor: 0xcfe6f7, fog: 0xc6dbea, fn: 300, ff: 2600, hemi: [0xdcecff, 0x6c7f8c, .95], sun: [0xfff3df, 1.15], el: .62, snow: 0, wind: .2, stars: 0, temp: -4, mtn: 1, light: 'jour' },
    voile: { name: 'Ciel voilé', zen: 0x5d7d9c, hor: 0xd6e0e8, fog: 0xc9d4dd, fn: 200, ff: 1900, hemi: [0xe6eef5, 0x6a7680, .95], sun: [0xf2f2f0, .6], el: .55, snow: 0, wind: .35, stars: 0, temp: -6, mtn: .9, light: 'jour' },
    neige: { name: 'Chute de neige', zen: 0x7c8a98, hor: 0xc7cfd6, fog: 0xbcc5cd, fn: 40, ff: 520, hemi: [0xe2e8ee, 0x6e7880, .95], sun: [0xe8ecf0, .32], el: .5, snow: 1, wind: .5, stars: 0, temp: -9, mtn: .25, light: 'jour' },
    brouillard: { name: 'Brouillard', zen: 0xa7b1ba, hor: 0xc9d0d6, fog: 0xc3cad0, fn: 12, ff: 260, hemi: [0xe4e8ec, 0x7a848c, 1], sun: [0xffffff, .22], el: .5, snow: .15, wind: .15, stars: 0, temp: -3, mtn: 0, light: 'jour' },
    nuit: { name: 'Nocturne', zen: 0x050912, hor: 0x1b2738, fog: 0x101826, fn: 80, ff: 900, hemi: [0x6f86a8, 0x1a222c, .55], sun: [0xc8dcff, .55], el: .7, snow: 0, wind: .25, stars: 1, temp: -12, mtn: .55, light: 'nuit' },
    couchant: { name: 'Fin de journée', zen: 0x29466e, hor: 0xf3b98a, fog: 0xd8b39a, fn: 240, ff: 2200, hemi: [0xffd9be, 0x5a5f6e, .85], sun: [0xffc58c, 1.05], el: .2, snow: 0, wind: .3, stars: 0, temp: -7, mtn: 1, light: 'jour' },
    salle: { name: 'Patinoire couverte', zen: 0x0b0f14, hor: 0x1a222b, fog: 0x0e1318, fn: 120, ff: 600, hemi: [0xdfe8f2, 0x3a4652, .78], sun: [0xffffff, .5], el: .95, snow: 0, wind: 0, stars: 0, temp: -3, mtn: 0, light: 'salle', indoor: 1 },
  };
  let cur = WX.soleil, curId = 'soleil', windV = 0, windT = 0, envTex = null;
  const pm = new T.PMREMGenerator(R);
  function paint(z, h) { const cz = new T.Color(z), ch = new T.Color(h), p = skyG.attributes.position, c = new T.Color(); for (let i = 0; i < p.count; i++) { const t = clamp(p.getY(i) / 2400 * 2.3, 0, 1); c.copy(ch).lerp(cz, Math.pow(t, .65)); if (p.getY(i) < 0) c.copy(ch).multiplyScalar(.85); skyC[i * 3] = c.r; skyC[i * 3 + 1] = c.g; skyC[i * 3 + 2] = c.b; } skyG.attributes.color.needsUpdate = true; }
  const envCache = {};
  function buildEnvMap(w) {
    if (envCache[curId]) { scene.environment = envCache[curId].texture; return; }
    const es = new T.Scene(); const sm = sky.clone(); sm.material = sky.material; es.add(sm);
    if (w.indoor || w.light === 'nuit') { const lm = new T.MeshBasicMaterial({ color: 0xffffff }); for (let i = 0; i < 10; i++) { const b = new T.Mesh(new T.BoxGeometry(160, 6, 40), lm); const a = i / 10 * 6.283; b.position.set(Math.cos(a) * 600, 700, Math.sin(a) * 600); b.lookAt(0, 0, 0); es.add(b); } }
    else { const s = new T.Mesh(new T.SphereGeometry(120, 12, 8), new T.MeshBasicMaterial({ color: new T.Color(w.sun[0]).multiplyScalar(4 * w.sun[1]) })); s.position.copy(sunDir).multiplyScalar(1800); es.add(s); const gr = new T.Mesh(new T.CircleGeometry(2300, 24), new T.MeshBasicMaterial({ color: 0xe6edf3 })); gr.rotation.x = -Math.PI / 2; gr.position.y = -40; es.add(gr); }
    const rt = pm.fromScene(es, .03); envCache[curId] = rt; es.traverse(o => { if (o !== sm && o.geometry) { o.geometry.dispose(); } if (o !== sm && o.material) o.material.dispose(); });
    scene.environment = rt.texture;
  }
  function set(id, o = {}) {
    const w = WX[id] || WX.soleil; cur = w; curId = id;
    paint(w.zen, w.hor); scene.background = new T.Color(w.hor);
    scene.fog = new T.Fog(w.fog, o.fn ?? w.fn, o.ff ?? w.ff);
    hemi.color.setHex(w.hemi[0]); hemi.groundColor.setHex(w.hemi[1]); hemi.intensity = w.hemi[2];
    sun.color.setHex(w.sun[0]); sun.intensity = w.sun[1];
    sunDir.set(-.45, w.el, -.4).normalize();
    stars.visible = !!w.stars; orb.visible = !w.indoor && w.light !== 'nuit' && id !== 'brouillard' && id !== 'neige';
    orb.material.opacity = id === 'voile' ? .5 : 1;
    plain.visible = !w.indoor; baseY = cam.position.y - 40; mtn.visible = !w.indoor && w.mtn > 0; mtnM.color.setScalar(1); mtn.material.color.setScalar(.35 + .65 * w.mtn);
    sky.visible = !w.indoor; clouds.visible = !w.indoor && w.light !== 'nuit'; clouds.material.opacity = id === 'voile' ? 1 : id === 'neige' || id === 'brouillard' ? .7 : id === 'soleil' ? .55 : .85; clouds.material.color.set(id === 'couchant' ? 0xffd2b0 : 0xffffff);
    snow.visible = w.snow > 0; snow.material.opacity = .25 + .65 * w.snow;
    fill.intensity = w.indoor ? .35 : .16;
    buildEnvMap(w);
  }
  const _v = new T.Vector3(), _sp = new T.Vector3(), _o0 = new T.Vector3(), _up = new T.Vector3(0, 1, 0), _lm = new T.Matrix4(), _li = new T.Matrix4();
  function update(dt, focus) {
    windT += dt; windV = cur.wind * (0.7 + .3 * Math.sin(windT * .37) + .2 * Math.sin(windT * 1.3));
    // le soleil et sa caméra d'ombre suivent l'action
    if (focus) { // caméra d'ombre calée sur la grille de texels : pas de scintillement quand on bouge
      _lm.lookAt(_o0, _v.copy(sunDir).negate(), _up); _li.copy(_lm).invert(); _sp.copy(focus).applyMatrix4(_li);
      const c = sun.shadow.camera, tex = (c.right - c.left) / sun.shadow.mapSize.x; _sp.x = Math.round(_sp.x / tex) * tex; _sp.y = Math.round(_sp.y / tex) * tex; _sp.applyMatrix4(_lm);
      sun.position.copy(_sp).addScaledVector(sunDir, 300); sun.target.position.copy(_sp); fill.position.copy(_sp).add(_v.set(30, 40, 50)); }
    baseY += (cam.position.y - 40 - baseY) * Math.min(1, dt * 1.5); if (!isFinite(baseY)) baseY = 0; g.position.set(cam.position.x, baseY, cam.position.z); sky.position.y = 0; // ciel et montagnes centrés sur la caméra (pas de parallaxe)
    sun.position.sub(g.position); sun.target.position.sub(g.position); fill.position.sub(g.position);
    orb.position.copy(sunDir).multiplyScalar(2100); clouds.rotation.y += dt * .002;
    if (snow.visible) {
      const a = snow.geometry.attributes.position.array, n = a.length / 3, fall = 2.4 * dt, wx = windV * 3 * dt, cx = cam.position.x, cy = cam.position.y, cz = cam.position.z;
      for (let i = 0; i < n; i++) { const j = i * 3; a[j + 1] -= fall * (.7 + (i % 7) * .08); a[j] += wx + Math.sin(windT + i) * .004; if (a[j + 1] < cy - 6) a[j + 1] += 34; if (a[j + 1] > cy + 28) a[j + 1] -= 34; let dx = a[j] - cx; if (dx > 40) a[j] -= 80; else if (dx < -40) a[j] += 80; let dz = a[j + 2] - cz; if (dz > 40) a[j + 2] -= 80; else if (dz < -40) a[j + 2] += 80; }
      snow.geometry.attributes.position.needsUpdate = true;
    }
  }
  function shadowBox(s) { const c = sun.shadow.camera; if (c.right !== s) { c.left = c.bottom = -s; c.right = c.top = s; c.updateProjectionMatrix(); } }
  function setQ() { sun.castShadow = Q.shadowsOn; if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } sun.shadow.mapSize.set(Q.shadow, Q.shadow); mkSnow(); set(curId); }
  return { WX, set, update, shadowBox, setQ, setBase(y) { baseY = y; }, get cur() { return cur; }, get id() { return curId; }, get wind() { return windV; }, sun, hemi, sunDir, group: g };
})();

// ---------------------------------------------------------------- objets de décor partagés
// sapins instanciés
const treeGeo = (() => { const b = new Builder(); b.cyl(.12, .16, 1.2, 0x4a3426, 0, .6, 0, 0, 0, 0, 6); const lay = [[1.6, 2.1, 1.4], [1.25, 1.9, 2.5], [.9, 1.6, 3.5], [.55, 1.3, 4.4]]; lay.forEach(([r, h, y], i) => { b.add(new T.ConeGeometry(r, h, 7), i % 2 ? 0x1f3d2c : 0x23452f, 0, y, 0); b.add(new T.ConeGeometry(r * .82, h * .32, 7), 0xf2f6fa, 0, y + h * .3, 0); }); const g = b.geo(); g.userData.keep = true; return g; })();
function forest(pts, o = {}) { // pts: [[x,y,z,scale]]
  const n = Math.floor(pts.length * Q.trees); if (!n) return new T.Group();
  const m = new T.InstancedMesh(treeGeo, vcMat({ roughness: .9 }), n); const M = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), p = new T.Vector3(), e = new T.Euler();
  const col = new T.Color(); const step = pts.length / n; for (let i = 0; i < n; i++) { const t = pts[Math.floor(i * step)]; const hsh = Math.abs(Math.sin(t[0] * 12.9898 + t[2] * 78.233) * 43758.5453) % 1; e.set(0, hsh * 6.28, 0); q.setFromEuler(e); const sc = t[3] || 1; s.set(sc * (.9 + hsh * .2), sc * (.85 + ((hsh * 7) % 1) * .35), sc * (.9 + hsh * .2)); p.set(t[0], t[1] - .2, t[2]); M.compose(p, q, s); m.setMatrixAt(i, M); col.setScalar(.82 + ((hsh * 13) % 1) * .3); m.setColorAt(i, col); }
  if (m.instanceColor) m.instanceColor.needsUpdate = true; m.castShadow = !!o.shadow; m.receiveShadow = false; return m;
}
// public instancié, qui saute quand il y a de l'ambiance
const crowdU = { uT: { value: 0 }, uX: { value: .3 } };
const crowdGeo = (() => { const b = new Builder(); b.box(.42, .62, .28, 0xffffff, 0, .55, 0); b.sph(.12, 0xe8c4a0, 0, 1.0, 0, 1, 1, 1, 8); b.sph(.125, 0xffffff, 0, 1.06, 0, 1, .55, 1, 8); b.box(.12, .5, .12, 0xffffff, .27, .62, 0, 0, 0, .25); b.box(.12, .5, .12, 0xffffff, -.27, .62, 0, 0, 0, -.25); b.box(.36, .5, .24, 0x2a3138, 0, .05, 0); const g = b.geo(); g.userData.keep = true; return g; })();
const crowdMat = (() => { const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .9 }); m.userData.keep = true; m.onBeforeCompile = sh => { Object.assign(sh.uniforms, crowdU); sh.vertexShader = 'attribute float aPh;\nuniform float uT;\nuniform float uX;\n' + sh.vertexShader.replace('#include <color_vertex>', 'vColor=vec3(1.);\n#ifdef USE_COLOR\nvColor*=color;\n#endif\n#ifdef USE_INSTANCING_COLOR\nif(min(color.r,min(color.g,color.b))>.95)vColor*=instanceColor;\n#endif').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat jp=max(0.,sin(uT*(5.5+aPh*3.)+aPh*40.));transformed.y+=jp*jp*.22*uX*step(.3,fract(aPh*7.3));if(position.y>.4&&abs(position.x)>.2){transformed.y+=uX*.35*step(.5,fract(aPh*3.1));}'); }; return m; })();
function crowd(pts, colors) { // pts: [[x,y,z,yaw]]
  const n = Math.floor(pts.length * Q.crowd); if (!n) return new T.Group();
  const m = new T.InstancedMesh(crowdGeo, crowdMat, n), M = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(1, 1, 1), p = new T.Vector3(), e = new T.Euler(), col = new T.Color(), ph = new Float32Array(n), r = U.rng(n * 7 + 3);
  const step = pts.length / n; for (let i = 0; i < n; i++) { const t = pts[Math.floor(i * step)]; e.set(0, t[3] || 0, 0); q.setFromEuler(e); p.set(t[0], t[1], t[2]); s.setScalar(.9 + r() * .2); M.compose(p, q, s); m.setMatrixAt(i, M); col.setHex(colors ? colors[Math.floor(r() * colors.length)] : 0x888888); col.offsetHSL(0, 0, (r() - .5) * .12); m.setColorAt(i, col); ph[i] = r(); }
  m.geometry = crowdGeo.clone(); m.geometry.setAttribute('aPh', new T.InstancedBufferAttribute(ph, 1)); m.instanceColor.needsUpdate = true; m.frustumCulled = false; return m;
}
function bannerTex(text, sub, bg = '#0a0e12', fg = '#F3F6F8', ac = '#FF3D2E') { return ctex(512, 96, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = ac; c.beginPath(); c.moveTo(0, 0); c.lineTo(70, 0); c.lineTo(46, h); c.lineTo(0, h); c.fill(); c.fillStyle = fg; c.font = 'italic 800 54px "Barlow Condensed",sans-serif'; c.textBaseline = 'middle'; c.fillText(text, 90, sub ? 38 : h / 2 + 2); if (sub) { c.fillStyle = ac; c.font = 'italic 700 24px "Barlow Condensed",sans-serif'; c.fillText(sub, 92, 76); } }, 'ban:' + text + sub + bg + fg + ac); }
const BANNERS = [['COLDSHOT', 'WINTER GAMES'], ['GIVRE', 'EAU DES ALPES'], ['NORDLYS', 'MONTRES DE PRÉCISION'], ['ALTITUDE', 'TÉLÉCOMS'], ['BOREA', 'ÉNERGIE'], ['KRISTAL', 'OPTIQUE']];
const BCOL = [['#0a0e12', '#F3F6F8', '#FF3D2E'], ['#F3F6F8', '#0a0e12', '#2F6FE4'], ['#14324f', '#F3F6F8', '#8FE3FF'], ['#FF3D2E', '#ffffff', '#0a0e12'], ['#1b1f24', '#FFC93C', '#FFC93C'], ['#e9eef2', '#14324f', '#FF3D2E']];
function boards(path, o = {}) { // panneaux publicitaires le long d'un chemin [[x,y,z,yaw]]
  const g = new T.Group(), h = o.h || .9, w = o.w || 4, geo = new T.BoxGeometry(w, h, .08); const back = mat(0x1b2129, { roughness: .9 });
  const fm = BANNERS.map((b, k) => new T.MeshStandardMaterial({ map: bannerTex(b[0], b[1], ...BCOL[k]), roughness: .6 }));
  path.forEach((p, i) => { const k = (i + (o.off || 0)) % BANNERS.length; const m = new T.Mesh(geo, [back, back, back, back, fm[k], o.both ? fm[(k + 3) % fm.length] : back]); m.position.set(p[0], p[1] + h / 2 + (o.y || 0), p[2]); m.rotation.y = p[3]; m.receiveShadow = true; g.add(m); });
  return g;
}
// drapeau qui flotte (plan découpé, animé dans le shader)
const flagU = { uT: crowdU.uT };
function flagMesh(tex, w = 1.5, h = 1) { const g = new T.PlaneGeometry(w, h, 10, 4); g.translate(w / 2, 0, 0); const m = new T.MeshStandardMaterial({ map: tex, side: T.DoubleSide, roughness: .8 }); m.onBeforeCompile = sh => { sh.uniforms.uT = flagU.uT; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat k=position.x/' + w.toFixed(2) + ';transformed.z+=sin(position.x*3.-uT*6.)*.12*k;transformed.y+=sin(position.x*2.-uT*4.)*.04*k;'); }; return new T.Mesh(g, m); }

// terrain générique : grille avec relief et couleur
function terrain(o) { // {w,d,cx,cz,seg, h:(x,z)=>y, tex, rep, color}
  const segX = o.segX || o.seg || 128, segZ = o.segZ || o.seg || 128;
  const g = new T.PlaneGeometry(o.w, o.d, segX, segZ); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, c = new Float32Array(p.count * 3), col = new T.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) + (o.cx || 0), z = p.getZ(i) + (o.cz || 0), y = o.h(x, z); p.setXYZ(i, x, y, z); if (o.color) { o.color(x, z, y, col); } else col.setRGB(1, 1, 1); c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
  g.setAttribute('color', new T.BufferAttribute(c, 3)); g.computeVertexNormals();
  const t = (o.tex || TEX.snow)(); const m = new T.MeshStandardMaterial({ map: t, vertexColors: true, roughness: o.rough ?? .86, metalness: 0, envMapIntensity: .45 });
  if (o.rep) { m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_UV\nvUv=(modelMatrix*vec4(position,1.)).xz/' + o.rep.toFixed(1) + ';\n#endif'); }; }
  const mesh = new T.Mesh(g, m); mesh.receiveShadow = true; return mesh;
}

// ---------------------------------------------------------------- athlètes articulés
const SKIN = [0xe8c4a0, 0xd8a77f, 0xc08a62, 0x8d5a3b, 0xf0d2b6];
function bibTex(num, col) { return ctex(128, 128, (c, w, h) => { c.fillStyle = '#F3F6F8'; c.fillRect(0, 0, w, h); c.fillStyle = col || '#FF3D2E'; c.fillRect(0, 0, w, 20); c.fillStyle = '#0a0e12'; c.font = 'italic 800 84px "Barlow Condensed",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(num ?? ''), w / 2, 74); }); }
function nameTag(txt, col, flagCanvas) {
  const t = ctex(320, 64, c => { c.fillStyle = 'rgba(8,12,17,.85)'; c.beginPath(); c.moveTo(10, 8); c.lineTo(320, 8); c.lineTo(310, 56); c.lineTo(0, 56); c.fill(); c.fillStyle = col; c.fillRect(8, 8, 8, 48); let x = 26; if (flagCanvas) { c.drawImage(flagCanvas, 26, 16, 48, 32); x = 84; } c.fillStyle = '#F3F6F8'; c.font = 'italic 700 34px "Barlow Condensed",sans-serif'; c.textBaseline = 'middle'; c.fillText(txt, x, 33); });
  const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthWrite: false, transparent: true, depthTest: true })); s.scale.set(1.9, .38, 1); s.position.y = 2.35; s.renderOrder = 10;
  s.onBeforeRender = (r, sc, camera) => { const d = camera.position.distanceTo(s.getWorldPosition(_tagV)); s.material.opacity = d < 6 ? 0 : d < 9 ? (d - 6) / 3 : d > 40 ? 0 : d > 32 ? (40 - d) / 8 : 1; };
  return s;
}
const _tagV = new T.Vector3();
const JKEYS = ['py', 'pz', 'tor', 'ty', 'tz', 'hx', 'sLx', 'sRx', 'sLz', 'sRz', 'eL', 'eR', 'poL', 'poR', 'tLx', 'tRx', 'tLz', 'tRz', 'tLy', 'tRy', 'kL', 'kR', 'aLx', 'aRx', 'aLz', 'aRz', 'bx', 'by', 'bz', 'byaw', 'hy'];
const JDEF = { py: .95, pz: 0, tor: .08, ty: 0, tz: 0, hx: 0, sLx: -.15, sRx: -.15, sLz: .12, sRz: .12, eL: -.25, eR: -.25, poL: .15, poR: .15, tLx: -.02, tRx: -.02, tLz: .04, tRz: .04, tLy: 0, tRy: 0, kL: .06, kR: .06, aLx: 0, aRx: 0, aLz: 0, aRz: 0, bx: 0, by: 0, bz: 0, byaw: 0, hy: 0 };
function J(o) { const j = Object.assign({}, JDEF); if (o) Object.assign(j, o); return j; }
/**
 * kit: 'xc' | 'alpine' | 'jump' | 'board' | 'skate' | 'speed' | 'hockey' | 'curling' | 'luge' | 'skeleton' | 'skimo' | 'none'
 */
// formes du corps : profils tournés (membres galbés, torse en V), mis en cache par taille
const shapeCache = new Map();
function lathe(key, prof, seg = 12) { if (shapeCache.has(key)) return shapeCache.get(key).clone(); const g = new T.LatheGeometry(prof.map(([r, y]) => new T.Vector2(Math.max(.001, r), y)), seg); shapeCache.set(key, g); return g.clone(); }
// membre : du haut (y=0) vers le bas (y=-len), rayon r0 -> r1 avec un galbe musculaire, extrémités arrondies
function limbGeo(r0, r1, len, bulge = 0, bpos = .35) { const pts = [], n = 12; pts.push([0, -len - r1 * .6]); for (let i = 0; i <= 3; i++) { const a = i / 3 * Math.PI / 2; pts.push([Math.sin(a) * r1, -len - Math.cos(a) * r1 * .6 + r1 * .6 * 0]); } for (let i = n; i >= 0; i--) { const t = i / n, y = -len * t; const r = r0 + (r1 - r0) * t + bulge * Math.exp(-(((t - bpos) / .28) ** 2)); pts.push([r, y]); } for (let i = 3; i >= 0; i--) { const a = i / 3 * Math.PI / 2; pts.push([Math.sin(a) * r0, Math.cos(a) * r0 * .6]); } return lathe(`l${r0}|${r1}|${len}|${bulge}|${bpos}`, pts.sort((p, q) => p[1] - q[1]).filter((p, i, A) => i === 0 || Math.abs(p[1] - A[i - 1][1]) > 1e-4)); }
function torsoGeo(k = 1) { const P = [[.0, -.02], [.135 * k, 0], [.142 * k, .06], [.128 * k, .17], [.15 * k, .3], [.18 * k, .4], [.19 * k, .47], [.175 * k, .54], [.12 * k, .6], [.055, .64], [.05, .7]]; return lathe('torso' + k, P, 16); }
function athlete(o = {}) {
  const ghost = !!o.ghost, kit = o.kit || 'alpine';
  const suit = o.suit ?? 0x2F6FE4, acc = o.acc ?? 0xF3F6F8, acc2 = o.acc2 ?? 0xFF3D2E, skin = o.skin ?? SKIN[(o.num || 0) % SKIN.length];
  const dark = 0x15191d, black = 0x0a0e12, grey = 0x9aa9b4, hair = [0x2b1d14, 0x4a3020, 0x8a6a3a, 0x1a1a1a, 0x6b4a2a][(o.num || 0) % 5];
  const glossy = kit === 'speed' || kit === 'luge' || kit === 'skeleton' || kit === 'alpine' || kit === 'jump';
  const M = ghost ? new T.MeshBasicMaterial({ color: o.ghostCol || 0xbfefff, transparent: true, opacity: .3, depthWrite: false }) : vcMat({ roughness: glossy ? .42 : .72, envMapIntensity: glossy ? .9 : .5 });
  const root = new T.Group(); root.rotation.order = 'YXZ';
  const body = new T.Group(); body.rotation.order = 'YXZ'; root.add(body);
  const rig = new T.Group(); body.add(rig);
  const G = () => new T.Group();
  const meshes = [];
  const put = (parent, b, x = 0, y = 0, z = 0) => { const m = b.mesh(M); m.position.set(x, y, z); parent.add(m); meshes.push(m); return m; };
  const bulky = kit === 'hockey' ? 1.28 : kit === 'curling' || kit === 'skimo' ? 1.06 : 1;
  const legC = kit === 'hockey' ? acc : suit, sockC = kit === 'hockey' ? suit : kit === 'curling' ? 0x1b2129 : suit;
  const pel = G(); pel.position.y = .95; rig.add(pel);
  { const b = new Builder(); b.add(lathe('pelv' + bulky, [[0, -.12], [.13 * bulky, -.1], [.165 * bulky, -.02], [.16 * bulky, .06], [.14 * bulky, .1], [0, .11]], 16), kit === 'hockey' ? acc : suit, 0, 0, 0, 0, 0, 0, 1, 1, .78); if (kit === 'hockey') b.add(lathe('hpants', [[0, -.2], [.2, -.18], [.21, .02], [.19, .1], [0, .11]], 16), suit, 0, -.02, 0, 0, 0, 0, 1, 1, .85); put(pel, b); }
  const legs = [1, -1].map(sd => {
    const th = G(); th.position.set(sd * .095, -.05, 0); th.rotation.order = 'YXZ'; pel.add(th);
    { const b = new Builder(); b.add(limbGeo(.088 * bulky, .062 * bulky, .43, .014, .3), legC, 0, 0, 0); b.add(new T.BoxGeometry(.022, .36, .1), acc, sd * .072 * bulky, -.2, 0); if (kit === 'hockey') b.add(limbGeo(.12, .1, .3, 0), suit, 0, -.02, 0); put(th, b); }
    const kn = G(); kn.position.y = -.44; th.add(kn);
    { const b = new Builder(); b.add(limbGeo(.064 * bulky, .042 * bulky, .41, .02, .25), sockC, 0, 0, 0); if (kit === 'hockey') b.add(limbGeo(.085, .07, .36, 0), acc, 0, -.02, .015); put(kn, b); }
    const an = G(); an.position.y = -.43; kn.add(an);
    { const b = new Builder(); const boot = (w, h, l, c, y = -.04, z = .045) => { b.add(new T.BoxGeometry(w, h, l), c, 0, y, z); b.sph(w * .5, c, 0, y + h * .1, z + l * .42, 1, .9, 1, 10); };
      if (kit === 'xc' || kit === 'skimo') { boot(.095, .11, .26, kit === 'skimo' ? 0xFF3D2E : black); b.box(.055, .022, kit === 'skimo' ? 1.6 : 1.95, kit === 'skimo' ? 0x2a3138 : dark, 0, -.115, .12); b.add(new T.BoxGeometry(.055, .02, .2), acc2, 0, -.088, 1.16, -.42); if (kit === 'skimo') b.box(.045, .006, 1.3, 0xc8442c, 0, -.128, .1); }
      else if (kit === 'alpine') { boot(.12, .2, .3, acc, -.02, .04); b.box(.07, .035, 1.85, dark, 0, -.13, .12); b.add(new T.BoxGeometry(.07, .025, .2), acc2, 0, -.1, 1.12, -.38); b.box(.075, .05, .24, grey, 0, -.1, .03); b.box(.072, .006, 1.7, acc2, 0, -.11, .12); }
      else if (kit === 'jump') { boot(.1, .14, .28, black, -.03, .04); b.box(.11, .03, 2.45, acc2, 0, -.12, .32); b.add(new T.BoxGeometry(.11, .025, .25), dark, 0, -.09, 1.6, -.35); }
      else if (kit === 'skate' || kit === 'speed' || kit === 'hockey') { boot(.09, .13, .27, kit === 'speed' ? suit : kit === 'skate' ? 0xf3f6f8 : black, -.03, .05); b.box(.01, .06, kit === 'speed' ? .44 : .3, 0xd5dde4, 0, -.13, kit === 'speed' ? .09 : .05); b.box(.03, .03, kit === 'speed' ? .3 : .22, grey, 0, -.105, .06); }
      else if (kit === 'board') { boot(.11, .14, .3, black, -.03, .05); }
      else boot(.09, .09, .26, black, -.05, .05);
      put(an, b); }
    return { th, kn, an };
  });
  const tor = G(); tor.position.y = .06; tor.rotation.order = 'YXZ'; pel.add(tor);
  { const b = new Builder(); b.add(torsoGeo(bulky), suit, 0, 0, 0, 0, 0, 0, 1, 1, .72); for (const sd of [1, -1]) b.add(new T.BoxGeometry(.02, .5, .16), acc, sd * .168 * bulky, .3, 0, 0, 0, sd * .05); b.add(new T.BoxGeometry(.3 * bulky, .04, .2), acc2, 0, .5, 0, 0, 0, 0, 1, 1, .9); b.add(limbGeo(.052, .056, .1, 0), skin, 0, .7, 0);
    if (kit === 'skimo') { b.box(.25, .34, .11, 0x3a434d, 0, .38, -.18); b.box(.22, .07, .09, acc2, 0, .56, -.18); }
    if (kit === 'hockey') { b.add(lathe('hshoulder', [[0, -.05], [.27, -.02], [.28, .06], [.2, .14], [0, .15]], 16), suit, 0, .48, 0, 0, 0, 0, 1, 1, .7); }
    put(tor, b); }
  if (!ghost) { const bt = bibTex(o.num, U.hex(acc2)), bm = new T.MeshStandardMaterial({ map: bt, roughness: .8, polygonOffset: true, polygonOffsetFactor: -1 }); const bg = new T.PlaneGeometry(.22, .24); if (kit !== 'hockey') { const f = new T.Mesh(bg, bm); f.position.set(0, .37, .128); f.rotation.x = -.08; tor.add(f); } const bk = new T.Mesh(bg, bm); bk.position.set(0, .38, kit === 'hockey' ? -.2 : -.126); bk.rotation.y = Math.PI; tor.add(bk); }
  const hd = G(); hd.position.y = .79; hd.rotation.order = 'YXZ'; tor.add(hd);
  { const b = new Builder(); b.sph(.1, skin, 0, 0, 0, 1, 1.18, 1.08, 18); b.box(.035, .04, .04, skin, 0, -.02, .105); b.sph(.03, skin, 0, -.09, .05, 1.6, .9, 1.2, 10); for (const sd of [1, -1]) b.sph(.022, skin, sd * .1, 0, -.005, .6, 1, 1, 8);
    const helmet = kit === 'alpine' || kit === 'jump' || kit === 'board' || kit === 'luge' || kit === 'skeleton' || kit === 'hockey' || kit === 'skimo';
    if (kit === 'speed') { b.add(new T.SphereGeometry(.118, 18, 12, 0, 6.283, 0, 1.75), suit, 0, .015, -.005, 0, 0, 0, 1, 1.12, 1.08); b.add(new T.BoxGeometry(.19, .04, .05), black, 0, .012, .1); }
    else if (helmet) { b.add(new T.SphereGeometry(.135, 18, 12, 0, 6.283, 0, 1.9), kit === 'hockey' ? suit : acc2, 0, .025, -.01, 0, 0, 0, 1, 1.05, 1.1); b.add(new T.SphereGeometry(.137, 18, 4, 0, 6.283, 1.55, .12), acc, 0, .025, -.01, 0, 0, 0, 1, 1.05, 1.1); if (kit !== 'hockey') { b.add(new T.BoxGeometry(.2, .065, .07), black, 0, .015, .1); b.add(new T.BoxGeometry(.19, .045, .02), 0x7fd3f0, 0, .015, .135); } else { b.add(new T.BoxGeometry(.19, .13, .015), grey, 0, -.06, .13); } }
    else if (kit === 'xc' || kit === 'curling') { b.add(new T.SphereGeometry(.112, 18, 10, 0, 6.283, 0, 1.55), kit === 'curling' ? acc2 : suit, 0, .02, 0, 0, 0, 0, 1, 1.1, 1.08); if (kit === 'xc') { b.add(new T.BoxGeometry(.19, .04, .05), black, 0, .015, .1); b.add(new T.BoxGeometry(.18, .03, .02), 0xd08a30, 0, .015, .125); } }
    else { b.add(new T.SphereGeometry(.106, 16, 10, 0, 6.283, 0, 1.45), hair, 0, .022, -.01, 0, 0, 0, 1, 1.12, 1.1); }
    put(hd, b); }
  const arms = [1, -1].map(sd => {
    const sh = G(); sh.position.set(sd * .2 * bulky, .56, 0); sh.rotation.order = 'ZXY'; tor.add(sh);
    { const b = new Builder(); b.add(limbGeo(.058 * bulky, .044 * bulky, .29, .012, .3), suit, 0, 0, 0); b.add(new T.BoxGeometry(.02, .26, .07), acc, sd * .05 * bulky, -.14, 0); put(sh, b); }
    const el = G(); el.position.y = -.29; sh.add(el);
    { const b = new Builder(); const glove = kit === 'hockey' ? acc2 : kit === 'skate' || kit === 'speed' ? skin : black; b.add(limbGeo(.044 * bulky, .034 * bulky, .26, .01, .25), suit, 0, 0, 0); b.sph(kit === 'hockey' ? .065 : .042, glove, 0, -.3, .005, .85, 1.25, .62, 10); b.sph(.018, glove, sd * -.03, -.28, .02, 1, 1.6, 1, 8); put(el, b); }
    const hand = G(); hand.position.y = -.3; el.add(hand);
    if (kit === 'xc' || kit === 'alpine' || kit === 'skimo') { const b = new Builder(); const L = kit === 'alpine' ? 1.12 : kit === 'skimo' ? 1.35 : 1.5; b.cyl(.009, .006, L, kit === 'alpine' ? grey : dark, 0, -L / 2 + .05, 0, 0, 0, 0, 6); b.cyl(kit === 'alpine' ? .04 : .045, kit === 'alpine' ? .04 : .045, .008, dark, 0, -L + .12, 0, 0, 0, 0, 10); b.cyl(.016, .014, .13, acc2, 0, .02, 0, 0, 0, 0, 8); put(hand, b); }
    if (kit === 'hockey' && sd === -1) { const b = new Builder(); b.cyl(.014, .014, 1.45, 0x2a2a2a, 0, -.62, 0, 0, 0, 0, 6); b.box(.05, .08, .3, 0x111111, 0, -1.33, .12); put(hand, b); }
    if (kit === 'curling' && sd === 1) { const b = new Builder(); b.cyl(.014, .014, 1.3, 0x2a3138, 0, -.55, 0, 0, 0, 0, 6); b.box(.12, .05, .28, 0xFF3D2E, 0, -1.22, 0); put(hand, b); }
    return { sh, el, hand };
  });
  let board = null, sled = null;
  if (kit === 'board') { board = new T.Group(); const b = new Builder(); b.box(.29, .022, 1.32, acc2, 0, 0, 0); b.cyl(.145, .145, .022, acc2, 0, 0, .66, 0, 0, 0, 20); b.cyl(.145, .145, .022, acc2, 0, 0, -.66, 0, 0, 0, 20); b.box(.292, .005, 1.34, 0xf3f6f8, 0, .012, 0); b.box(.2, .07, .16, black, 0, .045, .26); b.box(.2, .07, .16, black, 0, .045, -.26); const bm = b.mesh(M); board.add(bm); meshes.push(bm); body.add(board); rig.rotation.y = -Math.PI / 2; }
  if (kit === 'luge' || kit === 'skeleton') { sled = new T.Group(); const b = new Builder(); if (kit === 'luge') { b.box(.42, .05, .95, acc2, 0, .17, -.12); b.box(.04, .13, 1.15, grey, .19, .08, 0); b.box(.04, .13, 1.15, grey, -.19, .08, 0); b.box(.03, .02, 1.25, 0xd5dde4, .19, .005, .05); b.box(.03, .02, 1.25, 0xd5dde4, -.19, .005, .05); b.cyl(.02, .02, .14, black, .22, .22, .25, 0, 0, Math.PI / 2, 6); b.cyl(.02, .02, .14, black, -.22, .22, .25, 0, 0, Math.PI / 2, 6); } else { b.box(.38, .035, 1.1, 0x2a3138, 0, .08, 0); b.box(.02, .045, 1.15, 0xd5dde4, .17, .025, 0); b.box(.02, .045, 1.15, 0xd5dde4, -.17, .025, 0); b.box(.34, .03, .16, acc2, 0, .11, .48); } const sm = b.mesh(M); sled.add(sm); meshes.push(sm); root.add(sled); }
  let shadowBlob = null;
  if (!ghost) { meshes.forEach(m => { m.castShadow = true; }); shadowBlob = new T.Mesh(blobGeo, blobMat); shadowBlob.renderOrder = 1; }
  let tag = null; if (o.tag) { tag = nameTag(o.tag, U.hex(suit), o.flag); root.add(tag); }
  const SOLE = { alpine: .148, xc: .128, skimo: .135, jump: .135, skate: .165, speed: .165, hockey: .165, board: .118, curling: .1, none: .095 };
  const A = { root, body, rig, pel, tor, hd, lL: legs[0], lR: legs[1], aL: arms[0], aR: arms[1], board, sled, tag, shadowBlob, kit, j: J(), ph: Math.random() * 2, meshes, sole: SOLE[kit] ?? null };
  return A;
}
const blobGeo = new T.CircleGeometry(.55, 16); blobGeo.rotateX(-Math.PI / 2); blobGeo.userData.keep = true;
const blobMat = new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: .16, depthWrite: false }); blobMat.userData.keep = true;
// application d'une pose (lissée)
const _gi = new T.Matrix4(), _gv = new T.Vector3();
function pose(A, tgt, k, dt) {
  const f = k >= 1 ? 1 : 1 - Math.exp(-dt * (k || 12)), j = A.j;
  for (let i = 0; i < JKEYS.length; i++) { const key = JKEYS[i], v = tgt[key] ?? JDEF[key]; j[key] += (v - j[key]) * f; }
  A.pel.position.y = j.py; A.pel.position.z = j.pz;
  A.tor.rotation.x = j.tor; A.tor.rotation.y = j.ty; A.tor.rotation.z = j.tz; A.hd.rotation.x = j.hx - j.tor * .55; A.hd.rotation.y = j.hy;
  A.aL.sh.rotation.x = j.sLx; A.aR.sh.rotation.x = j.sRx; A.aL.sh.rotation.z = j.sLz; A.aR.sh.rotation.z = -j.sRz;
  A.aL.el.rotation.x = j.eL; A.aR.el.rotation.x = j.eR; A.aL.hand.rotation.x = j.poL; A.aR.hand.rotation.x = j.poR;
  A.lL.th.rotation.x = j.tLx; A.lR.th.rotation.x = j.tRx; A.lL.th.rotation.z = j.tLz; A.lR.th.rotation.z = -j.tRz; A.lL.th.rotation.y = j.tLy; A.lR.th.rotation.y = -j.tRy;
  A.lL.kn.rotation.x = j.kL; A.lR.kn.rotation.x = j.kR;
  // chevilles : gardent skis/patins à plat par rapport au corps, sauf réglage
  A.lL.an.rotation.x = -(j.tLx + j.kL) + j.aLx; A.lR.an.rotation.x = -(j.tRx + j.kR) + j.aRx;
  A.lL.an.rotation.z = -j.tLz + j.aLz; A.lR.an.rotation.z = j.tRz - j.aRz;
  A.body.rotation.x = j.bx; A.body.rotation.z = j.bz; A.body.position.y = j.by; A.body.rotation.y = j.byaw;
  // pieds posés au sol : on décale le bassin pour que le pied le plus bas touche la neige ou la glace
  if (A.sole != null && !tgt.free && Math.abs(j.bz) < .4 && Math.abs(j.bx) < .5) {
    A.rig.position.y = 0; A.root.updateMatrixWorld(true); _gi.copy(A.root.matrixWorld).invert();
    const yl = _gv.setFromMatrixPosition(A.lL.an.matrixWorld).applyMatrix4(_gi).y, yr = _gv.setFromMatrixPosition(A.lR.an.matrixWorld).applyMatrix4(_gi).y;
    const off = A.sole - Math.min(yl, yr); A.gOff = A.gOff == null ? off : A.gOff + (off - A.gOff) * Math.min(1, (k >= 1 ? 1 : dt * 20)); A.rig.position.y = A.gOff;
  } else { A.gOff = null; A.rig.position.y = 0; }
}
function placeShadow(A, x, y, z, s = 1) { if (!A.shadowBlob) return; if (!A.shadowBlob.parent) world.add(A.shadowBlob); A.shadowBlob.position.set(x, y + .03, z); A.shadowBlob.scale.setScalar(s); }

// ---------------------------------------------------------------- reflets sur la glace (miroir plan, qualité haute)
function mirror(mesh, strength = .35, res = .5) {
  if (!Q.mirror) return null;
  const rt = new T.WebGLRenderTarget(512, 512, { depthBuffer: true }), vcam = new T.PerspectiveCamera();
  const tm = new T.Matrix4(), m = mesh.material;
  const U2 = { tRef: { value: rt.texture }, tM: { value: tm }, uRS: { value: strength } };
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U2); sh.vertexShader = 'uniform mat4 tM;\nvarying vec4 vRc;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvRc=tM*modelMatrix*vec4(position,1.);'); sh.fragmentShader = 'uniform sampler2D tRef;\nuniform float uRS;\nvarying vec4 vRc;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\nvec3 rc=texture2DProj(tRef,vRc).rgb;gl_FragColor.rgb=mix(gl_FragColor.rgb,rc,uRS);'); };
  m.needsUpdate = true;
  const y = () => mesh.position.y + (mesh.userData.top || 0);
  const pos = new T.Vector3(), tgt = new T.Vector3(), up = new T.Vector3(), dir = new T.Vector3();
  function render() {
    const w = Math.max(64, R.domElement.width * res | 0), h = Math.max(64, R.domElement.height * res | 0); if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    const py = y(); pos.copy(cam.position); pos.y = 2 * py - pos.y; cam.getWorldDirection(dir); tgt.copy(cam.position).add(dir); tgt.y = 2 * py - tgt.y; up.set(0, 1, 0).applyQuaternion(cam.quaternion); up.y = -up.y;
    vcam.position.copy(pos); vcam.up.copy(up); vcam.lookAt(tgt); vcam.fov = cam.fov; vcam.aspect = cam.aspect; vcam.near = cam.near; vcam.far = cam.far; vcam.updateProjectionMatrix(); vcam.updateMatrixWorld();
    // plan de coupe oblique pour ne pas refléter ce qui est sous la glace
    const plane = new T.Plane(new T.Vector3(0, 1, 0), -py - .005); plane.applyMatrix4(vcam.matrixWorldInverse); const cp = new T.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); const pm = vcam.projectionMatrix, qv = new T.Vector4(); qv.x = (Math.sign(cp.x) + pm.elements[8]) / pm.elements[0]; qv.y = (Math.sign(cp.y) + pm.elements[9]) / pm.elements[5]; qv.z = -1; qv.w = (1 + pm.elements[10]) / pm.elements[14]; cp.multiplyScalar(2 / cp.dot(qv)); pm.elements[2] = cp.x; pm.elements[6] = cp.y; pm.elements[10] = cp.z + 1; pm.elements[14] = cp.w;
    tm.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); tm.multiply(vcam.projectionMatrix); tm.multiply(vcam.matrixWorldInverse);
    mesh.visible = false; const sm = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; const fog = scene.fog; R.setRenderTarget(rt); R.clear(); R.render(scene, vcam); R.setRenderTarget(null); R.shadowMap.autoUpdate = sm; mesh.visible = true;
  }
  const o = { render, dispose() { rt.dispose(); mirrors.delete(o); } }; mirrors.add(o); return o;
}
const mirrors = new Set();

// ---------------------------------------------------------------- caméra
const camRig = {
  pos: new T.Vector3(), look: new T.Vector3(), _p: new T.Vector3(), _l: new T.Vector3(), shake: 0, fov: 60,
  snap(p, l) { this.pos.copy(p); this.look.copy(l); cam.position.copy(p); cam.lookAt(l); },
  follow(p, l, kp, kl, dt) { this.pos.x = U.damp(this.pos.x, p.x, kp, dt); this.pos.y = U.damp(this.pos.y, p.y, kp, dt); this.pos.z = U.damp(this.pos.z, p.z, kp, dt); this.look.x = U.damp(this.look.x, l.x, kl, dt); this.look.y = U.damp(this.look.y, l.y, kl, dt); this.look.z = U.damp(this.look.z, l.z, kl, dt); this.apply(dt); },
  apply(dt) { cam.position.copy(this.pos); if (this.shake > 0) { const s = this.shake; cam.position.x += (Math.random() - .5) * s; cam.position.y += (Math.random() - .5) * s; this.shake = Math.max(0, s - dt * 2.5 * Math.max(.05, s)); } cam.lookAt(this.look); if (Math.abs(cam.fov - this.fov) > .01) { cam.fov = U.damp(cam.fov, this.fov, 4, dt); cam.updateProjectionMatrix(); } },
};

// ---------------------------------------------------------------- commandes (clavier, souris, tactile)
const input = (() => {
  const down = new Set(), hit = new Set(), up = new Set(); let ctl = [], map = new Map();
  const ptr = { x: 0, y: 0, nx: 0, ny: 0, down: false, hit: false, up: false, dx: 0, dy: 0, wheel: 0 };
  const touchState = new Map(); // id -> {down, hit, up}
  const sticks = new Map(); // id -> {x,y}
  addEventListener('keydown', e => { if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return; if (!down.has(e.code)) hit.add(e.code); down.add(e.code); if (session && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault(); });
  addEventListener('keyup', e => { down.delete(e.code); up.add(e.code); });
  addEventListener('blur', () => { down.clear(); for (const s of touchState.values()) s.down = false; ptr.down = false; });
  canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !ctlWantsCanvas()) return; ptr.down = true; ptr.hit = true; setPtr(e); try { canvas.setPointerCapture(e.pointerId); } catch (er) { } });
  addEventListener('pointermove', e => { const ox = ptr.x, oy = ptr.y; setPtr(e); ptr.dx += ptr.x - ox; ptr.dy += ptr.y - oy; });
  addEventListener('pointerup', e => { if (ptr.down) { ptr.down = false; ptr.up = true; } });
  canvas.addEventListener('wheel', e => { ptr.wheel += Math.sign(e.deltaY); }, { passive: true });
  ['mousedown', 'selectstart', 'dblclick', 'contextmenu'].forEach(ev => document.addEventListener(ev, e => { if (session && !(e.target.closest && e.target.closest('input,textarea,.ov .card'))) e.preventDefault(); }));
  function setPtr(e) { ptr.x = e.clientX; ptr.y = e.clientY; ptr.nx = e.clientX / innerWidth * 2 - 1; ptr.ny = -(e.clientY / innerHeight * 2 - 1); }
  let canvasPtr = false; const ctlWantsCanvas = () => canvasPtr;
  const tw = $('#touch');
  // controls: [{id, keys:[], label, touch:'r1'|'r2'|'r3'|'r4'|'l1'|'l2'|'stick'|'zone'|null, kind:'btn'|'stick'}] ; stick keys: {l,r,u,d}
  function setup(list, o = {}) {
    ctl = list || []; map = new Map(ctl.map(c => [c.id, c])); touchState.clear(); sticks.clear(); canvasPtr = !!o.canvasPtr;
    tw.innerHTML = ''; tw.hidden = !isTouch || !ctl.length;
    if (!isTouch) return;
    const slots = { r1: [24, 30], r2: [124, 36], r3: [36, 132], r4: [140, 140], r5: [230, 46], l1: [24, 200], l2: [124, 200], l3: [24, 300] };
    for (const c of ctl) {
      if (!c.touch) continue;
      if (c.kind === 'stick') {
        const el = document.createElement('div'); el.className = 'stick'; el.style.left = '22px'; el.style.bottom = 'calc(22px + var(--safeB))'; el.innerHTML = '<i></i>'; tw.appendChild(el); const knob = el.firstChild; const st = { x: 0, y: 0 }; sticks.set(c.id, st);
        let pid = null; const mv = e => { const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2); const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } st.x = dx; st.y = -dy; knob.style.transform = `translate(${dx * 44}px,${dy * 44}px)`; };
        el.addEventListener('pointerdown', e => { pid = e.pointerId; el.setPointerCapture(pid); mv(e); e.preventDefault(); });
        el.addEventListener('pointermove', e => { if (e.pointerId === pid) mv(e); });
        const rel = e => { if (e.pointerId !== pid) return; pid = null; st.x = st.y = 0; knob.style.transform = ''; };
        el.addEventListener('pointerup', rel); el.addEventListener('pointercancel', rel);
        if (c.axis === 'x') { el.style.height = '110px'; el.style.width = '190px'; el.style.borderRadius = '55px'; }
      } else if (c.kind === 'zone') {
        const el = document.createElement('div'); el.className = 'zone'; Object.assign(el.style, c.touch); tw.appendChild(el); const st = { down: false, hit: false, up: false }; touchState.set(c.id, st);
        el.addEventListener('pointerdown', e => { st.down = true; st.hit = true; setPtr(e); ptr.down = true; ptr.hit = true; el.setPointerCapture(e.pointerId); e.preventDefault(); });
        el.addEventListener('pointermove', e => { const ox = ptr.x, oy = ptr.y; setPtr(e); ptr.dx += ptr.x - ox; ptr.dy += ptr.y - oy; });
        const rel = () => { st.down = false; st.up = true; ptr.down = false; ptr.up = true; }; el.addEventListener('pointerup', rel); el.addEventListener('pointercancel', rel);
      } else {
        const el = document.createElement('div'); el.className = 'tb' + (c.big ? ' big' : ''); el.textContent = c.label || c.id; const s = slots[c.touch] || slots.r1; if (c.touch[0] === 'r') { el.style.right = s[0] + 'px'; } else { el.style.left = s[0] + 'px'; } el.style.bottom = `calc(${s[1]}px + var(--safeB))`; tw.appendChild(el);
        const st = { down: false, hit: false, up: false }; touchState.set(c.id, st);
        el.addEventListener('pointerdown', e => { st.down = true; st.hit = true; el.classList.add('on'); el.setPointerCapture(e.pointerId); e.preventDefault(); if (navigator.vibrate && c.buzz) navigator.vibrate(8); });
        const rel = () => { if (st.down) st.up = true; st.down = false; el.classList.remove('on'); }; el.addEventListener('pointerup', rel); el.addEventListener('pointercancel', rel);
      }
    }
  }
  const anyKey = (ks, set) => { if (!ks) return false; for (const k of ks) if (set.has(k)) return true; return false; };
  return {
    setup, ptr,
    down(id) { const c = map.get(id); if (!c) return false; const t = touchState.get(id); return anyKey(c.keys, down) || (t && t.down) || (c.mouse && ptr.down); },
    hit(id) { const c = map.get(id); if (!c) return false; const t = touchState.get(id); return anyKey(c.keys, hit) || (t && t.hit) || (c.mouse && ptr.hit); },
    rel(id) { const c = map.get(id); if (!c) return false; const t = touchState.get(id); return anyKey(c.keys, up) || (t && t.up) || (c.mouse && ptr.up); },
    stick(id, o) { const c = map.get(id); o = o || { x: 0, y: 0 }; o.x = 0; o.y = 0; if (!c) return o; const k = c.keys || {}; if (anyKey(k.l, down)) o.x -= 1; if (anyKey(k.r, down)) o.x += 1; if (anyKey(k.u, down)) o.y += 1; if (anyKey(k.d, down)) o.y -= 1; const s = sticks.get(id); if (s && (s.x || s.y)) { o.x = s.x; o.y = s.y; } return o; },
    key(code) { return down.has(code); }, keyHit(code) { return hit.has(code); },
    endFrame() { hit.clear(); up.clear(); for (const s of touchState.values()) { s.hit = false; s.up = false; } ptr.hit = false; ptr.up = false; ptr.dx = 0; ptr.dy = 0; ptr.wheel = 0; },
    clear() { down.clear(); hit.clear(); up.clear(); },
    get list() { return ctl; },
  };
})();

// ---------------------------------------------------------------- audio (synthèse WebAudio)
const audio = (() => {
  let ac = null, master = null, on = store.get('sound', true), nb = null, musicG = null;
  function init() { if (ac) return; try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = on ? .8 : 0; master.connect(ac.destination); musicG = ac.createGain(); musicG.gain.value = .5; musicG.connect(master); const len = ac.sampleRate * 2; nb = ac.createBuffer(1, len, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; } catch (e) { ac = null; } }
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, () => { init(); if (ac && ac.state === 'suspended') ac.resume(); }, { passive: true }));
  function loop(type) { // renvoie {set(vol,param), stop()}
    if (!ac) return { set() { }, stop() { } };
    const src = ac.createBufferSource(); src.buffer = nb; src.loop = true; src.playbackRate.value = .5 + Math.random() * .1;
    const f = ac.createBiquadFilter(), g = ac.createGain(); g.gain.value = 0;
    const cfg = { wind: ['lowpass', 380, .7], glide: ['bandpass', 2200, 1.2], crowd: ['bandpass', 900, .6], ice: ['highpass', 3200, .8], rumble: ['lowpass', 140, 1], scrape: ['bandpass', 5200, 3] }[type] || ['lowpass', 800, 1];
    f.type = cfg[0]; f.frequency.value = cfg[1]; f.Q.value = cfg[2]; src.connect(f); f.connect(g); g.connect(master); src.start();
    return { set(v, p) { const t = ac.currentTime; g.gain.setTargetAtTime(clamp(v, 0, 1) * .5, t, .08); if (p != null) f.frequency.setTargetAtTime(cfg[1] * p, t, .1); }, stop() { try { g.gain.setTargetAtTime(0, ac.currentTime, .05); setTimeout(() => { try { src.stop(); } catch (e) { } }, 300); } catch (e) { } } };
  }
  function tone(freq, dur, vol = .3, type = 'sine', slide = 0, at = 0) { if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0005, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .05); }
  function burst(dur, vol, freq, q = 1, type = 'bandpass', at = 0) { if (!ac) return; const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.playbackRate.value = 1; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0005, t + dur); s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + dur + .05); }
  const sfx = {
    beep: (hi) => tone(hi ? 1320 : 880, hi ? .5 : .16, .25, 'square'),
    shot: () => { burst(.35, .9, 1600, .5, 'lowpass'); tone(160, .2, .4, 'triangle', .3); },
    thud: (v = .5) => { tone(90, .25, v, 'sine', .5); burst(.12, v * .5, 400, .7, 'lowpass'); },
    clack: (v = .6) => { tone(1900, .07, v * .4, 'triangle', .6); burst(.08, v, 2600, 2); },
    whoosh: (v = .4) => burst(.6, v, 900, .6, 'bandpass'),
    whistle: () => { tone(2900, .45, .2, 'sine'); tone(3050, .45, .1, 'sine'); },
    horn: () => { tone(220, .9, .25, 'sawtooth'); tone(277, .9, .18, 'sawtooth'); tone(330, .9, .14, 'sawtooth'); },
    cheer: (v = .5) => { burst(2.2, v, 1100, .4); burst(1.6, v * .6, 2400, .6, 'bandpass', .1); },
    ding: () => { tone(1760, .6, .18); tone(2637, .5, .1, 'sine', 1, .05); },
    fail: () => { tone(300, .35, .22, 'sawtooth', .5); },
    click: () => tone(2400, .03, .12, 'square'),
    land: (v = .5) => { burst(.25, v, 600, .5, 'lowpass'); tone(70, .2, v * .6, 'sine', .6); },
    buzzer: () => { tone(180, .8, .3, 'square'); tone(186, .8, .2, 'square'); },
  };
  // musique générée (patinage artistique) : progression d'accords + arpèges + basse
  function music(style = 0) {
    if (!ac) return { start() { }, stop() { }, get t() { return 0; }, bpm: 100, beats: () => [] };
    const S = [{ bpm: 92, root: 57, prog: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], arp: 'sine', pad: 'triangle' }, { bpm: 126, root: 62, prog: [[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17]], arp: 'square', pad: 'sawtooth' }, { bpm: 76, root: 52, prog: [[0, 4, 7, 11], [5, 9, 12, 16], [2, 5, 9, 12], [7, 11, 14, 17]], arp: 'triangle', pad: 'sine' }][style % 3];
    const spb = 60 / S.bpm; let t0 = 0, timer = null, nextBeat = 0, beat = 0, stopped = false; const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
    const g = ac.createGain(); g.gain.value = .9; g.connect(musicG);
    const note = (m, at, dur, vol, type) => { const o = ac.createOscillator(), gg = ac.createGain(); o.type = type; o.frequency.value = mtof(m); gg.gain.setValueAtTime(0, at); gg.gain.linearRampToValueAtTime(vol, at + .02); gg.gain.exponentialRampToValueAtTime(.0008, at + dur); o.connect(gg); gg.connect(g); o.start(at); o.stop(at + dur + .05); };
    function sched() { if (stopped) return; while (nextBeat < ac.currentTime + .25) { const bar = Math.floor(beat / 4) % S.prog.length, ch = S.prog[bar], b = beat % 4; if (b === 0) { ch.forEach(n => note(S.root + n, nextBeat, spb * 4, .035, S.pad)); note(S.root - 12 + ch[0], nextBeat, spb * 2, .12, 'sine'); } if (b === 2) note(S.root - 12 + ch[0] + 7, nextBeat, spb * 1.5, .08, 'sine'); for (let k = 0; k < 2; k++) note(S.root + 12 + ch[(b * 2 + k) % ch.length], nextBeat + k * spb / 2, spb * .7, .045, S.arp); beat++; nextBeat += spb; } timer = setTimeout(sched, 60); }
    return { bpm: S.bpm, start(delay = .1) { t0 = ac.currentTime + delay; nextBeat = t0; beat = 0; stopped = false; sched(); }, stop() { stopped = true; clearTimeout(timer); g.gain.setTargetAtTime(0, ac.currentTime, .3); setTimeout(() => g.disconnect(), 1500); }, get t() { return ac.currentTime - t0; }, spb };
  }
  return { loop, tone, burst, sfx, music, init, get on() { return on; }, toggle() { on = !on; store.set('sound', on); if (master) master.gain.setTargetAtTime(on ? .8 : 0, ac.currentTime, .05); return on; }, get ctx() { return ac; } };
})();

// ---------------------------------------------------------------- interface en jeu
const ui = {
  set(el, html) { if (typeof el === 'string') el = $(el); if (el && el.__h !== html) { el.__h = html; el.innerHTML = html; } },
  msg(txt, sub, dur) { const el = $('#hMsg'); ui.set(el, txt ? txt + (sub ? `<small>${sub}</small>` : '') : ''); el.style.opacity = txt ? 1 : 0; clearTimeout(ui._mt); if (dur) ui._mt = setTimeout(() => { el.style.opacity = 0; }, dur * 1000); },
  toast(t, d = 2.4) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(ui._tt); ui._tt = setTimeout(() => el.hidden = true, d * 1000); },
  gauge(id, label, val, frac, col, mark) { return `<div class="gauge" id="${id}"><small><span>${label}</span><span>${val}</span></small><div class="b"><i style="width:${(clamp(frac, 0, 1) * 100).toFixed(1)}%;${col ? 'background:' + col : ''}"></i>${mark != null ? `<em style="left:${(clamp(mark, 0, 1) * 100).toFixed(1)}%"></em>` : ''}</div></div>`; },
  keys(list) { return isTouch ? '' : `<div class="keys">${list.map(([k, l]) => `${k.split('+').map(x => `<b>${x}</b>`).join('')} ${l}`).join(' · ')}</div>`; },
  async countdown(n = 3) { const el = $('#cd'); el.hidden = false; for (let i = n; i > 0; i--) { el.textContent = i; audio.sfx.beep(false); await wait(.85); } el.textContent = 'GO'; audio.sfx.beep(true); await wait(.45); el.hidden = true; },
};
const wait = s => new Promise(r => setTimeout(r, s * 1000));

// ---------------------------------------------------------------- boucle principale
let session = null, paused = false, world = new T.Group(); scene.add(world);
let menuScene = null; // fonction(dt) pour animer le fond du menu
const STEP = 1 / 60; let acc = 0, last = performance.now(), fpsT = 0, fpsN = 0, fpsAvg = 60, simT = 0;
const focus = new T.Vector3();
function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden) { last = now; return; }
  let rdt = Math.min(.1, (now - last) / 1000); last = now;
  crowdU.uT.value += rdt;
  if (session && !paused) {
    acc += rdt * (session.timeScale || 1); let n = 0;
    const mx = session.maxSteps || 5; while (acc >= STEP && n < mx) { session.update(STEP); simT += STEP; acc -= STEP; n++; input.endFrame(); }
    if (n === mx) acc = 0;
    session.frame && session.frame(rdt, acc / STEP);
    if (session.focus) focus.copy(session.focus);
  } else if (!session && menuScene) { menuScene(rdt); input.endFrame(); }
  else input.endFrame();
  if (session && session.noRender) return; // jeu en iframe : la scène 3D principale ne tourne pas pour rien
  env.update(rdt, session && session.focus ? focus : camRig.look);
  for (const m of mirrors) m.render();
  R.render(scene, cam);
  // résolution dynamique : garde la fluidité
  fpsT += rdt; fpsN++;
  if (fpsT > 1.5) { const fps = fpsN / fpsT; fpsAvg = fps; fpsT = 0; fpsN = 0; if (store.get('drs', true)) { if (fps < 42 && drs > .55) { drs = Math.max(.55, drs - .12); resize(); } else if (fps > 58 && drs < 1) { drs = Math.min(1, drs + .06); resize(); } } if (C.onFps) C.onFps(fps); }
}

const C = {
  T, U, $, $$, store, R, scene, cam, env, input, audio, ui, camRig, isTouch, wait,
  get world() { return world; }, get Q() { return Q; }, get qName() { return qName; }, QUAL,
  Builder, vcMat, mat, TEX, ctex, label, bannerTex, boards, forest, crowd, crowdU, flagMesh, terrain, athlete, pose, J, JDEF, placeShadow, mirror, disposeTree, nameTag,
  get fps() { return fpsAvg; }, get session() { return session; }, get paused() { return paused; },
  setQuality(name) { qName = name; store.set('quality', name); Q = QUAL[name === 'auto' ? autoQ() : name] || QUAL.moyen; drs = 1; resize(); env.setQ(); },
  setMenuScene(fn) { menuScene = fn; },
  start(s) { if (s.auto) { s.maxSteps = 60; s.timeScale = s.timeScale || 4; } session = s; paused = false; acc = 0; simT = 0; document.body.classList.add('ingame'); $('#hud').hidden = false; input.setup(s.controls || [], { canvasPtr: !!s.canvasPtr }); },
  stop() { if (session && session.dispose) { try { session.dispose(); } catch (e) { console.error(e); } } session = null; paused = false; for (const m of [...mirrors]) m.dispose(); scene.remove(world); disposeTree(world); world = new T.Group(); scene.add(world); input.setup([]); ['#hud', '#touch', '#cd', '#pause', '#tuto'].forEach(s => $(s).hidden = true); ['#hTL', '#hTR', '#hBot', '#hExtra'].forEach(s => ui.set(s, '')); ui.msg(''); document.body.classList.remove('ingame'); cam.fov = 60; camRig.fov = 60; cam.near = .1; cam.updateProjectionMatrix(); crowdU.uX.value = .3; },
  pause(v) { if (!session) return; paused = v ?? !paused; input.clear(); if (C.onPause) C.onPause(paused); },
  finish(res) { if (C.onFinish) C.onFinish(res); },
  get simT() { return simT; },
};
document.addEventListener('visibilitychange', () => { if (document.hidden && session && !paused && !session.noAutoPause) C.pause(true); });
addEventListener('keydown', e => { if ((e.code === 'Escape' || e.code === 'KeyP') && session && !session.noPause) C.pause(); });
requestAnimationFrame(frame);
window.__C = C;
export default C;
