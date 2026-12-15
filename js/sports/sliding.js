// Bobsleigh, luge et skeleton : piste de glace avec virages relevés
import { stands, bigScreen, hudTime, hudList, fieldEntries, kmh, athleteFor, spray, CROWD_COLS, simField } from './lib.js';
import { COUNTRIES } from '../data.js';
const T = window.THREE, G = 9.81, D2R = Math.PI / 180;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// ---------------------------------------------------------------- piste : enchaînement de droites et de virages
export function buildTrack(seed, U) {
  const r = U.rng(seed);
  const plan = [[60, 0, 0, .02], [40, 0, 0, .11]]; let side = r() < .5 ? 1 : -1;
  for (let i = 0; i < 10; i++) { const big = r() < .3; plan.push([15 + r() * 25, 0, 0, .13 + r() * .05]); plan.push([0, side * (big ? 150 + r() * 60 : 60 + r() * 70) * D2R, big ? 22 + r() * 8 : 28 + r() * 25, .12]); if (r() < .25) { plan.push([10, 0, 0, .1]); plan.push([0, -side * (40 + r() * 30) * D2R, 20 + r() * 8, .1]); } else side = -side; }
  plan.push([80, 0, 0, .03], [90, 0, 0, -.08]);
  const P = []; let x = 0, y = 0, z = 0, h = 0;
  for (const [L, ang, R, sl] of plan) { const len = L || Math.abs(ang) * R, n = Math.max(1, Math.round(len)); for (let i = 0; i < n; i++) { const k = L ? 0 : ang / len; h += k; x += Math.sin(h); z += Math.cos(h); y -= sl; P.push({ x, y, z, h, k, sl }); } }
  // lisser la courbure
  const N = P.length, K = new Float32Array(N); for (let i = 0; i < N; i++) { let s = 0, c = 0; for (let j = -6; j <= 6; j++) { const q = P[clamp(i + j, 0, N - 1)]; s += q.k; c++; } K[i] = s / c; }
  P.forEach((p, i) => p.k = K[i]);
  return { P, N };
}

let s_N = 0;
export default {
  async create(C, E, cfg) {
    const { U } = C, ev = E.ev, rng = U.rng(cfg.seed), W = C.world, sled = ev.sled, crew = ev.crew || 1;
    const TR = buildTrack(cfg.seed % 7 + 11, U); const { P, N } = TR;
    const Rc = sled === 'bob' ? 1.9 : 1.6, finish = N - 95, startS = 40;
    const tmp = {};
    const at = (s, o) => { s = clamp(s, 0, N - 1.001); const i = s | 0, u = s - i, a = P[i], b = P[i + 1]; o.x = a.x + (b.x - a.x) * u; o.y = a.y + (b.y - a.y) * u; o.z = a.z + (b.z - a.z) * u; o.h = a.h + (b.h - a.h) * u; o.k = a.k + (b.k - a.k) * u; o.sl = a.sl; return o; };
    const wallMax = (k, sd) => { const out = -Math.sign(k) === sd; return clamp(1.05 + (out ? Math.min(.45, Math.abs(k) * 28) : -Math.min(.35, Math.abs(k) * 10)), .7, 1.5); };
    // ---- maillage de la piste (glace + bords)
    { const segs = 18, rows = N, Pp = new Float32Array(rows * (segs + 1) * 3), Cc = new Float32Array(rows * (segs + 1) * 3), idx = [];
      for (let i = 0; i < rows; i++) { const p = P[i], nx = Math.cos(p.h), nz = -Math.sin(p.h); const mL = wallMax(p.k, 1), mR = wallMax(p.k, -1); for (let j = 0; j <= segs; j++) { const f = j / segs, ph = -mR + f * (mL + mR); const lat = Rc * Math.sin(ph), up = Rc * (1 - Math.cos(ph)); Pp.set([p.x + nx * lat, p.y + up, p.z + nz * lat], (i * (segs + 1) + j) * 3); const ice = Math.abs(ph) < .95; Cc.set(ice ? [.86, .93, .98] : [.8, .86, .9], (i * (segs + 1) + j) * 3); } }
      for (let i = 0; i < rows - 1; i++) for (let j = 0; j < segs; j++) { const a = i * (segs + 1) + j, b = a + segs + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(Pp, 3)); g.setAttribute('color', new T.BufferAttribute(Cc, 3)); g.setIndex(idx); g.computeVertexNormals();
      const m = new T.MeshStandardMaterial({ map: C.TEX.ice(), vertexColors: true, roughness: .34, metalness: 0, envMapIntensity: .8, side: T.DoubleSide }); m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_UV\nvec3 wpT=(modelMatrix*vec4(position,1.)).xyz; vec3 wnT=normalize((modelMatrix*vec4(normal,0.)).xyz); vUv=abs(wnT.y)>.6?wpT.xz/5.:(abs(wnT.x)>abs(wnT.z)?wpT.zy/5.:wpT.xy/5.);\n#endif'); };
      const mesh = new T.Mesh(g, m); mesh.receiveShadow = true; W.add(mesh);
      // murs extérieurs en béton + rebords rouges
      const B = new C.Builder(); for (let i = 0; i < rows - 3; i += 3) { const p = P[i], q = P[i + 3]; for (const sd of [1, -1]) { const mx = wallMax(p.k, sd); const lat = sd * Rc * Math.sin(mx), up = Rc * (1 - Math.cos(mx)); const nx = Math.cos(p.h), nz = -Math.sin(p.h); B.box(.12, .1, 3.05, sd > 0 ? 0xE3242B : 0x1f55d6, p.x + nx * lat * 1.02, p.y + up + .04, p.z + nz * lat * 1.02, 0, p.h, 0); B.box(.3, up + 1.2, 3.05, 0x8e9aa5, p.x + nx * (lat + sd * .3), p.y + (up - 1.2) / 2, p.z + nz * (lat + sd * .3), 0, p.h, 0); } if (i % 60 === 0 && i > 30 && i < rows - 40) { const nx = Math.cos(p.h), nz = -Math.sin(p.h); for (const sd of [1, -1]) B.box(.15, 4, .15, 0x2a3138, p.x + nx * sd * 3, p.y + 2, p.z + nz * sd * 3); B.box(6.4, .15, 3, 0x56616c, p.x, p.y + 4, p.z, 0, p.h, 0); } }
      const wm = B.mesh(C.vcMat({ roughness: .8 })); wm.receiveShadow = true; wm.castShadow = true; W.add(wm); }
    // terrain, forêt, public, maison de départ, arrivée
    let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9; P.forEach(p => { minx = Math.min(minx, p.x); maxx = Math.max(maxx, p.x); minz = Math.min(minz, p.z); maxz = Math.max(maxz, p.z); });
    const cx = (minx + maxx) / 2, cz = (minz + maxz) / 2, size = Math.max(maxx - minx, maxz - minz) + 260;
    const grid = new Map(); P.forEach((p, i) => { if (i % 2) return; const k = Math.floor(p.x / 20) * 9999 + Math.floor(p.z / 20); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); });
    const near = (x, z) => { const gx = Math.floor(x / 20), gz = Math.floor(z / 20); let bd = 1e18, bi = 0; for (let r = 0; r < 8 && bd > (r * 20) ** 2; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const L = grid.get((gx + a) * 9999 + gz + b); if (!L) continue; for (const i of L) { const d = (P[i].x - x) ** 2 + (P[i].z - z) ** 2; if (d < bd) { bd = d; bi = i; } } } if (bd === 1e18) { for (let i = 0; i < P.length; i += 3) { const d = (P[i].x - x) ** 2 + (P[i].z - z) ** 2; if (d < bd) { bd = d; bi = i; } } } return [bi, Math.min(220, Math.sqrt(bd))]; };
    W.add(C.terrain({ w: size, d: size, cx, cz, seg: 120, rep: 14, h: (x, z) => { const [i, d] = near(x, z); return P[i].y - .6 + Math.max(0, d - 4) * .08 + Math.sin(x * .03 + z * .02) * Math.min(1, d / 40) * 4; } }));
    { const tp = []; for (let i = 0; i < 2200; i++) { const x = cx + (rng() - .5) * size * .95, z = cz + (rng() - .5) * size * .95; const [j, d] = near(x, z); if (d < 9) continue; tp.push([x, P[j].y - .6 + Math.max(0, d - 4) * .08 + Math.sin(x * .03 + z * .02) * Math.min(1, d / 40) * 4, z, .8 + rng() * 1.3]); } W.add(C.forest(tp)); }
    { const pts = []; for (let i = 60; i < N - 60; i += 1) { if (Math.abs(P[i].k) < .02 || rng() < .55) continue; const p = P[i], sd = -Math.sign(p.k), nx = Math.cos(p.h), nz = -Math.sin(p.h); for (let rr = 0; rr < 2; rr++) { const d = sd * (Rc + 2.5 + rr * .8); pts.push([p.x + nx * d, p.y + 1.6 + rr * .3, p.z + nz * d, p.h + (sd > 0 ? -Math.PI / 2 : Math.PI / 2)]); } } W.add(C.crowd(pts, CROWD_COLS)); }
    { const p = P[finish]; const st = stands(C, p.x + Math.cos(p.h) * 14, p.y, p.z - Math.sin(p.h) * 14, p.h - Math.PI / 2, 40, 9, CROWD_COLS, { roof: 1 }); W.add(st); const B = new C.Builder(); B.box(.4, 5, .4, 0x0a0e12, p.x + Math.cos(p.h) * 3, p.y + 2.5, p.z - Math.sin(p.h) * 3); B.box(.4, 5, .4, 0x0a0e12, p.x - Math.cos(p.h) * 3, p.y + 2.5, p.z + Math.sin(p.h) * 3); B.box(6.4, 1, .4, 0x0a0e12, p.x, p.y + 5, p.z, 0, p.h, 0); W.add(B.mesh()); }
    { const p = P[0], fx = Math.sin(p.h), fz = Math.cos(p.h), hx = p.x - fx * 17, hz = p.z - fz * 17; const B = new C.Builder(); B.box(9, 4, 10, 0x1b2129, hx, p.y + 2, hz, 0, p.h, 0); B.box(9.6, .4, 10.6, 0x0a0e12, hx, p.y + 4.2, hz, 0, p.h, 0); B.box(9.62, .6, .1, 0xFF3D2E, hx + fx * 5.31, p.y + 3.6, hz + fz * 5.31, 0, p.h, 0); W.add(B.mesh()); }
    const scrP = P[finish + 30], scr = bigScreen(C, 9, 5); scr.g.position.set(scrP.x - Math.cos(scrP.h) * 12, scrP.y, scrP.z + Math.sin(scrP.h) * 12); scr.g.rotation.y = scrP.h + Math.PI / 2; W.add(scr.g);
    C.env.shadowBox(18);
    // ---- traîneau et athlètes
    const me = cfg.me, kc = { suit: me.suit, acc: me.acc, acc2: me.acc2 }, LS = me.look && me.look.sled && me.look.sled.c, sC = LS ? { b: LS[0], s: LS[1], a: LS[2] } : { b: kc.suit, s: kc.acc2, a: kc.acc };
    const sledG = new T.Group(); W.add(sledG);
    const crewA = [];
    if (sled === 'bob') {
      const B = new C.Builder(); const L = crew === 4 ? 3.8 : crew === 2 ? 2.9 : 2.6;
      B.add(new T.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), sC.b, 0, .3, L * .32, -Math.PI / 2, 0, 0, .42, .45, L * .3);
      B.box(.84, .42, L * .62, sC.b, 0, .45, -L * .05); B.box(.86, .08, L * .62, sC.s, 0, .68, -L * .05); B.box(.8, .1, L * .9, 0x2a3138, 0, .2, 0);
      for (const sd of [1, -1]) { B.box(.05, .05, L * .45, 0xc9d3db, sd * .33, .04, L * .22); B.box(.05, .05, L * .45, 0xc9d3db, sd * .33, .04, -L * .25); }
      B.box(.9, .02, .5, sC.a, 0, .67, L * .3); const m = B.mesh(C.vcMat(me.look && me.look.sled && me.look.sled.metal ? { roughness: .15, metalness: .85 } : { roughness: .3, metalness: .2 })); m.castShadow = true; sledG.add(m);
      for (let i = 0; i < crew; i++) { const a = C.athlete({ kit: 'luge', ...kc, num: i + 1, look: i === 0 ? me.look : undefined }); if (a.sled) a.sled.visible = false; a.root.position.set(0, .25, L * .12 - i * .62); sledG.add(a.root); crewA.push(a); }
    } else { const a = C.athlete({ kit: sled, ...kc, num: 1, look: me.look }); sledG.add(a.root); crewA.push(a); if (sled === 'luge' && crew === 2) { const b = C.athlete({ kit: 'luge', ...kc, num: 2 }); b.sled.visible = false; b.root.position.set(0, .2, .35); sledG.add(b.root); crewA.push(b); } }
    const pusher = sled === 'bob' ? crewA : crewA.slice(0, 1);
    const fx = spray(C, 200, { color: 0xe6f6ff, size: .12 });
    // ---- physique
    const mass = sled === 'bob' ? (crew === 4 ? 630 : crew === 2 ? 390 : 230) : sled === 'luge' ? (crew === 2 ? 130 : 105) : 115;
    const kDrag = (sled === 'bob' ? (crew === 4 ? .6 : .45) : sled === 'luge' ? .14 : .17) * .6 / mass, mu = sled === 'bob' ? .007 : .0085;
    const newState = () => ({ s: 0, v: 0, ph: 0, dph: 0, loaded: sled === 'luge', t: 0, pushQ: 0, last: -9, lastSide: 0, hits: 0, done: null, timing: false, tStart: 0 });
    let S = newState();
    function step(st, dt, I, bot) {
      at(st.s, tmp); const k = tmp.k, sl = tmp.sl;
      if (!st.loaded) { // poussée au départ
        if (I.push) { const since = st.t - st.last; let q = Math.exp(-(((since - .28) / .12) ** 2)); if (I.push === st.lastSide) q *= .3; if (since > .6) q = .6; st.last = st.t; st.lastSide = I.push; st.pushQ = q; st.v += q * (sled === 'bob' ? .62 : .75) * Math.max(0, 1 - st.v / (sled === 'bob' ? 12.2 : 11)); }
        st.v = Math.max(0, st.v - .4 * dt + G * sl * dt * .9);
        if (I.load || st.s > startS + 8) { st.loaded = true; if (!I.load) st.v *= .93; if (sled === 'skeleton') st.v *= .99; }
      } else if (sled === 'luge' && st.s < 12) { if (I.push && st.t - st.last > .2) { st.last = st.t; st.v += .5 * Math.max(0, 1 - st.v / 9); } }
      // dynamique transversale (angle sur la paroi)
      const v = st.v, gn = G * Math.cos(Math.atan(sl));
      const eq = Math.atan(-v * v * k / gn);
      let acc = (-v * v * k * Math.cos(st.ph) - gn * Math.sin(st.ph)) / Rc - 1.6 * st.dph + (I.steer || 0) * (sled === 'bob' ? 1.4 : 1.1);
      st.dph += acc * dt; st.ph += st.dph * dt;
      const mL = wallMax(k, 1), mR = wallMax(k, -1);
      let wall = 0; if (st.ph > mL - .08) { st.ph = mL - .08; if (st.dph > 0) { wall = st.dph; st.dph *= -.3; } } else if (st.ph < -mR + .08) { st.ph = -mR + .08; if (st.dph < 0) { wall = -st.dph; st.dph *= -.3; } }
      if (wall > .25) { st.hits++; if (!bot) { C.audio.sfx.clack(Math.min(.8, wall)); C.camRig.shake = Math.min(.3, wall * .2); } }
      // le long de la piste
      const N2 = Math.sqrt(gn * gn + (v * v * k) ** 2);
      let a = G * Math.sin(Math.atan(sl)) - (st.loaded ? mu * N2 : .05 * G) - kDrag * v * v - Math.abs(st.dph) * v * .035 - wall * v * .04;
      if (st.s > finish + 4) a -= 6; // freinage
      st.v = Math.max(0, st.v + a * dt); st.s += st.v * dt; st.t += dt;
      if (!st.timing && st.s >= startS) { st.timing = true; st.tStart = st.t; }
      if (st.done == null && st.s >= finish) st.done = st.t - st.tStart;
      st.eq = eq;
    }
    function botIn(st, skill = 1) { const o = { push: 0, load: false, steer: 0 }; if (!st.loaded) { if (st.t - st.last > .28 + (1 - skill) * .06) o.push = st.lastSide === 1 ? -1 : 1; o.load = st.s > startS - 2; return o; } at(st.s + Math.max(6, st.v * .55), tmp); const v = st.v, gn = G; const eqA = Math.atan(-v * v * tmp.k / gn); o.steer = clamp(((eqA - st.ph) * 2.2 - st.dph * .9) * skill, -1, 1); if (sled === 'luge' && st.s < 12) o.push = 1; return o; }
    // temps de référence
    const refRun = (() => { const st = newState(); let n = 0; while (st.done == null && n++ < 60 * 200) step(st, 1 / 60, botIn(st, 1), true); return st.done || 55; })();
    const runs = ev.runs || 4;
    const field = cfg.field.slice(0, 19).map(a => ({ ...a, tot: 0, runs: [] }));
    s_N = N;
    const myRuns = []; let run = 0, stt = 'ready', endT = 0;
    const simRun = () => field.forEach(a => { const sk = clamp(a.skill + cfg.diffK, 0, 1); const tt = refRun * (1.006 - sk * .012 + (1 - sk) * .012 + rng.gauss() * .0025 - cfg.diffK * .004); a.runs.push(tt); a.tot += tt; });
    simRun();
    const controls = [
      { id: 'steer', kind: 'stick', axis: 'x', keys: { l: ['ArrowLeft', 'KeyA'], r: ['ArrowRight', 'KeyD'] }, touch: 'stick', label: 'Pilotage', help: '← → : piloter (petites corrections)' },
      { id: 'pl', keys: ['KeyQ', 'KeyZ', 'Space'], touch: 'r3', label: 'Pousser', help: 'Espace en rythme (ou Q/Z alternés) : pousser au départ', buzz: 1 },
      { id: 'load', keys: ['ArrowDown', 'KeyS'], touch: 'r1', label: 'Monter', help: '↓ : sauter dans le traîneau', big: 1 },
    ];
    const stk = { x: 0, y: 0 }; const camP = new T.Vector3(), camL = new T.Vector3(), focus = new T.Vector3(); const tmp2 = {}; let alt = 1;
    const s = {
      controls, focus, dbg: () => ({ N, refRun, s: S.s, v: S.v }),
      tutorial: { title: E.sp.name + ' · ' + ev.name, steps: [sled === 'luge' ? 'Au départ, appuie sur <b>Espace</b> pour tirer sur les poignées puis pagayer sur la glace.' : 'Au départ, appuie sur <b>Espace</b> en rythme régulier pour pousser le plus vite possible.', sled === 'luge' ? 'Ensuite, reste allongé : chaque correction compte.' : 'Avant la fin de la zone de poussée, appuie sur <b>↓</b> pour sauter dedans. Trop tard, tu perds de la vitesse.', 'Dans les virages, le traîneau monte tout seul sur la paroi. Pilote avec <b>de petites touches ← →</b> pour suivre la bonne ligne sans osciller.', 'Chaque contact avec le haut de la paroi et chaque zigzag coûtent des centièmes.', `${runs} manches, les temps s’additionnent.`], tip: 'La ligne idéale suit l’inclinaison naturelle du virage : anticipe l’entrée, ne force pas.' },
      begin() { startRun(); },
      update(dt) {
        if (stt === 'ready') return;
        C.input.stick('steer', stk);
        let I; if (cfg.auto) I = botIn(S, .96); else { I = { steer: -stk.x, push: 0, load: C.input.hit('load') }; if (C.input.hit('pl')) { I.push = alt; alt = -alt; } }
        if (stt === 'run') { step(S, dt, I, false); if (S.done != null && stt === 'run') { stt = 'out'; endT = 0; endRun(); } }
        else if (stt === 'out') { step(S, dt, { steer: 0 }, true); endT += dt; }
        if (Math.abs(S.dph) > .4 && S.v > 10) fx.emit(focus.x, focus.y, focus.z, 0, .4, 0, 2, .5);
      },
      frame(rdt) {
        fx.update(rdt);
        at(S.s, tmp); const nx = Math.cos(tmp.h), nz = -Math.sin(tmp.h); const lat = Rc * Math.sin(S.ph), up = Rc * (1 - Math.cos(S.ph));
        sledG.position.set(tmp.x + nx * lat, tmp.y + up, tmp.z + nz * lat); sledG.rotation.set(0, 0, 0); sledG.rotation.order = 'YXZ'; sledG.rotation.y = tmp.h; sledG.rotation.x = Math.atan(tmp.sl); sledG.rotation.z = -S.ph;
        focus.copy(sledG.position);
        // poses
        crewA.forEach((a, i) => { let J; if (!S.loaded && sled !== 'luge') { const pp = (S.t * 3.4 + i * .5) % 1, sw = Math.sin(pp * 6.283); J = { py: .85, tor: 1.1, sLx: -1.3, sRx: -1.3, eL: -.4, eR: -.4, tLx: -.4 + sw * .8, tRx: -.4 - sw * .8, kL: .4 + Math.max(0, sw) * .9, kR: .4 + Math.max(0, -sw) * .9 }; a.root.position.x = sled === 'bob' ? (i % 2 ? -.62 : .62) : 0; a.root.position.y = 0; a.root.rotation.x = 0; }
          else if (sled === 'bob') { J = { py: .3, tor: i ? 1.35 : 1.05, sLx: -.9, sRx: -.9, eL: -1.2, eR: -1.2, tLx: -1.5, tRx: -1.5, kL: 2.2, kR: 2.2, hx: i ? .7 : .1 }; a.root.position.x = 0; a.root.position.y = .22; }
          else if (sled === 'luge') { J = { py: .25, tor: -1.35, hx: .55, tLx: -1.45, tRx: -1.45, kL: .05, kR: .05, sLx: .3, sRx: .3, sLz: .25, sRz: .25, eL: 0, eR: 0, by: .05 }; if (S.s < 12 && !cfg.auto) { J.tor = -.6; J.sLx = -1; J.sRx = -1; } }
          else { J = { py: .95, tor: 0, hx: -1.05, tLx: 0, tRx: 0, kL: .05, kR: .05, sLx: .12, sRx: .12, sLz: .07, sRz: .07, eL: -.05, eR: -.05, free: 1 }; }
          C.pose(a, C.J(J), 10, rdt);
          if (sled === 'luge' && S.loaded) a.body.rotation.x = 0; if (sled === 'skeleton' && S.loaded) { a.body.rotation.x = Math.PI / 2; a.body.position.y = .22; a.body.position.z = -.92; } else if (sled === 'skeleton') { a.body.rotation.x = 0; a.body.position.y = 0; a.body.position.z = -1.05; }
          if (sled === 'luge') { a.body.rotation.x = 0; }
        });
        if (sled === 'luge') crewA.forEach(a => { a.rig.rotation.x = 0; a.pel.position.y = .3; });
        // caméra : derrière le traîneau, ou caméra de virage
        at(S.s - 5.5, tmp2); const n2x = Math.cos(tmp2.h), n2z = -Math.sin(tmp2.h);
        camP.set(tmp2.x + n2x * lat * .6, tmp2.y + 1.5 + up * .7, tmp2.z + n2z * lat * .6);
        if (S.s < 5.5) { const back = 5.5 - S.s, p0 = P[0]; camP.x -= Math.sin(p0.h) * back; camP.z -= Math.cos(p0.h) * back; camP.y += back * .02; } /* avant la piste : recul dans l'axe du départ */ at(S.s + 6, tmp2); camL.set(tmp2.x, tmp2.y + .4, tmp2.z);
        if (stt === 'out' && endT > 1.5) { const p = P[finish + 10]; camP.set(p.x + Math.cos(p.h) * 9, p.y + 4, p.z - Math.sin(p.h) * 9); camL.copy(focus); }
        C.camRig.follow(camP, camL, 9, 12, rdt); C.camRig.fov = 58 + Math.min(16, S.v * .3);
        s._snd || (s._snd = { r: C.audio.loop('rumble'), i: C.audio.loop('scrape'), c: C.audio.loop('crowd') });
        s._snd.r.set(S.loaded ? Math.min(1, S.v / 35) : 0, .8 + S.v / 40); s._snd.i.set(S.loaded ? Math.min(1, S.v / 40) * .35 + Math.abs(S.dph) * .3 : 0, 1 + S.v / 60); s._snd.c.set(Math.abs(tmp.k) > .02 ? .4 : .1, 1);
        C.crowdU.uX.value = .9;
        // HUD
        const cur = S.timing ? (S.done ?? S.t - S.tStart) : 0; const lead = field.slice().sort((a, b) => a.tot - b.tot)[0];
        const myTot = myRuns.reduce((a, b) => a + b, 0) + (S.done ?? 0);
        C.ui.set('#hTL', hudTime(C, `${ev.name} · Manche ${run + 1}/${runs}`, U.fmt(cur, 2), `${kmh(S.v)} km/h · ${Math.round(Math.abs(S.ph) * 57)}° · ${S.hits} contact${S.hits > 1 ? 's' : ''}${!S.loaded && sled !== 'luge' ? ' · POUSSE !' : ''}`));
        const list = field.map(a => ({ name: a.name, country: a.country, v: a.tot })); if (run > 0 || S.done != null) list.push({ name: me.name, country: me.country, me: true, v: myTot }); list.sort((a, b) => a.v - b.v);
        C.ui.set('#hTR', hudList(C, run ? 'Cumul' : 'Manche 1', list.slice(0, 6).map((a, i) => ({ pos: i + 1, name: a.name, country: a.country, me: a.me, val: U.fmt(a.v, 2) }))));
        C.ui.set('#hBot', !S.loaded && sled !== 'luge' && stt === 'run' ? C.ui.gauge('gp', 'Poussée', Math.round(S.pushQ * 100) + ' %', S.v / 12, S.pushQ > .7 ? 'var(--green)' : null) + C.ui.gauge('gs', 'Zone de départ', Math.max(0, startS + 8 - S.s).toFixed(0) + ' m', S.s / (startS + 8), 'var(--ice)', (startS - 2) / (startS + 8)) : S.loaded && stt === 'run' ? C.ui.gauge('gl', 'Ligne', Math.abs(S.ph - (S.eq || 0)) < .15 ? 'bonne' : 'à corriger', .5 + clamp(S.ph - (S.eq || 0), -1, 1) / 2, Math.abs(S.ph - (S.eq || 0)) < .15 ? 'var(--green)' : 'var(--gold)', .5) : '');
        scr.draw([ev.name.toUpperCase() + ' · M' + (run + 1), ...list.slice(0, 4).map((a, i) => `${i + 1}. ${a.name}  ${U.fmt(a.v, 2)}`)], list.slice(0, 4).findIndex(a => a.me) + 1);
      },
      dispose() { if (s._snd) { s._snd.r.stop(); s._snd.i.stop(); s._snd.c.stop(); } },
    };
    async function startRun() { S = newState(); stt = 'ready'; at(0, tmp); C.camRig.snap(new T.Vector3(tmp.x - Math.sin(tmp.h) * 6, tmp.y + 2.5, tmp.z - Math.cos(tmp.h) * 6), new T.Vector3(tmp.x, tmp.y, tmp.z)); C.ui.msg(`Manche ${run + 1}`, '', 1.5); await C.wait(1); await C.ui.countdown(3); stt = 'run'; }
    function endRun() {
      const tt = S.done; myRuns.push(tt); const myTot = myRuns.reduce((a, b) => a + b, 0);
      const pl = field.filter(a => a.runs[run] < tt).length + 1; C.ui.msg(U.fmt(tt, 2), `${pl}${pl === 1 ? 'er' : 'e'} de la manche · cumul ${U.fmt(myTot, 2)}`, 3.5); C.audio.sfx[pl <= 3 ? 'cheer' : 'horn'](.5);
      setTimeout(() => { run++; if (run < runs) { simRun(); startRun(); } else C.finish({ kind: 'time', entries: fieldEntries(C, [...field.map(a => ({ ...a, val: a.tot, detail: a.runs.map(x => U.fmt(x, 2)).join(' · ') })), { name: me.name, country: me.country, me: true, val: myTot, detail: myRuns.map(x => U.fmt(x, 2)).join(' · ') }]), note: `${runs} manches cumulées` }); }, 3800);
    }
    return s;
  },
};
