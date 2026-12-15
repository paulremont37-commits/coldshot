// Patinage de vitesse : anneau de 400 m, courses par paires et mass start
import { hudTime, hudList, fieldEntries, kmh, athleteFor, spray } from './lib.js';
import { iceSurface, hall } from './arena.js';
const T = window.THREE, G = 9.81;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const R0 = 28.5, LS = (400 - 2 * Math.PI * R0) / 2; // ligne moyenne : 400 m

// position sur l'anneau (s en mètres, d décalage latéral positif vers l'extérieur)
export function ovalAt(s, d, o) {
  s = ((s % 400) + 400) % 400; const c = Math.PI * R0;
  if (s < LS) { o.x = -LS / 2 + s; o.z = -R0 - d; o.h = Math.PI / 2; o.curve = 0; }
  else if (s < LS + c) { const a = (s - LS) / R0; o.x = LS / 2 + Math.sin(a) * (R0 + d); o.z = -Math.cos(a) * (R0 + d); o.h = Math.PI / 2 - a; o.curve = 1; }
  else if (s < 2 * LS + c) { const u = s - LS - c; o.x = LS / 2 - u; o.z = R0 + d; o.h = -Math.PI / 2; o.curve = 0; }
  else { const a = (s - 2 * LS - c) / R0; o.x = -LS / 2 - Math.sin(a) * (R0 + d); o.z = Math.cos(a) * (R0 + d); o.h = -Math.PI / 2 - a; o.curve = 1; }
  return o;
}
export function strokeT(v, curve) { return curve ? clamp(.62 - v * .012, .38, .6) : clamp(1.02 - v * .016, .62, 1); }

export default {
  async create(C, E, cfg) {
    const { U } = C, ev = E.ev, rng = U.rng(cfg.seed), W = C.world, dist = ev.dist, mass = !!ev.mass;
    // salle et glace
    const HW = 200, HD = 86;
    const H = hall(C, HW, HD, { rows: 10, gap: 2, seed: cfg.seed });
    W.add(H.g);
    const sc = 1024 / HW;
    W.add(iceSurface(C, HW, HD, (c, w, h, k) => {
      const X = x => (x + HW / 2) * k, Z = z => (z + HD / 2) * k;
      c.lineWidth = .15 * k; c.strokeStyle = 'rgba(40,60,90,.55)';
      for (const rr of [R0 - 2, R0 + 2, R0 + 6]) { c.beginPath(); c.moveTo(X(-LS / 2), Z(-rr)); c.lineTo(X(LS / 2), Z(-rr)); c.arc(X(LS / 2), Z(0), rr * k, -Math.PI / 2, Math.PI / 2); c.lineTo(X(-LS / 2), Z(rr)); c.arc(X(-LS / 2), Z(0), rr * k, Math.PI / 2, Math.PI * 1.5); c.stroke(); }
      c.fillStyle = 'rgba(227,36,43,.7)'; c.fillRect(X(-LS / 2 + 10) - 2, Z(-R0 - 6), 4, 8 * k); c.fillStyle = 'rgba(31,85,214,.7)'; c.fillRect(X(LS / 2 - 15) - 2, Z(-R0 - 6), 4, 8 * k);
      c.fillStyle = 'rgba(160,190,210,.25)'; c.fillRect(X(-LS / 2), Z(-R0 + 5), LS * k, 2 * (R0 - 5) * k);
    }, { res: 2048 }));
    // plots de virage (instanciés)
    { const geo = new T.CylinderGeometry(.08, .12, .12, 8); const n = 80, m = new T.InstancedMesh(geo, C.mat(0xFF3D2E), n), M = new T.Matrix4(), tmp = {}; for (let i = 0; i < n; i++) { const a = i / n; ovalAt(LS + (i % 40) / 40 * Math.PI * R0 + (i >= 40 ? LS + Math.PI * R0 : 0), -2.2, tmp); M.makeTranslation(tmp.x, .06, tmp.z); m.setMatrixAt(i, M); } W.add(m); }
    W.add(C.boards(Array.from({ length: 20 }, (_, i) => [-95 + i * 10, 0, -HD / 2 + .3, 0]), { w: 9.6, h: .9 })); W.add(C.boards(Array.from({ length: 20 }, (_, i) => [-95 + i * 10, 0, HD / 2 - .3, Math.PI]), { w: 9.6, h: .9, off: 2 }));
    C.env.shadowBox(24);
    // ---- patineurs
    const me = cfg.me;
    const n = mass ? 12 : 2;
    const others = cfg.field.slice(0, mass ? n - 1 : 1);
    const racers = [{ me: true, a: { ...me }, skill: 1 }, ...others.map(a => ({ a, skill: clamp(a.skill + cfg.diffK, 0, 1) }))].map((r, i) => Object.assign(r, { s: 0, d: mass ? -1.6 + (i % 4) * 1.1 : (i === 0 ? -2 : 2), lane: 0, v: 0, E: 100, last: -9, side: 0, pushT: 0, boost: 0, q: 0, fin: null, ph: 0, t0: 0, dist: mass ? -(Math.floor(i / 4) * 2) : 0 }));
    racers.forEach((r, i) => { r.lane = r.d; r.laneFrom = r.d > 0 ? 2 : -2; r.s = ((r.dist % 400) + 400) % 400; r.startLane = r.d; });
    const ath = racers.map(r => { const m = athleteFor(C, r.me ? { ...me, me: 1 } : r.a, 'speed', { tag: mass && !r.me }); W.add(m.root); return m; });
    const P1 = racers[0];
    // le départ : l'anneau commence au début de la ligne droite opposée selon la distance
    const startOff = ((400 - dist % 400) % 400);
    racers.forEach(r => { r.s = (startOff + r.dist + 400) % 400; });
    let st = 'ready', t = 0, gunT = 0, falseStart = false;
    const tmp = {}, tmp2 = {}, focus = new T.Vector3(), camP = new T.Vector3(), camL = new T.Vector3();
    const PW = { power: 20, cost: 1 };
    function stroke(r, side) {
      const since = r.t0 - r.last, Topt = strokeT(r.v, r.curve); let q = Math.exp(-(((since - Topt) / (.3 * Topt)) ** 2)); if (side === r.side) q *= .3; if (since > Topt * 2) q = Math.max(q, .6);
      if (r.v < 6) q = Math.max(q, .75); // départ : petits pas de course
      r.last = r.t0; r.side = side; r.q = q; r.pushT = .3; const pf = .55 + .45 * Math.min(1, r.E / 55);
      r.boost = q * pf * Math.min(7, PW.power / (r.v + 1.2)) * (r.v < 6 ? 1.25 : 1); r.E = Math.max(0, r.E - (dist <= 500 ? .25 : dist <= 1000 ? .42 : dist <= 1500 ? .5 : .32) * (.4 + q * .6) * (r.v > 12 ? 1.2 : 1)); r.ph += .5;
    }
    function stepR(r, dt) {
      r.t0 += dt; ovalAt(r.s, r.d, tmp); r.curve = tmp.curve;
      r.pushT -= dt;
      const k = .0021 * (1 - .32 * (r.draft || 0)); let a = (r.pushT > 0 ? r.boost : 0) - .045 - k * r.v * r.v;
      r.v = Math.max(0, r.v + a * dt); r.E = Math.min(100, r.E + dt * (r.pushT > -.5 ? .12 : 1.4));
      r.s += r.v * dt; r.dist += r.v * dt; if (r.s >= 400) r.s -= 400;
      // changement de couloir sur la ligne de croisement (ligne droite opposée)
      if (!mass && tmp.curve === 0 && r.s > 2 * LS + Math.PI * R0 - LS && r.s < 2 * LS + Math.PI * R0) { r.cross = true; }
      if (!mass && r.cross && tmp.curve === 1) { r.cross = false; r.lane = -r.lane; }
      if (!mass) { if (r.laneFrom == null) r.laneFrom = r.d > 0 ? 2 : -2; const u = r.s - (LS + Math.PI * R0), crossing = u > 0 && u < LS; if (crossing) r.d = r.laneFrom * (1 - u / LS) + (-r.laneFrom) * (u / LS); else { r.laneFrom = r.d > 0 ? 2 : -2; } }
      else r.d += (r.lane - r.d) * Math.min(1, dt * 1.5);
    }
    function ai(r) {
      if (r.fin != null || t < .2 + (1 - r.skill) * .15) return 0;
      const left = dist - r.dist; const sk = r.skill;
      const reserve = dist <= 500 ? 0 : (dist <= 1000 ? 20 : dist <= 1500 ? 28 : 38) - sk * 10;
      if (r.E < reserve * (left / dist) && left > 200 && r.v > 11) return 0;
      const T0 = strokeT(r.v, r.curve) * (1 + (rng() - .5) * ((1 - sk) * .25 + .05));
      if (r.t0 - r.last >= T0) return r.side === 1 ? -1 : 1; return 0;
    }
    // temps de référence : un patineur robot fait la course seul
    const ref = (() => { const r = { s: startOff, d: -2, lane: -2, v: 0, E: 100, last: -9, side: 0, pushT: 0, boost: 0, q: 0, ph: 0, t0: 0, dist: 0, skill: 1, laneFrom: -2 }; let tt = 0; const sv = t; t = 1; while (r.dist < dist && tt < 900) { const sd = ai(r); if (sd) stroke(r, sd); stepR(r, 1 / 60); tt += 1 / 60; } t = sv; return tt; })();
    const fieldRes = mass ? null : cfg.field.slice(1, 24).map(a => { const sk = clamp(a.skill + cfg.diffK, 0, 1); return { ...a, val: ref * (.992 + (1 - sk) * .045 + rng.gauss() * .006), dnf: false }; });
    const controls = [
      { id: 'pl', keys: ['ArrowLeft', 'KeyA'], touch: 'r3', label: 'Gauche', help: '← et → en alternance, en rythme', buzz: 1 },
      { id: 'pr', keys: ['ArrowRight', 'KeyD'], touch: 'r1', label: 'Droite', big: 1, buzz: 1 },
      { id: 'go', keys: ['Space'], touch: 'r2', label: 'Départ', help: 'Espace : partir au coup de pistolet' },
      { id: 'lane', keys: ['ArrowUp', 'KeyW', 'ArrowDown', 'KeyS'], touch: mass ? 'l1' : null, label: 'Déborder', help: '↑ ↓ : se décaler dans le peloton (mass start)' },
    ];
    const s = {
      controls, focus,
      tutorial: { title: 'Patinage de vitesse', steps: ['Au « Prêts », ne bouge pas. Au <b>coup de pistolet</b>, appuie sur <b>Espace</b> : partir trop tôt est un faux départ.', 'Alterne <b>←</b> et <b>→</b> au rythme de la barre : longues poussées en ligne droite, pas croisés plus rapides dans les virages.', 'Au-delà du 500 m, gère ton <b>énergie</b> : à vide, tes poussées perdent toute leur force.', mass ? 'En mass start, reste dans les roues (aspiration) et utilise <b>↑ ↓</b> pour déborder avant le sprint.' : 'Tu changes de couloir à chaque tour sur la ligne de croisement : c’est automatique.'], tip: 'La cadence idéale s’accélère dans les virages.' },
      begin() { (async () => { C.ui.msg('Prêts…', '', 0); await C.wait(1.5 + rng()); gunT = t; st = 'run'; C.audio.sfx.shot(); C.ui.msg(''); })(); },
      update(dt) {
        if (st === 'ready') { if (!cfg.auto && C.input.hit('go')) { falseStart = true; C.ui.msg('Faux départ !', 'On recommence', 1.5); C.audio.sfx.whistle(); } return; }
        t += dt;
        for (const r of racers) {
          if (r.fin != null) { r.v *= 1 - dt * .4; r.s += r.v * dt; if (r.s >= 400) r.s -= 400; continue; }
          let sd = 0;
          if (r.me && !cfg.auto) { if (!r.started) { if (C.input.hit('go') || C.input.hit('pl') || C.input.hit('pr')) { r.started = true; r.react = t; } } else { if (C.input.hit('pl')) sd = -1; if (C.input.hit('pr')) sd = 1; } if (mass && C.input.hit('lane')) r.lane = r.lane > 0 ? r.lane - 1.4 : r.lane + 1.4; }
          else { if (!r.started && t > .16 + (r.me ? 0 : rng() * .08)) { r.started = true; r.react = t; } if (r.started) sd = ai(r); }
          if (sd && r.started) stroke(r, sd);
          // aspiration en mass start
          r.draft = 0; if (mass) for (const o of racers) { if (o === r) continue; const ds = o.dist - r.dist; if (ds > 0 && ds < 4 && Math.abs(o.d - r.d) < 1) r.draft = Math.max(r.draft, 1 - ds / 4); if (ds > 0 && ds < 1.2 && Math.abs(o.d - r.d) < .8 && r.v > o.v) r.v = o.v; }
          if (mass && r.draft > .5 && !r.me && dist - r.dist < 900 && rng() < .02) r.lane = clamp(r.lane + (rng() < .5 ? -1.2 : 1.2), -2.2, 2.2);
          stepR(r, dt);
          if (r.dist >= dist) { r.fin = t; if (r.me) endRace(); }
        }
      },
      frame(rdt) {
        racers.forEach((r, i) => { const m = ath[i]; ovalAt(r.s, r.d, tmp); m.root.position.set(tmp.x, 0, tmp.z); m.root.rotation.set(0, tmp.h, tmp.curve ? -.42 * Math.min(1, r.v / 13) : 0);
          const p = (r.t0 - r.last) / Math.max(.3, strokeT(r.v, tmp.curve)), sd = r.side, push = clamp(1 - p, 0, 1);
          let J; if (st === 'ready' || !r.started) J = { py: .72, tor: 1.05, tLx: -.9, kL: 1.3, tRx: .2, kR: .6, sLx: .4, sRx: -1.4, eL: -.2, eR: -.4, hx: .4 };
          else if (r.fin != null) J = { py: .9, tor: .5, sLx: .3, sRx: .3, kL: .4, kR: .4, tLx: -.3, tRx: -.3 };
          else { const L1 = sd > 0; J = { py: .66, tor: 1.2, hx: .45, sLx: .5 + (L1 ? push : -push) * .6, sRx: .5 + (L1 ? -push : push) * .6, sLz: .1, sRz: .1, eL: -.1, eR: -.1, tLx: -1.05, tRx: -1.05, kL: 1.55, kR: 1.55, tLz: L1 ? .05 + push * .5 : .05, tRz: L1 ? .05 : .05 + push * .5 }; if (dist <= 500 && r.v > 8 && !tmp.curve) { } }
          C.pose(m, C.J(J), 12, rdt); C.placeShadow(m, tmp.x, 0, tmp.z, 1); if (r.me) focus.set(tmp.x, 0, tmp.z); });
        ovalAt(P1.s, P1.d, tmp); ovalAt(P1.s - 9, P1.d * .3, tmp2);
        // caméra télé latérale (rail intérieur) en ligne droite, poursuite en virage
        if (tmp.curve) { camP.set(tmp2.x, 3.2, tmp2.z); } else { const nx = Math.sin(tmp.h - Math.PI / 2), nz = Math.cos(tmp.h - Math.PI / 2); camP.set(tmp.x + Math.sin(tmp.h) * -2 - nx * 0 + (tmp.z < 0 ? 0 : 0), 2.6, tmp.z + (tmp.z < 0 ? 9 : -9)); }
        camL.set(focus.x + Math.sin(tmp.h) * 3, .9, focus.z + Math.cos(tmp.h) * 3); C.camRig.follow(camP, camL, 4, 9, rdt); C.camRig.fov = 52;
        s._snd || (s._snd = { i: C.audio.loop('ice'), c: C.audio.loop('crowd') }); s._snd.i.set(Math.min(1, P1.v / 15) * .25, .9 + P1.v / 30); s._snd.c.set(.35 + (P1.fin ? .4 : 0), 1); C.crowdU.uX.value = dist - P1.dist < 150 ? 1 : .5;
        const lapsLeft = Math.max(0, Math.ceil((dist - P1.dist) / 400)); const cur = st === 'ready' ? 0 : (P1.fin ?? t);
        const pace = P1.dist > 50 ? ref * P1.dist / dist : null; // temps de passage attendu du robot
        C.ui.set('#hTL', hudTime(C, `${ev.name}`, U.fmt(cur, 2), `${kmh(P1.v)} km/h · ${Math.round(Math.max(0, dist - P1.dist))} m · ${lapsLeft} tour${lapsLeft > 1 ? 's' : ''}${P1.draft > .3 ? ' · ASPIRATION' : ''}`));
        if (mass) { const order = racers.slice().sort((a, b) => (a.fin ?? 1e9) - (b.fin ?? 1e9) || b.dist - a.dist); C.ui.set('#hTR', hudList(C, 'Peloton', order.slice(0, 7).map((r, i) => ({ pos: i + 1, name: r.me ? me.name : r.a.name, country: r.me ? me.country : r.a.country, me: r.me, val: r.fin != null ? U.fmt(r.fin, 2) : '' })))); }
        else { const best = fieldRes.slice().sort((a, b) => a.val - b.val).slice(0, 5); C.ui.set('#hTR', hudList(C, 'Meilleurs temps', best.map((a, i) => ({ pos: i + 1, name: a.name, country: a.country, val: U.fmt(a.val, 2) })))); }
        const Topt = strokeT(P1.v, tmp.curve), since = P1.t0 - P1.last;
        C.ui.set('#hBot', st === 'run' ? C.ui.gauge('gE', 'Énergie', Math.round(P1.E) + ' %', P1.E / 100, P1.E < 25 ? 'var(--red)' : null) + C.ui.gauge('gR', tmp.curve ? 'Pas croisés' : 'Poussée', P1.q ? Math.round(P1.q * 100) + ' %' : '', Math.min(1, since / (Topt * 2)), since > Topt * .7 && since < Topt * 1.3 ? 'var(--green)' : null, .5) : C.ui.keys([['Espace', 'au coup de pistolet']]));
        H.scr.draw([ev.name.toUpperCase(), `${me.name}  ${U.fmt(cur, 2)}`, mass ? '' : `${racers[1].a.name}  ${U.fmt(racers[1].fin ?? (st === 'ready' ? 0 : t), 2)}`], 1);
      },
      dispose() { if (s._snd) { s._snd.i.stop(); s._snd.c.stop(); } },
    };
    function endRace() {
      st = 'end'; C.audio.sfx.cheer(.5); C.ui.msg(U.fmt(P1.fin, 2), P1.fin < ref ? 'Sous le temps de référence !' : '', 3.5);
      setTimeout(() => {
        let n = 0; const dt = 1 / 30; while (racers.some(r => r.fin == null) && n++ < 30 * 900) { t += dt; for (const r of racers) { if (r.fin != null || r.me) continue; const sd = ai(r); if (sd) stroke(r, sd); stepR(r, dt); if (r.dist >= dist) r.fin = t; } }
        const ents = racers.map(r => ({ name: r.me ? me.name : r.a.name, country: r.me ? me.country : r.a.country, me: r.me, val: r.fin ?? Infinity, dnf: r.fin == null }));
        if (!mass) ents.push(...fieldRes.map(a => ({ name: a.name, country: a.country, val: a.val })));
        C.finish({ kind: 'time', entries: fieldEntries(C, ents, 'time', 2), note: mass ? '10 tours en peloton (format court)' : 'Courses par paires' });
      }, 3000);
    }
    ovalAt(P1.s, P1.d, tmp); C.camRig.snap(new T.Vector3(tmp.x - 4, 2.5, tmp.z + 7), new T.Vector3(tmp.x, 1, tmp.z));
    return s;
  },
};
