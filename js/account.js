// Compte joueur en ligne : connexion pseudo + mot de passe, pièces, XP, pass, coffres, vestiaire
import { BY_ID, DEFAULT_LOADOUT, sanitizeLoadout, PASS_XP } from './cosmetics.js';
const API = 'https://jsiabvaqpcqqwkldyaxi.supabase.co/rest/v1/rpc/', KEY = 'sb_publishable_5fDGf7AX-x-cb87HpV1X3Q_DLj0AC2o';
const LS = k => 'cwg1.acc.' + k;
const get = (k, d) => { try { const v = localStorage.getItem(LS(k)); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const set = (k, v) => { try { localStorage.setItem(LS(k), JSON.stringify(v)); } catch (e) { } };
const del = k => { try { localStorage.removeItem(LS(k)); } catch (e) { } };

export const ACC = {
  token: get('token', null), profile: get('profile', null), guest: get('guest', { loadout: { ...DEFAULT_LOADOUT } }), busy: false, online: false, ls: [],
  get logged() { return !!(this.token && this.profile); },
  get owned() { return new Set(this.profile ? this.profile.owned : []); },
  get coins() { return this.profile ? this.profile.coins : 0; },
  get xp() { return this.profile ? this.profile.xp : 0; },
  get level() { return Math.min(50, Math.floor(this.xp / PASS_XP)); },
  get loadout() { return sanitizeLoadout(this.profile ? this.profile.loadout : this.guest.loadout, this.profile ? this.owned : null); },
  has(id) { const it = BY_ID[id]; return !!it && (it.src === 'base' || (this.profile && this.profile.owned.includes(id))); },
  on(f) { this.ls.push(f); },
  emit() { this.ls.forEach(f => { try { f(); } catch (e) { console.warn(e); } }); },
};
async function rpc(fn, args, timeout = 12000) {
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch(API + fn, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args), signal: ctl.signal });
    if (!r.ok) throw new Error('Serveur indisponible (' + r.status + ')');
    const j = await r.json(); ACC.online = true; return j;
  } catch (e) { ACC.online = false; throw new Error(e.name === 'AbortError' ? 'Le serveur ne répond pas' : e.message && e.message.startsWith('Serveur') ? e.message : 'Pas de connexion au serveur'); }
  finally { clearTimeout(to); }
}
function apply(j) {
  if (j && j.error === 'session') { logoutLocal(); throw new Error('Session expirée : reconnecte-toi'); }
  if (j && j.error) throw new Error(j.error);
  if (j && j.token) { ACC.token = j.token; set('token', j.token); }
  if (j && j.profile) { ACC.profile = j.profile; set('profile', j.profile); }
  ACC.emit(); return j;
}
function logoutLocal() { ACC.token = null; ACC.profile = null; del('token'); del('profile'); ACC.emit(); }
export async function initAccount() { if (!ACC.token) return; try { apply(await rpc('cwg_session', { p_token: ACC.token })); } catch (e) { console.warn('compte', e.message); } }
export async function signup(pseudo, pass, country) { const j = apply(await rpc('cwg_signup', { p_pseudo: pseudo, p_pass: pass, p_country: country })); if (ACC.guest && ACC.guest.loadout) saveLoadout(ACC.guest.loadout); return j; }
export async function login(pseudo, pass) { return apply(await rpc('cwg_login', { p_pseudo: pseudo, p_pass: pass })); }
export async function logout() { const t = ACC.token; logoutLocal(); if (t) rpc('cwg_logout', { p_token: t }).catch(() => { }); }
let saveT = null, pending = null;
export function saveLoadout(lo, country) {
  const clean = sanitizeLoadout(lo, ACC.profile ? ACC.owned : null);
  if (!ACC.logged) { ACC.guest.loadout = clean; set('guest', ACC.guest); ACC.emit(); return; }
  ACC.profile.loadout = clean; set('profile', ACC.profile); ACC.emit();
  pending = { lo: clean, country }; clearTimeout(saveT);
  saveT = setTimeout(async () => { const p = pending; pending = null; try { apply(await rpc('cwg_save', { p_token: ACC.token, p_loadout: p.lo, p_country: p.country || null })); } catch (e) { console.warn('sauvegarde tenue', e.message); } }, 700);
}
export async function reward(ev, rank, n, rec, mode) { if (!ACC.logged) return null; try { return apply(await rpc('cwg_reward', { p_token: ACC.token, p_ev: ev, p_rank: rank, p_n: n, p_rec: !!rec, p_mode: mode })); } catch (e) { console.warn('gains', e.message); return null; } }
export async function openChest(kind) { return apply(await rpc('cwg_chest', { p_token: ACC.token, p_kind: kind })); }
export async function buy(id) { return apply(await rpc('cwg_buy', { p_token: ACC.token, p_item: id })); }
export async function claim(lvl) { return apply(await rpc('cwg_claim', { p_token: ACC.token, p_lvl: lvl })); }
