// Casier : compte, vestiaire avec aperçu 3D, boutique, coffres et pass
import C, { T, U, $, $$ } from './core.js';
import { CODES, flagHTML, teamName } from './data.js';
import { ITEMS, BY_ID, CATS, RAR, PATTERNS, BADGE_IC, PASS, PASS_XP, CHESTS, dailyShop, resolveLook } from './cosmetics.js';
import { ACC, initAccount, signup, login, logout, saveLoadout, openChest, buy, claim } from './account.js';
const { esc } = U;
const hex = n => '#' + (n >>> 0).toString(16).padStart(6, '0');
let APP = null;
const L = { sub: 'vest', cat: 'tenue', tryId: null, a: null, kit: 'alpine', rot: .5, t: 0, active: false, err: '', msg: '', busy: false, auth: 'login' };

// ------------------------------------------------ miniatures (motif calculé comme sur la tenue)
const fr = x => x - Math.floor(x), h31 = (x, y, z) => { x = fr(x * .3183099 + .1) * 17; y = fr(y * .3183099 + .1) * 17; z = fr(z * .3183099 + .1) * 17; return fr(x * y * z * (x + y + z)); };
const vn = (x, y, z) => { const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z); let fx = x - ix, fy = y - iy, fz = z - iz; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz); const l = (a, b, t) => a + (b - a) * t, h = (a, b, c) => h31(ix + a, iy + b, iz + c); return l(l(l(h(0, 0, 0), h(1, 0, 0), fx), l(h(0, 1, 0), h(1, 1, 0), fx), fy), l(l(h(0, 0, 1), h(1, 0, 1), fx), l(h(0, 1, 1), h(1, 1, 1), fx), fy), fz); };
const fbm = (x, y, z) => { let a = .5, s = 0; for (let i = 0; i < 4; i++) { s += a * vn(x, y, z); x *= 2.03; y *= 2.03; z *= 2.03; a *= .5; } return s; };
const sm = (a, b, x) => { const t = U.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function patColor(k, x, y, z, nx, c1, c2, c3) {
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  switch (k) {
    case 1: return fr(y * 7) < .5 ? c1 : c2;
    case 2: { const d = Math.abs(x * .9 + (y - 1.2)); return d < .07 ? c2 : d < .095 ? c3 : c1; }
    case 3: return mix(c1, c2, sm(.35, 1.55, y));
    case 4: return fr((y + Math.abs(x) * 1.3) * 4) < .5 ? c1 : c2;
    case 5: { const f = fbm(x * 5, y * 5, z * 5); return f < .43 ? c3 : f < .55 ? c2 : c1; }
    case 6: { const zz = Math.abs(fr(y * 3) - .5) * .6, l = Math.abs(fr(x * 2 + z * 1.5 + zz) - .5); return l < .05 ? c2 : l < .08 ? c3 : c1; }
    case 7: return (Math.floor(x * 7) + Math.floor(y * 7) + Math.floor(z * 7)) % 2 === 0 ? c1 : c2;
    case 8: { const f = y - .15 - fbm(x * 7, y * 2.5, z * 7) * .75; return f < 0 ? c3 : f < .24 ? c2 : c1; }
    case 9: { const w = Math.sin(y * 7 + Math.sin(x * 6 + z * 4) * 1.6); return mix(mix(c1, c2, sm(.2, .9, w)), c3, sm(.3, .95, -w) * .85); }
    case 10: { const f = fbm(x * 3.5, y * 3.5, z * 3.5); const c = mix(c1, c2, sm(.45, .8, f)); return h31(Math.floor(x * 70), Math.floor(y * 70), Math.floor(z * 70)) > .972 ? c3 : c; }
    case 11: return (y > 1.12 && y < 1.18) || (y > 1.3 && y < 1.36) ? c2 : y > 1.21 && y < 1.27 ? c3 : c1;
    case 12: { const a = fr((x + y + z) * 28) < .5 ? 0 : 1, b = fr((y - x - z) * 28) < .5 ? 0 : 1; return Math.abs(a - b) ? c2 : c1; }
    case 13: { const s = Math.abs(nx); return s > .62 ? c2 : s > .52 ? c3 : c1; }
    case 14: { const qx = fr(x * 9) - .5, qy = fr(y * 9) - .5, qz = fr(z * 9) - .5; return qx * qx + qy * qy + qz * qz < .06 ? c2 : c1; }
    case 15: { const ux = (x + z) * 5, uy = y * 5, gx = fr(ux), gy = fr(uy), o = gy < gx ? .5 : 0, h = h31(Math.floor(ux) + o, Math.floor(uy) + o, 3); return h < .4 ? c1 : h < .75 ? c2 : c3; }
    case 16: { const v = Math.abs(Math.sin((x + y * 1.3 + z + fbm(x * 3, y * 3, z * 3) * 1.7) * 7)); return mix(mix(c1, c2, Math.pow(1 - v, 10)), c3, Math.pow(1 - v, 40) * (vn(x * 2, y * 2, z * 2) > .55 ? 1 : 0)); }
    case 17: return Math.sin(y * 20 + fbm(x * 4, y * 4, z * 4) * 6 + Math.abs(x) * 4) > .55 ? c2 : c1;
    case 18: { const h = h31(Math.floor(x * 16), Math.floor(y * 16), Math.floor(z * 16)); return h < .5 ? c1 : h < .82 ? c2 : c3; }
    case 19: return Math.abs(x) < .01 ? c3 : x > 0 ? c1 : c2;
    case 20: { const w = Math.sin(y * 14 + Math.sin(x * 8 + z * 8) * 1.3); return Math.abs(w) < .12 ? c3 : w > 0 ? c2 : c1; }
    default: return c1;
  }
}
const thumbCache = {};
function patThumb(k, c) {
  const key = k + ':' + c.join(','); if (thumbCache[key]) return thumbCache[key];
  const S = 48, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), im = g.createImageData(S, S);
  const cc = c.map(v => [(v >> 16) & 255, (v >> 8) & 255, v & 255]);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = (i / S - .5) * .6, y = 1.55 - j / S * 1.0, nx = x / .32; const col = patColor(k, x, y, .05, nx, ...cc); const o = (j * S + i) * 4; im.data[o] = col[0]; im.data[o + 1] = col[1]; im.data[o + 2] = col[2]; im.data[o + 3] = 255; }
  g.putImageData(im, 0, 0); return (thumbCache[key] = cv.toDataURL());
}
function thumb(it) {
  const d = it.d, c = d.c;
  if (it.cat === 'tenue') { const k = d.pat === 'pays' ? 13 : PATTERNS.indexOf(d.pat); const kc = APP.kitColors(APP.prof.country, 0); return `<i class="th" style="background:url(${patThumb(k, d.pat === 'pays' ? [kc.suit, kc.acc, kc.acc2] : c)}) center/cover"></i>`; }
  if (it.cat === 'badge') return `<i class="th bd"><svg viewBox="0 0 24 24" fill="${hex(d.c)}" stroke="${hex(d.c)}" stroke-width="1.2" stroke-linejoin="round"><path d="${BADGE_IC[d.ic]}"/></svg></i>`;
  if (it.cat === 'banniere') return `<i class="th" style="background:${banBg(d)}"></i>`;
  if (it.cat === 'titre') return `<i class="th tt">${esc(it.name)}</i>`;
  if (it.cat === 'celeb') return `<i class="th ic">${CELEB_IC}</i>`;
  if (it.cat === 'coiffure' || it.cat === 'barbe') return `<i class="th ic" style="color:var(--ink)">${it.cat === 'barbe' ? BEARD_IC : HAIR_IC}</i>`;
  if (it.cat === 'peau' || it.cat === 'cheveux') return `<i class="th"><b class="dot" style="background:${d.rb ? 'conic-gradient(#ff5f6d,#ffc93c,#3ddc84,#2ef2ff,#9b5cff,#ff5f6d)' : hex(d.c)}"></b></i>`;
  if (it.cat === 'luge' && d.pays) { const kc = APP.kitColors(APP.prof.country, 0); return `<i class="th" style="background:linear-gradient(135deg,${hex(kc.acc2)} 0 55%,${hex(kc.suit)} 55% 80%,${hex(kc.acc)} 80%)"></i>`; }
  if (Array.isArray(c)) { const t = it.cat === 'trainee' ? (d.rb ? 'conic-gradient(#ff5f6d,#ffc93c,#3ddc84,#2ef2ff,#9b5cff,#ff5f6d)' : `radial-gradient(circle at 40% 40%,${hex(c[0])},${hex(c[1])})`) : `linear-gradient(135deg,${hex(c[0])} 0 55%,${hex(c[1])} 55% 80%,${hex(c[2] ?? c[1])} 80%)`; return `<i class="th${d.metal || d.mir ? ' mt' : ''}" style="background:${t}"></i>`; }
  return '<i class="th"></i>';
}
const HAIR_IC = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3C7 3 4 6.5 4 11c0 2 .6 3.7 1.6 5 .3-3 1.6-5.4 3.6-6.4 1.6 1.8 4.4 2.8 7.6 2.4 1 1.1 1.6 2.4 1.8 4 1-1.3 1.4-3 1.4-5C20 6.5 17 3 12 3z"/></svg>';
const BEARD_IC = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 9c0 6 3 11 7 11s7-5 7-11c-1.5 2-3.5 3-7 3S6.5 11 5 9zm4 1c1 .8 2 1 3 1s2-.2 3-1c-.5 1.2-1.6 2-3 2s-2.5-.8-3-2z"/></svg>';
const CELEB_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="5" r="2.2"/><path d="M12 8v7M12 15l-3 6M12 15l3 6M5 4l7 6 7-6"/></svg>';
function banBg(d) { const g = d.g; if (d.m === 'damier') return `repeating-conic-gradient(${g[0]} 0 25%,${g[1]}22 0 50%) 0 0/22px 22px,${g[0]}`; if (d.m === 'rayures') return `repeating-linear-gradient(115deg,${g[0]} 0 14px,${g[1]} 14px 18px${g[2] ? `,${g[2]} 18px 20px` : ''})`; return `linear-gradient(120deg,${g.join(',')})`; }
const COIN = '<svg class="coin" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#FFC93C"/><circle cx="12" cy="12" r="7" fill="none" stroke="#b8860b" stroke-width="1.6"/><path d="M12 7.5l1.4 2.9 3.1.4-2.3 2.1.6 3.1-2.8-1.6-2.8 1.6.6-3.1-2.3-2.1 3.1-.4z" fill="#b8860b"/></svg>';
const LOCK = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 10V8a5 5 0 0110 0v2h1v11H6V10zm2 0h6V8a3 3 0 00-6 0z"/></svg>';
function srcTxt(it) { return it.src === 'pass' ? `Pass niveau ${it.lvl}` : it.src === 'chest' ? 'Uniquement dans les coffres' : `Boutique ou coffres · ${it.price} pièces`; }

// ------------------------------------------------ carte de profil (bannière, badge, titre)
export function profileCard(small) {
  const lo = ACC.loadout, ban = BY_ID[lo.banniere].d, bd = BY_ID[lo.badge].d, ti = BY_ID[lo.titre];
  const name = ACC.logged ? ACC.profile.pseudo : APP.prof.name, lvl = ACC.level, pr = ACC.logged ? (ACC.xp % PASS_XP) / PASS_XP : 0;
  return `<div class="pcard${small ? ' sm' : ''}" style="background:${banBg(ban)}"><i class="pbadge"><svg viewBox="0 0 24 24" fill="${hex(bd.c)}" stroke="${hex(bd.c)}" stroke-width="1.2" stroke-linejoin="round"><path d="${BADGE_IC[bd.ic]}"/></svg></i>
    <div class="pinfo"><b>${flagHTML(APP.prof.country)} ${esc(name)}</b><small style="color:${RAR[ti.rar].c}">${esc(ti.name)}</small>${ACC.logged ? `<div class="lvl"><span>Niv. ${lvl}</span><i><em style="width:${(lvl >= 50 ? 1 : pr) * 100}%"></em></i></div>` : '<small class="note">Invité · pas de compte</small>'}</div>
    ${ACC.logged ? `<div class="pcoins">${COIN}<b>${ACC.coins}</b></div>` : ''}</div>`;
}
// ------------------------------------------------ vue principale du casier
function view() {
  const subs = [['vest', 'Vestiaire'], ['shop', 'Boutique'], ['pass', 'Pass'], ['acc', ACC.logged ? 'Mon compte' : 'Connexion']];
  let body = '';
  if (L.sub === 'vest') body = vestView(); else if (L.sub === 'shop') body = shopView(); else if (L.sub === 'pass') body = passView(); else body = accView();
  return `<div class="locker"><div class="lpanel">${profileCard()}<div class="chips lsub">${subs.map(([k, n]) => `<button data-x="lsub" data-v="${k}" class="${L.sub === k ? 'on' : ''}">${n}</button>`).join('')}</div>${L.msg ? `<div class="warn" style="border-color:var(--green);background:rgba(61,220,132,.1);color:#bff3d6">${esc(L.msg)}</div>` : ''}${L.err ? `<div class="warn err">${esc(L.err)}</div>` : ''}${body}</div><div class="lstage" id="lstage"><span class="note">Glisse pour tourner</span></div></div>`;
}
function vestView() {
  const groups = [...new Set(CATS.map(c => c.g))];
  const own = ACC.owned, lo = ACC.loadout, cat = CATS.find(c => c.id === L.cat);
  const list = ITEMS.filter(x => x.cat === L.cat).sort((a, b) => (ACC.has(b.id) - ACC.has(a.id)) || (RAR[a.rar].w - RAR[b.rar].w));
  const nOwn = list.filter(x => ACC.has(x.id)).length;
  const sel = L.tryId && BY_ID[L.tryId];
  return `<div class="cats">${groups.map(g => `<div class="cg"><small>${g}</small><div class="chips">${CATS.filter(c => c.g === g).map(c => `<button data-x="lcat" data-v="${c.id}" class="${L.cat === c.id ? 'on' : ''}">${c.n}</button>`).join('')}</div></div>`).join('')}</div>
  <div class="h4" style="margin-top:14px">${esc(cat.n)} · ${nOwn}/${list.length} débloqués</div>
  ${sel && !ACC.has(sel.id) ? `<div class="tryon"><span>Essai : <b style="color:${RAR[sel.rar].c}">${esc(sel.name)}</b> — ${srcTxt(sel)}</span>${sel.src === 'shop' && ACC.logged ? `<button class="btn r s" data-x="buy" data-v="${sel.id}" ${ACC.coins < sel.price ? 'disabled' : ''}>${COIN} ${sel.price}</button>` : ''}<button class="btn g s" data-x="untry">Annuler</button></div>` : ''}
  <div class="items">${list.map(it => { const has = ACC.has(it.id), on = lo[it.cat] === it.id, tr = L.tryId === it.id; return `<button class="it${on ? ' on' : ''}${has ? '' : ' lk'}${tr ? ' tr' : ''}" data-x="item" data-v="${it.id}" style="--rc:${RAR[it.rar].c}" title="${esc(it.name)}">${thumb(it)}<span>${esc(it.name)}</span><em>${RAR[it.rar].n}</em>${has ? '' : `<i class="lock">${LOCK}</i>`}</button>`; }).join('')}</div>
  ${ACC.logged ? '' : '<p class="note">En invité, tu as les objets de base. <a href="#" data-x="lsub" data-v="acc">Crée un compte</a> pour gagner des pièces, ouvrir des coffres et avancer dans le pass.</p>'}`;
}
function nextReset() { const n = new Date(), r = Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1) - n; const h = Math.floor(r / 36e5), m = Math.floor(r % 36e5 / 6e4); return `${h} h ${String(m).padStart(2, '0')}`; }
function shopView() {
  if (!ACC.logged) return needAcc('la boutique et les coffres');
  const items = dailyShop();
  return `<div class="h4" style="margin-top:6px">Coffres</div><div class="chests">
    ${ACC.profile.chests > 0 ? `<button class="chest free" data-x="chest" data-v="free">${CHEST_SVG('#3ddc84')}<b>Coffre offert</b><small>${ACC.profile.chests} à ouvrir</small><span class="btn r s">Ouvrir</span></button>` : ''}
    ${Object.entries(CHESTS).map(([k, c]) => `<button class="chest" data-x="chest" data-v="${k}" ${ACC.coins < c.price ? 'disabled' : ''}>${CHEST_SVG(k === 'premium' ? '#B05CFF' : '#3D8BFF')}<b>${c.n}</b><small>${Object.entries(c.w).filter(([, w]) => w > 0).map(([r, w]) => `<i style="color:${RAR[r].c}">${RAR[r].n} ${w} %</i>`).join(' · ')}</small><span class="btn ${k === 'premium' ? 'w' : 'g'} s">${COIN} ${c.price}</span></button>`).join('')}
  </div><p class="note">Un coffre donne toujours un objet que tu n’as pas encore.</p>
  <div class="h4" style="margin-top:18px">Boutique du jour <span class="note" style="text-transform:none;letter-spacing:0">· nouvelle sélection dans ${nextReset()}</span></div>
  <div class="items shop">${items.map(it => { const has = ACC.has(it.id); return `<div class="it" style="--rc:${RAR[it.rar].c}">${thumb(it)}<span>${esc(it.name)}</span><em>${RAR[it.rar].n} · ${esc(CATS.find(c => c.id === it.cat).n)}</em><div class="row" style="gap:6px;justify-content:center"><button class="btn g s" data-x="tryshop" data-v="${it.id}">Essayer</button>${has ? '<span class="note">Débloqué</span>' : `<button class="btn r s" data-x="buy" data-v="${it.id}" ${ACC.coins < it.price ? 'disabled' : ''}>${COIN} ${it.price}</button>`}</div></div>`; }).join('')}</div>`;
}
const CHEST_SVG = c => `<svg class="csvg" viewBox="0 0 64 52"><path d="M6 22h52v26H6z" fill="${c}"/><path d="M6 22c0-10 8-16 26-16s26 6 26 16z" fill="${c}" opacity=".8"/><path d="M6 22h52v5H6z" fill="#0a0e12" opacity=".35"/><rect x="27" y="20" width="10" height="13" rx="2" fill="#FFC93C"/><path d="M14 6v42M50 6v42" stroke="#0a0e12" stroke-opacity=".3" stroke-width="3"/></svg>`;
function passView() {
  if (!ACC.logged) return needAcc('le pass');
  const lvl = ACC.level, cl = new Set(ACC.profile.claimed), pr = (ACC.xp % PASS_XP) / PASS_XP;
  return `<div class="passhd"><div><div class="h3">Pass Saison 1</div><p class="note">Gagne de l’XP à chaque épreuve (plus en ligne, bonus pour les médailles et les records). ${PASS_XP} XP par niveau.</p></div><div class="lvlbig"><b>${lvl}</b><small>/ 50</small></div></div>
  <div class="xpbar"><em style="width:${lvl >= 50 ? 100 : pr * 100}%"></em><span>${lvl >= 50 ? 'Pass terminé !' : `${ACC.xp % PASS_XP} / ${PASS_XP} XP vers le niveau ${lvl + 1}`}</span></div>
  <div class="pass">${PASS.map(p => { const it = p.item && BY_ID[p.item], done = cl.has(p.lvl), ok = lvl >= p.lvl; return `<div class="pl${ok ? ' ok' : ''}${done ? ' done' : ''}" style="--rc:${it ? RAR[it.rar].c : '#FFC93C'}"><small>Niv. ${p.lvl}</small>${it ? thumb(it) : `<i class="th coinbig">${COIN}</i>`}<span>${it ? esc(it.name) : p.coins + ' pièces'}</span>${done ? '<em>Récupéré</em>' : ok ? `<button class="btn r s" data-x="claim" data-v="${p.lvl}">Récupérer</button>` : `<em>${LOCK}</em>`}${it ? `<button class="mini" data-x="tryshop" data-v="${it.id}">Essayer</button>` : ''}</div>`; }).join('')}</div>`;
}
function needAcc(what) { return `<div class="card" style="margin-top:10px"><div class="h3">Compte nécessaire</div><p class="note">Pour ${what}, connecte-toi ou crée un compte gratuit : tes pièces, ton pass et tes cosmétiques te suivent sur tous tes appareils.</p><button class="btn r" data-x="lsub" data-v="acc">Se connecter</button></div>`; }
function accView() {
  if (ACC.logged) { const P = ACC.profile, m = P.medals || {}; return `<div class="card" style="margin-top:10px"><div class="h4">Compte en ligne</div><div class="h3">${esc(P.pseudo)}</div><p class="note">Membre depuis le ${new Date(P.since).toLocaleDateString('fr-FR')} · ${P.played} épreuves jouées</p>
    <div class="row" style="gap:16px;margin:10px 0"><span><span class="med g"></span> ${m.g || 0}</span><span><span class="med s"></span> ${m.s || 0}</span><span><span class="med b"></span> ${m.b || 0}</span><span>${COIN} ${P.coins}</span><span>${ACC.owned.size} cosmétiques</span></div>
    <p class="note">Ton pseudo de compte est utilisé en course et en tournoi. Le pays se règle dans Profil.</p><button class="btn g s" data-x="logout">Se déconnecter</button></div>`; }
  if (C.SANDBOX) return `<div class="card" style="margin-top:10px"><div class="h3">Compte indisponible dans l’aperçu</div><p class="note">Cet aperçu intégré à Claude bloque les connexions vers le serveur des comptes. Tu peux jouer et essayer toutes les tenues ici ; pour te connecter, gagner des pièces et ouvrir des coffres, ouvre le site : <a href="https://paulremont37-commits.github.io/coldshot/" target="_blank" rel="noopener">paulremont37-commits.github.io/coldshot/</a></p></div>`;
  const su = L.auth === 'signup';
  return `<div class="card" style="margin-top:10px"><div class="chips" style="margin-bottom:12px"><button data-x="auth" data-v="login" class="${su ? '' : 'on'}">Connexion</button><button data-x="auth" data-v="signup" class="${su ? 'on' : ''}">Créer un compte</button></div>
    <form id="authF" autocomplete="on"><label class="h4" for="aPs">Pseudo</label><input id="aPs" class="inp" name="username" autocomplete="username" maxlength="16" placeholder="3 à 16 caractères" value="${esc(L.ps || '')}">
    <label class="h4" for="aPw" style="margin-top:10px;display:block">Mot de passe</label><input id="aPw" class="inp" type="password" name="password" autocomplete="${su ? 'new-password' : 'current-password'}" maxlength="72" placeholder="6 caractères minimum">
    ${su ? '<p class="note">Choisis un mot de passe que tu n’utilises nulle part ailleurs. Il n’y a pas d’e-mail de récupération : retiens-le bien.</p>' : ''}
    <button class="btn r" type="submit" style="margin-top:12px" ${L.busy ? 'disabled' : ''}>${L.busy ? 'Patiente…' : su ? 'Créer mon compte' : 'Se connecter'}</button></form>
    <p class="note">${su ? 'Bonus de bienvenue : 500 pièces et un coffre offert.' : ''}</p></div>`;
}

// ------------------------------------------------ actions
const run = async (f, ok) => { if (L.busy) return; L.busy = true; L.err = ''; L.msg = ''; APP.render(); try { const r = await f(); if (ok) ok(r); } catch (e) { L.err = e.message || 'Erreur'; } L.busy = false; APP.render(); };
function bind(app) {
  APP = app;
  app.x_lsub = (b, e) => { e && e.preventDefault(); L.sub = b.dataset.v; L.err = L.msg = ''; app.render(); };
  app.x_lcat = b => { L.cat = b.dataset.v; L.tryId = null; L.kit = CATS.find(c => c.id === L.cat).kit || L.kit; rebuild(); app.render(); };
  app.x_item = b => { const id = b.dataset.v, it = BY_ID[id]; if (!it) return; C.audio.sfx.click(); if (ACC.has(id)) { L.tryId = null; saveLoadout({ ...ACC.loadout, [it.cat]: id }); } else L.tryId = id; rebuild(); app.render(); };
  app.x_untry = () => { L.tryId = null; rebuild(); app.render(); };
  app.x_tryshop = b => { const it = BY_ID[b.dataset.v]; if (!it) return; L.tryId = ACC.has(it.id) ? null : it.id; L.cat = it.cat; L.kit = CATS.find(c => c.id === it.cat).kit || L.kit; if (ACC.has(it.id)) saveLoadout({ ...ACC.loadout, [it.cat]: it.id }); L.sub = 'vest'; rebuild(); app.render(); };
  app.x_buy = b => run(() => buy(b.dataset.v), r => { const it = BY_ID[r.item]; saveLoadout({ ...ACC.loadout, [it.cat]: it.id }); L.tryId = null; L.msg = `${it.name} débloqué et équipé !`; C.audio.sfx.cheer(.3); rebuild(); });
  app.x_chest = b => run(() => openChest(b.dataset.v), r => { reveal(BY_ID[r.item]); });
  app.x_claim = b => run(() => claim(+b.dataset.v), r => { if (r.item) { reveal(BY_ID[r.item]); } else L.msg = `+${r.coins} pièces !`; });
  app.x_logout = () => { logout(); L.sub = 'acc'; rebuild(); app.render(); };
  app.x_auth = b => { L.auth = b.dataset.v; L.err = ''; app.render(); };
  app.after_casier = () => {
    const f = $('#authF'); if (f) f.addEventListener('submit', e => { e.preventDefault(); const ps = $('#aPs').value.trim(), pw = $('#aPw').value; L.ps = ps; if (L.auth === 'signup') run(() => signup(ps, pw, APP.prof.country), () => { L.msg = 'Compte créé : bienvenue ! Ton coffre offert t’attend dans la boutique.'; L.sub = 'shop'; afterLogin(); }); else run(() => login(ps, pw), () => { L.msg = 'Connecté !'; L.sub = 'vest'; afterLogin(); }); });
    const st = $('#lstage'); if (st) { let d = null; st.onpointerdown = e => { d = e.clientX; st.setPointerCapture(e.pointerId); }; st.onpointermove = e => { if (d == null) return; L.rot += (e.clientX - d) * .012; d = e.clientX; }; st.onpointerup = st.onpointercancel = () => { d = null; }; }
  };
}
function afterLogin() { if (ACC.logged) { APP.prof.name = ACC.profile.pseudo; if (ACC.profile.country) APP.prof.country = ACC.profile.country; APP.saveProf && APP.saveProf(); } rebuild(); }
function reveal(it) {
  if (!it) return; const ov = document.createElement('div'); ov.className = 'reveal'; ov.style.setProperty('--rc', RAR[it.rar].c);
  ov.innerHTML = `<div class="rv"><div class="rvchest">${CHEST_SVG(RAR[it.rar].c)}</div><div class="rvitem">${thumb(it)}<small>${RAR[it.rar].n}</small><b>${esc(it.name)}</b><span class="note">${esc(CATS.find(c => c.id === it.cat).n)}</span><div class="row" style="justify-content:center;gap:8px;margin-top:12px"><button class="btn r" data-k="eq">Équiper</button><button class="btn g" data-k="ok">Super</button></div></div></div>`;
  document.body.appendChild(ov); C.audio.sfx.click(); setTimeout(() => C.audio.sfx.cheer(it.rar === 'legendaire' ? .7 : .35), 900);
  ov.addEventListener('click', e => { const k = e.target.closest('[data-k]'); if (!k) return; if (k.dataset.k === 'eq') { saveLoadout({ ...ACC.loadout, [it.cat]: it.id }); L.cat = it.cat; L.kit = CATS.find(c => c.id === it.cat).kit || L.kit; L.sub = 'vest'; rebuild(); } ov.remove(); APP.render(); });
}

// ------------------------------------------------ scène 3D du vestiaire
function myLook(extra) { const lo = { ...ACC.loadout, ...(extra || {}) }; return resolveLook(lo, APP.kitColors(APP.prof.country, APP.prof.variant)); }
export function playerLook() { return myLook(); }
const IDLE = { alpine: { py: .9, tor: .25, sLx: -.5, sRx: -.5, eL: -.6, eR: -.6, poL: .9, poR: .9, kL: .2, kR: .2, tLx: -.15, tRx: -.15 }, xc: { py: .93, tor: .12, sLx: -.2, sRx: -.2, eL: -.4, eR: -.4, poL: .4, poR: .4 }, board: { py: .88, tor: .15, kL: .3, kR: .3, tLx: -.2, tRx: -.2, sLz: .5, sRz: .5, hy: 1.3 }, skate: { py: .95, tor: .05, sLz: .35, sRz: .35 }, hockey: { py: .85, tor: .35, kL: .35, kR: .35, tLx: -.25, tRx: -.25, sLx: -.7, sRx: -.5, eL: -.6, eR: -.8 }, curling: { py: .92, tor: .15, sRx: -.4, eR: -.4 }, luge: { py: .25, tor: -1.35, hx: .55, tLx: -1.45, tRx: -1.45, kL: .05, kR: .05, sLx: .3, sRx: .3, sLz: .25, sRz: .25, eL: 0, eR: 0, by: .05 }, none: { py: .95, tor: .03, sLz: .12, sRz: .12 } };
function rebuild() {
  if (!L.active) return; const W = C.world;
  if (L.a) { W.remove(L.a.root); C.disposeTree(L.a.root); L.a = null; }
  const it = L.tryId && BY_ID[L.tryId]; const look = myLook(it ? { [it.cat]: it.id } : null);
  const cat = CATS.find(c => c.id === L.cat); let kit = cat && cat.kit ? cat.kit : L.kit;
  if (L.cat === 'celeb' || L.cat === 'titre' || L.cat === 'badge' || L.cat === 'banniere') kit = 'none';
  L.kit = kit; L.a = C.athlete({ kit, look, num: 1 }); L.a.blob = true; W.add(L.a.root); if (L.a.shadowBlob) W.add(L.a.shadowBlob);
  if (L.trail) { W.remove(L.trail); C.disposeTree(L.trail); L.trail = null; }
  if (L.cat === 'trainee') { const tr = look.trail; const n = 140, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), r = U.rng(5); for (let i = 0; i < n; i++) { const a = r() * 6.283, d = .4 + r() * .9; pos.set([Math.cos(a) * d, .05 + r() * .5, Math.sin(a) * d - .3], i * 3); const c = new T.Color(tr.rb ? new T.Color().setHSL(r(), .9, .6) : new T.Color(tr.c[0]).lerp(new T.Color(tr.c[1]), r())); col.set([c.r, c.g, c.b], i * 3); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); L.trail = new T.Points(g, new T.PointsMaterial({ size: .06, vertexColors: true, transparent: true, opacity: .9, depthWrite: false })); W.add(L.trail); }
}
function enter() {
  if (L.active) return; L.active = true; C.stop(); C.env.set('soleil');
  const W = C.world, B = new C.Builder();
  B.cyl(1.25, 1.35, .18, 0x161b22, 0, .09, 0, 0, 0, 0, 48); B.cyl(1.36, 1.36, .02, 0xFF3D2E, 0, .17, 0, 0, 0, 0, 48); B.cyl(1.2, 1.2, .012, 0x232a33, 0, .185, 0, 0, 0, 0, 48);
  const pm = B.mesh(C.vcMat({ roughness: .35, metalness: .3 })); pm.receiveShadow = true; pm.castShadow = true; W.add(pm);
  W.add(C.terrain({ w: 900, d: 900, seg: 60, rep: 18, h: (x, z) => { const d = Math.hypot(x, z); return Math.max(0, d - 30) * .12 + Math.sin(x * .03) * Math.cos(z * .025) * 4 * Math.min(1, d / 60) - .02; } }));
  const tp = [], r = U.rng(9); for (let i = 0; i < 500; i++) { const a = r() * 6.283, d = 14 + r() * 300, x = Math.cos(a) * d, z = Math.sin(a) * d; if (z > -8 && Math.abs(x) < 30) continue; tp.push([x, Math.max(0, d - 30) * .12 + Math.sin(x * .03) * Math.cos(z * .025) * 4 * Math.min(1, d / 60), z, .8 + r() * 1.3]); } W.add(C.forest(tp));
  C.env.shadowBox && C.env.shadowBox(6);
  const key = new T.DirectionalLight(0xfff4e8, .75); key.position.set(2.5, 4, 6); W.add(key); const rim = new T.DirectionalLight(0x8fe3ff, .35); rim.position.set(-4, 3, -3); W.add(rim);
  rebuild(); L.t = 0;
  C.setMenuScene(dt => {
    L.t += dt; const a = L.a; if (!a) return;
    a.root.position.set(0, .18, 0); a.root.rotation.y = L.rot + Math.sin(L.t * .35) * .25;
    let J = L.cat === 'celeb' || L.kit === 'none' && L.cat !== 'coiffure' && L.cat !== 'barbe' && L.cat !== 'peau' && L.cat !== 'cheveux' ? C.celebPose(a.look.celeb, L.t) : C.J(Object.assign({}, IDLE[L.kit] || IDLE.none, { tor: (IDLE[L.kit] || IDLE.none).tor + Math.sin(L.t * 1.6) * .015 }));
    if (a.kit === 'luge') { a.root.position.y = .18 + .22; }
    C.pose(a, J, 8, dt); if (a.sled) a.sled.position.y = 0;
    if (a.shadowBlob) C.placeShadow(a, a.root.position.x, .19, a.root.position.z, 1);
    if (L.trail) L.trail.rotation.y = L.t * .4;
    const wide = innerWidth > 900, face = L.cat === 'coiffure' || L.cat === 'barbe' || L.cat === 'peau' || L.cat === 'cheveux' || L.cat === 'lunettes' || L.cat === 'casque' || L.cat === 'bonnet';
    const ty = face ? 1.65 : 1.0, dist = face ? 1.7 : (L.kit === 'jump' ? 5.4 : 4.1), off = wide ? (face ? -.55 : -1.25) : 0;
    C.camRig.snap(new T.Vector3(off * .9, ty + (face ? .05 : .45), dist), new T.Vector3(off, ty - (face ? .02 : .05), 0));
  });
}
function leave() { if (!L.active) return; L.active = false; L.a = null; L.trail = null; L.tryId = null; C.setMenuScene(null); C.stop(); APP.buildMenuScene(); }
export function initLocker(app) {
  bind(app); app.VIEWS.casier = view;
  app.onTab = v => { if (v === 'casier') enter(); else leave(); };
  ACC.on(() => { if (APP && APP.curView && APP.curView() === 'casier') APP.render(); });
  initAccount().then(() => { if (ACC.logged) afterLogin(); APP.render(); });
}
export { ACC };
