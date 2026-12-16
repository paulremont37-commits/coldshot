// Tournoi en ligne entre potes : salon pair-à-pair (PeerJS), code à partager, classement et médailles
import { findEv, ALL_EVENTS, SPORTS, flagHTML, COUNTRIES, DIFF, teamName } from './data.js';
const PRE = 'cwg-v1-';
const okObj = o => o && typeof o === 'object' && !Array.isArray(o);
const waitPeer = () => new Promise(res => { let n = 0; const k = () => { if (window.Peer) return res(true); if (++n > 100) return res(false); setTimeout(k, 100); }; k(); });

// salon en étoile : l'hôte relaie la « présence » de chacun à tout le monde
function joinRoom(code, host) {
  return new Promise((res, rej) => {
    const hostId = PRE + code, opts = Object.assign({ debug: 0 }, window.__PEEROPTS || {});
    let peer = null, done = false, closed = false, myId = null, myP = null, cbs = [], list = [], hconn = null, skew = 0, lastSnap = 0, bT = null, lastB = 0;
    const pres = new Map(), conns = new Map();
    const fail = m => { if (done) return; done = true; closed = true; try { peer && peer.destroy(); } catch (e) { } rej(new Error(m)); };
    const emit = () => { if (closed) return; let ps = list.map(e => ({ peer: e.id, me: e.id === myId, p: e.id === myId ? myP : e.p })); if (myId && !ps.some(x => x.me)) ps.push({ peer: myId, me: true, p: myP }); cbs.forEach(f => { try { f(ps); } catch (e) { console.error(e); } }); };
    const hostList = () => { const now = Date.now(); for (const [id, e] of pres) if (now - e.t > 9000) { pres.delete(id); const c = conns.get(id); conns.delete(id); try { c && c.close(); } catch (er) { } } return [{ id: myId, p: myP }, ...[...pres].map(([id, e]) => ({ id, p: e.p }))]; };
    const bcast = () => { bT = null; if (closed) return; lastB = Date.now(); list = hostList(); const msg = { k: 's', ht: Date.now(), ps: list }; for (const c of conns.values()) if (c.open) { try { c.send(msg); } catch (e) { } } emit(); };
    const sched = () => { if (bT || closed) return; bT = setTimeout(bcast, Math.max(0, 80 - (Date.now() - lastB))); };
    const fromHost = d => { if (!okObj(d) || d.k !== 's' || !Array.isArray(d.ps) || !isFinite(+d.ht)) return; lastSnap = Date.now(); skew = +d.ht - Date.now(); list = d.ps.slice(0, 8).filter(e => okObj(e) && typeof e.id === 'string').map(e => ({ id: e.id.slice(0, 64), p: okObj(e.p) ? e.p : null })); emit(); };
    const api = {
      get skew() { return skew; }, get host() { return host; },
      set(p) { myP = p; if (host) sched(); else { if (hconn && hconn.open) { try { hconn.send({ k: 'p', p }); } catch (e) { } } emit(); } },
      on(f) { cbs.push(f); setTimeout(emit, 0); },
      leave() { closed = true; clearInterval(ka); clearTimeout(bT); try { peer && peer.destroy(); } catch (e) { } },
    };
    const ka = setInterval(() => { if (closed) return; if (host) sched(); else { if (hconn && hconn.open && myP) { try { hconn.send({ k: 'p', p: myP }); } catch (e) { } } if (lastSnap && Date.now() - lastSnap > 9000) { list = []; emit(); } } }, 2500);
    try { peer = host ? new window.Peer(hostId, opts) : new window.Peer(opts); } catch (e) { return fail('Connexion impossible.'); }
    const to = setTimeout(() => fail(host ? 'Serveur de connexion injoignable.' : 'Salon introuvable : vérifie le code.'), 12000);
    peer.on('error', e => { const t = e && e.type; if (t === 'unavailable-id') fail('Ce code est déjà utilisé, recrée un salon.'); else if (t === 'peer-unavailable') fail('Aucun salon avec ce code.'); else if (!done) fail('Serveur de connexion injoignable.'); });
    peer.on('disconnected', () => { if (!closed) { try { peer.reconnect(); } catch (e) { } } });
    if (host) {
      peer.on('open', id => { myId = id; clearTimeout(to); done = true; res(api); });
      peer.on('connection', c => {
        c.on('open', () => { if (conns.size >= 7) { try { c.close(); } catch (e) { } return; } conns.set(c.peer, c); });
        c.on('data', d => { if (!conns.has(c.peer) || !okObj(d) || d.k !== 'p' || !okObj(d.p)) return; try { if (JSON.stringify(d.p).length > 8000) return; } catch (e) { return; } pres.set(c.peer, { p: d.p, t: Date.now() }); sched(); });
        c.on('close', () => { conns.delete(c.peer); pres.delete(c.peer); sched(); }); c.on('error', () => { });
      });
    } else {
      peer.on('open', id => { myId = id; hconn = peer.connect(hostId, { reliable: true, serialization: 'json' });
        hconn.on('open', () => { clearTimeout(to); done = true; res(api); if (myP) { try { hconn.send({ k: 'p', p: myP }); } catch (e) { } } });
        hconn.on('data', fromHost); hconn.on('close', () => { list = []; emit(); }); hconn.on('error', () => { }); });
    }
  });
}

// ---------------------------------------------------------------- tournoi
const PTS = [10, 8, 6, 5, 4, 3, 2, 1];
const PROGS = { mini: ['Découverte', 6], hasard: ['5 au hasard', 5], express: ['Express (16)', 16], complet: ['Complet', ALL_EVENTS.length] };
export function init(C, APP) {
  const { U, $, store } = C; const esc = U.esc;
  const N = { room: null, code: null, host: false, peers: [], ready: false, cfg: null, phase: null, myRes: {}, seenSeq: 0, err: '', busy: false, playing: -1 };
  const mkCode = () => Array.from({ length: 5 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join('');
  const clean = s => String(s ?? '').replace(/[^\p{L}\p{N} .'-]/gu, '').slice(0, 16);
  function presence() {
    if (!N.room) return; const p = { v: 2, n: clean(APP.prof.name) || 'Joueur', c: COUNTRIES[APP.prof.country] ? APP.prof.country : 'FRA', rd: N.ready ? 1 : 0, h: N.host ? 1 : 0, rs: Object.entries(N.myRes).slice(-60).map(([i, r]) => [+i, r.val, String(r.disp).slice(0, 14), r.st || 'done']), pl: N.playing };
    if (N.host) { p.cfg = N.cfg; p.ph = N.phase; }
    N.room.set(p);
  }
  function hostP() { const h = N.peers.find(x => x.p && x.p.h === 1); return h ? h.p : null; }
  function cfgOf() { if (N.host) return N.cfg; const h = hostP(); if (!h || !okObj(h.cfg)) return null; const c = h.cfg; const list = Array.isArray(c.list) ? c.list.filter(k => ALL_EVENTS.includes(k)).slice(0, 60) : []; return { list, diff: DIFF[c.diff] ? c.diff : 'normal', seed: (+c.seed | 0), prog: PROGS[c.prog] ? c.prog : 'mini' }; }
  function phaseOf() { if (N.host) return N.phase; const h = hostP(); if (!h || !okObj(h.ph)) return null; const p = h.ph; return { i: p.i | 0, seq: p.seq | 0, at: +p.at || 0 }; }
  function players() { return N.peers.filter(x => x.p && x.p.v === 2).map(x => ({ id: x.peer, me: x.me, name: clean(x.p.n) || 'Joueur', c: COUNTRIES[x.p.c] ? x.p.c : 'FRA', rd: !!x.p.rd, h: !!x.p.h, pl: x.p.pl | 0, rs: Array.isArray(x.p.rs) ? x.p.rs.filter(r => Array.isArray(r) && isFinite(+r[0])).map(r => ({ i: +r[0], val: typeof r[1] === 'number' && isFinite(r[1]) ? r[1] : null, disp: String(r[2] ?? '').slice(0, 14), st: r[3] === 'abd' ? 'abd' : 'done' })) : [] })); }
  function evStandings(i, list) { // classement d'une épreuve entre potes
    const key = list[i]; const f = findEv(key); if (!f) return []; const kind = f.ev.kind;
    const rows = players().map(p => ({ p, r: p.rs.find(r => r.i === i) })).filter(x => x.r);
    rows.sort((a, b) => (a.r.val == null) - (b.r.val == null) || (kind === 'time' ? a.r.val - b.r.val : b.r.val - a.r.val));
    return rows;
  }
  function standings() {
    const cfg = cfgOf(); if (!cfg) return []; const tot = new Map(); players().forEach(p => tot.set(p.id, { p, pts: 0, g: 0, s: 0, b: 0 }));
    for (let i = 0; i < cfg.list.length; i++) { const rows = evStandings(i, cfg.list); rows.forEach((x, k) => { if (x.r.val == null) return; const t = tot.get(x.p.id); if (!t) return; t.pts += PTS[k] || 1; if (k === 0) t.g++; else if (k === 1) t.s++; else if (k === 2) t.b++; }); }
    return [...tot.values()].sort((a, b) => b.pts - a.pts || b.g - a.g);
  }
  // ---- vue
  APP.onlineView = () => {
    if (!N.room) return `<div class="wrap"><div class="hero"><span class="kick">En ligne</span><h1 class="h1">Tournoi entre potes</h1><p>Crée un salon et envoie le code (ou le lien) à tes potes. Chacun joue les épreuves en même temps chez soi, avec les mêmes conditions. Classement aux points et tableau des médailles du salon.</p></div>
      ${C.SANDBOX ? `<div class="warn">Dans cet aperçu intégré à Claude, le jeu en ligne est bloqué (pas de connexion entre joueurs). Pour jouer avec tes potes, ouvre le site : <a href="https://paulremont37-commits.github.io/coldshot/" target="_blank" rel="noopener">paulremont37-commits.github.io/coldshot/</a></div>` : ''}${N.err ? `<div class="warn err">${esc(N.err)}</div>` : ''}${window.Peer === undefined && !N.peerOk && !C.SANDBOX ? '<div class="warn">Chargement du module de connexion…</div>' : ''}
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr))"><div class="card"><div class="h3">Créer un salon</div><p class="note">Tu deviens l’hôte : tu choisis les épreuves.</p><button class="btn r" data-x="nCreate" ${N.busy ? 'disabled' : ''}>Créer</button></div>
      <div class="card"><div class="h3">Rejoindre</div><p class="note">Tape le code de ton pote.</p><div class="row"><input id="nCode" class="inp code" maxlength="5" placeholder="CODE" autocomplete="off"><button class="btn w" data-x="nJoin" ${N.busy ? 'disabled' : ''}>Rejoindre</button></div></div></div>
      <p class="note">Tu joues sous le nom « ${esc(APP.prof.name)} » avec ${flagHTML(APP.prof.country)} ${esc(teamName(APP.prof.country))}. Change-les dans l’onglet Profil.</p></div>`;
    const cfg = cfgOf(), ph = phaseOf(), ps = players(), st = standings();
    const link = location.origin + location.pathname + '#' + N.code.toUpperCase();
    const evList = cfg ? cfg.list.map((k, i) => { const f = findEv(k); const rows = evStandings(i, cfg.list); const now = ph && ph.i === i; return `<div class="ev" style="${now ? 'box-shadow:inset 0 0 0 1px var(--ice)' : ''}"><b style="font-size:16px">${i + 1}. ${esc(f.sp.name)} · ${esc(f.ev.name)}</b><span class="rec">${rows.slice(0, 3).map((x, k) => `<span class="med ${'gsb'[k]}"></span> ${esc(x.p.name)}`).join(' ')}</span></div>`; }).join('') : '';
    const allDone = ph && cfg && ps.every(p => p.rs.some(r => r.i === ph.i));
    let action = '';
    if (!ph) action = N.host ? `<button class="btn r" data-x="nStart" ${cfg && cfg.list.length && ps.every(p => p.rd || p.me) ? '' : 'disabled'}>Lancer le tournoi</button>` : `<button class="btn ${N.ready ? 'g' : 'r'}" data-x="nReady">${N.ready ? 'Pas prêt' : 'Je suis prêt'}</button>`;
    else if (ph.i >= cfg.list.length) action = `<div class="h3">Tournoi terminé !</div>`;
    else if (N.myRes[ph.i]) action = allDone ? (N.host ? `<button class="btn r" data-x="nNext">${ph.i + 1 < cfg.list.length ? 'Épreuve suivante' : 'Voir le classement final'}</button>` : '<p class="note">En attente de l’hôte…</p>') : `<p class="note">En attente des autres joueurs…</p>${N.host ? '<button class="btn g s" data-x="nNext">Passer à la suite sans attendre</button>' : ''}`;
    else action = `<button class="btn r" data-x="nPlay">Jouer : ${esc(findEv(cfg.list[ph.i]).ev.name)}</button>`;
    return `<div class="wrap"><div class="hero"><span class="kick">Salon ${N.host ? '· tu es l’hôte' : ''}</span><h1 class="h1" style="letter-spacing:.12em">${esc(N.code.toUpperCase())}</h1><div class="row"><button class="btn g s" data-x="nCopy" data-v="${esc(N.code.toUpperCase())}">Copier le code</button><button class="btn g s" data-x="nCopy" data-v="${esc(link)}">Copier le lien</button><button class="btn g s" data-x="nLeave">Quitter le salon</button></div></div>
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">
      <div class="card"><div class="h4">Classement du salon</div><table class="tbl medt"><thead><tr><th>#</th><th>Joueur</th><th>Pts</th><th>Or</th><th>Arg.</th><th>Br.</th></tr></thead><tbody>${st.map((r, i) => `<tr class="${r.p.me ? 'me' : ''}"><td class="pos">${i + 1}</td><td>${flagHTML(r.p.c)} ${esc(r.p.name)}${r.p.h ? ' <span class="note">hôte</span>' : ''}${!ph ? ` <span class="note">${r.p.rd || r.p.h ? '· prêt' : '· pas prêt'}</span>` : ph && r.p.pl === ph.i && !r.p.rs.some(x => x.i === ph.i) ? ' <span class="note">· en course</span>' : ''}</td><td>${r.pts}</td><td>${r.g}</td><td>${r.s}</td><td>${r.b}</td></tr>`).join('')}</tbody></table>
        <div class="row" style="margin-top:16px">${action}</div></div>
      <div class="card">${!ph && N.host ? `<div class="h4">Programme</div><div class="chips" id="nProg">${Object.entries(PROGS).map(([k, v]) => `<button data-v="${k}" class="${cfg.prog === k ? 'on' : ''}">${v[0]}</button>`).join('')}</div><div class="h4" style="margin-top:12px">Niveau des IA</div><div class="chips" id="nDiff">${Object.entries(DIFF).map(([k, v]) => `<button data-v="${k}" class="${cfg.diff === k ? 'on' : ''}">${v.n}</button>`).join('')}</div><div class="h4" style="margin-top:14px">Épreuves</div>` : '<div class="h4">Épreuves</div>'}<div class="evs" style="max-height:430px;overflow:auto">${evList || '<p class="note">En attente de l’hôte…</p>'}</div></div></div>
      ${ph && cfg && ph.i < cfg.list.length ? `<div class="sec"><div class="h4">Résultats : ${esc(findEv(cfg.list[ph.i]).ev.name)}</div><table class="tbl"><tbody>${evStandings(ph.i, cfg.list).map((x, k) => `<tr class="${x.p.me ? 'me' : ''}"><td class="pos">${k + 1}</td><td>${flagHTML(x.p.c)} ${esc(x.p.name)}</td><td class="r num">${x.r.val == null ? 'Abandon' : esc(x.r.disp)}</td></tr>`).join('') || '<tr><td class="note">Personne n’a encore terminé.</td></tr>'}</tbody></table></div>` : ''}</div>`;
  };
  APP.after_online = () => {
    const pr = $('#nProg'); if (pr) pr.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; N.cfg.prog = b.dataset.v; N.cfg.list = progList(b.dataset.v); N.cfg.seed = Math.floor(Math.random() * 1e9); presence(); APP.render(); });
    const df = $('#nDiff'); if (df) df.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; N.cfg.diff = b.dataset.v; presence(); APP.render(); });
    const ci = $('#nCode'); if (ci) ci.addEventListener('keydown', e => { if (e.key === 'Enter') APP.x_nJoin(); });
  };
  function progList(k) { const r = C.U.rng(Math.floor(Math.random() * 1e9)); if (k === 'express') return SPORTS.map(s => s.id + ':' + s.events[0].id); if (k === 'complet') return ALL_EVENTS.slice(); if (k === 'hasard') { const a = ALL_EVENTS.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, 5); } return ['alpin:geant', 'saut:normal', 'bob:bob2', 'vitesse:500', 'snowboard:bigair', 'curling:rapide']; }
  const rerender = () => { if (!document.body.classList.contains('ingame') && document.querySelector('#tabs button.on')?.dataset.v === 'online') APP.render(); };
  async function enter(code, host) {
    code = String(code || '').toLowerCase().replace(/[^a-z0-9]/g, ''); if (code.length < 4) { N.err = 'Code invalide.'; rerender(); return; }
    N.busy = true; N.err = ''; rerender();
    const ok = await waitPeer(); if (!ok) { N.busy = false; N.err = 'Le module de connexion n’a pas pu se charger. Vérifie ta connexion puis recharge la page.'; rerender(); return; }
    N.peerOk = true;
    try { N.room = await joinRoom(code, host); } catch (e) { N.busy = false; N.err = e.message || 'Connexion impossible.'; rerender(); return; }
    N.busy = false; N.code = code; N.host = host; N.ready = false; N.myRes = {}; N.phase = null; N.seenSeq = 0; N.playing = -1;
    if (host) N.cfg = { prog: 'mini', list: progList('mini'), diff: 'normal', seed: Math.floor(Math.random() * 1e9) };
    N.room.on(ps => { N.peers = ps; onPeers(); }); presence(); rerender();
    try { history.replaceState(null, '', location.pathname + '#' + code.toUpperCase()); } catch (e) { }
  }
  function onPeers() {
    if (!N.host && !hostP() && N.room) { /* hôte parti */ }
    const ph = phaseOf();
    // une nouvelle épreuve est lancée par l'hôte : on y va
    if (ph && ph.seq > N.seenSeq) { N.seenSeq = ph.seq; const cfg = cfgOf(); if (cfg && ph.i < cfg.list.length && !N.myRes[ph.i] && !document.body.classList.contains('ingame')) setTimeout(() => play(), 500); }
    rerender(); updateLive();
  }
  function play() { const cfg = cfgOf(), ph = phaseOf(); if (!cfg || !ph || ph.i >= cfg.list.length || N.myRes[ph.i]) return; N.playing = ph.i; presence(); APP.launch(cfg.list[ph.i], { mode: 'online', seed: (cfg.seed + ph.i * 7919) >>> 0, diff: cfg.diff, wx: 'auto' }); }
  // panneau « en direct » pendant les épreuves
  const live = document.createElement('div'); live.style.cssText = 'position:fixed;left:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:8;pointer-events:none;max-width:44vw'; live.className = 'panel'; live.hidden = true; document.body.appendChild(live);
  function updateLive() { const ph = phaseOf(), cfg = cfgOf(); if (!N.room || !ph || !cfg || !document.body.classList.contains('ingame') || ph.i >= cfg.list.length) { live.hidden = true; return; } live.hidden = false; const rows = players().map(p => { const r = p.rs.find(x => x.i === ph.i); return { p, txt: r ? (r.val == null ? 'abandon' : r.disp) : p.pl === ph.i ? 'en course…' : '—' }; }); C.ui.set(live, `<div class="hev">Salon ${esc(N.code.toUpperCase())} · en direct</div><div class="hlist">${rows.map(x => `<div class="${x.p.me ? 'me' : ''}">${flagHTML(x.p.c)}<span>${esc(x.p.name)}</span><b>${esc(x.txt)}</b></div>`).join('')}</div>`); }
  setInterval(updateLive, 1000);
  APP.x_nCreate = () => enter(mkCode(), true);
  APP.x_nJoin = () => { const v = ($('#nCode') || {}).value; enter(v, false); };
  APP.joinCode = c => enter(c, false);
  APP.x_nReady = () => { N.ready = !N.ready; presence(); APP.render(); };
  APP.x_nCopy = b => { try { navigator.clipboard.writeText(b.dataset.v); C.ui.toast('Copié'); } catch (e) { C.ui.toast('Copie impossible'); } };
  APP.x_nLeave = () => { if (N.room) N.room.leave(); N.room = null; N.peers = []; N.code = null; try { history.replaceState(null, '', location.pathname); } catch (e) { } APP.render(); };
  APP.x_nStart = () => { if (!N.host) return; N.phase = { i: 0, seq: (N.phase ? N.phase.seq : 0) + 1, at: Date.now() }; presence(); play(); APP.render(); };
  APP.x_nNext = () => { if (!N.host || !N.phase) return; N.phase = { i: N.phase.i + 1, seq: N.phase.seq + 1, at: Date.now() }; presence(); if (N.phase.i < N.cfg.list.length) play(); APP.render(); };
  APP.x_nPlay = () => play();
  APP.onlineResult = o => { const ph = phaseOf(); const i = N.playing >= 0 ? N.playing : ph ? ph.i : -1; if (i < 0) return; const val = o.kind === 'match' ? (o.res.win ? 1000 : 0) + (o.res.diff || 0) : o.me && !o.me.dnf ? o.myVal : null; N.myRes[i] = { val, disp: o.kind === 'match' ? (o.res.win ? 'V ' : 'D ') + o.res.score : o.myDisp || '' }; N.playing = -1; presence(); };
  APP.onlineQuit = () => { const ph = phaseOf(); const i = N.playing >= 0 ? N.playing : ph ? ph.i : -1; if (i >= 0 && !N.myRes[i]) { N.myRes[i] = { val: null, disp: 'Abandon', st: 'abd' }; N.playing = -1; presence(); } setTimeout(() => APP.backToHub('online'), 50); };
  APP.onlineBack = () => { APP.backToHub('online'); };
  addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h.length >= 4 && !N.room) { APP.setTab('online'); enter(h, false); } });
  waitPeer().then(ok => { N.peerOk = ok; rerender(); });
  window.__N = N; window.__presence = presence;
  { const h0 = location.hash.slice(1); if (h0.length >= 4 && h0.length <= 6) { APP.setTab('online'); enter(h0, false); } }
}
