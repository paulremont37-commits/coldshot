// Coldshot Winter Games — données : pays, noms, catalogue des sports
const tri = (a, b, c, vert = true, p = [1, 1, 1]) => (x, w, h) => { const s = p[0] + p[1] + p[2], cols = [a, b, c]; let o = 0; cols.forEach((col, i) => { const L = (vert ? w : h) * p[i] / s; x.fillStyle = col; vert ? x.fillRect(o, 0, L + 1, h) : x.fillRect(0, o, w, L + 1); o += L; }); };
const two = (a, b) => (x, w, h) => { x.fillStyle = a; x.fillRect(0, 0, w, h / 2 + 1); x.fillStyle = b; x.fillRect(0, h / 2, w, h / 2); };
const nordic = (bg, c1, c2) => (x, w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); const cx = w * .36, t1 = h * .25, t2 = h * .125; x.fillStyle = c1; x.fillRect(cx - t1 / 2, 0, t1, h); x.fillRect(0, h / 2 - t1 / 2, w, t1); if (c2) { x.fillStyle = c2; x.fillRect(cx - t2 / 2, 0, t2, h); x.fillRect(0, h / 2 - t2 / 2, w, t2); } };
const star = (x, cx, cy, r, rot = 0) => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = rot - Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .4 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.closePath(); x.fill(); };
export const COUNTRIES = {
  FRA: { n: 'France', f: tri('#0055A4', '#FFFFFF', '#EF4135'), k: [0x1d4fa8, 0xF3F6F8, 0xEF4135] },
  NOR: { n: 'Norvège', f: nordic('#BA0C2F', '#FFFFFF', '#00205B'), k: [0xBA0C2F, 0x0b2a66, 0xF3F6F8] },
  SUI: { n: 'Suisse', f: (x, w, h) => { x.fillStyle = '#DA291C'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; const s = h * .6, t = s / 3.2; x.fillRect(w / 2 - t / 2, h / 2 - s / 2, t, s); x.fillRect(w / 2 - s / 2, h / 2 - t / 2, s, t); }, k: [0xDA291C, 0xF3F6F8, 0x111111] },
  AUT: { n: 'Autriche', f: tri('#C8102E', '#FFFFFF', '#C8102E', false), k: [0xC8102E, 0xF3F6F8, 0x111111] },
  GER: { n: 'Allemagne', f: tri('#000000', '#DD0000', '#FFCE00', false), k: [0x1a1a1a, 0xDD0000, 0xFFCE00] },
  ITA: { n: 'Italie', f: tri('#009246', '#FFFFFF', '#CE2B37'), k: [0x1f4fa0, 0xF3F6F8, 0x009246] },
  SWE: { n: 'Suède', f: nordic('#006AA7', '#FECC00'), k: [0x006AA7, 0xFECC00, 0xF3F6F8] },
  FIN: { n: 'Finlande', f: nordic('#FFFFFF', '#002F6C'), k: [0xF3F6F8, 0x002F6C, 0x6fa8dc] },
  CAN: { n: 'Canada', f: (x, w, h) => { tri('#D80621', '#FFFFFF', '#D80621', true, [1, 2, 1])(x, w, h); x.fillStyle = '#D80621'; const cx = w / 2, cy = h * .52, s = h * .38; x.beginPath(); const P = [[0, -1], [.18, -.62], [.38, -.72], [.3, -.28], [.62, -.42], [.55, -.18], [.85, -.1], [.6, .14], [.66, .3], [.2, .24], [.06, .3], [.06, .78], [-.06, .78], [-.06, .3], [-.2, .24], [-.66, .3], [-.6, .14], [-.85, -.1], [-.55, -.18], [-.62, -.42], [-.3, -.28], [-.38, -.72], [-.18, -.62]]; P.forEach(([a, b]) => x.lineTo(cx + a * s, cy + b * s)); x.fill(); }, k: [0xD80621, 0xF3F6F8, 0x111111] },
  USA: { n: 'États-Unis', f: (x, w, h) => { for (let i = 0; i < 13; i++) { x.fillStyle = i % 2 ? '#FFFFFF' : '#B22234'; x.fillRect(0, i * h / 13, w, h / 13 + 1); } x.fillStyle = '#3C3B6E'; x.fillRect(0, 0, w * .4, h * 7 / 13); x.fillStyle = '#fff'; for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) star(x, w * .4 * (c + .5) / 6, h * 7 / 13 * (r + .5) / 5, h * .028); }, k: [0x1c2a5c, 0xF3F6F8, 0xB22234] },
  JPN: { n: 'Japon', f: (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#BC002D'; x.beginPath(); x.arc(w / 2, h / 2, h * .3, 0, 7); x.fill(); }, k: [0xF3F6F8, 0xBC002D, 0x111111] },
  KOR: { n: 'Corée du Sud', f: (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); const cx = w / 2, cy = h / 2, r = h * .25; x.fillStyle = '#CD2E3A'; x.beginPath(); x.arc(cx, cy, r, Math.PI, 0); x.fill(); x.fillStyle = '#0047A0'; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI); x.fill(); x.fillStyle = '#CD2E3A'; x.beginPath(); x.arc(cx - r / 2, cy, r / 2, 0, 7); x.fill(); x.fillStyle = '#0047A0'; x.beginPath(); x.arc(cx + r / 2, cy, r / 2, 0, 7); x.fill(); x.fillStyle = '#000'; [[.18, .22], [.82, .22], [.18, .78], [.82, .78]].forEach(([a, b]) => { for (let i = 0; i < 3; i++) x.fillRect(w * a - w * .06, h * b - h * .08 + i * h * .055, w * .12, h * .035); }); }, k: [0xF3F6F8, 0x0047A0, 0xCD2E3A] },
  CHN: { n: 'Chine', f: (x, w, h) => { x.fillStyle = '#DE2910'; x.fillRect(0, 0, w, h); x.fillStyle = '#FFDE00'; star(x, w * .17, h * .27, h * .15); [[.33, .1], [.4, .2], [.4, .35], [.33, .45]].forEach(([a, b]) => star(x, w * a, h * b, h * .05)); }, k: [0xDE2910, 0xFFDE00, 0x111111] },
  NED: { n: 'Pays-Bas', f: tri('#AE1C28', '#FFFFFF', '#21468B', false), k: [0xF36C21, 0xF3F6F8, 0x21468B] },
  CZE: { n: 'Tchéquie', f: (x, w, h) => { two('#FFFFFF', '#D7141A')(x, w, h); x.fillStyle = '#11457E'; x.beginPath(); x.moveTo(0, 0); x.lineTo(w / 2, h / 2); x.lineTo(0, h); x.fill(); }, k: [0x11457E, 0xF3F6F8, 0xD7141A] },
  SLO: { n: 'Slovénie', f: tri('#FFFFFF', '#0000FF', '#FF0000', false), k: [0x0b3d91, 0xF3F6F8, 0xE21B1B] },
  POL: { n: 'Pologne', f: two('#FFFFFF', '#DC143C'), k: [0xDC143C, 0xF3F6F8, 0x111111] },
  GBR: { n: 'Grande-Bretagne', f: (x, w, h) => { x.fillStyle = '#012169'; x.fillRect(0, 0, w, h); x.lineCap = 'butt'; x.strokeStyle = '#fff'; x.lineWidth = h * .2; x.beginPath(); x.moveTo(0, 0); x.lineTo(w, h); x.moveTo(w, 0); x.lineTo(0, h); x.stroke(); x.strokeStyle = '#C8102E'; x.lineWidth = h * .07; x.beginPath(); x.moveTo(0, 0); x.lineTo(w, h); x.moveTo(w, 0); x.lineTo(0, h); x.stroke(); x.fillStyle = '#fff'; x.fillRect(w / 2 - h * .17, 0, h * .34, h); x.fillRect(0, h / 2 - h * .17, w, h * .34); x.fillStyle = '#C8102E'; x.fillRect(w / 2 - h * .1, 0, h * .2, h); x.fillRect(0, h / 2 - h * .1, w, h * .2); }, k: [0x012169, 0xF3F6F8, 0xC8102E] },
  ESP: { n: 'Espagne', f: tri('#AA151B', '#F1BF00', '#AA151B', false, [1, 2, 1]), k: [0xAA151B, 0xF1BF00, 0x111111] },
  BEL: { n: 'Belgique', f: tri('#000000', '#FDDA24', '#EF3340'), k: [0x1a1a1a, 0xFDDA24, 0xEF3340] },
  UKR: { n: 'Ukraine', f: two('#0057B7', '#FFD700'), k: [0x0057B7, 0xFFD700, 0xF3F6F8] },
  EST: { n: 'Estonie', f: tri('#0072CE', '#000000', '#FFFFFF', false), k: [0x0072CE, 0x111111, 0xF3F6F8] },
  LAT: { n: 'Lettonie', f: tri('#9E3039', '#FFFFFF', '#9E3039', false, [2, 1, 2]), k: [0x9E3039, 0xF3F6F8, 0x111111] },
  SVK: { n: 'Slovaquie', f: tri('#FFFFFF', '#0B4EA2', '#EE1C25', false), k: [0x0B4EA2, 0xF3F6F8, 0xEE1C25] },
  DEN: { n: 'Danemark', f: nordic('#C8102E', '#FFFFFF'), k: [0xC8102E, 0xF3F6F8, 0x111111] },
};
export const CODES = Object.keys(COUNTRIES);
const flagCache = {};
export function flagCanvas(code, w = 60, h = 40) { const k = code + w + 'x' + h; if (flagCache[k]) return flagCache[k]; const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); (COUNTRIES[code] || COUNTRIES.FRA).f(x, w, h); flagCache[k] = c; return c; }
const urlCache = {};
export function flagURL(code) { if (!urlCache[code]) urlCache[code] = flagCanvas(code, 60, 40).toDataURL(); return urlCache[code]; }
export const flagHTML = code => `<i class="flag" style="background-image:url(${flagURL(code)})" title="${(COUNTRIES[code] || {}).n || ''}"></i>`;

// noms fictifs (prénoms et noms courants mélangés au hasard)
const NAMES = {
  FRA: [['Lucas', 'Hugo', 'Léa', 'Chloé', 'Théo', 'Manon', 'Jules', 'Inès'], ['Martin', 'Bernard', 'Dubois', 'Lefèvre', 'Garnier', 'Rousseau', 'Morel', 'Girard', 'Faure', 'Blanc']],
  NOR: [['Ola', 'Jonas', 'Ingrid', 'Sigrid', 'Erik', 'Kari', 'Magnus', 'Thea'], ['Hansen', 'Johansen', 'Olsen', 'Larsen', 'Berg', 'Haugen', 'Dahl', 'Lund', 'Strand', 'Moen']],
  SUI: [['Luca', 'Noah', 'Lara', 'Mia', 'Nico', 'Elena', 'Marco', 'Anja'], ['Müller', 'Meier', 'Keller', 'Weber', 'Brunner', 'Frei', 'Graf', 'Baumann', 'Steiner', 'Zürcher']],
  AUT: [['Lukas', 'Felix', 'Anna', 'Lena', 'Jakob', 'Sarah', 'Paul', 'Laura'], ['Gruber', 'Huber', 'Bauer', 'Wagner', 'Pichler', 'Moser', 'Hofer', 'Leitner', 'Mayr', 'Egger']],
  GER: [['Leon', 'Max', 'Emma', 'Hanna', 'Finn', 'Lina', 'Ben', 'Marie'], ['Schmidt', 'Fischer', 'Wolf', 'Schulz', 'Koch', 'Richter', 'Klein', 'Hoffmann', 'Neumann', 'Braun']],
  ITA: [['Marco', 'Luca', 'Giulia', 'Sofia', 'Matteo', 'Chiara', 'Davide', 'Elisa'], ['Rossi', 'Bianchi', 'Romano', 'Colombo', 'Ricci', 'Gallo', 'Conti', 'Costa', 'Greco', 'Bruno']],
  SWE: [['Erik', 'Oskar', 'Elsa', 'Maja', 'Viktor', 'Ebba', 'Axel', 'Saga'], ['Andersson', 'Nilsson', 'Karlsson', 'Lindqvist', 'Eriksson', 'Berglund', 'Holm', 'Sandberg', 'Ek', 'Lindgren']],
  FIN: [['Mikko', 'Juho', 'Aino', 'Emilia', 'Lauri', 'Venla', 'Eero', 'Noora'], ['Korhonen', 'Virtanen', 'Mäkinen', 'Nieminen', 'Laine', 'Heikkinen', 'Koskinen', 'Salo', 'Lehto', 'Hämäläinen']],
  CAN: [['Liam', 'Ethan', 'Olivia', 'Emma', 'Noah', 'Ava', 'Logan', 'Chloe'], ['Tremblay', 'Roy', 'Gagnon', 'Smith', 'Campbell', 'Côté', 'Wilson', 'Leblanc', 'Morin', 'Fraser']],
  USA: [['Jake', 'Tyler', 'Madison', 'Ashley', 'Ryan', 'Kayla', 'Cole', 'Hailey'], ['Johnson', 'Miller', 'Davis', 'Walker', 'Young', 'Hill', 'Baker', 'Carter', 'Cooper', 'Reed']],
  JPN: [['Haruto', 'Ren', 'Yui', 'Sakura', 'Sota', 'Hina', 'Riku', 'Aoi'], ['Sato', 'Suzuki', 'Takahashi', 'Tanaka', 'Watanabe', 'Ito', 'Nakamura', 'Kobayashi', 'Kato', 'Yamada']],
  KOR: [['Min-jun', 'Ji-ho', 'Seo-yeon', 'Ha-eun', 'Do-yun', 'Ji-woo', 'Joon', 'Yuna'], ['Kim', 'Lee', 'Park', 'Choi', 'Jung', 'Kang', 'Cho', 'Yoon', 'Jang', 'Lim']],
  CHN: [['Wei', 'Hao', 'Mei', 'Xin', 'Jun', 'Li', 'Yang', 'Lan'], ['Wang', 'Zhang', 'Liu', 'Chen', 'Zhao', 'Huang', 'Zhou', 'Wu', 'Xu', 'Sun']],
  NED: [['Daan', 'Sem', 'Fenna', 'Lotte', 'Jesse', 'Sanne', 'Bram', 'Femke'], ['de Jong', 'Jansen', 'de Vries', 'Bakker', 'Visser', 'Smit', 'Mulder', 'Bos', 'Vos', 'Dekker']],
  CZE: [['Jakub', 'Tomáš', 'Tereza', 'Eliška', 'Ondřej', 'Klára', 'Petr', 'Anna'], ['Novák', 'Svoboda', 'Dvořák', 'Černý', 'Procházka', 'Kučera', 'Veselý', 'Horák', 'Němec', 'Marek']],
  SLO: [['Luka', 'Žan', 'Nika', 'Ema', 'Jan', 'Lara', 'Tim', 'Zala'], ['Novak', 'Horvat', 'Kovačič', 'Krajnc', 'Zupan', 'Potočnik', 'Kos', 'Golob', 'Vidmar', 'Kralj']],
  POL: [['Jakub', 'Kacper', 'Zuzanna', 'Julia', 'Szymon', 'Maja', 'Filip', 'Hanna'], ['Nowak', 'Kowalski', 'Wiśniewski', 'Wójcik', 'Kamiński', 'Lewandowski', 'Zieliński', 'Szymański', 'Dąbrowski', 'Mazur']],
  GBR: [['Oliver', 'Harry', 'Amelia', 'Isla', 'George', 'Freya', 'Jack', 'Poppy'], ['Smith', 'Jones', 'Taylor', 'Brown', 'Evans', 'Wright', 'Hughes', 'Hall', 'Green', 'Wood']],
  ESP: [['Hugo', 'Pablo', 'Lucía', 'Martina', 'Álvaro', 'Paula', 'Diego', 'Carla'], ['García', 'López', 'Sánchez', 'Pérez', 'Gómez', 'Ruiz', 'Díaz', 'Moreno', 'Navarro', 'Torres']],
  BEL: [['Arthur', 'Louis', 'Olivia', 'Elena', 'Noah', 'Lina', 'Victor', 'Marie'], ['Peeters', 'Janssens', 'Maes', 'Jacobs', 'Willems', 'Claes', 'Goossens', 'Wouters', 'Dubois', 'Lambert']],
  UKR: [['Andriy', 'Oleh', 'Oksana', 'Iryna', 'Taras', 'Olena', 'Dmytro', 'Yulia'], ['Shevchenko', 'Bondarenko', 'Kovalenko', 'Tkachenko', 'Kravchenko', 'Melnyk', 'Boyko', 'Oliynyk', 'Lysenko', 'Moroz']],
  EST: [['Rasmus', 'Karl', 'Sofia', 'Maria', 'Martin', 'Liisa', 'Oliver', 'Mia'], ['Tamm', 'Saar', 'Sepp', 'Mägi', 'Kask', 'Kukk', 'Rebane', 'Ilves', 'Pärn', 'Koppel']],
  LAT: [['Roberts', 'Artūrs', 'Sofija', 'Anna', 'Kārlis', 'Laura', 'Mārtiņš', 'Elza'], ['Bērziņš', 'Kalniņš', 'Ozoliņš', 'Jansons', 'Liepa', 'Krūmiņš', 'Balodis', 'Zariņš', 'Vītols', 'Kļaviņš']],
  SVK: [['Matej', 'Samuel', 'Natália', 'Viktória', 'Adam', 'Nina', 'Martin', 'Sofia'], ['Horváth', 'Kováč', 'Varga', 'Tóth', 'Nagy', 'Baláž', 'Szabó', 'Molnár', 'Lukáč', 'Kollár']],
  DEN: [['William', 'Oscar', 'Ida', 'Freja', 'Magnus', 'Clara', 'Emil', 'Alma'], ['Jensen', 'Nielsen', 'Hansen', 'Pedersen', 'Andersen', 'Christensen', 'Larsen', 'Sørensen', 'Rasmussen', 'Madsen']],
};
// forces par discipline (0..1) : rend le terrain crédible (Norvège en fond, Pays-Bas en vitesse…)
const STR = { neige: { NOR: .95, AUT: .95, SUI: .95, FRA: .85, ITA: .82, GER: .85, SWE: .82, USA: .8, CAN: .78, SLO: .75, FIN: .75, JPN: .62, POL: .6, CZE: .62 }, glace: { NED: .98, KOR: .95, CAN: .9, USA: .88, CHN: .85, JPN: .85, ITA: .72, NOR: .7, GER: .7, FRA: .68, SWE: .72 }, piste: { GER: .98, AUT: .85, ITA: .8, LAT: .82, CAN: .78, USA: .78, SUI: .82, GBR: .7, KOR: .65, CHN: .6 }, nordique: { NOR: .98, SWE: .9, FIN: .85, GER: .85, FRA: .82, SUI: .72, AUT: .8, ITA: .75, SLO: .75, JPN: .7, POL: .68, USA: .68, CAN: .65, EST: .62 }, freestyle: { USA: .95, CAN: .92, JPN: .85, SUI: .88, FRA: .82, AUT: .8, NOR: .82, CHN: .82, SWE: .75, GBR: .7, ITA: .7, NZL: .7 }, curling: { CAN: .95, SWE: .95, SUI: .9, GBR: .9, NOR: .82, ITA: .78, USA: .78, JPN: .75, KOR: .75, CHN: .72 }, hockey: { CAN: .97, USA: .93, SWE: .9, FIN: .9, CZE: .85, SUI: .8, GER: .78, SVK: .78, LAT: .72, DEN: .68 } };
export function makeField(rng, n, disc, opts = {}) { // athlètes IA : [{name,country,skill,num}]
  const tbl = STR[disc] || {}, out = [], used = new Set(opts.exclude || []);
  const pool = CODES.map(c => [c, tbl[c] ?? .45]).sort((a, b) => b[1] - a[1]);
  for (let i = 0; i < n; i++) {
    let c; const r = rng(); if (r < .75) { const top = pool.slice(0, 10); c = top[Math.floor(rng() * top.length)][0]; } else c = pool[Math.floor(rng() * pool.length)][0];
    const nm = NAMES[c] || NAMES.FRA; let name, tries = 0; do { name = nm[0][Math.floor(rng() * nm[0].length)].slice(0, 1) + '. ' + nm[1][Math.floor(rng() * nm[1].length)]; tries++; } while (used.has(name) && tries < 20); used.add(name);
    const base = tbl[c] ?? .45, skill = Math.min(1, Math.max(.05, base * .55 + rng() * .5 - .05 + (opts.boost || 0)));
    out.push({ name, country: c, skill, num: i + 2 });
  }
  return out;
}
export function teamName(code) { return (COUNTRIES[code] || COUNTRIES.FRA).n; }

// ---------------------------------------------------------------- pictogrammes des sports (SVG)
const P = (d, extra = '') => `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}${extra}</svg>`;
const head = (x, y) => `<circle cx="${x}" cy="${y}" r="3.4" fill="currentColor" stroke="none"/>`;
export const ICONS = {
  alpin: P('<path d="M8 40 40 30"/><path d="M27 15l-6 7 7 5-3 9"/><path d="M21 22l-8 2"/><path d="M28 27l6-5"/>', head(30, 11)),
  fond: P('<path d="M4 41h40"/><path d="M24 16l-3 10 7 6 2 9M21 26l-7 7"/><path d="M24 18l-8 8M25 19l7 6"/><path d="M14 38l-4 3M33 38l4 3"/>', head(26, 11)),
  biathlon: P('<path d="M4 41h40"/><path d="M24 16l-3 10 6 6 2 9M21 26l-7 8"/><path d="M18 14l12 10"/><path d="M23 18l-6 7M25 19l7 6"/>', head(26, 11)),
  saut: P('<path d="M6 34 40 14"/><path d="M14 31l10-6 10-4"/><path d="M14 33 42 18"/>', head(36, 19)),
  combine: P('<path d="M6 30 24 20"/><path d="M8 32 26 22"/><path d="M28 42h16"/><path d="M36 30l-2 6 4 4M34 36l-4 5"/>', head(37, 26) + head(21, 17)),
  snowboard: P('<path d="M10 36 38 28"/><path d="M20 33l2-9 6 1 2 6"/><path d="M22 24l-6-5M28 25l5-7"/>', head(25, 18)),
  acro: P('<path d="M24 8a16 16 0 1 1-12 6" stroke-dasharray="3 4"/><path d="M20 22l8 4M24 18v12M18 32l12-6"/>', head(30, 18)),
  bob: P('<path d="M6 30c8 8 28 8 36 0"/><path d="M10 28h26c2 0 4-3 4-6H12z" fill="currentColor"/>', head(18, 18) + head(28, 18)),
  luge: P('<path d="M6 34h36"/><path d="M12 30h22l6-3"/><path d="M16 29 40 25"/>', head(12, 26)),
  skeleton: P('<path d="M6 36h36"/><path d="M10 32h24"/><path d="M14 30 38 30"/>', head(12, 27)),
  vitesse: P('<path d="M6 40c10-6 26-6 36 0"/><path d="M22 18l-8 6 10 4-2 9M24 28l10 4"/><path d="M14 24l-6 4"/>', head(26, 13)),
  short: P('<ellipse cx="24" cy="30" rx="18" ry="9"/><path d="M22 14l-6 6 8 4-1 6M24 24l7 3"/>', head(25, 10)),
  artistique: P('<path d="M6 40h36"/><path d="M24 16v14l-6 10M24 30l12-6"/><path d="M24 20l-10-6M24 20l9-8"/>', head(24, 11)),
  curling: P('<ellipse cx="24" cy="34" rx="13" ry="5" fill="currentColor" stroke="none"/><path d="M24 29v-8h9"/><path d="M11 33h26"/>'),
  hockey: P('<path d="M18 14l-3 12 6 4-2 10M15 26l-6 6"/><path d="M20 18l10 6 4 14h6"/><circle cx="40" cy="40" r="2" fill="currentColor"/>', head(20, 9)),
  skimo: P('<path d="M4 40 44 18"/><path d="M24 18l-2 9 6 4M22 27l-6 6"/><path d="M20 15h8v8h-8z" fill="currentColor" stroke="none"/>', head(27, 12)),
};

// ---------------------------------------------------------------- catalogue
// kind: 'time' (plus petit = mieux) | 'score' (plus grand = mieux) | 'match'
export const SPORTS = [
  { id: 'alpin', name: 'Ski alpin', disc: 'neige', icon: 'alpin', mod: 'alpine', blurb: 'Descente, super-G, géant, slalom : vitesse, carres et trajectoires.', events: [
    { id: 'descente', name: 'Descente', kind: 'time', runs: 1, desc: 'La plus rapide. Grandes courbes, sauts, position de recherche de vitesse.', ref: 97 },
    { id: 'superg', name: 'Super-G', kind: 'time', runs: 1, desc: 'Vitesse et portes plus serrées, une seule manche sans reconnaissance.', ref: 72 },
    { id: 'geant', name: 'Slalom géant', kind: 'time', runs: 2, desc: 'Deux manches, virages amples à prendre en carving.', ref: 107 },
    { id: 'slalom', name: 'Slalom', kind: 'time', runs: 2, desc: 'Deux manches, portes très serrées, rythme et précision.', ref: 86 },
    { id: 'combine', name: 'Combiné alpin', kind: 'time', runs: 2, desc: 'Une descente puis une manche de slalom, temps additionnés.', ref: 96 } ] },
  { id: 'fond', name: 'Ski de fond', disc: 'nordique', icon: 'fond', mod: 'xc', blurb: 'Classique et skating, aspiration, gestion de l’effort en peloton.', events: [
    { id: 'sprint', name: 'Sprint libre', kind: 'time', desc: 'Une boucle à fond en skating, en finale à six.', ref: 195 },
    { id: 'dist', name: 'Distance libre (format court)', kind: 'time', desc: 'Deux tours en skating, départ en ligne, gère tes réserves.', ref: 430 },
    { id: 'skiathlon', name: 'Skiathlon', kind: 'time', desc: 'Un tour en classique, changement de skis, un tour en skating.', ref: 455 },
    { id: 'mass', name: 'Mass start classique', kind: 'time', desc: 'Pas alternatif et double poussée, départ groupé, deux tours.', ref: 470 } ] },
  { id: 'biathlon', name: 'Biathlon', disc: 'nordique', icon: 'biathlon', mod: 'biathlon', blurb: 'Le jeu complet de Coldshot : ski, couloirs de tir, vent et pénalités.', events: [
    { id: 'court', name: 'Course courte', kind: 'time', desc: '2 tours, 1 tir couché.', bfmt: 'court', ref: 240 },
    { id: 'sprint', name: 'Sprint', kind: 'time', desc: '3 tours, tirs couché et debout, tours de pénalité.', bfmt: 'sprint', ref: 450 },
    { id: 'poursuite', name: 'Poursuite', kind: 'time', desc: 'Départs décalés, 4 tirs.', bfmt: 'poursuite', ref: 650 },
    { id: 'mass', name: 'Mass start', kind: 'time', desc: 'Départ groupé, 4 tirs.', bfmt: 'mass', ref: 640 },
    { id: 'indiv', name: 'Individuel', kind: 'time', desc: '1 minute de pénalité par cible ratée.', bfmt: 'individuel', ref: 700 } ] },
  { id: 'saut', name: 'Saut à ski', disc: 'nordique', icon: 'saut', mod: 'jump', blurb: 'Impulsion au bon moment, style en V, vent et réception en télémark.', events: [
    { id: 'normal', name: 'Tremplin normal', kind: 'score', hs: 106, k: 98, desc: 'HS 106, deux sauts, distance + notes de style.', ref: 280 },
    { id: 'grand', name: 'Grand tremplin', kind: 'score', hs: 140, k: 125, desc: 'HS 140, deux sauts, plus de vitesse et de vol.', ref: 300 },
    { id: 'equipe', name: 'Par équipes', kind: 'score', hs: 140, k: 125, team: 1, desc: 'Ton pays, quatre sauteurs, tu sautes pour toute l’équipe.', ref: 1150 } ] },
  { id: 'combine', name: 'Combiné nordique', disc: 'nordique', icon: 'combine', mod: 'nordic', blurb: 'Un saut, puis une course de fond en départ décalé (Gundersen).', events: [
    { id: 'normal', name: 'Tremplin normal + fond', kind: 'time', hs: 106, k: 98, desc: 'Le meilleur sauteur part en premier, les autres avec un retard.', ref: 260 },
    { id: 'grand', name: 'Grand tremplin + fond', kind: 'time', hs: 140, k: 125, desc: 'Même principe sur le grand tremplin.', ref: 270 } ] },
  { id: 'snowboard', name: 'Snowboard', disc: 'freestyle', icon: 'snowboard', mod: 'freestyle', blurb: 'Halfpipe, slopestyle, big air, cross et géant parallèle.', events: [
    { id: 'halfpipe', name: 'Halfpipe', kind: 'score', fs: 'halfpipe', board: 1, desc: 'Enchaîne les figures d’un mur à l’autre, hauteur et variété.', ref: 92 },
    { id: 'slope', name: 'Slopestyle', kind: 'score', fs: 'slope', board: 1, desc: 'Rails et kickers, une ligne complète.', ref: 88 },
    { id: 'bigair', name: 'Big air', kind: 'score', fs: 'bigair', board: 1, desc: 'Un énorme tremplin, trois sauts, les deux meilleurs comptent.', ref: 180 },
    { id: 'cross', name: 'Snowboard cross', kind: 'time', mod: 'cross', board: 1, desc: 'Départ à quatre, bosses, virages relevés, contacts.', ref: 0 },
    { id: 'pgs', name: 'Géant parallèle', kind: 'time', mod: 'parallel', board: 1, desc: 'Duels côte à côte sur deux tracés identiques.', ref: 0 } ] },
  { id: 'acro', name: 'Ski acrobatique', disc: 'freestyle', icon: 'acro', mod: 'freestyle', blurb: 'Bosses, sauts acrobatiques, ski cross et figures.', events: [
    { id: 'bosses', name: 'Bosses', kind: 'score', mod: 'moguls', desc: 'Virages dans les bosses, deux sauts notés, chrono.', ref: 84 },
    { id: 'aerials', name: 'Sauts acrobatiques', kind: 'score', fs: 'aerials', desc: 'Un tremplin, des vrilles et des saltos, réception propre.', ref: 125 },
    { id: 'cross', name: 'Ski cross', kind: 'time', mod: 'cross', desc: 'Quatre skieurs, sauts, virages relevés.', ref: 0 },
    { id: 'halfpipe', name: 'Halfpipe', kind: 'score', fs: 'halfpipe', desc: 'Figures à skis dans le halfpipe.', ref: 92 },
    { id: 'slope', name: 'Slopestyle', kind: 'score', fs: 'slope', desc: 'Rails et kickers à skis.', ref: 88 },
    { id: 'bigair', name: 'Big air', kind: 'score', fs: 'bigair', desc: 'Le grand tremplin à skis, les deux meilleurs sauts comptent.', ref: 180 } ] },
  { id: 'bob', name: 'Bobsleigh', disc: 'piste', icon: 'bob', mod: 'sliding', blurb: 'Poussée explosive puis pilotage dans les virages relevés.', events: [
    { id: 'bob2', name: 'Bob à deux', kind: 'time', sled: 'bob', crew: 2, runs: 4, desc: 'Quatre manches cumulées.', ref: 226 },
    { id: 'bob4', name: 'Bob à quatre', kind: 'time', sled: 'bob', crew: 4, runs: 4, desc: 'Le plus lourd et le plus rapide.', ref: 222 },
    { id: 'mono', name: 'Monobob', kind: 'time', sled: 'bob', crew: 1, runs: 4, desc: 'Seul à pousser et piloter.', ref: 232 } ] },
  { id: 'luge', name: 'Luge', disc: 'piste', icon: 'luge', mod: 'sliding', blurb: 'Sur le dos, les pieds devant, au millième près.', events: [
    { id: 'simple', name: 'Luge simple', kind: 'time', sled: 'luge', runs: 4, desc: 'Départ aux poignées, pilotage aux mollets et aux épaules.', ref: 236 },
    { id: 'double', name: 'Luge double', kind: 'time', sled: 'luge', crew: 2, runs: 2, desc: 'Deux sur la même luge, deux manches.', ref: 117 } ] },
  { id: 'skeleton', name: 'Skeleton', disc: 'piste', icon: 'skeleton', mod: 'sliding', blurb: 'Tête la première, à plat ventre, à plus de 130 km/h.', events: [
    { id: 'indiv', name: 'Skeleton', kind: 'time', sled: 'skeleton', runs: 4, desc: 'Sprint de départ puis pilotage avec les épaules.', ref: 238 } ] },
  { id: 'vitesse', name: 'Patinage de vitesse', disc: 'glace', icon: 'vitesse', mod: 'speed', blurb: 'L’anneau de 400 m, poussées longues et virages croisés.', events: [
    { id: '500', name: '500 m', kind: 'time', dist: 500, desc: 'Un sprint d’un tour et quart, départ décisif.', ref: 37.9 },
    { id: '1000', name: '1000 m', kind: 'time', dist: 1000, desc: 'Deux tours et demi, garder la vitesse.', ref: 70.6 },
    { id: '1500', name: '1500 m', kind: 'time', dist: 1500, desc: 'La distance reine, gestion parfaite.', ref: 108 },
    { id: '5000', name: '5000 m', kind: 'time', dist: 5000, desc: 'Douze tours et demi, rythme régulier.', ref: 380 },
    { id: 'mass', name: 'Mass start', kind: 'time', dist: 4000, mass: 1, desc: 'Dix tours en peloton (format court), sprint final.', ref: 300 } ] },
  { id: 'short', name: 'Short-track', disc: 'glace', icon: 'short', mod: 'short', blurb: 'Piste de 111 m, dépassements, contacts et chutes.', events: [
    { id: '500', name: '500 m', kind: 'time', dist: 500, desc: '4 tours et demi, tout se joue au départ.', ref: 40.5 },
    { id: '1000', name: '1000 m', kind: 'time', dist: 1000, desc: '9 tours, placement et dépassements.', ref: 84 },
    { id: '1500', name: '1500 m', kind: 'time', dist: 1500, desc: '13 tours et demi, course tactique.', ref: 132 } ] },
  { id: 'artistique', name: 'Patinage artistique', disc: 'glace', icon: 'artistique', mod: 'figure', blurb: 'Sauts, pirouettes et pas sur une musique originale.', events: [
    { id: 'court', name: 'Programme court', kind: 'score', len: 100, desc: 'Éléments imposés, sur une musique au choix.', ref: 100 },
    { id: 'libre', name: 'Programme libre', kind: 'score', len: 150, desc: 'Plus long, plus d’éléments, plus de points.', ref: 190 } ] },
  { id: 'curling', name: 'Curling', disc: 'glace', icon: 'curling', mod: 'curling', blurb: 'Lancer, effet et balayage, la stratégie sur glace.', events: [
    { id: 'match', name: 'Match (4 manches)', kind: 'match', ends: 4, desc: 'Contre une équipe IA, 8 pierres chacun par manche.', ref: 3 },
    { id: 'rapide', name: 'Match express (2 manches)', kind: 'match', ends: 2, desc: 'Plus court, idéal pour un tournoi.', ref: 2 } ] },
  { id: 'hockey', name: 'Hockey sur glace', disc: 'glace', icon: 'hockey', mod: 'hockey', blurb: 'Match à 3 contre 3, rapide et physique.', events: [
    { id: 'match', name: 'Match 3 contre 3', kind: 'match', periods: 3, plen: 120, desc: 'Trois périodes de 2 minutes, prolongation si égalité.', ref: 3 },
    { id: 'rapide', name: 'Match express', kind: 'match', periods: 1, plen: 180, desc: 'Une période de 3 minutes.', ref: 2 } ] },
  { id: 'skimo', name: 'Ski-alpinisme', disc: 'neige', icon: 'skimo', mod: 'skimo', blurb: 'Nouveau : montée en peaux, portage, transitions et descente.', events: [
    { id: 'sprint', name: 'Sprint', kind: 'time', desc: 'Montée, portage à pied, transitions éclair et descente.', ref: 215 } ] },
];
export const SPORT = Object.fromEntries(SPORTS.map(s => [s.id, s]));
export const evKey = (s, e) => s + ':' + e;
export function findEv(key) { const [s, e] = String(key).split(':'); const sp = SPORT[s]; if (!sp) return null; const ev = sp.events.find(x => x.id === e); return ev ? { sp, ev, key: s + ':' + e } : null; }
export const ALL_EVENTS = SPORTS.flatMap(s => s.events.map(e => s.id + ':' + e.id));
export const DIFF = { facile: { n: 'Facile', k: -.18 }, normal: { n: 'Normal', k: 0 }, pro: { n: 'Pro', k: .1 }, elite: { n: 'Élite', k: .2 } };
export const WEATHER_OUT = ['soleil', 'voile', 'neige', 'brouillard', 'nuit', 'couchant'];
