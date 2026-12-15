// Ski-alpinisme (sprint) : montée en peaux, conversions, portage, transition, descente
import { stands, arch, bigScreen, flagRow, hudTime, hudList, kmh, athleteFor, spray, CROWD_COLS } from './lib.js';
import { CODES } from '../data.js';
const T = window.THREE, G = 9.81;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export default {
  async create(C, E, cfg) {
    const { U } = C, rng = U.rng(cfg.seed), W = C.world;
    // versant : la pente monte vers -z
    const slopeH = (x, z) => Math.max(0, -z - 20) * .32 + Math.sin(x * .03) * 2 + Math.sin(x * .011 + z * .02) * 3;
    // tracé : départ (stade) -> zigzags en peaux -> portage -> sommet (transition) -> descente -> arrivée
    const P = []; const add = (x, z, type) => P.push({ x, z, y: slopeH(x, z), type });
    add(0, 30, 'flat'); add(0, 0, 'flat'); add(0, -20, 'skin');
    let x = 0, z = -20, dir = 1; for (let i = 0; i < 6; i++) { x = dir * 22; z -= 26; add(x, z, 'kick'); dir = -dir; }
    add(0, z - 14, 'boot'); z -= 14; add(0, z - 22, 'boot'); z -= 22; add(0, z - 10, 'trans'); z -= 10;
    // descente sur un autre couloir (x < 0)
    const top = z; add(-30, z + 25, 'down'); add(-55, z + 70, 'down'); add(-38, z + 120, 'down'); add(-60, z + 170, 'down'); add(-40, top + 215, 'down'); add(-15, 10, 'down'); add(0, 30.1, 'fin');
    // échantillonnage
    const pts = []; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.round(L / 1)); for (let k = 0; k < n; k++) { const u = k / n; const xx = a.x + (b.x - a.x) * u, zz = a.z + (b.z - a.z) * u; pts.push({ x: xx, z: zz, y: slopeH(xx, zz), type: b.type === 'fin' ? 'down' : (a.type === 'trans' ? 'down' : b.type === 'kick' || b.type === 'skin' ? 'skin' : b.type), node: k === 0 ? a.type : null }); } }
    pts.push({ ...P[P.length - 1], type: 'fin', node: 'fin' });
    const N = pts.length, total = N - 1;
    // repères : conversions (fin de chaque segment de zigzag), transition au sommet
    const kicks = [], transS = []; pts.forEach((p, i) => { if (p.node === 'kick' && i > 40) kicks.push(i); if (p.node === 'trans') transS.push(i); });
    const at = (s, o) => { s = clamp(s, 0, N - 1.001); const i = s | 0, u = s - i, a = pts[i], b = pts[i + 1]; o.x = a.x + (b.x - a.x) * u; o.z = a.z + (b.z - a.z) * u; o.y = a.y + (b.y - a.y) * u; o.psi = Math.atan2(b.x - a.x, b.z - a.z); o.type = a.type; o.g = (b.y - a.y) / Math.max(.1, Math.hypot(b.x - a.x, b.z - a.z)); return o; };
    // décor
    W.add(C.terrain({ w: 500, d: 600, cz: -180, seg: 130, rep: 12, h: slopeH }));
    { const B = new C.Builder(); for (let i = 0; i < N - 1; i += 1) { const a = pts[i], b = pts[i + 1]; const L = Math.hypot(b.x - a.x, b.z - a.z); B.box(2.2, .06, L + .05, a.type === 'down' ? 0xf2f6fa : a.type === 'boot' ? 0xd5dde6 : 0xe4ebf2, (a.x + b.x) / 2, (a.y + b.y) / 2 + .04, (a.z + b.z) / 2, -Math.atan2(b.y - a.y, L), Math.atan2(b.x - a.x, b.z - a.z), 0); } const m = B.mesh(C.vcMat({ roughness: .85 })); m.receiveShadow = true; W.add(m); }
    { const B = new C.Builder(); for (let i = 0; i < N; i += 6) { const p = pts[i]; if (p.type === 'flat') continue; B.cyl(.03, .03, 1.4, p.type === 'down' ? 0xFF3D2E : 0xFFC93C, p.x + 1.6, p.y + .7, p.z, 0, 0, 0, 5); } W.add(B.mesh()); }
    { const tp = []; for (let i = 0; i < 1600; i++) { const xx = -250 + rng() * 500, zz = -470 + rng() * 560; if (pts.some((p, j) => j % 4 === 0 && Math.abs(p.x - xx) < 9 && Math.abs(p.z - zz) < 9)) continue; if (Math.abs(xx) < 45 && zz > -10) continue; tp.push([xx, slopeH(xx, zz), zz, .8 + rng() * 1.2]); } W.add(C.forest(tp)); }
    W.add(stands(C, 22, 0, 18, -Math.PI / 2, 40, 8, CROWD_COLS, { roof: 1 }));
    const ar = arch(C, 8, 5, 'DÉPART · ARRIVÉE'); ar.position.set(0, slopeH(0, 12), 12); W.add(ar);
    const scr = bigScreen(C, 8, 4.5); scr.g.position.set(-18, 0, 26); scr.g.rotation.y = Math.PI / 2 + .5; W.add(scr.g);
    { const pp = []; for (const i of [...kicks, ...transS]) for (let k = 0; k < 18; k++) { const p = pts[i]; pp.push([p.x + (rng() - .5) * 8 + 4, p.y, p.z + (rng() - .5) * 8, Math.PI]); } W.add(C.crowd(pp, CROWD_COLS)); }
    W.add(flagRow(C, Array.from({ length: 8 }, (_, i) => [-14 + i * 4, 0, 40, Math.PI]), CODES));
    C.env.shadowBox(26);
    // concurrents (finale à six)
    const me = cfg.me, field = cfg.field.slice(0, 5);
    const rs = [{ me: true, a: { ...me }, skill: 1 }, ...field.map(a => ({ a, skill: clamp(a.skill + cfg.diffK, 0, 1) }))].map((r, i) => Object.assign(r, { s: 1 + (i % 3) * .1, lane: (i % 3 - 1) * .7, v: 0, fin: null, hold: 0, holdWhy: '', lastPush: -9, lastSide: 0, pushT: 0, boost: 0, E: 100, q: 0, kickDone: new Set(), transDone: false, fall: 0, t0: 0, ph: 0, act: 'idle' }));
    const ath = rs.map(r => { const m = athleteFor(C, r.me ? { ...me, me: 1 } : r.a, 'skimo', { tag: !r.me }); W.add(m.root); return m; });
    const P1 = rs[0];
    let st = 'ready', t = 0; const tmp = {}, tmp2 = {};
    // transition : séquence de touches
    const KEYS = [['ArrowLeft', '←'], ['ArrowRight', '→'], ['ArrowUp', '↑'], ['ArrowDown', '↓']];
    let seq = null, seqI = 0;
    const controls = [
      { id: 'L', keys: ['ArrowLeft', 'KeyA'], touch: 'l1', label: '←', help: '← → en alternance : pas en peaux, pas de course' },
      { id: 'R', keys: ['ArrowRight', 'KeyD'], touch: 'r1', label: '→', big: 1 },
      { id: 'U', keys: ['ArrowUp', 'KeyW'], touch: 'r2', label: '↑', help: '↑ : conversion dans les virages' },
      { id: 'D', keys: ['ArrowDown', 'KeyS'], touch: 'r3', label: '↓', help: '↓ : œuf en descente' },
      { id: 'B', keys: ['Space'], touch: 'l2', label: 'Freiner', help: 'Espace : freiner en descente' },
    ];
    function stepR(r, dt, I) {
      r.t0 += dt; at(r.s, tmp); const type = tmp.type;
      if (r.fin != null) { r.v *= 1 - dt; return; }
      if (r.hold > 0) { r.hold -= dt; r.v = 0; r.act = r.holdWhy; return; }
      // conversion à chaque coude
      for (const k of kicks) if (r.s >= k - .5 && !r.kickDone.has(k)) { r.kickDone.add(k); if (r.me && !cfg.auto) { r.hold = 99; r.holdWhy = 'kick'; r.kickT = t; } else { r.hold = .9 + (1 - r.skill) * 1.1 + rng() * .3; r.holdWhy = 'kick'; } return; }
      if (!r.transDone && transS.length && r.s >= transS[0]) { r.transDone = true; if (r.me && !cfg.auto) { r.hold = 99; r.holdWhy = 'trans'; seq = Array.from({ length: 5 }, () => KEYS[Math.floor(rng() * 4)]); seqI = 0; } else { r.hold = 6 + (1 - r.skill) * 4 + rng(); r.holdWhy = 'trans'; } return; }
      r.pushT -= dt;
      if (type === 'skin' || type === 'boot' || type === 'flat') {
        const Topt = type === 'boot' ? .42 : type === 'flat' ? .55 : .6;
        if (I.push && r.pushT < -.05) { const since = r.t0 - r.lastPush; let q = Math.exp(-(((since - Topt) / (.35 * Topt)) ** 2)); if (I.push === r.lastSide) q *= .3; if (since > Topt * 2) q = Math.max(q, .5); r.lastPush = r.t0; r.lastSide = I.push; r.q = q; r.pushT = .25; r.boost = q * (type === 'boot' ? 5 : type === 'flat' ? 5 : 6) * (.55 + .45 * r.E / 100); r.E = Math.max(0, r.E - (type === 'flat' ? .4 : .75)); r.ph += .5; r.act = type === 'boot' ? 'boot' : 'skin'; }
        const g = tmp.g; const vmax = type === 'boot' ? 1.6 : type === 'flat' ? 6 : 2.6;
        let a = (r.pushT > 0 ? r.boost : 0) - G * Math.max(0, g) * .35 - r.v * (type === 'flat' ? .3 : .9);
        r.v = clamp(r.v + a * dt, 0, vmax);
        r.E = Math.min(100, r.E + dt * (r.pushT > -.6 ? .5 : 2));
      } else { // descente
        const g = tmp.g; let a = -G * g * .9 - .05 * G - (I.tuck ? .002 : .005) * r.v * r.v - (I.brake ? 5 : 0);
        r.v = Math.max(0, r.v + a * dt); r.act = I.tuck ? 'tuck' : 'down';
        // virage du tracé : trop vite = chute
        at(r.s + 4, tmp2); const turn = Math.abs(Math.atan2(Math.sin(tmp2.psi - tmp.psi), Math.cos(tmp2.psi - tmp.psi)));
        if (turn > .35 && r.v > 17 - turn * 6 && !I.brake) { r.hold = 2.5; r.holdWhy = 'fall'; r.v = 0; if (r.me) { C.ui.msg('Chute !', 'Trop vite dans le virage', 2); C.audio.sfx.thud(.7); } }
      }
      r.s += r.v * dt; if (r.s >= total) { r.fin = t; if (r.me) endRace(); }
    }
    function aiIn(r) { at(r.s, tmp); const o = { push: 0, tuck: false, brake: false }; const type = tmp.type; if (type === 'down') { at(r.s + 6, tmp2); const turn = Math.abs(Math.atan2(Math.sin(tmp2.psi - tmp.psi), Math.cos(tmp2.psi - tmp.psi))); o.brake = turn > .35 && r.v > 15.5 - turn * 6; o.tuck = !o.brake; } else { const Topt = type === 'boot' ? .42 : type === 'flat' ? .55 : .6; const jit = (1 - r.skill) * .25 + .05; if (r.t0 - r.lastPush > Topt * (1 + (rng() - .5) * jit)) o.push = r.lastSide === 1 ? -1 : 1; } return o; }
    const s = {
      controls, focus: new T.Vector3(), dbg: () => ({ t, st, total, r: rs.map(r => [Math.round(r.s), +r.v.toFixed(1), r.hold > 50 ? 'H' + r.holdWhy : +r.hold.toFixed(1), r.fin]) }), 
      tutorial: { title: 'Ski-alpinisme · sprint', steps: ['En <b>montée</b>, alterne <b>←</b> et <b>→</b> en rythme pour avancer en peaux de phoque.', 'À chaque coude du zigzag, appuie sur <b>↑</b> pour la <b>conversion</b> (demi-tour sur place) : plus tu es rapide, mieux c’est.', 'Dans le <b>portage</b>, skis sur le sac : alterne ← → plus vite.', 'Au sommet, <b>transition</b> : tape la suite de flèches affichée le plus vite possible.', 'En <b>descente</b>, ↓ pour l’œuf, <b>Espace</b> pour freiner avant les virages serrés, sinon c’est la chute.'], tip: 'Nouveau aux Jeux de 2026 : le sprint dure environ trois minutes.' },
      begin() { C.ui.countdown(3).then(() => { st = 'run'; C.audio.sfx.horn(); }); },
      update(dt) {
        if (st !== 'run') return; t += dt;
        const pi = { push: 0, tuck: false, brake: false };
        if (cfg.auto) Object.assign(pi, aiIn(P1));
        else {
          if (C.input.hit('L')) pi.push = -1; if (C.input.hit('R')) pi.push = 1; pi.tuck = C.input.down('D'); pi.brake = C.input.down('B');
          if (P1.hold > 50 && P1.holdWhy === 'kick') { if (C.input.hit('U')) { const d = t - P1.kickT; P1.hold = d < .4 ? .6 : .9; C.audio.sfx.click(); } else if (t - P1.kickT > 3) P1.hold = 1.2; }
          if (P1.hold > 50 && P1.holdWhy === 'trans' && seq) { for (const [code] of KEYS) if (C.input.keyHit(code) || C.input.hit(code === 'ArrowLeft' ? 'L' : code === 'ArrowRight' ? 'R' : code === 'ArrowUp' ? 'U' : 'D')) { if (code === seq[seqI][0]) { seqI++; C.audio.sfx.click(); } else { P1.pen = (P1.pen || 0) + 1.2; C.audio.sfx.fail(); } break; } if (seqI >= seq.length) { P1.hold = 1.5 + (P1.pen || 0); seq = null; } }
        }
        for (const r of rs) stepR(r, dt, r.me ? pi : aiIn(r));
      },
      frame(rdt) {
        rs.forEach((r, i) => { const m = ath[i]; at(r.s, tmp); const nx = Math.cos(tmp.psi), nz = -Math.sin(tmp.psi); const xx = tmp.x + nx * r.lane, zz = tmp.z + nz * r.lane; m.root.position.set(xx, tmp.y + .05, zz); m.root.rotation.set(-Math.atan(tmp.g), tmp.psi, 0);
          const p = (r.ph % 1), sw = Math.sin(r.ph * Math.PI); let J;
          if (r.hold > 0 && r.holdWhy === 'fall') J = { py: .45, bz: 1.3, by: -.35, tor: .8, sLx: -2 };
          else if (r.hold > 0) J = { py: .7, tor: .9, sLx: -.8, sRx: -.4, eL: -1.2, eR: -1.2, kL: 1.2, kR: .7, tLx: -.9, tRx: -.5 };
          else if (r.act === 'boot') J = { py: .92, tor: .45, tLx: -.2 + sw * .6, tRx: -.2 - sw * .6, kL: .3 + Math.max(0, -sw) * .7, kR: .3 + Math.max(0, sw) * .7, sLx: -.3 - sw * .5, sRx: -.3 + sw * .5 };
          else if (r.act === 'tuck') J = { py: .6, tor: 1.1, tLx: -1, tRx: -1, kL: 1.6, kR: 1.6, sLx: -1, sRx: -1, eL: -1.4, eR: -1.4, poL: 1.2, poR: 1.2 };
          else if (r.act === 'down') J = { py: .82, tor: .5, tLx: -.45, tRx: -.45, kL: .8, kR: .8, sLx: -.6, sRx: -.6, poL: .6, poR: .6 };
          else J = { py: .92, tor: .4, sLx: -.3 - sw * 1, sRx: -.3 + sw * 1, eL: -.4, eR: -.4, poL: .3, poR: .3, tLx: -.15 + sw * .45, tRx: -.15 - sw * .45, kL: .25, kR: .25 };
          C.pose(m, C.J(J), 12, rdt); C.placeShadow(m, xx, tmp.y, zz, 1); if (r.me) s.focus.set(xx, tmp.y, zz); });
        at(P1.s - 7, tmp); at(P1.s + 5, tmp2);
        C.camRig.follow(new T.Vector3(tmp.x + 2, Math.max(tmp.y, tmp2.y) + 3.4, tmp.z), new T.Vector3(tmp2.x, tmp2.y + .8, tmp2.z), 4, 6, rdt); C.camRig.fov = 60;
        at(P1.s, tmp);
        const order = rs.slice().sort((a, b) => (a.fin ?? 1e9) - (b.fin ?? 1e9) || b.s - a.s); const pos = order.indexOf(P1) + 1;
        const phase = P1.hold > 50 ? (P1.holdWhy === 'kick' ? 'CONVERSION : ↑' : 'TRANSITION') : tmp.type === 'skin' ? 'montée en peaux' : tmp.type === 'boot' ? 'portage' : tmp.type === 'down' ? 'descente' : 'plat';
        C.ui.set('#hTL', hudTime(C, `Ski-alpinisme · Sprint`, U.fmt(P1.fin ?? t, 1), `${pos}${pos === 1 ? 'er' : 'e'} · ${phase} · ${kmh(P1.v)} km/h`));
        C.ui.set('#hTR', hudList(C, 'Course', order.map((r, i) => ({ pos: i + 1, name: r.me ? me.name : r.a.name, country: r.me ? me.country : r.a.country, me: r.me, val: r.fin != null ? U.fmt(r.fin, 1) : '' }))));
        if (seq && P1.hold > 50) { C.ui.msg(seq.map((k, i) => `<span style="opacity:${i < seqI ? .25 : 1}">${k[1]}</span>`).join(' '), 'Transition : tape la suite'); }
        else if (P1.hold > 50 && P1.holdWhy === 'kick') C.ui.msg('↑', 'Conversion'); else if (!s._m) C.ui.msg('');
        C.ui.set('#hBot', st === 'run' && P1.hold <= 0 ? C.ui.gauge('gE', 'Énergie', Math.round(P1.E) + ' %', P1.E / 100, P1.E < 25 ? 'var(--red)' : null) + C.ui.gauge('gq', 'Rythme', P1.q ? Math.round(P1.q * 100) + ' %' : '', P1.q, P1.q > .7 ? 'var(--green)' : null) : '');
        scr.draw(['SKI-ALPINISME · SPRINT', ...order.slice(0, 4).map((r, i) => `${i + 1}. ${r.me ? me.name : r.a.name}`)], pos);
        s._snd || (s._snd = { c: C.audio.loop('crowd') }); s._snd.c.set(P1.s < 40 || P1.s > total - 40 ? .5 : .15, 1); C.crowdU.uX.value = .7;
      },
      dispose() { if (s._snd) s._snd.c.stop(); },
    };
    function endRace() {
      st = 'end'; s._m = 1; const pos = rs.filter(r => r.fin != null).length; C.ui.msg(`${pos}${pos === 1 ? 'er' : 'e'}`, U.fmt(P1.fin, 1), 3); C.audio.sfx.cheer(.5);
      setTimeout(() => { let n = 0; const dt = 1 / 30; while (rs.some(r => r.fin == null) && n++ < 30 * 600) { t += dt; for (const r of rs) if (!r.me && r.fin == null) stepR(r, dt, aiIn(r)); } C.finish({ kind: 'time', entries: rs.map(r => ({ name: r.me ? me.name : r.a.name, country: r.me ? me.country : r.a.country, me: r.me, val: r.fin ?? Infinity, disp: U.fmt(r.fin, 1), dnf: r.fin == null })), note: 'Finale à six' }); }, 3200);
    }
    C.camRig.snap(new T.Vector3(3, 4, 40), new T.Vector3(0, 1, 10));
    return s;
  },
};
