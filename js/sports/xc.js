// Ski de fond (et moteur de course en boucle réutilisé par le combiné nordique)
import { stands, arch, bigScreen, flagRow, hudTime, hudList, fieldEntries, kmh, athleteFor, spray, CROWD_COLS } from './lib.js';
import { CODES } from '../data.js';
const T = window.THREE, G = 9.81;
const wrapA = a => { while (a > Math.PI) a -= 6.283185; while (a < -Math.PI) a += 6.283185; return a; };

// ---------------------------------------------------------------- tracé en boucle
export function buildLoop(C, rng, o) { // o: {L, amp, stadium}
  const { U } = C; const n = 14, pts = [];
  // départ/arrivée : ligne droite du stade le long de z, puis boucle dans la forêt
  const R = o.L / 6.6; const ph = rng() * 6;
  for (let i = 0; i < n; i++) { const a = i / n * 6.283; const rr = R * (1 + .32 * Math.sin(a * 2 + ph) + .18 * Math.sin(a * 3 + ph * 2) + (rng() - .5) * .16); pts.push(new T.Vector3(Math.cos(a) * rr * 1.25, 0, Math.sin(a) * rr)); }
  // aplatir la portion stade (autour de a=0 => x>0,z≈0) en une ligne droite
  const sx = pts[0].x; pts[0].set(sx, 0, 0); pts[1].set(sx - 6, 0, 70); pts[n - 1].set(sx - 6, 0, -70);
  const curve = new T.CatmullRomCurve3(pts, true, 'centripetal');
  const Lr = curve.getLength(), N = Math.round(Lr / 2); const P = curve.getSpacedPoints(N); P.pop();
  // début de la boucle au milieu de la ligne droite (z=0)
  let bi = 0, bd = 1e9; P.forEach((p, i) => { const d = Math.abs(p.z) + Math.abs(p.x - sx) * .2; if (d < bd) { bd = d; bi = i; } }); const Q = P.slice(bi).concat(P.slice(0, bi));
  const ds = Lr / N, F = () => new Float32Array(N), x = F(), y = F(), z = F(), psi = F(), g = F(), k = F();
  const amp = o.amp, ph2 = [rng() * 6, rng() * 6, rng() * 6];
  for (let i = 0; i < N; i++) { x[i] = Q[i].x; z[i] = Q[i].z; const s = i / N, win = U.smooth(.06, .16, s) * (1 - U.smooth(.86, .95, s)); y[i] = win * amp * (.55 * Math.sin(s * 6.283 * 2 + ph2[0]) + .35 * Math.sin(s * 6.283 * 3 + ph2[1]) + .25 * Math.sin(s * 6.283 * 5 + ph2[2]) + .3); }
  for (let i = 0; i < N; i++) { const a = (i - 1 + N) % N, b = (i + 1) % N; psi[i] = Math.atan2(x[b] - x[a], z[b] - z[a]); g[i] = (y[b] - y[a]) / (2 * ds); }
  for (let i = 0; i < N; i++) { const a = (i - 2 + N) % N, b = (i + 2) % N; k[i] = wrapA(psi[b] - psi[a]) / (4 * ds); }
  const tr = { L: Lr, N, ds, x, y, z, psi, g, k, W: o.W || 6 };
  tr.at = (s, out) => { s = ((s % Lr) + Lr) % Lr; const f = s / ds, i = f | 0, j = (i + 1) % N, u = f - i; out.x = x[i] + (x[j] - x[i]) * u; out.y = y[i] + (y[j] - y[i]) * u; out.z = z[i] + (z[j] - z[i]) * u; out.psi = psi[i] + wrapA(psi[j] - psi[i]) * u; out.g = g[i] + (g[j] - g[i]) * u; out.k = k[i] + (k[j] - k[i]) * u; return out; };
  let dp = 0; for (let i = 0; i < N; i++) { const d = y[(i + 1) % N] - y[i]; if (d > 0) dp += d; } tr.climb = dp;
  return tr;
}
// terrain autour du tracé (hauteur raccordée à la piste)
export function loopTerrain(C, tr, o = {}) {
  const { U } = C; const size = o.size || 900, seg = o.seg || 150;
  let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9; for (let i = 0; i < tr.N; i++) { minx = Math.min(minx, tr.x[i]); maxx = Math.max(maxx, tr.x[i]); minz = Math.min(minz, tr.z[i]); maxz = Math.max(maxz, tr.z[i]); }
  const cx = (minx + maxx) / 2, cz = (minz + maxz) / 2;
  // grille d'accélération pour trouver l'échantillon le plus proche
  const cell = 20, gw = Math.ceil(size / cell) + 2, grid = new Map(); for (let i = 0; i < tr.N; i++) { const gx = Math.floor((tr.x[i] - cx + size / 2) / cell), gz = Math.floor((tr.z[i] - cz + size / 2) / cell); const kk = gx * 9999 + gz; if (!grid.has(kk)) grid.set(kk, []); grid.get(kk).push(i); }
  const near = (x, z) => { const gx = Math.floor((x - cx + size / 2) / cell), gz = Math.floor((z - cz + size / 2) / cell); let bd = 1e18, bi = 0; for (let r = 0; r < 6 && bd > (r * cell) ** 2; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const L = grid.get((gx + a) * 9999 + gz + b); if (!L) continue; for (const i of L) { const d = (tr.x[i] - x) ** 2 + (tr.z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } } } if (bd === 1e18) { for (let i = 0; i < tr.N; i += 3) { const d = (tr.x[i] - x) ** 2 + (tr.z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } } } return [bi, Math.sqrt(bd)]; };
  const noise = (x, z) => Math.sin(x * .021 + 1.3) * Math.cos(z * .018) * 6 + Math.sin(x * .055 + z * .043) * 2.2 + Math.sin(z * .09 - x * .03) * .8;
  const h = (x, z) => { const [i, d] = near(x, z); const ty = tr.y[i] - .02, w = U.smooth(tr.W / 2 + 1, tr.W / 2 + 26, d); return U.lerp(ty, ty * .6 + noise(x, z) + (d - tr.W) * .05, w); };
  const mesh = C.terrain({ w: size, d: size, cx, cz, seg, h, rep: 12 });
  return { mesh, h, near, cx, cz, size };
}
export function trackRibbon(C, tr, o = {}) { // ruban de piste damée (+ traces de classique)
  const N = tr.N, W = o.W || tr.W, P = new Float32Array((N + 1) * 2 * 3), UV = new Float32Array((N + 1) * 2 * 2), idx = [];
  for (let i = 0; i <= N; i++) { const j = i % N, nx = Math.cos(tr.psi[j]), nz = -Math.sin(tr.psi[j]); P.set([tr.x[j] + nx * W / 2, tr.y[j] + .03, tr.z[j] + nz * W / 2, tr.x[j] - nx * W / 2, tr.y[j] + .03, tr.z[j] - nz * W / 2], i * 6); UV.set([0, i * tr.ds / 4, 1, i * tr.ds / 4], i * 4); if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('uv', new T.BufferAttribute(UV, 2)); g.setIndex(idx); g.computeVertexNormals(); C.faceUp(g);
  const tex = C.ctex(128, 128, (c, w, h) => { c.fillStyle = '#eef3f8'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 3) { c.fillStyle = `rgba(150,170,195,${y % 6 ? .06 : .13})`; c.fillRect(0, y, w, 1.5); } if (o.classic) for (const cxp of [.22, .32, .68, .78]) { c.fillStyle = 'rgba(120,140,165,.45)'; c.fillRect(cxp * w - 2, 0, 4, h); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(cxp * w + 2, 0, 1, h); } c.fillStyle = 'rgba(120,140,170,.12)'; c.fillRect(0, 0, 4, h); c.fillRect(w - 4, 0, 4, h); }, 'trk' + (o.classic ? 'c' : 's'), true);
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ map: tex, roughness: .82, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = true; return m;
}
export function decorLoop(C, tr, TR, rng, o = {}) {
  const W = C.world, { U } = C;
  // forêt autour (pas sur la piste ni dans le stade)
  const tp = []; for (let i = 0; i < 2600; i++) { const x = TR.cx + (rng() - .5) * TR.size * .95, z = TR.cz + (rng() - .5) * TR.size * .95; const [, d] = TR.near(x, z); if (d < tr.W / 2 + 6 + rng() * 6) continue; if (x > tr.x[0] - 60 && x < tr.x[0] + 70 && Math.abs(z) < 120) continue; tp.push([x, TR.h(x, z), z, .8 + rng() * 1.3]); } W.add(C.forest(tp));
  // stade : tribunes, arche, écran, drapeaux, panneaux
  const sx = tr.x[0], tmp = {};
  W.add(stands(C, sx + 18, 0, 0, -Math.PI / 2, 110, 10, CROWD_COLS, { roof: 1 }));
  const ar = arch(C, tr.W + 3, 5.5, o.archTxt || 'DÉPART · ARRIVÉE'); ar.position.set(sx, tr.y[0], 0); ar.rotation.y = tr.psi[0]; W.add(ar);
  const scr = bigScreen(C, 9, 5); scr.g.position.set(sx - 22, 0, 10); scr.g.rotation.y = Math.PI / 2 + .3; W.add(scr.g);
  { const L = [], R = [], t2 = {}; for (let d = -100; d <= 100; d += 9.2) { tr.at(d, t2); const nx = Math.cos(t2.psi), nz = -Math.sin(t2.psi), off = tr.W / 2 + 1.6; L.push([t2.x + nx * off, TR.h(t2.x + nx * off, t2.z + nz * off), t2.z + nz * off, t2.psi - Math.PI / 2]); R.push([t2.x - nx * off, TR.h(t2.x - nx * off, t2.z - nz * off), t2.z - nz * off, t2.psi + Math.PI / 2]); }
    W.add(C.boards(L, { w: 8.6 })); W.add(C.boards(R, { w: 8.6, off: 2 })); }
  W.add(flagRow(C, Array.from({ length: 12 }, (_, i) => [sx - 14, 0, -60 + i * 10, Math.PI / 2]), CODES));
  // spectateurs dans les montées
  const pts = []; for (let i = 0; i < tr.N; i += 2) { if (tr.g[i] < .06 || rng() < .5) continue; const nx = Math.cos(tr.psi[i]), nz = -Math.sin(tr.psi[i]); for (const sd of [-1, 1]) if (rng() < .6) { const d = tr.W / 2 + 2 + rng() * 2.5, x = tr.x[i] + nx * d * sd, z = tr.z[i] + nz * d * sd; pts.push([x, TR.h(x, z), z, tr.psi[i] + (sd > 0 ? -Math.PI / 2 : Math.PI / 2)]); } }
  W.add(C.crowd(pts, CROWD_COLS));
  return { scr };
}

// ---------------------------------------------------------------- physique d'un fondeur
export function newRacer(a, s0, d0) { return Object.assign({ s: s0, d: d0, v: 0, lap: 0, dist: 0, E: 100, lastPush: -1, lastSide: 0, pushT: 0, dp: 0, tuck: false, fin: null, q: 0, ph: 0, act: 'idle', start: 0, tech: 'skate', lane: d0, draft: 0, hr: 70, pen: 0 }, a); }
export function cadence(v, g, tech) { return Math.min(1.05, Math.max(.36, (tech === 'classic' ? .62 : .66) + v * .028 - g * 1.6)); }
export function stepRacer(r, dt, tr, inp, P, all) {
  // inp: {push:0|1|-1 (côté), dpole:bool, tuck:bool}
  const tmp = stepRacer._t || (stepRacer._t = {}); tr.at(r.s, tmp); const g = tmp.g, v = r.v;
  r.pushT -= dt; r.dpT = (r.dpT || 0) - dt;
  const tc = r.tech, Topt = cadence(v, g, tc);
  if (inp.push && r.pushT < -.08 && !r.fin) {
    const since = r.t0 - r.lastPush; let q = Math.exp(-(((since - Topt) / (.34 * Topt)) ** 2)); if (inp.push === r.lastSide) q *= .35; if (since > Topt * 2.2) q = Math.max(q, .55);
    r.lastPush = r.t0; r.lastSide = inp.push; r.q = q;
    const eff = tc === 'classic' ? (g > .03 ? 1.05 : .78) : (g > .1 ? .9 : 1);
    const pf = .55 + .45 * Math.min(1, r.E / 60);
    r.boost = q * eff * pf * P.power * Math.min(7.5, 21 / (v + 1.5)) * Math.max(0, 1 - v / (tc === 'classic' ? 12 : 14)); r.pushT = .28; r.E -= .62 * (1 + Math.max(0, g) * 4) * (.4 + q * .6) * P.cost; r.act = tc === 'classic' ? 'stride' : 'skate'; r.ph = 0;
  }
  if (inp.dpole && r.dpT < -.1 && !r.fin) { const since = r.t0 - (r.lastDp || -9); const Td = Math.max(.6, .95 - v * .02); let q = since > Td * .75 ? 1 : .4; const pf = .55 + .45 * Math.min(1, r.E / 60); const eff = g > .06 ? .45 : g < -.03 ? 1.1 : 1.05; r.lastDp = r.t0; r.boost = q * eff * pf * P.power * Math.min(6.5, 18 / (v + 1.5)) * Math.max(0, 1 - v / 14.5); r.pushT = .3; r.dpT = .3; r.E -= .7 * (1 + Math.max(0, g) * 5) * P.cost; r.act = 'dpole'; r.ph = 0; r.q = q; }
  let a = r.pushT > 0 ? r.boost : 0;
  a += -G * g / Math.sqrt(1 + g * g);
  const fric = .034 * G * P.glide;
  // aspiration : derrière un concurrent proche dans la même ligne
  let draft = 0, block = null;
  if (all) for (const o of all) { if (o === r || o.fin) continue; let ds = o.dist - r.dist; if (ds > 0 && ds < 4 && Math.abs(o.d - r.d) < 1.1) { draft = Math.max(draft, 1 - ds / 4); if (ds < 1.4) block = o; } }
  r.draft = draft;
  const k = (r.tuck ? .0019 : .0042) * (1 - .38 * draft);
  a -= fric + k * v * v * Math.sign(v);
  r.v = Math.max(0, v + a * dt); if (block && r.v > block.v) r.v = block.v * .98 + r.v * .02;
  // récupération et fréquence cardiaque
  const effort = r.t0 - Math.max(r.lastPush, r.lastDp || -9) < 1.1 ? 1 : 0;
  r.E = Math.min(100, r.E + dt * (effort ? .3 : (r.tuck ? 3.2 : 1.8)) * P.rec); r.E = Math.max(0, r.E);
  r.hr += ((effort ? 178 : 128) - (r.E < 30 ? -10 : 0) - r.hr) * dt * .4;
  r.ph += dt / Math.max(.4, Topt) * (r.act === 'idle' ? 0 : 1);
  const ds = r.v * dt; r.s += ds; r.dist += ds; if (r.s >= tr.L) { r.s -= tr.L; r.lap++; }
  // déplacement latéral vers la ligne choisie
  r.d += (r.lane - r.d) * Math.min(1, dt * 2.5);
  r.t0 += dt;
}

// ---------------------------------------------------------------- module
export default {
  async create(C, E, cfg, extra = {}) {
    const { U } = C, ev = E.ev, rng = U.rng(cfg.seed), W = C.world;
    const spec = extra.spec || ({ sprint: { L: 1200, laps: 1, amp: 15, n: 6, tech: ['skate'], mass: 1 }, dist: { L: 1300, laps: 2, amp: 18, n: 16, tech: ['skate'], mass: 1 }, skiathlon: { L: 1300, laps: 2, amp: 17, n: 14, tech: ['classic', 'skate'], mass: 1, change: 1 }, mass: { L: 1300, laps: 2, amp: 17, n: 16, tech: ['classic'], mass: 1 } })[ev.id] || { L: 1500, laps: 2, amp: 18, n: 12, tech: ['skate'], mass: 1 };
    const tr = buildLoop(C, rng, { L: spec.L, amp: spec.amp, W: 7 });
    const TR = loopTerrain(C, tr, { size: Math.max(700, spec.L * .75) });
    W.add(TR.mesh); W.add(trackRibbon(C, tr, { classic: spec.tech.includes('classic') }));
    const deco = decorLoop(C, tr, TR, U.rng(cfg.seed + 3), { archTxt: 'DÉPART · ARRIVÉE' });
    C.env.shadowBox(28);
    const P = { power: 1, cost: 1, rec: 1, glide: C.env.id === 'neige' ? 1.25 : C.env.id === 'nuit' ? .95 : 1 };
    // concurrents
    const field = (extra.field || cfg.field).slice(0, spec.n - 1);
    const me = cfg.me;
    const lanes = [-2.4, -.8, .8, 2.4];
    const people = [{ ...me, me: true, skill: 1 }, ...field];
    const racers = people.map((a, i) => { const row = Math.floor(i / 4), col = i % 4; const r = newRacer({ a, me: !!a.me, skill: a.skill ?? .7, t0: 0 }, spec.mass ? tr.L - 4 - row * 3 : 0, lanes[col]); r.lane = lanes[col]; r.tech = spec.tech[0]; r.start = extra.delays ? (extra.delays[i] || 0) : 0; if (extra.delays) { r.s = tr.L - 3 - (i % 2) * 2.5; r.d = r.lane = lanes[i % 4]; } return r; });
    // l'ordre de départ en mass start : le joueur au milieu de la grille
    { const pi = Math.min(racers.length - 1, extra.delays ? 0 : 5); if (!extra.delays && pi > 0) { const a = racers[0], b = racers[pi]; [a.s, b.s] = [b.s, a.s]; [a.lane, b.lane] = [b.lane, a.lane]; [a.d, b.d] = [b.d, a.d]; } }
    racers.forEach(r => { r.dist = r.s >= tr.L / 2 ? r.s - tr.L : r.s; r.s = ((r.s % tr.L) + tr.L) % tr.L; r.lap = r.dist < 0 ? -1 : 0; });
    const totalD = spec.L * spec.laps;
    const ath = racers.map(r => { const m = athleteFor(C, r.me ? { ...me, me: 1 } : r.a, 'xc', { tag: r.me ? null : 1 }); if (m.tag) m.tag.visible = false; W.add(m.root); return m; });
    const P1 = racers[0];
    let st = 'ready', t = 0, finOrder = [], camMode = 0;
    const tmp = {}, tmp2 = {}, focus = new T.Vector3(), camP = new T.Vector3(), camL = new T.Vector3();
    const fx = spray(C, 200, { size: .16 });
    // IA : effort selon le niveau, rythme proche de l'optimal, sprint final
    function ai(r, dt) {
      const o = { push: 0, dpole: false, tuck: false };
      if (r.fin != null || t < r.start) return o;
      tr.at(r.s, tmp); const g = tmp.g, v = r.v; const left = totalD - r.dist;
      const sk = r.skill + cfg.diffK;
      const target = left < 350 ? 0 : 38 - sk * 22 + Math.max(0, (left - 2000) / 200); // réserve visée
      const rest = r.E < target && left > 350 && g < .07;
      r.tuck = g < -.045 && v > 6.5;
      if (r.tuck || rest && v > 4) return o;
      const Topt = cadence(v, g, r.tech);
      const useDp = r.tech === 'classic' ? g < .035 : (g < .01 && v > 6);
      const jitter = (1 - sk) * .22 + .04;
      r.nextAt = r.nextAt ?? 0;
      if (r.t0 >= r.nextAt) { if (useDp) { o.dpole = true; r.nextAt = r.t0 + Math.max(.6, .95 - v * .02) * (1 + (rng() - .5) * jitter); } else { o.push = r.lastSide === 1 ? -1 : 1; r.nextAt = r.t0 + Topt * (1 + (rng() - .5) * jitter * 1.4); } }
      // dépassement : changer de ligne si bloqué
      if (r.draft > .6 && left > 150 && (left < 600 || rng() < .004)) { r.lane = r.lane > 0 ? r.lane - 1.6 : r.lane + 1.6; r.lane = U.clamp(r.lane, -2.6, 2.6); }
      return o;
    }
    const controls = [
      { id: 'pl', keys: ['ArrowLeft', 'KeyA'], touch: 'r3', label: 'Pousser G', help: '← et → en alternance, en rythme', buzz: 1 },
      { id: 'pr', keys: ['ArrowRight', 'KeyD'], touch: 'r1', label: 'Pousser D', help: '', buzz: 1, big: 1 },
      { id: 'dp', keys: ['Space'], touch: 'r2', label: 'Double poussée', help: 'Espace : double poussée (plat et faux-plat)' },
      { id: 'tuck', keys: ['ArrowDown', 'KeyS'], touch: 'l1', label: 'Œuf', help: '↓ : position de recherche de vitesse en descente' },
      { id: 'lane', keys: ['ArrowUp', 'KeyW'], touch: 'l2', label: 'Déborder', help: '↑ : changer de ligne pour dépasser' },
      { id: 'cam', keys: ['KeyC'], label: 'Caméra', help: 'C : changer de caméra' },
    ];
    let lastLeftKey = 0;
    const s = {
      controls, focus, dbg: () => ({ t, st, totalD, L: tr.L, r: racers.map(r => [Math.round(r.dist), +r.v.toFixed(1), r.fin, Math.round(r.E)]) }),
      tutorial: extra.tutorial || { title: 'Ski de fond', steps: [spec.tech[0] === 'classic' ? 'En <b>classique</b>, alterne <b>←</b> et <b>→</b> pour le pas alternatif dans les montées.' : 'En <b>skating</b>, alterne <b>←</b> et <b>→</b> : chaque poussée doit tomber dans le rythme (barre de cadence).', 'Sur le plat, la <b>double poussée</b> (Espace) va plus vite.', 'En descente, garde <b>↓</b> pour l’œuf : tu récupères et tu glisses plus vite.', 'Reste <b>dans le sillage</b> d’un adversaire pour l’aspiration, puis <b>↑</b> pour déborder et attaquer.', 'Surveille ta jauge d’<b>énergie</b> : à vide, tes poussées ne valent plus grand-chose.'], tip: 'Pousser trop vite ne sert à rien : la cadence idéale dépend de la pente et de la vitesse.' },
      begin() { C.ui.countdown(3).then(() => { st = 'run'; C.audio.sfx.shot(); }); },
      update(dt) {
        if (st === 'ready') return;
        t += dt;
        // joueur
        const pi = { push: 0, dpole: false };
        if (cfg.auto) Object.assign(pi, ai(P1, dt));
        else { if (C.input.hit('pl')) pi.push = -1; if (C.input.hit('pr')) pi.push = 1; pi.dpole = C.input.hit('dp'); P1.tuck = C.input.down('tuck'); if (C.input.hit('lane')) { P1.lane = P1.lane > 0 ? P1.lane - 1.6 : P1.lane + 1.6; P1.lane = U.clamp(P1.lane, -2.6, 2.6); } }
        if (C.input.hit('cam')) camMode = (camMode + 1) % 3;
        if (t < P1.start) { pi.push = 0; pi.dpole = false; }
        for (const r of racers) {
          if (r.fin != null) { r.v *= Math.max(0, 1 - dt * .8); r.s += r.v * dt; if (r.s >= tr.L) r.s -= tr.L; r.act = 'idle'; continue; }
          const inp = r.me ? pi : ai(r, dt);
          if (t < r.start) { r.t0 += dt; continue; }
          // changement de technique (skiathlon) au passage au stade
          const lapNow = Math.floor(Math.max(0, r.dist) / spec.L); const tech = spec.tech[Math.min(spec.tech.length - 1, lapNow)]; if (tech !== r.tech) { r.tech = tech; if (spec.change) { r.pen = 9 - r.skill * 2; } }
          if (r.pen > 0) { r.pen -= dt; r.v = Math.min(r.v, 2); r.act = 'idle'; r.t0 += dt; continue; }
          stepRacer(r, dt, tr, inp, P, racers);
          if (r.dist >= totalD) { r.fin = t; finOrder.push(r); if (r.me) { endRace(); } }
        }
        if (P1.pushT > .2 && !P1.tuck) fx.emit(tmp2.x || 0, tmp2.y || 0, tmp2.z || 0, 0, .5, 0, 0);
      },
      frame(rdt) {
        fx.update(rdt);
        racers.forEach((r, i) => {
          const m = ath[i]; tr.at(r.s, tmp); const nx = Math.cos(tmp.psi), nz = -Math.sin(tmp.psi); const x = tmp.x + nx * r.d, z = tmp.z + nz * r.d;
          // ne dessiner que les proches (perf)
          const far = Math.hypot(x - camP.x, z - camP.z) > 140 && !r.me; m.root.visible = !far; if (far) return;
          m.root.position.set(x, tmp.y, z); m.root.rotation.set(-Math.atan(tmp.g), tmp.psi, 0);
          if (r.me) { tmp2.x = x; tmp2.y = tmp.y; tmp2.z = z; }
          m.ph = r.ph; const p = r.ph % 1, side = Math.floor(r.ph) % 2 ? 1 : -1, s1 = Math.sin(Math.PI * Math.min(1, p / .45));
          let J;
          if (r.tuck && r.v > 4) J = { py: .58, tor: 1.2, tLx: -1.1, tRx: -1.1, kL: 1.75, kR: 1.75, sLx: -1.2, sRx: -1.2, eL: -1.6, eR: -1.6, poL: 1.3, poR: 1.3 };
          else if (r.act === 'dpole' && r.pushT > -.4) { const q = U.clamp(1 - r.pushT / .3, 0, 1); J = { py: .9 - q * .12, tor: .25 + q * .75, sLx: -1.9 + q * 2.3, sRx: -1.9 + q * 2.3, eL: -.9 + q * .7, eR: -.9 + q * .7, poL: .1 + q * .6, poR: .1 + q * .6, tLx: -.15, tRx: -.15, kL: .25 + q * .2, kR: .25 + q * .2 }; }
          else if (r.act === 'stride' && r.v > .5) { const a = Math.sin(r.ph * Math.PI); J = { py: .9, tor: .45, sLx: -.3 - a * 1.1, sRx: -.3 + a * 1.1, eL: -.4, eR: -.4, poL: .25 + a * .3, poR: .25 - a * .3, tLx: -.2 + a * .5, tRx: -.2 - a * .5, kL: .25 + Math.max(0, -a) * .5, kR: .25 + Math.max(0, a) * .5 }; }
          else if (r.act === 'skate' && r.v > .5) { const L1 = side > 0; J = { py: .86 - s1 * .06, tor: .5, tz: (L1 ? .12 : -.12), sLx: -1.5 + s1 * 1.8, sRx: -1.5 + s1 * 1.8, eL: -.6, eR: -.6, poL: .4 + s1 * .3, poR: .4 + s1 * .3, tLz: L1 ? .05 : .35 * s1 + .05, tRz: L1 ? .35 * s1 + .05 : .05, tLx: -.35, tRx: -.35, kL: .45, kR: .45, tLy: .28, tRy: .28 }; }
          else J = { py: .92, tor: .2, sLx: -.4, sRx: -.4, eL: -.4, eR: -.4, poL: .3, poR: .3 };
          C.pose(m, C.J(J), 12, rdt);
          if (m.tag) m.tag.visible = Math.hypot(x - camP.x, z - camP.z) < 35;
        });
        // caméra
        tr.at(P1.s, tmp); const nx = Math.cos(tmp.psi), nz = -Math.sin(tmp.psi); const px = tmp.x + nx * P1.d, pz = tmp.z + nz * P1.d; focus.set(px, tmp.y, pz);
        if (camMode === 0 || st === 'end') { tr.at(P1.s - 6.5, tmp2); camP.set(tmp2.x + Math.cos(tmp2.psi) * P1.d * .6, Math.max(tmp2.y, tmp.y) + 2.6, tmp2.z - Math.sin(tmp2.psi) * P1.d * .6); tr.at(P1.s + 7, tmp2); camL.set(tmp2.x, tmp2.y + 1, tmp2.z); C.camRig.follow(camP, camL, 6, 8, rdt); C.camRig.fov = 60; }
        else if (camMode === 1) { camP.set(px + nx * 9, tmp.y + 3.5, pz + nz * 9); camL.set(px, tmp.y + 1, pz); C.camRig.follow(camP, camL, 4, 8, rdt); C.camRig.fov = 50; }
        else { tr.at(P1.s + 14, tmp2); camP.set(tmp2.x - Math.cos(tmp2.psi) * 3, tmp2.y + 2, tmp2.z + Math.sin(tmp2.psi) * 3); camL.set(px, tmp.y + 1.1, pz); C.camRig.follow(camP, camL, 3, 8, rdt); C.camRig.fov = 42; }
        s._snd || (s._snd = { g: C.audio.loop('glide'), c: C.audio.loop('crowd') });
        s._snd.g.set(Math.min(1, P1.v / 12) * .5, .7 + P1.v / 20); s._snd.c.set(Math.abs(P1.s - tr.L) < 150 || P1.s < 150 ? .5 : .05, 1);
        C.crowdU.uX.value = P1.s < 160 || P1.s > tr.L - 160 ? 1 : .4;
        // HUD
        const order = racers.slice().sort((a, b) => (a.fin ?? 1e9) - (b.fin ?? 1e9) || b.dist - a.dist);
        const pos = order.indexOf(P1) + 1, lead = order[0];
        const gapT = lead === P1 ? 0 : (lead.dist - P1.dist) / Math.max(3, P1.v || 5);
        const lap = Math.min(spec.laps, Math.max(1, Math.floor(Math.max(0, P1.dist) / spec.L) + 1));
        tr.at(P1.s, tmp); const Topt = cadence(P1.v, tmp.g, P1.tech), since = P1.t0 - P1.lastPush;
        C.ui.set('#hTL', hudTime(C, `${ev.name} · Tour ${lap}/${spec.laps}`, U.fmt(st === 'ready' ? 0 : P1.fin ?? t, 1), `${pos}${pos === 1 ? 'er' : 'e'} · ${lead === P1 ? 'en tête' : U.gap(gapT, 1)} · ${kmh(P1.v)} km/h · ${P1.tech === 'classic' ? 'classique' : 'skating'}${P1.draft > .3 ? ' · ASPIRATION' : ''}${P1.pen > 0 ? ' · CHANGEMENT DE SKIS' : ''}`));
        C.ui.set('#hTR', hudList(C, 'Course', order.slice(0, 7).map((r, i) => ({ pos: i + 1, name: r.me ? me.name : r.a.name, country: r.me ? me.country : r.a.country, me: r.me, val: r.fin != null ? U.fmt(r.fin, 1) : i === 0 ? '' : U.gap((order[0].dist - r.dist) / 6, 1) }))));
        C.ui.set('#hBot', `${C.ui.gauge('gE', 'Énergie', Math.round(P1.E) + ' %', P1.E / 100, P1.E < 25 ? 'var(--red)' : null)}${C.ui.gauge('gR', 'Cadence', P1.q ? Math.round(P1.q * 100) + ' %' : '', Math.min(1, since / (Topt * 2)), since > Topt * .7 && since < Topt * 1.3 ? 'var(--green)' : null, .5)}${C.ui.gauge('gH', 'Cœur', Math.round(P1.hr) + ' bpm', (P1.hr - 60) / 130, 'var(--red)')}`);
        deco.scr.draw(['FOND · ' + ev.name.toUpperCase(), ...order.slice(0, 4).map((r, i) => `${i + 1}. ${r.me ? me.name : r.a.name}`)], order.slice(0, 4).indexOf(P1) + 1);
      },
      dispose() { if (s._snd) { s._snd.g.stop(); s._snd.c.stop(); } },
    };
    function endRace() {
      st = 'end'; C.audio.sfx.cheer(.5);
      const pos = finOrder.length; C.ui.msg(`${pos}${pos === 1 ? 'er' : 'e'}`, U.fmt(P1.fin, 1), 4);
      // les autres terminent (simulation accélérée)
      setTimeout(() => {
        let n = 0; const dt = 1 / 30; while (racers.some(r => r.fin == null) && n < 30 * 900) { t += dt; for (const r of racers) { if (r.fin != null || r.me) continue; if (t < r.start) { r.t0 += dt; continue; } stepRacer(r, dt, tr, ai(r, dt), P, null); if (r.dist >= totalD) r.fin = t; } n++; }
        const ents = racers.map(r => ({ name: r.me ? me.name : r.a.name, country: r.me ? me.country : r.a.country, me: r.me, val: r.fin ?? Infinity, dnf: r.fin == null }));
        if (extra.onEnd) extra.onEnd(ents); else C.finish({ kind: 'time', entries: fieldEntries(C, ents, 'time', 1), note: `${(totalD / 1000).toFixed(1).replace('.', ',')} km · D+ ${Math.round(tr.climb * spec.laps)} m` });
      }, 3500);
    }
    // placement initial de la caméra
    tr.at(P1.s - 8, tmp); C.camRig.snap(new T.Vector3(tmp.x, tmp.y + 3, tmp.z), new T.Vector3(tr.x[0], tr.y[0] + 1, 0));
    return s;
  },
};
