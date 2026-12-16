// Coldshot Winter Games — écrans, lancement des épreuves, résultats, médailles
import C, { T, U, $, $$, store } from './core.js';
import { initLocker, playerLook, profileCard, ACC } from './locker.js';
import { reward, saveLoadout } from './account.js';
import { COUNTRIES, CODES, flagHTML, flagCanvas, ICONS, SPORTS, SPORT, findEv, ALL_EVENTS, DIFF, WEATHER_OUT, makeField, teamName } from './data.js';
const { esc, fmt } = U;
export const APP = {};
window.__APP = APP;

// ---------------------------------------------------------------- profil
const prof = Object.assign({ name: 'Toi', country: 'FRA', variant: 0 }, store.get('profile', {}));
const saveProf = () => store.set('profile', prof);
export function kitColors(code, variant = 0) { const k = (COUNTRIES[code] || COUNTRIES.FRA).k; return variant === 1 ? { suit: k[1], acc: k[0], acc2: k[2] } : variant === 2 ? { suit: 0x0d1117, acc: k[0], acc2: k[1] } : { suit: k[0], acc: k[1], acc2: k[2] }; }
APP.prof = prof; APP.kitColors = kitColors; APP.saveProf = saveProf;
const myName = () => ACC.logged ? ACC.profile.pseudo : prof.name;

// ---------------------------------------------------------------- records
const REC = store.get('rec', {});
const MED = store.get('medals', { g: 0, s: 0, b: 0 });
function better(kind, a, b) { return b == null || (kind === 'score' || kind === 'match' ? a > b : a < b); }
function recFmt(kind, v) { return v == null ? '—' : kind === 'time' ? fmt(v) : kind === 'match' ? (v > 0 ? '+' : '') + v : U.pts(v, 1); }
function addRecord(key, kind, val, disp) {
  const r = REC[key] || (REC[key] = { best: null, disp: '', n: 0, hist: [], date: 0 }); r.n++;
  let pb = false; if (val != null && isFinite(val) && better(kind, val, r.best)) { r.best = val; r.disp = disp; r.date = Date.now(); pb = true; }
  if (val != null && isFinite(val)) { r.hist.push(+val.toFixed(3)); if (r.hist.length > 12) r.hist.shift(); }
  store.set('rec', REC); return pb;
}
APP.REC = REC;

// ---------------------------------------------------------------- vue : hub
const view = $('#view');
let curView = 'home';
function setTab(v) { if (APP.onTab) APP.onTab(v); curView = v; $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.v === v)); render(); view.scrollTop = 0; }
$('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { C.audio.sfx.click(); setTab(b.dataset.v); } });
function sndIcon() { $('#sndBtn').innerHTML = C.audio.on ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 8a5 5 0 0 1 0 8M18.5 5.5a8.5 8.5 0 0 1 0 13" stroke="currentColor" stroke-width="2" fill="none"/></svg>' : '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6" stroke="currentColor" stroke-width="2"/></svg>'; }
$('#sndBtn').addEventListener('click', () => { C.audio.toggle(); sndIcon(); }); sndIcon();

const sportCard = (s, act) => `<button class="card sport" data-act="${act}" data-s="${s.id}">${ICONS[s.icon] || ''}<span class="h3">${esc(s.name)}</span><small>${esc(s.blurb)}</small><span class="tag">${s.events.length} épreuve${s.events.length > 1 ? 's' : ''}</span></button>`;
const DISC = [['neige', 'Ski alpin et ski-alpinisme'], ['nordique', 'Nordique'], ['freestyle', 'Freestyle'], ['piste', 'Bob, luge, skeleton'], ['glace', 'Sports de glace']];
function sportGrid(act) { return DISC.map(([d, n]) => `<div class="sec"><div class="h4">${n}</div><div class="grid">${SPORTS.filter(s => s.disc === d).map(s => sportCard(s, act)).join('')}</div></div>`).join(''); }
function medCount() { return `<span class="med g">${MED.g}</span> <span class="med s">${MED.s}</span> <span class="med b">${MED.b}</span>`; }

const VIEWS = {
  home: () => `<div class="wrap"><div class="hero"><span class="kick">16 disciplines · ${ALL_EVENTS.length} épreuves</span><h1 class="h1">Les Jeux d’hiver<br>dans ton navigateur</h1><p>Ski alpin, saut, fond, biathlon, bob, luge, skeleton, snowboard, freestyle, patinage, short-track, curling et hockey. Bats tes records, vise l’or avec ton pays, ou organise un tournoi en ligne avec tes potes.</p>
    <div class="row"><button class="btn r" data-go="games">Lancer les Jeux</button><button class="btn w" data-go="online">Tournoi entre potes</button><button class="btn g" data-go="train">S’entraîner</button></div>
    <div class="row" style="gap:14px;align-items:center"><button class="pbtn" data-go="casier">${profileCard(true)}</button><span>${medCount()}</span></div></div>
    <h2 class="h2">Épreuve rapide</h2>${sportGrid('quick')}</div>`,
  train: () => `<div class="wrap"><div class="hero"><span class="kick">Entraînement</span><h1 class="h1">Choisis un sport</h1><p>Tutoriel au départ, essais illimités, réglages libres. Tes meilleurs essais comptent pour tes records.</p></div>${sportGrid('train')}</div>`,
  games: () => gamesView(),
  online: () => APP.onlineView ? APP.onlineView() : `<div class="wrap"><div class="hero"><span class="kick">En ligne</span><h1 class="h1">Tournoi entre potes</h1><p>Chargement…</p></div></div>`,
  records: () => recordsView(),
  profile: () => profileView(),
};
function render() { const f = VIEWS[curView] || VIEWS.home; const html = f(); if (view.__h === html && view.__v === curView) return; const focusId = document.activeElement && document.activeElement.id, val = focusId && document.activeElement.value; view.__h = html; view.__v = curView; view.innerHTML = html; if (focusId) { const el = document.getElementById(focusId); if (el) { el.value = val; el.focus(); } } if (APP['after_' + curView]) APP['after_' + curView](); }
APP.render = render; APP.setTab = setTab; APP.VIEWS = VIEWS; APP.curView = () => curView;

view.addEventListener('click', e => {
  const b = e.target.closest('[data-go],[data-act],[data-ev],[data-x]'); if (!b) return; const d = b.dataset;
  if (d.go) { setTab(d.go); return; }
  if (d.act === 'quick' || d.act === 'train') { eventSheet(SPORT[d.s], d.act); return; }
  if (d.x && APP['x_' + d.x]) APP['x_' + d.x](b, e);
});

// ---------------------------------------------------------------- feuille de choix d'épreuve
let sheetEl = null;
function closeSheet() { if (sheetEl) { sheetEl.remove(); sheetEl = null; } }
function eventSheet(sp, mode) {
  closeSheet();
  const opts = store.get('opts', { diff: 'normal', wx: 'auto', ai: 1 });
  sheetEl = document.createElement('div'); sheetEl.className = 'sheet';
  const evs = sp.events.map(e => { const r = REC[sp.id + ':' + e.id]; return `<button class="ev" data-k="${sp.id}:${e.id}"><div style="flex:1"><b>${esc(e.name)}</b><br><span>${esc(e.desc)}</span></div><span class="rec">${r && r.best != null ? 'Record ' + esc(r.disp) : ''}</span></button>`; }).join('');
  const chip = (key, arr, cur) => `<div class="chips" data-o="${key}">${arr.map(([k, n]) => `<button data-v="${k}" class="${String(cur) === String(k) ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  sheetEl.innerHTML = `<div class="card"><button class="ico close" data-c="1" aria-label="Fermer">✕</button><span class="kick">${mode === 'train' ? 'Entraînement' : 'Épreuve rapide'}</span><h2 class="h2" style="margin-top:10px">${esc(sp.name)}</h2>
    <div class="h4">Niveau des adversaires</div>${chip('diff', Object.entries(DIFF).map(([k, v]) => [k, v.n]), opts.diff)}
    ${sp.mod === 'biathlon' ? '' : `<div class="h4" style="margin-top:12px">Météo</div>${chip('wx', [['auto', 'Au hasard'], ...WEATHER_OUT.map(w => [w, C.env.WX[w].name])], opts.wx)}`}
    ${mode === 'train' ? `<div class="h4" style="margin-top:12px">Adversaires</div>${chip('ai', [[1, 'Avec'], [0, 'Seul']], opts.ai)}` : ''}
    <div class="h4" style="margin-top:16px">Épreuve</div><div class="evs">${evs}</div></div>`;
  document.body.appendChild(sheetEl);
  sheetEl.addEventListener('click', e => {
    if (e.target === sheetEl || e.target.closest('[data-c]')) { closeSheet(); return; }
    const ch = e.target.closest('.chips button'); if (ch) { const k = ch.parentNode.dataset.o; opts[k] = isNaN(+ch.dataset.v) ? ch.dataset.v : +ch.dataset.v; store.set('opts', opts); $$('button', ch.parentNode).forEach(x => x.classList.toggle('on', x === ch)); return; }
    const ev = e.target.closest('.ev'); if (ev) { closeSheet(); launch(ev.dataset.k, { mode, diff: opts.diff, wx: opts.wx, solo: mode === 'train' && !opts.ai }); }
  });
}

// ---------------------------------------------------------------- lancement
const modCache = {};
async function loadMod(name) { if (!modCache[name]) modCache[name] = import(`./sports/${name}.js`).then(m => m.default); return modCache[name]; }
APP.loadMod = loadMod;
let cur = null; // {key, sp, ev, cfg, session}
const SEEN = store.get('seenTuto', {});
export async function launch(key, o = {}) {
  const f = findEv(key); if (!f) return;
  const { sp, ev } = f; const modName = ev.mod || sp.mod;
  showLoad('Préparation : ' + sp.name + ' — ' + ev.name);
  const seed = o.seed ?? Math.floor(Math.random() * 1e9), rng = U.rng(seed);
  let wx = o.wx && o.wx !== 'auto' ? o.wx : null;
  if (!wx) { wx = WEATHER_OUT[Math.floor(rng() * WEATHER_OUT.length)]; if (sp.disc === 'glace') wx = 'salle'; }
  if (sp.disc === 'glace') wx = 'salle';
  const diffK = (DIFF[o.diff] || DIFF.normal).k;
  const cfg = Object.assign({ mode: 'quick', seed, rng, wx, diff: o.diff || 'normal', diffK, me: { name: myName(), country: prof.country, num: 1, ...kitColors(prof.country, prof.variant), look: playerLook() }, auto: !!o.auto || !!window.__AUTO }, o); cfg.auto = !!o.auto || !!window.__AUTO;
  cfg.field = o.field || makeField(U.rng(seed + 1), o.solo ? 0 : (o.nAI ?? 30), sp.disc, { boost: diffK, exclude: [myName()] });
  cfg.kit = c => kitColors(c, 0);
  try {
    const mod = await loadMod(modName);
    C.stop(); C.setMenuScene(null);
    C.env.set(wx);
    const s = await mod.create(C, { sp, ev, key }, cfg);
    cur = { key, sp, ev, cfg, session: s, o }; s.auto = cfg.auto;
    hideLoad(); closeSheet();
    C.start(s);
    const tut = s.tutorial; const needTut = tut && !cfg.auto && (cfg.mode === 'train' || !SEEN[sp.id + (ev.mod || '')]);
    if (needTut) showTuto(tut, () => { SEEN[sp.id + (ev.mod || '')] = 1; store.set('seenTuto', SEEN); s.begin && s.begin(); });
    else s.begin && s.begin();
  } catch (e) { console.error(e); hideLoad(); C.stop(); backToHub(); C.ui.toast('Impossible de lancer cette épreuve'); }
}
APP.launch = launch;
function showLoad(t) { $('#load').hidden = false; $('#load').style.opacity = 1; $('#loadTxt').textContent = t; }
function hideLoad() { $('#load').style.opacity = 0; setTimeout(() => { if ($('#load').style.opacity === '0') $('#load').hidden = true; }, 400); }
function showTuto(t, done) {
  const el = $('#tuto'); el.hidden = false; C.pause(true);
  el.innerHTML = `<div class="card tuto"><span class="kick">Comment jouer</span><h2 class="h2" style="margin-top:10px">${esc(t.title)}</h2><ol>${t.steps.map(s => `<li>${s}</li>`).join('')}</ol>${t.tip ? `<p class="note">${t.tip}</p>` : ''}<div class="acts"><button class="btn r" id="tGo">C’est parti</button></div></div>`;
  $('#tGo').onclick = () => { el.hidden = true; C.pause(false); done(); };
}
C.onPause = p => {
  const el = $('#pause'); if (!p || !cur) { el.hidden = true; return; } if (!$('#tuto').hidden) return;
  el.hidden = false; const ctl = (cur.session.controls || []).filter(c => c.label);
  el.innerHTML = `<div class="card"><span class="kick">Pause</span><h2 class="h2" style="margin-top:10px">${esc(cur.sp.name)} — ${esc(cur.ev.name)}</h2>
    ${ctl.length ? `<dl class="kv">${ctl.map(c => `<dt>${esc(c.label)}</dt><dd>${esc(c.help || keyNames(c.keys))}</dd>`).join('')}</dl>` : ''}
    <div class="acts"><button class="btn r" data-p="go">Reprendre</button>${cur.cfg.mode === 'online' ? '' : '<button class="btn g" data-p="re">Recommencer</button>'}${cur.session.tutorial ? '<button class="btn g" data-p="tu">Tutoriel</button>' : ''}<button class="btn g" data-p="q">Quitter</button></div></div>`;
};
const AZ = /^fr|^be/i.test(navigator.language || '');
const KN = { KeyA: AZ ? 'Q' : 'A', KeyW: AZ ? 'Z' : 'W', KeyQ: AZ ? 'A' : 'Q', KeyZ: AZ ? 'W' : 'Z', Space: 'Espace', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ShiftLeft: 'Maj', ShiftRight: 'Maj', ControlLeft: 'Ctrl', Enter: 'Entrée' };
try { navigator.keyboard && navigator.keyboard.getLayoutMap().then(m => { for (const c of ['KeyA', 'KeyW', 'KeyQ', 'KeyZ', 'KeyS', 'KeyD', 'KeyE', 'KeyR', 'KeyF', 'KeyG', 'KeyC']) { const v = m.get(c); if (v) KN[c] = v.toUpperCase(); } }).catch(() => { }); } catch (e) { }
function keyNames(k) { if (!k) return ''; if (Array.isArray(k)) return k.map(x => KN[x] || x.replace(/^Key|^Digit/, '')).join(' / '); return ['l', 'r', 'u', 'd'].filter(d => k[d]).map(d => (k[d] || []).map(x => KN[x] || x.replace(/^Key/, '')).join('/')).join(', '); }
$('#pause').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; const a = b.dataset.p; if (a === 'go') C.pause(false); else if (a === 're') restart(); else if (a === 'tu') { $('#pause').hidden = true; showTuto(cur.session.tutorial, () => { }); } else if (a === 'q') quit(); });
$('#pauseBtn').addEventListener('click', () => C.pause());
function restart() { if (!cur) return; const { key, o } = cur; launch(key, Object.assign({}, o, { seed: undefined })); }
function quit() { if (cur && cur.cfg.mode === 'online' && APP.onlineQuit) { APP.onlineQuit(); } C.stop(); cur = null; $('#res').hidden = true; backToHub(); }
APP.quit = quit;

// ---------------------------------------------------------------- résultats
C.onFinish = res => {
  if (!cur) return; const { key, sp, ev, cfg } = cur;
  const kind = res.kind || ev.kind;
  const asc = kind === 'time';
  const ents = res.entries.slice();
  if (kind !== 'match') ents.sort((a, b) => (a.dnf ? 1 : 0) - (b.dnf ? 1 : 0) || (asc ? a.val - b.val : b.val - a.val));
  cur.lastEnts = ents;
  const me = ents.find(e => e.me); const place = me ? ents.indexOf(me) + 1 : 0;
  let pb = false, myVal = null, myDisp = '';
  if (kind === 'match') { myVal = res.diff; myDisp = res.score; }
  else if (me && !me.dnf) { myVal = me.val; myDisp = me.disp; }
  if (myVal != null && cfg.mode !== 'online') pb = addRecord(key, kind, myVal, myDisp);
  else if (myVal != null) pb = addRecord(key, kind, myVal, myDisp);
  const medal = kind === 'match' ? (res.win ? 1 : 2) : place >= 1 && place <= 3 && !(me && me.dnf) ? place : 0;
  const counts = cfg.mode === 'games' || cfg.mode === 'quick';
  if (medal && counts && ents.length > 2) { MED['_gsb'[medal]]++; store.set('medals', MED); }
  const out = { key, kind, ents, place, me, pb, medal, myVal, myDisp, res };
  if (cfg.mode === 'online' && APP.onlineResult) APP.onlineResult(out);
  if (cfg.mode === 'games' && APP.gamesResult) APP.gamesResult(out);
  showResults(out);
};
function showResults(o) {
  const { sp, ev, cfg } = cur; const el = $('#res'); el.hidden = false;
  const kind = o.kind, ref = ev.ref;
  const medName = ['', 'Médaille d’or', 'Médaille d’argent', 'Médaille de bronze'][o.medal] || '';
  const head = o.kind === 'match' ? `<div class="big">${esc(o.res.score)}</div><div><div class="h3">${o.res.win ? 'Victoire' : o.res.draw ? 'Égalité' : 'Défaite'}</div><div class="note">${esc(o.res.note || '')}</div></div>`
    : `<div class="big">${o.place ? o.place + (o.place === 1 ? 'er' : 'e') : '—'}</div><div><div class="h3">${o.me && o.me.dnf ? 'Non classé' : esc(o.myDisp)}</div><div class="note">${esc(o.res.note || '')}</div></div>`;
  const rows = o.kind === 'match' ? '' : `<table class="tbl"><thead><tr><th>#</th><th>Athlète</th><th></th><th class="r">${kind === 'time' ? 'Temps' : 'Points'}</th><th class="r">Écart</th></tr></thead><tbody>${o.ents.slice(0, 30).map((e, i) => { const lead = o.ents[0]; const gap = e.dnf || i === 0 ? '' : kind === 'time' ? U.gap(e.val - lead.val) : '−' + U.pts(lead.val - e.val); return `<tr class="${e.me ? 'me' : ''}"><td class="pos">${e.dnf ? '—' : i + 1}${i < 3 && !e.dnf ? ` <span class="med ${'gsb'[i]}"></span>` : ''}</td><td>${flagHTML(e.country)} ${esc(e.name)}</td><td class="note">${esc(e.detail || '')}</td><td class="r num">${e.dnf ? esc(e.dnfTxt || 'Abandon') : esc(e.disp)}</td><td class="r num note">${gap}</td></tr>`; }).join('')}</tbody></table>`;
  const recLine = o.pb ? `<div class="warn" style="border-color:var(--green);background:rgba(61,220,132,.1);color:#bff3d6">Nouveau record personnel !</div>` : '';
  const refLine = ref && o.myVal != null && kind !== 'match' ? `<p class="note">Record des Jeux : ${kind === 'time' ? fmt(ref) : U.pts(ref)} ${better(kind, o.myVal, ref) ? '— <b style="color:var(--gold)">battu !</b>' : ''}</p>` : '';
  const acts = cfg.mode === 'online' ? `<button class="btn r" data-r="lobby">Voir le classement du salon</button>` : cfg.mode === 'games' ? `<button class="btn r" data-r="next">Suite des Jeux</button><button class="btn g" data-r="again">Recommencer</button>` : `<button class="btn r" data-r="again">Rejouer</button><button class="btn g" data-r="hub">Retour</button>`;
  el.innerHTML = `<div class="card"><span class="kick">${esc(sp.name)} · ${esc(ev.name)}</span>${medName ? ` <span class="kick" style="background:var(--${['', 'gold', 'silver', 'bronze'][o.medal]});color:#0a0e12">${medName}</span>` : ''}<div class="hd" style="margin-top:14px">${head}</div>${recLine}${refLine}${rows}<div class="acts">${o.medal && o.kind !== 'match' && o.ents.length > 2 ? '<button class="btn w" data-r="pod">Podium</button>' : ''}${acts}</div></div>`;
  if (o.medal === 1) C.audio.sfx.cheer(.6); else if (o.medal) C.audio.sfx.cheer(.35);
  if (ACC.logged && !cfg.auto && !cfg.rewarded) {
    cfg.rewarded = 1; const lv0 = ACC.level; const card = el.querySelector('.card'); const g = document.createElement('div'); g.className = 'gain'; g.textContent = 'Calcul des gains…'; card.insertBefore(g, card.querySelector('.acts'));
    const n = o.kind === 'match' ? 3 : Math.max(1, o.ents.length), rank = o.kind === 'match' ? (o.res.win ? 1 : o.res.draw ? 2 : 3) : (o.me && o.me.dnf ? n : (o.place || n));
    reward(cur ? cur.key : '', rank, n, !!o.pb, cfg.mode).then(r => { if (!r) { g.textContent = 'Gains non enregistrés (pas de connexion au serveur)'; return; } if (!r.coins && r.note) { g.textContent = 'Pas de gains : épreuve trop courte'; return; } g.innerHTML = `<b>+${r.coins}</b> pièces · <b>+${r.xp}</b> XP${ACC.level > lv0 ? ` · <b style="color:var(--gold)">Niveau ${ACC.level} du pass atteint !</b> Récupère ta récompense dans le Casier.` : ''}`; });
  }
}
$('#res').addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (!b) return; const a = b.dataset.r;
  if (a === 'again') { $('#res').hidden = true; restart(); }
  else if (a === 'hub') { quit(); }
  else if (a === 'next') { $('#res').hidden = true; C.stop(); cur = null; backToHub('games'); }
  else if (a === 'lobby') { $('#res').hidden = true; C.stop(); cur = null; if (APP.onlineBack) APP.onlineBack(); else backToHub('online'); }
  else if (a === 'pod') { $('#res').hidden = true; podium({ ents: cur && cur.lastEnts }); }
});

// ---------------------------------------------------------------- podium 3D
function podium(o) {
  const ents = (o && o.ents) || (cur && cur.lastEnts) || []; const top = ents.filter(e => !e.dnf).slice(0, 3); if (!top.length) { backToHub(); return; }
  const sp = cur.sp, ev = cur.ev; C.stop(); C.env.set(sp.disc === 'glace' ? 'salle' : 'couchant');
  const W = C.world, B = new C.Builder();
  B.box(2.2, 1.2, 2, 0xF3F6F8, 0, .6, 0); B.box(2.2, .8, 2, 0xe2e8ee, -2.3, .4, 0); B.box(2.2, .55, 2, 0xd5dde4, 2.3, .275, 0); B.box(9, .06, 5, 0x0a0e12, 0, .03, 0);
  const pm = B.mesh(); pm.receiveShadow = pm.castShadow = true; W.add(pm);
  const nums = [['1', 0, 1.205], ['2', -2.3, .805], ['3', 2.3, .555]]; nums.forEach(([n, x, y]) => { const t = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: C.label(n, 128, 128, 110, null, '#0a0e12'), transparent: true })); t.position.set(x, y / 2, 1.01); W.add(t); });
  const fl = C.terrain({ w: 300, d: 300, seg: 8, h: () => 0 }); W.add(fl);
  const pos = [[0, 1.2], [-2.3, .8], [2.3, .55]];
  const ath = top.map((e, i) => { const k = kitColors(e.country, 0); const a = C.athlete({ kit: 'none', ...k, num: i + 1, tag: e.name, flag: flagCanvas(e.country, 60, 40), look: e.me ? playerLook() : undefined }); a.isMe = !!e.me; a.blob = true; a.root.position.set(pos[i][0], pos[i][1], 0); W.add(a.root); return a; });
  // mâts et drapeaux
  const flags = top.map((e, i) => { const x = [0, -2.3, 2.3][i]; const mast = new T.Mesh(new T.CylinderGeometry(.04, .04, 8, 8), C.mat(0xc9d3db, { metalness: .6, roughness: .3 })); mast.position.set(x * 1.6, 4, -4); W.add(mast); const f = C.flagMesh(new T.CanvasTexture(flagCanvas(e.country, 120, 80)), 1.8, 1.2); f.position.set(x * 1.6, 1, -4); W.add(f); return f; });
  const cr = []; for (let r = 0; r < 6; r++) for (let i = 0; i < 40; i++) { const a = -1.1 + i / 39 * 2.2, R = 12 + r * 1.1; cr.push([Math.sin(a) * R, r * .5, Math.cos(a) * R, a + Math.PI]); }
  W.add(C.crowd(cr, [0xFF3D2E, 0x2F6FE4, 0xF3F6F8, 0xFFC93C, 0x1E9E54]));
  C.crowdU.uX.value = 1;
  let t = 0; C.audio.sfx.cheer(.6);
  const s = { controls: [], noPause: true, focus: new T.Vector3(0, 1, 0), update(dt) { t += dt; flags.forEach((f, i) => { f.position.y = Math.min(7.2 - i * .4, 1 + t * .9); }); }, frame(rdt) { ath.forEach((a, i) => { if (a.isMe) { const J = C.celebPose(a.look.celeb, t); C.pose(a, J, 8, rdt); a.root.rotation.y = 0; return; } C.pose(a, C.J(i === 0 ? { sLx: -2.9 + Math.sin(t * 5) * .15, sRx: -2.9 - Math.sin(t * 5) * .15, eL: -.2, eR: -.2, sLz: .3, sRz: .3 } : { sLx: -.3, sRx: -2.6 + Math.sin(t * 3 + i) * .2, eR: -.3 }), 8, rdt); a.root.rotation.y = 0; }); const ang = Math.sin(t * .25) * .5; C.camRig.follow(new T.Vector3(Math.sin(ang) * 9, 2.6, Math.cos(ang) * 9), new T.Vector3(0, 1.6, 0), 2, 3, rdt); }, dispose() { } };
  C.camRig.snap(new T.Vector3(0, 3, 12), new T.Vector3(0, 1.6, 0)); C.start(s); $('#hud').hidden = true;
  const el = $('#pod'); el.hidden = false; el.innerHTML = `<div class="cap"><div class="h4">${esc(sp.name)} · ${esc(ev.name)}</div><div class="h1">${flagHTML(top[0].country)} ${esc(top[0].name)}</div><div class="row" style="justify-content:center;margin-top:14px"><button class="btn r" id="podBack">Continuer</button></div></div>`;
  $('#podBack').onclick = () => { el.hidden = true; C.stop(); if (cur && cur.cfg.mode === 'games') { cur = null; backToHub('games'); } else { cur = null; backToHub(); } };
}
APP.podium = podium;

// ---------------------------------------------------------------- mode Jeux (solo, avec médailles par pays)
const PROGRAMS = { express: { n: 'Express', d: 'Une épreuve par sport (16 épreuves)', list: () => SPORTS.map(s => s.id + ':' + s.events[0].id) }, complet: { n: 'Complet', d: `Toutes les épreuves (${ALL_EVENTS.length})`, list: () => ALL_EVENTS.slice() }, mini: { n: 'Découverte', d: '6 épreuves variées', list: () => ['alpin:descente', 'saut:normal', 'bob:bob2', 'vitesse:500', 'curling:rapide', 'snowboard:bigair'] } };
let G = store.get('games', null);
function gamesView() {
  if (!G || G.done && !G.show) return `<div class="wrap"><div class="hero"><span class="kick">Les Jeux</span><h1 class="h1">Vise l’or pour ton pays</h1><p>Enchaîne les épreuves contre les meilleurs athlètes du monde. Chaque podium rapporte une médaille à ton pays dans le tableau des médailles.</p></div>
    <div class="card"><div class="h4">Ton pays</div><div class="row" style="margin-bottom:14px">${flagHTML(prof.country)} <b>${esc(teamName(prof.country))}</b> <button class="btn g s" data-go="profile">Changer</button></div>
    <div class="h4">Programme</div><div class="evs">${Object.entries(PROGRAMS).map(([k, p]) => `<button class="ev" data-x="gstart" data-p="${k}"><b>${p.n}</b><span>${p.d}</span></button>`).join('')}</div>
    <div class="h4" style="margin-top:14px">Niveau</div><div class="chips" id="gDiff">${Object.entries(DIFF).map(([k, v]) => `<button data-v="${k}" class="${(store.get('gdiff', 'normal')) === k ? 'on' : ''}">${v.n}</button>`).join('')}</div></div></div>`;
  const nx = G.list[G.idx], f = nx && findEv(nx);
  const table = Object.entries(G.table).map(([c, m]) => [c, m]).sort((a, b) => b[1].g - a[1].g || b[1].s - a[1].s || b[1].b - a[1].b).slice(0, 12);
  return `<div class="wrap"><div class="hero"><span class="kick">Les Jeux · ${PROGRAMS[G.prog].n}</span><h1 class="h1">${G.done ? 'Jeux terminés' : `Épreuve ${G.idx + 1} / ${G.list.length}`}</h1>${f ? `<p>${esc(f.sp.name)} — ${esc(f.ev.name)}</p>` : ''}<div class="row">${f ? `<button class="btn r" data-x="gnext">Lancer l’épreuve</button><button class="btn g" data-x="gskip">Passer</button>` : ''}<button class="btn g" data-x="gquit">${G.done ? 'Nouveaux Jeux' : 'Abandonner les Jeux'}</button></div></div>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))"><div class="card"><div class="h4">Tableau des médailles</div><table class="tbl medt"><thead><tr><th>#</th><th>Pays</th><th>Or</th><th>Arg.</th><th>Br.</th></tr></thead><tbody>${table.map(([c, m], i) => `<tr class="${c === G.country ? 'me' : ''}"><td class="pos">${i + 1}</td><td>${flagHTML(c)} ${esc(teamName(c))}</td><td>${m.g}</td><td>${m.s}</td><td>${m.b}</td></tr>`).join('') || '<tr><td colspan="5" class="note">Aucune médaille pour l’instant.</td></tr>'}</tbody></table></div>
    <div class="card"><div class="h4">Programme</div><div class="evs" style="max-height:420px;overflow:auto">${G.list.map((k, i) => { const ff = findEv(k), r = G.res[k]; return `<div class="ev" style="opacity:${i < G.idx ? .7 : 1}"><b style="font-size:16px">${esc(ff.sp.name)} · ${esc(ff.ev.name)}</b><span class="rec">${r ? (r.medal ? `<span class="med ${'_gsb'[r.medal]}"></span> ` : '') + esc(r.txt) : i === G.idx ? 'À suivre' : ''}</span></div>`; }).join('')}</div></div></div></div>`;
}
APP.after_games = () => { const gd = $('#gDiff'); if (gd) gd.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; store.set('gdiff', b.dataset.v); $$('button', gd).forEach(x => x.classList.toggle('on', x === b)); }); };
APP.x_gstart = b => { G = { prog: b.dataset.p, list: PROGRAMS[b.dataset.p].list(), idx: 0, country: prof.country, table: {}, res: {}, diff: store.get('gdiff', 'normal'), done: false }; store.set('games', G); render(); };
APP.x_gnext = () => { if (!G) return; launch(G.list[G.idx], { mode: 'games', diff: G.diff }); };
APP.x_gskip = () => { if (!G) return; G.idx++; if (G.idx >= G.list.length) G.done = true; store.set('games', G); render(); };
APP.x_gquit = () => { if (G && !G.done && !confirmBox()) return; G = null; store.del('games'); render(); };
function confirmBox() { return true; }
APP.gamesResult = o => {
  if (!G) return; const key = G.list[G.idx]; if (key !== o.key) return;
  const add = (c, m) => { const t = G.table[c] || (G.table[c] = { g: 0, s: 0, b: 0 }); t['_gsb'[m]]++; };
  if (o.kind === 'match') { const opp = o.res.opp || 'SWE'; if (o.res.win) { add(G.country, 1); add(opp, 2); } else { add(opp, 1); add(G.country, 2); } const r = U.rng(G.idx + 9); add(CODES[Math.floor(r() * CODES.length)], 3); G.res[key] = { medal: o.res.win ? 1 : 2, txt: o.res.score }; }
  else { o.ents.filter(e => !e.dnf).slice(0, 3).forEach((e, i) => add(e.country, i + 1)); G.res[key] = { medal: o.medal, txt: o.place ? o.place + (o.place === 1 ? 'er' : 'e') + ' · ' + (o.myDisp || '') : '—' }; }
  G.idx++; if (G.idx >= G.list.length) G.done = true; store.set('games', G);
};

// ---------------------------------------------------------------- records
function recordsView() {
  const tot = Object.values(REC).reduce((a, r) => a + r.n, 0);
  return `<div class="wrap"><div class="hero"><span class="kick">Records</span><h1 class="h1">Tes records</h1><div class="stat"><div><small>Épreuves jouées</small><strong>${tot}</strong></div><div><small>Médailles</small><strong>${medCount()}</strong></div><div><small>Records établis</small><strong>${Object.values(REC).filter(r => r.best != null).length} / ${ALL_EVENTS.length}</strong></div></div></div>
  ${SPORTS.map(s => `<div class="sec"><div class="h4">${esc(s.name)}</div><table class="tbl"><tbody>${s.events.map(e => { const r = REC[s.id + ':' + e.id]; return `<tr><td style="width:40%"><b>${esc(e.name)}</b></td><td class="num">${r && r.best != null ? esc(r.disp) : '<span class="note">—</span>'}</td><td class="note">${r ? r.n + ' essai' + (r.n > 1 ? 's' : '') : ''}</td><td class="note">Record des Jeux : ${e.kind === 'time' ? fmt(e.ref) : e.kind === 'match' ? '—' : U.pts(e.ref)}</td><td class="r"><button class="btn g s" data-x="play" data-k="${s.id}:${e.id}">Jouer</button></td></tr>`; }).join('')}</tbody></table></div>`).join('')}</div>`;
}
APP.x_play = b => launch(b.dataset.k, { mode: 'quick', diff: store.get('opts', {}).diff || 'normal' });

// ---------------------------------------------------------------- profil et réglages
function profileView() {
  const k = v => kitColors(prof.country, v);
  return `<div class="wrap"><div class="hero"><span class="kick">Profil</span><h1 class="h1">${esc(myName())}</h1></div>
  <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(320px,1fr))"><div class="card"><div class="h4">Pseudo</div>${ACC.logged ? `<div class="h3">${esc(ACC.profile.pseudo)}</div><p class="note">Pseudo de ton compte en ligne.</p>` : `<input id="pName" class="inp" maxlength="14" value="${esc(prof.name)}">`}
    <div class="h4" style="margin-top:16px">Tenue</div><div class="row">${[0, 1, 2].map(v => `<span class="sw ${prof.variant === v ? 'on' : ''}" data-x="var" data-v="${v}" style="background:linear-gradient(135deg,${U.hex(k(v).suit)} 55%,${U.hex(k(v).acc)} 55% 80%,${U.hex(k(v).acc2)} 80%)"></span>`).join('')}</div>
    <div class="h4" style="margin-top:16px">Pays</div><div class="cflags">${CODES.map(c => `<button data-x="ctry" data-c="${c}" class="${prof.country === c ? 'on' : ''}">${flagHTML(c)} ${esc(teamName(c))}</button>`).join('')}</div></div>
  <div class="card"><div class="h4">Qualité graphique</div><div class="chips" id="qChips">${['auto', 'bas', 'moyen', 'haut', 'ultra'].map(q => `<button data-v="${q}" class="${C.qName === q ? 'on' : ''}">${q === 'auto' ? 'Auto' : q[0].toUpperCase() + q.slice(1)}</button>`).join('')}</div><p class="note">Auto choisit selon ton appareil. La résolution baisse toute seule si le jeu ralentit.</p>
    <div class="h4" style="margin-top:16px">Résolution dynamique</div><div class="chips" id="drsChips"><button data-v="1" class="${store.get('drs', true) ? 'on' : ''}">Activée</button><button data-v="0" class="${store.get('drs', true) ? '' : 'on'}">Désactivée</button></div>
    <div class="h4" style="margin-top:16px">Sauvegarde</div><div class="row"><button class="btn g s" data-x="exp">Exporter</button><label class="btn g s" style="cursor:pointer">Importer<input type="file" id="impF" accept=".json" hidden></label><button class="btn g s" data-x="wipe">Tout effacer</button></div><p class="note" id="saveNote"></p></div></div></div>`;
}
APP.after_profile = () => {
  $('#pName') && $('#pName').addEventListener('input', e => { prof.name = e.target.value.trim().slice(0, 14) || 'Toi'; saveProf(); });
  $('#qChips').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; C.setQuality(b.dataset.v); $$('#qChips button').forEach(x => x.classList.toggle('on', x === b)); });
  $('#drsChips').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; store.set('drs', b.dataset.v === '1'); $$('#drsChips button').forEach(x => x.classList.toggle('on', x === b)); });
  $('#impF').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; try { const n = store.load(JSON.parse(await f.text())); $('#saveNote').textContent = n + ' éléments importés. Recharge la page.'; } catch (er) { $('#saveNote').textContent = 'Fichier invalide.'; } });
};
APP.x_ctry = b => { prof.country = b.dataset.c; saveProf(); if (ACC.logged) saveLoadout(ACC.loadout, prof.country); render(); };
APP.x_var = b => { prof.variant = +b.dataset.v; saveProf(); render(); };
APP.x_exp = () => { const blob = new Blob([JSON.stringify(store.dump())], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'coldshot-sauvegarde.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
APP.x_wipe = b => { if (b.dataset.sure) { Object.keys(store.dump()).forEach(k => localStorage.removeItem(k)); location.reload(); } else { b.dataset.sure = 1; b.textContent = 'Confirmer'; } };

// ---------------------------------------------------------------- fond animé du menu
function buildMenuScene() {
  const W = C.world; C.env.set(store.get('menuWx', 'couchant'));
  const h = (x, z) => { const d = Math.hypot(x, z); return Math.max(0, d - 60) * .18 + Math.sin(x * .02) * Math.cos(z * .017) * 8 + Math.sin(x * .07 + z * .05) * 1.5; };
  W.add(C.terrain({ w: 1400, d: 1400, seg: 120, h, rep: 18, color: (x, z, y, c) => c.setRGB(1, 1, 1).lerp(new T.Color(.82, .88, .95), U.clamp(y / 80, 0, .6)) }));
  const tp = [], r = U.rng(3); for (let i = 0; i < 1600; i++) { const a = r() * 6.283, d = 40 + r() * 600, x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(z + 40) < 18) continue; tp.push([x, h(x, z), z, .8 + r() * 1.3]); } W.add(C.forest(tp));
  // un petit tremplin et des skieurs qui passent
  const sk = [0, 1, 2].map(i => { const c = kitColors(CODES[(i * 5 + 1) % CODES.length]); const a = C.athlete({ kit: 'xc', ...c, num: 10 + i }); W.add(a.root); return a; });
  let t = 0;
  C.camRig.snap(new T.Vector3(30, 14, 50), new T.Vector3(0, 4, -20));
  C.setMenuScene(dt => { t += dt; sk.forEach((a, i) => { const x = ((t * 5.2 + i * 9) % 160) - 80, z = -40 + i * 2.2; a.root.position.set(x, h(x, z), z); a.root.rotation.y = Math.PI / 2; a.ph += dt * 1.2; const p = a.ph % 1, s = Math.sin(p * 6.283); C.pose(a, C.J({ py: .9, tor: .35, sLx: -1 - s * .8, sRx: -1 + s * .8, eL: -.4, eR: -.4, tLx: -.3 + s * .35, tRx: -.3 - s * .35, kL: .35, kR: .35, poL: .3, poR: .3 }), 10, dt); }); const a = t * .03; C.camRig.follow(new T.Vector3(Math.sin(a) * 60, 16 + Math.sin(t * .1) * 3, Math.cos(a) * 60 - 10), new T.Vector3(0, 3, -30), 1, 1, dt); });
}
function backToHub(v) { C.stop(); if (curView === 'casier' && !v && APP.lockerReset) APP.lockerReset(); else buildMenuScene(); $('#hub').hidden = false; if (v) setTab(v); else render(); }
APP.backToHub = backToHub; APP.buildMenuScene = buildMenuScene;

// ---------------------------------------------------------------- démarrage
async function boot() {
  try { await Promise.race([document.fonts ? document.fonts.ready : 0, C.wait(2)]); } catch (e) { }
  initLocker(APP); APP.lockerReset = () => { APP.onTab('__'); APP.onTab('casier'); };
  buildMenuScene(); setTab('home');
  hideLoad();
  import('./net.js').then(m => m.init && m.init(C, APP)).catch(e => console.warn('net', e));
  const q = new URLSearchParams(location.search); const play = q.get('play');
  if (q.has('gallery')) { // planche de contrôle des athlètes et des poses (tests)
    C.setMenuScene(null); C.stop(); C.env.set('soleil'); const W = C.world; W.add(C.terrain({ w: 80, d: 80, seg: 4, h: () => 0 }));
    const L = [['alpine', { py: .9, tor: .45, sLx: -.6, sRx: -.6, eL: -.5, eR: -.5, poL: .7, poR: .7, kL: .25, kR: .25, tLx: -.2, tRx: -.2 }], ['alpine', { py: .56, tor: 1.25, tLx: -1.15, tRx: -1.15, kL: 1.8, kR: 1.8, sLx: -1.1, sRx: -1.1, eL: -1.7, eR: -1.7, poL: 1.25, poR: 1.25 }], ['xc', { py: .86, tor: .5, tz: .12, sLx: .2, sRx: .2, eL: -.6, eR: -.6, poL: .6, poR: .6, tLz: .05, tRz: .4, tLx: -.35, tRx: -.35, kL: .45, kR: .45, tLy: .28, tRy: .28 }], ['speed', { py: .66, tor: 1.2, hx: .45, sLx: .5, sRx: .5, sLz: .1, sRz: .1, eL: -.1, eR: -.1, tLx: -1.05, tRx: -1.05, kL: 1.55, kR: 1.55, tRz: .4 }], ['board', { py: .78, tor: .3, tLz: .2, tRz: .2, tLx: -.4, tRx: -.4, kL: .8, kR: .8, sLx: -.4, sRx: -.4, sLz: .7, sRz: .7, eL: -.5, eR: -.5 }], ['hockey', { py: .78, tor: .65, tLx: -.55, tRx: -.55, kL: .9, kR: .9, sLx: -.9, sRx: -1.1, sLz: .25, sRz: .1, eL: -.7, eR: -.5, poR: .5 }], ['skate', { py: .92, tor: 1.45, tLx: -.05, kL: .1, tRx: 1.4, kR: .05, sLz: 1.2, sRz: 1.2, hx: -.6 }], ['curling', { py: .45, tor: .9, tLx: -1.3, kL: 2, tRx: .9, kR: .3, sLx: -1.4, sRx: -.6, eL: -.2, hx: .6 }], ['jump', { py: .48, tor: 1.45, sLx: .5, sRx: .5, sLz: .15, sRz: .15, eL: -.2, eR: -.2, tLx: -1.45, tRx: -1.45, kL: 2.3, kR: 2.3, hx: .25 }], ['none', {}]];
    L.forEach(([kit, j], i) => { const k = kitColors(CODES[i * 3 % CODES.length]); const a = C.athlete({ kit, ...k, num: i + 1 }); a.root.position.set((i - 4.5) * 1.6, 0, 0); a.root.rotation.y = .5; W.add(a.root); C.pose(a, C.J(j), 1, 1); });
    C.camRig.snap(new T.Vector3(0, 1.6, 8.5), new T.Vector3(0, .9, 0)); C.start({ controls: [], update() { }, frame() { }, noPause: true }); $('#hud').hidden = true; hideLoad(); return;
  } if (play) launch(play, { mode: q.get('mode') || 'quick', auto: q.has('auto'), diff: q.get('diff') || 'normal', wx: q.get('wx') || 'auto', seed: q.has('seed') ? +q.get('seed') : undefined, solo: q.has('solo') });
}
boot();
