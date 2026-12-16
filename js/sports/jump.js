// Saut à ski (tremplin normal, grand tremplin, par équipes) — réutilisé par le combiné nordique
import { stands, bigScreen, flagRow, hudTime, hudList, fieldEntries, kmh, athleteFor, spray, CROWD_COLS, texFlag } from './lib.js';
import { CODES, COUNTRIES, makeField } from '../data.js';
const T = window.THREE, G = 9.81, D2R = Math.PI / 180;

// ---------------------------------------------------------------- profil du tremplin
export function hillProfile(K, HS) {
  // le profil épouse la trajectoire d'un saut de référence : un saut moyen atterrit au point K
  const big = K > 110, inA = 35 * D2R, tA = (big ? 11 : 10.5) * D2R, inL = big ? 71 : 62, tabL = 7;
  // vol de référence : le même sauteur que le joueur, impulsion moyenne, position tenue
  const base = { K, HS, big, inA, tA, inL, tabL, yAt: () => -1e9, slope: () => 0, sAt: x => x };
  const hl = inrun(base), jr = new Jumper(base, hl); jr.ph = 'inrun'; const zr = () => .5; zr.gauss = () => 0;
  const px = [0], py = [0]; let v = 0, tt = 0;
  while (tt < 14) { const o = { crouch: true, jump: false, pitch: 0, roll: 0 }; if (jr.ph === 'inrun' && jr.s > hl.inLen - 1.9) o.jump = true; if (jr.ph === 'air') { const opt = jr.t < .45 ? .25 : .52; o.pitch = Math.max(-1, Math.min(1, (opt - jr.pitch) * 2.4 - jr.pv * .9)); } jr.step(1 / 120, o, { head: 0, gust: 0, side: 0 }, zr); tt += 1 / 120; if (jr.ph === 'air') { if (!v) v = jr.v0; px.push(jr.x); py.push(jr.y); if (jr.x > K * 1.6) break; } }
  const refY = x => { let i = 1; while (i < px.length - 1 && px[i] < x) i++; const u = (x - px[i - 1]) / Math.max(1e-6, px[i] - px[i - 1]); return py[i - 1] + (py[i] - py[i - 1]) * Math.min(1, Math.max(0, u)); };
  const h0 = big ? 3.1 : 2.6, cm = big ? 3.9 : 3.2;
  const dx = .5, N = Math.ceil((HS * 1.5 + 110) / dx);
  const X = new Float32Array(N), Y = new Float32Array(N), Sd = new Float32Array(N);
  function build(xL) { let s = 0, th = 0; for (let i = 0; i < N; i++) { const x = i * dx; X[i] = x; if (x <= xL) { const f = x / xL; Y[i] = refY(x) - (h0 + (cm - h0) * Math.sin(Math.PI * f)) * (1 - f ** 4); } else { if (!th) th = Math.atan2(Y[i - 2] - Y[i - 1], dx); const xe = (HS - K) * 1.4 + 70; const a = th * (1 - smooth(xL, xL + xe, x)); Y[i] = Y[i - 1] - Math.tan(a) * dx; } if (i) s += Math.hypot(dx, Y[i] - Y[i - 1]); Sd[i] = s; } }
  let lo = K * .55, hi = K * 1.05; for (let it = 0; it < 30; it++) { const m = (lo + hi) / 2; build(m); const i = Math.round(m / dx); if (Sd[i] < K) lo = m; else hi = m; } build((lo + hi) / 2);
  const xK = (lo + hi) / 2;
  const yAt = x => { const f = Math.min(N - 1.001, Math.max(0, x / dx)), i = f | 0, u = f - i; return Y[i] + (Y[i + 1] - Y[i]) * u; };
  const sAt = x => { const f = Math.min(N - 1.001, Math.max(0, x / dx)), i = f | 0, u = f - i; return Sd[i] + (Sd[i + 1] - Sd[i]) * u; };
  const xAtS = s0 => { let l = 0, h = N - 1; while (h - l > 1) { const m = (l + h) >> 1; if (Sd[m] < s0) l = m; else h = m; } return X[l] + (s0 - Sd[l]) / Math.max(1e-6, Sd[h] - Sd[l]) * dx; };
  const slope = x => (yAt(x + .5) - yAt(x - .5));
  return { K, HS, big, X, Y, N, dx, yAt, sAt, xAtS, slope, inA, tA, inL, tabL, xK, v0: v, mPerPt: big ? 1.8 : 2, kPts: 60, windF: big ? 8.4 : 7 };
}
export const FL = { cl: .0058, cd: .0036 };
function smooth(a, b, t) { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); }

// points d'un saut simulé (IA)
export function aiJump(a, H, rng, wind, diffK = 0) {
  const sk = Math.min(1, Math.max(0, a.skill + diffK));
  const d = H.K + (sk - .45) * H.K * .16 + rng.gauss() * H.K * .045 + wind * 1.6;
  const dist = Math.round(Math.min(H.HS * 1.06, Math.max(H.K * .7, d)) * 2) / 2;
  const fall = rng() < .015 + (dist > H.HS ? .08 : 0);
  const judges = Array.from({ length: 5 }, () => Math.round(Math.min(20, Math.max(13, (fall ? 10.5 : 17.2 + sk * 1.6) + rng.gauss() * .45)) * 2) / 2);
  return scoreJump(H, dist, judges, wind);
}
export function scoreJump(H, dist, judges, wind) {
  const js = judges.slice().sort((a, b) => a - b), style = js[1] + js[2] + js[3];
  const dp = H.kPts + (dist - H.K) * H.mPerPt;
  const wp = wind > 0 ? -wind * H.windF : -wind * H.windF * 1.21;
  return { dist, judges, style, dp, wp: Math.round(wp * 10) / 10, pts: Math.max(0, Math.round((dp + style + wp) * 10) / 10) };
}

// ---------------------------------------------------------------- scène du tremplin
export function inrun(H) {
  // rampe droite, courbe de raccordement, table : intégrée puis recalée pour finir au nez (0,0)
  const inLen = H.inL + H.tabL, ds = .25, n = Math.ceil(inLen / ds) + 1, X = new Float32Array(n), Y = new Float32Array(n), A = new Float32Array(n);
  let x = 0, y = 0; const tr0 = H.inL - 14, tr1 = H.inL + 2;
  for (let i = 0; i < n; i++) { const s = i * ds; const a = s < tr0 ? H.inA : s < tr1 ? H.inA + (H.tA - H.inA) * smooth(tr0, tr1, s) : H.tA; X[i] = x; Y[i] = y; A[i] = -a; x += Math.cos(a) * ds; y -= Math.sin(a) * ds; }
  const ex = X[n - 1], ey = Y[n - 1]; for (let i = 0; i < n; i++) { X[i] -= ex; Y[i] -= ey; }
  const inPos = s => { const f = Math.min(n - 1.001, Math.max(0, s / ds)), i = f | 0, u = f - i; return [X[i] + (X[i + 1] - X[i]) * u, Y[i] + (Y[i + 1] - Y[i]) * u, A[i] + (A[i + 1] - A[i]) * u]; };
  const top = new T.Vector3(X[0], Y[0], 0);
  return { inPos, top, inLen: (n - 1) * ds };
}
export function buildHill(C, H, W) {
  const { U } = C;
  const g = new T.Group(); W.add(g);
  const { inPos, top, inLen } = inrun(H);
  // structure de l'élan (poutres + rampe + rails)
  const B = new C.Builder(); const steps = 60; let prev = null;
  for (let i = 0; i <= steps; i++) { const s = i / steps * inLen; const [x, y, a] = inPos(s); if (prev) { const mx = (x + prev[0]) / 2, my = (y + prev[1]) / 2, L = Math.hypot(x - prev[0], y - prev[1]); B.box(L + .05, .25, 3.6, 0xdfe7ee, mx, my - .12, 0, 0, 0, Math.atan2(y - prev[1], x - prev[0])); B.box(L + .05, .7, .12, 0x2a3138, mx, my + .25, 1.85, 0, 0, Math.atan2(y - prev[1], x - prev[0])); B.box(L + .05, .7, .12, 0x2a3138, mx, my + .25, -1.85, 0, 0, Math.atan2(y - prev[1], x - prev[0])); } prev = [x, y];
    if (i % 6 === 0 && y > 2) { B.box(.5, y + 30, .5, 0x56616c, x, (y - 30) / 2, 1.6); B.box(.5, y + 30, .5, 0x56616c, x, (y - 30) / 2, -1.6); B.box(.3, .3, 3.4, 0x56616c, x, y * .5, 0); } }
  // traces glacées dans l'élan
  const tex = C.ctex(64, 64, (c, w, h) => { c.fillStyle = '#e8eef3'; c.fillRect(0, 0, w, h); c.fillStyle = '#9fb3c4'; c.fillRect(18, 0, 6, h); c.fillRect(40, 0, 6, h); }, 'inrun', true);
  // tour de départ
  B.box(7, .3, 5, 0x56616c, top.x - 4.2, top.y - .25, 0); B.box(4, 3, 3.5, 0x1b2129, top.x - 4.5, top.y + 1.2, 4.6); B.box(4.4, .25, 3.9, 0x0a0e12, top.x - 4.5, top.y + 2.8, 4.6); B.cyl(.03, .03, 3.4, 0xc9d3db, top.x + .35, top.y + .55, 0, Math.PI / 2, 0, 0, 8); for (const sd of [-1, 1]) B.box(.25, 18, .25, 0x56616c, top.x - 4.2, top.y - 9.3, sd * 2);
  // tour des juges
  const sm = B.mesh(C.vcMat({ roughness: .6 })); sm.castShadow = true; sm.receiveShadow = true; g.add(sm);
  const ramp = []; for (let i = 0; i <= 80; i++) { const [x, y] = inPos(i / 80 * inLen); ramp.push([x, y]); }
  { const P = new Float32Array(ramp.length * 6), UV = new Float32Array(ramp.length * 4), idx = []; ramp.forEach(([x, y], i) => { P.set([x, y + .02, 1.6, x, y + .02, -1.6], i * 6); UV.set([0, i * .5, 1, i * .5], i * 4); if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }); const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setAttribute('uv', new T.BufferAttribute(UV, 2)); geo.setIndex(idx); geo.computeVertexNormals(); C.faceUp(geo); g.add(new T.Mesh(geo, new T.MeshStandardMaterial({ map: tex, roughness: .35, side: T.DoubleSide }))); }
  // pente de réception + aire d'arrivée
  const xEnd = H.X[H.N - 1], Wd = 34;
  const terr = C.terrain({ w: xEnd + 900, d: 520, cx: xEnd / 2 + 380, cz: 0, segX: 260, segZ: 80, rep: 10, h: (x, z) => hG(x, z) });
  { const TB = new C.Builder(), tx = H.xK * .55, ty = hG(tx, -58); TB.box(8, 16, 5, 0x2a3138, tx, ty + 6, -58); TB.box(8.4, 2.2, 5.4, 0x8FE3FF, tx, ty + 12, -58); const tm = TB.mesh(C.vcMat({ roughness: .6 })); tm.castShadow = true; g.add(tm); }
  function hG(x, z) { const az = Math.abs(z); let y; if (x > xEnd) y = H.yAt(xEnd) - Math.min(40, (x - xEnd) * .06); else if (x >= 0) y = H.yAt(x); else y = Math.min(-H.Y[0] * 0 - 3 + (x) * -Math.tan(H.inA) * .55, inPos(Math.max(0, inLen + x * 1.2))[1] - 6); if (x >= 0 && x <= xEnd && az < Wd / 2 + 3) y -= .6; if (az > Wd / 2 + 14) y += Math.pow(az - Wd / 2 - 14, 1.25) * .35 + Math.sin(x * .05 + z * .07) * 1.5 * Math.min(1, (az - Wd / 2 - 14) / 20); return y; }
  g.add(terr);
  { // piste de réception fine (0,5 m) avec ses marquages peints : K en rouge, HS en vert, repères bleus tous les 5 m
    const nx = Math.ceil(xEnd / .5) + 1, cols = [-Wd / 2 - 3, -Wd / 2, -Wd / 2 + 1.2, -Wd / 2 + 2.4, -4, 0, 4, Wd / 2 - 2.4, Wd / 2 - 1.2, Wd / 2, Wd / 2 + 3], nc = cols.length;
    const P = new Float32Array(nx * nc * 3), Cc = new Float32Array(nx * nc * 3), idx = []; const c = new T.Color();
    for (let i = 0; i < nx; i++) { const x = i * .5, y = H.yAt(x), sd = H.sAt(x); for (let j = 0; j < nc; j++) { const z = cols[j], edge = Math.abs(z) > Wd / 2 - .1; P.set([x, y + (Math.abs(z) > Wd / 2 + .1 ? .4 : 0), z], (i * nc + j) * 3); const nearL = (d, w) => Math.abs(sd - d) < w; if (nearL(H.K, .45)) c.setRGB(.95, .22, .2); else if (nearL(H.HS, .45)) c.setRGB(.2, .75, .35); else if (Math.abs(z) > Wd / 2 - 3 && !edge && sd > H.K * .5 && sd < H.HS * 1.12 && (sd % 5 < .5 || sd % 5 > 4.75)) c.setRGB(.35, .5, .95); else if (sd < H.K * .45) c.setRGB(.93, .95, .97); else c.setRGB(.98, .99, 1); Cc.set([c.r, c.g, c.b], (i * nc + j) * 3); } }
    for (let i = 0; i < nx - 1; i++) for (let j = 0; j < nc - 1; j++) { const a = i * nc + j, b = a + nc; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setAttribute('color', new T.BufferAttribute(Cc, 3)); geo.setIndex(idx); geo.computeVertexNormals(); C.faceUp(geo);
    const mat = new T.MeshStandardMaterial({ map: C.TEX.groomed(), vertexColors: true, roughness: .8 }); mat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_UV\nvec3 wpT=(modelMatrix*vec4(position,1.)).xyz; vec3 wnT=normalize((modelMatrix*vec4(normal,0.)).xyz); vUv=abs(wnT.y)>.6?wpT.xz/6.:(abs(wnT.x)>abs(wnT.z)?wpT.yz/6.:wpT.yx/6.);\n#endif'); }; C.glint(mat);
    const hm = new T.Mesh(geo, mat); hm.receiveShadow = true; g.add(hm); }
  // panneaux de distance, lignes K et HS
  const lab = (txt, col) => new T.MeshBasicMaterial({ map: C.label(txt, 128, 64, 50, col, '#ffffff') }); const markG = new T.PlaneGeometry(2.2, 1.1);
  for (let d = Math.round(H.K * .6 / 5) * 5; d <= H.HS + 10; d += 5) { const x = H.xAtS(d); const lm = lab(String(d), d === H.K ? '#E3242B' : d === H.HS ? '#1E9E54' : '#14324f'); for (const sd of [-1, 1]) for (const ry of [0, Math.PI]) { const p = new T.Mesh(markG, lm); p.position.set(x, H.yAt(x) + 1, sd * (Wd / 2 + .5) + (ry ? .02 : -.02)); p.rotation.y = ry; g.add(p); } }
  // public et tribunes en bas
  const xb = H.X[H.N - 1] - 40, yb = H.yAt(xb);
  g.add(stands(C, xb + 10, yb, 46, Math.PI, 90, 12, CROWD_COLS, { roof: 0 }));
  g.add(stands(C, xb + 10, yb, -46, 0, 90, 12, CROWD_COLS, { roof: 0 }));
  g.add(C.boards(Array.from({ length: 16 }, (_, i) => { const x = H.xK * .4 + i * 9; return [x, H.yAt(x) + .2, Wd / 2 + .2, Math.PI]; }), { w: 8.6 }));
  g.add(C.boards(Array.from({ length: 16 }, (_, i) => { const x = H.xK * .4 + i * 9; return [x, H.yAt(x) + .2, -Wd / 2 - .2, 0]; }), { w: 8.6, off: 2 }));
  g.add(flagRow(C, Array.from({ length: 12 }, (_, i) => [xb - 20 + i * 6, yb, 46, Math.PI]), CODES));
  const scr = bigScreen(C, 12, 6.5); scr.g.position.set(xb + 52, yb, 0); scr.g.rotation.y = -Math.PI / 2; g.add(scr.g);
  // forêt autour
  { const tp = [], r = U.rng(7); for (let i = 0; i < 1500; i++) { const x = -140 + r() * (xEnd + 300), z = (r() < .5 ? -1 : 1) * (Wd / 2 + 16 + r() * 150); tp.push([x, hG(x, z), z, .9 + r() * 1.3]); } g.add(C.forest(tp)); }
  // manche à air (indicateur de vent)
  const wind = []; for (let i = 0; i < 4; i++) { const x = H.xK * (.3 + i * .25), m = new T.Group(); const pole = new T.Mesh(new T.CylinderGeometry(.05, .05, 5, 6), C.mat(0xc9d3db)); pole.position.y = 2.5; m.add(pole); const sock = new T.Mesh(new T.ConeGeometry(.35, 2, 10, 1, true), C.mat(0xE86A1C, { side: T.DoubleSide })); sock.rotation.z = Math.PI / 2; sock.position.set(1, 4.6, 0); const piv = new T.Group(); piv.position.y = 0; piv.add(sock); m.add(piv); m.position.set(x, H.yAt(x), Wd / 2 + 2.5); g.add(m); wind.push(piv); }
  return { g, inPos, inLen, top, scr, wind, Wd, hG };
}

// ---------------------------------------------------------------- un saut (élan, envol, vol, réception)
export class Jumper {
  constructor(H, hill) { this.H = H; this.hill = hill; this.reset(); }
  reset() { this.ph = 'bar'; this.s = 0; this.v = 0; this.x = 0; this.y = 0; this.vx = 0; this.vy = 0; this.pitch = .5; this.roll = 0; this.pv = 0; this.rv = 0; this.tq = 0; this.dist = 0; this.tele = false; this.teleT = -1; this.style = 0; this.wob = 0; this.land = null; this.fell = false; this.v0 = 0; this.q = 0; this.t = 0; this.bodyA = 0; }
  step(dt, I, wind, rng) {
    const H = this.H, hl = this.hill; this.t += dt;
    if (this.ph === 'bar') return;
    if (this.ph === 'inrun') {
      const [, , a] = hl.inPos(this.s); const sl = -a;
      const acc = G * Math.sin(sl) - .02 * G * Math.cos(sl) - (I.crouch ? .0011 : .0024) * this.v * this.v;
      this.v += acc * dt; this.s += this.v * dt;
      if (I.jump && this.s > hl.inLen - 9) { const before = hl.inLen - this.s; this.q = Math.max(0, 1 - Math.abs(before - .6) / 4.5); this.takeoff(); }
      if (this.s >= hl.inLen) { this.q = .12; this.takeoff(); }
      return;
    }
    if (this.ph === 'air') {
      const v = Math.hypot(this.vx, this.vy), ang = Math.atan2(this.vy, this.vx); // angle de la trajectoire
      // posture : l'angle du corps par rapport à la trajectoire (idéal ≈ 0,5 rad après le début du vol)
      this.tq += (rng() - .5) * 3.2 * dt + (wind.gust || 0) * .3 * dt;
      this.pv += (this.tq + (I.pitch || 0) * 2.2 - this.pv * 2.2) * dt; this.pitch += this.pv * dt; this.tq *= 1 - dt * .5;
      this.rv += ((rng() - .5) * 2.4 + (wind.side || 0) * .5 + (I.roll || 0) * 2.6 - this.roll * 1.2 - this.rv * 2) * dt; this.roll += this.rv * dt;
      const opt = this.t < .45 ? .25 : .52, e = this.pitch - opt;
      this.wob += (Math.abs(e) * .6 + Math.abs(this.roll) * .9) * dt;
      // aérodynamique : portance max autour de l'angle optimal, traînée qui augmente si on se relève
      const vw = v + (wind.head || 0) * .6;
      const cl = FL.cl * Math.max(.15, 1 - (e * e) * 6) * (1 - Math.min(.5, Math.abs(this.roll) * .5));
      const cd = FL.cd + Math.max(0, -e) * .0055 + Math.abs(this.roll) * .002 + Math.max(0, e) * .0015;
      const L = cl * vw * vw, D = cd * vw * vw;
      const ax = -D * Math.cos(ang) - L * Math.sin(ang), ay = -D * Math.sin(ang) + L * Math.cos(ang) - G;
      this.vx += ax * dt; this.vy += ay * dt; this.x += this.vx * dt; this.y += this.vy * dt;
      if (I.tele && this.teleT < 0) this.teleT = this.t;
      if (this.pitch > 1.3 || Math.abs(this.roll) > .95) this.fall('Déséquilibre en vol');
      const gy = H.yAt(this.x);
      if (this.y <= gy) this.touch(gy);
      return;
    }
    if (this.ph === 'out') { const sl = Math.atan(-H.slope(this.x)); const acc = G * Math.sin(sl) - .05 * G - .003 * this.v * this.v - (this.x > H.HS * 1.1 ? 2.5 : 0); this.v = Math.max(0, this.v + acc * dt); this.x += this.v * Math.cos(sl) * dt; this.y = H.yAt(this.x); if (this.v < .3) this.ph = 'stop'; }
  }
  takeoff() { const H = this.H; this.ph = 'air'; this.t = 0; this.v0 = this.v; const imp = 1.4 + 1.6 * this.q; const a = -H.tA; this.vx = this.v * Math.cos(a) - imp * Math.sin(a) * -1 * Math.sin(0) + imp * Math.sin(H.tA); this.vy = this.v * Math.sin(a) + imp * Math.cos(H.tA); this.x = 0; this.y = 0; this.pitch = .1; }
  touch(gy) {
    const H = this.H; this.y = gy; this.dist = Math.round(H.sAt(this.x) * 2) / 2;
    const sl = Math.atan(-H.slope(this.x)), ang = Math.atan2(-this.vy, this.vx), rel = ang - sl; const vn = Math.hypot(this.vx, this.vy) * Math.sin(rel);
    const teleOk = this.teleT > 0 && this.t - this.teleT < .9 && this.t - this.teleT > .08;
    this.land = { vn, teleOk, beyond: this.dist > this.H.HS };
    if (vn > (teleOk ? 6.2 : 5.4) + (this.dist > H.HS * 1.04 ? -1.2 : 0) || this.pitch > 1.1) this.fall('Chute à la réception');
    this.ph = 'out'; this.v = Math.hypot(this.vx, this.vy) * Math.cos(rel) * .9;
  }
  fall(why) { if (this.fell) return; this.fell = true; this.why = why; if (this.ph === 'air') { const gy = this.H.yAt(this.x); this.dist = Math.round(this.H.sAt(this.x) * 2) / 2; } }
  judges(rng) { // notes de style
    let base = 18.6 - this.wob * 1.1 - (this.land && !this.land.teleOk ? 2 : 0) - (this.land && this.land.vn > 4.5 ? 1 : 0) - (this.land && this.land.beyond ? .5 : 0);
    if (this.fell) base = Math.min(base, 9.5);
    return Array.from({ length: 5 }, () => Math.round(Math.min(20, Math.max(7, base + rng.gauss() * .35)) * 2) / 2);
  }
}

// ---------------------------------------------------------------- module
export async function jumpSession(C, E, cfg, opt = {}) {
  const { U } = C, ev = E.ev, rng = U.rng(cfg.seed), W = C.world;
  const H = hillProfile(ev.k || 98, ev.hs || 106);
  const hill = buildHill(C, H, W);
  C.env.shadowBox(36);
  const me = cfg.me;
  const team = !!ev.team;
  const rounds = opt.rounds ?? (team ? 1 : 2);
  const field = (opt.field || cfg.field).slice(0, team ? 0 : 29);
  // équipes : 8 pays, 4 sauteurs
  const teams = team ? (() => { const cs = [me.country]; const pool = CODES.filter(c => c !== me.country).sort((a, b) => (strengthJ(b) - strengthJ(a))); cs.push(...pool.slice(0, 7)); return cs.map((c, i) => ({ country: c, me: i === 0, members: makeField(U.rng(cfg.seed + i * 3), 4, 'nordique', {}).map(m => ({ ...m, country: c, skill: Math.min(1, strengthJ(c) * .6 + m.skill * .45) })), pts: 0 })); })() : null;
  const res = field.map(a => ({ ...a, jumps: [], pts: 0 }));
  const myJ = []; let round = 0, jumpIdx = 0;
  const A = athleteFor(C, { ...me, me: 1 }, 'jump'); W.add(A.root);
  const J = new Jumper(H, hill);
  const fx = spray(C, 300, { trail: cfg.me && cfg.me.look && cfg.me.look.trail });
  let st = 'ready', windNow = 0, windSide = 0, gate = 0, tAfter = 0, lastScore = null;
  const newWind = () => { windNow = Math.round((rng() - .42) * (C.env.cur.wind * 4 + .8) * 10) / 10; windSide = (rng() - .5) * C.env.cur.wind * 2; };
  newWind();
  const inp = { crouch: true, jump: false, pitch: 0, roll: 0, tele: false };
  const camP = new T.Vector3(), camL = new T.Vector3(), focus = new T.Vector3(), tmp = new T.Vector3();
  const controls = [
    { id: 'go', keys: ['Space'], touch: 'r1', label: 'Sauter', help: 'Espace : partir, puis impulsion au bout du tremplin, puis télémark à la réception', big: 1 },
    { id: 'pitch', kind: 'stick', keys: { l: ['ArrowLeft', 'KeyA'], r: ['ArrowRight', 'KeyD'], u: ['ArrowUp', 'KeyW'], d: ['ArrowDown', 'KeyS'] }, touch: 'stick', label: 'Position', help: '↑ ↓ : pencher en avant / en arrière · ← → : équilibre' },
    { id: 'cam', keys: ['KeyC'], label: 'Caméra', help: 'C : caméra' },
  ];
  const stk = { x: 0, y: 0 };
  let camMode = 0;
  const ai = () => { // pilote auto (tests)
    const o = { crouch: true, jump: false, pitch: 0, roll: 0, tele: false };
    if (J.ph === 'bar') o.jump = true;
    if (J.ph === 'inrun' && J.s > hill.inLen - .9) o.jump = true;
    if (J.ph === 'air') { const opt = J.t < .45 ? .25 : .52; o.pitch = U.clamp((opt - J.pitch) * 3 - J.pv * .9, -1, 1); o.roll = U.clamp(-J.roll * 2.5 - J.rv * .8, -1, 1); if (J.y - H.yAt(J.x) < 2.2) o.tele = true; }
    return o;
  };
  const s = {
    controls, focus,
    tutorial: opt.tutorial || { title: 'Saut à ski', steps: ['Appuie sur <b>Espace</b> pour lâcher la barre et descendre l’élan.', 'Au bout du tremplin, appuie sur <b>Espace</b> pile au bord : c’est l’impulsion. Trop tôt ou trop tard, tu perds des mètres.', 'En vol, garde le corps <b>penché à l’angle idéal</b> avec <b>↑ ↓</b> (la zone verte) et corrige l’équilibre avec <b>← →</b>.', 'Juste avant de toucher la neige, appuie sur <b>Espace</b> pour la réception en <b>télémark</b> : sinon les juges te retirent des points.', 'Vent de face : tu voles plus loin mais on te retire des points. Vent de dos : l’inverse.'], tip: 'Le point K (ligne rouge) vaut 60 points. Au-delà du HS (ligne verte), la réception devient dangereuse.' },
    begin() { prepJump(); },
    update(dt) {
      if (cfg.auto) Object.assign(inp, ai());
      else { C.input.stick('pitch', stk); inp.pitch = stk.y; inp.roll = stk.x; inp.jump = C.input.hit('go'); inp.tele = C.input.hit('go') && J.ph === 'air'; inp.crouch = true; }
      if (C.input.hit('cam')) camMode = (camMode + 1) % 2;
      if (st === 'wait') { if (inp.jump) { st = 'jump'; J.ph = 'inrun'; C.audio.sfx.beep(true); } return; }
      if (st !== 'jump') return;
      const wind = { head: windNow + Math.sin(J.t * 2) * .2, gust: Math.sin(J.t * 3.1) * C.env.cur.wind, side: windSide };
      const was = J.ph; J.step(dt, inp, wind, rng);
      if (was === 'inrun' && J.ph === 'air') C.audio.sfx.whoosh(.6);
      if (was === 'air' && J.ph !== 'air') { C.audio.sfx.land(.7); fx.emit(J.x, J.y + .1, 0, J.vx * .3, 1.5, 0, 30, 2); C.camRig.shake = .3; if (!J.fell) C.audio.sfx.cheer(J.dist > H.K ? .6 : .35); else C.audio.sfx.thud(.8); }
      if ((J.ph === 'out' || J.ph === 'stop') && st === 'jump') { tAfter += dt; if (tAfter > .3 && !lastScore) scoreMine(); if (tAfter > 5) nextJump(); }
    },
    frame(rdt) {
      fx.update(rdt);
      // position 3D de l'athlète
      let x, y, a = 0, J2;
      if (J.ph === 'bar' || J.ph === 'inrun') { const p = hill.inPos(J.s); x = p[0]; y = p[1]; a = p[2]; J2 = J.ph === 'bar' ? { py: .55, tor: 1.2, sLx: .4, sRx: .4, sLz: .2, sRz: .2, eL: -.3, eR: -.3, tLx: -1.25, tRx: -1.25, kL: 2, kR: 2 } : { py: .48, tor: 1.45, sLx: .5, sRx: .5, sLz: .15, sRz: .15, eL: -.2, eR: -.2, tLx: -1.45, tRx: -1.45, kL: 2.3, kR: 2.3, hx: .25 }; if (J.ph === 'inrun' && J.s > hill.inLen - 3) Object.assign(J2, { py: .8, tor: .8, tLx: -.6, tRx: -.6, kL: .9, kR: .9 }); }
      else if (J.ph === 'air') { x = J.x; y = J.y; const ang = Math.atan2(J.vy, J.vx); a = ang; J2 = { py: .95, tor: .1, sLx: .35, sRx: .35, sLz: .32, sRz: .32, eL: -.05, eR: -.05, tLx: .05, tRx: .05, tLz: .1, tRz: .1, tLy: -.2, tRy: -.2, kL: .1, kR: .1, aLx: -J.pitch * .9 - .15, aRx: -J.pitch * .9 - .15, aLz: .18, aRz: .18, hx: -.3 }; const near = J.y - H.yAt(J.x); if (J.teleT > 0 || near < 1.5) Object.assign(J2, { py: .82, tor: .3, sLx: -.3, sRx: -.3, sLz: 1.2, sRz: 1.2, tLx: -.55, kL: .7, tRx: .35, kR: 1.3, aLx: 0, aRx: 0, aLz: 0, aRz: 0, tLy: 0, tRy: 0 }); }
      else { x = J.x; y = H.yAt(J.x); a = -Math.atan(-H.slope(J.x)); J2 = J.fell ? { py: .4, bz: 1.3, by: -.3, tor: .8, sLx: -2, kL: 1 } : (J.land && J.land.teleOk && J.ph === 'out' && tAfter < 1.5 ? { py: .75, tor: .3, sLx: -.3, sRx: -.3, sLz: 1.1, sRz: 1.1, tLx: -.55, kL: .7, tRx: .35, kR: 1.35 } : { py: .85, tor: .35, sLx: -.5, sRx: -.5, sLz: .5, sRz: .5, tLx: -.3, tRx: -.3, kL: .5, kR: .5 }); if (J.ph === 'stop' && !J.fell) Object.assign(J2, { py: .95, tor: 0, sLx: -2.8, sRx: -2.8, sLz: .3, sRz: .3 }); }
      C.pose(A, C.J(J2), J.ph === 'air' ? 10 : 14, rdt);
      A.root.position.set(x, y, 0); A.root.rotation.set(0, Math.PI / 2, 0);
      // le corps penche selon la trajectoire (rotation autour de z dans le repère du tremplin)
      A.body.rotation.x = J.ph === 'air' ? Math.max(-.2, -a * .6) + J.pitch * .9 : -a; A.body.rotation.z = J.ph === 'air' ? J.roll : 0;
      if (J.ph !== 'air') A.body.rotation.x = 0;
      A.root.rotation.z = 0; A.root.rotation.x = 0; A.root.rotation.order = 'YXZ'; A.root.rotation.y = Math.PI / 2; A.root.rotateX(-a * (J.ph === 'air' ? 0 : 1));
      C.placeShadow(A, x, J.ph === 'air' ? H.yAt(x) : y, 0, 1.2);
      focus.set(x, y, 0);
      // caméras
      if (J.ph === 'bar' || J.ph === 'inrun') { const sb = J.s - 6.5, pb = hill.inPos(Math.max(0, sb)); let bx = pb[0], by = pb[1]; if (sb < 0) { bx += Math.cos(H.inA) * sb; by -= Math.sin(H.inA) * sb; } camP.set(bx, by + 2.3, .9); const pf = hill.inPos(Math.min(hill.inLen, J.s + 6)); camL.set(pf[0], pf[1] + .4, 0); C.camRig.follow(camP, camL, 8, 10, rdt); C.camRig.fov = 58; }
      else if (J.ph === 'air' && camMode === 1) { camP.set(x - 9, y + 3.2, 0); camL.set(x + 10, y - 3, 0); C.camRig.follow(camP, camL, 7, 9, rdt); C.camRig.fov = 60; }
      else if (J.ph === 'air') { camP.set(x - 4, Math.max(y + 2.5, hill.hG(x - 4, -30) + 2), -30); camL.set(x + 2, y - .6, 0); C.camRig.follow(camP, camL, 5, 10, rdt); C.camRig.fov = 30; }
      else { camP.set(x - 16, Math.max(H.yAt(x) + 6, hill.hG(x - 16, -30) + 2), -30); camL.set(x, H.yAt(x) + 1, 0); C.camRig.follow(camP, camL, 2.5, 6, rdt); C.camRig.fov = 34; }
      hill.wind.forEach((p, i) => { p.rotation.y = windNow > 0 ? Math.PI : 0; p.rotation.z = -Math.min(1.3, Math.abs(windNow) * .5 + Math.sin(C.simT * 3 + i) * .1); });
      s._snd || (s._snd = { w: C.audio.loop('wind'), c: C.audio.loop('crowd') });
      const sp = J.ph === 'air' ? Math.hypot(J.vx, J.vy) : J.v; s._snd.w.set(J.ph === 'air' ? .9 : Math.min(1, sp / 30) * .6, .7 + sp / 40); s._snd.c.set(J.ph === 'out' || J.ph === 'stop' ? .7 : .2, 1);
      C.crowdU.uX.value = J.ph === 'out' || J.ph === 'stop' ? 1 : .35;
      // HUD
      const sp2 = kmh(sp);
      const lineTxt = J.ph === 'air' ? `${Math.round(H.sAt(J.x))} m` : J.ph === 'bar' ? 'Prêt' : (J.ph === 'inrun' ? sp2 + ' km/h' : J.dist.toFixed(1).replace('.', ',') + ' m');
      C.ui.set('#hTL', hudTime(C, `${ev.name}${team ? ' · Sauteur ' + (jumpIdx + 1) + '/4' : ' · Manche ' + (round + 1) + '/' + rounds}`, lineTxt, `K ${H.K} · HS ${H.HS} · Vent ${windNow >= 0 ? 'de face' : 'de dos'} ${Math.abs(windNow).toFixed(1).replace('.', ',')} m/s${J.v0 ? ' · Envol ' + kmh(J.v0) + ' km/h' : ''}`));
      const rows = standings();
      C.ui.set('#hTR', hudList(C, team ? 'Équipes' : 'Classement', rows.slice(0, 6).map((r, i) => ({ pos: i + 1, name: r.name, country: r.country, me: r.me, val: U.pts(r.pts) }))));
      let bot = '';
      if (J.ph === 'air') { const opt = J.t < .45 ? .25 : .52; bot = C.ui.gauge('gp', 'Position du corps', Math.abs(J.pitch - opt) < .12 ? 'parfait' : J.pitch > opt ? 'trop en avant' : 'trop relevé', U.clamp(J.pitch / 1.2, 0, 1), Math.abs(J.pitch - opt) < .12 ? 'var(--green)' : 'var(--gold)', opt / 1.2) + C.ui.gauge('gr', 'Équilibre', '', .5 + J.roll / 2, Math.abs(J.roll) < .2 ? 'var(--green)' : 'var(--red)', .5); if (J.y - H.yAt(J.x) < 3 && J.teleT < 0) C.ui.msg('TÉLÉMARK !', ''); else C.ui.msg(''); }
      else if (J.ph === 'bar') bot = C.ui.keys([['Espace', 'partir']]);
      else if (J.ph === 'inrun') bot = C.ui.keys([['Espace', 'impulsion au bord du tremplin']]) + (J.s > hill.inLen - 18 ? C.ui.gauge('gt', 'Bord du tremplin', Math.max(0, hill.inLen - J.s).toFixed(1).replace('.', ',') + ' m', 1 - (hill.inLen - J.s) / 18, 'var(--ice)', 1 - .6 / 18) : '');
      C.ui.set('#hBot', bot);
      hill.scr.draw([(team ? 'ÉQUIPES' : 'SAUT') + ` · K${H.K}`, ...rows.slice(0, 4).map((r, i) => `${i + 1}. ${r.name}  ${U.pts(r.pts)}`)], rows.slice(0, 4).findIndex(r => r.me) + 1);
    },
    dispose() { if (s._snd) { s._snd.w.stop(); s._snd.c.stop(); } },
  };
  function strengthJ(c) { return ({ NOR: .95, SLO: .95, AUT: .95, GER: .92, POL: .88, JPN: .88, SUI: .78, FIN: .72, CZE: .65, USA: .6, ITA: .62, FRA: .62, CAN: .55 })[c] ?? .45; }
  function standings() {
    if (team) return teams.map(t => ({ name: (COUNTRIES[t.country] || {}).n || t.country, country: t.country, me: t.me, pts: t.pts })).sort((a, b) => b.pts - a.pts);
    const list = res.map(r => ({ name: r.name, country: r.country, pts: r.pts })); list.push({ name: me.name, country: me.country, me: true, pts: myJ.reduce((a, j) => a + j.pts, 0) }); return list.sort((a, b) => b.pts - a.pts);
  }
  function prepJump() {
    J.reset(); st = 'wait'; tAfter = 0; lastScore = null; newWind();
    // les adversaires sautent (résultats simulés) avant le joueur pour cette manche
    if (team) { if (jumpIdx === 0 && round === 0) teams.forEach(t => { if (!t.me) t.pts += t.members.reduce((a, m) => a + aiJump(m, H, rng, (rng() - .4) * 1.2, cfg.diffK).pts, 0); }); }
    else if (!s._did || s._did < round + 1) { s._did = round + 1; res.forEach(r => { const j = aiJump(r, H, rng, (rng() - .4) * 1.4, cfg.diffK); r.jumps.push(j); r.pts += j.pts; }); }
    const p = hill.inPos(0); C.camRig.snap(new T.Vector3(p[0] - Math.cos(H.inA) * 6.5, p[1] + Math.sin(H.inA) * 6.5 + 2.3, .9), new T.Vector3(p[0] + 5, p[1] - 3, 0));
    C.ui.msg(team ? `Sauteur ${jumpIdx + 1} / 4` : `Manche ${round + 1}`, 'Espace pour partir', 2.5);
  }
  function scoreMine() {
    const j = scoreJump(H, J.dist, J.judges(rng), windNow); if (J.fell) j.pts = Math.max(0, j.pts); lastScore = j; myJ.push(j);
    if (team) teams[0].pts += j.pts;
    C.ui.msg(`${J.dist.toFixed(1).replace('.', ',')} m`, `${U.pts(j.pts)} pts · style ${U.pts(j.style, 1)} (${j.judges.map(x => U.pts(x, 1)).join(' · ')})${J.fell ? ' · ' + J.why : ''}`, 4.5);
  }
  function nextJump() {
    if (team) { jumpIdx++; if (jumpIdx < 4) { prepJump(); return; } return endAll(); }
    round++; if (round < rounds) { prepJump(); return; } endAll();
  }
  function endAll() {
    st = 'end';
    if (opt.onEnd) { opt.onEnd({ my: myJ.reduce((a, j) => a + j.pts, 0), field: res, myJumps: myJ }); return; }
    if (team) { C.finish({ kind: 'score', entries: teams.map(t => ({ name: (COUNTRIES[t.country] || {}).n, country: t.country, me: t.me, val: t.pts, disp: U.pts(t.pts) + ' pts' })), note: 'Une manche · 4 sauteurs par équipe' }); return; }
    const ents = res.map(r => ({ name: r.name, country: r.country, val: r.pts, disp: U.pts(r.pts) + ' pts', detail: r.jumps.map(j => j.dist.toFixed(1).replace('.', ',') + ' m').join(' / ') }));
    ents.push({ name: me.name, country: me.country, me: true, val: myJ.reduce((a, j) => a + j.pts, 0), disp: U.pts(myJ.reduce((a, j) => a + j.pts, 0)) + ' pts', detail: myJ.map(j => j.dist.toFixed(1).replace('.', ',') + ' m').join(' / ') });
    C.finish({ kind: 'score', entries: ents, note: `K ${H.K} · HS ${H.HS} · ${rounds} manches` });
  }
  return s;
}
export default { create: jumpSession };
