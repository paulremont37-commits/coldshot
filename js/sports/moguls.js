// Ski de bosses : virages dans les bosses (60 %), sauts (20 %), vitesse (20 %)
import { stands, arch, bigScreen, hudTime, hudList, kmh, athleteFor, spray, CROWD_COLS } from './lib.js';
const T = window.THREE, G = 9.81, D2R = Math.PI / 180;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const wrapA = a => { while (a > Math.PI) a -= 6.283185; while (a < -Math.PI) a += 6.283185; return a; };

export default {
  async create(C, E, cfg) {
    const { U } = C, rng = U.rng(cfg.seed), W = C.world;
    const L = 235, ang = 27 * D2R, lam = 3.6, Wd = 18, J1 = 55, J2 = 185, pace = 23.5;
    const base = z => -Math.tan(ang) * z + (z > L ? (z - L) * Math.tan(ang) * .9 : 0);
    const bump = (x, z) => { if (z < 8 || z > L - 6 || Math.abs(z - J1) < 9 || Math.abs(z - J2) < 9) return 0; const row = Math.floor(z / lam), ox = row % 2 ? lam / 2 : 0; return .55 * Math.max(0, Math.sin((z % lam) / lam * Math.PI)) * Math.max(0, Math.cos(((x + ox) / lam) * Math.PI)) ** 2; };
    const kick = z => { for (const j of [J1, J2]) { const u = z - (j - 5); if (u > 0 && u < 5) return u * u * .07; if (u >= 5 && u < 9) return -(u - 5) * 1.5 + 1.75 > 0 ? 0 : 0; } return 0; };
    const h = (x, z) => base(z) + bump(x, z) + kick(z) - (Math.abs(x) > Wd / 2 ? 0 : 0) + (Math.abs(x) > Wd / 2 ? (Math.abs(x) - Wd / 2) * .25 : 0);
    // terrain large (abaissé sous la piste) + piste de bosses fine (0,4 m) : les bosses de 3,6 m étaient « lissées » par un maillage trop grossier
    // les bords de la piste fine tombent pile sur des lignes du terrain : aucune zone où les deux surfaces se superposent (pas de scintillement)
    const TW = 200, TD = L + 160, TCZ = L / 2 + 30, gx = TW / 120, gz = TD / 260, z00 = TCZ - TD / 2;
    const xe = -TW / 2 + Math.ceil((TW / 2 + Wd / 2 + 2) / gx) * gx, zs = z00 + Math.floor((-1 - z00) / gz) * gz, ze = z00 + Math.ceil((L + 4 - z00) / gz) * gz;
    const inCourse = (x, z) => Math.abs(x) < xe - .01 && z > zs + .01 && z < ze - .01;
    W.add(C.terrain({ w: TW, d: TD, cz: TCZ, segX: 120, segZ: 260, rep: 8, h: (x, z) => h(x, z) - (inCourse(x, z) ? .7 : 0), tex: C.TEX.groomed }));
    W.add(C.terrain({ w: 2 * xe, d: ze - zs, cz: (zs + ze) / 2, segX: Math.round(2 * xe / .4), segZ: Math.round((ze - zs) / .4), rep: 6, h, tex: C.TEX.snow, color: (x, z, y, c) => { const b = bump(x, z); c.setRGB(.95 + b * .09, .965 + b * .06, .99 + b * .02); } }));
    { const B = new C.Builder(); for (const j of [J1, J2]) { B.box(4, .06, .3, 0x1f55d6, 0, h(0, j) + .03, j, ang); } for (let z = 5; z < L; z += 8) for (const sd of [-1, 1]) B.box(.1, 1.1, .1, 0xFF3D2E, sd * Wd / 2, h(sd * Wd / 2, z) + .55, z); W.add(B.mesh()); }
    for (const sd of [-1, 1]) { const pts = []; for (let z = 10; z < L; z += .7) for (let r = 0; r < 3; r++) if (rng() < .45) { const x = sd * (Wd / 2 + 3 + r); pts.push([x, h(x, z), z, sd > 0 ? -Math.PI / 2 : Math.PI / 2]); } W.add(C.crowd(pts, CROWD_COLS)); }
    W.add(stands(C, 0, h(0, L + 30), L + 40, Math.PI, 60, 10, CROWD_COLS, { roof: 1 }));
    const ar = arch(C, Wd + 2, 6, 'ARRIVÉE'); ar.position.set(0, h(0, L), L); W.add(ar);
    const scr = bigScreen(C, 9, 5); scr.g.position.set(24, h(24, L + 20), L + 20); scr.g.rotation.y = Math.PI + .6; W.add(scr.g);
    { const tp = []; for (let i = 0; i < 700; i++) { const x = (rng() < .5 ? -1 : 1) * (Wd / 2 + 10 + rng() * 90), z = -30 + rng() * (L + 120); tp.push([x, h(x, z), z, .9 + rng() * 1.2]); } W.add(C.forest(tp)); }
    C.env.shadowBox(24);
    const me = cfg.me, A = athleteFor(C, { ...me, me: 1 }, 'alpine'); W.add(A.root);
    const fx = spray(C, 300, { trail: cfg.me && cfg.me.look && cfg.me.look.trail });
    // ---- état
    const r = { z: -4, x: 0, v: 0, ph: 0, q: [], bal: 0, turnDir: 1, last: -1, air: false, y: 0, vy: 0, vz: 0, spin: 0, flip: 0, ws: 0, wf: 0, grab: 0, fell: false, out: false, jumps: [], t: 0, absorbT: -9, nextB: 8 + lam * .5 };
    let st = 'ready';
    const field = cfg.field.slice(0, 15).map(a => { const sk = clamp(a.skill + cfg.diffK, 0, 1); const fall = rng() < .1 - sk * .05; const v = fall ? 20 + rng() * 25 : clamp(62 + sk * 25 + rng.gauss() * 3.2, 40, 92); return { ...a, val: Math.round(v * 100) / 100 }; });
    const controls = [
      { id: 'steer', kind: 'stick', axis: 'x', keys: { l: ['ArrowLeft', 'KeyA'], r: ['ArrowRight', 'KeyD'] }, touch: 'stick', label: 'Virages', help: '← → : virage dans chaque bosse (en alternance)' },
      { id: 'absorb', keys: ['ArrowDown', 'KeyS'], touch: 'r1', label: 'Absorber', help: '↓ : absorber chaque bosse au contact', big: 1 },
      { id: 'jump', keys: ['Space'], touch: 'r2', label: 'Saut', help: 'Espace : impulsion sur les sauts, puis ↑ salto arrière, ← → 360' },
      { id: 'flip', keys: ['ArrowUp', 'KeyW'], touch: 'r3', label: 'Salto', help: '↑ en l’air : salto arrière' },
    ];
    const stk = { x: 0, y: 0 }; const inp = { steer: 0, absorb: false, jump: false, flip: false };
    let lastSteer = 0;
    function bumpScore(dtA, dirOk) { // qualité du virage dans la bosse
      const q = clamp(1 - Math.abs(dtA) / .22, 0, 1) * (dirOk ? 1 : .45); r.q.push(q);
      if (q < .35) { r.bal += .45; r.v *= .9; C.audio.sfx.land(.3); } else { r.bal = Math.max(0, r.bal - .25); if (q > .8) fx.emit(r.x, h(r.x, r.z) + .1, r.z, 0, 1.5, 0, 6, 1); }
      if (r.bal > 1.2) { r.fell = true; C.audio.sfx.thud(.7); C.ui.msg('Chute', 'Sortie de ligne', 2.5); }
    }
    const s = {
      controls, focus: new T.Vector3(), dbg: () => ({ st, r: { z: r.z, v: r.v, bal: r.bal, fell: r.fell, q: r.q.slice(-6), air: r.air, jumps: r.jumps } }), 
      tutorial: { title: 'Ski de bosses', steps: ['Chaque bosse est un virage : appuie sur <b>←</b> puis <b>→</b> en alternance, une bosse sur deux.', 'Au contact de chaque bosse, appuie sur <b>↓</b> pour <b>absorber</b>. Bien dans le tempo : tes genoux encaissent et tu gardes la vitesse.', 'Sur les deux sauts : <b>Espace</b> au bord, puis <b>↑</b> pour un salto arrière ou <b>← →</b> pour un 360. Retombe droit !', 'Note : 60 % les virages, 20 % les sauts, 20 % la vitesse.'], tip: 'Rater plusieurs bosses d’affilée te déséquilibre jusqu’à la chute.' },
      begin() { C.ui.countdown(3).then(() => { st = 'run'; }); },
      update(dt) {
        C.input.stick('steer', stk);
        if (cfg.auto) { const nb = r.nextB - r.z; inp.absorb = nb < r.v * .03 + .05 && nb > -0.2; const sdir = r.turnDir; inp.steer = nb < 1.2 ? sdir : 0; inp.jump = !r.air && ([J1, J2].some(j => j - r.z < .8 && j - r.z > 0)); inp.flip = r.air && r.jumps.length === 0 && Math.abs(r.flip) < 4.9; inp.spin = r.air && r.jumps.length === 1 && Math.abs(r.spin) < 5.0 ? 1 : 0; }
        else { inp.steer = stk.x; inp.absorb = C.input.hit('absorb'); inp.jump = C.input.hit('jump'); inp.flip = C.input.down('flip'); inp.spin = stk.x; }
        if (st !== 'run') return; r.t += dt;
        if (r.fell) { r.v *= 1 - dt * 2; r.z += r.v * dt; if (r.v < .5) { st = 'done'; finish(true); } return; }
        if (r.air) {
          r.vy -= G * dt; r.z += r.vz * dt; r.y += r.vy * dt;
          if (inp.flip) r.wf += (-6.3 - r.wf) * Math.min(1, dt * 5); else r.wf *= 1 - dt * 4; if (inp.spin) r.ws += (7 * Math.sign(inp.spin) - r.ws) * Math.min(1, dt * 6); else r.ws *= 1 - dt * 4;
          r.flip += r.wf * dt; r.spin += r.ws * dt;
          const gy = h(0, r.z); if (r.y <= gy) { r.air = false; const sOk = Math.abs(wrapA(r.spin)) < .5, fOk = Math.abs(wrapA(r.flip)) < .55; const diff = (Math.abs(r.flip) > 5 ? .97 : 0) + (Math.abs(r.spin) > 5 ? .73 : 0) + .4; const exec = sOk && fOk ? clamp(9.2 - Math.abs(wrapA(r.flip)) * 3 - Math.abs(wrapA(r.spin)) * 2, 5, 10) : 2; r.jumps.push(Math.min(10, diff * exec * 1.25)); if (!(sOk && fOk)) { r.fell = true; C.audio.sfx.thud(.7); C.ui.msg('Chute', '', 2); } else { C.audio.sfx.land(.6); C.ui.msg(Math.abs(r.flip) > 5 ? (Math.abs(r.spin) > 5 ? 'Back full' : 'Salto arrière') : Math.abs(r.spin) > 5 ? '360' : 'Saut droit', 'Note ' + U.pts(r.jumps[r.jumps.length - 1], 1) + ' / 10', 2); } r.spin = r.flip = r.ws = r.wf = 0; r.y = gy; r.nextB = (Math.floor(r.z / lam) + 1.5) * lam; r.v = Math.hypot(r.vz, r.vy) * .6; fx.emit(0, gy + .1, r.z, 0, 2, 2, 20, 2); }
          return;
        }
        // descente dans les bosses : la vitesse dépend de la qualité des absorptions
        const qAvg = r.q.length ? r.q.slice(-4).reduce((a, b) => a + b, 0) / Math.min(4, r.q.length) : .8;
        const vT = r.z < 8 ? 7 : 7.2 + qAvg * 3.4; r.v += (clamp(vT - r.v, -2, 2)) * dt * 1.4 + (r.z < 8 ? 3 * dt : 0); r.z += r.v * dt;
        if (inp.absorb) r.absorbT = r.t;
        if (inp.steer && Math.sign(inp.steer) !== lastSteer) { lastSteer = Math.sign(inp.steer); r.steerT = r.t; r.steerDir = lastSteer; }
        if (r.z >= r.nextB) { // contact avec une bosse
          if (r.z > 8 && r.z < L - 6 && Math.abs(r.z - J1) > 9 && Math.abs(r.z - J2) > 9) { const dtA = r.t - r.absorbT < .35 ? r.t - r.absorbT - .04 : 1; const dirOk = r.steerDir === r.turnDir && r.t - (r.steerT || -9) < .9; bumpScore(dtA, dirOk); r.turnDir = -r.turnDir; }
          r.nextB += lam;
        }
        r.x += ((r.turnDir * -.8) - r.x) * dt * 3;
        for (const j of [J1, J2]) if (r.z >= j && r.z - r.v * dt < j) { r.air = true; r.airT0 = r.t; const a = 32 * D2R, v = r.v + 1.5; r.vz = v * Math.cos(a) * .9; r.vy = v * Math.sin(a) + (inp.jump || r.popT > r.t - .4 ? 1.2 : 0) + 1.6; r.y = h(0, j); C.audio.sfx.whoosh(.5); }
        if (inp.jump) r.popT = r.t;
        if (r.z >= L) { st = 'done'; finish(false); }
      },
      frame(rdt) {
        fx.update(rdt);
        const y = r.air ? r.y : h(r.x, r.z); const ground = h(r.x, r.z); const comp = r.air ? 0 : clamp(bump(r.x, r.z) * 1.2, 0, .6);
        A.root.position.set(r.x, r.air ? y : base(r.z) + .35 + (ground - base(r.z)) * .3, r.z); A.root.rotation.set(ang * (r.air ? .2 : 1), 0, r.x * -.25);
        let J; if (r.fell) J = { py: .45, tor: .8, bz: 1.3, by: -.35, sLx: -2 };
        else if (r.air) J = { py: .78, tor: .3, tLx: -.6, tRx: -.6, kL: 1, kR: 1, sLx: -.8, sRx: -.8, sLz: .6, sRz: .6, poL: .6, poR: .6 };
        else J = { py: .86 - comp * .55, tor: .55 + comp * .3, tLx: -.55 - comp * .7, tRx: -.55 - comp * .7, kL: .85 + comp * 1.4, kR: .85 + comp * 1.4, sLx: -1 + Math.sin(r.z / lam * Math.PI) * .5, sRx: -1 - Math.sin(r.z / lam * Math.PI) * .5, eL: -.9, eR: -.9, poL: .8, poR: .8, sLz: .25, sRz: .25 };
        C.pose(A, C.J(J), 18, rdt); A.body.rotation.y = r.air ? r.spin : r.x * -.35; A.body.rotation.x = r.air ? r.flip : 0;
        C.placeShadow(A, r.x, ground, r.z, 1);
        s.focus.set(r.x, y, r.z);
        const cP = new T.Vector3(r.x * .5 + 2.2, Math.max(y, base(r.z)) + Math.tan(ang) * 7.5 + 2.6, r.z - 7.5), cL = new T.Vector3(0, base(r.z + 6) + .6, r.z + 6); cP.y = Math.max(cP.y, h(cP.x, cP.z) + 1.8);
        if (st === 'done') { cP.set(12, h(0, L) + 5, L + 10); cL.set(0, h(0, L), L); }
        C.camRig.follow(cP, cL, 6, 8, rdt); C.camRig.fov = 60;
        s._snd || (s._snd = { g: C.audio.loop('glide'), c: C.audio.loop('crowd') }); s._snd.g.set(r.air ? 0 : .5, .9 + comp); s._snd.c.set(.35, 1);
        C.crowdU.uX.value = r.air ? 1 : .5;
        const turns = r.q.length ? r.q.reduce((a, b) => a + b, 0) / r.q.length : 0;
        C.ui.set('#hTL', hudTime(C, 'Bosses', U.fmt(st === 'ready' ? 0 : r.t, 2), `${kmh(r.v)} km/h · virages ${Math.round(turns * 100)} % · sauts ${r.jumps.map(j => U.pts(j, 1)).join(' / ') || '—'}`));
        const list = field.map(a => ({ name: a.name, country: a.country, v: a.val })).sort((a, b) => b.v - a.v);
        C.ui.set('#hTR', hudList(C, 'Classement', list.slice(0, 6).map((a, i) => ({ pos: i + 1, name: a.name, country: a.country, val: U.pts(a.v, 2) }))));
        const nb = r.nextB - r.z; C.ui.set('#hBot', st === 'run' && !r.air ? C.ui.gauge('ga', 'Prochaine bosse', r.turnDir > 0 ? '→' : '←', clamp(1 - nb / lam, 0, 1), nb < .45 ? 'var(--green)' : null, 1 - .3 / lam) + C.ui.gauge('gb', 'Équilibre', '', 1 - r.bal / 1.2, r.bal > .7 ? 'var(--red)' : null) : '');
        scr.draw(['BOSSES', ...list.slice(0, 4).map((a, i) => `${i + 1}. ${a.name}  ${U.pts(a.v, 2)}`)], 0);
      },
      dispose() { if (s._snd) { s._snd.g.stop(); s._snd.c.stop(); } },
    };
    function finish(fell) {
      const turns = r.q.length ? r.q.reduce((a, b) => a + b, 0) / Math.max(r.q.length, 50) : 0;
      const tp = 60 * clamp(turns, 0, 1), ap = r.jumps.reduce((a, b) => a + b, 0), sp = fell ? 0 : clamp(20 - (r.t - pace) * 1.6, 0, 20);
      const tot = Math.round((tp + ap + sp) * (fell ? .5 : 1) * 100) / 100;
      C.ui.msg(U.pts(tot, 2), `virages ${U.pts(tp, 1)} · sauts ${U.pts(ap, 1)} · vitesse ${U.pts(sp, 1)}`, 4);
      setTimeout(() => C.finish({ kind: 'score', entries: [...field.map(a => ({ name: a.name, country: a.country, val: a.val, disp: U.pts(a.val, 2) })), { name: me.name, country: me.country, me: true, val: tot, disp: U.pts(tot, 2), detail: `${U.fmt(r.t, 2)} · sauts ${r.jumps.map(j => U.pts(j, 1)).join('/')}` }], note: 'Virages 60 % · sauts 20 % · vitesse 20 %' }), 3500);
    }
    C.camRig.snap(new T.Vector3(3, h(0, -10) + 3, -11), new T.Vector3(0, h(0, 4), 4));
    return s;
  },
};
