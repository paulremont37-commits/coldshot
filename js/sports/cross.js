// Snowboard cross et ski cross : manches à quatre, sauts, bosses, virages relevés
import { stands, arch, bigScreen, flagRow, hudTime, hudList, kmh, athleteFor, spray, CROWD_COLS } from './lib.js';
import { CODES } from '../data.js';
const T = window.THREE, G = 9.81;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const wrapA = a => { while (a > Math.PI) a -= 6.283185; while (a < -Math.PI) a += 6.283185; return a; };

function buildCourse(C, rng) {
  // tracé en plan : virages relevés alternés
  const pts = [new T.Vector3(0, 0, -30), new T.Vector3(0, 0, 0)]; let x = 0, z = 0, side = rng() < .5 ? 1 : -1;
  for (let i = 0; i < 9; i++) { z += 70 + rng() * 25; x = side * (14 + rng() * 14); pts.push(new T.Vector3(x, 0, z)); side = -side; }
  z += 80; pts.push(new T.Vector3(0, 0, z), new T.Vector3(0, 0, z + 60));
  const cv = new T.CatmullRomCurve3(pts, false, 'centripetal'); const L = cv.getLength(), N = Math.round(L / 1); const P = cv.getSpacedPoints(N);
  const X = new Float32Array(N + 1), Z = new Float32Array(N + 1), PSI = new Float32Array(N + 1), K = new Float32Array(N + 1), Y = new Float32Array(N + 1);
  for (let i = 0; i <= N; i++) { X[i] = P[i].x; Z[i] = P[i].z; }
  for (let i = 0; i <= N; i++) { const a = Math.max(0, i - 1), b = Math.min(N, i + 1); PSI[i] = Math.atan2(X[b] - X[a], Z[b] - Z[a]); }
  for (let i = 0; i <= N; i++) { const a = Math.max(0, i - 3), b = Math.min(N, i + 3); K[i] = wrapA(PSI[b] - PSI[a]) / Math.max(1, b - a); }
  // profil : pente de base + rollers + sauts (montée douce, chute raide)
  const feats = []; for (let s = 45; s < L - 70; s += 22 + rng() * 18) { if (Math.abs(K[Math.round(s)]) > .012) continue; const kick = rng() < .4; feats.push([s, kick ? 2 + rng() * .8 : .9 + rng() * .5, kick ? 9 : 6 + rng() * 3, kick]); }
  const shape = (t, kick) => t < 0 || t > 1 ? 0 : kick ? (t < .78 ? Math.sin(t / .78 * Math.PI / 2) : Math.cos((t - .78) / .22 * Math.PI / 2)) : (1 - Math.cos(t * 2 * Math.PI)) / 2;
  for (let i = 0; i <= N; i++) { const s = i; let y = -s * .21 + (s < 0 ? 0 : 0); if (s < 25) y = -s * .45 + 25 * (.45 - .21); for (const f of feats) if (s > f[0] && s < f[0] + f[2]) y += f[1] * shape((s - f[0]) / f[2], f[3]); if (s > L - 60) y += (s - (L - 60)) * .17; Y[i] = y; }
  const at = (s, o) => { s = clamp(s, 0, N - .001); const i = s | 0, u = s - i; o.x = X[i] + (X[i + 1] - X[i]) * u; o.z = Z[i] + (Z[i + 1] - Z[i]) * u; o.y = Y[i] + (Y[i + 1] - Y[i]) * u; o.psi = PSI[i] + wrapA(PSI[i + 1] - PSI[i]) * u; o.k = K[i] + (K[i + 1] - K[i]) * u; return o; };
  const yAt = s => { s = clamp(s, 0, N - .001); const i = s | 0, u = s - i; return Y[i] + (Y[i + 1] - Y[i]) * u; };
  return { L: N, X, Z, Y, PSI, K, at, yAt, feats, W: 9 };
}

export default {
  async create(C, E, cfg) {
    const { U } = C, ev = E.ev, rng = U.rng(cfg.seed), W = C.world, board = !!ev.board;
    const CR = buildCourse(C, rng);
    const bank = s => { const k = CR.K[Math.round(clamp(s, 0, CR.L))]; return clamp(-k * 26, -.75, .75); }; // inclinaison des virages
    // maillage : ruban avec virages relevés
    const sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const EDGE = CR.W / 2 + 18;
    const ribY = (ty, b, d) => { const ad = Math.abs(d); if (ad <= CR.W / 2 + 3) return ty - d * Math.tan(b) + (ad > CR.W / 2 ? (ad - CR.W / 2) * 1.1 : 0); const top = ty - Math.sign(d) * (CR.W / 2 + 3) * Math.tan(b) + 3.3, f = ty + (ad - CR.W / 2 - 2) * .22; return top + (f - top) * sm(CR.W / 2 + 6, EDGE, ad); };
    const COLS = (() => { const o = [1.5, 4, 8, 12, 15].map(v => CR.W / 2 + 3 + v), inn = Array.from({ length: 9 }, (_, j) => (j / 8 - .5) * (CR.W + 6)); return [...o.map(v => -v).reverse(), ...inn, ...o]; })();
    { const n = CR.L + 1, nc = COLS.length, P = new Float32Array(n * nc * 3), idx = []; const tmp = {};
      for (let i = 0; i < n; i++) { CR.at(i, tmp); const nx = Math.cos(tmp.psi), nz = -Math.sin(tmp.psi), b = bank(i); for (let j = 0; j < nc; j++) { const d = COLS[j]; P.set([tmp.x + nx * d, ribY(tmp.y, b, d), tmp.z + nz * d], (i * nc + j) * 3); } }
      for (let i = 0; i < n - 1; i++) for (let j = 0; j < nc - 1; j++) { const a = i * nc + j, b = a + nc; idx.push(a, b, a + 1, a + 1, b, b + 1); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setIndex(idx); g.computeVertexNormals(); C.faceUp(g);
      const m = new T.MeshStandardMaterial({ map: C.TEX.groomed(), roughness: .75 }); m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_UV\nvec3 wpT=(modelMatrix*vec4(position,1.)).xyz; vec3 wnT=normalize((modelMatrix*vec4(normal,0.)).xyz); vUv=abs(wnT.y)>.6?wpT.xz/7.:(abs(wnT.x)>abs(wnT.z)?wpT.yz/7.:wpT.yx/7.);\n#endif'); };
      C.glint(m); const mesh = new T.Mesh(g, m); mesh.receiveShadow = true; W.add(mesh); }
    // terrain, filets, public, arrivée
    const near = (x, z) => { let bi = 0, bd = 1e18; for (let i = 0; i <= CR.L; i += 3) { const d = (CR.X[i] - x) ** 2 + (CR.Z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } } return [bi, Math.sqrt(bd)]; };
    W.add(C.terrain({ w: 420, d: CR.Z[CR.L] + 200, cz: CR.Z[CR.L] / 2, seg: 110, rep: 14, h: (x, z) => { const [i, d] = near(x, z); return CR.Y[i] + Math.max(0, d - CR.W / 2 - 2) * .22 - (d < EDGE - 1.5 ? 12 : 0); } }));
    { const tp = []; for (let i = 0; i < 1100; i++) { const x = (rng() - .5) * 400, z = -40 + rng() * (CR.Z[CR.L] + 160); const [j, d] = near(x, z); if (d < EDGE + 4) continue; tp.push([x, CR.Y[j] + (d - CR.W / 2 - 2) * .22, z, .9 + rng() * 1.2]); } W.add(C.forest(tp)); }
    { const pts = [], tmp = {}; for (let s = 30; s < CR.L; s += 1.2) { CR.at(s, tmp); const nx = Math.cos(tmp.psi), nz = -Math.sin(tmp.psi); for (const sd of [-1, 1]) if (rng() < .45) { const d = sd * (CR.W / 2 + 4.6 + rng() * 1.2); pts.push([tmp.x + nx * d, ribY(tmp.y, bank(s), d), tmp.z + nz * d, tmp.psi + (sd > 0 ? -Math.PI / 2 : Math.PI / 2)]); } } W.add(C.crowd(pts, CROWD_COLS)); }
    { const tmp = {}, bp = []; for (let s = 20; s < CR.L - 10; s += 10) { CR.at(s, tmp); const nx = Math.cos(tmp.psi), nz = -Math.sin(tmp.psi); for (const sd of [-1, 1]) { const d = sd * (CR.W / 2 + 3.3); bp.push([tmp.x + nx * d, ribY(tmp.y, bank(s), d) - .05, tmp.z + nz * d, tmp.psi - sd * Math.PI / 2, sd]); } } W.add(C.boards(bp.filter(b => b[4] > 0), { w: 9.4 })); W.add(C.boards(bp.filter(b => b[4] < 0), { w: 9.4, off: 2 })); }
    const ft = {}; CR.at(CR.L - 50, ft); const ar = arch(C, CR.W + 4, 6, 'ARRIVÉE'); ar.position.set(ft.x, ft.y, ft.z); ar.rotation.y = ft.psi; W.add(ar);
    CR.at(CR.L - 8, ft); W.add(stands(C, ft.x + 20, ft.y, ft.z, -Math.PI / 2, 50, 10, CROWD_COLS, { roof: 1 })); W.add(stands(C, ft.x - 20, ft.y, ft.z, Math.PI / 2, 50, 10, CROWD_COLS, { roof: 1 }));
    const scr = bigScreen(C, 9, 5); scr.g.position.set(ft.x, ft.y, ft.z + 30); scr.g.rotation.y = Math.PI; W.add(scr.g);
    // portillon de départ
    // départ : portillons au sol, sans obstacle sur la trajectoire
    { const B = new C.Builder(), t0 = {}; CR.at(0, t0); const nx = Math.cos(t0.psi), nz = -Math.sin(t0.psi); for (const sd of [-1, 1]) { const d = sd * (CR.W / 2 + .6); B.box(.15, 1.4, .15, 0x1b2129, t0.x + nx * d, t0.y + .7, t0.z + nz * d); } B.box(CR.W + 1.4, .4, .15, 0xFF3D2E, t0.x, t0.y + 3.2, t0.z, 0, t0.psi, 0); for (const sd of [-1, 1]) { const d = sd * (CR.W / 2 + .6); B.box(.15, 3.2, .15, 0x1b2129, t0.x + nx * d, t0.y + 1.6, t0.z + nz * d); } const m = B.mesh(); m.castShadow = true; W.add(m); }
    C.env.shadowBox(28);
    // ---- manches
    const me = cfg.me, pool = cfg.field.slice(0, 15);
    const rounds = ['Quart de finale', 'Demi-finale', 'Finale'];
    let roundI = 0, eliminated = false, finalPlace = 0;
    const others = pool.slice(); // adversaires disponibles
    let racers = [], ath = [];
    const fx = spray(C, 400);
    const tmp = {}, tmp2 = {}, focus = new T.Vector3(), camP = new T.Vector3(), camL = new T.Vector3();
    let st = 'ready', t = 0, finOrder = [];
    function setupHeat() {
      ath.forEach(a => { W.remove(a.root); if (a.shadowBlob) W.remove(a.shadowBlob); C.disposeTree(a.root); }); ath = [];
      const opp = []; for (let i = 0; i < 3; i++) opp.push(others.splice(Math.floor(rng() * others.length), 1)[0]);
      const lanes = [-3, -1, 1, 3]; const order = [0, 1, 2, 3].sort(() => rng() - .5);
      racers = [{ me: true, a: { ...me, skill: 1 } }, ...opp.map(a => ({ a }))].map((r, i) => Object.assign(r, { s: 1.5, d: lanes[order[i]], v: 0, y: CR.yAt(1.5), vy: 0, air: false, fin: null, fell: false, fallT: 0, absorb: 0, skill: r.me ? 1 : clamp(r.a.skill + cfg.diffK, 0, 1), tuck: false, lane: lanes[order[i]] }));
      ath = racers.map(r => { const m = athleteFor(C, r.me ? { ...me, me: 1 } : r.a, board ? 'board' : 'alpine', { tag: !r.me }); W.add(m.root); return m; });
      t = 0; finOrder = []; st = 'ready';
      C.camRig.snap(new T.Vector3(0, CR.yAt(0) + 4, -9), new T.Vector3(0, CR.yAt(10), 12));
    }
    setupHeat();
    function aiCtl(r) {
      const o = { steer: 0, tuck: true, absorb: false, push: t < 2.5 };
      CR.at(r.s + 14, tmp); const k = tmp.k; const want = clamp(k * 120, -3.2, 3.2) * -1; let tgt = want;
      // dépasser : décaler si quelqu'un est juste devant
      for (const q of racers) { if (q === r || q.fell) continue; const ds = q.s - r.s; if (ds > 0 && ds < 5 && Math.abs(q.d - r.d) < 1.2) tgt = q.d + (q.d > 0 ? -2 : 2); }
      o.steer = clamp((tgt - r.d) * .8, -1, 1);
      // absorber les bosses : appuyer sur la face aval
      const g = CR.yAt(r.s + 1.5) - CR.yAt(r.s); o.absorb = g < -.35 && rng() < .5 + r.skill * .5;
      return o;
    }
    function stepR(r, dt, I) {
      if (r.fin != null) { r.v *= 1 - dt * .9; r.s += r.v * dt; r.y = CR.yAt(r.s); return; }
      if (r.fell) { r.fallT += dt; r.v *= 1 - dt * 1.5; r.s += r.v * dt; r.y = CR.yAt(r.s); if (r.fallT > 2.5) { r.fell = false; r.fallT = 0; r.v = 3; } return; }
      const k = CR.K[Math.round(clamp(r.s, 0, CR.L))];
      if (r.air) { r.vy -= G * dt; r.s += r.v * dt; r.y += r.vy * dt; const gy = CR.yAt(r.s); if (r.y <= gy) { const gs = (CR.yAt(r.s + .5) - CR.yAt(r.s - .5)); const imp = gs * r.v - r.vy; r.air = false; r.y = gy; r.vy = gs * r.v; const loss = Math.max(0, imp - 2.5) * .04 * (I.absorb ? .5 : 1); r.v *= 1 - loss; if (imp > 10.5 && !I.absorb) { r.fell = true; } r.land = imp; } return; }
      const gs = (CR.yAt(r.s + .5) - CR.yAt(r.s - .5)), sl = Math.atan(-gs);
      let a = G * Math.sin(sl) - .05 * G * Math.cos(sl) - (I.tuck ? .0022 : .0045) * r.v * r.v;
      // drafting
      for (const q of racers) { if (q === r) continue; const ds = q.s - r.s; if (ds > 0 && ds < 6 && Math.abs(q.d - r.d) < 1.2) a += .0016 * r.v * r.v * (1 - ds / 6); }
      if (I.push && r.s < 20) a += 3.2;
      // pomper les bosses : absorber dans les descentes accélère
      if (I.absorb && gs < -.2) a += 1.4 * (-gs); if (!I.absorb && gs < -.45 && r.v > 9) a -= .8;
      // virage relevé : trop vite à l'extérieur => dérapage
      const R = 1 / Math.max(.004, Math.abs(k)), vmax = Math.sqrt(R * G * (1.1 + Math.abs(bank(r.s)) * 1.6));
      if (r.v > vmax) { a -= (r.v - vmax) * 1.5; r.d += -Math.sign(k) * (r.v - vmax) * .25 * dt * 6; }
      r.v = Math.max(0, r.v + a * dt);
      r.d = clamp(r.d + (I.steer || 0) * 3.2 * dt, -CR.W / 2 + .6, CR.W / 2 - .6);
      // l'intérieur du virage est plus court
      const f = 1 + k * r.d * -1 * .9; const prevY = r.y; r.s += r.v * dt / clamp(f, .8, 1.25);
      const gy = CR.yAt(r.s), vyNow = (gy - prevY) / dt, yb = prevY + r.vy * dt - .5 * G * dt * dt;
      if (yb > gy + .03 && r.vy > vyNow + .5) { r.air = true; if (I.absorb) r.vy *= .5; r.y = yb; } else { r.y = gy; r.vy = vyNow; }
    }
    function collide() { for (let i = 0; i < racers.length; i++) for (let j = i + 1; j < racers.length; j++) { const a = racers[i], b = racers[j]; if (a.fin != null || b.fin != null) continue; const ds = b.s - a.s, dd = b.d - a.d; if (Math.abs(ds) < 1.3 && Math.abs(dd) < .95) { const back = ds > 0 ? a : b, front = ds > 0 ? b : a; back.v = Math.min(back.v, front.v * .97); const push = (.95 - Math.abs(dd)) * .5 * Math.sign(dd || 1); a.d -= push; b.d += push; if (Math.abs(a.v - b.v) > 4.5 && rng() < .35) { back.fell = true; C.audio.sfx.thud(.6); } else C.audio.sfx.clack(.3); } } }
    const controls = [
      { id: 'steer', kind: 'stick', axis: 'x', keys: { l: ['ArrowLeft', 'KeyA'], r: ['ArrowRight', 'KeyD'] }, touch: 'stick', label: 'Ligne', help: '← → : changer de ligne' },
      { id: 'absorb', keys: ['ArrowDown', 'KeyS'], touch: 'r1', label: 'Absorber', help: '↓ : absorber / pomper les bosses (face aval)', big: 1 },
      { id: 'up', keys: ['ArrowUp', 'KeyW'], touch: 'r2', label: 'Relever', help: '↑ : se relever (plus stable, plus lent)' },
      { id: 'go', keys: ['Space'], touch: 'r3', label: 'Pousser', help: 'Espace : pousser au départ' },
    ];
    const stk = { x: 0, y: 0 };
    const pi = { steer: 0, tuck: true, absorb: false, push: false };
    const s = {
      controls, focus,
      tutorial: { title: E.ev.name, steps: ['Au départ, appuie vite sur <b>Espace</b> pour pousser hors du portillon.', '<b>← →</b> pour choisir ta ligne : l’intérieur des virages est plus court, mais trop vite tu glisses vers l’extérieur.', 'Dans la <b>face aval</b> des bosses, appuie sur <b>↓</b> pour pomper et gagner de la vitesse. Avant un saut, absorbe pour ne pas t’envoler trop loin.', 'Reste dans le sillage pour l’aspiration, puis déborde. Les contacts peuvent te faire tomber.', 'Les deux premiers passent au tour suivant : quart, demi, finale.'], tip: 'Tu peux te relever (↑) pour plus de stabilité, mais tu perds de la vitesse.' },
      begin() { startHeat(); },
      update(dt) {
        if (st === 'ready') return;
        t += dt;
        C.input.stick('steer', stk);
        if (cfg.auto) Object.assign(pi, aiCtl(racers[0])); else { pi.steer = -stk.x; pi.absorb = C.input.down('absorb'); pi.tuck = !C.input.down('up'); pi.push = C.input.down('go') || C.input.hit('go'); }
        if (st !== 'race') return;
        for (const r of racers) { stepR(r, dt, r.me ? pi : aiCtl(r)); if (r.fin == null && r.s >= CR.L - 50) { r.fin = t; finOrder.push(r); if (r.me) C.audio.sfx.cheer(.5); } }
        collide();
        if (racers[0].land > 4) { fx.emit(0, 0, 0, 0, 0, 0, 0); racers[0].land = 0; }
        if (racers.every(r => r.fin != null) || racers[0].fin != null && t > racers[0].fin + 6) { racers.forEach(r => { if (r.fin == null) { r.fin = t + 5 + (CR.L - r.s) / 8; finOrder.push(r); } }); endHeat(); }
      },
      frame(rdt) {
        fx.update(rdt);
        racers.forEach((r, i) => {
          const m = ath[i]; CR.at(r.s, tmp); const nx = Math.cos(tmp.psi), nz = -Math.sin(tmp.psi), b = bank(r.s); const x = tmp.x + nx * r.d, z = tmp.z + nz * r.d, y = r.y - r.d * Math.tan(b);
          m.root.position.set(x, y, z); const gs = CR.yAt(r.s + .5) - CR.yAt(r.s - .5); m.root.rotation.set(r.air ? .1 : Math.atan(-gs), tmp.psi, -b * .8);
          let J; if (r.fell) J = { py: .45, tor: .8, bz: 1.3, by: -.35, kL: 1.2, sLx: -2 }; else if (r.air) J = board ? { py: .7, tor: .45, tLz: .2, tRz: .2, tLx: -.8, tRx: -.8, kL: 1.4, kR: 1.4, sLz: 1, sRz: 1 } : { py: .66, tor: .9, tLx: -1, tRx: -1, kL: 1.6, kR: 1.6, sLx: -.9, sRx: -.9, eL: -1.2, eR: -1.2, poL: 1, poR: 1 };
          else J = board ? { py: .74, tor: .35, tLz: .2, tRz: .2, tLx: -.5, tRx: -.5, kL: .9, kR: .9, sLx: -.5, sRx: -.5, sLz: .7, sRz: .7, eL: -.6, eR: -.6 } : { py: .6, tor: 1.15, tLx: -1.1, tRx: -1.1, kL: 1.7, kR: 1.7, sLx: -1.1, sRx: -1.1, eL: -1.6, eR: -1.6, poL: 1.2, poR: 1.2 };
          if (t < 2.5 && st === 'race' && !r.air) J = board ? { py: .8, tor: .7, sLx: -1.6 + Math.sin(t * 9) * 1, sRx: -1.6 - Math.sin(t * 9) * 1, tLz: .2, tRz: .2, tLx: -.4, tRx: -.4, kL: .7, kR: .7 } : { py: .8, tor: .9, sLx: -1.4 + Math.sin(t * 8) * 1.2, sRx: -1.4 + Math.sin(t * 8) * 1.2, poL: .8, poR: .8, tLx: -.5, tRx: -.5, kL: .7, kR: .7 };
          C.pose(m, C.J(J), 14, rdt); C.placeShadow(m, x, CR.yAt(r.s) - r.d * Math.tan(b), z, 1);
          if (r.me) focus.set(x, y, z);
          if (m.tag) m.tag.visible = !r.me;
          if (!r.air && r.v > 6 && Math.abs(CR.K[Math.round(clamp(r.s, 0, CR.L))]) > .01 && rng() < .5) fx.emit(x, y + .05, z, 0, 1, 0, 2, 1);
        });
        const P1 = racers[0]; CR.at(P1.s - 7, tmp); CR.at(P1.s + 6, tmp2);
        const fin = P1.fin != null && t > P1.fin + 1;
        if (fin) { CR.at(CR.L - 20, tmp); camP.set(tmp.x + 14, tmp.y + 5, tmp.z); camL.copy(focus); C.camRig.follow(camP, camL, 2, 5, rdt); }
        else { camP.set(tmp.x + Math.cos(tmp.psi) * P1.d * .5, Math.max(tmp.y, P1.y) + 3.4, tmp.z - Math.sin(tmp.psi) * P1.d * .5); camL.set(tmp2.x, tmp2.y + .6, tmp2.z); C.camRig.follow(camP, camL, 6, 8, rdt); }
        C.camRig.fov = 62 + Math.min(16, P1.v * .5);
        s._snd || (s._snd = { g: C.audio.loop('glide'), c: C.audio.loop('crowd') }); s._snd.g.set(P1.air ? 0 : Math.min(1, P1.v / 20) * .6, .8 + P1.v / 25); s._snd.c.set(.35, 1);
        C.crowdU.uX.value = .8;
        const order = racers.slice().sort((a, b) => (a.fin ?? 1e9) - (b.fin ?? 1e9) || b.s - a.s); const pos = order.indexOf(P1) + 1;
        C.ui.set('#hTL', hudTime(C, `${E.ev.name} · ${rounds[roundI]}`, `${pos}<small style="font-size:20px">${pos === 1 ? 'er' : 'e'}</small>`, `${U.fmt(st === 'ready' ? 0 : P1.fin ?? t, 1)} · ${kmh(P1.v)} km/h${P1.air ? ' · EN L’AIR' : ''}`));
        C.ui.set('#hTR', hudList(C, 'Manche', order.map((r, i) => ({ pos: i + 1, name: r.me ? me.name : r.a.name, country: r.me ? me.country : r.a.country, me: r.me, val: r.fell ? 'chute' : r.fin != null ? U.fmt(r.fin, 2) : '' }))));
        C.ui.set('#hBot', st === 'race' && t < 5 ? C.ui.keys([['Espace', 'pousser'], ['←+→', 'ligne'], ['↓', 'absorber']]) : '');
        scr.draw([E.ev.name.toUpperCase() + ' · ' + rounds[roundI].toUpperCase(), ...order.map((r, i) => `${i + 1}. ${r.me ? me.name : r.a.name}`)], pos);
      },
      dispose() { if (s._snd) { s._snd.g.stop(); s._snd.c.stop(); } },
    };
    async function startHeat() { C.ui.msg(rounds[roundI], 'Les deux premiers se qualifient', 2.2); await C.wait(1.6); await C.ui.countdown(3); st = 'race'; t = 0; C.audio.sfx.horn(); }
    function endHeat() {
      if (st !== 'race') return; st = 'end';
      const pos = finOrder.indexOf(racers[0]) + 1;
      if (roundI === 2) { finalPlace = pos; C.ui.msg(`${pos}${pos === 1 ? 'er' : 'e'} de la finale`, '', 3); setTimeout(finishAll, 3200); return; }
      if (pos <= 2) { C.ui.msg('Qualifié !', `${pos}${pos === 1 ? 'er' : 'e'} de la manche`, 3); setTimeout(() => { roundI++; setupHeat(); startHeat(); }, 3400); }
      else { eliminated = true; finalPlace = roundI === 0 ? 8 + pos : 4 + pos; C.ui.msg('Éliminé', `${pos}e de la manche`, 3); setTimeout(finishAll, 3200); }
    }
    function finishAll() {
      // classement final simulé pour les autres (par niveau)
      const all = pool.map(a => ({ name: a.name, country: a.country, sk: a.skill + rng.gauss() * .12 })).sort((a, b) => b.sk - a.sk);
      const ents = []; let k = 0; for (let p = 1; p <= 16; p++) { if (p === finalPlace) ents.push({ name: me.name, country: me.country, me: true, val: p, disp: p + (p === 1 ? 'er' : 'e') }); else { const a = all[k++]; if (a) ents.push({ name: a.name, country: a.country, val: p, disp: p + (p === 1 ? 'er' : 'e') }); } }
      C.finish({ kind: 'time', entries: ents.map(e => ({ ...e, val: e.val })), note: eliminated ? `Éliminé en ${rounds[roundI].toLowerCase()}` : 'Finale à quatre', placeOnly: 1 });
    }
    return s;
  },
};
