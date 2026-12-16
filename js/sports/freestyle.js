// Freestyle : halfpipe, slopestyle, big air (snowboard et ski) et sauts acrobatiques (aerials)
import { stands, bigScreen, flagRow, hudTime, hudList, fieldEntries, kmh, athleteFor, spray, CROWD_COLS } from './lib.js';
import { CODES } from '../data.js';
const T = window.THREE, G = 9.81, D2R = Math.PI / 180;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const wrapA = a => { while (a > Math.PI) a -= 6.283185; while (a < -Math.PI) a += 6.283185; return a; };

// ---------------------------------------------------------------- figures et notes
const SPIN_N = d => d < 90 ? '' : d < 270 ? '180' : d < 450 ? '360' : d < 630 ? '540' : d < 810 ? '720' : d < 990 ? '900' : d < 1170 ? '1080' : d < 1350 ? '1260' : d < 1530 ? '1440' : '1620';
const GRABS = ['Indy', 'Mute', 'Melon', 'Tail', 'Nose', 'Japan', 'Stalefish'];
export function trickName(t, board) {
  const sp = SPIN_N(Math.abs(t.spin) * 180 / Math.PI + 20), fl = Math.round(Math.abs(t.flip) / (2 * Math.PI));
  let n = ''; if (fl && sp) n = (t.spin * (board ? 1 : 1) > 0 ? 'Frontside ' : 'Backside ') + (fl === 1 ? 'Cork ' : fl === 2 ? 'Double Cork ' : 'Triple Cork ') + sp; else if (fl) n = (fl === 1 ? '' : fl === 2 ? 'Double ' : 'Triple ') + (t.flip > 0 ? 'Front flip' : 'Backflip'); else if (sp) n = (t.spin > 0 ? 'Frontside ' : 'Backside ') + sp; else n = t.grab ? 'Straight air' : 'Saut droit';
  if (t.grab > .25) n += ' ' + GRABS[t.grabType % GRABS.length]; return n;
}
function trickPts(t) { const sp = Math.abs(t.spin) / Math.PI, fl = Math.round(Math.abs(t.flip) / (2 * Math.PI)); return sp * 6 + fl * 13 + fl * sp * 1.2 + Math.min(1.3, t.grab) * 7 + Math.max(0, t.amp) * 1.6 + 3; }

// ---------------------------------------------------------------- rotation en vol (commune à tous les sauts)
class Air {
  constructor() { this.reset(); }
  reset() { this.spin = 0; this.flip = 0; this.ws = 0; this.wf = 0; this.grab = 0; this.grabType = 0; this.t = 0; this.amp = 0; }
  step(dt, I, rate = 1) { this.t += dt; const ts = (I.spin || 0) * 7.2 * rate, tf = (I.flip || 0) * 6.2 * rate; this.ws += (ts - this.ws) * Math.min(1, dt * 6); this.wf += (tf - this.wf) * Math.min(1, dt * 5); if (!I.spin) this.ws *= 1 - dt * 1.5; if (!I.flip) this.wf *= 1 - dt * 1.3; this.spin += this.ws * dt; this.flip += this.wf * dt; if (I.grab) { if (this.grab === 0) this.grabType = Math.floor(Math.random() * GRABS.length); this.grab += dt; } }
  landing(allowSwitch = true) { // 0 = propre, 1 = limite, 2 = chute
    const s = Math.abs(wrapA(this.spin * (allowSwitch ? 2 : 1))) / (allowSwitch ? 2 : 1), f = Math.abs(wrapA(this.flip));
    const rot = Math.abs(this.ws) + Math.abs(this.wf);
    if (s > 50 * D2R || f > 55 * D2R) return 2; if (s > 25 * D2R || f > 28 * D2R || rot > 4) return 1; return 0;
  }
}

// ---------------------------------------------------------------- module
export default {
  async create(C, E, cfg) {
    const { U } = C, ev = E.ev, rng = U.rng(cfg.seed), W = C.world, board = !!ev.board, kind = ev.fs;
    const me = cfg.me;
    const A = athleteFor(C, { ...me, me: 1 }, board ? 'board' : 'alpine'); W.add(A.root);
    if (!board) { A.aL.hand.visible = A.aR.hand.visible = kind !== 'aerials'; }
    const fx = spray(C, 400, { trail: cfg.me && cfg.me.look && cfg.me.look.trail });
    const field = cfg.field.slice(0, 11);
    const runsN = kind === 'bigair' ? 3 : 2;
    // scores des adversaires
    const sim = a => { const sk = clamp(a.skill + cfg.diffK, 0, 1); const runs = Array.from({ length: runsN }, () => rng() < .16 - sk * .08 ? 15 + rng() * 25 : clamp(52 + sk * 40 + rng.gauss() * 5.5, 20, 99)); const v = kind === 'bigair' ? runs.sort((a, b) => b - a).slice(0, 2).reduce((a, b) => a + b, 0) : kind === 'aerials' ? Math.max(...runs) * 1.32 : Math.max(...runs); return { ...a, runs, val: Math.round(v * 100) / 100 }; };
    const res = field.map(sim);
    const myRuns = [];
    const air = new Air();
    const inp = { spin: 0, flip: 0, grab: false, pump: false, act: false, steer: 0 };
    const stk = { x: 0, y: 0 };
    const focus = new T.Vector3(), camP = new T.Vector3(), camL = new T.Vector3();
    let run = 0, st = 'ready', runPts = 0, tricks = [], used = {}, endT = 0, msgT = 0;
    const venue = kind === 'halfpipe' ? halfpipe() : kicker(kind);
    function scoreTrick(t, land) {
      const key = SPIN_N(Math.abs(t.spin) * 180 / Math.PI + 20) + '/' + Math.round(Math.abs(t.flip) / 6.283) + (t.spin > 0 ? 'f' : 'b');
      const rep = used[key] = (used[key] || 0) + 1;
      let p = trickPts(t) * (land === 0 ? 1 : .62) * (rep > 1 ? Math.pow(.6, rep - 1) : 1);
      runPts += p; tricks.push({ n: trickName(t, board), p, land });
      C.ui.msg(trickName(t, board), land === 0 ? 'Réception propre' : 'Réception limite', 2.2); C.audio.sfx[land === 0 ? 'cheer' : 'land'](land === 0 ? .45 : .5);
    }
    const runScore = () => Math.round(Math.min(99, 100 * (1 - Math.exp(-runPts / (kind === 'halfpipe' ? 160 : kind === 'slope' ? 120 : kind === 'aerials' ? 26 : 34)))) * 100) / 100;
    function endRun(fell) {
      st = 'between'; endT = 0;
      let sc = runScore(); if (fell) sc = Math.min(sc, 12 + runPts * .2);
      if (kind === 'aerials') sc = Math.round(sc * 1.32 * 100) / 100;
      myRuns.push(sc);
      C.ui.msg(U.pts(sc, 2), fell ? 'Chute' : tricks.map(t => t.n).slice(-3).join(' · '), 4);
    }
    function nextRun() { run++; if (run >= runsN) return finish(); runPts = 0; tricks = []; used = {}; venue.reset(); air.reset(); st = 'ready'; C.ui.msg(`${kind === 'bigair' || kind === 'aerials' ? 'Saut' : 'Run'} ${run + 1}`, 'Espace pour partir', 2.5); }
    function finish() {
      st = 'end';
      const my = kind === 'bigair' ? myRuns.slice().sort((a, b) => b - a).slice(0, 2).reduce((a, b) => a + b, 0) : Math.max(...myRuns);
      const ents = res.map(a => ({ name: a.name, country: a.country, val: a.val, disp: U.pts(a.val, 2), detail: a.runs.map(r => U.pts(r, 1)).join(' / ') }));
      ents.push({ name: me.name, country: me.country, me: true, val: Math.round(my * 100) / 100, disp: U.pts(my, 2), detail: myRuns.map(r => U.pts(r, 1)).join(' / ') });
      C.finish({ kind: 'score', entries: ents, note: kind === 'bigair' ? 'Les deux meilleurs sauts comptent' : 'La meilleure manche compte' });
    }
    // ---------------------------------------------------------------- HALFPIPE
    function halfpipe() {
      const alpha = 17 * D2R, ge = G * Math.cos(alpha), Lp = 180, Wf = 15, R = 6.7, vert = .35, qT = Wf / 2 + Math.PI * R / 2, qTop = qT + vert;
      const _qY = new T.Quaternion(), _qW = new T.Quaternion(), _ay = new T.Vector3(0, 1, 0), _az = new T.Vector3(0, 0, 1);
      const cs = q => { const a = Math.abs(q), s = Math.sign(q) || 1; if (a <= Wf / 2) return [q, 0, 0]; if (a <= qT) { const th = (a - Wf / 2) / R; return [s * (Wf / 2 + R * Math.sin(th)), R * (1 - Math.cos(th)), th * s]; } return [s * (Wf / 2 + R), R + (a - qT), s * Math.PI / 2]; };
      const yOf = z => -z * Math.tan(alpha);
      // maillage
      const E = Wf / 2 + R + 32, sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, taper = z => 1 - sm(Lp + 4, Lp + 38, z);
      const Qh = []; for (let q = 0; q <= qTop + .01; q += .7) Qh.push(q); if (Qh[Qh.length - 1] < qTop) Qh.push(qTop); [1, 2.5, 5, 9, 14, 20, 26, 32].forEach(d => Qh.push(qTop + d));
      const Q = [...Qh.slice(1).map(q => -q).reverse(), ...Qh];
      const Z0 = -60, rows = Math.ceil((Lp + 40 - Z0) / 2) + 1, nc = Q.length, P = new Float32Array(rows * nc * 3), Cc = new Float32Array(rows * nc * 3), idx = [], cc = new T.Color(), cW = new T.Color(0xffffff), cB = new T.Color(0xd2e0ee), cF = new T.Color(0xeef3f8);
      for (let j = 0; j < rows; j++) { const z = Z0 + j * 2, f = taper(z); for (let i = 0; i < nc; i++) { const q = Q[i], a = Math.abs(q); let x, h, th = 0; if (a > qTop) { const sg = Math.sign(q); x = sg * (Wf / 2 + R + (a - qTop)); h = R + vert; } else[x, h, th] = cs(q); P.set([x, yOf(z) + h * f, z], (j * nc + i) * 3); cc.copy(a > qTop ? cW : a <= Wf / 2 ? cF : cB.clone().lerp(cW, 1 - Math.abs(Math.sin(th)) * .9)); Cc.set([cc.r, cc.g, cc.b], (j * nc + i) * 3); } }
      for (let j = 0; j < rows - 1; j++) for (let i = 0; i < nc - 1; i++) { const a = j * nc + i, b = a + nc; idx.push(a, a + 1, b, a + 1, b + 1, b); }
      const UV = new Float32Array(rows * nc * 2); for (let j = 0; j < rows; j++) for (let i = 0; i < nc; i++) { UV[(j * nc + i) * 2] = Q[i] / 6; UV[(j * nc + i) * 2 + 1] = (Z0 + j * 2) / 6; }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('color', new T.BufferAttribute(Cc, 3)); g.setAttribute('uv', new T.BufferAttribute(UV, 2)); g.setIndex(idx); g.computeVertexNormals(); C.faceUp(g);
      const m = new T.MeshStandardMaterial({ map: C.TEX.groomed(), roughness: .7, vertexColors: true });
      C.glint(m); const pipe = new T.Mesh(g, m); pipe.receiveShadow = true; W.add(pipe);
      { const B = new C.Builder(), Lc = Lp + 4 + 60, zc = (Lp + 4 - 60) / 2; for (const sd of [-1, 1]) { B.box(.14, .05, Lc / Math.cos(alpha), 0x1f55d6, sd * (Wf / 2 + R + .07), yOf(zc) + R + vert + .03, zc, alpha); B.box(.06, .03, Lc / Math.cos(alpha), 0xE3242B, sd * (Wf / 2 + R + .5), yOf(zc) + R + vert + .02, zc, alpha); } W.add(B.mesh()); }
      // terrain autour, tribunes, panneaux
      { const sp = E / 8, nX = 88; W.add(C.terrain({ w: sp * nX, d: 640, cz: Lp / 2 - 20, segX: nX, segZ: 110, rep: 14, h: (x, z) => { const a = Math.abs(x), zc = Math.max(Z0, Math.min(Lp + 40, z)), f = taper(zc), out = Math.max(0, a - E) * .12;
        if (z > Lp + 38) return yOf(zc) - .2 + Math.max(0, a - Wf / 2 - 3) * .22 * (1 - f) + (R + vert) * f + out - (z - Lp - 40 > 0 ? (z - Lp - 40) * .04 : 0);
        if (z < Z0 + 1) return yOf(zc) + R + vert + out - .1;
        return a < E - .01 ? yOf(zc) - 40 : yOf(zc) + (R + vert) * f + out; } })); }
      for (const sd of [-1, 1]) { W.add(C.boards(Array.from({ length: 18 }, (_, i) => { const z = 5 + i * 9.5; return [sd * (Wf / 2 + R + 1.7), yOf(z) + R + vert, z, sd > 0 ? -Math.PI / 2 : Math.PI / 2]; }), { w: 9.2, h: .7, off: sd > 0 ? 0 : 3 })); const pts = []; for (let z = 10; z < Lp; z += .7) for (let r = 0; r < 3; r++) if (rng() < .7) { const x = sd * (Wf / 2 + R + 3.2 + r * .9); pts.push([x, yOf(z) + R + vert + r * .25, z, sd > 0 ? -Math.PI / 2 : Math.PI / 2]); } W.add(C.crowd(pts, CROWD_COLS)); }
      W.add(stands(C, 0, yOf(Lp + 40) + 0, Lp + 55, Math.PI, 60, 10, CROWD_COLS, { roof: 1 }));
      const scr = bigScreen(C, 10, 5.6); scr.g.position.set(24, yOf(Lp + 20) + 1, Lp + 30); scr.g.rotation.y = Math.PI + .6; W.add(scr.g);
      { const tp = []; for (let i = 0; i < 900; i++) { const x = (rng() < .5 ? -1 : 1) * (Wf / 2 + R + 14 + rng() * 200), z = -60 + rng() * (Lp + 200); const ax = Math.abs(x); if (ax < E + 4 && z > -60) continue; tp.push([x, yOf(Math.max(Z0, Math.min(Lp + 40, z))) + R + vert + Math.max(0, ax - E) * .12, z, .9 + rng() * 1.2]); } W.add(C.forest(tp)); }
      C.env.shadowBox(26);
      // état du rider
      const r = { q: 0, dq: 0, z: 0, vz: 0, airT: 0, inAir: false, y: 0, vy: 0, side: 1, hits: 0, fell: false, pumpOk: 0 };
      const reset = () => Object.assign(r, { q: -Wf / 2 - 2, dq: 11.5, z: -6, vz: 3, inAir: false, y: 0, vy: 0, hits: 0, fell: false, crashT: 0, tgt: 1 });
      reset();
      const step = dt => {
        if (st !== 'run') return;
        if (r.fell) { r.crashT += dt; r.vz *= 1 - dt * 2; r.z += r.vz * dt; if (r.crashT > 2.2) endRun(true); return; }
        // le long du halfpipe
        r.vz += (G * Math.sin(alpha) - .05 * G * Math.cos(alpha) - .012 * r.vz * r.vz) * dt; r.vz = clamp(r.vz, 0, 6.8); r.z += r.vz * dt;
        if (r.inAir) {
          r.vy -= ge * dt; r.y += r.vy * dt; air.step(dt, inp, 1);
          air.amp = Math.max(air.amp, r.y);
          if (r.y <= 0) { // retour dans la courbe
            r.inAir = false; r.y = 0; const land = air.landing(true); r.q = r.side * qTop; r.dq = r.vy * r.side; // on redescend
            if (land === 2) { r.fell = true; C.audio.sfx.thud(.8); C.ui.msg('Chute', '', 2); }
            else { scoreTrick({ spin: air.spin, flip: air.flip, grab: air.grab, grabType: air.grabType, amp: air.amp }, land); if (land === 1) r.dq *= .85; }
            fx.emit(cs(r.q)[0], yOf(r.z) + cs(r.q)[1], r.z, 0, 1, 0, 16, 1.5); air.reset();
          }
          return;
        }
        // dans la section : pendule le long du profil
        const [, , th] = cs(r.q); let acc = -ge * Math.sin(Math.abs(th)) * Math.sign(r.q);
        if (Math.abs(r.q) < 1) acc += -r.q * .2;
        acc -= .035 * ge * Math.sign(r.dq) + .006 * r.dq * Math.abs(r.dq);
        // pomper : appuyer dans la courbe en montant donne de la vitesse
        r.pumpOk = Math.abs(th) > .25 && Math.abs(th) < 1.45 && r.q * r.dq > 0;
        if (inp.pump && r.pumpOk) acc += 5.2 * Math.sign(r.dq);
        // traverser vers l'autre mur
        if (Math.abs(r.q) < Wf / 2 && r.dq * r.tgt < 10) r.dq += r.tgt * 3 * dt;
        r.dq += acc * dt; r.q += r.dq * dt;
        if (Math.abs(r.q) >= qTop && r.q * r.dq > 0) { r.inAir = true; r.side = Math.sign(r.q); r.tgt = -r.side; r.vy = Math.abs(r.dq); r.y = 0; r.hits++; air.reset(); C.audio.sfx.whoosh(.4); }
        if (r.z > Lp - 6) endRun(false);
      };
      const pos = new T.Vector3();
      const world = () => { let x, h; if (r.inAir) { x = r.side * (Wf / 2 + R - .75); h = R + vert + r.y; } else [x, h] = cs(r.q); pos.set(x, yOf(r.z) + h, r.z); return pos; };
      return {
        reset, step, world, r, scr,
        speed: () => Math.hypot(r.vz, r.inAir ? r.vy : r.dq),
        pose(dt) {
          const p = world(); const [, , th] = r.inAir ? [0, 0, r.side * Math.PI / 2] : cs(r.q);
          A.root.position.copy(p);
          // orientation : face au mur, inclinée selon la courbe
          const dir = r.inAir ? 0 : Math.atan2(r.dq, r.vz);
          A.root.rotation.set(0, 0, 0); A.root.rotation.order = 'YXZ';
          if (r.inAir) { A.root.rotation.y = r.side > 0 ? Math.PI / 2 : -Math.PI / 2; venue.wallTh = 0; }
          else { _qY.setFromAxisAngle(_ay, dir); _qW.setFromAxisAngle(_az, th); A.root.quaternion.copy(_qW).multiply(_qY); venue.wallTh = th; }
          return p;
        },
        cam(dt, p) { camP.set(p.x * .45, Math.max(yOf(r.z - 8) + 5, p.y + 2.5), r.z - 8); camL.set(p.x * .7, p.y + .5, r.z + 2); C.camRig.follow(camP, camL, 4, 7, dt); C.camRig.fov = 62; },
        get done() { return r.z > Lp - 6; },
        hint: () => r.inAir ? [['←+→', 'rotation'], ['↑+↓', 'flip'], ['Maj', 'grab']] : [['↓', 'pomper dans la courbe']],
        get air() { return r.inAir; }, get fell() { return r.fell; },
        auto() { const o = { spin: 0, flip: 0, grab: false, pump: false }; if (!r.inAir) { o.pump = r.pumpOk; return o; } const tTop = r.vy > 0 ? r.vy / ge : 0, tLeft = (r.vy + Math.sqrt(Math.max(0, r.vy * r.vy + 2 * ge * r.y))) / ge; const want = Math.floor(Math.max(0, tLeft - .35) * 7.2 / Math.PI) * Math.PI; o.spin = Math.abs(air.spin) < want - .1 ? 1 : 0; if (!o.spin) { const rem = wrapA(air.spin * 2) / 2; if (Math.abs(rem) > .05) o.spin = -Math.sign(rem) * .4; } o.grab = air.t > .15 && tLeft > .4; return o; },
      };
    }
    // ---------------------------------------------------------------- KICKERS (big air, slopestyle, aerials)
    function kicker(k) {
      // profil 2D le long de z : liste de segments [z0, z1, fonction y(z)]
      const feats = []; let z = 0, y = 0; const prof = [];
      const lineTo = (L, ang) => { const z0 = z, y0 = y, a = ang * D2R; prof.push([z0, z0 + L, zz => y0 - Math.tan(a) * (zz - z0), -a]); z += L; y -= Math.tan(a) * L; };
      const arcUp = (L, a0, a1) => { const z0 = z, y0 = y, n = 20; let yy = y0; const tbl = [[z0, y0]]; for (let i = 1; i <= n; i++) { const t = i / n, a = (a0 + (a1 - a0) * t) * D2R; yy -= Math.tan(a) * L / n; tbl.push([z0 + L * t, yy]); } prof.push([z0, z0 + L, zz => { const f = (zz - z0) / L * n, i = Math.min(n - 1, Math.max(0, f | 0)), u = f - i; return tbl[i][1] + (tbl[i + 1][1] - tbl[i][1]) * u; }, null]); z += L; y = yy; };
      const yAt0 = zz => { if (zz < prof[0][0]) return prof[0][2](zz); for (const s of prof) if (zz >= s[0] && zz < s[1]) return s[2](zz); const l = prof[prof.length - 1]; return l[2](Math.min(zz, l[1])); };
      const speedTo = zEnd => { let zz = -12, v = 5; const dt = 1 / 120; let n = 0; while (zz < zEnd && n++ < 20000) { const sl = Math.atan(-(yAt0(zz + .25) - yAt0(zz - .25)) / .5); v = Math.max(0, v + (G * Math.sin(sl) - .045 * G * Math.cos(sl) - .0035 * v * v) * dt); if (v < .05) break; zz += v * Math.cos(sl) * dt; } return v; };
      // un tremplin dont la réception suit la trajectoire d'un saut à la vitesse prévue
      const kick = (inL, inA, rampL, lip, h, landA, landL) => {
        lineTo(inL, inA); arcUp(rampL, inA, -lip); const lipZ = z, lipY = y; feats.push({ t: 'kick', lipZ, lipY, lip });
        const vn = speedTo(lipZ) * (k === 'aerials' ? 1 : .97), a = lip * D2R, vz = vn * Math.cos(a), vy = vn * Math.sin(a), la = landA * D2R;
        const ts = (vy + vz * Math.tan(la)) / G, Zs = lipZ + vz * ts, Ys = lipY + vy * ts - G * ts * ts / 2;
        const deckY = lipY - h, Zk = Math.max(lipZ + 2, Zs - (deckY - Ys) / Math.tan(la) - 0);
        prof.push([lipZ, Zk, zz => deckY - (zz - lipZ) * .03, 0]); z = Zk; y = deckY - (Zk - lipZ) * .03;
        const z0 = z, y0 = y; const L2 = Math.max(landL, Zs - Zk + landL * .6); prof.push([z0, z0 + L2, zz => y0 - Math.tan(la) * (zz - z0), -la]); z += L2; y -= Math.tan(la) * L2;
        lineTo(12, landA * .5); lineTo(10, landA * .2);
      };
      const rail = (L, ang) => { const z0 = z, y0 = y; lineTo(L, ang); feats.push({ t: 'rail', z0: z0 + 2, z1: z0 + L - 2, y0: y0, ang, h: .9 }); lineTo(6, ang); };
      if (k === 'bigair') { lineTo(30, 14); kick(22, 32, 12, 30, 3.5, 36, 26); lineTo(50, 8); lineTo(50, -2); }
      else if (k === 'aerials') { lineTo(26, 12); lineTo(30, 22); kick(4, 22, 8, 68, 3.5, 37, 22); lineTo(50, 8); lineTo(50, -2); }
      else { lineTo(24, 16); rail(18, 16); lineTo(12, 18); rail(22, 18); lineTo(14, 18); kick(10, 18, 8, 24, 1.4, 30, 14); lineTo(8, 14); kick(10, 18, 9, 26, 1.7, 32, 16); lineTo(8, 14); kick(12, 20, 10, 28, 2.2, 34, 18); lineTo(40, 10); lineTo(50, -2); }
      const Lc = z;
      const yAt = yAt0;
      const slope = zz => (yAt(zz + .25) - yAt(zz - .25)) / .5;
      // maillage
      // la fin de la piste et le terrain tombent sur les mêmes lignes (pas de 6 m) : aucune zone de surfaces superposées
      const zEnd = -20 + 6 * Math.ceil((Lc + 40) / 6);
      const Wd = k === 'aerials' ? 26 : 22, B = new C.Builder(), nz = zEnd + 21, nx = 13;
      const P = new Float32Array(nz * nx * 3), idx = []; for (let j = 0; j < nz; j++) { const zz = -20 + j; const yy = yAt(zz); for (let i = 0; i < nx; i++) { const x = (i / (nx - 1) - .5) * Wd; P.set([x, yy, zz], (j * nx + i) * 3); } }
      for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + nx; idx.push(a, a + 1, b, a + 1, b + 1, b); }
      const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.BufferAttribute(P, 3)); gg.setIndex(idx); gg.computeVertexNormals(); C.faceUp(gg);
      const mm = new T.MeshStandardMaterial({ map: C.TEX.groomed(), roughness: .75 }); mm.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_UV\nvec3 wpT=(modelMatrix*vec4(position,1.)).xyz; vec3 wnT=normalize((modelMatrix*vec4(normal,0.)).xyz); vUv=abs(wnT.y)>.6?wpT.xz/7.:(abs(wnT.x)>abs(wnT.z)?wpT.yz/7.:wpT.yx/7.);\n#endif'); };
      C.glint(mm); const surf = new T.Mesh(gg, mm); surf.receiveShadow = true; W.add(surf);
      // flancs des sauts (murs de neige sous les tremplins), rails
      for (const f of feats) { if (f.t === 'kick') { const lz = f.lipZ; B.box(Wd * .5, Math.max(.5, f.lipY - yAt(lz + 1) + .2), 1.2, 0xdce6ee, 0, (f.lipY + yAt(lz + 1)) / 2, lz + .5); B.box(Wd * .5 + .1, .08, .4, 0x1f55d6, 0, f.lipY + .02, lz - .2, f.lip * D2R); } else { const L = f.z1 - f.z0, a = -f.ang * D2R; const mz = (f.z0 + f.z1) / 2, my = yAt(mz) + f.h; B.box(.06, .08, L, 0xc9d3db, 0, my, mz, -a); for (let q = 0; q <= 3; q++) { const zz = f.z0 + q / 3 * L; B.box(.08, f.h, .08, 0x2a3138, 0, yAt(zz) + f.h / 2, zz); } } }
      if (B.parts.length) { const fm = B.mesh(C.vcMat({ roughness: .4, metalness: .3 })); fm.castShadow = true; fm.receiveShadow = true; W.add(fm); }
      // épaulements de neige continus de part et d'autre de la piste (même résolution que la piste), puis terrain lointain lissé
      const E = 40, Z0 = -60, YS = new Float32Array(Math.ceil(Lc + 140)); { const raw = Array.from({ length: YS.length }, (_, q) => yAt(clamp(Z0 + q, -20, zEnd))); for (let q = 0; q < YS.length; q++) { let sum = 0, n = 0; for (let d = -14; d <= 14; d++) { const v = raw[q + d]; if (v !== undefined) { sum += v; n++; } } YS[q] = sum / n; } }
      const ys = zz => { const f = clamp(zz - Z0, 0, YS.length - 1.001), q = f | 0, u = f - q; return YS[q] + (YS[q + 1] - YS[q]) * u; };
      const sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
      const Fh = (x, zz) => { const a = Math.abs(x), zc = clamp(zz, -20, zEnd), b = sm(Wd / 2, Wd / 2 + 22, a); return yAt(zc) * (1 - b) + ys(zc) * b + Math.max(0, a - Wd / 2) * .16 + (zz > zEnd ? -(zz - zEnd) * .04 : 0); };
      { const offs = [0, .6, 1.6, 3, 5, 7.5, 10.5, 14, 18, 22.5, E - Wd / 2], nz2 = nz, mmS = new T.MeshStandardMaterial({ map: C.TEX.snow(), roughness: .86, envMapIntensity: .45 }); mmS.onBeforeCompile = mm.onBeforeCompile; mmS.customProgramCacheKey = mm.customProgramCacheKey;
        for (const sd of [-1, 1]) { const P2 = new Float32Array(nz2 * offs.length * 3), id2 = []; for (let j = 0; j < nz2; j++) { const zz = -20 + j; offs.forEach((o, i2) => { const x = sd * (Wd / 2 + o); P2.set([x, o === 0 ? yAt(zz) : Fh(x, zz), zz], (j * offs.length + i2) * 3); }); }
          for (let j = 0; j < nz2 - 1; j++) for (let i2 = 0; i2 < offs.length - 1; i2++) { const a = j * offs.length + i2, b = a + offs.length; if (sd > 0) id2.push(a, a + 1, b, a + 1, b + 1, b); else id2.push(a, b, a + 1, a + 1, b, b + 1); }
          const g2 = new T.BufferGeometry(); g2.setAttribute('position', new T.BufferAttribute(P2, 3)); g2.setIndex(id2); g2.computeVertexNormals(); C.faceUp(g2); const sh = new T.Mesh(g2, mmS); sh.receiveShadow = true; W.add(sh); } }
      { const tS = Math.ceil((Lc + 420) / 6); W.add(C.terrain({ w: 440, d: tS * 6, cz: -200 + tS * 3, segX: 110, segZ: tS, rep: 14, h: (x, zz) => Fh(x, zz) - (Math.abs(x) < E - .01 && zz > -19.99 && zz < zEnd - .01 ? 1.2 : 0) })); }
      for (const sd of [-1, 1]) { const pts = []; for (let zz = 0; zz < Lc; zz += .7) for (let r2 = 0; r2 < 3; r2++) if (rng() < .5) { const x = sd * (Wd / 2 + 4 + r2 * .9); pts.push([x, Fh(x, zz), zz, sd > 0 ? -Math.PI / 2 : Math.PI / 2]); } W.add(C.crowd(pts, CROWD_COLS)); W.add(C.boards(Array.from({ length: Math.floor(Lc / 10) }, (_, i) => { const zz = 4 + i * 10; return [sd * (Wd / 2 + 2.2), Fh(sd * (Wd / 2 + 2.2), zz) - .05, zz, sd > 0 ? -Math.PI / 2 : Math.PI / 2]; }), { w: 9.6, off: sd > 0 ? 0 : 2 })); }
      W.add(stands(C, 0, yAt(Lc) - .5, Lc + 30, Math.PI, 70, 12, CROWD_COLS, { roof: 1 }));
      W.add(flagRow(C, Array.from({ length: 10 }, (_, i) => [-28 + i * 6, yAt(Lc) - .5, Lc + 18, Math.PI]), CODES));
      const scr = bigScreen(C, 10, 5.6); scr.g.position.set(30, yAt(Lc) - 1, Lc + 10); scr.g.rotation.y = Math.PI + .7; W.add(scr.g);
      { const tp = []; for (let i = 0; i < 700; i++) { const x = (rng() < .5 ? -1 : 1) * (Wd / 2 + 16 + rng() * 180), zz = -50 + rng() * (Lc + 200); tp.push([x, Fh(x, zz), zz, .9 + rng() * 1.2]); } W.add(C.forest(tp)); }
      C.env.shadowBox(26);
      const r = { z: 0, y: 0, v: 0, vz: 0, vy: 0, inAir: false, fell: false, grind: null, bal: 0, bv: 0, crashT: 0, lipZ: 0 };
      const reset = () => { Object.assign(r, { z: -12, y: yAt(-12), v: 0, vz: 0, vy: 0, inAir: false, fell: false, grind: null, bal: 0, bv: 0, crashT: 0, gpts: 0 }); };
      reset();
      const step = dt => {
        if (st !== 'run') return;
        if (r.fell) { r.crashT += dt; r.v *= 1 - dt * 2; r.z += r.v * dt; r.y = yAt(r.z); if (r.crashT > 2) endRun(true); return; }
        if (r.inAir) {
          r.vy -= G * dt; const dr = 1 - .0025 * Math.hypot(r.vz, r.vy) * dt; r.vz *= dr; r.vy *= dr; r.z += r.vz * dt; r.y += r.vy * dt; air.step(dt, inp, k === 'aerials' ? .85 : 1);
          air.amp = Math.max(air.amp, r.y - r.lipY);
          const gy = yAt(r.z);
          if (r.y <= gy) { // réception
            r.inAir = false; r.y = gy; const sl = Math.atan(slope(r.z)), ang = Math.atan2(r.vy, r.vz); const vn = Math.hypot(r.vz, r.vy) * Math.sin(sl - ang);
            let land = air.landing(k !== 'aerials'); r.ll = { vn: +vn.toFixed(1), l0: land, sp: +(air.spin * 57.3).toFixed(0), fl: +(air.flip * 57.3).toFixed(0), z: +r.z.toFixed(1) }; const lim = k === 'aerials' ? 17.5 : 11.5; if (vn > lim) land = 2; else if (vn > lim * .8 && land === 0) land = 1;
            fx.emit(0, gy + .1, r.z, 0, 2, r.vz * .3, 26, 2); C.camRig.shake = .25;
            if (land === 2) { r.fell = true; r.v = Math.hypot(r.vz, r.vy) * .5; C.audio.sfx.thud(.8); C.ui.msg('Chute', '', 2); }
            else { r.v = Math.hypot(r.vz, r.vy) * Math.cos(sl - ang) * (land ? .85 : .95); scoreTrick({ spin: air.spin, flip: air.flip, grab: air.grab, grabType: air.grabType, amp: air.amp }, land); C.audio.sfx.land(.6); }
            air.reset();
          }
          return;
        }
        if (r.grind) { // sur un rail : équilibre
          const f = r.grind; r.bv += ((rng() - .5) * 5 + (inp.steer || 0) * 6.5 - r.bal * 1.2 - r.bv * 1.6) * dt; r.bal += r.bv * dt; r.gT += dt;
          const a = f.ang * D2R; r.v += (G * Math.sin(a) - .03 * G) * dt; r.z += r.v * Math.cos(a) * dt; r.y = yAt(r.z) + f.h;
          if (Math.abs(r.bal) > 1) { r.grind = null; r.fell = true; C.audio.sfx.thud(.6); C.ui.msg('Chute du rail', '', 2); return; }
          if (r.z >= f.z1) { r.grind = null; const p = 6 + r.gT * 9 * (1 - Math.abs(r.bal) * .4); runPts += p; tricks.push({ n: (board ? 'Boardslide' : '50-50') + ' sur le rail', p, land: 0 }); C.ui.msg(board ? 'Boardslide' : 'Rail 50-50', '+' + Math.round(p), 1.6); C.audio.sfx.cheer(.3); r.inAir = true; r.vz = r.v; r.vy = 1.5; air.reset(); r.lipY = r.y; }
          return;
        }
        const sl = Math.atan(-slope(r.z)); const push = inp.act && r.z < 4 && r.v < 7 ? 3 : 0;
        r.v += (G * Math.sin(sl) - .045 * G * Math.cos(sl) - .0035 * r.v * r.v + push - (inp.brake ? 4 : 0)) * dt; r.v = Math.max(0, r.v);
        const prevZ = r.z; r.z += r.v * Math.cos(sl) * dt; r.y = yAt(r.z);
        for (const f of feats) {
          if (f.t === 'kick' && prevZ < f.lipZ && r.z >= f.lipZ) { r.inAir = true; const a = f.lip * D2R; r.vz = r.v * Math.cos(a); r.vy = r.v * Math.sin(a) + (inp.act ? 1.2 : 0); r.y = f.lipY; r.lipY = f.lipY; air.reset(); C.audio.sfx.whoosh(.5); }
          if (f.t === 'rail' && prevZ < f.z0 && r.z >= f.z0) { if (inp.act || inp.actRecent) { r.grind = f; r.bal = (rng() - .5) * .3; r.bv = 0; r.gT = 0; r.y = yAt(r.z) + f.h; C.audio.sfx.clack(.4); } }
        }
        if (r.z > Lc - 30 && !r.inAir) endRun(false);
      };
      const pos = new T.Vector3();
      return {
        reset, step, r, scr,
        speed: () => r.inAir ? Math.hypot(r.vz, r.vy) : r.v,
        world() { pos.set(0, r.y, r.z); return pos; },
        pose() { pos.set(0, r.y, r.z); A.root.position.copy(pos); A.root.rotation.set(r.inAir ? 0 : -Math.atan(slope(r.z)) * -1 * 0 + Math.atan(-slope(r.z)) * 1, 0, 0); A.root.rotation.order = 'YXZ'; if (r.grind) A.root.rotation.z = r.bal * .5; return pos; },
        cam(dt, p) { if (r.inAir && (k === 'bigair' || k === 'aerials')) { camP.set(-22, p.y + 1, p.z - 4); camL.set(0, p.y, p.z + 2); C.camRig.follow(camP, camL, 4, 8, dt); C.camRig.fov = 40; } else { camP.set(-3.2, Math.max(p.y + 3.2, yAt(p.z - 9) + 2.4), p.z - 9); camL.set(0, p.y + .6, p.z + 6); C.camRig.follow(camP, camL, 5, 8, dt); C.camRig.fov = 60; } },
        get done() { return r.z > Lc - 30; },
        hint: () => r.grind ? [['←+→', 'équilibre sur le rail']] : r.inAir ? [['←+→', 'rotation'], ['↑+↓', 'flip'], ['Maj', 'grab']] : [['Espace', feats.some(f => f.t === 'rail' && f.z0 > r.z && f.z0 - r.z < 6) ? 'monter sur le rail' : 'pousser / pop']],
        get air() { return r.inAir; }, get fell() { return r.fell; },
        auto() { const o = { spin: 0, flip: 0, grab: false, act: false, steer: 0 }; if (r.grind) { o.steer = clamp(-r.bal * 2 - r.bv * .6, -1, 1); return o; } if (!r.inAir) { o.act = r.z < 4 || feats.some(f => f.t === 'rail' && f.z0 > r.z && f.z0 - r.z < 1.2); return o; } const g = G; const gy = yAt(r.z + r.vz * .5); const disc = r.vy * r.vy + 2 * g * Math.max(0, r.y - gy); const tLeft = (r.vy + Math.sqrt(disc)) / g; const want = Math.floor(Math.max(0, tLeft - .45) * 7.2 / Math.PI) * Math.PI * (k === 'aerials' ? .5 : 1); if (k === 'aerials') { const wf = Math.floor(Math.max(0, tLeft - .5) * 6.2 * .85 / 6.283) * 6.283; o.flip = Math.abs(air.flip) < wf - .1 ? -1 : 0; if (!o.flip && Math.abs(wrapA(air.flip)) > .06) o.flip = -Math.sign(wrapA(air.flip)) * -.3 * -1; o.spin = Math.abs(air.spin) < want - .1 && air.t > .3 ? 1 : 0; } else { o.spin = Math.abs(air.spin) < want - .1 ? 1 : 0; } if (!o.spin) { const rem = wrapA(air.spin * 2) / 2; if (Math.abs(rem) > .05) o.spin = -Math.sign(rem) * .4; } o.grab = air.t > .2 && tLeft > .5; return o; },
      };
    }
    // ---------------------------------------------------------------- session
    const controls = [
      { id: 'mv', kind: 'stick', keys: { l: ['ArrowLeft', 'KeyA'], r: ['ArrowRight', 'KeyD'], u: ['ArrowUp', 'KeyW'], d: ['ArrowDown', 'KeyS'] }, touch: 'stick', label: 'Figures', help: '← → rotation · ↑ ↓ flip (en l’air) · ↓ pomper (halfpipe)' },
      { id: 'act', keys: ['Space'], touch: 'r1', label: kind === 'halfpipe' ? 'Pomper' : 'Pop', help: 'Espace : partir, pop au bord du saut, monter sur un rail', big: 1 },
      { id: 'grab', keys: ['ShiftLeft', 'ShiftRight', 'KeyG'], touch: 'r2', label: 'Grab', help: 'Maj : attraper la planche / les skis en l’air' },
    ];
    let actT = 0;
    const s = {
      controls, focus, dbg: () => ({ st, run, runPts, tricks: tricks.map(t => t.n), ll: venue.r && venue.r.ll, r: venue.r && { z: venue.r.z, y: venue.r.y, q: venue.r.q, dq: venue.r.dq, v: venue.r.v, vz: venue.r.vz, air: venue.r.inAir, fell: venue.r.fell } }),
      tutorial: { title: E.sp.name + ' · ' + ev.name, steps: [kind === 'halfpipe' ? 'Le rider va d’un mur à l’autre tout seul. Appuie sur <b>↓</b> (ou Espace) quand tu remontes la courbe pour <b>pomper</b> et monter plus haut.' : kind === 'slope' ? 'Appuie sur <b>Espace</b> juste avant un <b>rail</b> pour monter dessus, puis garde l’équilibre avec <b>← →</b>.' : 'Prends de la vitesse dans l’élan. <b>Espace</b> au bord du tremplin donne un « pop » qui fait monter plus haut.', 'En l’air : <b>← →</b> pour tourner (180, 360, 540…), <b>↑ ↓</b> pour les flips, <b>Maj</b> pour un grab.', 'Arrête de tourner à temps : tu dois retomber <b>dans l’axe</b> (ou en switch), sinon c’est la chute.', 'Varie les figures : répéter la même figure rapporte de moins en moins.'], tip: 'Les juges notent la difficulté, l’amplitude, la propreté des réceptions et la variété.' },
      begin() { C.ui.msg(kind === 'bigair' || kind === 'aerials' ? 'Saut 1' : 'Run 1', 'Espace pour partir', 2.5); },
      update(dt) {
        C.input.stick('mv', stk);
        if (cfg.auto) Object.assign(inp, venue.auto(), { act: st === 'ready' ? true : venue.auto().act });
        else { inp.spin = stk.x; inp.flip = -stk.y; inp.steer = stk.x; inp.grab = C.input.down('grab'); inp.act = C.input.hit('act'); inp.pump = C.input.down('act') || stk.y < -.5; inp.brake = false; }
        if (inp.act) actT = .25; else actT -= dt; inp.actRecent = actT > 0;
        if (st === 'ready') { if (inp.act || cfg.auto) { st = 'run'; C.audio.sfx.beep(true); } return; }
        if (st === 'between') { endT += dt; if (endT > 4.5) nextRun(); return; }
        if (st !== 'run') return;
        venue.step(dt);
      },
      frame(rdt) {
        fx.update(rdt);
        const p = venue.pose(rdt); focus.copy(p);
        // pose et rotations de figure
        let J;
        if (venue.fell) J = { py: .45, tor: .8, bz: 1.3, by: -.35, tLx: -.9, kL: 1.2, sLx: -2 };
        else if (venue.air) { const gb = air.grab > 0; J = board ? { py: gb ? .62 : .78, tor: gb ? .7 : .25, tLz: .2, tRz: .2, tLx: gb ? -1 : -.4, tRx: gb ? -1 : -.4, kL: gb ? 1.8 : .8, kR: gb ? 1.8 : .8, sLx: gb ? -.3 : -.6, sRx: gb ? .3 : -.6, sLz: gb ? .2 : 1.1, sRz: gb ? .2 : 1.1, eL: gb ? -1.4 : -.3, eR: -.3 } : { py: gb ? .62 : .8, tor: gb ? .6 : .2, tLx: gb ? -1.2 : -.5, tRx: gb ? -1.2 : -.5, kL: gb ? 1.9 : .8, kR: gb ? 1.9 : .8, sLx: gb ? -.5 : -.9, sRx: gb ? -.5 : -.9, sLz: .5, sRz: .5, eL: gb ? -1.3 : -.4, eR: gb ? -1.3 : -.4 }; }
        else if (venue.r && venue.r.grind) J = board ? { py: .8, tor: .2, tLz: .2, tRz: .2, tLx: -.4, tRx: -.4, kL: .7, kR: .7, sLz: 1.3, sRz: 1.3, tz: venue.r.bal * .5 } : { py: .82, tor: .25, tLx: -.4, tRx: -.4, kL: .6, kR: .6, sLz: 1.2, sRz: 1.2 };
        else J = board ? { py: .78, tor: .3, tLz: .2, tRz: .2, tLx: -.4, tRx: -.4, kL: .8, kR: .8, sLx: -.4, sRx: -.4, sLz: .7, sRz: .7, eL: -.5, eR: -.5 } : { py: .82, tor: .45, tLx: -.45, tRx: -.45, kL: .75, kR: .75, sLx: -.6, sRx: -.6, eL: -.6, eR: -.6, poL: .5, poR: .5, sLz: .3, sRz: .3 };
        C.pose(A, C.J(J), 14, rdt);
        if (venue.air) { A.body.rotation.y = (board ? 0 : 0) + air.spin; A.body.rotation.x = air.flip; } else if (!venue.fell) { A.body.rotation.y *= .7; A.body.rotation.x *= .7; }
        C.placeShadow(A, p.x, p.y - (venue.air ? 0 : 0), p.z, 1); if (A.shadowBlob && Math.abs(venue.wallTh || 0) > .25) A.shadowBlob.visible = false;
        venue.cam(rdt, p);
        const sp = venue.speed();
        s._snd || (s._snd = { g: C.audio.loop('glide'), c: C.audio.loop('crowd') }); s._snd.g.set(venue.air ? 0 : Math.min(1, sp / 15) * .5, .8 + sp / 20); s._snd.c.set(venue.air ? .5 : .25, 1);
        C.crowdU.uX.value = venue.air ? 1 : .45;
        const list = res.map(a => ({ name: a.name, country: a.country, v: a.val })); const myBest = myRuns.length ? (kind === 'bigair' ? myRuns.slice().sort((a, b) => b - a).slice(0, 2).reduce((a, b) => a + b, 0) : Math.max(...myRuns)) : null; if (myBest != null) list.push({ name: me.name, country: me.country, me: true, v: myBest }); list.sort((a, b) => b.v - a.v);
        C.ui.set('#hTL', hudTime(C, `${ev.name} · ${kind === 'bigair' || kind === 'aerials' ? 'Saut' : 'Run'} ${Math.min(run + 1, runsN)}/${runsN}`, st === 'run' || st === 'between' ? U.pts(runScore(), 1) + ' <small style="font-size:18px;color:var(--dim)">pts</small>' : '—', `${kmh(sp)} km/h · ${tricks.length} figure${tricks.length > 1 ? 's' : ''}${venue.air ? ' · ' + SPIN_N(Math.abs(air.spin) * 180 / Math.PI + 20) + (Math.abs(air.flip) > 3 ? ' · flip ' + Math.round(Math.abs(air.flip) / 6.283 * 10) / 10 : '') : ''}`));
        C.ui.set('#hTR', hudList(C, 'Classement', list.slice(0, 6).map((r, i) => ({ pos: i + 1, name: r.name, country: r.country, me: r.me, val: U.pts(r.v, 1) }))));
        C.ui.set('#hBot', st === 'ready' ? C.ui.keys([['Espace', 'partir']]) : C.ui.keys(venue.hint()) + (venue.r && venue.r.grind ? C.ui.gauge('gb', 'Équilibre', '', .5 + venue.r.bal / 2, Math.abs(venue.r.bal) < .4 ? 'var(--green)' : 'var(--red)', .5) : '') + (kind === 'halfpipe' && !venue.air ? C.ui.gauge('gp', 'Pomper', venue.r.pumpOk ? 'MAINTENANT' : '', venue.r.pumpOk ? 1 : 0, 'var(--green)') : ''));
        venue.scr.draw([ev.name.toUpperCase(), ...list.slice(0, 4).map((r, i) => `${i + 1}. ${r.name}  ${U.pts(r.v, 1)}`)], list.slice(0, 4).findIndex(r => r.me) + 1);
      },
      dispose() { if (s._snd) { s._snd.g.stop(); s._snd.c.stop(); } },
    };
    { const p = venue.world(); C.camRig.snap(new T.Vector3(p.x - 3, p.y + 4, p.z - 10), new T.Vector3(p.x, p.y, p.z + 6)); }
    return s;
  },
};
