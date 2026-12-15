// Slalom géant parallèle (snowboard) : duels côte à côte, quart, demi, finale
import { makeSlope, slopeMesh, Skier, botInput } from './alpine.js';
import { stands, arch, bigScreen, hudTime, hudList, kmh, athleteFor, spray, CROWD_COLS } from './lib.js';
const T = window.THREE;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export default {
  async create(C, E, cfg) {
    const { U } = C, rng = U.rng(cfg.seed), W = C.world;
    const L = 430, OFF = 7;
    const S = makeSlope(C, { rng, L, Wp: 24, slope: .3, curve: 0, cl: 200, bumps: [], finW: 1.4 });
    W.add(slopeMesh(C, S, { Wt: 150 }));
    { const tp = []; for (let z = -40; z < L + 120; z += 5) for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) if (rng() < .6) { const x = sd * (S.halfW(z) + 8 + rng() * 80); tp.push([x, S.h(x, z), z, .9 + rng() * 1.2]); } W.add(C.forest(tp)); }
    // deux tracés miroirs (rouge à gauche, bleu à droite)
    const D = { gap: [20, 24], off: [2.2, 3.2], w: 3.5, Rc: 20, alat: 2.4, poles: 0 };
    const gates = []; { let z = 18, sd = 1; while (z < L - 20) { const o = D.off[0] + rng() * (D.off[1] - D.off[0]); gates.push({ z, o: o * sd }); sd = -sd; z += D.gap[0] + rng() * (D.gap[1] - D.gap[0]); } }
    const course = c => gates.map(g => { const cx = c * OFF, inner = cx + g.o, outer = inner + Math.sign(g.o) * D.w; return { z: g.z, inner, outer, side: Math.sign(g.o), c: c > 0 ? 1 : 0 }; });
    const G2 = [course(-1), course(1)];
    { const tri = c => C.ctex(64, 64, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = c; x.beginPath(); x.moveTo(0, 0); x.lineTo(w, h * .5); x.lineTo(0, h); x.fill(); }, 'tri' + c);
      const mats = [new T.MeshBasicMaterial({ map: tri('#E3242B'), transparent: true, side: T.DoubleSide, alphaTest: .3 }), new T.MeshBasicMaterial({ map: tri('#1f55d6'), transparent: true, side: T.DoubleSide, alphaTest: .3 })];
      const geo = new T.PlaneGeometry(1.1, .9); const B = new C.Builder();
      G2.forEach(gs => gs.forEach(g => { for (const px of [g.inner, g.outer]) { const y = S.h(px, g.z); B.cyl(.025, .025, 1.6, g.c ? 0x1f55d6 : 0xE3242B, px, y + .8, g.z, 0, 0, 0, 6); const f = new T.Mesh(geo, mats[g.c]); f.position.set(px + (px === g.inner ? -1 : 1) * g.side * -.55 * -1, y + 1.2, g.z); f.rotation.y = Math.PI / 2; W.add(f); } }));
      const pm = B.mesh(); pm.castShadow = true; W.add(pm);
      // ligne de séparation au centre
      const B2 = new C.Builder(); for (let z = 5; z < L; z += 4) B2.box(.08, .012, 2, 0x2F6FE4, 0, S.h(0, z) + .012, z, Math.atan(S.slopeAt(z))); W.add(B2.mesh()); }
    const ar = arch(C, 30, 6, 'ARRIVÉE'); ar.position.set(0, S.h(0, L), L); W.add(ar);
    for (const sd of [-1, 1]) W.add(stands(C, sd * 34, S.h(sd * 34, L + 40), L + 40, sd > 0 ? -Math.PI / 2 : Math.PI / 2, 50, 9, CROWD_COLS, { roof: 1 }));
    const scr = bigScreen(C, 9, 5); scr.g.position.set(0, S.h(0, L + 90), L + 90); scr.g.rotation.y = Math.PI; W.add(scr.g);
    { const B = new C.Builder(); const y = S.h(0, -14); for (const sd of [-1, 1]) { B.box(4, 3, .3, 0x1b2129, sd * OFF, y + 1.5, -16.5); B.box(4.4, .3, 5, 0x0a0e12, sd * OFF, y + 3, -14); for (const s2 of [-1, 1]) B.box(.25, 3, 5, 0x1b2129, sd * OFF + s2 * 2.05, y + 1.5, -14); } W.add(B.mesh()); }
    C.env.shadowBox(28);
    const me = cfg.me, pool = cfg.field.slice(0, 15);
    const rounds = ['Quart de finale', 'Demi-finale', 'Finale'];
    let roundI = 0, opp = null, side = 1, st = 'ready', t = 0, done = [null, null], res = null, finalPlace = 0, elim = false;
    const fx = spray(C, 300);
    let A = null, B = null, P = null, O = null; const sorted = pool.slice().sort((a, b) => b.skill - a.skill);
    const phys = { Rc: D.Rc, alat: D.alat, mu: .045, kT: .0016, kU: .0034 };
    const prepare = () => {
      [A, B].forEach(m => { if (m) { W.remove(m.root); if (m.shadowBlob) W.remove(m.shadowBlob); C.disposeTree(m.root); } });
      opp = sorted[roundI === 0 ? 7 + Math.floor(rng() * 8) : roundI === 1 ? 2 + Math.floor(rng() * 4) : Math.floor(rng() * 2)];
      side = rng() < .5 ? -1 : 1; done = [null, null]; t = 0; st = 'ready';
      P = new Skier(S, side * OFF, -1.5, 0); O = new Skier(S, -side * OFF, -1.5, 0); P.dsq = O.dsq = false; P.gi = O.gi = 0;
      A = athleteFor(C, { ...me, me: 1 }, 'board'); B = athleteFor(C, opp, 'board', { tag: 1 }); W.add(A.root, B.root);
      C.camRig.snap(new T.Vector3(side * OFF - 2, S.h(side * OFF - 2, -9) + 2.8, -9), new T.Vector3(side * OFF, S.h(0, 8), 8));
    };
    prepare();
    const gsOf = sk => sk === P ? G2[side > 0 ? 1 : 0] : G2[side > 0 ? 0 : 1];
    const pI = { steer: 0, tuck: false, brake: false, absorb: false, push: false };
    const controls = [
      { id: 'steer', kind: 'stick', axis: 'x', keys: { l: ['ArrowLeft', 'KeyA'], r: ['ArrowRight', 'KeyD'] }, touch: 'stick', label: 'Tourner', help: '← → : virages en carving' },
      { id: 'tuck', keys: ['ArrowUp', 'KeyW'], touch: 'r1', label: 'Compact', help: '↑ : position compacte', big: 1 },
      { id: 'brake', keys: ['ArrowDown', 'KeyS'], touch: 'r3', label: 'Déraper', help: '↓ : dérapage' },
      { id: 'push', keys: ['Space'], touch: 'r2', label: 'Départ', help: 'Espace : pousser au départ' },
    ];
    const stk = { x: 0, y: 0 };
    function stepSk(sk, dt, I) {
      if (done[sk === P ? 0 : 1] != null) { sk.step(dt, { steer: 0, brake: true }, phys); return; }
      sk.step(dt, I, phys);
      const gs = gsOf(sk);
      while (sk.gi < gs.length && sk.z > gs[sk.gi].z) { const g = gs[sk.gi]; const lo = Math.min(g.inner, g.outer), hi = Math.max(g.inner, g.outer); if (sk.x < lo - .35 || sk.x > hi + .35) { sk.dsq = true; if (sk === P) { C.ui.msg('Porte manquée', 'Disqualifié', 2.5); C.audio.sfx.fail(); } } sk.gi++; }
      if (sk.fallen && !sk.dsq) { sk.dsq = true; if (sk === P) C.ui.msg(sk.why, '', 2.5); }
      if (sk.z >= L) done[sk === P ? 0 : 1] = t;
    }
    const s = {
      controls, focus: new T.Vector3(),
      tutorial: { title: 'Géant parallèle', steps: ['Deux tracés identiques côte à côte : le premier en bas gagne le duel.', 'Pousse au départ avec <b>Espace</b>, puis enchaîne les virages avec <b>← →</b>.', 'Passe chaque porte de <b>ta couleur</b> entre ses deux fanions, sinon tu es disqualifié.', 'Petits mouvements = carving rapide. Gros coup de volant = dérapage qui freine.'], tip: 'Quart, demi puis finale : trois duels gagnés pour l’or.' },
      begin() { start(); },
      update(dt) {
        if (st !== 'race') return; t += dt;
        C.input.stick('steer', stk);
        if (cfg.auto) Object.assign(pI, botInput(S, P, gsOf(P), P.gi, D, .97)); else { pI.steer = -stk.x; pI.tuck = C.input.down('tuck'); pI.brake = C.input.down('brake'); pI.push = C.input.down('push') && P.z < 6; }
        stepSk(P, dt, pI);
        const sk = clamp(opp.skill + cfg.diffK, 0, 1); const oi = botInput(S, O, gsOf(O), O.gi, D, .8 + sk * .17); if (O.z < 6) oi.push = true; stepSk(O, dt, oi);
        if ((done[0] != null || P.dsq) && (done[1] != null || O.dsq)) end();
        if (t > 90) end();
      },
      frame(rdt) {
        fx.update(rdt);
        [[A, P], [B, O]].forEach(([m, sk]) => { let J; if (sk.fallen) J = { py: .45, tor: .8, bz: 1.3, by: -.35, sLx: -2 }; else { const lean = sk.lean; J = { py: .72 - Math.abs(lean) * .1, tor: .4, tLz: .2, tRz: .2, tLx: -.55, tRx: -.55, kL: 1, kR: 1, sLx: -.5, sRx: -.5, sLz: .7 + Math.max(0, lean) * .6, sRz: .7 + Math.max(0, -lean) * .6, eL: -.5, eR: -.5, tz: lean * .3 }; }
          C.pose(m, C.J(J), 14, rdt); m.root.position.set(sk.x, sk.y, sk.z); m.root.rotation.set(-Math.atan(S.slopeAt(sk.z)) * -1, sk.psi, -sk.lean * .9); C.placeShadow(m, sk.x, S.h(sk.x, sk.z), sk.z, 1);
          if (!sk.air && sk.speed > 6 && (Math.abs(sk.lean) > .4 || sk.skid > .15)) fx.emit(sk.x, sk.y + .05, sk.z, sk.vx * .2, 1, sk.vz * .2, 2, 1); });
        const f = P; s.focus.set(f.x, f.y, f.z);
        const cP = new T.Vector3(f.x * .4, f.y + 3.4, f.z - 8), cL = new T.Vector3(f.x * .6, f.y + .5, f.z + 7); cP.y = Math.max(cP.y, S.h(cP.x, cP.z) + 2.8);
        if (st === 'end') { cP.set(-20, S.h(0, L + 20) + 6, L + 20); cL.set(0, S.h(0, L), L); }
        C.camRig.follow(cP, cL, 5, 8, rdt); C.camRig.fov = 60 + Math.min(14, f.speed * .5);
        s._snd || (s._snd = { g: C.audio.loop('glide'), c: C.audio.loop('crowd') }); s._snd.g.set(Math.min(1, f.speed / 18) * (.3 + f.skid), .9); s._snd.c.set(.3, 1);
        const lead = P.z >= O.z; const gapZ = Math.abs(P.z - O.z), gapT = gapZ / Math.max(4, (P.speed + O.speed) / 2);
        C.ui.set('#hTL', hudTime(C, `Géant parallèle · ${rounds[roundI]}`, U.fmt(done[0] ?? t, 2), `${kmh(P.speed)} km/h · ${P.dsq ? 'disqualifié' : lead ? 'devant de ' + U.fmt(gapT, 2) : 'derrière de ' + U.fmt(gapT, 2)}`, st === 'race' ? [lead, lead ? '−' + U.fmt(gapT, 2) : '+' + U.fmt(gapT, 2)] : null));
        C.ui.set('#hTR', hudList(C, 'Duel', [{ name: me.name, country: me.country, me: true, val: P.dsq ? 'DSQ' : done[0] != null ? U.fmt(done[0], 2) : '' }, { name: opp.name, country: opp.country, val: O.dsq ? 'DSQ' : done[1] != null ? U.fmt(done[1], 2) : '' }]));
        scr.draw(['GÉANT PARALLÈLE · ' + rounds[roundI].toUpperCase(), `${me.name}  ${done[0] != null ? U.fmt(done[0], 2) : ''}`, `${opp.name}  ${done[1] != null ? U.fmt(done[1], 2) : ''}`], 1);
      },
      dispose() { if (s._snd) { s._snd.g.stop(); s._snd.c.stop(); } },
    };
    async function start() { C.ui.msg(rounds[roundI], `contre ${opp.name}`, 2.4); await C.wait(1.8); await C.ui.countdown(3); st = 'race'; t = 0; }
    function end() {
      if (st !== 'race') return; st = 'end';
      const a = P.dsq ? Infinity : done[0] ?? Infinity, b = O.dsq ? Infinity : done[1] ?? Infinity; const win = a < b || (a === b && a < Infinity && rng() < .5);
      C.ui.msg(win ? 'Duel gagné !' : 'Duel perdu', a < Infinity && b < Infinity ? `Écart ${U.fmt(Math.abs(a - b), 2)}` : '', 3); C.audio.sfx[win ? 'cheer' : 'fail'](.5);
      setTimeout(() => {
        if (roundI === 2) { finalPlace = win ? 1 : 2; return finishAll(); }
        if (win) { roundI++; prepare(); start(); } else { elim = true; finalPlace = roundI === 0 ? 5 + Math.floor(rng() * 4) : 3 + (rng() < .5 ? 0 : 1); finishAll(); }
      }, 3300);
    }
    function finishAll() {
      const all = pool.map(a => ({ name: a.name, country: a.country, sk: a.skill + rng.gauss() * .1 })).sort((a, b) => b.sk - a.sk); const ents = []; let k = 0;
      for (let p = 1; p <= 16; p++) { if (p === finalPlace) ents.push({ name: me.name, country: me.country, me: true, val: p, disp: p + (p === 1 ? 'er' : 'e') }); else { const a = all[k++]; if (a) ents.push({ name: a.name, country: a.country, val: p, disp: p + (p === 1 ? 'er' : 'e') }); } }
      C.finish({ kind: 'time', entries: ents, note: elim ? `Éliminé en ${rounds[roundI].toLowerCase()}` : 'Finale' });
    }
    return s;
  },
};
