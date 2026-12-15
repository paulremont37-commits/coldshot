// Short-track : piste de 111,12 m, finale à cinq, dépassements et contacts
import { hudTime, hudList, fieldEntries, kmh, athleteFor, spray } from './lib.js';
import { iceSurface, hall, boardsRink } from './arena.js';
const T = window.THREE;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const R = 8.5, LS = (111.12 - 2 * Math.PI * R) / 2, LAP = 111.12;
function at(s, d, o) { s = ((s % LAP) + LAP) % LAP; const c = Math.PI * R; const rr = R + d;
  if (s < LS) { o.x = -LS / 2 + s; o.z = -rr; o.h = Math.PI / 2; o.curve = 0; }
  else if (s < LS + c) { const a = (s - LS) / R; o.x = LS / 2 + Math.sin(a) * rr; o.z = -Math.cos(a) * rr; o.h = Math.PI / 2 - a; o.curve = 1; }
  else if (s < 2 * LS + c) { const u = s - LS - c; o.x = LS / 2 - u; o.z = rr; o.h = -Math.PI / 2; o.curve = 0; }
  else { const a = (s - 2 * LS - c) / R; o.x = -LS / 2 - Math.sin(a) * rr; o.z = Math.cos(a) * rr; o.h = -Math.PI / 2 - a; o.curve = 1; }
  return o; }
const strokeT = (v, c) => c ? clamp(.5 - v * .01, .32, .48) : clamp(.85 - v * .015, .5, .8);

export default {
  async create(C, E, cfg) {
    const { U } = C, ev = E.ev, rng = U.rng(cfg.seed), W = C.world, dist = ev.dist;
    const H = hall(C, 60, 30, { rows: 14, gap: 3, seed: cfg.seed }); W.add(H.g);
    W.add(iceSurface(C, 60, 30, (c, w, h, k) => { const X = x => (x + 30) * k, Z = z => (z + 15) * k; c.strokeStyle = 'rgba(227,36,43,.6)'; c.lineWidth = .12 * k; c.beginPath(); c.moveTo(X(0), 0); c.lineTo(X(0), h); c.stroke(); c.strokeStyle = 'rgba(31,85,214,.55)'; for (const xx of [-8.5, 8.5]) { c.beginPath(); c.moveTo(X(xx), 0); c.lineTo(X(xx), h); c.stroke(); } c.beginPath(); c.arc(X(0), Z(0), 4.5 * k, 0, 7); c.stroke(); c.fillStyle = 'rgba(31,85,214,.12)'; c.fillRect(X(-LS / 2), Z(-R + .8), LS * k, (2 * R - 1.6) * k); }));
    const BR = boardsRink(C, 60, 30, 8); W.add(BR.g);
    // matelas de protection colorés et plots de virage
    { const B = new C.Builder(); for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; const x = Math.cos(a) * 26, z = Math.sin(a) * 13; } const geo = new T.CylinderGeometry(.12, .16, .14, 8), n = 14, m = new T.InstancedMesh(geo, C.mat(0x1b2129), n * 2), M = new T.Matrix4(), tmp = {}; for (let i = 0; i < n * 2; i++) { at(LS + (i % n) / (n - 1) * Math.PI * R + (i >= n ? LS + Math.PI * R : 0), -.05, tmp); M.makeTranslation(tmp.x, .07, tmp.z); m.setMatrixAt(i, M); } W.add(m); }
    C.env.shadowBox(18);
    const me = cfg.me, nR = 5;
    const others = cfg.field.slice(0, nR - 1);
    const racers = [{ me: true, a: { ...me }, skill: 1 }, ...others.map(a => ({ a, skill: clamp(a.skill + cfg.diffK, 0, 1) }))].map((r, i) => Object.assign(r, { s: 0, d: .6 + i * 1.1, lane: .6 + i * 1.1, v: 0, E: 100, last: -9, side: 0, pushT: 0, boost: 0, q: 0, fin: null, t0: 0, dist: 0, fall: 0, pen: false, started: false }));
    // position de départ : le joueur tire au sort sa place
    { const order = racers.map((_, i) => i).sort(() => rng() - .5); racers.forEach((r, i) => { r.d = r.lane = .6 + order[i] * 1.1; }); }
    const startOff = ((LAP - dist % LAP) % LAP); racers.forEach(r => r.s = startOff);
    const ath = racers.map(r => { const m = athleteFor(C, r.me ? { ...me, me: 1 } : r.a, 'speed', { tag: !r.me }); W.add(m.root); return m; });
    const P1 = racers[0];
    let st = 'ready', t = 0; const tmp = {}, tmp2 = {}, focus = new T.Vector3(), camP = new T.Vector3(), camL = new T.Vector3();
    const fx = spray(C, 200, { color: 0xeaf6ff, size: .1 });
    function stroke(r, side) { const since = r.t0 - r.last, To = strokeT(r.v, r.curve); let q = Math.exp(-(((since - To) / (.3 * To)) ** 2)); if (side === r.side) q *= .3; if (since > To * 2) q = Math.max(q, .6); if (r.v < 5) q = Math.max(q, .8); r.last = r.t0; r.side = side; r.q = q; r.pushT = .26; const pf = .55 + .45 * Math.min(1, r.E / 50); r.boost = q * pf * Math.min(7.5, 19 / (r.v + 1)) * (r.v < 5 ? 1.3 : 1); r.E = Math.max(0, r.E - (dist <= 500 ? .3 : dist <= 1000 ? .36 : .3) * (.4 + q * .6)); }
    function stepR(r, dt) {
      r.t0 += dt; at(r.s, r.d, tmp); r.curve = tmp.curve; r.pushT -= dt;
      if (r.fall > 0) { r.fall -= dt; r.v *= 1 - dt * 1.2; r.s += r.v * dt; r.dist += r.v * dt; if (r.s >= LAP) r.s -= LAP; return; }
      const k = .0024 * (1 - .3 * (r.draft || 0)); let a = (r.pushT > 0 ? r.boost : 0) - .05 - k * r.v * r.v;
      // virage serré : trop vite = chute
      if (tmp.curve) { const rr = R + r.d, lim = Math.sqrt(rr * 9.81 * 2.1); if (r.v > lim) { a -= (r.v - lim) * 2; if (r.v > lim * 1.08 && Math.random() < .02) { r.fall = 2.5; if (r.me) { C.ui.msg('Chute !', 'Trop vite dans le virage', 2); C.audio.sfx.thud(.7); } } } }
      r.v = Math.max(0, r.v + a * dt); r.E = Math.min(100, r.E + dt * (r.pushT > -.4 ? .15 : 1.3));
      // l'intérieur est plus court : on avance plus vite en abscisse
      const f = tmp.curve ? R / (R + r.d) : 1; r.s += r.v * dt * f; r.dist += r.v * dt * f; if (r.s >= LAP) r.s -= LAP;
      r.d += (r.lane - r.d) * Math.min(1, dt * 2);
    }
    function ai(r) {
      if (!r.started || r.fin != null || r.fall > 0) return 0; const left = dist - r.dist, sk = r.skill;
      if (r.E < (dist > 1000 ? 30 : 15) * left / dist && left > 150) return 0;
      // tactique : se rabattre à la corde, déborder quand on est bloqué
      const ahead = racers.filter(o => o !== r && o.dist > r.dist && o.dist - r.dist < 4 && Math.abs(o.d - r.d) < 1);
      if (ahead.length && (left < 400 + sk * 300 || rng() < .003)) r.lane = clamp(ahead[0].d + 1.3, .5, 4.5); else if (!ahead.length) r.lane = Math.max(.5, r.lane - .02);
      const To = strokeT(r.v, r.curve) * (1 + (rng() - .5) * ((1 - sk) * .25 + .05)); if (r.t0 - r.last >= To) return r.side === 1 ? -1 : 1; return 0;
    }
    function contacts() { for (let i = 0; i < racers.length; i++) for (let j = i + 1; j < racers.length; j++) { const a = racers[i], b = racers[j]; if (a.fall > 0 || b.fall > 0 || a.fin != null || b.fin != null) continue; const ds = b.dist - a.dist, dd = b.d - a.d; if (Math.abs(ds) < .9 && Math.abs(dd) < .75) { const back = ds > 0 ? a : b, front = ds > 0 ? b : a; back.v = Math.min(back.v, front.v); const push = (.75 - Math.abs(dd)) * .5 * Math.sign(dd || 1); a.d -= push; b.d += push; if (Math.abs(dd) < .4 && Math.abs(a.v - b.v) > 1.5 && rng() < .08) { const f = rng() < .5 ? a : b; f.fall = 2.5; back.pen = back.pen || (rng() < .5 && back.lane > front.lane); C.audio.sfx.thud(.5); if (f.me) C.ui.msg('Chute !', 'Contact', 2); } } } }
    const controls = [
      { id: 'pl', keys: ['ArrowLeft', 'KeyA'], touch: 'r3', label: 'Gauche', help: '← → en alternance : poussées', buzz: 1 },
      { id: 'pr', keys: ['ArrowRight', 'KeyD'], touch: 'r1', label: 'Droite', big: 1, buzz: 1 },
      { id: 'out', keys: ['ArrowUp', 'KeyW'], touch: 'l1', label: 'Extérieur', help: '↑ : déborder par l’extérieur' },
      { id: 'in', keys: ['ArrowDown', 'KeyS'], touch: 'l2', label: 'Corde', help: '↓ : revenir à la corde (intérieur)' },
      { id: 'go', keys: ['Space'], touch: 'r2', label: 'Départ', help: 'Espace : départ' },
    ];
    const s = {
      controls, focus,
      tutorial: { title: 'Short-track', steps: ['Au coup de pistolet, <b>Espace</b>, puis alterne <b>←</b> et <b>→</b> en rythme.', 'La <b>corde</b> (intérieur, ↓) est plus courte. Pour dépasser, passe par l’<b>extérieur</b> avec ↑.', 'Trop vite dans un virage serré, tu chutes. Les contacts peuvent faire tomber… et te valoir une <b>pénalité</b>.', 'Finale à cinq : seule la place compte.'], tip: 'Les meilleurs restent à l’abri derrière puis attaquent dans les deux derniers tours.' },
      begin() { (async () => { C.ui.msg('Prêts…', '', 0); await C.wait(1.2 + rng()); st = 'run'; C.audio.sfx.shot(); C.ui.msg(''); })(); },
      update(dt) {
        if (st === 'ready') return; t += dt;
        for (const r of racers) {
          if (r.fin != null) { r.v *= 1 - dt * .5; r.s += r.v * dt; if (r.s >= LAP) r.s -= LAP; continue; }
          let sd = 0;
          if (r.me && !cfg.auto) { if (!r.started && (C.input.hit('go') || C.input.hit('pl') || C.input.hit('pr'))) r.started = true; if (r.started) { if (C.input.hit('pl')) sd = -1; if (C.input.hit('pr')) sd = 1; } if (C.input.hit('out')) r.lane = clamp(r.lane + 1.2, .5, 4.8); if (C.input.hit('in')) r.lane = clamp(r.lane - 1.2, .5, 4.8); }
          else { if (!r.started && t > .15 + rng() * .1) r.started = true; sd = ai(r); }
          if (sd && r.fall <= 0) stroke(r, sd);
          r.draft = 0; for (const o of racers) { if (o === r) continue; const ds = o.dist - r.dist; if (ds > 0 && ds < 3 && Math.abs(o.d - r.d) < 1) r.draft = Math.max(r.draft, 1 - ds / 3); }
          stepR(r, dt);
          if (r.dist >= dist) { r.fin = t; if (r.me) endRace(); }
        }
        contacts();
      },
      frame(rdt) {
        fx.update(rdt);
        racers.forEach((r, i) => { const m = ath[i]; at(r.s, r.d, tmp); m.root.position.set(tmp.x, 0, tmp.z); m.root.rotation.set(0, tmp.h, tmp.curve ? -.6 * Math.min(1, r.v / 11) : 0);
          const p = (r.t0 - r.last) / Math.max(.3, strokeT(r.v, tmp.curve)), sd = r.side, push = clamp(1 - p, 0, 1), L1 = sd > 0;
          let J = r.fall > 0 ? { py: .35, bz: 1.4, by: -.4, tor: .5, sLx: -2 } : !r.started ? { py: .7, tor: 1, tLx: -.9, kL: 1.3, tRx: .2, kR: .5, sLx: .3, sRx: -1.2 } : { py: .62, tor: 1.15, hx: .4, sLx: .4 + (L1 ? push : -push) * .7, sRx: .4 + (L1 ? -push : push) * .7, sLz: tmp.curve ? .7 : .1, sRz: .1, eL: -.1, eR: -.1, tLx: -1.05, tRx: -1.05, kL: 1.6, kR: 1.6, tLz: L1 ? .05 + push * .5 : .05, tRz: L1 ? .05 : .05 + push * .5 };
          C.pose(m, C.J(J), 12, rdt); C.placeShadow(m, tmp.x, 0, tmp.z, 1); if (r.me) focus.set(tmp.x, 0, tmp.z); if (tmp.curve && r.v > 8 && rng() < .3) fx.emit(tmp.x, .05, tmp.z, 0, .5, 0, 1, .6); });
        at(P1.s - 6, P1.d * .5, tmp2); camP.set(tmp2.x * 1.05, 4.2, tmp2.z * 1.1); camL.set(focus.x, .8, focus.z); C.camRig.follow(camP, camL, 4, 8, rdt); C.camRig.fov = 58;
        s._snd || (s._snd = { i: C.audio.loop('ice'), c: C.audio.loop('crowd') }); s._snd.i.set(Math.min(1, P1.v / 12) * .3, 1 + P1.v / 30); s._snd.c.set(.45, 1); C.crowdU.uX.value = dist - P1.dist < 120 ? 1 : .6;
        const order = racers.slice().sort((a, b) => (a.fin ?? 1e9) - (b.fin ?? 1e9) || b.dist - a.dist); const pos = order.indexOf(P1) + 1; const laps = Math.max(0, Math.ceil((dist - P1.dist) / LAP));
        C.ui.set('#hTL', hudTime(C, `Short-track · ${ev.name} · finale`, `${pos}<small style="font-size:20px">${pos === 1 ? 'er' : 'e'}</small>`, `${U.fmt(st === 'ready' ? 0 : P1.fin ?? t, 2)} · ${kmh(P1.v)} km/h · ${laps} tour${laps > 1 ? 's' : ''}${laps === 1 && st === 'run' && !P1.fin ? ' · DERNIER TOUR' : ''}`));
        C.ui.set('#hTR', hudList(C, 'Finale', order.map((r, i) => ({ pos: i + 1, name: r.me ? me.name : r.a.name, country: r.me ? me.country : r.a.country, me: r.me, val: r.pen ? 'pén.' : r.fall > 0 ? 'chute' : r.fin != null ? U.fmt(r.fin, 2) : '' }))));
        C.ui.set('#hBot', st === 'run' ? C.ui.gauge('gE', 'Énergie', Math.round(P1.E) + ' %', P1.E / 100, P1.E < 25 ? 'var(--red)' : null) + C.ui.gauge('gR', 'Rythme', P1.q ? Math.round(P1.q * 100) + ' %' : '', P1.q, P1.q > .7 ? 'var(--green)' : null) : '');
        H.scr.draw(['SHORT-TRACK ' + ev.name, ...order.slice(0, 5).map((r, i) => `${i + 1}. ${r.me ? me.name : r.a.name}`)], pos);
      },
      dispose() { if (s._snd) { s._snd.i.stop(); s._snd.c.stop(); } },
    };
    function endRace() {
      st = 'end'; C.audio.sfx.cheer(.5);
      setTimeout(() => {
        let n = 0; const dt = 1 / 30; while (racers.some(r => r.fin == null) && n++ < 30 * 400) { t += dt; for (const r of racers) { if (r.fin != null || r.me) continue; const sd = ai(r); if (sd) stroke(r, sd); stepR(r, dt); if (r.dist >= dist) r.fin = t; } }
        // pénalités : disqualifié (classé dernier)
        const ents = racers.map(r => ({ name: r.me ? me.name : r.a.name, country: r.me ? me.country : r.a.country, me: r.me, val: r.pen ? Infinity : r.fin ?? Infinity, dnf: r.pen || r.fin == null, dnfTxt: r.pen ? 'Pénalité' : 'Abandon' }));
        C.finish({ kind: 'time', entries: fieldEntries(C, ents, 'time', 3), note: 'Finale à cinq' });
      }, 2500);
    }
    at(P1.s, P1.d, tmp); C.camRig.snap(new T.Vector3(tmp.x - 6, 4, tmp.z * 1.2), new T.Vector3(tmp.x, 1, tmp.z));
    return s;
  },
};
