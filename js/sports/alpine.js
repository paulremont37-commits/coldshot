// Ski alpin : descente, super-G, géant, slalom, combiné
import { spray, stands, arch, bigScreen, flagRow, netAlong, hudTime, hudList, simField, fieldEntries, kmh, athleteFor, CROWD_COLS } from './lib.js';
import { CODES } from '../data.js';
const T = window.THREE;
const G = 9.81;

// ---------------------------------------------------------------- piste (relief en fonction analytique)
export function makeSlope(C, o) {
  const { U } = C, r = o.rng, L = o.L, Wp = o.Wp, RUN = o.run ?? 150, N = Math.ceil(L + RUN + 60) + 2, Z0 = -60;
  const P = new Float32Array(N), XC = new Float32Array(N), SL = new Float32Array(N);
  const ph = [r() * 6, r() * 6, r() * 6, r() * 6];
  let p = 0;
  for (let i = 0; i < N; i++) {
    const z = i + Z0; let s;
    if (z < 0) s = .08 + (z + 60) / 60 * (o.startSlope ?? .4);
    else { s = o.slope * (1 + .32 * Math.sin(z / (o.wl || 170) + ph[0]) + .18 * Math.sin(z / 63 + ph[1])); if (o.steep) for (const [a, b, k] of o.steep) if (z > a && z < b) s *= k; s = U.clamp(s, .1, .68); }
    if (z > L - 50) s = U.lerp(s, .05, U.smooth(L - 50, L, z)); if (z > L + 15) s = U.lerp(.05, -.06, U.smooth(L + 15, L + 70, z));
    SL[i] = s; P[i] = p; p += s;
    const fa = z < 0 ? 0 : U.smooth(0, 80, z) * (1 - U.smooth(L - 120, L, z));
    XC[i] = fa * ((o.curve || 0) * Math.sin(z / (o.cl || 260) + ph[2]) + (o.curve || 0) * .45 * Math.sin(z / 97 + ph[3]));
  }
  const bumps = o.bumps || [];
  const shape = t => t < 0 || t > 1 ? 0 : t < .72 ? (1 - Math.cos(Math.PI * t / .72)) / 2 : (1 + Math.cos(Math.PI * (t - .72) / .28)) / 2;
  const ai = z => { const f = U.clamp(z - Z0, 0, N - 1.001), i = f | 0; return [i, f - i]; };
  const xc = z => { const [i, u] = ai(z); return XC[i] + (XC[i + 1] - XC[i]) * u; };
  const pz = z => { const [i, u] = ai(z); return P[i] + (P[i + 1] - P[i]) * u; };
  const noise = (x, z) => Math.sin(x * .05 + z * .013) * Math.cos(z * .041 - x * .02) + .5 * Math.sin(x * .13 + z * .07);
  const halfW = z => Wp * (z > L - 60 ? U.lerp(1, o.finW || 1.6, U.smooth(L - 60, L, z)) : 1);
  function h(x, z) {
    let y = -pz(z); for (let k = 0; k < bumps.length; k++) { const b = bumps[k]; if (z > b[0] && z < b[0] + b[2]) y += b[1] * shape((z - b[0]) / b[2]); }
    const u = Math.abs(x - xc(z)), w = halfW(z);
    if (u > w) { const e = u - w; y += Math.pow(e, 1.3) * .13 + noise(x, z) * Math.min(1, e / 25) * 2.5; } else y += u * u * .0012;
    return y;
  }
  return { h, xc, pz, L, Wp, halfW, N, Z0, bumps, slopeAt: z => { const [i] = ai(z); return SL[i]; } };
}
export function slopeMesh(C, S, o = {}) {
  const { U } = C; const Wt = o.Wt ?? 170, dz = o.dz ?? 3, z0 = o.z0 ?? -55, z1 = S.L + (o.extra ?? 140);
  const cols = []; for (let i = -1; i <= 1; i += 2) { } // colonnes : serrées sur la piste, larges au-delà
  const us = []; { const w = S.Wp * 1.7; for (let u = -Wt; u <= Wt + .01;) { us.push(u); const a = Math.abs(u); u += a < w ? 2.2 : a < w + 30 ? 5 : 14; } }
  const rows = Math.ceil((z1 - z0) / dz) + 1, nc = us.length;
  const P = new Float32Array(rows * nc * 3), Cc = new Float32Array(rows * nc * 3), idx = [];
  const col = new T.Color();
  for (let j = 0; j < rows; j++) { const z = z0 + j * dz, xc = S.xc(z), w = S.halfW(z); for (let i = 0; i < nc; i++) { const x = xc + us[i], y = S.h(x, z), k = (j * nc + i) * 3; P[k] = x; P[k + 1] = y; P[k + 2] = z; const a = Math.abs(us[i]); if (a < w) { const line = o.line ? o.line(x, z) : 0; col.setRGB(.93 - line * .1, .96 - line * .07, 1); } else col.setRGB(1, 1, 1).lerp(new T.Color(.86, .9, .96), U.clamp((a - w) / 80, 0, .5)); Cc[k] = col.r; Cc[k + 1] = col.g; Cc[k + 2] = col.b; } }
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < nc - 1; i++) { const a = j * nc + i, b = a + nc; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('color', new T.BufferAttribute(Cc, 3)); g.setIndex(idx); g.computeVertexNormals(); C.faceUp(g);
  const m = new T.MeshStandardMaterial({ map: C.TEX.groomed(), vertexColors: true, roughness: .78, metalness: 0 });
  m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_UV\nvec3 wpT=(modelMatrix*vec4(position,1.)).xyz; vec3 wnT=normalize((modelMatrix*vec4(normal,0.)).xyz); vUv=abs(wnT.y)>.6?wpT.xz/9.:(abs(wnT.x)>abs(wnT.z)?wpT.yz/9.:wpT.yx/9.);\n#endif'); };
  C.glint(m); const mesh = new T.Mesh(g, m); mesh.receiveShadow = true; return mesh;
}

// ---------------------------------------------------------------- physique du skieur (aussi utilisée par d'autres sports)
export class Skier {
  constructor(S, x, z, psi = 0) { this.S = S; this.x = x; this.z = z; this.y = S.h(x, z); this.vx = 0; this.vz = 0; this.vy = 0; this.psi = psi; this.air = false; this.airT = 0; this.skid = 0; this.lean = 0; this.fallen = false; this.speed = 0; this.edgeLoad = 0; this.land = 0; this.off = false; }
  step(dt, I, P) { // I: {steer,tuck,brake,absorb,push}  P: {Rc,alat,mu,kT,kU,deep}
    const S = this.S, U = Math.hypot;
    const v = U(this.vx, this.vz);
    if (this.fallen) { const d = Math.max(0, 1 - dt * 1.4); this.vx *= d; this.vz *= d; this.x += this.vx * dt; this.z += this.vz * dt; this.y = S.h(this.x, this.z); this.speed = U(this.vx, this.vz); return; }
    const k = I.tuck ? P.kT : P.kU;
    if (this.air) {
      this.airT += dt; this.vy -= G * dt; const dr = 1 - k * v * dt; this.vx *= dr; this.vz *= dr;
      this.psi += (I.steer || 0) * .6 * dt;
      this.x += this.vx * dt; this.z += this.vz * dt; this.y += this.vy * dt;
      const hg = S.h(this.x, this.z);
      if (this.y <= hg) { // réception
        const e = .5, gx = (S.h(this.x + e, this.z) - S.h(this.x - e, this.z)) / (2 * e), gz = (S.h(this.x, this.z + e) - S.h(this.x, this.z - e)) / (2 * e);
        const vyg = gx * this.vx + gz * this.vz; const imp = vyg - this.vy; // vitesse d'impact perpendiculaire approx.
        this.land = imp; this.y = hg; this.vy = vyg; this.air = false;
        const loss = Math.max(0, imp - 3) * .035 * (I.absorb ? .5 : 1); this.vx *= 1 - loss; this.vz *= 1 - loss;
        const dl = Math.abs(C_wrap(this.psi - Math.atan2(this.vx, this.vz)));
        if (imp > (I.absorb ? 15 : 12.5) || dl > .55 || this.airT > 3.2 && imp > 9) this.crash('Chute à la réception');
        this.airT = 0;
      }
      this.speed = U(this.vx, this.vz); return;
    }
    // au sol
    const e = .4, h0 = this.y, gx = (S.h(this.x + e, this.z) - S.h(this.x - e, this.z)) / (2 * e), gz = (S.h(this.x, this.z + e) - S.h(this.x, this.z - e)) / (2 * e), s2 = gx * gx + gz * gz;
    let ax = -G * gx / (1 + s2), az = -G * gz / (1 + s2);
    const phi = v > .05 ? Math.atan2(this.vx, this.vz) : this.psi;
    const u = this.x - S.xc(this.z), off = Math.abs(u) > S.halfW(this.z) + .5; this.off = off;
    const steer = (I.steer || 0) * (off ? .55 : 1);
    const Rc = P.Rc * (I.tuck ? 1.7 : 1);
    this.psi += steer * (v / Rc + .85 * Math.pow(Math.abs(steer), 3) + (v < 3 ? .9 : 0)) * dt;
    // la vitesse s'aligne sur les skis dans la limite d'adhérence
    let d = C_wrap(this.psi - phi); const grip = P.alat * G * (off ? .45 : 1) * (I.tuck ? .8 : 1);
    const maxR = grip / Math.max(v, 1.5) * dt; let rot = U2clamp(d * 9 * dt, -maxR, maxR); if (v < .5) rot = d;
    const cs = Math.cos(rot), sn = Math.sin(rot); const nvx = this.vx * cs + this.vz * sn, nvz = -this.vx * sn + this.vz * cs; this.vx = nvx; this.vz = nvz;
    d = C_wrap(this.psi - (v > .05 ? Math.atan2(this.vx, this.vz) : this.psi)); this.skid = Math.abs(d);
    if (this.skid > 1.25 && v > 11) this.crash('Faute de carre');
    this.edgeLoad = Math.abs(rot / dt) * v / G; const tl = U2clamp(Math.atan(Math.abs(rot / dt) * v / G) * Math.sign(rot), -1.15, 1.15) * Math.min(1, v / 9); this.lean += (tl - this.lean) * Math.min(1, dt * 14);
    // frottements
    const mu = P.mu + (off ? P.deep || .22 : 0), cosT = 1 / Math.sqrt(1 + s2);
    let dec = mu * G * cosT + k * v * v + G * .95 * Math.sin(Math.min(this.skid, 1.3)) * (v > 2 ? 1 : .3) + (I.brake ? 5.5 : 0);
    if (I.push && v < 9) { ax += Math.sin(this.psi) * 2.8; az += Math.cos(this.psi) * 2.8; }
    this.vx += ax * dt; this.vz += az * dt;
    const v2 = U(this.vx, this.vz); if (v2 > 1e-4) { const nv = Math.max(0, v2 - dec * dt); this.vx *= nv / v2; this.vz *= nv / v2; }
    // filets de sécurité
    const w = S.halfW(this.z) + 2.6;
    if (Math.abs(u) > w) { const sg = Math.sign(u); if (v > 16 && !P.noNets) this.crash('Dans les filets'); this.x = S.xc(this.z) + sg * w; const nx = sg; this.vx -= Math.max(0, this.vx * nx) * nx * 1.2; this.vx *= .7; this.vz *= .85; }
    const px = this.x, pz = this.z;
    this.x += this.vx * dt; this.z += this.vz * dt;
    const hg = S.h(this.x, this.z);
    // décollage : le relief tombe plus vite que la trajectoire balistique
    const vyNow = (hg - h0) / dt, yb = h0 + this.vy * dt - .5 * G * dt * dt;
    if (yb > hg + .025 && this.vy > vyNow + .4) { this.air = true; this.airT = 0; if (I.absorb) this.vy *= .45; this.y = yb; this.vy -= G * dt; }
    else { this.y = hg; this.vy = vyNow; }
    this.speed = U(this.vx, this.vz) * Math.sqrt(1 + (this.vy / Math.max(.1, U(this.vx, this.vz))) ** 2 * .0 + 1) / Math.SQRT2;
    this.speed = U(this.vx, this.vz, this.air ? 0 : this.vy);
  }
  crash(why) { if (this.fallen) return; this.fallen = true; this.why = why; }
}
const C_wrap = a => { while (a > Math.PI) a -= 6.283185; while (a < -Math.PI) a += 6.283185; return a; };
const U2clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// ---------------------------------------------------------------- portes
const DISC = {
  descente: { L: 2150, Wp: 32, slope: .29, curve: 34, cl: 300, gap: [62, 88], off: [2, 8], w: 9, Rc: 52, alat: 1.8, bumps: 4, nets: 1, sg: 1 },
  superg: { L: 1550, Wp: 28, slope: .31, curve: 22, cl: 230, gap: [40, 52], off: [2.5, 6], w: 8, Rc: 44, alat: 2.1, bumps: 2, nets: 1, sg: 1 },
  geant: { L: 880, Wp: 24, slope: .33, curve: 9, cl: 200, gap: [24, 29], off: [2.5, 4.5], w: 6, Rc: 28, alat: 2.5, bumps: 0, nets: 1 },
  slalom: { L: 520, Wp: 19, slope: .36, curve: 4, cl: 150, gap: [9.5, 12], off: [.7, 1.8], w: 4.6, Rc: 13, alat: 2.6, bumps: 0, nets: 0, poles: 1 },
};
export const DISCS = DISC;
export function makeGates(S, D, r, z0, z1) {
  const gates = []; let z = z0 + (D.gap[0] + D.gap[1]) / 2, side = r() < .5 ? 1 : -1, i = 0;
  while (z < z1 - 25) {
    let off = D.off[0] + r() * (D.off[1] - D.off[0]); let gap = D.gap[0] + r() * (D.gap[1] - D.gap[0]);
    // slalom : parfois une « verticale » (portes resserrées dans l'axe)
    if (D.poles && r() < .12 && i > 3) { for (let k = 0; k < 3; k++) { const zz = z + k * 6; const inn = S.xc(zz) + side * .8 * (k % 2 ? 1 : -1); gates.push({ z: zz, inner: inn, outer: inn + (k % 2 ? 1 : -1) * D.w, side: k % 2 ? 1 : -1, c: (i + k) % 2 }); } z += 18 + gap; i += 3; side = -side; continue; }
    const xc = S.xc(z), inner = xc + side * off, outer = inner + side * D.w;
    gates.push({ z, inner, outer, side, c: i % 2 }); side = -side; z += gap; i++;
  }
  return gates;
}
function gateMeshes(C, S, gates, D) {
  const g = new T.Group(), n = gates.length;
  const pg = new T.CylinderGeometry(.025, .025, D.poles ? 1.85 : 2.1, 6); pg.translate(0, D.poles ? .92 : 1.05, 0);
  const red = C.mat(0xE3242B, { roughness: .45 }), blue = C.mat(0x1f55d6, { roughness: .45 });
  const poles = [new T.InstancedMesh(pg, red, n * 2), new T.InstancedMesh(pg, blue, n * 2)]; const cnt = [0, 0], M = new T.Matrix4();
  const panT = [0, 1].map(c => C.ctex(128, 96, (x, w, h) => { x.fillStyle = c ? '#1f55d6' : '#E3242B'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(255,255,255,.9)'; x.font = 'italic 800 30px "Barlow Condensed",sans-serif'; x.textAlign = 'center'; x.fillText('COLDSHOT', w / 2, h / 2 + 10); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, h - 8, w, 8); }, 'panel' + c));
  const panG = new T.PlaneGeometry(1, .78); const panM = panT.map(t => new T.MeshStandardMaterial({ map: t, roughness: .7 }));
  for (const gt of gates) {
    for (const px of [gt.inner, gt.outer]) { if (D.poles && px === gt.outer && gt.vert) continue; const y = S.h(px, gt.z); M.makeTranslation(px, y, gt.z); poles[gt.c].setMatrixAt(cnt[gt.c]++, M); }
    if (!D.poles) { for (const px of [gt.inner, gt.outer]) { const out = px === gt.inner ? -gt.side : gt.side; for (const ry of [0, Math.PI]) { const pm = new T.Mesh(panG, panM[gt.c]); pm.position.set(px + out * .52, S.h(px + out * .5, gt.z) + 1.5, gt.z + (ry ? .012 : -.012)); pm.rotation.y = ry; g.add(pm); } } }
  }
  poles.forEach((p, i) => { p.count = cnt[i]; p.castShadow = true; g.add(p); });
  return g;
}

// trajectoire idéale : spline passant près du piquet intérieur de chaque porte
export function racingLine(S, gs, D) {
  const pts = [[S.xc(gs[0].z - 40), gs[0].z - 40]];
  for (const g of gs) { const sd = Math.sign(g.outer - g.inner); pts.push([g.inner + sd * (D.poles ? .45 : .8), g.z]); }
  const zl = gs[gs.length - 1].z; pts.push([S.xc(zl + 30), zl + 30], [S.xc(S.L + 40), S.L + 40]);
  const n = pts.length;
  const xl = z => { let i = 0; while (i < n - 2 && pts[i + 1][1] < z) i++; const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)]; const t = Math.min(1, Math.max(0, (z - p1[1]) / Math.max(.01, p2[1] - p1[1]))); const t2 = t * t, t3 = t2 * t; return .5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3); };
  const kappa = z => { const e = 1.5, a = xl(z - e), b = xl(z), c = xl(z + e), d1 = (c - a) / (2 * e), d2 = (a - 2 * b + c) / (e * e); return Math.abs(d2) / Math.pow(1 + d1 * d1, 1.5); };
  return { xl, kappa };
}
export function botInput(S, b, gs, g2, D, skill = 1) {
  const line = gs._line || (gs._line = racingLine(S, gs, D));
  const v = Math.hypot(b.vx, b.vz), o = { steer: 0, tuck: false, brake: false, absorb: false, push: v < 7 && b.z < gs[0].z - 8 };
  const Ld = Math.max(3.5, v * (D.poles ? .42 : .55));
  const tz = b.z + Ld, tx = line.xl(tz);
  const des = Math.atan2(tx - b.x, Ld); const err = C_wrap(des - b.psi);
  o.steer = U2clamp(err * 5.5, -1, 1);
  // vitesse maximale dans les virages à venir
  let km = 0; for (let k = 2; k <= 26; k += 4) km = Math.max(km, line.kappa(b.z + v * k * .06));
  const vmax = Math.sqrt(D.alat * 9.81 * .8 * skill / Math.max(km, 1e-4));
  if (v > vmax * 1.04) o.brake = true;
  o.tuck = !!D.sg && km < .006 && Math.abs(err) < .08;
  if (!gs[g2]) { o.tuck = v < 25; o.steer = U2clamp(C_wrap(Math.atan2(S.xc(b.z + 30) - b.x, 30) - b.psi) * 3, -1, 1); }
  return o;
}

// ---------------------------------------------------------------- module
export default {
  async create(C, E, cfg) {
    const { U } = C, ev = E.ev, rng = U.rng(cfg.seed);
    const W = C.world;
    const kind = ev.id; // descente | superg | geant | slalom | combine
    const runs = kind === 'combine' ? [{ d: 'superg', comb: 1 }, { d: 'slalom', comb: 1 }] : Array.from({ length: ev.runs || 1 }, () => ({ d: kind }));
    const D0 = DISC[runs[0].d];
    const Lslope = kind === 'combine' ? 1250 : D0.L;
    const bumps = []; { const nb = kind === 'combine' ? 2 : D0.bumps; for (let i = 0; i < nb; i++) { const z = Lslope * (.15 + .7 * (i + .5) / nb) + (rng() - .5) * 60; bumps.push([z, 1.6 + rng() * 1.6, 22 + rng() * 12]); } }
    const S = makeSlope(C, { rng, L: Lslope, Wp: Math.max(D0.Wp, kind === 'combine' ? 28 : 0), slope: D0.slope, curve: D0.curve, cl: D0.cl, bumps, finW: 1.9, steep: [[Lslope * .3, Lslope * .42, 1.25], [Lslope * .62, Lslope * .7, 1.3]] });
    // ---- décor
    const line = (x, z) => 0;
    W.add(slopeMesh(C, S));
    { const tp = [], r = U.rng(cfg.seed + 5); for (let z = -50; z < S.L + 160; z += 4.5) for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) { const u = S.halfW(z) + 7 + r() * 95 + k * 12; if (r() < .55) { const x = S.xc(z) + sd * u; tp.push([x, S.h(x, z), z, .9 + r() * 1.2]); } } W.add(C.forest(tp, { shadow: false })); }
    if (D0.nets || kind === 'combine') for (const sd of [-1, 1]) { const pts = []; for (let z = 10; z < S.L - 40; z += 6) { const x = S.xc(z) + sd * (S.halfW(z) + 2.6); pts.push([x, S.h(x, z) - .1, z]); } W.add(netAlong(C, pts, 2.6)); }
    // départ
    { const B = new C.Builder(); const y = S.h(0, -16); B.box(8, 3.4, .3, 0x1b2129, 0, y + 1.8, -19); B.box(8.6, .3, 6.6, 0x0a0e12, 0, y + 3.6, -16); for (const sd of [-1, 1]) B.box(.3, 3.4, 6, 0x1b2129, sd * 4, y + 1.8, -16); for (const sd of [-1, 1]) { B.box(.06, .75, .06, 0x8d98a3, sd * 1.05, S.h(sd * 1.05, -.2) + .37, -.2); } B.box(2.1, .03, .03, 0xFF3D2E, 0, S.h(0, -.2) + .45, -.2); const m = B.mesh(); m.castShadow = m.receiveShadow = true; W.add(m); }
    // arrivée : arche, tribunes, écran, drapeaux, panneaux
    const fz = S.L, fxc = S.xc(fz), fy = S.h(fxc, fz);
    const ar = arch(C, S.halfW(fz) * 2 + 2, 6.5); ar.position.set(fxc, fy, fz); W.add(ar);
    const fw = S.halfW(fz + 40);
    for (const sd of [-1, 1]) { const st = stands(C, fxc + sd * (fw + 10), S.h(fxc + sd * (fw + 10), fz + 50), fz + 50, sd > 0 ? -Math.PI / 2 : Math.PI / 2, 60, 9, CROWD_COLS, { roof: 1 }); W.add(st); }
    const scr = bigScreen(C, 9, 5); scr.g.position.set(fxc + fw - 6, S.h(fxc + fw - 6, fz + 105), fz + 105); scr.g.rotation.y = Math.PI + .5; W.add(scr.g);
    W.add(C.boards(Array.from({ length: 14 }, (_, i) => { const z = fz - 60 + i * 9; const x = S.xc(z) - S.halfW(z) - 1.2; return [x, S.h(x, z), z, Math.PI / 2]; }), { w: 8.8 }));
    W.add(C.boards(Array.from({ length: 14 }, (_, i) => { const z = fz - 60 + i * 9; const x = S.xc(z) + S.halfW(z) + 1.2; return [x, S.h(x, z), z, -Math.PI / 2]; }), { w: 8.8, off: 3 }));
    W.add(flagRow(C, Array.from({ length: 10 }, (_, i) => { const x = fxc - fw + 4 + i * fw * .2; return [x, S.h(x, fz + 130), fz + 130, Math.PI]; }), CODES.slice(0, 10)));
    // spectateurs le long des sauts
    { const pts = []; for (const b of bumps) for (const sd of [-1, 1]) for (let i = 0; i < 60; i++) { const z = b[0] - 20 + i * .8, x = S.xc(z) + sd * (S.halfW(z) + 5 + (i % 3) * .8); pts.push([x, S.h(x, z), z, sd > 0 ? -Math.PI / 2 : Math.PI / 2]); } W.add(C.crowd(pts, CROWD_COLS)); }
    C.env.shadowBox(30);
    // ---- athlète du joueur
    const me = cfg.me; const A = athleteFor(C, { ...me, me: 1 }, 'alpine'); W.add(A.root);
    const fx = spray(C, 500, { trail: cfg.me && cfg.me.look && cfg.me.look.trail });
    // ---- état des manches
    const Dk = runs.map(r => DISC[r.d]);
    const field = cfg.field.slice(0, 29);
    const totals = field.map(a => ({ ...a, tot: 0, dnf: false }));
    let ri = 0, gates = null, gatesG = null, sk = null, st = 'ready', t = 0, gi = 0, timer = 0, startZ = 0, splits = [], splitIdx = 0, bestSplits = [], leader = null, myTot = 0, myDnf = false, endT = 0, why = '';
    let runRes = null, botTime = 0, botSplits = [];
    const camP = new T.Vector3(), camL = new T.Vector3(), focus = new T.Vector3();
    const startRun = () => {
      const D = Dk[ri], rr = U.rng(cfg.seed + 100 + ri * 17);
      startZ = runs[ri].comb && runs[ri].d === 'slalom' ? S.L - 470 : 0;
      gates = makeGates(S, D, rr, startZ, S.L);
      if (gatesG) { W.remove(gatesG); C.disposeTree(gatesG); } gatesG = gateMeshes(C, S, gates, D); W.add(gatesG);
      // temps de référence : le robot skie la manche avec la même physique
      const ref = botRun(S, gates, D, startZ); botTime = ref.t; botSplits = ref.splits;
      const base = (ref.ok ? ref.t : (S.L - startZ) / (D.poles ? 11 : D.sg ? 25 : 17)) * .985;
      runRes = simField(field, base, rr, { spread: .075, noise: .01, dnf: D.poles ? .14 : .06, diffK: cfg.diffK });
      runRes.forEach((a, i) => { const T0 = totals[i]; if (a.dnf || T0.dnf) { T0.dnf = true; } else T0.tot += a.val; a.splits = botSplits.map(s => s / botTime * a.val); });
      const alive = runRes.filter(a => !a.dnf).sort((a, b) => a.val - b.val); leader = alive[0];
      sk = new Skier(S, S.xc(startZ), startZ - 1.2, 0); gi = 0; t = 0; splitIdx = 0; splits = []; st = 'ready'; why = '';
      C.camRig.snap(new T.Vector3(sk.x - 2, sk.y + 2.2, sk.z - 7), new T.Vector3(sk.x, sk.y + 1, sk.z + 6));
      C.ui.msg(`${runs.length > 1 ? 'Manche ' + (ri + 1) : ''}`, runs[ri].comb ? (runs[ri].d === 'slalom' ? 'Slalom' : 'Descente') : '', 2);
    };
    const checkpoints = [.25, .5, .75];
    function botRun(S2, gs, D, z0) { const b = new Skier(S2, S2.xc(z0), z0 - 1.2, 0); let tt = 0, g2 = 0; const sp = []; let ci = 0; const L = S2.L; while (tt < 400) { const inp = botInput(S2, b, gs, g2, D); b.step(1 / 60, inp, phys(D)); tt += 1 / 60; while (g2 < gs.length && b.z > gs[g2].z) { const gt = gs[g2]; const lo = Math.min(gt.inner, gt.outer), hi = Math.max(gt.inner, gt.outer); if (b.x < lo - .3 || b.x > hi + .3) return { ok: false, t: tt, splits: sp }; g2++; } if (ci < 3 && b.z > z0 + (L - z0) * checkpoints[ci]) { sp.push(tt); ci++; } if (b.fallen) return { ok: false, t: tt, splits: sp }; if (b.z >= L) return { ok: true, t: tt, splits: sp }; } return { ok: false, t: tt, splits: sp }; }
    const phys = D => ({ Rc: D.Rc, alat: D.alat, mu: .042 + (C.env.id === 'neige' ? .012 : 0), kT: .0012, kU: .0032 });
    const inp = { steer: 0, tuck: false, brake: false, absorb: false, push: false };
    // ---- commandes
    const controls = [
      { id: 'steer', kind: 'stick', axis: 'x', keys: { l: ['ArrowLeft', 'KeyA'], r: ['ArrowRight', 'KeyD'] }, touch: 'stick', label: 'Tourner', help: '← → (ou Q D en AZERTY)' },
      { id: 'tuck', keys: ['ArrowUp', 'KeyW'], touch: 'r1', label: 'Position', help: '↑ ou W : recherche de vitesse (moins de virage)', big: 1 },
      { id: 'brake', keys: ['ArrowDown', 'KeyS'], touch: 'r3', label: 'Déraper', help: '↓ ou S : dérapage pour freiner' },
      { id: 'push', keys: ['Space'], touch: 'r2', label: 'Pousser', help: 'Espace : pousser au départ, absorber avant une bosse' },
    ];
    const stk = { x: 0, y: 0 };
    let shownRun = -1;
    const s = {
      controls, focus,
      tutorial: { title: 'Ski alpin', steps: ['Au départ, appuie plusieurs fois sur <b>Espace</b> pour pousser sur les bâtons.', 'Tourne avec <b>← →</b>. Des petits mouvements gardent les skis en carving ; un gros coup de volant fait déraper et freine.', 'Passe <b>chaque porte</b> entre ses deux piquets, sinon tu es disqualifié.', 'Garde <b>↑</b> enfoncé en ligne droite pour la recherche de vitesse : plus rapide, mais tu tournes moins.', 'Avant une bosse, appuie sur <b>Espace</b> pour absorber et ne pas t’envoler trop loin.'], tip: 'Les temps intermédiaires te comparent au leader : vert si tu es devant.' },
      begin() { startRun(); C.ui.countdown(3).then(() => { if (st === 'ready') { st = 'run'; C.audio.sfx.beep(true); } }); },
      update(dt) {
        C.input.stick('steer', stk);
        if (cfg.auto && sk) Object.assign(inp, botInput(S, sk, gates, gi, Dk[ri]));
        else { inp.steer = -stk.x; inp.tuck = C.input.down('tuck'); inp.brake = C.input.down('brake'); inp.push = C.input.down('push') && sk && sk.z < startZ + 20; inp.absorb = C.input.down('push'); }
        if (!sk) return;
        if (st === 'ready') { sk.y = S.h(sk.x, sk.z); return; }
        if (st === 'run' || st === 'out' || st === 'done') {
          sk.step(dt, st === 'done' ? { steer: 0, brake: true } : inp, phys(Dk[ri]));
          if (st === 'run') {
            t += dt;
            while (gi < gates.length && sk.z > gates[gi].z) { const gt = gates[gi]; const lo = Math.min(gt.inner, gt.outer), hi = Math.max(gt.inner, gt.outer); if (sk.x < lo - .35 || sk.x > hi + .35) { why = 'Porte manquée'; st = 'out'; endT = 0; C.audio.sfx.fail(); C.ui.msg('Porte manquée', 'Disqualifié', 3); break; } else { C.audio.sfx.click(); if (Math.abs(sk.x - gt.inner) < .45) { C.audio.sfx.clack(.4); } } gi++; }
            if (splitIdx < 3 && sk.z > startZ + (S.L - startZ) * checkpoints[splitIdx]) { const ls = leader ? leader.splits[splitIdx] : t; splits.push([t, t - ls]); splitIdx++; C.audio.sfx.ding(); }
            if (sk.fallen && st === 'run') { why = sk.why; st = 'out'; endT = 0; C.audio.sfx.thud(.8); C.ui.msg(sk.why, 'Abandon', 3); }
            if (sk.z >= S.L && st === 'run') { st = 'done'; endT = 0; finishRun(); }
          } else { endT += dt; if (endT > 3.2 && st === 'out') { st = 'end'; finishRun(true); } }
        }
        // particules de neige : carving, dérapage, réception
        const v = sk.speed;
        if (!sk.air && v > 4 && (sk.skid > .12 || Math.abs(sk.lean) > .35 || inp.brake)) { const n = Math.min(6, 1 + sk.skid * 12 + (inp.brake ? 4 : 0)); fx.emit(sk.x, sk.y + .05, sk.z, sk.vx * .3 - Math.cos(sk.psi) * sk.lean * 2, 1.2, sk.vz * .3, n | 0, 1.2); }
        if (sk.land > 5) { fx.emit(sk.x, sk.y + .1, sk.z, sk.vx * .4, 2, sk.vz * .4, 18, 2); C.audio.sfx.land(.5); C.camRig.shake = .25; sk.land = 0; }
      },
      frame(rdt) {
        if (!sk) return; fx.update(rdt);
        const v = sk.speed, tuck = inp.tuck && !sk.fallen, air = sk.air;
        // pose
        const lean = sk.lean;
        let J;
        if (sk.fallen) J = { py: .45, tor: .9, bz: 1.3, by: -.35, tLx: -.9, kL: 1.2, tRx: -.2, kR: .5, sLx: -2, sRx: .4 };
        else if (st === 'ready') J = { py: .9, tor: .45, sLx: -.6, sRx: -.6, eL: -.5, eR: -.5, poL: .7, poR: .7, kL: .25, kR: .25, tLx: -.2, tRx: -.2 };
        else if (inp.push && sk.z < startZ + 20 && v < 9) { const p = (C.simT * 1.6) % 1, q = Math.sin(p * 6.283); J = { py: .82, tor: .85 + q * .25, sLx: -1.6 + q * 1.4, sRx: -1.6 + q * 1.4, eL: -.6, eR: -.6, poL: .9 - q * .5, poR: .9 - q * .5, kL: .5, kR: .5, tLx: -.45, tRx: -.45 }; }
        else if (tuck || air && v > 15) J = { py: .56, pz: -.06, tor: 1.25, tLx: -1.15, tRx: -1.15, kL: 1.8, kR: 1.8, sLx: -1.1, sRx: -1.1, eL: -1.7, eR: -1.7, poL: 1.25, poR: 1.25, sLz: .05, sRz: .05, hx: .2 };
        else { const k = .55 + Math.min(.5, Math.abs(lean) * .5); J = { py: .9 - k * .22, tor: .45 + k * .2, tLx: -.4 - k * .3, tRx: -.4 - k * .3, kL: .6 + k * .45, kR: .6 + k * .45, sLx: -.55, sRx: -.55, eL: -.6, eR: -.6, poL: .55, poR: .55, sLz: .3, sRz: .3, tz: lean * .45, tLz: .04 + Math.max(0, lean) * .25, tRz: .04 + Math.max(0, -lean) * .25 }; if (inp.brake) { J.tor = .3; J.py = .78; } }
        C.pose(A, C.J(J), 14, rdt);
        const vx = sk.vx, vz = sk.vz, hv = Math.hypot(vx, vz);
        const along = (S.h(sk.x + Math.sin(sk.psi) * .8, sk.z + Math.cos(sk.psi) * .8) - S.h(sk.x - Math.sin(sk.psi) * .8, sk.z - Math.cos(sk.psi) * .8)) / 1.6;
        A.root.position.set(sk.x, sk.y, sk.z); A.root.rotation.set(air ? A.root.rotation.x * .95 : -Math.atan(along), sk.psi, sk.fallen ? 0 : -lean * .75 * (air ? .3 : 1));
        C.placeShadow(A, sk.x, S.h(sk.x, sk.z), sk.z, air ? .8 : 1);
        // caméra de poursuite
        const dir = hv > 1 ? Math.atan2(vx, vz) : sk.psi; const back = 6.2 + Math.min(3, v * .06), up = 2.1 + Math.min(1.5, v * .03);
        if (st === 'end' || st === 'done' && endT > 1.2) { const fxp = S.xc(S.L + 60); camP.set(fxp + 18, S.h(fxp, S.L + 40) + 6, S.L + 40); camL.set(sk.x, sk.y + 1, sk.z); C.camRig.follow(camP, camL, 2, 4, rdt); }
        else { camP.set(sk.x - Math.sin(dir) * back, sk.y + up, sk.z - Math.cos(dir) * back); const gy = S.h(camP.x, camP.z) + 1.2; if (camP.y < gy) camP.y = gy; camL.set(sk.x + Math.sin(dir) * 6, sk.y + .9 - (sk.air ? 0 : 1.2), sk.z + Math.cos(dir) * 6); C.camRig.follow(camP, camL, 7, 9, rdt); }
        C.camRig.fov = 58 + Math.min(24, v * .45);
        focus.set(sk.x, sk.y, sk.z);
        // son
        s._snd || (s._snd = { g: C.audio.loop('glide'), w: C.audio.loop('wind') });
        s._snd.g.set(sk.air || sk.fallen ? 0 : Math.min(1, v / 25) * (.4 + sk.skid * 1.5), .8 + v / 40); s._snd.w.set(Math.min(1, v / 35) * .9, .6 + v / 50);
        C.crowdU.uX.value = Math.max(.2, 1 - Math.abs(sk.z - S.L) / 250);
        // HUD
        const cur = st === 'ready' ? 0 : t, sp = splits[splits.length - 1];
        C.ui.set('#hTL', hudTime(C, `${E.ev.name}${runs.length > 1 ? ' · Manche ' + (ri + 1) : ''}`, U.fmt(cur, 2), `${kmh(v)} km/h · Porte ${Math.min(gi + 1, gates.length)}/${gates.length}${sk.air ? ' · EN L’AIR' : ''}`, sp && st === 'run' && t - sp[0] < 4 ? [sp[1] <= 0, U.gap(sp[1])] : null));
        const rows = runs.length > 1 && ri > 0 ? totals.filter(a => !a.dnf).sort((a, b) => a.tot - b.tot).slice(0, 5).map((a, i) => ({ pos: i + 1, name: a.name, country: a.country, val: U.fmt(a.tot) })) : runRes.filter(a => !a.dnf).sort((a, b) => a.val - b.val).slice(0, 5).map((a, i) => ({ pos: i + 1, name: a.name, country: a.country, val: U.fmt(a.val) }));
        C.ui.set('#hTR', hudList(C, ri > 0 ? 'Cumul' : 'Classement', rows));
        C.ui.set('#hBot', st === 'run' && t < 6 ? C.ui.keys([['←+→', 'tourner'], ['↑', 'position'], ['↓', 'dérapage'], ['Espace', 'pousser / absorber']]) : '');
        scr.draw([E.ev.name.toUpperCase(), ...rows.slice(0, 4).map(r => `${r.pos}. ${r.name}   ${r.val}`)], 0);
      },
      dispose() { if (s._snd) { s._snd.g.stop(); s._snd.w.stop(); } },
    };
    function finishRun(dnf) {
      const myT = t;
      if (dnf) { myDnf = true; } else { myTot += myT; const pl = runRes.filter(a => !a.dnf && a.val < myT).length + 1; const gap = leader ? myT - leader.val : 0; C.ui.msg(U.fmt(myT, 2), `${pl}${pl === 1 ? 'er' : 'e'} de la manche · ${leader ? U.gap(gap) : ''}`, 4); C.audio.sfx[pl <= 3 ? 'cheer' : 'horn'](.5); }
      setTimeout(() => {
        if (ri < runs.length - 1 && !myDnf) { ri++; startRun(); C.ui.countdown(3).then(() => { if (st === 'ready') st = 'run'; }); }
        else end();
      }, dnf ? 600 : 3600);
    }
    function end() {
      const ents = totals.map(a => ({ ...a, val: a.dnf ? Infinity : a.tot, dnf: a.dnf, dnfTxt: 'Abandon' }));
      const meE = { name: me.name, country: me.country, me: true, val: myDnf ? Infinity : myTot, dnf: myDnf, dnfTxt: why || 'Abandon' };
      const out = fieldEntries(C, [...ents, meE]);
      C.finish({ kind: 'time', entries: out, note: runs.length > 1 ? runs.length + ' manches cumulées' : '' });
    }
    return s;
  },
};
