// Biathlon : le jeu complet Coldshot, ouvert dans une iframe, qui renvoie son classement
import { CODES } from '../data.js';
export default {
  async create(C, E, cfg) {
    const { U, $ } = C; const wrap = $('#frameWrap'), fr = $('#frame');
    const q = new URLSearchParams({ embed: 1, fmt: E.ev.bfmt || 'sprint', wx: cfg.wx, diff: cfg.diff, seed: cfg.seed });
    let done = false;
    const onMsg = e => {
      if (e.source !== fr.contentWindow || !e.data || typeof e.data !== 'object') return;
      if (e.data.cwg === 'exit' && !done) { done = true; close(); C.audio.sfx.click(); window.__APP && window.__APP.quit(); }
      if (e.data.cwg === 'res' && !done && Array.isArray(e.data.entries)) {
        done = true; const rng = U.rng(cfg.seed + 2);
        const ents = e.data.entries.slice(0, 12).map((r, i) => { const meE = !!r.me; const name = String(r.name || 'Biathlète').slice(0, 24); return { name: meE ? cfg.me.name : name, country: meE ? cfg.me.country : CODES[Math.floor(rng() * CODES.length)], me: meE, val: typeof r.val === 'number' && isFinite(r.val) ? r.val : Infinity, disp: typeof r.val === 'number' ? U.fmt(r.val, 1) : '', dnf: !(typeof r.val === 'number' && isFinite(r.val)), detail: String(r.shots || '').slice(0, 20) }; });
        close(); C.finish({ kind: 'time', entries: ents, note: 'Tirs : fautes par séance' });
      }
    };
    function close() { removeEventListener('message', onMsg); wrap.hidden = true; fr.onload = null; fr.src = 'about:blank'; try { window.focus(); } catch (e) { } }
    addEventListener('message', onMsg);
    return {
      controls: [], noPause: true, noAutoPause: true, noRender: true,
      begin() { wrap.hidden = false; fr.onload = () => { try { fr.focus(); fr.contentWindow.focus(); } catch (e) { } }; fr.src = 'biathlon.html?' + q.toString(); $('#hud').hidden = true; }, // le clavier va directement au biathlon
      update() { }, frame() { },
      dispose() { if (!done) close(); },
    };
  },
};
