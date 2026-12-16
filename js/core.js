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
const mixHex = (a, b, t) => new T.Color(a).lerp(new T.Color(b), t).getHex();
// aperçu intégré (artefact Claude) : pas de connexions externes ni de WebRTC
export const SANDBOX = !/(^|\.)github\.io$|^localhost$|^127\.0\.0\.1$|^$/.test(location.hostname);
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
  bas: { pr: .7, shadow: 512, crowd: .25, trees: .35, snow: 500, aniso: 2, mirror: 0, shadowsOn: false, post: 0 },
  moyen: { pr: 1, shadow: 1024, crowd: .55, trees: .65, snow: 1300, aniso: 4, mirror: 0, shadowsOn: true, post: 1, msaa: 2 },
  haut: { pr: 1.5, shadow: 2048, crowd: 1, trees: 1, snow: 2400, aniso: 8, mirror: 0, shadowsOn: true, post: 1, msaa: 4 },
  ultra: { pr: 2, shadow: 4096, crowd: 1.35, trees: 1.3, snow: 3600, aniso: 16, mirror: 0, shadowsOn: true, post: 1, msaa: 4 },
};
const autoQ = () => lowEnd ? 'bas' : isTouch ? 'moyen' : (navigator.hardwareConcurrency || 4) >= 8 ? 'haut' : 'moyen';
let qName = store.get('quality', 'auto'), Q = QUAL[qName === 'auto' ? autoQ() : qName] || QUAL.moyen;
let drs = 1; // résolution dynamique
function applyPR() { R.setPixelRatio(Math.min(window.devicePixelRatio || 1, Q.pr) * drs); }
function resize() { applyPR(); R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
let resizePending = false; addEventListener('resize', () => { resizePending = true; }); resize(); // appliqué au début de l'image suivante, juste avant le rendu (pas d'image noire)

// ---------------------------------------------------------------- post-traitement : rendu HDR, halo lumineux (bloom), étalonnage, vignette
const glintU = { uGl: { value: 1 } };
const post = (() => {
  const gl2 = R.capabilities.isWebGL2, ext = gl2 && (R.extensions.get('EXT_color_buffer_float') || R.extensions.get('EXT_color_buffer_half_float'));
  const type = ext ? T.HalfFloatType : T.UnsignedByteType;
  let rt = null, down = [], up = [], W = 0, H = 0, failed = false;
  const qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; qs.add(quad);
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const mk = (u, fs) => new T.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false });
  // passe « lumineuse » : un pixel NaN/Inf (débordement du float 16 bits) ne doit jamais contaminer tout le halo (écran noir)
  const brightM = mk({ tD: { value: null }, uTh: { value: 1.9 }, uPx: { value: new T.Vector2() } }, `uniform sampler2D tD; uniform float uTh; uniform vec2 uPx; varying vec2 vUv;
    vec3 s(vec2 o){ vec3 c = texture2D(tD, vUv + o * uPx).rgb; c = c.r + c.g + c.b < 1e5 ? min(c, vec3(6e4)) : vec3(0.); float l = max(c.r, max(c.g, c.b)); return c * smoothstep(uTh, uTh + 1.2, l) / max(l, 1.); }
    void main(){ gl_FragColor = vec4((s(vec2(-1.)) + s(vec2(1., -1.)) + s(vec2(-1., 1.)) + s(vec2(1.))) * .25, 1.); }`);
  const downM = mk({ tD: { value: null }, uPx: { value: new T.Vector2() } }, `uniform sampler2D tD; uniform vec2 uPx; varying vec2 vUv;
    void main(){ vec3 c = texture2D(tD, vUv).rgb * 4. + texture2D(tD, vUv + uPx * vec2(-1., -1.)).rgb + texture2D(tD, vUv + uPx * vec2(1., -1.)).rgb + texture2D(tD, vUv + uPx * vec2(-1., 1.)).rgb + texture2D(tD, vUv + uPx * vec2(1., 1.)).rgb; gl_FragColor = vec4(c / 8., 1.); }`);
  const upM = mk({ tD: { value: null }, tB: { value: null }, uPx: { value: new T.Vector2() } }, `uniform sampler2D tD; uniform sampler2D tB; uniform vec2 uPx; varying vec2 vUv;
    void main(){ vec3 c = texture2D(tD, vUv).rgb * 4.; c += (texture2D(tD, vUv + uPx * vec2(-1., 0.)).rgb + texture2D(tD, vUv + uPx * vec2(1., 0.)).rgb + texture2D(tD, vUv + uPx * vec2(0., -1.)).rgb + texture2D(tD, vUv + uPx * vec2(0., 1.)).rgb) * 2.;
      c += texture2D(tD, vUv + uPx * vec2(-1., -1.)).rgb + texture2D(tD, vUv + uPx * vec2(1., -1.)).rgb + texture2D(tD, vUv + uPx * vec2(-1., 1.)).rgb + texture2D(tD, vUv + uPx * vec2(1., 1.)).rgb;
      gl_FragColor = vec4(c / 16. + texture2D(tB, vUv).rgb, 1.); }`);
  const G = { uBloom: { value: .55 }, uSat: { value: 1.1 }, uCon: { value: 1.06 }, uLift: { value: new T.Color(0, 0, 0) }, uGain: { value: new T.Color(1, 1, 1) }, uVig: { value: .22 }, uExp: { value: 1 } };
  const compM = mk(Object.assign({ tD: { value: null }, tB: { value: null }, uT: { value: 0 }, uPx: { value: new T.Vector2() }, uSharp: { value: .22 } }, G), `uniform sampler2D tD; uniform sampler2D tB; uniform vec2 uPx; uniform float uSharp; uniform float uBloom; uniform float uSat; uniform float uCon; uniform vec3 uLift; uniform vec3 uGain; uniform float uVig; uniform float uExp; uniform float uT; varying vec2 vUv;
    vec3 sh(vec3 c){ vec3 k = vec3(.6); vec3 o = k + (1. - k) * (1. - exp(-(c - k) / (1. - k))); return mix(c, o, step(k, c)); }
    void main(){ vec3 c0 = texture2D(tD, vUv).rgb, nb = texture2D(tD, vUv + vec2(uPx.x, 0.)).rgb + texture2D(tD, vUv - vec2(uPx.x, 0.)).rgb + texture2D(tD, vUv + vec2(0., uPx.y)).rgb + texture2D(tD, vUv - vec2(0., uPx.y)).rgb;
      vec3 bl = texture2D(tB, vUv).rgb; bl = bl.r + bl.g + bl.b < 1e5 ? bl : vec3(0.); c0 = c0.r + c0.g + c0.b < 1e5 ? c0 : vec3(0.); nb = nb.r + nb.g + nb.b < 4e5 ? nb : c0 * 4.;
      vec3 c = max(c0 + (c0 * 4. - nb) * uSharp * .25, 0.) * uExp + bl * uBloom;
      c = sh(max(c, 0.));
      float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, uSat);
      c = clamp((c - .5) * uCon + .5, 0., 1.);
      c = c * uGain + uLift * (1. - c);
      vec2 q = vUv - .5; c *= 1. - uVig * smoothstep(.25, .85, dot(q, q) * 2.2);
      c += (fract(sin(dot(gl_FragCoord.xy + uT, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 160.;
      gl_FragColor = vec4(c, 1.); }`);
  const GR = { // étalonnage par météo
    soleil: { sat: 1.12, con: 1.07, lift: [0, .008, .02], gain: [1, 1, 1], bloom: .5, vig: .2 }, voile: { sat: 1.04, con: 1.04, lift: [.01, .012, .02], gain: [1, 1, 1.01], bloom: .45, vig: .2 },
    neige: { sat: .98, con: 1.03, lift: [.012, .014, .02], gain: [.99, 1, 1.02], bloom: .4, vig: .24 }, brouillard: { sat: .95, con: 1.0, lift: [.015, .015, .018], gain: [1, 1, 1], bloom: .35, vig: .22 },
    nuit: { sat: 1.08, con: 1.1, lift: [0, .006, .02], gain: [.98, 1, 1.04], bloom: .8, vig: .3 }, couchant: { sat: 1.14, con: 1.08, lift: [.012, .004, .016], gain: [1.03, 1, .97], bloom: .6, vig: .24 },
    salle: { sat: 1.1, con: 1.08, lift: [0, .004, .012], gain: [1, 1, 1.02], bloom: .65, vig: .26 },
  };
  const rtO = (w, h) => ({ type, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, stencilBuffer: false });
  const _s = new T.Vector2();
  function alloc() {
    R.getDrawingBufferSize(_s); const w = Math.max(2, _s.x | 0), h = Math.max(2, _s.y | 0); if (w === W && h === H && rt) return; W = w; H = h; free();
    const MS = T.WebGLMultisampleRenderTarget; rt = Q.msaa && MS ? new MS(w, h, { type, depthBuffer: true, stencilBuffer: false }) : new T.WebGLRenderTarget(w, h, { type, depthBuffer: true, stencilBuffer: false }); if (rt.samples !== undefined) rt.samples = Q.msaa || 0;
    let dw = w >> 1, dh = h >> 1; for (let i = 0; i < 5; i++) { down.push(new T.WebGLRenderTarget(Math.max(1, dw), Math.max(1, dh), rtO())); up.push(new T.WebGLRenderTarget(Math.max(1, dw), Math.max(1, dh), rtO())); dw >>= 1; dh >>= 1; }
  }
  function free() { if (rt) rt.dispose(); rt = null; down.forEach(t => t.dispose()); up.forEach(t => t.dispose()); down = []; up = []; }
  const pass = (m, target) => { quad.material = m; R.setRenderTarget(target); R.render(qs, qc); };
  let t = 0;
  function render() {
    if (!Q.post || !gl2 || failed) { R.setRenderTarget(null); R.render(scene, cam); return; }
    try {
      alloc(); t += 1;
      R.setRenderTarget(rt); R.render(scene, cam);
      brightM.uniforms.tD.value = rt.texture; brightM.uniforms.uPx.value.set(1 / W, 1 / H); pass(brightM, down[0]);
      for (let i = 1; i < down.length; i++) { const src = down[i - 1]; downM.uniforms.tD.value = src.texture; downM.uniforms.uPx.value.set(1 / src.width, 1 / src.height); pass(downM, down[i]); }
      let prev = down[down.length - 1];
      for (let i = down.length - 2; i >= 0; i--) { upM.uniforms.tD.value = prev.texture; upM.uniforms.tB.value = down[i].texture; upM.uniforms.uPx.value.set(1 / prev.width, 1 / prev.height); pass(upM, up[i]); prev = up[i]; }
      compM.uniforms.tD.value = rt.texture; compM.uniforms.uPx.value.set(1 / W, 1 / H); compM.uniforms.tB.value = up[0].texture; compM.uniforms.uT.value = t % 97; pass(compM, null);
    } catch (e) { console.warn('post', e); failed = true; free(); R.setRenderTarget(null); R.render(scene, cam); }
  }
  function grade(id) { const g = GR[id] || GR.soleil; G.uSat.value = g.sat; G.uCon.value = g.con; G.uLift.value.setRGB(...g.lift); G.uGain.value.setRGB(...g.gain); G.uBloom.value = g.bloom; G.uVig.value = g.vig; }
  return { render, grade, free, get hdr() { return type === T.HalfFloatType; } };
})();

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

// relief de la neige : cartes de normales calculées (raccordables), poudreuse ondulée et neige damée « velours côtelé »
function tileNoise(n, cells, seed) { const r = U.rng(seed), g = new Float32Array(cells * cells).map(() => r()), out = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const fx = x / n * cells, fy = y / n * cells, ix = fx | 0, iy = fy | 0; let u = fx - ix, v = fy - iy; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const a = g[iy % cells * cells + ix % cells], b = g[iy % cells * cells + (ix + 1) % cells], c = g[(iy + 1) % cells * cells + ix % cells], d = g[(iy + 1) % cells * cells + (ix + 1) % cells];
    out[y * n + x] = a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; } return out; }
function normalTex(key, n, heightFn, k) {
  return ctex(n, n, (c, w) => { const H = heightFn(w), img = c.createImageData(w, w), d = img.data;
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const hx = H[y * w + (x + 1) % w] - H[y * w + (x - 1 + w) % w], hy = H[((y + 1) % w) * w + x] - H[((y - 1 + w) % w) * w + x];
      let nx = -hx * k, ny = hy * k, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l; const o = (y * w + x) * 4; d[o] = (nx * .5 + .5) * 255; d[o + 1] = (ny * .5 + .5) * 255; d[o + 2] = (nz * .5 + .5) * 255; d[o + 3] = 255; }
    c.putImageData(img, 0, 0); }, key, true);
}
const NTEX = {
  snow: () => normalTex('snowN', 512, n => { const a = tileNoise(n, 8, 21), b = tileNoise(n, 32, 22), c = tileNoise(n, 128, 23), w = tileNoise(n, 4, 24), H = new Float32Array(n * n);
    for (let i = 0; i < n * n; i++) { const x = i % n, y = (i / n) | 0; H[i] = a[i] * .5 + b[i] * .6 + c[i] * .3 + Math.sin((y / n) * 6.283 * 24 + w[i] * 6) * .08; } return H; }, 8),
  groomed: () => normalTex('groomedN', 512, n => { const b = tileNoise(n, 32, 31), c = tileNoise(n, 128, 32), w = tileNoise(n, 8, 33), H = new Float32Array(n * n);
    for (let i = 0; i < n * n; i++) { const x = i % n, ph = (x / n) * 64 + w[i] * .35, rib = Math.pow(Math.abs(Math.sin(ph * Math.PI)), .8); H[i] = rib * .55 + b[i] * .4 + c[i] * .3; } return H; }, 6),
};
const TEX = {
  snow: () => ctex(512, 512, (c, w, h) => { noiseFill(c, w, h, [234, 240, 247], 26, 48, 3); const r = U.rng(9); for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(255,255,255,${.25 + r() * .5})`; c.fillRect(r() * w, r() * h, 1.2, 1.2); } for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(150,170,200,${.03 + r() * .05})`; c.beginPath(); c.arc(r() * w, r() * h, 3 + r() * 14, 0, 7); c.fill(); } }, 'snow', true),
  groomed: () => ctex(512, 512, (c, w, h) => { noiseFill(c, w, h, [236, 242, 248], 18, 40, 5); for (let x = 0; x < w; x += 8) { const g = c.createLinearGradient(x, 0, x + 8, 0); g.addColorStop(0, 'rgba(255,255,255,.05)'); g.addColorStop(.5, 'rgba(140,160,185,.045)'); g.addColorStop(1, 'rgba(255,255,255,.05)'); c.fillStyle = g; c.fillRect(x, 0, 8, h); } const r = U.rng(4); for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(255,255,255,${.2 + r() * .4})`; c.fillRect(r() * w, r() * h, 1, 1); } }, 'groomed', true),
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

function disposeTree(o) { o.traverse(c => { if (c.userData && c.userData.cubeRT) { c.userData.cubeRT.dispose(); c.userData.cubeRT = null; } if (c.geometry && !c.geometry.userData.keep) c.geometry.dispose(); if (c.material) { (Array.isArray(c.material) ? c.material : [c.material]).forEach(m => { if (m.userData && m.userData.keep) return; for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap', 'alphaMap']) if (m[k] && !(m[k].userData && m[k].userData.keep)) m[k].dispose(); m.dispose(); }); } }); }

// ---------------------------------------------------------------- environnement (ciel, montagnes, lumières, météo)
const env = (() => {
  const skyG = new T.SphereGeometry(2400, 32, 18), skyC = new Float32Array(skyG.attributes.position.count * 3);
  skyG.setAttribute('color', new T.BufferAttribute(skyC, 3));
  const skyU = { uZen: { value: new T.Color() }, uHor: { value: new T.Color() }, uSun: { value: new T.Vector3(0, 1, 0) }, uSunC: { value: new T.Color(1, 1, 1) }, uSunI: { value: 1 }, uDisk: { value: 1 } };
  const sky = new T.Mesh(skyG, new T.ShaderMaterial({ uniforms: skyU, side: T.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 uZen; uniform vec3 uHor; uniform vec3 uSun; uniform vec3 uSunC; uniform float uSunI; uniform float uDisk; varying vec3 vD;
      void main(){ vec3 d = normalize(vD); float y = d.y;
        vec3 c = mix(uHor, uZen, pow(clamp(y * 1.25, 0., 1.), .55));
        c = mix(c, uHor * 1.06, exp(-abs(y) * 16.) * .55);
        if (y < 0.) c = mix(uHor * .92, uHor * .78, clamp(-y * 3., 0., 1.));
        float mu = max(dot(d, normalize(uSun)), 0.);
        c += uSunC * (pow(mu, 6.) * .22 + pow(mu, 48.) * .45 + pow(mu, 900.) * 1.2) * uSunI;
        c += uSunC * smoothstep(.99955, .99975, mu) * 5. * uDisk * step(-.02, y);
        c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
        gl_FragColor = vec4(c, 1.); }` }));
  sky.renderOrder = -10; sky.frustumCulled = false;
  const stG = new T.BufferGeometry(); { const n = 1200, a = new Float32Array(n * 3), r = U.rng(2); for (let i = 0; i < n; i++) { const th = r() * 6.283, ph = r() * 1.3 + .1; a.set([Math.cos(th) * Math.cos(ph) * 2200, Math.sin(ph) * 2200, Math.sin(th) * Math.cos(ph) * 2200], i * 3); } stG.setAttribute('position', new T.BufferAttribute(a, 3)); }
  const stars = new T.Points(stG, new T.PointsMaterial({ color: 0xd6e6ff, size: 1.5, sizeAttenuation: false, fog: false, transparent: true }));
  stars.frustumCulled = false;
  const orbT = ctex(128, 128, c => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.16, 'rgba(255,250,235,.95)'); g.addColorStop(.32, 'rgba(255,240,210,.22)'); g.addColorStop(1, 'rgba(255,230,200,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }, 'orb');
  const orb = new T.Sprite(new T.SpriteMaterial({ map: orbT, fog: false, depthWrite: false, transparent: true })); orb.scale.set(380, 380, 1);
  // anneaux de montagnes
  const mtnU = { uHaze: { value: new T.Color(.8, .85, .9) }, uHK: { value: .5 } };
  const mtnM = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, fog: false, roughness: .95 });
  mtnM.onBeforeCompile = sh => { Object.assign(sh.uniforms, mtnU); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = position.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uHaze; uniform float uHK; varying float vH;').replace('#include <dithering_fragment>', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, clamp(uHK * (1.15 - vH / 520.), 0., .92));\n#include <dithering_fragment>'); };
  const mtn = (() => {
    // massifs en triangles réguliers (plus de « rideaux » verticaux) : crêtes en bruit « ridged », neige sur les pentes douces, rocher sur les faces raides, forêts au pied
    const r = U.rng(31), ph = Array.from({ length: 6 }, () => r() * 6.283);
    const Hf = a => 250 + 150 * Math.sin(a * 3 + ph[0]) + 95 * Math.sin(a * 7 + ph[1]) + 50 * Math.sin(a * 13 + ph[2]) + 25 * Math.sin(a * 29 + ph[3]);
    const PR = [[1380, 0], [1450, 0], [1560, .28], [1690, .84], [1810, 1], [1950, .8], [2120, .62]];
    const prof = rr => { for (let k = 1; k < PR.length; k++) if (rr <= PR[k][0]) { const [r0, f0] = PR[k - 1], [r1, f1] = PR[k], u = (rr - r0) / (r1 - r0); return f0 + (f1 - f0) * u; } return PR[PR.length - 1][1]; };
    const hs = (x, y) => { const q = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return q - Math.floor(q); };
    const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = hs(xi, yi), b = hs(xi + 1, yi), c = hs(xi, yi + 1), d = hs(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
    const ridged = (x, y) => { let s = 0, amp = .5, f = 1, w = 1; for (let o = 0; o < 5; o++) { let q = 1 - Math.abs(vn(x * f + o * 17.3, y * f - o * 9.1) * 2 - 1); q *= q; q *= w; w = Math.min(1, q * 1.8); s += q * amp; amp *= .5; f *= 2.07; } return s; };
    const NA = 560, NR = 26, R0 = 1380, R1 = 2120, dA = 6.2832 / NA, dR = (R1 - R0) / NR, P = [];
    for (let i = 0; i < NA; i++) { const row = []; for (let j = 0; j <= NR; j++) {
        const edge = j === 0 || j === NR, a = (i + (j % 2) * .5 + (edge ? 0 : (r() - .5) * .45)) * dA, rr = R0 + j * dR + (edge ? 0 : (r() - .5) * dR * .5), x = Math.cos(a) * rr, z = Math.sin(a) * rr, f = prof(rr);
        const ft = Math.min(1, Math.max(0, (rr - R0) / 190)), foot = -70 + 70 * ft * ft * (3 - 2 * ft); // pied en pente douce qui sort de la plaine
        let y = foot + Hf(a) * f * (.42 + 1.15 * ridged(x * .0031, z * .0031)) + (vn(x * .021, z * .021) - .5) * 26 * f;
        if (y > 540) y = 540 + (y - 540) * .4; row.push([x, Math.max(-70, y), z]); } P.push(row); }
    const pos = [], col = [], va = new T.Vector3(), vb = new T.Vector3(), vc = new T.Vector3(), n = new T.Vector3();
    const face = (A, B, Cc) => { va.fromArray(A); vb.fromArray(B); vc.fromArray(Cc); n.subVectors(vb, va).cross(vc.clone().sub(va)).normalize(); if (n.y < 0) n.negate();
      const mid = (A[1] + B[1] + Cc[1]) / 3, nz = vn(A[0] * .012, A[2] * .012), k = .9 + r() * .1;
      const sn = .6 - Math.min(.18, Math.max(0, mid - 180) / 1500) + (nz - .5) * .16; let c;
      if (mid < 45 && nz > .3 && n.y > .45) { const g = .13 + r() * .05; c = [g, g + .065, g + .06]; } // forêts au pied des massifs
      else if (mid < 20) c = [k * .9, k * .93, k * .97]; // pied enneigé (pas de bande de rocher grise)
      else if (n.y < sn) { const s2 = .2 + r() * .08, w = nz > .62 ? .03 : 0; c = [s2 + w, s2 + .02 + w * .5, s2 + .05]; } // rocher
      else c = n.y < sn + .07 ? [k * .82, k * .85, k * .9] : [k * .96, k * .975, k]; // neige (plus grise au bord des rochers)
      pos.push(...A, ...B, ...Cc); for (let q = 0; q < 3; q++) col.push(...c); };
    for (let i = 0; i < NA; i++) { const i2 = (i + 1) % NA; for (let j = 0; j < NR; j++) { const a = P[i][j], b = P[i2][j], c = P[i][j + 1], d = P[i2][j + 1]; face(a, b, c); face(b, d, c); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new T.Mesh(g, mtnM); m.renderOrder = -5; m.frustumCulled = false; return m;
  })();
  const hemi = new T.HemisphereLight(0xb4d2e0, 0x2a3a44, 1);
  const sun = new T.DirectionalLight(0xffffff, .8);
  sun.castShadow = Q.shadowsOn; sun.shadow.mapSize.set(Q.shadow, Q.shadow);
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 900 });
  sun.shadow.bias = -.0002; sun.shadow.normalBias = .045;
  const fill = new T.DirectionalLight(0x9fc4ff, .18);
  const cloudU = { uT: { value: 0 }, uCov: { value: .55 }, uSun: skyU.uSun, uLit: { value: new T.Color(1, 1, 1) }, uShade: { value: new T.Color(.72, .78, .86) }, uOp: { value: 1 } };
  const clouds = new T.Mesh(new T.SphereGeometry(2200, 48, 16, 0, Math.PI * 2, 0, Math.PI * .5), new T.ShaderMaterial({ uniforms: cloudU, transparent: true, depthWrite: false, side: T.BackSide, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uT; uniform float uCov; uniform vec3 uSun; uniform vec3 uLit; uniform vec3 uShade; uniform float uOp; varying vec3 vD;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }
      float fb(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * n2(p); p = p * 2.02 + vec2(1.7, 9.2); a *= .5; } return s; }
      void main(){ vec3 d = normalize(vD); if (d.y < .005) discard;
        vec2 uv = d.xz / (d.y + .12) * 1.6 + vec2(uT * .006, uT * .002);
        float f = fb(uv), den = smoothstep(uCov, uCov + .28, f);
        float f2 = fb(uv + normalize(uSun.xz + 1e-4) * .06), lit = clamp(.55 + (f - f2) * 4., 0., 1.);
        float mu = max(dot(d, normalize(uSun)), 0.);
        vec3 c = mix(uShade, uLit, lit) + uLit * pow(mu, 10.) * .5 * (1. - den);
        float a = den * smoothstep(.0, .16, d.y) * uOp;
        if (a < .004) discard; gl_FragColor = vec4(c, a); }` }));
  clouds.renderOrder = -8; clouds.frustumCulled = false;
  // plaine lointaine sous l'horizon : plus de vide gris au bout des pistes
  // vallée lointaine : collines douces et taches de forêt calculées en coordonnées du monde (rien ne « glisse » quand la caméra bouge)
  const plainM = new T.MeshStandardMaterial({ color: 0xe9eef4, roughness: 1 });
  const NZ = 'float hP(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float nP(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hP(i), hP(i + vec2(1., 0.)), f.x), mix(hP(i + vec2(0., 1.)), hP(i + vec2(1., 1.)), f.x), f.y); }';
  plainM.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPW; varying float vPH;\n' + NZ)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec2 pw0 = (modelMatrix * vec4(position, 1.)).xz; float r0 = length(position.xy); vPH = (nP(pw0 * .004) * 46. + nP(pw0 * .013) * 14.) * smoothstep(260., 520., r0); transformed.z += vPH; vPW = vec3(pw0.x, vPH, pw0.y);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPW; varying float vPH;\n' + NZ)
      .replace('#include <color_fragment>', '#include <color_fragment>\n{ float fm = smoothstep(.56, .7, nP(vPW.xz * .006) * .75 + nP(vPW.xz * .03) * .35) * (1. - smoothstep(24., 46., vPH)); float sp = hP(floor(vPW.xz * .5)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12, .17, .17) + sp * .08, fm * (.55 + sp * .3)); }');
  };
  plainM.customProgramCacheKey = () => 'plain3';
  const plain = new T.Mesh(new T.RingGeometry(260, 2300, 128, 28), plainM); plain.rotation.x = -Math.PI / 2; plain.position.y = -70; plain.renderOrder = -4;
  let baseY = 0;
  const g = new T.Group(); g.add(sky, stars, orb, clouds, mtn, plain, hemi, sun, sun.target, fill); scene.add(g);
  // neige qui tombe
  let snow = null;
  function mkSnow() {
    if (snow) { scene.remove(snow); snow.geometry.dispose(); }
    const n = Q.snow, a = new Float32Array(n * 3), r = U.rng(5); for (let i = 0; i < n; i++) a.set([(r() - .5) * 80, r() * 34, (r() - .5) * 80], i * 3);
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(a, 3));
    snow = new T.Points(sg, new T.PointsMaterial({ color: new T.Color(1.5, 1.5, 1.55), size: .12, transparent: true, opacity: .85, depthWrite: false, map: orbT, alphaTest: .02 }));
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
  function paint(z, h) { skyU.uZen.value.setHex(z); skyU.uHor.value.setHex(h); return; const cz = new T.Color(z), ch = new T.Color(h), p = skyG.attributes.position, c = new T.Color(); for (let i = 0; i < p.count; i++) { const t = clamp(p.getY(i) / 2400 * 2.3, 0, 1); c.copy(ch).lerp(cz, Math.pow(t, .65)); if (p.getY(i) < 0) c.copy(ch).multiplyScalar(.85); skyC[i * 3] = c.r; skyC[i * 3 + 1] = c.g; skyC[i * 3 + 2] = c.b; } skyG.attributes.color.needsUpdate = true; }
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
    sunDir.set(-.45, w.el, -.4).normalize(); skyU.uSun.value.copy(sunDir);
    stars.visible = !!w.stars; orb.visible = false;
    skyU.uSunC.value.setHex(w.sun[0]); skyU.uSunI.value = w.light === 'nuit' ? .15 : id === 'voile' ? .55 : id === 'neige' || id === 'brouillard' ? .2 : 1; skyU.uDisk.value = w.light === 'nuit' || id === 'neige' || id === 'brouillard' ? 0 : id === 'voile' ? .35 : 1;
    const CL = { soleil: [.5, 1], voile: [.32, 1], neige: [.18, .9], brouillard: [.2, .6], nuit: [.5, .35], couchant: [.5, 1] }[id] || [.6, 0];
    cloudU.uCov.value = CL[0]; cloudU.uOp.value = CL[1]; cloudU.uLit.value.setHex(id === 'couchant' ? 0xffd6b8 : id === 'nuit' ? 0x2a3550 : 0xffffff); cloudU.uShade.value.setHex(id === 'couchant' ? 0x8a6f86 : id === 'nuit' ? 0x101624 : id === 'neige' || id === 'brouillard' ? 0x9aa5b0 : 0xb5c3d3);
    mtnU.uHaze.value.setHex(w.hor); mtnU.uHK.value = id === 'soleil' ? .38 : id === 'couchant' ? .45 : .6;
    env.indoor = !!w.indoor; glintU.uGl.value = w.indoor ? 0 : id === 'soleil' ? 1 : id === 'couchant' ? .8 : id === 'nuit' ? .45 : id === 'voile' ? .4 : .2;
    post.grade(id);
    orb.material.opacity = id === 'voile' ? .5 : 1;
    plain.visible = !w.indoor; baseY = cam.position.y - 40; mtn.visible = !w.indoor && w.mtn > 0; mtnM.color.setScalar(1); mtn.material.color.setScalar(.35 + .65 * w.mtn);
    sky.visible = !w.indoor; clouds.visible = !w.indoor;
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
    orb.position.copy(sunDir).multiplyScalar(2100); cloudU.uT.value += dt;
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



// sols : garantit que les triangles regardent vers le haut (sinon la surface est invisible d'en haut et laisse voir le terrain grossier dessous)
function faceUp(g) {
  const P = g.attributes.position, I = g.index; if (!I) return g; const ix = I.array, a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(); let up = 0, dn = 0;
  for (let t = 0; t < ix.length; t += 3) { a.fromBufferAttribute(P, ix[t]); b.fromBufferAttribute(P, ix[t + 1]).sub(a); c.fromBufferAttribute(P, ix[t + 2]).sub(a); const ny = b.z * c.x - b.x * c.z; if (ny > 1e-9) up++; else if (ny < -1e-9) dn++; }
  if (dn > up) { for (let t = 0; t < ix.length; t += 3) { const k = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = k; } I.needsUpdate = true; g.computeVertexNormals(); }
  return g;
}
// paillettes de neige : petits éclats qui scintillent au soleil quand on bouge
function glint(m, k = 1) {
  if (!m || m.userData.glint) return m; m.userData.glint = 1; const prev = m.onBeforeCompile;
  if (m.map && !m.normalMap) { if (m.map === TEX.groomed()) { m.normalMap = NTEX.groomed(); m.normalScale.set(.3, .3); } else if (m.map === TEX.snow()) { m.normalMap = NTEX.snow(); m.normalScale.set(.32, .32); } }
  m.onBeforeCompile = (sh, r) => { if (prev) prev(sh, r); sh.uniforms.uGl = glintU.uGl; sh.uniforms.uGk = { value: k };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGlW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGl; uniform float uGk; varying vec3 vGlW;\nfloat hG2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat vnG(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hG2(i), hG2(i + vec2(1., 0.)), f.x), mix(hG2(i + vec2(0., 1.)), hG2(i + vec2(1., 1.)), f.x), f.y); }')
      .replace('#include <map_fragment>', '#include <map_fragment>\n{ float mv = vnG(vGlW.xz * .035) * .55 + vnG(vGlW.xz * .14 + 7.) * .3 + vnG(vGlW.xz * .6 + 3.) * .15; diffuseColor.rgb *= .92 + .1 * mv; }')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 gp = floor(vGlW * 22.); float gh = fract(sin(dot(gp, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        vec3 vd = normalize(cameraPosition - vGlW); float tw = fract(gh * 31.7 + dot(vd, vec3(5.1, 7.7, 3.3)) * 1.6);
        float dist = length(cameraPosition - vGlW);
        totalEmissiveRadiance += vec3(step(.982, gh) * smoothstep(.82, 1., tw) * (1. - smoothstep(12., 48., dist)) * 4. * uGl * uGk); }`); };
  const pk = m.customProgramCacheKey && m.customProgramCacheKey !== T.Material.prototype.customProgramCacheKey ? m.customProgramCacheKey() : (prev ? prev.toString() : ''); m.customProgramCacheKey = () => 'gl|' + pk;
  return m;
}
const crowdUT = { value: 0 };
// ---------------------------------------------------------------- objets de décor partagés
// sapins instanciés
const treeGeo = (() => { const b = new Builder(); b.cyl(.1, .17, 1.3, 0x3d2a1e, 0, .65, 0, 0, 0, 0, 7);
  const lay = [[1.75, 1.5, 1.15], [1.5, 1.45, 1.9], [1.27, 1.35, 2.6], [1.04, 1.25, 3.25], [.82, 1.1, 3.85], [.58, 1, 4.4], [.34, .9, 4.9]];
  lay.forEach(([r, h, y], i) => { const g = i % 3 === 0 ? 0x1c3a29 : i % 3 === 1 ? 0x214632 : 0x1a3526; b.add(new T.ConeGeometry(r, h, 9, 1, true), g, 0, y, 0, 0, i * .7, 0); b.add(new T.CylinderGeometry(r * .97, r * 1.02, .05, 9), mixHex(g, 0x0f1f17, .4), 0, y - h / 2 + .02, 0, 0, i * .7, 0); b.add(new T.ConeGeometry(r * .78, h * .36, 9), 0xf2f6fa, 0, y + h * .29, 0, 0, i * .7 + .35, 0); });
  const g = b.geo(); g.userData.keep = true; return g; })();
const treeMat = (() => { const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: T.DoubleSide }); m.userData.keep = true;
  m.onBeforeCompile = sh => { sh.uniforms.uT = crowdUT; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat ph = instanceMatrix[3].x * .13 + instanceMatrix[3].z * .07;\ntransformed.x += sin(uT * 1.1 + ph) * .012 * position.y * position.y / 5.;\ntransformed.z += cos(uT * .9 + ph) * .008 * position.y * position.y / 5.;\n#endif'); };
  return m; })();
function forest(pts, o = {}) { // pts: [[x,y,z,scale]]
  const n = Math.floor(pts.length * Q.trees); if (!n) return new T.Group();
  const m = new T.InstancedMesh(treeGeo, treeMat, n); const M = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), p = new T.Vector3(), e = new T.Euler();
  const col = new T.Color(); const step = pts.length / n; for (let i = 0; i < n; i++) { const t = pts[Math.floor(i * step)]; const hsh = Math.abs(Math.sin(t[0] * 12.9898 + t[2] * 78.233) * 43758.5453) % 1; e.set(0, hsh * 6.28, 0); q.setFromEuler(e); const sc = t[3] || 1; s.set(sc * (.9 + hsh * .2), sc * (.85 + ((hsh * 7) % 1) * .35), sc * (.9 + hsh * .2)); p.set(t[0], t[1] - .2, t[2]); M.compose(p, q, s); m.setMatrixAt(i, M); col.setRGB(.8 + ((hsh * 13) % 1) * .3, .8 + ((hsh * 17) % 1) * .32, .82 + ((hsh * 5) % 1) * .25); m.setColorAt(i, col); }
  if (m.instanceColor) m.instanceColor.needsUpdate = true; m.castShadow = !!o.shadow; m.receiveShadow = false; return m;
}
// public instancié, qui saute quand il y a de l'ambiance
const crowdU = { uT: crowdUT, uX: { value: .3 } };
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
  if (o.rep) { const rk = 'ter' + o.rep; m.customProgramCacheKey = () => rk; m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_UV\nvUv=(modelMatrix*vec4(position,1.)).xz/' + o.rep.toFixed(1) + ';\n#endif'); }; }
  glint(m, o.glint ?? 1); const mesh = new T.Mesh(g, m); mesh.receiveShadow = true; return mesh;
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
// motif procédural des tenues (espace du corps au repos) + cheveux arc-en-ciel
const PAT_GLSL = `
uniform float uPat; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3;
varying vec3 vRp; varying vec3 vRn; varying float vPm;
float h31(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1.,0.,0.)),f.x),mix(h31(i+vec3(0.,1.,0.)),h31(i+vec3(1.,1.,0.)),f.x),f.y),mix(mix(h31(i+vec3(0.,0.,1.)),h31(i+vec3(1.,0.,1.)),f.x),mix(h31(i+vec3(0.,1.,1.)),h31(i+vec3(1.,1.,1.)),f.x),f.y),f.z); }
float fbm3(vec3 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn3(p); p*=2.03; a*=.5; } return s; }
vec3 hue3(float h){ return clamp(abs(fract(h+vec3(0.,2./3.,1./3.))*6.-3.)-1.,0.,1.); }
vec3 suitPat(vec3 p, vec3 n){
  float k=floor(uPat+.5); vec3 c=uC1;
  if(k<.5){ c=uC1; }
  else if(k<1.5){ c=mix(uC1,uC2,step(.5,fract(p.y*7.))); }
  else if(k<2.5){ float d=abs(p.x*.9+(p.y-1.2)); c=d<.07?uC2:(d<.095?uC3:uC1); }
  else if(k<3.5){ c=mix(uC1,uC2,smoothstep(.35,1.55,p.y)); }
  else if(k<4.5){ c=mix(uC1,uC2,step(.5,fract((p.y+abs(p.x)*1.3)*4.))); }
  else if(k<5.5){ float f=fbm3(p*5.); c=f<.43?uC3:(f<.55?uC2:uC1); }
  else if(k<6.5){ float z=abs(fract(p.y*3.)-.5)*.6; float l=abs(fract(p.x*2.+p.z*1.5+z)-.5); c=l<.05?uC2:(l<.08?uC3:uC1); }
  else if(k<7.5){ vec3 q=floor(p*7.); c=mod(q.x+q.y+q.z,2.)<.5?uC1:uC2; }
  else if(k<8.5){ float f=p.y-.15-fbm3(vec3(p.x*7.,p.y*2.5,p.z*7.))*.75; c=f<0.?uC3:(f<.24?uC2:uC1); }
  else if(k<9.5){ float w=sin(p.y*7.+sin(p.x*6.+p.z*4.)*1.6); c=mix(uC1,uC2,smoothstep(.2,.9,w)); c=mix(c,uC3,smoothstep(.3,.95,-w)*.85); }
  else if(k<10.5){ float f=fbm3(p*3.5); c=mix(uC1,uC2,smoothstep(.45,.8,f)); c=mix(c,uC3,step(.972,h31(floor(p*70.)))); }
  else if(k<11.5){ float y=p.y; c=((y>1.12&&y<1.18)||(y>1.3&&y<1.36))?uC2:((y>1.21&&y<1.27)?uC3:uC1); }
  else if(k<12.5){ float a=step(.5,fract((p.x+p.y+p.z)*28.)), b=step(.5,fract((p.y-p.x-p.z)*28.)); c=mix(uC1,uC2,abs(a-b)); if(abs(n.x)>.8&&fract(p.y*1.5)<.05) c=uC3; }
  else if(k<13.5){ float s=abs(n.x); c=s>.62?uC2:(s>.52?uC3:uC1); }
  else if(k<14.5){ vec3 q=fract(p*9.)-.5; c=dot(q,q)<.06?uC2:uC1; }
  else if(k<15.5){ vec2 u=vec2(p.x+p.z,p.y)*5.; vec2 g=fract(u); vec2 id=floor(u)+step(g.y,g.x)*.5; float h=h31(vec3(id,3.)); c=h<.4?uC1:(h<.75?uC2:uC3); }
  else if(k<16.5){ float v=abs(sin((p.x+p.y*1.3+p.z+fbm3(p*3.)*1.7)*7.)); c=mix(uC1,uC2,pow(1.-v,10.)); c=mix(c,uC3,pow(1.-v,40.)*step(.55,vn3(p*2.))); }
  else if(k<17.5){ float s=sin(p.y*20.+fbm3(p*4.)*6.+abs(p.x)*4.); c=s>.55?uC2:uC1; }
  else if(k<18.5){ float h=h31(floor(p*16.)); c=h<.5?uC1:(h<.82?uC2:uC3); }
  else if(k<19.5){ c=p.x>0.?uC1:uC2; if(abs(p.x)<.01) c=uC3; }
  else { float w=sin(p.y*14.+sin(p.x*8.+p.z*8.)*1.3); c=w>0.?uC2:uC1; if(abs(w)<.12) c=uC3; }
  return c;
}`;
function athMat(o) {
  const u = { uPat: { value: o.k || 0 }, uC1: { value: new T.Color(o.c[0]) }, uC2: { value: new T.Color(o.c[1]) }, uC3: { value: new T.Color(o.c[2]) } };
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: o.rough, metalness: 0, envMapIntensity: o.env });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rp; attribute float pm; varying vec3 vRp; varying vec3 vRn; varying float vPm;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRp = rp; vRn = normal; vPm = pm;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + PAT_GLSL)
      .replace('#include <color_fragment>', '#include <color_fragment>\nif (vPm > 1.5) diffuseColor.rgb = hue3(vRp.x * 2.5 + vRp.y * 4.) * .8 + .12; else if (vPm > .5) diffuseColor.rgb = suitPat(vRp, normalize(vRn));')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float rim = 1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.); totalEmissiveRadiance += vec3(.62, .74, .9) * pow(rim, 3.) * .2 * (diffuseColor.rgb + .35); }');
  };
  m.customProgramCacheKey = () => 'athPat1';
  return m;
}
const HAIR_NAT = [0x3a2618, 0x141414, 0x6b4a2a, 0xc9a35b, 0xa8461e, 0x4a3020];
const AI_HAIR = ['court', 'queue', 'rase', 'court', 'milong', 'brosse', 'chignon', 'long', 'frange', 'court', 'tresses', 'mulet'];
const SKIN2 = [0xf3d9c4, 0xe8c4a0, 0xd8a77f, 0xc08a62, 0xa0704a, 0x8d5a3b, 0x6a4128];
function defaultLook(o, kit, suit, acc, acc2) {
  const n = o.num || 0, black = 0x0a0e12, dark = 0x15191d;
  return {
    suit: { k: 0, c: [suit, acc, acc2] }, plain: 1, hair: AI_HAIR[(n * 5 + 3) % AI_HAIR.length], hairC: HAIR_NAT[(n * 7) % HAIR_NAT.length], skin: o.skin ?? SKIN2[(n * 3) % SKIN2.length],
    beard: n % 7 === 3 ? '3j' : n % 11 === 5 ? 'courte' : 'non', helmet: { sh: 'classique', c: [acc2, acc] }, beanie: { sh: n % 3 ? 'simple' : 'pompon', c: [suit, acc] },
    goggles: { c: [black, kit === 'xc' ? 0xd08a30 : 0x7fd3f0] }, gloves: { c: [black, dark] }, skis: { pat: 'bande', c: [dark, acc2, acc2] }, board: { pat: 'bande', c: [acc2, 0xf3f6f8, black] },
    poles: { c: [dark, acc2] }, skates: null, stick: { c: [0x2a2a2a, 0x111111, 0xf3f6f8] }, sled: { c: [acc2, 0x9aa9b4, black] }, broom: { c: [0xFF3D2E, 0x2a3138] },
  };
}
// skis (planche + déco), dessinés sur le dessus
function skiDeco(b, w, len, y, z, d, tipK = -.42) {
  const [c1, c2, c3] = d.c, top = y + .0125;
  b.box(w, .022, len, c1, 0, y, z);
  const s = (ww, ll, c, x, zz) => b.box(ww, .003, ll, c, x, top, zz);
  switch (d.pat) {
    case 'double': s(w * .2, len * .8, c2, -w * .26, z); s(w * .2, len * .8, c2, w * .26, z); break;
    case 'pointes': s(w * 1.002, len * .18, c2, 0, z + len * .4); s(w * 1.002, len * .1, c3, 0, z - len * .44); break;
    case 'bicolore': s(w * 1.002, len * .5, c2, 0, z + len * .25); break;
    case 'damier': for (let i = 0; i < 10; i++) s(w * .5, len / 10, i % 2 ? c2 : c3, (i % 2 ? -1 : 1) * w * .25, z - len / 2 + len / 20 + i * len / 10); break;
    case 'degrade': for (let i = 0; i < 7; i++) s(w * 1.002, len / 7, mixHex(c1, c2, i / 6), 0, z - len / 2 + len / 14 + i * len / 7); break;
    case 'flammes': for (let i = 0; i < 5; i++) { const l = len * (.55 - Math.abs(i - 2) * .12); s(w * .17, l, i % 2 ? c3 : c2, (i - 2) * w * .19, z - len / 2 + l / 2); } break;
    default: s(w * .36, len * .82, c2, 0, z);
  }
  b.add(new T.BoxGeometry(w, .02, .2), d.pat === 'bicolore' ? c2 : c3, 0, y + .027, z + len / 2 + .07, tipK);
}
function boardDeco(b, d) {
  const [c1, c2, c3] = d.c, W = .29, L = 1.32, top = .0125;
  b.box(W, .022, L, c1, 0, 0, 0); b.cyl(.145, .145, .022, c1, 0, 0, L / 2, 0, 0, 0, 20); b.cyl(.145, .145, .022, c1, 0, 0, -L / 2, 0, 0, 0, 20);
  const s = (ww, ll, c, x, z) => b.box(ww, .003, ll, c, x, top, z);
  switch (d.pat) {
    case 'double': s(W * .14, L * .95, c2, -W * .3, 0); s(W * .14, L * .95, c3, W * .3, 0); break;
    case 'pointes': b.cyl(.146, .146, .025, c2, 0, 0, L / 2, 0, 0, 0, 20); b.cyl(.146, .146, .025, c3, 0, 0, -L / 2, 0, 0, 0, 20); break;
    case 'bicolore': s(W * 1.002, L / 2, c2, 0, L / 4); b.cyl(.146, .146, .025, c2, 0, 0, L / 2, 0, 0, 0, 20); break;
    case 'damier': for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2) s(W / 3, L / 8, c2, -W / 3 + j * W / 3, -L / 2 + L / 16 + i * L / 8); break;
    case 'degrade': for (let i = 0; i < 8; i++) s(W * 1.002, L / 8, mixHex(c1, c2, i / 7), 0, -L / 2 + L / 16 + i * L / 8); break;
    case 'flammes': for (let i = 0; i < 5; i++) { const l = L * (.6 - Math.abs(i - 2) * .13); s(W * .16, l, i % 2 ? c3 : c2, (i - 2) * W * .19, -L / 2 + l / 2); } break;
    default: s(W * .3, L * 1.02, c2, 0, 0); s(W * .06, L * 1.02, c3, 0, 0);
  }
  b.box(.292, .004, 1.34, 0xf3f6f8, 0, -.012, 0);
}
// casques : forme + couleurs (+ partie métal)
function helmetBuild(b, mb, h) {
  const [c1, c2] = h.c, B = h.metal ? mb : b, sc = [1, 1.05, 1.1];
  const dome = (c, sx = 1, sy = 1.05, sz = 1.1, dz = -.01) => B.add(new T.SphereGeometry(.135, 20, 12, 0, 6.283, 0, 1.9), c, 0, .025, dz, 0, 0, 0, sx, sy, sz);
  const rim = c => B.add(new T.SphereGeometry(.137, 20, 4, 0, 6.283, 1.55, .12), c, 0, .025, -.01, 0, 0, 0, ...sc);
  const onDome = (th, ph) => [Math.sin(th) * Math.sin(ph) * .136, .025 + Math.cos(th) * .136 * 1.05, -.01 + Math.sin(th) * Math.cos(ph) * .136 * 1.1];
  switch (h.sh) {
    case 'aero': dome(c1, 1, 1, 1.32, -.04); B.add(new T.ConeGeometry(.06, .2, 14), c1, 0, .07, -.22, -Math.PI / 2 - .25); rim(c2); break;
    case 'retro': dome(c1, 1, .92, 1.05); B.add(new T.TorusGeometry(.13, .012, 6, 28), c2, 0, .02, -.01, Math.PI / 2, 0, 0, 1, 1.1, 1); B.add(new T.BoxGeometry(.17, .012, .08), c2, 0, .085, .12, -.3); break;
    case 'bande': dome(c1); rim(c2); B.add(new T.TorusGeometry(.137, .02, 6, 28, Math.PI), c2, 0, .025, -.01, 0, Math.PI / 2, 0, 1.1, 1.05, 1); break;
    case 'damier': for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) B.add(new T.SphereGeometry(.1352, 4, 3, i * Math.PI / 4, Math.PI / 4, j * .633, .633), (i + j) % 2 ? c1 : c2, 0, .025, -.01, 0, 0, 0, ...sc); rim(c2); break;
    case 'eclair': dome(c1); rim(c2); for (const sd of [1, -1]) [[.1, .05, .9], [.06, .005, -.9], [.02, -.04, .9]].forEach(([y, z, r]) => B.add(new T.BoxGeometry(.012, .014, .075), c2, sd * .132, y, z, r, 0, 0)); break;
    case 'crete': dome(c1); rim(c1); for (let i = 0; i < 6; i++) { const t = -.75 + i * .3, [x, y, z] = onDome(t, 0); B.add(new T.ConeGeometry(.024, .1 - Math.abs(i - 2.5) * .01, 8), c2, x, y, z, t, 0, 0); } break;
    case 'cornes': dome(c1); rim(c2); for (const sd of [1, -1]) { B.add(new T.ConeGeometry(.032, .15, 10), c2, sd * .15, .1, 0, 0, 0, -sd * 1.05); B.add(new T.ConeGeometry(.018, .08, 8), c2, sd * .2, .2, 0, 0, 0, -sd * .2); B.add(new T.TorusGeometry(.034, .01, 6, 14), c1 === c2 ? 0x2a3138 : c1, sd * .135, .075, 0, 0, Math.PI / 2, 0); } break;
    case 'chat': dome(c1); rim(c1); for (const sd of [1, -1]) { B.add(new T.ConeGeometry(.05, .09, 4), c1, sd * .08, .16, -.01, 0, Math.PI / 4, -sd * .35); B.add(new T.ConeGeometry(.028, .06, 4), c2, sd * .08, .155, .008, 0, Math.PI / 4, -sd * .35); } break;
    case 'couronne': dome(c1); rim(c2); B.add(new T.CylinderGeometry(.075, .085, .04, 20, 1, true), c2, 0, .165, -.01); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; B.add(new T.ConeGeometry(.014, .045, 6), c2, Math.sin(a) * .078, .205, -.01 + Math.cos(a) * .078); B.sph(.011, i % 2 ? 0xE3242B : 0x2F6FE4, Math.sin(a) * .084, .165, -.01 + Math.cos(a) * .084, 1, 1, 1, 8); } break;
    case 'aileron': dome(c1); rim(c2); B.add(new T.BoxGeometry(.014, .06, .2), c2, 0, .17, -.07, .35); break;
    case 'etoiles': case 'pois': { dome(c1); rim(c2); const r0 = h.sh === 'pois' ? .022 : .015; [[.5, 0], [.5, 1.6], [.5, -1.6], [.5, 3.14], [1, .8], [1, -.8], [1, 2.4], [1, -2.4], [.15, 0], [1.2, 0]].forEach(([th, ph]) => { const [x, y, z] = onDome(th, ph); B.sph(r0, c2, x, y, z, 1, 1, 1, 8); }); break; }
    default: dome(c1); rim(c2);
  }
}
function beanieBuild(b, d) {
  const [c1, c2] = d.c, cap = (c, t0 = 0, tl = 1.55, r = .112) => b.add(new T.SphereGeometry(r, 18, 6, 0, 6.283, t0, tl), c, 0, .02, 0, 0, 0, 0, 1, 1.1, 1.08);
  switch (d.sh) {
    case 'bandeau': b.add(new T.TorusGeometry(.105, .022, 8, 28), c1, 0, .035, 0, Math.PI / 2, 0, 0, 1, 1.06, 1); return 'band';
    case 'raye': for (let j = 0; j < 5; j++) cap(j % 2 ? c2 : c1, j * .31, .31); break;
    case 'pompon': cap(c1); cap(c2, 1.3, .26, .114); b.sph(.042, c2, 0, .15, 0, 1, 1, 1, 10); break;
    case 'oreilles': cap(c1); cap(c2, 1.3, .26, .114); for (const sd of [1, -1]) { b.add(new T.BoxGeometry(.03, .1, .07), c1, sd * .107, -.035, -.005, 0, 0, sd * .1); b.sph(.016, c2, sd * .11, -.095, 0, 1, 1, 1, 8); } break;
    case 'lutin': cap(c1); cap(c2, 1.3, .26, .114); b.add(new T.ConeGeometry(.085, .32, 14), c1, 0, .2, -.07, -.65); b.sph(.035, c2, 0, .29, -.2, 1, 1, 1, 10); break;
    default: cap(c1); cap(c2, 1.3, .26, .114);
  }
  return 'cap';
}
// coiffures : complet sans couvre-chef, seulement ce qui dépasse sous un casque ou un bonnet
function hairBuild(b, sh, col, under, skin) {
  const cap = (c = col, r = .106) => b.add(new T.SphereGeometry(r, 16, 10, 0, 6.283, 0, 1.45), c, 0, .022, -.01, 0, 0, 0, 1, 1.12, 1.1);
  const full = !under;
  switch (sh) {
    case 'chauve': return;
    case 'rase': if (full) cap(mixHex(col, skin, .45), .103); return;
    case 'brosse': if (full) { cap(); b.add(new T.CylinderGeometry(.075, .088, .05, 16), col, 0, .125, -.005); } return;
    case 'frange': if (full) { cap(); b.sph(.06, col, 0, .07, .085, 1.5, .5, .6, 10); } return;
    case 'milong': if (full) cap(); b.sph(.1, col, 0, -.015, -.045, 1.08, .9, .8, 14); return;
    case 'long': if (full) cap(); b.add(new T.BoxGeometry(.17, .27, .05), col, 0, -.1, -.075); b.sph(.085, col, 0, -.23, -.075, 1, .35, .3, 10); return;
    case 'queue': if (full) cap(); b.sph(.026, col, 0, .01, -.12, 1, 1, 1, 8); b.sph(.045, col, 0, -.085, -.14, 1, 2.6, 1, 10); return;
    case 'chignon': if (full) cap(); b.sph(.052, col, 0, full ? .05 : -.005, -.125, 1, .9, 1, 12); return;
    case 'tresses': if (full) cap(); for (const sd of [1, -1]) for (let i = 0; i < 6; i++) b.sph(.022 - i * .001, col, sd * (.075 + i * .004), -.04 - i * .035, -.055 + i * .012, 1, 1.15, 1, 8); return;
    case 'afro': if (full) b.sph(.15, col, 0, .045, -.02, 1.1, 1, 1.05, 16); return;
    case 'mulet': if (full) cap(); b.add(new T.BoxGeometry(.15, .15, .05), col, 0, -.075, -.088); return;
    case 'iroquoise': if (full) { cap(mixHex(col, skin, .45), .103); for (let i = 0; i < 7; i++) { const t = -.9 + i * .3; b.add(new T.BoxGeometry(.022, .06, .035), col, 0, .022 + Math.cos(t) * .14, -.01 + Math.sin(t) * .14, t); } } return;
    case 'boucles': if (full) { cap(); for (let i = 0; i < 16; i++) { const th = .25 + (i % 4) * .33, ph = i * 2.4; b.sph(.032, col, Math.sin(th) * Math.sin(ph) * .108, .03 + Math.cos(th) * .12, -.01 + Math.sin(th) * Math.cos(ph) * .11, 1, 1, 1, 8); } } return;
    case 'macaron': if (full) { cap(); for (const sd of [1, -1]) b.sph(.046, col, sd * .085, .105, -.02, 1, 1, 1, 10); } return;
    case 'meche': if (full) { cap(); b.sph(.06, col, .03, .112, .065, 1.4, .5, .9, 10); } return;
    default: if (full) cap();
  }
}
function beardBuild(b, sh, col, skin) {
  if (!sh || sh === 'non') return;
  const front = (c, t0, tl, r = .1025) => b.add(new T.SphereGeometry(r, 16, 6, Math.PI / 2 - 1.25, 2.5, t0, tl), c, 0, 0, .003, 0, 0, 0, 1, 1.18, 1.08);
  const must = () => b.sph(.03, col, 0, -.045, .102, 1.7, .42, .55, 10);
  if (sh === '3j') { front(mixHex(col, skin, .55), 1.85, 1.05); return; }
  if (sh === 'courte') { front(col, 1.8, 1.1, .104); must(); return; }
  if (sh === 'longue') { front(col, 1.8, 1.1, .105); must(); b.sph(.052, col, 0, -.135, .055, 1.25, 1.6, .9, 12); return; }
  if (sh === 'moustache') { must(); return; }
  if (sh === 'bouc') { must(); b.sph(.03, col, 0, -.115, .082, 1, 1.4, .8, 10); return; }
  if (sh === 'guidon') { must(); for (const sd of [1, -1]) b.add(new T.ConeGeometry(.012, .05, 6), col, sd * .055, -.03, .1, 0, 0, -sd * 2.3); return; }
  if (sh === 'favoris') { for (const sd of [1, -1]) b.add(new T.BoxGeometry(.016, .07, .035), col, sd * .097, -.02, .005); }
}
function athlete(o = {}) {
  const ghost = !!o.ghost, kit = o.kit || 'alpine';
  const L0 = o.look;
  const suit = L0 ? L0.suit.c[0] : (o.suit ?? 0x2F6FE4), acc = L0 ? L0.suit.c[1] : (o.acc ?? 0xF3F6F8), acc2 = L0 ? L0.suit.c[2] : (o.acc2 ?? 0xFF3D2E);
  const look = L0 || defaultLook(o, kit, suit, acc, acc2);
  const skin = look.skin, hairC = look.hairC;
  const dark = 0x15191d, black = 0x0a0e12, grey = 0x9aa9b4;
  const plainSuit = look.plain || look.suit.k === 0 || look.suit.k === 13;
  const glossy = kit === 'speed' || kit === 'luge' || kit === 'skeleton' || kit === 'alpine' || kit === 'jump';
  const M = ghost ? new T.MeshBasicMaterial({ color: o.ghostCol || 0xbfefff, transparent: true, opacity: .3, depthWrite: false }) : athMat({ k: look.suit.k || 0, c: look.suit.c, rough: glossy ? .42 : .72, env: glossy ? .9 : .5 });
  const MM = ghost ? M : new T.MeshStandardMaterial({ vertexColors: true, roughness: .16, metalness: .92, envMapIntensity: 1.2 });
  const root = new T.Group(); root.rotation.order = 'YXZ';
  const body = new T.Group(); body.rotation.order = 'YXZ'; root.add(body);
  const rig = new T.Group(); body.add(rig);
  const G = () => new T.Group();
  const meshes = [];
  const sc = new T.Color(suit), hc = new T.Color(hairC);
  const put = (parent, b, metal) => {
    if (!b.parts.length) return null;
    const m = b.mesh(metal ? MM : M);
    const off = new T.Vector3(); for (let p = parent; p && p !== rig; p = p.parent) off.add(p.position);
    const g = m.geometry, P = g.attributes.position, Cc = g.attributes.color, n = P.count, rp = new Float32Array(n * 3), pm = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      rp[i * 3] = P.getX(i) + off.x; rp[i * 3 + 1] = P.getY(i) + off.y; rp[i * 3 + 2] = P.getZ(i) + off.z;
      const r = Cc.getX(i), gg = Cc.getY(i), bb = Cc.getZ(i);
      if (!metal && Math.abs(r - sc.r) + Math.abs(gg - sc.g) + Math.abs(bb - sc.b) < .004) pm[i] = 1;
      else if (look.hairRb && Math.abs(r - hc.r) + Math.abs(gg - hc.g) + Math.abs(bb - hc.b) < .004) pm[i] = 2;
    }
    g.setAttribute('rp', new T.BufferAttribute(rp, 3)); g.setAttribute('pm', new T.BufferAttribute(pm, 1));
    parent.add(m); meshes.push(m); return m;
  };
  const bulky = kit === 'hockey' ? 1.28 : kit === 'curling' || kit === 'skimo' ? 1.06 : 1;
  const legC = kit === 'hockey' ? acc : suit, sockC = kit === 'hockey' ? suit : kit === 'curling' ? 0x1b2129 : suit;
  const pel = G(); pel.position.y = .95; rig.add(pel);
  { const b = new Builder(); b.add(lathe('pelv' + bulky, [[0, -.12], [.13 * bulky, -.1], [.165 * bulky, -.02], [.16 * bulky, .06], [.14 * bulky, .1], [0, .11]], 20), kit === 'hockey' ? acc : suit, 0, 0, 0, 0, 0, 0, 1, 1, .78); if (kit === 'hockey') b.add(lathe('hpants', [[0, -.2], [.2, -.18], [.21, .02], [.19, .1], [0, .11]], 20), suit, 0, -.02, 0, 0, 0, 0, 1, 1, .85); put(pel, b); }
  const skC = look.skates ? look.skates.c : [kit === 'speed' ? suit : kit === 'skate' ? 0xf3f6f8 : black, 0xd5dde4];
  const legs = [1, -1].map(sd => {
    const th = G(); th.position.set(sd * .095, -.05, 0); th.rotation.order = 'YXZ'; pel.add(th);
    { const b = new Builder(); b.add(limbGeo(.088 * bulky, .062 * bulky, .43, .014, .3), legC, 0, 0, 0); if (plainSuit) b.add(new T.BoxGeometry(.022, .36, .1), acc, sd * .072 * bulky, -.2, 0); if (kit === 'hockey') b.add(limbGeo(.12, .1, .3, 0), suit, 0, -.02, 0); put(th, b); }
    const kn = G(); kn.position.y = -.44; th.add(kn);
    { const b = new Builder(); b.sph(.066 * bulky, sockC, 0, 0, 0, 1, 1, 1, 12); b.add(limbGeo(.064 * bulky, .042 * bulky, .41, .02, .25), sockC, 0, 0, 0); if (kit === 'hockey') b.add(limbGeo(.085, .07, .36, 0), acc, 0, -.02, .015); put(kn, b); }
    const an = G(); an.position.y = -.43; kn.add(an);
    { const b = new Builder(); const boot = (w, h, l, c, y = -.04, z = .045) => { b.add(new T.BoxGeometry(w, h, l), c, 0, y, z); b.sph(w * .5, c, 0, y + h * .1, z + l * .42, 1, .9, 1, 10); };
      if (kit === 'xc' || kit === 'skimo') { boot(.095, .11, .26, kit === 'skimo' ? 0xFF3D2E : black); skiDeco(b, .055, kit === 'skimo' ? 1.6 : 1.95, -.115, .12, look.skis); if (kit === 'skimo') b.box(.045, .006, 1.3, 0xc8442c, 0, -.128, .1); }
      else if (kit === 'alpine') { boot(.12, .2, .3, acc, -.02, .04); skiDeco(b, .07, 1.85, -.13, .12, look.skis, -.38); b.box(.075, .05, .24, grey, 0, -.1, .03); }
      else if (kit === 'jump') { boot(.1, .14, .28, black, -.03, .04); skiDeco(b, .11, 2.45, -.12, .32, look.skis, -.35); }
      else if (kit === 'skate' || kit === 'speed' || kit === 'hockey') { boot(.09, .13, .27, skC[0], -.03, .05); b.box(.01, .06, kit === 'speed' ? .44 : .3, skC[1], 0, -.13, kit === 'speed' ? .09 : .05); b.box(.03, .03, kit === 'speed' ? .3 : .22, grey, 0, -.105, .06); }
      else if (kit === 'board') { boot(.11, .14, .3, black, -.03, .05); }
      else boot(.09, .09, .26, black, -.05, .05);
      put(an, b); }
    return { th, kn, an };
  });
  const tor = G(); tor.position.y = .06; tor.rotation.order = 'YXZ'; pel.add(tor);
  { const b = new Builder(); b.add(torsoGeo(bulky), suit, 0, 0, 0, 0, 0, 0, 1, 1, .72); if (plainSuit) for (const sd of [1, -1]) b.add(new T.BoxGeometry(.02, .5, .16), acc, sd * .168 * bulky, .3, 0, 0, 0, sd * .05); if (plainSuit) b.add(new T.BoxGeometry(.3 * bulky, .04, .2), acc2, 0, .5, 0, 0, 0, 0, 1, 1, .9); b.add(limbGeo(.052, .056, .1, 0), skin, 0, .7, 0);
    for (const sd of [1, -1]) b.sph(.07 * bulky, suit, sd * .19 * bulky, .555, 0, 1, .9, 1, 12);
    if (kit === 'skimo') { b.box(.25, .34, .11, 0x3a434d, 0, .38, -.18); b.box(.22, .07, .09, acc2, 0, .56, -.18); }
    if (kit === 'hockey') { b.add(lathe('hshoulder', [[0, -.05], [.27, -.02], [.28, .06], [.2, .14], [0, .15]], 20), suit, 0, .48, 0, 0, 0, 0, 1, 1, .7); }
    put(tor, b); }
  if (!ghost && kit !== 'none') { const bt = bibTex(o.num, U.hex(acc2)), bm = new T.MeshStandardMaterial({ map: bt, roughness: .8, polygonOffset: true, polygonOffsetFactor: -1 }); const bg = new T.PlaneGeometry(.22, .24); if (kit !== 'hockey') { const f = new T.Mesh(bg, bm); f.position.set(0, .37, .128); f.rotation.x = -.08; tor.add(f); } const bk = new T.Mesh(bg, bm); bk.position.set(0, .38, kit === 'hockey' ? -.2 : -.126); bk.rotation.y = Math.PI; tor.add(bk); }
  const hd = G(); hd.position.y = .79; hd.rotation.order = 'YXZ'; tor.add(hd);
  { const b = new Builder(), mb = new Builder();
    b.sph(.1, skin, 0, 0, 0, 1, 1.18, 1.08, 20); b.box(.035, .04, .04, skin, 0, -.02, .105); b.sph(.03, skin, 0, -.09, .05, 1.6, .9, 1.2, 10); for (const sd of [1, -1]) b.sph(.022, skin, sd * .1, 0, -.005, .6, 1, 1, 8);
    for (const sd of [1, -1]) { b.sph(.017, 0xf3f6f8, sd * .036, .014, .088, 1.15, 1, .5, 8); b.sph(.0105, 0x2a1d14, sd * .036, .014, .097, 1, 1.1, .5, 8); b.add(new T.BoxGeometry(.038, .009, .012), hairC, sd * .037, .044, .097, 0, 0, sd * .12); }
    b.box(.036, .006, .01, mixHex(skin, 0x7a2e24, .45), 0, -.062, .097);
    const helmet = kit === 'alpine' || kit === 'jump' || kit === 'board' || kit === 'luge' || kit === 'skeleton' || kit === 'hockey' || kit === 'skimo';
    const beanieK = kit === 'xc' || kit === 'curling';
    beardBuild(b, look.beard, hairC, skin);
    if (kit === 'speed') { hairBuild(b, look.hair, hairC, true, skin); b.add(new T.SphereGeometry(.118, 18, 12, 0, 6.283, 0, 1.75), suit, 0, .015, -.005, 0, 0, 0, 1, 1.12, 1.08); b.add(new T.BoxGeometry(.19, .04, .05), look.goggles.c[0], 0, .012, .1); b.add(new T.BoxGeometry(.18, .03, .02), look.goggles.c[1], 0, .012, .125); }
    else if (helmet) {
      hairBuild(b, look.hair, hairC, true, skin);
      if (kit === 'hockey') { b.add(new T.SphereGeometry(.135, 18, 12, 0, 6.283, 0, 1.9), suit, 0, .025, -.01, 0, 0, 0, 1, 1.05, 1.1); b.add(new T.SphereGeometry(.137, 18, 4, 0, 6.283, 1.55, .12), acc, 0, .025, -.01, 0, 0, 0, 1, 1.05, 1.1); b.add(new T.BoxGeometry(.19, .13, .015), grey, 0, -.06, .13); }
      else { helmetBuild(b, mb, look.helmet); const G0 = look.goggles; b.add(new T.BoxGeometry(.2, .065, .07), G0.c[0], 0, .015, .1); (G0.mir ? mb : b).add(new T.BoxGeometry(.19, .045, .02), G0.c[1], 0, .015, .135); }
    }
    else if (beanieK) { const bk = beanieBuild(b, look.beanie); hairBuild(b, look.hair, hairC, bk !== 'band', skin); if (kit === 'xc') { const G0 = look.goggles; b.add(new T.BoxGeometry(.19, .04, .05), G0.c[0], 0, .015, .1); (G0.mir ? mb : b).add(new T.BoxGeometry(.18, .03, .02), G0.c[1], 0, .015, .125); } }
    else hairBuild(b, look.hair, hairC, false, skin);
    put(hd, b); put(hd, mb, true); }
  const glove = look.gloves, gC = kit === 'hockey' ? acc2 : kit === 'skate' || kit === 'speed' ? (L0 ? glove.c[0] : skin) : glove.c[0];
  const arms = [1, -1].map(sd => {
    const sh = G(); sh.position.set(sd * .2 * bulky, .56, 0); sh.rotation.order = 'ZXY'; tor.add(sh);
    { const b = new Builder(); b.add(limbGeo(.058 * bulky, .044 * bulky, .29, .012, .3), suit, 0, 0, 0); if (plainSuit) b.add(new T.BoxGeometry(.02, .26, .07), acc, sd * .05 * bulky, -.14, 0); put(sh, b); }
    const el = G(); el.position.y = -.29; sh.add(el);
    { const b = new Builder(); b.sph(.046 * bulky, suit, 0, 0, 0, 1, 1, 1, 10); b.add(limbGeo(.044 * bulky, .034 * bulky, .26, .01, .25), suit, 0, 0, 0); const big = kit === 'hockey' ? .065 : glove.mitt ? .05 : .042; b.sph(big, gC, 0, -.3, .005, .85, 1.25, .62, 12); b.sph(.018, gC, sd * -.03, -.28, .02, 1, 1.6, 1, 8); if (kit !== 'skate' && kit !== 'speed') b.cyl(.04, .04, .03, glove.c[1], 0, -.255, 0, 0, 0, 0, 12); put(el, b); }
    const hand = G(); hand.position.y = -.3; el.add(hand);
    const P0 = look.poles;
    if (kit === 'xc' || kit === 'alpine' || kit === 'skimo') { const b = new Builder(); const L = kit === 'alpine' ? 1.12 : kit === 'skimo' ? 1.35 : 1.5; b.cyl(.009, .006, L, P0.c[0], 0, -L / 2 + .05, 0, 0, 0, 0, 6); b.cyl(kit === 'alpine' ? .04 : .045, kit === 'alpine' ? .04 : .045, .008, dark, 0, -L + .12, 0, 0, 0, 0, 10); b.cyl(.016, .014, .13, P0.c[1], 0, .02, 0, 0, 0, 0, 8); put(hand, b, !!P0.metal); }
    if (kit === 'hockey' && sd === -1) { const b = new Builder(), S0 = look.stick.c; b.cyl(.014, .014, 1.45, S0[0], 0, -.62, 0, 0, 0, 0, 6); b.box(.05, .08, .3, S0[1], 0, -1.33, .12); b.box(.052, .04, .2, S0[2], 0, -1.33, .14); put(hand, b); }
    if (kit === 'curling' && sd === 1) { const b = new Builder(), B0 = look.broom.c; b.cyl(.014, .014, 1.3, B0[1], 0, -.55, 0, 0, 0, 0, 6); b.box(.12, .05, .28, B0[0], 0, -1.22, 0); put(hand, b); }
    return { sh, el, hand };
  });
  let board = null, sled = null;
  if (kit === 'board') { board = new T.Group(); const b = new Builder(); boardDeco(b, look.board); b.box(.2, .07, .16, black, 0, .045, .26); b.box(.2, .07, .16, black, 0, .045, -.26); const bm = b.mesh(look.board.metal ? MM : vcMat({ roughness: .5 })); board.add(bm); meshes.push(bm); body.add(board); rig.rotation.y = -Math.PI / 2; }
  if (kit === 'luge' || kit === 'skeleton') { sled = new T.Group(); const b = new Builder(), S0 = look.sled.c; if (kit === 'luge') { b.box(.42, .05, .95, S0[0], 0, .17, -.12); b.box(.04, .13, 1.15, S0[1], .19, .08, 0); b.box(.04, .13, 1.15, S0[1], -.19, .08, 0); b.box(.03, .02, 1.25, 0xd5dde4, .19, .005, .05); b.box(.03, .02, 1.25, 0xd5dde4, -.19, .005, .05); b.cyl(.02, .02, .14, S0[2], .22, .22, .25, 0, 0, Math.PI / 2, 6); b.cyl(.02, .02, .14, S0[2], -.22, .22, .25, 0, 0, Math.PI / 2, 6); } else { b.box(.38, .035, 1.1, S0[1] === 0x9aa9b4 ? 0x2a3138 : S0[1], 0, .08, 0); b.box(.02, .045, 1.15, 0xd5dde4, .17, .025, 0); b.box(.02, .045, 1.15, 0xd5dde4, -.17, .025, 0); b.box(.34, .03, .16, S0[0], 0, .11, .48); } const sm = b.mesh(look.sled.metal && !ghost ? MM : (ghost ? M : vcMat({ roughness: .35 }))); sled.add(sm); meshes.push(sm); root.add(sled); }
  let shadowBlob = null;
  if (!ghost) { meshes.forEach(m => { m.castShadow = true; }); shadowBlob = new T.Mesh(blobGeo, blobMat); shadowBlob.renderOrder = 1; }
  let tag = null; if (o.tag) { tag = nameTag(o.tag, U.hex(suit), o.flag); root.add(tag); }
  const SOLE = { alpine: .148, xc: .128, skimo: .135, jump: .135, skate: .165, speed: .165, hockey: .165, board: .118, curling: .1, none: .095 };
  const A = { root, body, rig, pel, tor, hd, lL: legs[0], lR: legs[1], aL: arms[0], aR: arms[1], board, sled, tag, shadowBlob, kit, j: J(), ph: Math.random() * 2, meshes, sole: SOLE[kit] ?? null, look };
  return A;
}
// célébrations : pose animée selon le temps
function celebPose(name, t) {
  const s = Math.sin, w = s(t * 5);
  switch (name) {
    case 'poing': return J({ sLx: -2.7 + w * .08, sRx: -.3, eL: -.9 - w * .2, eR: -.4, sLz: .25, hx: -.15 });
    case 'saut': { const h = Math.max(0, s(t * 4.2)); return J({ py: .95, by: h * .35, sLx: -2.9, sRx: -2.9, sLz: .5, sRz: .5, kL: .1 + (1 - h) * .5, kR: .1 + (1 - h) * .5, tLx: -(1 - h) * .3, tRx: -(1 - h) * .3, free: 1 }); }
    case 'salut': return J({ sRx: -1.9, sRz: .9, eR: -2.2, sLx: .1, hx: -.05 + w * .02 });
    case 'coeur': return J({ sLx: -2.3, sRx: -2.3, sLz: -.25, sRz: -.25, eL: -1.4, eR: -1.4, hy: s(t * 2) * .2 });
    case 'avion': return J({ sLz: 1.5 + w * .05, sRz: 1.5 - w * .05, sLx: 0, sRx: 0, eL: 0, eR: 0, tz: s(t * 2) * .25, byaw: s(t * 1.2) * .6 });
    case 'flex': return J({ sLz: 1.5, sRz: 1.5, sLx: -.2, sRx: -.2, eL: -1.9 - w * .15, eR: -1.9 + w * .15, tor: -.05 });
    case 'reverence': { const k = .5 + .5 * s(t * 1.6); return J({ tor: k * 1.0, sLx: .2, sRx: -1.2 * k, sRz: .3, eR: -1.3 * k, hx: .2 }); }
    case 'danse': return J({ tz: s(t * 6) * .25, ty: s(t * 3) * .4, sLx: -1.2 + s(t * 6) * .9, sRx: -1.2 - s(t * 6) * .9, eL: -1.2, eR: -1.2, tLx: -.3 * Math.max(0, s(t * 6)), kL: .6 * Math.max(0, s(t * 6)), tRx: -.3 * Math.max(0, -s(t * 6)), kR: .6 * Math.max(0, -s(t * 6)), free: 1 });
    case 'applaudir': { const c = Math.abs(s(t * 9)); return J({ sLx: -1.3, sRx: -1.3, sLz: -.25 + c * .35, sRz: -.25 + c * .35, eL: -.9, eR: -.9, ty: s(t) * .5 }); }
    case 'chut': return J({ sRx: -1.1, sRz: -.15, eR: -2.35, hx: .05, sLx: .1 });
    case 'couronne': return J({ sLx: -2.9, sRx: -2.9, sLz: -.15, sRz: -.15, eL: -1.1, eR: -1.1, hx: -.2 });
    case 'toupie': return J({ byaw: t * 6, sLz: 1.4, sRz: 1.4, sLx: -.2, sRx: -.2, eL: -.3, eR: -.3 });
    case 'pistolets': return J({ sLx: -1.4 + w * .1, sRx: -1.4 - w * .1, sLz: .2, sRz: .2, eL: -.2, eR: -.2, tor: -.08, hx: -.1 });
    case 'victoire': return J({ sLx: -2.6, sRx: -2.6, sLz: .7, sRz: .7, eL: -.15, eR: -.15, hx: -.25 + w * .03 });
    default: return J({ sLx: -2.9 + w * .15, sRx: -2.9 - w * .15, eL: -.2, eR: -.2, sLz: .3, sRz: .3 });
  }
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
function placeShadow(A, x, y, z, s = 1) { if (!A.shadowBlob) return; if (!A.shadowBlob.parent) world.add(A.shadowBlob); A.shadowBlob.visible = !Q.shadowsOn || env.indoor || A.blob === true; A.shadowBlob.position.set(x, y + .03, z); A.shadowBlob.scale.setScalar(s); }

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
  if (resizePending) { resizePending = false; resize(); }
  // résolution dynamique : garde la fluidité. Le changement de taille se fait AVANT le rendu de l'image :
  // redimensionner le canvas après le rendu l'effaçait et affichait une image noire (clignotements)
  fpsT += rdt; fpsN++;
  if (fpsT > 1.5) { const fps = fpsN / fpsT; fpsAvg = fps; fpsT = 0; fpsN = 0; if (store.get('drs', true)) { if (fps < 42 && drs > .55) { drs = Math.max(.55, drs - .12); resize(); } else if (fps > 58 && drs < 1) { drs = Math.min(1, drs + .06); resize(); } } if (C.onFps) C.onFps(fps); }
  env.update(rdt, session && session.focus ? focus : camRig.look);
  for (const m of mirrors) m.render();
  post.render();
}

const C = {
  T, U, $, $$, store, SANDBOX, R, scene, cam, env, input, audio, ui, camRig, isTouch, wait,
  get world() { return world; }, get Q() { return Q; }, get qName() { return qName; }, QUAL,
  Builder, vcMat, mat, TEX, ctex, label, bannerTex, boards, forest, crowd, crowdU, flagMesh, terrain, athlete, celebPose, glint, faceUp, pose, J, JDEF, placeShadow, mirror, disposeTree, nameTag,
  get fps() { return fpsAvg; }, get session() { return session; }, get paused() { return paused; },
  setQuality(name) { qName = name; store.set('quality', name); Q = QUAL[name === 'auto' ? autoQ() : name] || QUAL.moyen; drs = 1; resize(); post.free(); env.setQ(); },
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
