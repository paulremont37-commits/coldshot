// Curling : visée, poids, effet, balayage, collisions entre pierres, stratégie
import { hudTime, athleteFor } from './lib.js';
import { iceSurface, hall } from './arena.js';
import { COUNTRIES } from '../data.js';
const T = window.THREE;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const TEE = 36.58, HOG = 8.23, FHOG = 30.18, BACK = 38.41, HW = 2.375, SR = .145, HOUSE = 1.83;
const DEC = .072;

function simStone(st, dt, sweep) { // une pierre : décélération, curl, balayage
  const v = Math.hypot(st.vx, st.vz); if (v < .002) { st.vx = st.vz = 0; st.moving = false; return; }
  const dec = DEC * (sweep ? .78 : 1), curl = .012 / (1 + v * 2) * st.spin * (sweep ? .6 : 1);
  const ux = st.vx / v, uz = st.vz / v;
  st.vx += (-ux * dec + uz * curl) * dt; st.vz += (-uz * dec - ux * curl) * dt;
  if (st.vx * ux + st.vz * uz <= 0) { st.vx = st.vz = 0; st.moving = false; }
  st.x += st.vx * dt; st.z += st.vz * dt;
}
function collide(stones) { let hit = 0; for (let i = 0; i < stones.length; i++) for (let j = i + 1; j < stones.length; j++) { const a = stones[i], b = stones[j]; if (a.out || b.out) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d < 2 * SR && d > 0) { const nx = dx / d, nz = dz / d, rv = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; if (rv > 0) { const imp = rv * .95; a.vx -= imp * nx; a.vz -= imp * nz; b.vx += imp * nx; b.vz += imp * nz; a.moving = b.moving = true; hit = Math.max(hit, rv); } const ov = (2 * SR - d) / 2; a.x -= nx * ov; a.z -= nz * ov; b.x += nx * ov; b.z += nz * ov; } } return hit; }

export default {
  async create(C, E, cfg) {
    const { U } = C, ev = E.ev, rng = U.rng(cfg.seed), W = C.world;
    const ends = ev.ends || 4, perTeam = ends === 2 ? 4 : 5;
    const me = cfg.me; const opp = cfg.field.find(a => a.country !== me.country) || cfg.field[0];
    const oppCountry = opp.country, oppSkill = clamp(opp.skill + cfg.diffK + .1, 0, 1);
    // salle, glace, maison
    const H = hall(C, 14, 50, { rows: 9, gap: 2.5, seed: cfg.seed }); H.g.position.z = 20; W.add(H.g);
    const ice = iceSurface(C, 5, 46, (c, w, h, k) => { const X = x => (x + 2.5) * k, Z = z => (z + 3) * k; for (const tz of [0, TEE]) { [[HOUSE, '#1f55d6'], [1.22, '#f3f6f8'], [.61, '#E3242B'], [.15, '#f3f6f8']].forEach(([r, col]) => { c.fillStyle = col; c.beginPath(); c.arc(X(0), Z(tz), r * k, 0, 7); c.fill(); }); } c.strokeStyle = 'rgba(227,36,43,.8)'; c.lineWidth = .1 * k; for (const zz of [HOG, FHOG]) { c.beginPath(); c.moveTo(0, Z(zz)); c.lineTo(w, Z(zz)); c.stroke(); } c.strokeStyle = 'rgba(20,30,40,.6)'; c.lineWidth = .02 * k; for (const zz of [0, TEE, BACK, -1.83]) { c.beginPath(); c.moveTo(0, Z(zz)); c.lineTo(w, Z(zz)); c.stroke(); } c.beginPath(); c.moveTo(X(0), 0); c.lineTo(X(0), h); c.stroke(); }, { res: 512 });
    ice.position.set(0, 0, 20); W.add(ice);
    { const B = new C.Builder(); for (const sd of [-1, 1]) B.box(.1, .12, 46, 0x1b2129, sd * (HW + .05), .06, 20); B.box(.16, .04, .2, 0x0a0e12, 0, .02, -1.83); const m = B.mesh(); W.add(m); }
    C.env.shadowBox(10);
    // pierres
    const stoneGeo = (() => { const B = new C.Builder(); B.cyl(SR * .92, SR, .06, 0x5a5f66, 0, .03, 0, 0, 0, 0, 24); B.cyl(SR, SR * .9, .06, 0x4e535a, 0, .09, 0, 0, 0, 0, 24); B.cyl(SR * .9, SR * .7, .02, 0x6a7078, 0, .125, 0, 0, 0, 0, 24); const g = B.geo(); return g; })();
    const handle = col => { const B = new C.Builder(); B.box(.05, .05, .12, col, 0, .16, 0); B.box(.05, .03, .18, col, 0, .19, .06); return B.mesh(C.vcMat({ roughness: .4 })); };
    const myCol = (COUNTRIES[me.country] || COUNTRIES.FRA).k[0], opCol = (() => { const c0 = (COUNTRIES[oppCountry] || COUNTRIES.SWE).k[0], d = Math.hypot(((c0 >> 16) & 255) - ((myCol >> 16) & 255), ((c0 >> 8) & 255) - ((myCol >> 8) & 255), (c0 & 255) - (myCol & 255)); return d < 140 ? (Math.hypot(255 - ((myCol >> 16) & 255), 201 - ((myCol >> 8) & 255), 60 - (myCol & 255)) > 140 ? 0xFFC93C : 0xE3242B) : c0; })();
    const stones = []; const meshes = [];
    function newStone(team) { const m = new T.Group(); const body = new T.Mesh(stoneGeo, C.vcMat({ roughness: .35 })); body.castShadow = true; m.add(body); m.add(handle(team ? opCol : myCol)); W.add(m); meshes.push(m); const st = { x: 0, z: HOG - 7, vx: 0, vz: 0, spin: 1, team, moving: false, out: false, m }; stones.push(st); return st; }
    // joueurs : lanceur et deux balayeurs
    const thrower = athleteFor(C, { ...me, me: 1 }, 'curling'); W.add(thrower.root);
    const sweepers = [0, 1].map(i => { const a = athleteFor(C, { ...me, me: 1, num: i + 2 }, 'curling'); W.add(a.root); return a; });
    // état de la partie
    let end = 0, hammer = 1, score = [0, 0], perEnd = [], throwN = 0, cur = null, phase = 'aim', aim = 0, weight = .5, spin = 1, sweepOn = false, simAcc = 0, turnTeam = 0, endScored = false, msgT = 0;
    const focus = new T.Vector3(), camP = new T.Vector3(), camL = new T.Vector3();
    const order = () => { const first = hammer === 0 ? 1 : 0; return Array.from({ length: perTeam * 2 }, (_, i) => i % 2 === 0 ? first : 1 - first); };
    let seq = order();
    const v0Of = w => 1.55 + w * 1.6; // poids -> vitesse au lâcher
    const weightName = w => { const v = v0Of(w); const d = v * v / (2 * DEC) + HOG; return d < FHOG ? 'trop court' : d < TEE - HOUSE ? 'garde' : d < TEE - .3 ? 'avant de la maison' : d < TEE + .35 ? 'bouton' : d < TEE + HOUSE ? 'fond de maison' : v < 3 ? 'trop long' : 'sortie (take-out)'; };
    // IA : cherche visée et poids par simulation
    function plan(team, type, target) {
      const sp = rng() < .5 ? 1 : -1; let best = null;
      for (let it = 0; it < 2; it++) { }
      const tryShot = (ax, v0) => { const s2 = { x: 0, z: HOG - .5, vx: 0, vz: 0, spin: sp, moving: true }; const dir = Math.atan2(ax, TEE - (HOG - .5)); s2.vx = Math.sin(dir) * v0; s2.vz = Math.cos(dir) * v0; let n = 0; while (s2.moving && n++ < 6000) { simStone(s2, 1 / 30, false); if (type === 'take' && s2.z >= target.z) break; } return s2; };
      if (type === 'draw' || type === 'guard') { const tz = type === 'guard' ? TEE - HOUSE - 2.2 : TEE + (target ? target.dz || 0 : 0); const tx = target ? target.x : 0; let v0 = Math.sqrt(2 * DEC * (tz - HOG + .5)), ax = tx; for (let k = 0; k < 6; k++) { const r = tryShot(ax, v0); ax += (tx - r.x) * .9; v0 *= Math.sqrt(Math.max(.5, (tz - HOG + .5) / Math.max(1, r.z - HOG + .5))); } return { ax, v0, sp }; }
      const v0 = 3.1; let ax = target.x; for (let k = 0; k < 5; k++) { const r = tryShot(ax, v0); ax += (target.x - r.x) * .9; } return { ax, v0, sp };
    }
    function aiThrow(team) {
      const inHouse = stones.filter(s => !s.out && Math.hypot(s.x, s.z - TEE) < HOUSE + SR).sort((a, b) => Math.hypot(a.x, a.z - TEE) - Math.hypot(b.x, b.z - TEE));
      const shotLeft = seq.length - throwN; let p;
      if (inHouse.length && inHouse[0].team !== team) p = plan(team, 'take', inHouse[0]);
      else if (!inHouse.length && shotLeft > 6 && hammer !== team && rng() < .5) p = plan(team, 'guard', { x: (rng() - .5) * .8 });
      else p = plan(team, 'draw', { x: inHouse.length ? clamp(inHouse[0].x + (rng() - .5) * .6, -1, 1) : (rng() - .5) * .3, dz: (rng() - .5) * .6 });
      const sk = team === 1 ? oppSkill : .9; const noise = .012 + (1 - sk) * .03;
      return { ax: p.ax + rng.gauss() * (.05 + (1 - sk) * .12), v0: p.v0 * (1 + rng.gauss() * noise), sp: p.sp, sweep: p.v0 < 2.6 };
    }
    function nextThrow() {
      if (throwN >= seq.length) return scoreEnd();
      turnTeam = seq[throwN]; cur = newStone(turnTeam); cur.z = -1.6; cur.x = 0; phase = turnTeam === 0 && !cfg.auto ? 'aim' : 'ai'; aim = 0; weight = .5; spin = 1; sweepOn = false;
      if (phase === 'ai') { const sh = turnTeam === 0 ? aiThrow(0) : aiThrow(1); cur.ai = sh; aim = sh.ax; spin = sh.sp; setTimeout(() => release(sh.v0), 900); }
      C.ui.msg(turnTeam === 0 ? 'À toi de lancer' : `${opp.name} (${(COUNTRIES[oppCountry] || {}).n}) lance`, `Pierre ${Math.floor(throwN / 2) + 1}/${perTeam} · manche ${end + 1}`, 1.8);
    }
    function release(v0) { if (!cur || phase === 'run') return; const dir = Math.atan2(aim, TEE - (HOG - .5)); cur.z = HOG - .5; cur.x = 0; cur.vx = Math.sin(dir) * v0; cur.vz = Math.cos(dir) * v0; cur.spin = spin; cur.moving = true; phase = 'run'; C.audio.sfx.whoosh(.25); }
    function stonesStill() { return stones.every(s => !s.moving || s.out); }
    function scoreEnd() {
      const inH = stones.filter(s => !s.out && Math.hypot(s.x, s.z - TEE) < HOUSE + SR).sort((a, b) => Math.hypot(a.x, a.z - TEE) - Math.hypot(b.x, b.z - TEE));
      let pts = 0, team = -1; if (inH.length) { team = inH[0].team; const oppBest = inH.find(s => s.team !== team); const lim = oppBest ? Math.hypot(oppBest.x, oppBest.z - TEE) : 99; pts = inH.filter(s => s.team === team && Math.hypot(s.x, s.z - TEE) < lim).length; }
      if (team >= 0) { score[team] += pts; perEnd.push(team === 0 ? [pts, 0] : [0, pts]); hammer = 1 - team; } else perEnd.push([0, 0]);
      C.ui.msg(team < 0 ? 'Manche blanche' : `${team === 0 ? 'Tu marques' : opp.name + ' marque'} ${pts} point${pts > 1 ? 's' : ''}`, `${score[0]} – ${score[1]}`, 3); C.audio.sfx[team === 0 ? 'cheer' : 'horn'](.4);
      phase = 'between';
      setTimeout(() => {
        end++; if (end >= ends && score[0] !== score[1]) return finishMatch();
        stones.forEach(s => { W.remove(s.m); }); stones.length = 0; throwN = 0; seq = order(); nextThrow();
      }, 3200);
    }
    function finishMatch() { phase = 'end'; const win = score[0] > score[1]; C.finish({ kind: 'match', entries: [], win, draw: false, diff: score[0] - score[1], score: `${score[0]} – ${score[1]}`, opp: oppCountry, note: `contre ${(COUNTRIES[oppCountry] || {}).n} · ${perEnd.map(e => e.join('-')).join(' · ')}` }); }
    const controls = [
      { id: 'aim', kind: 'stick', axis: 'x', keys: { l: ['ArrowLeft', 'KeyA'], r: ['ArrowRight', 'KeyD'] }, touch: 'stick', label: 'Visée', help: '← → : viser (le balai de ton capitaine)' },
      { id: 'up', keys: ['ArrowUp', 'KeyW'], touch: 'l2', label: 'Plus fort', help: '↑ ↓ : poids du lancer' },
      { id: 'dn', keys: ['ArrowDown', 'KeyS'], touch: 'l1', label: 'Moins fort' },
      { id: 'spin', keys: ['KeyR', 'KeyE'], touch: 'r2', label: 'Effet', help: 'R : changer l’effet (rotation à gauche ou à droite)' },
      { id: 'go', keys: ['Space'], touch: 'r1', label: 'Lancer / balayer', help: 'Espace : lancer, puis maintenir pour balayer', big: 1 },
      { id: 'ff', keys: ['KeyF'], touch: 'r3', label: 'Accélérer', help: 'F : accélérer le temps' },
    ];
    const stk = { x: 0, y: 0 };
    const s = {
      controls, focus,
      tutorial: { title: 'Curling', steps: ['Vise avec <b>← →</b> (le balai rouge), règle le <b>poids</b> avec <b>↑ ↓</b> et l’<b>effet</b> avec <b>R</b> : la pierre « curle » du côté de sa rotation en ralentissant.', 'Appuie sur <b>Espace</b> pour lancer.', 'Garde <b>Espace</b> enfoncé pour <b>balayer</b> : la pierre va plus loin et plus droit.', 'À la fin de la manche, l’équipe la plus proche du centre marque un point par pierre mieux placée que la meilleure adverse.', `Format raccourci : ${ends} manches de ${perTeam} pierres par équipe.`], tip: 'Avec le dernier lancer (le « marteau »), tu as l’avantage : sers-t’en pour marquer plusieurs points.' },
      begin() { nextThrow(); },
      update(dt) {
        if (phase === 'aim') { C.input.stick('aim', stk); aim = clamp(aim - stk.x * .9 * dt, -2.2, 2.2); if (C.input.down('up')) weight = clamp(weight + dt * .35, 0, 1); if (C.input.down('dn')) weight = clamp(weight - dt * .35, 0, 1); if (C.input.hit('spin')) spin = -spin; if (C.input.hit('go')) release(v0Of(weight)); }
        if (phase !== 'run') return;
        const ff = C.input.down('ff') || turnTeam === 1 || cfg.auto ? 4 : 1; s.timeScale = ff;
        sweepOn = turnTeam === 0 && !cfg.auto ? C.input.down('go') : (cur && cur.ai && cur.ai.sweep && cur.z > FHOG - 6 && cur.z < TEE && Math.hypot(cur.vx, cur.vz) > .15);
        for (let k = 0; k < 2; k++) { for (const st of stones) if (st.moving && !st.out) simStone(st, dt / 2, sweepOn && st === cur); const hit = collide(stones); if (hit > .1) C.audio.sfx.clack(Math.min(1, hit)); }
        for (const st of stones) { if (st.out) continue; if (Math.abs(st.x) > HW - SR || st.z > BACK + SR) { st.out = true; st.moving = false; st.m.visible = false; } }
        if (cur && !cur.moving && cur.z < FHOG && !cur.out) { cur.out = true; cur.m.visible = false; C.ui.msg('Pierre retirée', 'Elle n’a pas franchi la ligne de jeu', 1.6); }
        if (stonesStill()) { phase = 'wait'; s.timeScale = 1; setTimeout(() => { throwN++; nextThrow(); }, 800); }
      },
      frame(rdt) {
        meshes.forEach((m, i) => { const st = stones[i]; if (!st) return; m.position.set(st.x, 0, st.z); m.rotation.y += (st.moving ? st.spin * .9 : 0) * rdt; });
        // lanceur et balayeurs
        if (cur) { const glide = phase === 'run' && cur.z < HOG + 2; thrower.root.position.set(glide ? cur.x - .2 : 0, 0, phase === 'run' ? Math.min(cur.z - .7, HOG + .5) : -1.9); thrower.root.rotation.y = 0; C.pose(thrower, C.J(phase === 'aim' || glide ? { py: .45, tor: .9, tLx: -1.3, kL: 2, tRx: .9, kR: .3, sLx: -1.4, sRx: -.6, eL: -.2, hx: .6 } : { py: .92, tor: .1 }), 10, rdt);
          sweepers.forEach((a, i) => { const z = phase === 'run' ? clamp(cur.z + .6, 0, TEE) : 4 + i; const x = (i ? -1 : 1) * .55 + (phase === 'run' ? cur.x : 0); a.root.position.set(x, 0, z); a.root.rotation.y = i ? Math.PI / 2 : -Math.PI / 2; const sw = sweepOn && cur.moving ? Math.sin(C.simT * 22 + i) * .3 : 0; C.pose(a, C.J({ py: .82, tor: .7, sLx: -1.1 + sw, sRx: -1.1 + sw, eL: -.6, eR: -.6, tLx: -.4, tRx: -.2, kL: .5, kR: .4 }), 14, rdt); }); }
        // caméra
        if (phase === 'aim' || phase === 'ai' && cur && !cur.moving) { camP.set(0, 1.6, -4.2); camL.set(aim * .25, .2, TEE); C.camRig.follow(camP, camL, 4, 6, rdt); C.camRig.fov = 38; }
        else if (cur && cur.z < FHOG - 4) { camP.set(cur.x * .5, 1.8, cur.z - 4.5); camL.set(cur.x, 0, cur.z + 6); C.camRig.follow(camP, camL, 4, 6, rdt); C.camRig.fov = 52; }
        else { camP.set(0, 9, TEE - 5.5); camL.set(0, 0, TEE + .4); C.camRig.follow(camP, camL, 2.5, 4, rdt); C.camRig.fov = 48; }
        focus.set(0, 0, cur ? cur.z : TEE);
        // balai de visée
        if (!s._broom) { const B = new C.Builder(); B.cyl(.015, .015, 1.2, 0x2a3138, 0, .6, 0, 0, 0, 0, 6); B.box(.3, .06, .14, 0xFF3D2E, 0, .03, 0); s._broom = B.mesh(); W.add(s._broom); }
        s._broom.visible = phase === 'aim'; s._broom.position.set(aim, 0, TEE);
        s._snd || (s._snd = { r: C.audio.loop('rumble'), b: C.audio.loop('scrape') }); const mv = stones.some(st => st.moving && !st.out); s._snd.r.set(mv ? .4 : 0, 1.2); s._snd.b.set(sweepOn && mv ? .5 : 0, 1.5);
        C.crowdU.uX.value = .3;
        C.ui.set('#hTL', hudTime(C, `Curling · manche ${Math.min(end + 1, ends)}/${ends}${hammer === 0 ? ' · tu as le marteau' : ''}`, `${score[0]} – ${score[1]}`, `contre ${opp.name} · ${(COUNTRIES[oppCountry] || {}).n}`));
        const rows = `<div class="hev">Manches</div><div class="hlist"><div><span>Toi</span>${perEnd.map(e => `<b style="width:16px;text-align:center">${e[0]}</b>`).join('')}<b style="color:var(--ice)">${score[0]}</b></div><div><span>${U.esc(opp.name)}</span>${perEnd.map(e => `<b style="width:16px;text-align:center">${e[1]}</b>`).join('')}<b style="color:var(--ice)">${score[1]}</b></div></div>`;
        C.ui.set('#hTR', rows);
        C.ui.set('#hBot', phase === 'aim' ? C.ui.gauge('gw', 'Poids', weightName(weight), weight, null) + `<div class="gauge"><small><span>Effet</span><span>${spin > 0 ? 'rotation à droite ↻' : 'rotation à gauche ↺'}</span></small></div>` + C.ui.keys([['←+→', 'viser'], ['↑+↓', 'poids'], ['R', 'effet'], ['Espace', 'lancer']]) : phase === 'run' && turnTeam === 0 ? C.ui.keys([['Espace', 'maintenir pour balayer'], ['F', 'accélérer']]) + (sweepOn ? '<div class="keys" style="color:var(--green)">BALAYAGE !</div>' : '') : '');
        H.scr.draw(['CURLING', `${me.name}  ${score[0]}`, `${opp.name}  ${score[1]}`], 0);
      },
      dispose() { if (s._snd) { s._snd.r.stop(); s._snd.b.stop(); } },
    };
    C.camRig.snap(new T.Vector3(0, 1.6, -4.2), new T.Vector3(0, .2, TEE));
    return s;
  },
};
