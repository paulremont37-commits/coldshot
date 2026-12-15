// Patinage artistique : programme sur une musique générée, sauts, pirouettes, pas
import { hudTime, hudList, athleteFor, spray } from './lib.js';
import { iceSurface, hall, boardsRink } from './arena.js';
const T = window.THREE;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const JUMPS = { '2A': ['Double axel', 3.3, 2.5], '3T': ['Triple boucle piquée', 4.2, 3], '3S': ['Triple salchow', 4.3, 3], '3Lo': ['Triple boucle', 4.9, 3], '3F': ['Triple flip', 5.3, 3], '3Lz': ['Triple lutz', 5.9, 3], '3A': ['Triple axel', 8, 3.5], '4T': ['Quadruple boucle piquée', 9.5, 4], '4S': ['Quadruple salchow', 9.7, 4], '3Lz+3T': ['Triple lutz + triple boucle piquée', 10.1, 3] };
const MUSIC = ['Valse d’hiver', 'Nuit électrique', 'Aurore boréale'];
const PLANS = {
  court: { prudent: ['2A', 'spin', '3T', 'steps', '3Lo', 'spin'], ambitieux: ['3A', 'spin', '3Lz+3T', 'steps', '3F', 'spin'], extreme: ['4T', 'spin', '3Lz+3T', 'steps', '3A', 'spin'] },
  libre: { prudent: ['2A', '3T', 'spin', '3S', 'steps', '3Lo', 'spin', 'choreo', '3F'], ambitieux: ['3A', '3Lz+3T', 'spin', '3F', 'steps', '3Lo', 'spin', 'choreo', '3A'], extreme: ['4T', '4S', 'spin', '3A', 'steps', '3Lz+3T', 'spin', 'choreo', '3A'] },
};

export default {
  async create(C, E, cfg) {
    const { U } = C, ev = E.ev, rng = U.rng(cfg.seed), W = C.world, prog = ev.id;
    const H = hall(C, 60, 30, { rows: 14, gap: 3, seed: cfg.seed }); W.add(H.g);
    W.add(iceSurface(C, 60, 30, (c, w, h, k) => { const X = x => (x + 30) * k, Z = z => (z + 15) * k; c.strokeStyle = 'rgba(227,36,43,.35)'; c.lineWidth = .1 * k; c.beginPath(); c.moveTo(X(0), 0); c.lineTo(X(0), h); c.stroke(); c.strokeStyle = 'rgba(31,85,214,.3)'; c.beginPath(); c.arc(X(0), Z(0), 4.5 * k, 0, 7); c.stroke(); c.fillStyle = 'rgba(120,140,170,.08)'; c.fillRect(0, 0, w, h); }));
    W.add(boardsRink(C, 60, 30, 8).g);
    C.env.shadowBox(14);
    const me = cfg.me; const A = athleteFor(C, { ...me, me: 1 }, 'skate'); W.add(A.root);
    const fx = spray(C, 160, { color: 0xeaf6ff, size: .1 });
    // choix du niveau de risque et de la musique
    let level = cfg.auto ? 'ambitieux' : 'ambitieux', style = Math.floor(rng() * 3);
    const len = prog === 'court' ? 72 : 104;
    let plan = null, sched = [], music = null, clock = 0, st = 'choose', lastBeat = -1;
    // éléments notés
    const done = []; let accSum = 0, accN = 0, falls = 0;
    const field = cfg.field.slice(0, 11).map(a => { const sk = clamp(a.skill + cfg.diffK, 0, 1); const base = prog === 'court' ? 62 + sk * 40 : 120 + sk * 80; const fallP = .12 - sk * .06; const v = base * (rng() < fallP ? .88 : 1) + rng.gauss() * (prog === 'court' ? 3 : 6); return { ...a, val: Math.round(v * 100) / 100 }; });
    function buildSched() {
      plan = PLANS[prog][level]; const spb = 60 / music.bpm, n = plan.length, slot = (len - 10) / n; sched = [];
      plan.forEach((el, i) => { const tStart = 6 + i * slot; const beat0 = Math.ceil(tStart / spb); if (el === 'spin') sched.push({ type: 'spin', t0: beat0 * spb, dur: 5 * spb + 3, kind: rng() < .5 ? 'assise' : 'arabesque' }); else if (el === 'steps') { const beats = []; for (let b = 0; b < 12; b++) beats.push({ t: (beat0 + 2 + b) * spb, k: ['L', 'R', 'U', 'D'][Math.floor(rng() * 4)], hit: null }); sched.push({ type: 'steps', t0: beat0 * spb, beats, dur: 15 * spb }); } else if (el === 'choreo') sched.push({ type: 'choreo', t0: beat0 * spb, dur: 6 }); else { const air = .62 + (JUMPS[el][2] >= 4 ? .08 : 0); const tk = (beat0 + 3) * spb; sched.push({ type: 'jump', code: el, t0: beat0 * spb, tk, tl: tk + air, air, press: [], ok: null }); } });
    }
    // trajectoire sur la glace (courbes fluides)
    const path = tt => { const a = tt * .19, b = tt * .27; return [Math.sin(a) * 21 + Math.sin(b * 1.7) * 3, Math.sin(b) * 9.5]; };
    const controls = [
      { id: 'act', keys: ['Space'], touch: 'r1', label: 'Saut', help: 'Espace : appel du saut, puis réception (au bon moment)', big: 1 },
      { id: 'L', keys: ['ArrowLeft', 'KeyA'], touch: 'l1', label: '←', help: 'Flèches : pas et pirouettes' },
      { id: 'R', keys: ['ArrowRight', 'KeyD'], touch: 'r3', label: '→' },
      { id: 'U', keys: ['ArrowUp', 'KeyW'], touch: 'l2', label: '↑' },
      { id: 'D', keys: ['ArrowDown', 'KeyS'], touch: 'r2', label: '↓' },
      { id: 'one', keys: ['Digit1', 'Numpad1'], label: '' }, { id: 'two', keys: ['Digit2', 'Numpad2'], label: '' }, { id: 'three', keys: ['Digit3', 'Numpad3'], label: '' },
    ];
    let spinSpeed = 0, spinAcc = 0, spinN = 0, spinLast = 0, chorBal = 0, chorV = 0, chorAcc = 0, chorN = 0;
    const focus = new T.Vector3(), camP = new T.Vector3(), camL = new T.Vector3();
    let rot = 0, jumpAnim = null, msgUntil = 0;
    const KEYN = { L: '←', R: '→', U: '↑', D: '↓' };
    function grade(dt, win = .16) { return clamp(1 - Math.abs(dt) / win, 0, 1); }
    function score(el) {
      let base = 0, goe = 0, name = '';
      if (el.type === 'jump') { const J = JUMPS[el.code]; base = J[1]; name = J[0]; const q = el.ok ? (el.q1 + el.q2) / 2 : 0; goe = el.ok ? Math.round((q * 7 - 2) * 2) / 2 : -5; if (!el.ok) { falls++; } accSum += q; accN++; }
      else if (el.type === 'spin') { const avg = spinN ? spinAcc / spinN : 0; const lvl = avg > .8 ? 4 : avg > .62 ? 3 : avg > .45 ? 2 : 1; base = [0, 1.5, 2.3, 2.8, 3.2][lvl]; goe = Math.round((avg * 6 - 2.5) * 2) / 2; name = `Pirouette ${el.kind} niveau ${lvl}`; accSum += avg; accN++; }
      else if (el.type === 'steps') { const hits = el.beats.filter(b => b.hit != null); const q = hits.reduce((a, b) => a + b.hit, 0) / el.beats.length; const lvl = q > .8 ? 4 : q > .6 ? 3 : q > .4 ? 2 : 1; base = [0, 1.8, 2.6, 3.3, 3.9][lvl]; goe = Math.round((q * 6 - 2.5) * 2) / 2; name = `Séquence de pas niveau ${lvl}`; accSum += q; accN++; }
      else { const q = chorN ? chorAcc / chorN : 0; base = 3; goe = Math.round((q * 6 - 2) * 2) / 2; name = 'Séquence chorégraphique'; accSum += q; accN++; }
      goe = clamp(goe, -5, 5); const val = Math.max(0, base * (1 + goe * .1));
      done.push({ name, base, goe, val }); C.ui.msg(name, `${base.toFixed(2).replace('.', ',')} ${goe >= 0 ? '+' : ''}${goe.toString().replace('.', ',')} GOE → ${val.toFixed(2).replace('.', ',')}`, 2.6);
      if (el.type === 'jump' && !el.ok) { C.audio.sfx.thud(.6); } else if (goe >= 2) C.audio.sfx.cheer(.3);
    }
    const s = {
      controls, focus, canvasPtr: true, noAutoPause: false,
      tutorial: { title: 'Patinage artistique · ' + ev.name, steps: ['Choisis ton <b>niveau de risque</b> (1, 2 ou 3) : plus difficile = plus de points, mais moins de marge.', '<b>Sauts</b> : appuie sur <b>Espace</b> pile quand le cercle touche la cible (appel), puis encore une fois à la <b>réception</b>.', '<b>Pirouettes</b> : alterne <b>← →</b> vite et régulièrement pour garder la vitesse de rotation.', '<b>Pas</b> : appuie sur la flèche affichée au moment du temps de la musique.', 'Les juges notent chaque élément (valeur de base + GOE) et l’ensemble du programme.'], tip: 'Une chute coûte un point de pénalité et beaucoup de GOE.' },
      begin() { if (cfg.auto) { start(); return; } C.ui.msg('Choisis ton programme', '1 Prudent · 2 Ambitieux · 3 Extrême', 0); s.choose = true; },
      update(dt) {
        if (st === 'choose') { let pick = null; if (C.input.hit('one') || C.input.hit('L')) pick = 'prudent'; if (C.input.hit('two') || C.input.hit('U') || C.input.hit('act')) pick = 'ambitieux'; if (C.input.hit('three') || C.input.hit('R')) pick = 'extreme'; if (pick) { level = pick; start(); } return; }
        if (st !== 'run') return;
        const mt = music && music.t > 0 ? music.t : clock; clock += dt; const now = mt;
        const spb = 60 / music.bpm; const beat = Math.floor(now / spb); if (beat !== lastBeat) { lastBeat = beat; }
        const el = sched.find(e => now >= e.t0 - 1.5 && !e.scored);
        const auto = cfg.auto;
        if (el) {
          if (el.type === 'jump') {
            if (!el.took) { if (auto ? now >= el.tk - .02 : C.input.hit('act')) { const d = now - el.tk; if (Math.abs(d) < .45) { el.took = true; el.q1 = grade(d); jumpAnim = { t0: now, air: el.air, n: JUMPS[el.code][2] }; C.audio.sfx.whoosh(.3); } } if (now > el.tk + .45) { el.took = true; el.q1 = 0; el.ok = false; el.missed = true; } }
            else if (el.ok == null) { if (auto ? now >= el.tl - .02 : C.input.hit('act')) { const d = now - el.tl; el.q2 = grade(d, .18); el.ok = el.q1 > .05 && el.q2 > .05; if (el.ok) { fx.emit(focus.x, .05, focus.z, 0, 1, 0, 10, 1); C.audio.sfx.land(.3); } } if (now > el.tl + .35) { el.q2 = 0; el.ok = false; } }
            if (el.ok != null && !el.scored) { el.scored = true; score(el); }
          } else if (el.type === 'spin') {
            if (now >= el.t0) { const hitL = auto ? (Math.floor(now * 9) % 2 === 0 && Math.floor((now - dt) * 9) % 2 === 1) : C.input.hit('L'), hitR = auto ? (Math.floor(now * 9) % 2 === 1 && Math.floor((now - dt) * 9) % 2 === 0) : C.input.hit('R'); if (hitL && spinLast !== -1) { spinSpeed = Math.min(1, spinSpeed + .12); spinLast = -1; } if (hitR && spinLast !== 1) { spinSpeed = Math.min(1, spinSpeed + .12); spinLast = 1; } spinSpeed = Math.max(0, spinSpeed - dt * .45); spinAcc += spinSpeed; spinN++; }
            if (now >= el.t0 + el.dur) { el.scored = true; score(el); spinSpeed = 0; spinAcc = 0; spinN = 0; }
          } else if (el.type === 'steps') {
            for (const b of el.beats) { if (b.hit != null) continue; const d = now - b.t; if (d > .3) { b.hit = 0; continue; } if (Math.abs(d) < .3) { const k = b.k; if (auto ? Math.abs(d) < .03 : C.input.hit(k)) { b.hit = grade(d, .2); C.audio.sfx.click(); } else if (!auto && ['L', 'R', 'U', 'D'].some(q => q !== k && C.input.hit(q))) b.hit = 0; } }
            if (now >= el.t0 + el.dur) { el.scored = true; score(el); }
          } else if (el.type === 'choreo') {
            if (now >= el.t0) { const steer = auto ? clamp(-chorBal * 2 - chorV, -1, 1) : (C.input.down('L') ? -1 : 0) + (C.input.down('R') ? 1 : 0); chorV += ((rng() - .5) * 3 + steer * 3 - chorBal * .8 - chorV * 1.5) * dt; chorBal += chorV * dt; chorAcc += clamp(1 - Math.abs(chorBal) * 1.5, 0, 1); chorN++; }
            if (now >= el.t0 + el.dur) { el.scored = true; score(el); }
          }
        }
        if (now > len) end();
      },
      frame(rdt) {
        fx.update(rdt);
        const now = st === 'run' ? (music && music.t > 0 ? music.t : clock) : 0;
        const [x, z] = path(now), [x2, z2] = path(now + .05); const h = Math.atan2(x2 - x, z2 - z);
        const el = st === 'run' && sched.find(e => now >= e.t0 - 1.5 && !e.scored);
        let J, y = 0;
        if (jumpAnim && now - jumpAnim.t0 < jumpAnim.air + .3) { const u = (now - jumpAnim.t0) / jumpAnim.air; if (u < 1) { y = Math.sin(u * Math.PI) * .55; rot = u * jumpAnim.n * Math.PI * 2; J = { py: .95, tor: 0, sLx: -.3, sRx: -.3, sLz: -.2, sRz: -.2, eL: -1.9, eR: -1.9, tLx: 0, tRx: .1, kL: .05, kR: .2, tLy: .1, tRy: .1 }; } else { rot = 0; J = { py: .82, tor: .3, sLz: 1.3, sRz: 1.3, tLx: -.25, kL: .4, tRx: .5, kR: .1 }; } }
        else if (el && el.type === 'spin' && now >= el.t0) { rot += rdt * (4 + spinSpeed * 16); J = el.kind === 'assise' ? { py: .42, tor: .8, tLx: -1.4, kL: 2.3, tRx: -1.4, kR: .1, sLx: -1.2, sRx: -1.2, eL: -.2, eR: -.2 } : { py: .92, tor: 1.45, tLx: -.05, kL: .1, tRx: 1.4, kR: .05, sLz: 1.2, sRz: 1.2, hx: -.6 }; }
        else if (el && el.type === 'choreo' && now >= el.t0) { rot *= .9; J = { py: .95, tor: 1.2 + chorBal * .3, tRx: 1.5, kR: 0, tLx: 0, kL: .05, sLz: 1.4, sRz: 1.4, sLx: -.5, hx: -.8, tz: chorBal * .4 }; }
        else if (el && el.type === 'steps' && now >= el.t0) { const b = Math.sin(now * Math.PI * 2 * music.bpm / 60); rot = Math.sin(now * 3) * .6; J = { py: .86, tor: .3, sLx: -.8 + b * .6, sRx: -.8 - b * .6, sLz: .7, sRz: .7, tLx: -.3 + b * .3, tRx: -.3 - b * .3, kL: .4, kR: .4 }; }
        else { rot *= .85; const b = Math.sin(now * 2.1); J = { py: .88, tor: .35, sLz: .9 + b * .2, sRz: .9 - b * .2, sLx: -.3, sRx: -.4, tLx: -.25 + b * .25, tRx: -.25 - b * .25, kL: .35, kR: .35, tLz: .05 + Math.max(0, b) * .25, tRz: .05 + Math.max(0, -b) * .25 }; }
        C.pose(A, C.J(J), 14, rdt); A.root.position.set(x, y, z); A.root.rotation.set(0, h + rot, 0); C.placeShadow(A, x, 0, z, 1);
        focus.set(x, .8, z);
        const ca = now * .08; camP.set(x * .55 + Math.sin(ca) * 9, 3.2, z * .55 + Math.cos(ca) * 9 + 2); camL.set(x, 1, z); C.camRig.follow(camP, camL, 2.5, 6, rdt); C.camRig.fov = 50;
        C.crowdU.uX.value = .35 + (done.length && done[done.length - 1].goe > 2 ? .4 : 0);
        // HUD
        const tes = done.reduce((a, d) => a + d.val, 0);
        C.ui.set('#hTL', hudTime(C, `Artistique · ${ev.name}${plan ? ' · ' + ({ prudent: 'Prudent', ambitieux: 'Ambitieux', extreme: 'Extrême' })[level] : ''}`, U.pts(tes, 2), `TES · ${U.fmt(Math.max(0, len - now), 0)} restant · ♪ ${MUSIC[style]}`));
        C.ui.set('#hTR', hudList(C, 'Classement', field.slice().sort((a, b) => b.val - a.val).slice(0, 5).map((a, i) => ({ pos: i + 1, name: a.name, country: a.country, val: U.pts(a.val, 2) }))));
        // indicateurs d'élément
        let bot = '';
        if (el) {
          if (el.type === 'jump') { const tgt = el.took ? el.tl : el.tk; const d = tgt - now; bot = `<div class="gauge" style="min-width:300px"><small><span>${JUMPS[el.code][0]}</span><span>${el.took ? 'RÉCEPTION' : 'APPEL'} · Espace</span></small><div class="b" style="height:14px"><i style="width:${(clamp(1 - d / 1.5, 0, 1) * 100).toFixed(1)}%;background:${Math.abs(d) < .15 ? 'var(--green)' : 'var(--ice)'}"></i><em style="left:100%;margin-left:-3px"></em></div></div>`; }
          else if (el.type === 'spin') bot = C.ui.gauge('gs', 'Pirouette · ← → vite', Math.round(spinSpeed * 100) + ' %', spinSpeed, spinSpeed > .7 ? 'var(--green)' : null);
          else if (el.type === 'steps') { const nx = el.beats.filter(b => b.hit == null).slice(0, 5); bot = `<div class="keys" style="font-size:22px">${nx.map((b, i) => `<b style="opacity:${i ? .45 : 1};${i === 0 && Math.abs(b.t - now) < .2 ? 'background:var(--green);color:#04210f' : ''}">${KEYN[b.k]}</b>`).join(' ')}</div>`; }
          else bot = C.ui.gauge('gc', 'Spirale · équilibre ← →', '', .5 + chorBal / 2, Math.abs(chorBal) < .3 ? 'var(--green)' : 'var(--gold)', .5);
        }
        C.ui.set('#hBot', bot);
        H.scr.draw(['ARTISTIQUE · ' + ev.name.toUpperCase(), `${me.name}`, `TES ${U.pts(tes, 2)}`], 1);
      },
      dispose() { if (music) music.stop(); },
    };
    function start() { st = 'run'; C.ui.msg(MUSIC[style], ({ prudent: 'Programme prudent', ambitieux: 'Programme ambitieux', extreme: 'Programme extrême' })[level], 3); music = C.audio.music(style); music.start(.3); clock = 0; buildSched(); }
    function end() {
      if (st === 'end') return; st = 'end'; if (music) music.stop();
      const tes = done.reduce((a, d) => a + d.val, 0); const acc = accN ? accSum / accN : 0;
      const fac = prog === 'court' ? 1.67 : 3.33; const comp = clamp(5 + acc * 4.6 + (level === 'extreme' ? .3 : level === 'prudent' ? -.4 : 0) + rng.gauss() * .15, 3, 9.9);
      const pcs = comp * 3 * fac, ded = falls; const tot = Math.round((tes + pcs - ded) * 100) / 100;
      C.ui.msg(U.pts(tot, 2), `TES ${U.pts(tes, 2)} · PCS ${U.pts(pcs, 2)}${ded ? ' · chutes −' + ded : ''}`, 4); C.audio.sfx.cheer(.6); C.crowdU.uX.value = 1;
      setTimeout(() => C.finish({ kind: 'score', entries: [...field.map(a => ({ name: a.name, country: a.country, val: a.val, disp: U.pts(a.val, 2) })), { name: me.name, country: me.country, me: true, val: tot, disp: U.pts(tot, 2), detail: `TES ${U.pts(tes, 1)} · PCS ${U.pts(pcs, 1)}` }], note: `Musique : ${MUSIC[style]}` }), 4200);
    }
    C.camRig.snap(new T.Vector3(0, 4, 14), new T.Vector3(0, 1, 0));
    return s;
  },
};
