// Hockey sur glace à 3 contre 3 : patinage, passes, tirs, gardiens, mises en jeu
import { hudTime, athleteFor } from './lib.js';
import { iceSurface, hall, boardsRink } from './arena.js';
import { COUNTRIES } from '../data.js';
const T = window.THREE;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const RW = 60, RD = 26, RC = 8.5, GX = 26.5, GW = .915;

export default {
  async create(C, E, cfg) {
    const { U } = C, ev = E.ev, rng = U.rng(cfg.seed), W = C.world;
    const periods = ev.periods || 3, plen = ev.plen || 120;
    const me = cfg.me; const oppA = cfg.field.find(a => a.country !== me.country) || cfg.field[0]; const oppC = oppA.country;
    const oSk = clamp(oppA.skill + cfg.diffK, .2, 1);
    const H = hall(C, RW, RD, { rows: 16, gap: 3, seed: cfg.seed }); W.add(H.g);
    W.add(iceSurface(C, RW, RD, (c, w, h, k) => { const X = x => (x + RW / 2) * k, Z = z => (z + RD / 2) * k; c.fillStyle = 'rgba(227,36,43,.75)'; c.fillRect(X(0) - .15 * k, 0, .3 * k, h); c.fillStyle = 'rgba(31,85,214,.75)'; for (const bx of [-8, 8]) c.fillRect(X(bx) - .15 * k, 0, .3 * k, h); c.fillStyle = 'rgba(227,36,43,.7)'; for (const gx of [-GX, GX]) c.fillRect(X(gx) - .03 * k, 0, .06 * k, h); c.strokeStyle = 'rgba(227,36,43,.6)'; c.lineWidth = .05 * k; for (const [x, z, r] of [[0, 0, 4.5], [-20, -6, 4.5], [-20, 6, 4.5], [20, -6, 4.5], [20, 6, 4.5]]) { c.beginPath(); c.arc(X(x), Z(z), r * k, 0, 7); c.stroke(); } c.fillStyle = 'rgba(31,85,214,.25)'; for (const gx of [-GX, GX]) { c.beginPath(); c.arc(X(gx), Z(0), 1.8 * k, gx < 0 ? -Math.PI / 2 : Math.PI / 2, gx < 0 ? Math.PI / 2 : Math.PI * 1.5); c.fill(); } c.font = `italic 800 ${2.6 * k}px "Barlow Condensed",sans-serif`; c.fillStyle = 'rgba(10,14,18,.25)'; c.textAlign = 'center'; c.fillText('COLDSHOT', X(0), Z(.9)); }));
    W.add(boardsRink(C, RW, RD, RC, 1.1).g);
    // cages
    const nets = [-1, 1].map(sd => { const g = new T.Group(); const B = new C.Builder(); B.cyl(.03, .03, 1.22, 0xE3242B, 0, .61, GW, 0, 0, 0, 8); B.cyl(.03, .03, 1.22, 0xE3242B, 0, .61, -GW, 0, 0, 0, 8); B.cyl(.03, .03, 1.83, 0xE3242B, 0, 1.22, 0, Math.PI / 2, 0, 0, 8); g.add(B.mesh(C.vcMat({ roughness: .4 }))); const net = new T.Mesh(new T.BoxGeometry(1, 1.2, 1.83), new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .35, wireframe: true })); net.position.set(sd * .5, .6, 0); g.add(net); g.position.x = sd * GX; W.add(g); return g; });
    C.env.shadowBox(22);
    // équipes
    const kA = { suit: me.suit, acc: me.acc, acc2: me.acc2 }; const kk = (COUNTRIES[oppC] || COUNTRIES.SWE).k; const cdist = (a, b) => Math.hypot(((a >> 16) & 255) - ((b >> 16) & 255), ((a >> 8) & 255) - ((b >> 8) & 255), (a & 255) - (b & 255));
    const pick = (list, avoid) => list.find(c => avoid.every(v => cdist(c, v) > 140)) ?? list[list.length - 1];
    const bS = pick([kk[0], kk[1], kk[2], 0xF3F6F8, 0x161b22], [me.suit, me.acc]), bA = pick([kk[1], kk[0], kk[2], 0x161b22, 0xF3F6F8].filter(c => c !== bS), [bS]);
    const kB = { suit: bS, acc: bA, acc2: kk[2] === bS ? kk[0] : kk[2] };
    const mk = (team, i, goalie) => { const a = C.athlete({ kit: 'hockey', ...(team ? kB : kA), num: goalie ? 1 : 10 + i * 7 + team }); if (goalie) a.root.scale.setScalar(1.08); W.add(a.root); return { team, goalie, a, x: 0, z: 0, vx: 0, vz: 0, h: 0, sk: team ? oSk : .85, stun: 0, cd: 0 }; };
    const P = []; for (const t of [0, 1]) { for (let i = 0; i < 3; i++) P.push(mk(t, i, false)); P.push(mk(t, 3, true)); }
    const puck = { x: 0, z: 0, vx: 0, vz: 0, y: 0, vy: 0, owner: null, last: null, mesh: new T.Mesh(new T.CylinderGeometry(.038, .038, .025, 16), C.mat(0x0a0a0a, { roughness: .4 })) }; puck.mesh.castShadow = true; W.add(puck.mesh);
    const dir = t => t === 0 ? 1 : -1; // l'équipe 0 attaque vers +x
    let score = [0, 0], period = 0, clock = plen, st = 'face', ctl = P[1], ot = false, shots = [0, 0], faceT = 0, msgCd = 0;
    function faceoff() { const pos = [[-1.2, 0], [-6, 5], [-6, -5]]; P.forEach(p => { if (p.goalie) { p.x = -dir(p.team) * (GX - 1.2); p.z = 0; } else { const i = P.filter(q => q.team === p.team && !q.goalie).indexOf(p); p.x = pos[i][0] * dir(p.team) * 1; p.z = pos[i][1] * (p.team ? -1 : 1); } p.vx = p.vz = 0; p.h = p.team ? -Math.PI / 2 : Math.PI / 2; }); puck.x = puck.z = puck.vx = puck.vz = 0; puck.owner = null; puck.y = .6; puck.vy = 0; st = 'face'; faceT = 1.2; }
    faceoff();
    const nearest = (team, x, z, skipG = true) => { let b = null, bd = 1e9; for (const p of P) { if (p.team !== team || (skipG && p.goalie)) continue; const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; b = p; } } return b; };
    function inRink(p, r = .4) { // garder dans la patinoire aux coins arrondis
      const hx = RW / 2 - r, hz = RD / 2 - r; const cx = hx - RC + r, cz = hz - RC + r;
      if (Math.abs(p.x) > cx && Math.abs(p.z) > cz) { const ox = Math.sign(p.x) * cx, oz = Math.sign(p.z) * cz, dx = p.x - ox, dz = p.z - oz, d = Math.hypot(dx, dz), lim = RC - r; if (d > lim) { const nx = dx / d, nz = dz / d; p.x = ox + nx * lim; p.z = oz + nz * lim; const vn = p.vx * nx + p.vz * nz; if (vn > 0) { p.vx -= vn * nx * (1 + (p.bounce || 0)); p.vz -= vn * nz * (1 + (p.bounce || 0)); return true; } } return false; }
      let hit = false; if (Math.abs(p.x) > hx) { p.x = Math.sign(p.x) * hx; if (p.vx * Math.sign(p.x) > 0) { p.vx = -p.vx * (p.bounce || 0); hit = true; } } if (Math.abs(p.z) > hz) { p.z = Math.sign(p.z) * hz; if (p.vz * Math.sign(p.z) > 0) { p.vz = -p.vz * (p.bounce || 0); hit = true; } } return hit;
    }
    puck.bounce = .6;
    function shoot(p, power, tx, tz) { const d = Math.hypot(tx - p.x, tz - p.z) || 1; const sp = 18 + power * 18; puck.owner = null; puck.vx = (tx - p.x) / d * sp; puck.vz = (tz - p.z) / d * sp; puck.vy = power > .6 ? 2 + rng() * 2 : 0; puck.last = p; p.cd = .5; shots[p.team] += Math.abs(tx - dir(p.team) * GX) < 2 ? 1 : 0; C.audio.sfx.clack(.6 + power * .4); }
    function pass(p) { const mates = P.filter(q => q.team === p.team && !q.goalie && q !== p); let best = null, bs = -1e9; for (const m of mates) { const fwd = (m.x - p.x) * dir(p.team); let open = 99; for (const o of P) if (o.team !== p.team) open = Math.min(open, Math.hypot(o.x - m.x, o.z - m.z)); const sc = fwd * .3 + open * 1.5 - Math.hypot(m.x - p.x, m.z - p.z) * .1; if (sc > bs) { bs = sc; best = m; } } if (!best) return; const lead = .35; const tx = best.x + best.vx * lead, tz = best.z + best.vz * lead; const d = Math.hypot(tx - p.x, tz - p.z) || 1, sp = clamp(d * 1.6, 9, 22); puck.owner = null; puck.vx = (tx - p.x) / d * sp; puck.vz = (tz - p.z) / d * sp; puck.vy = 0; puck.last = p; p.cd = .35; C.audio.sfx.clack(.4); return best; }
    const target = team => { const gx = dir(team) * GX; return [gx, (rng() - .5) * 1.3]; };
    function skate(p, ax, az, dt, maxV) { const a = Math.hypot(ax, az); if (a > 1) { ax /= a; az /= a; } const acc = p.goalie ? 9 : 7.5; p.vx += ax * acc * dt; p.vz += az * acc * dt; const v = Math.hypot(p.vx, p.vz), mv = maxV ?? (p.goalie ? 3 : 8.6 + (p.sk - .5) * 1.2); if (v > mv) { p.vx *= mv / v; p.vz *= mv / v; } const fr = Math.exp(-dt * (a > .1 ? .4 : 1.6)); p.vx *= fr; p.vz *= fr; p.x += p.vx * dt; p.z += p.vz * dt; if (v > .3) p.h = Math.atan2(p.vx, p.vz); inRink(p); }
    function aiPlayer(p, dt) {
      const d = dir(p.team), carrier = puck.owner;
      if (p.goalie) { const gx = -d * GX, px = puck.x, pz = puck.z; const ang = Math.atan2(pz, (px - gx) * d); const r = 1; const tx = gx + d * Math.cos(clamp(ang, -1.2, 1.2)) * r, tz = clamp(Math.sin(ang) * r * 1.4, -1, 1); skate(p, (tx - p.x) * 2, (tz - p.z) * 2, dt); p.h = d > 0 ? Math.PI / 2 : -Math.PI / 2; return; }
      if (carrier === p) { const [tx, tz] = target(p.team); const dist = Math.hypot(tx - p.x, tz - p.z); let ax = tx - p.x, az = (tz - p.z) * .6; for (const o of P) if (o.team !== p.team && !o.goalie) { const dx = p.x - o.x, dz = p.z - o.z, dd = Math.hypot(dx, dz); if (dd < 4 && (o.x - p.x) * d > -1) { az += dz / dd * 4; } } skate(p, ax, az, dt); const pressure = P.some(o => o.team !== p.team && !o.goalie && Math.hypot(o.x - p.x, o.z - p.z) < 2.2); if (p.cd <= 0 && dist < 11 + p.sk * 4 && Math.abs(p.z) < 7 && rng() < dt * 2.5) { const [sx, sz] = target(p.team); shoot(p, .6 + rng() * .4, sx, sz); } else if (p.cd <= 0 && pressure && rng() < dt * 2) pass(p); return; }
      if (carrier && carrier.team === p.team) { const i = P.filter(q => q.team === p.team && !q.goalie && q !== carrier).indexOf(p); const tx = clamp(carrier.x + d * (i ? 2 : 6), -24, 24), tz = i ? -carrier.z * .6 - 4 * Math.sign(carrier.z || 1) : carrier.z * .3 + 5 * (i ? -1 : 1); skate(p, tx - p.x, tz - p.z, dt); return; }
      // défense ou palet libre
      const chaser = nearest(p.team, puck.x, puck.z); if (chaser === p) { const lead = carrier ? .2 : .35; skate(p, puck.x + puck.vx * lead - p.x, puck.z + puck.vz * lead - p.z, dt); }
      else { const opps = P.filter(o => o.team !== p.team && !o.goalie && o !== carrier); const mark = opps[P.filter(q => q.team === p.team && !q.goalie && q !== chaser).indexOf(p)] || opps[0]; const gx = -d * GX; const tx = mark ? (mark.x + gx) / 2 + d * 1 : gx + d * 8, tz = mark ? mark.z * .8 : 0; skate(p, tx - p.x, tz - p.z, dt); }
    }
    const controls = [
      { id: 'mv', kind: 'stick', keys: { l: ['ArrowLeft', 'KeyA'], r: ['ArrowRight', 'KeyD'], u: ['ArrowUp', 'KeyW'], d: ['ArrowDown', 'KeyS'] }, touch: 'stick', label: 'Patiner', help: 'Flèches : patiner' },
      { id: 'shoot', keys: ['Space'], touch: 'r1', label: 'Tir', help: 'Espace : tirer (maintenir pour un tir puissant)', big: 1 },
      { id: 'pass', keys: ['ShiftLeft', 'ShiftRight', 'KeyE'], touch: 'r2', label: 'Passe', help: 'Maj : passe (ou changer de joueur en défense)' },
      { id: 'check', keys: ['KeyQ', 'KeyC'], touch: 'r3', label: 'Charge', help: 'Q : mise en échec / récupérer le palet' },
    ];
    const stk = { x: 0, y: 0 }; let charge = 0;
    const focus = new T.Vector3(), camP = new T.Vector3(), camL = new T.Vector3();
    const s = {
      controls, focus,
      tutorial: { title: 'Hockey sur glace · 3 contre 3', steps: ['Tu contrôles le joueur avec l’anneau sous les patins. Patine avec les <b>flèches</b>.', 'Avec le palet : <b>Maj</b> pour passer à un coéquipier démarqué, <b>Espace</b> pour tirer (maintiens pour plus de puissance).', 'Sans le palet : <b>Maj</b> change de joueur, <b>Q</b> pour une mise en échec et récupérer le palet.', 'Les gardiens sont automatiques : tire vite, de près, et en décalé.'], tip: `${periods} période${periods > 1 ? 's' : ''} de ${plen / 60} min. Prolongation en cas d’égalité.` },
      begin() { C.ui.msg('Mise en jeu', '', 1.2); },
      update(dt) {
        if (st === 'end') return;
        if (st === 'face') { faceT -= dt; puck.y = Math.max(0, puck.y - dt * 1.2); if (faceT <= 0) { st = 'play'; const w = rng() < .5 + (.85 - oSk) * .3 ? P[0] : P[4]; puck.owner = null; puck.vx = -dir(w.team) * 3; puck.vz = (rng() - .5) * 3; C.audio.sfx.whistle(); } }
        if (st === 'play') { clock -= dt; if (clock <= 0) { endPeriod(); return; } }
        // joueur contrôlé : le plus proche du palet de l'équipe 0 (sauf si on le garde avec le palet)
        if (!cfg.auto && (puck.owner == null || puck.owner.team !== 0) && C.input.hit('pass')) { const cands = P.filter(p => p.team === 0 && !p.goalie && p !== ctl).sort((a, b) => Math.hypot(a.x - puck.x, a.z - puck.z) - Math.hypot(b.x - puck.x, b.z - puck.z)); if (cands[0]) ctl = cands[0]; }
        if (puck.owner && puck.owner.team === 0 && !puck.owner.goalie) ctl = puck.owner; else if (!puck.owner && st === 'play') { const n = nearest(0, puck.x, puck.z); if (n !== ctl && Math.hypot(n.x - puck.x, n.z - puck.z) < Math.hypot(ctl.x - puck.x, ctl.z - puck.z) - 3) ctl = n; }
        for (const p of P) { p.cd -= dt; if (p.stun > 0) { p.stun -= dt; p.vx *= .95; p.vz *= .95; p.x += p.vx * dt; p.z += p.vz * dt; continue; }
          if (p === ctl && !cfg.auto && st === 'play') { C.input.stick('mv', stk); skate(p, stk.x, -stk.y, dt); if (puck.owner === p) { if (C.input.down('shoot')) charge = Math.min(1, charge + dt * 1.4); if (C.input.rel('shoot') && p.cd <= 0) { const [tx, tz] = target(0); shoot(p, charge, tx, clamp(tz + stk.y * -.6, -.8, .8)); charge = 0; } if (C.input.hit('pass') && p.cd <= 0) { const b = pass(p); if (b) ctl = b; } } else { charge = 0; if (C.input.hit('check')) { const o = puck.owner; if (o && o.team === 1 && Math.hypot(o.x - p.x, o.z - p.z) < 1.8) { if (rng() < .55 + (.85 - o.sk) * .4) { o.stun = .9; puck.owner = null; puck.vx = o.vx + (rng() - .5) * 3; puck.vz = o.vz + (rng() - .5) * 3; C.audio.sfx.thud(.5); C.camRig.shake = .2; } } } if (C.input.hit('shoot') && !puck.owner && Math.hypot(puck.x - p.x, puck.z - p.z) < 1.4) { const [tx, tz] = target(0); shoot(p, .7, tx, tz); } } }
          else if (st === 'play') aiPlayer(p, dt);
          else skate(p, 0, 0, dt); }
        // palet
        if (puck.owner) { const o = puck.owner; puck.x = o.x + Math.sin(o.h) * .75 + Math.cos(o.h) * .2; puck.z = o.z + Math.cos(o.h) * .75 - Math.sin(o.h) * .2; puck.vx = o.vx; puck.vz = o.vz; puck.y = 0; }
        else if (st === 'play') {
          puck.vy -= 9.81 * dt; puck.y = Math.max(0, puck.y + puck.vy * dt); if (puck.y === 0) puck.vy = 0;
          const f = Math.exp(-dt * .25); puck.vx *= f; puck.vz *= f; const px = puck.x; puck.x += puck.vx * dt; puck.z += puck.vz * dt;
          // but ?
          for (const sd of [-1, 1]) { const gx = sd * GX; if ((px - gx) * (puck.x - gx) <= 0 && Math.abs(puck.z) < GW && puck.y < 1.2) { const g = P.find(p => p.goalie && p.team === (sd > 0 ? 1 : 0)); const shotSp = Math.hypot(puck.vx, puck.vz); const dz = Math.abs(puck.z - g.z); const saveP = shotSp < 6 ? .97 : clamp(.93 - shotSp * .009 + (g.sk - .7) * .25 - dz * .25 + (Math.abs(g.x - gx) > 1.6 ? -.3 : 0), .25, .97); if (puck.lastSaveT !== Math.floor(C.simT * 10) && rng() < saveP && !puck.lastSaved) { puck.lastSaved = true; puck.x = gx - sd * .5; puck.vx = -sd * (2 + rng() * 5); puck.vz = (rng() - .5) * 6; puck.vy = 0; C.audio.sfx.thud(.4); if (rng() < .35) { puck.owner = g; setTimeout(() => { if (puck.owner === g) { const m = nearest(g.team, g.x + dir(g.team) * 5, 0); if (m) { puck.owner = null; const d = Math.hypot(m.x - g.x, m.z - g.z) || 1; puck.vx = (m.x - g.x) / d * 12; puck.vz = (m.z - g.z) / d * 12; } } }, 1200); } } else goal(sd > 0 ? 0 : 1); break; } }
          if (Math.abs(puck.x) < GX - 1) puck.lastSaved = false;
          if (inRink(puck, .05)) C.audio.sfx.clack(.3);
          // récupération par un joueur proche
          if (!puck.owner) for (const p of P) { if (p.stun > 0 || p.cd > 0 || p.goalie) continue; const d = Math.hypot(p.x + Math.sin(p.h) * .6 - puck.x, p.z + Math.cos(p.h) * .6 - puck.z); const rel = Math.hypot(puck.vx - p.vx, puck.vz - p.vz); if (d < .7 && rel < 16 && puck.y < .4) { puck.owner = p; break; } }
        }
        // mise en échec de l'IA : voler le palet
        if (puck.owner && st === 'play') for (const p of P) { if (!puck.owner) break; if (p.team === puck.owner.team || p.goalie || p.stun > 0 || (p === ctl && !cfg.auto)) continue; const o = puck.owner; if (Math.hypot(p.x - o.x, p.z - o.z) < 1.1 && rng() < dt * (1.2 + p.sk) * (o === ctl ? .9 : 1)) { puck.owner = null; puck.vx = p.vx + (rng() - .5) * 4; puck.vz = p.vz + (rng() - .5) * 4; if (rng() < .4) o.stun = .6; C.audio.sfx.thud(.35); break; } }
        for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const a = P[i], b = P[j]; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d < .75 && d > 0) { const ov = (.75 - d) / 2; a.x -= dx / d * ov; a.z -= dz / d * ov; b.x += dx / d * ov; b.z += dz / d * ov; } }
      },
      frame(rdt) {
        P.forEach(p => { p.a.root.position.set(p.x, 0, p.z); p.a.root.rotation.y = p.h; const v = Math.hypot(p.vx, p.vz); const sw = Math.sin(C.simT * 8 + p.x) * Math.min(1, v / 6); let J;
          if (p.stun > 0) J = { py: .4, bz: 1.3, by: -.35, tor: .5 }; else if (p.goalie) J = { py: .62, tor: .55, tLx: -.9, tRx: -.9, kL: 1.3, kR: 1.3, tLz: .45, tRz: .45, sLx: -.6, sRx: -.4, sLz: .6, sRz: .3, eL: -.6, eR: -.4, poR: .8 };
          else J = { py: .78, tor: .65, tLx: -.55 + sw * .4, tRx: -.55 - sw * .4, kL: .9, kR: .9, tLz: .12 + Math.max(0, sw) * .25, tRz: .12 + Math.max(0, -sw) * .25, sLx: -.9, sRx: -1.1, sLz: .25, sRz: .1, eL: -.7, eR: -.5, poR: .5 + (puck.owner === p ? .25 : 0) };
          C.pose(p.a, C.J(J), 12, rdt); C.placeShadow(p.a, p.x, 0, p.z, .9); });
        puck.mesh.position.set(puck.x, .015 + puck.y, puck.z);
        if (!s._ring) { s._ring = new T.Mesh(new T.RingGeometry(.45, .55, 24), new T.MeshBasicMaterial({ color: 0x8FE3FF, transparent: true, opacity: .85 })); s._ring.rotation.x = -Math.PI / 2; W.add(s._ring); }
        s._ring.position.set(ctl.x, .02, ctl.z); s._ring.visible = !cfg.auto;
        // caméra de diffusion latérale qui suit le palet
        focus.set(puck.x, 0, puck.z); camP.set(clamp(puck.x * .85, -20, 20), 13, 23); camL.set(clamp(puck.x, -24, 24), 0, puck.z * .4); C.camRig.follow(camP, camL, 3, 5, rdt); C.camRig.fov = 42;
        s._snd || (s._snd = { i: C.audio.loop('ice'), c: C.audio.loop('crowd') }); s._snd.i.set(.25, 1.2); s._snd.c.set(.35 + (Math.abs(puck.x) > 18 ? .3 : 0), 1); C.crowdU.uX.value = Math.abs(puck.x) > 18 ? .9 : .4;
        C.ui.set('#hTL', hudTime(C, `Hockey · ${ot ? 'Prolongation' : 'Période ' + (period + 1) + '/' + periods}`, `${score[0]} – ${score[1]}`, `${U.fmt(Math.max(0, clock), 0)} · tirs ${shots[0]}–${shots[1]} · contre ${(COUNTRIES[oppC] || {}).n}`));
        C.ui.set('#hTR', '');
        C.ui.set('#hBot', puck.owner === ctl && charge > 0 ? C.ui.gauge('gc', 'Puissance du tir', Math.round(charge * 100) + ' %', charge, charge > .8 ? 'var(--red)' : 'var(--ice)') : C.ui.keys(puck.owner === ctl ? [['Espace', 'tir'], ['Maj', 'passe']] : [['Maj', 'changer'], ['Q', 'charge']]));
        H.scr.draw(['HOCKEY', `${me.country}  ${score[0]}`, `${oppC}  ${score[1]}`, U.fmt(Math.max(0, clock), 0)], 0);
      },
      dispose() { if (s._snd) { s._snd.i.stop(); s._snd.c.stop(); } },
    };
    function goal(team) { score[team]++; st = 'goal'; C.audio.sfx.horn(); C.audio.sfx.cheer(team === 0 ? .7 : .3); C.ui.msg(team === 0 ? 'BUT !' : 'But adverse', `${score[0]} – ${score[1]}`, 2.5); C.crowdU.uX.value = 1; setTimeout(() => { if (ot) return finish(); faceoff(); }, 2600); }
    function endPeriod() { C.audio.sfx.buzzer(); period++; if (ot) return finish(); if (period < periods) { st = 'goal'; C.ui.msg(`Fin de la période ${period}`, `${score[0]} – ${score[1]}`, 2.5); setTimeout(() => { clock = plen; faceoff(); }, 2800); return; } if (score[0] === score[1]) { ot = true; clock = 120; st = 'goal'; C.ui.msg('Prolongation', 'But en or', 2.5); setTimeout(faceoff, 2800); return; } finish(); }
    function finish() { st = 'end'; let s0 = score[0], s1 = score[1], so = ''; if (s0 === s1) { const a = Array.from({ length: 3 }, () => rng() < .38), b = Array.from({ length: 3 }, () => rng() < .33 + (oSk - .7) * .2); let x = a.filter(Boolean).length, y = b.filter(Boolean).length; while (x === y) { x += rng() < .4 ? 1 : 0; y += rng() < .4 ? 1 : 0; } if (x > y) s0++; else s1++; so = ` (tirs au but ${x}–${y})`; } const win = s0 > s1; C.finish({ kind: 'match', entries: [], win, diff: s0 - s1, score: `${s0} – ${s1}`, opp: oppC, note: `contre ${(COUNTRIES[oppC] || {}).n}${so} · tirs ${shots[0]}–${shots[1]}` }); }
    C.camRig.snap(new T.Vector3(0, 13, 23), new T.Vector3(0, 0, 0));
    return s;
  },
};
