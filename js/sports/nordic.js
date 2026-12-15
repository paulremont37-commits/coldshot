// Combiné nordique : un saut, puis une course de fond en départ décalé (méthode Gundersen)
import { jumpSession } from './jump.js';
import xc from './xc.js';
import { fieldEntries } from './lib.js';
const T = window.THREE;

export default {
  async create(C, E, cfg) {
    const { U } = C; const field = cfg.field.slice(0, 11);
    let inner = null, phase = 'jump', jumpRes = null;
    const wrap = {
      get controls() { return inner ? inner.controls : []; },
      get focus() { return inner && inner.focus; },
      get tutorial() { return { title: 'Combiné nordique', steps: ['D’abord un <b>saut</b> : Espace pour partir, Espace au bord du tremplin, ↑ ↓ en vol, Espace pour le télémark.', 'Chaque point de retard sur le meilleur sauteur = <b>4 secondes</b> de retard au départ du fond.', 'Puis la <b>course de fond</b> en skating : ← → en rythme, Espace pour la double poussée, ↓ en descente.', 'Le premier à franchir la ligne gagne.'], tip: 'Un bon saut te fait partir devant, mais les spécialistes du fond reviennent vite.' }; },
      begin() { inner.begin(); },
      update(dt) { inner && inner.update(dt); },
      frame(rdt, a) { inner && inner.frame && inner.frame(rdt, a); },
      dispose() { inner && inner.dispose && inner.dispose(); },
    };
    inner = await jumpSession(C, E, cfg, { rounds: 1, field, tutorial: wrap.tutorial, onEnd: r => { jumpRes = r; setTimeout(toXC, 600); } });
    async function toXC() {
      // classement du saut et retards au départ
      const list = [{ me: true, name: cfg.me.name, country: cfg.me.country, pts: jumpRes.my }, ...jumpRes.field.map(a => ({ ...a }))].sort((a, b) => b.pts - a.pts);
      const best = list[0].pts;
      list.forEach(a => { a.delay = Math.min(150, Math.round((best - a.pts) * 4)); });
      const meIdx = list.findIndex(a => a.me);
      C.ui.msg('Départ du fond', `Tu pars ${meIdx === 0 ? 'en tête' : 'avec ' + U.fmt(list[meIdx].delay, 0) + ' de retard'} (${meIdx + 1}${meIdx ? 'e' : 'er'} du saut)`, 4);
      await C.wait(2.8);
      inner.dispose && inner.dispose();
      // vider la scène du saut
      const W = C.world; while (W.children.length) { const o = W.children[0]; W.remove(o); C.disposeTree(o); }
      C.env.set(C.env.id);
      const others = list.filter(a => !a.me);
      const delays = [list[meIdx].delay, ...others.map(a => a.delay)];
      const xs = await xc.create(C, { ...E, ev: { ...E.ev, id: 'gundersen' } }, cfg, {
        spec: { L: 1250, laps: 2, amp: 16, n: others.length + 1, tech: ['skate'], mass: 0 }, field: others.map(a => ({ name: a.name, country: a.country, skill: a.skill, num: a.num })), delays,
        onEnd: ents => { ents.forEach(e => { const j = list.find(a => a.name === e.name && (!!a.me === !!e.me)); e.detail = j ? `saut ${U.pts(j.pts)} pts` : ''; }); C.finish({ kind: 'time', entries: fieldEntries(C, ents, 'time', 1), note: 'Saut puis 2,5 km en départ Gundersen' }); },
      });
      inner = xs; phase = 'xc';
      C.input.setup(xs.controls || []);
      ['#hTL', '#hTR', '#hBot'].forEach(s => C.ui.set(s, ''));
      xs.begin();
    }
    return wrap;
  },
};
