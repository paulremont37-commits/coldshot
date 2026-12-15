// Catalogue des cosmétiques : tenues, casques, physique, matériel, célébrations, profil
// Chaque objet : { id, cat, name, rar, src, price?, lvl?, d }  — src : base (offert), shop (boutique + coffres), chest (coffres), pass (niveau du pass)
export const RAR = {
  base: { n: 'De base', c: '#9aa9b4', w: 0 },
  commun: { n: 'Commun', c: '#C9D3DB', w: 1, price: 150 },
  rare: { n: 'Rare', c: '#3D8BFF', w: 2, price: 400 },
  epique: { n: 'Épique', c: '#B05CFF', w: 3, price: 900 },
  legendaire: { n: 'Légendaire', c: '#FFC93C', w: 4, price: 2000 },
};
export const CATS = [
  { id: 'tenue', n: 'Tenues', g: 'Tenue', kit: 'alpine' },
  { id: 'casque', n: 'Casques', g: 'Tenue', kit: 'alpine' },
  { id: 'bonnet', n: 'Bonnets', g: 'Tenue', kit: 'xc' },
  { id: 'lunettes', n: 'Lunettes', g: 'Tenue', kit: 'alpine' },
  { id: 'gants', n: 'Gants', g: 'Tenue', kit: 'xc' },
  { id: 'coiffure', n: 'Coiffures', g: 'Physique', kit: 'none' },
  { id: 'cheveux', n: 'Couleur des cheveux', g: 'Physique', kit: 'none' },
  { id: 'peau', n: 'Teint', g: 'Physique', kit: 'none' },
  { id: 'barbe', n: 'Barbe', g: 'Physique', kit: 'none' },
  { id: 'skis', n: 'Skis', g: 'Matériel', kit: 'alpine' },
  { id: 'board', n: 'Snowboards', g: 'Matériel', kit: 'board' },
  { id: 'batons', n: 'Bâtons', g: 'Matériel', kit: 'xc' },
  { id: 'patins', n: 'Patins', g: 'Matériel', kit: 'skate' },
  { id: 'crosse', n: 'Crosses', g: 'Matériel', kit: 'hockey' },
  { id: 'luge', n: 'Bob et luge', g: 'Matériel', kit: 'luge' },
  { id: 'curling', n: 'Balais de curling', g: 'Matériel', kit: 'curling' },
  { id: 'trainee', n: 'Traînées de neige', g: 'Effets', kit: 'alpine' },
  { id: 'celeb', n: 'Célébrations', g: 'Effets', kit: 'none' },
  { id: 'titre', n: 'Titres', g: 'Profil' },
  { id: 'badge', n: 'Badges', g: 'Profil' },
  { id: 'banniere', n: 'Bannières', g: 'Profil' },
];
const I = [];
const add = (cat, id, name, rar, d = {}, src) => { I.push({ id, cat, name, rar, src: src || (rar === 'base' ? 'base' : 'shop'), d }); };
// ------------------------------------------------ tenues (motif procédural sur la combinaison)
export const PATTERNS = ['uni', 'bandes', 'echarpe', 'degrade', 'chevrons', 'camo', 'eclairs', 'damier', 'flammes', 'aurore', 'galaxie', 'retro', 'carbone', 'flancs', 'pois', 'triangles', 'marbre', 'tigre', 'pixel', 'lateral', 'vagues'];
add('tenue', 'te_pays', 'Couleurs du pays', 'base', { pat: 'pays' });
add('tenue', 'te_nuit', 'Nuit polaire', 'base', { pat: 'uni', c: [0x161b22, 0x8FE3FF, 0xFF3D2E] });
add('tenue', 'te_blanc', 'Blanc glacier', 'base', { pat: 'flancs', c: [0xF3F6F8, 0x2F6FE4, 0xFF3D2E] });
add('tenue', 'te_rouge', 'Rouge vif', 'base', { pat: 'flancs', c: [0xE3242B, 0xF3F6F8, 0x161b22] });
[
  ['bandes', 'Marinière', 'commun', [0xF3F6F8, 0x1d3f8f, 0xE3242B]], ['bandes', 'Sorbet', 'commun', [0xffc2d1, 0xfff1c9, 0x2a3138]], ['bandes', 'Abeille', 'rare', [0x161b22, 0xFFC93C, 0xF3F6F8]],
  ['echarpe', 'Écharpe tricolore', 'commun', [0x1d3f8f, 0xF3F6F8, 0xE3242B]], ['echarpe', 'Diagonale citron', 'commun', [0x2a3138, 0xd7f23c, 0xF3F6F8]],
  ['degrade', 'Coucher de soleil', 'rare', [0xff8a3d, 0x7b2ff7, 0xFFC93C]], ['degrade', 'Lagon', 'rare', [0x00c2b8, 0x1d3f8f, 0xF3F6F8]], ['degrade', 'Braise', 'commun', [0xFFC93C, 0xE3242B, 0x161b22]],
  ['chevrons', 'Chevrons alpins', 'commun', [0x2F6FE4, 0xF3F6F8, 0xE3242B]], ['chevrons', 'Flèche verte', 'rare', [0x0f5132, 0x7CFFB2, 0x161b22]],
  ['camo', 'Camouflage neige', 'commun', [0xe9eef2, 0xb8c4cf, 0x8a99a7]], ['camo', 'Camouflage forêt', 'rare', [0x3b4d2e, 0x6d7f4a, 0x1f2a1a]], ['camo', 'Camouflage néon', 'epique', [0x161b22, 0xff2ec4, 0x2ef2ff]],
  ['eclairs', 'Orage', 'rare', [0x1b2340, 0xFFE14D, 0xF3F6F8]], ['eclairs', 'Survolté', 'epique', [0x101010, 0x2ef2ff, 0xff2ec4]],
  ['damier', 'Damier course', 'commun', [0xF3F6F8, 0x161b22, 0xE3242B]], ['damier', 'Damier rose', 'rare', [0xffc2d1, 0xff5fa2, 0x161b22]],
  ['flammes', 'Flammes', 'epique', [0x161b22, 0xFF6A1A, 0xFFC93C]], ['flammes', 'Flammes bleues', 'epique', [0x0b1530, 0x2F6FE4, 0x8FE3FF]],
  ['aurore', 'Aurore boréale', 'legendaire', [0x081a2b, 0x2ef2a0, 0x9b5cff]], ['aurore', 'Aurore rose', 'epique', [0x1a0b24, 0xff5fa2, 0x8FE3FF]],
  ['galaxie', 'Galaxie', 'legendaire', [0x070a1a, 0x7b2ff7, 0xF3F6F8]], ['galaxie', 'Nébuleuse', 'epique', [0x0a0712, 0xff2e7a, 0x2ef2ff]],
  ['retro', 'Rétro 84', 'rare', [0x2a2f6b, 0xff6f91, 0xFFC93C]], ['retro', 'Rétro glacier', 'rare', [0xF3F6F8, 0x00b3d6, 0xff8a3d]], ['retro', 'Disco', 'epique', [0x6b1fa8, 0xffd23f, 0x2ef2ff]],
  ['carbone', 'Carbone', 'rare', [0x1a1d21, 0x2f343a, 0xE3242B]], ['carbone', 'Carbone or', 'legendaire', [0x14161a, 0x2c2f34, 0xFFC93C]],
  ['flancs', 'Flancs bleus', 'commun', [0x161b22, 0x2F6FE4, 0xF3F6F8]], ['flancs', 'Menthe', 'commun', [0xF3F6F8, 0x2ed3a0, 0x161b22]],
  ['pois', 'Pois', 'commun', [0xE3242B, 0xF3F6F8, 0x161b22]], ['pois', 'Flocons', 'rare', [0x1d3f8f, 0xF3F6F8, 0x8FE3FF]],
  ['triangles', 'Géométrie', 'rare', [0x2a3138, 0xFFC93C, 0x00b3d6]], ['triangles', 'Kaléidoscope', 'epique', [0xff5fa2, 0x2ef2ff, 0xffd23f]],
  ['marbre', 'Marbre', 'epique', [0xEDEFF2, 0x6b7380, 0xC9A35B]], ['marbre', 'Obsidienne', 'epique', [0x0d0f12, 0x4a5260, 0x8FE3FF]],
  ['tigre', 'Tigre', 'epique', [0xFF8A1E, 0x161b22, 0xF3F6F8]], ['tigre', 'Tigre blanc', 'legendaire', [0xF3F6F8, 0x1d2230, 0x8FE3FF]],
  ['pixel', 'Pixel', 'rare', [0x2F6FE4, 0x2ef2ff, 0xF3F6F8]], ['pixel', 'Pixel lave', 'epique', [0x3a0d0d, 0xFF3D2E, 0xFFC93C]],
  ['lateral', 'Bicolore', 'commun', [0x2F6FE4, 0xFFC93C, 0x161b22]], ['lateral', 'Yin', 'rare', [0x161b22, 0xF3F6F8, 0xE3242B]],
  ['vagues', 'Vagues', 'rare', [0x00578a, 0x8FE3FF, 0xF3F6F8]], ['vagues', 'Dune', 'commun', [0xc98a4b, 0xf1d6a8, 0x5a3a1e]],
].forEach(([pat, n, r, c], i) => add('tenue', 'te_' + pat + '_' + i, n, r, { pat, c }));
// ------------------------------------------------ casques
add('casque', 'ca_base', 'Classique', 'base', { sh: 'classique', c: [0xFF3D2E, 0xF3F6F8] });
add('casque', 'ca_noir', 'Mat noir', 'base', { sh: 'classique', c: [0x1b1f24, 0x56616c] });
add('casque', 'ca_blanc', 'Blanc', 'base', { sh: 'classique', c: [0xF3F6F8, 0x2F6FE4] });
[
  ['classique', 'Bleu glacier', 'commun', [0x8FE3FF, 0xF3F6F8]], ['classique', 'Jaune fluo', 'commun', [0xd7f23c, 0x161b22]], ['classique', 'Chrome', 'rare', [0xd5dde4, 0x6b7380], 1],
  ['aero', 'Aéro rouge', 'rare', [0xE3242B, 0x161b22]], ['aero', 'Aéro carbone', 'rare', [0x1a1d21, 0xFFC93C]], ['aero', 'Aéro or', 'legendaire', [0xFFC93C, 0x161b22], 1],
  ['retro', 'Rétro crème', 'commun', [0xf1e6cf, 0xb33a2e]], ['retro', 'Rétro vert', 'commun', [0x2e6b4a, 0xf1e6cf]],
  ['bande', 'Bande course', 'commun', [0xF3F6F8, 0xE3242B]], ['bande', 'Bande nuit', 'rare', [0x161b22, 0x2ef2ff]],
  ['damier', 'Damier', 'rare', [0xF3F6F8, 0x161b22]], ['eclair', 'Éclair', 'epique', [0x1b2340, 0xFFE14D]],
  ['crete', 'Crête punk', 'epique', [0x161b22, 0xff2ec4]], ['crete', 'Crête dragon', 'epique', [0x0f5132, 0xFFC93C]],
  ['cornes', 'Viking', 'legendaire', [0x6b4a2a, 0xEDE6D6]], ['chat', 'Chat des neiges', 'epique', [0xF3F6F8, 0xff9bbd]],
  ['couronne', 'Couronne', 'legendaire', [0x7b2ff7, 0xFFC93C], 1], ['aileron', 'Aileron', 'epique', [0x2F6FE4, 0xF3F6F8]],
  ['etoiles', 'Étoilé', 'rare', [0x1d3f8f, 0xF3F6F8]], ['miroir', 'Miroir', 'legendaire', [0xbfeaff, 0xF3F6F8], 1],
  ['pois', 'À pois', 'commun', [0xff5fa2, 0xF3F6F8]],
].forEach(([sh, n, r, c, m], i) => add('casque', 'ca_' + sh + '_' + i, n, r, { sh, c, metal: !!m }));
// ------------------------------------------------ bonnets (fond, curling, biathlon)
add('bonnet', 'bo_base', 'Bonnet uni', 'base', { sh: 'simple', c: [0xFF3D2E, 0xF3F6F8] });
add('bonnet', 'bo_noir', 'Bonnet noir', 'base', { sh: 'simple', c: [0x1b1f24, 0x8FE3FF] });
[
  ['pompon', 'Pompon', 'commun', [0x2F6FE4, 0xF3F6F8]], ['pompon', 'Pompon rose', 'commun', [0xff5fa2, 0xF3F6F8]], ['pompon', 'Pompon géant', 'rare', [0xFFC93C, 0xE3242B]],
  ['oreilles', 'Chapka', 'rare', [0x6b4a2a, 0xEDE6D6]], ['oreilles', 'Péruvien', 'rare', [0xE3242B, 0xFFC93C]],
  ['bandeau', 'Bandeau', 'commun', [0x161b22, 0xF3F6F8]], ['bandeau', 'Bandeau fluo', 'commun', [0xd7f23c, 0x161b22]],
  ['raye', 'Rayé', 'commun', [0xF3F6F8, 0x1d3f8f]], ['raye', 'Sucre d’orge', 'rare', [0xF3F6F8, 0xE3242B]], ['lutin', 'Lutin', 'epique', [0x0f5132, 0xE3242B]],
].forEach(([sh, n, r, c], i) => add('bonnet', 'bo_' + sh + '_' + i, n, r, { sh, c }));
// ------------------------------------------------ lunettes et masques (monture, verre)
add('lunettes', 'lu_base', 'Masque ambré', 'base', { c: [0x0a0e12, 0xd08a30] });
add('lunettes', 'lu_clair', 'Masque clair', 'base', { c: [0x0a0e12, 0x7fd3f0] });
[
  ['Iridium bleu', 'commun', [0x161b22, 0x2F6FE4], 1], ['Iridium or', 'rare', [0x161b22, 0xFFC93C], 1], ['Rose', 'commun', [0xF3F6F8, 0xff7aa8]], ['Vert vipère', 'commun', [0x161b22, 0x2ef28a], 1],
  ['Rouge feu', 'rare', [0xE3242B, 0xff6a1a], 1], ['Arc-en-ciel', 'epique', [0xF3F6F8, 0x9b5cff], 1], ['Nuit', 'commun', [0x161b22, 0x262b33]], ['Blanc pur', 'rare', [0xF3F6F8, 0x8FE3FF], 1],
  ['Or massif', 'legendaire', [0xFFC93C, 0xffe9a0], 1], ['Glacier', 'rare', [0x8FE3FF, 0xbfeaff], 1], ['Violet', 'commun', [0x5b2a86, 0xc79bff]], ['Orange', 'commun', [0x161b22, 0xff8a3d]],
  ['Chrome', 'epique', [0xd5dde4, 0xe8f4ff], 1], ['Cyber', 'legendaire', [0x161b22, 0x2ef2ff], 1],
].forEach(([n, r, c, m], i) => add('lunettes', 'lu_' + i, n, r, { c, mir: !!m }));
// ------------------------------------------------ gants
add('gants', 'ga_base', 'Noirs', 'base', { c: [0x0a0e12, 0x2a3138] });
[['Rouges', 'commun', [0xE3242B, 0x161b22]], ['Blancs', 'commun', [0xF3F6F8, 0x8FE3FF]], ['Jaunes', 'commun', [0xFFC93C, 0x161b22]], ['Bleus', 'commun', [0x2F6FE4, 0xF3F6F8]],
  ['Cuir', 'rare', [0x6b4a2a, 0xc98a4b]], ['Néon', 'rare', [0xd7f23c, 0xff2ec4]], ['Moufles rouges', 'rare', [0xE3242B, 0xF3F6F8], 1], ['Moufles polaires', 'epique', [0xF3F6F8, 0x8FE3FF], 1], ['Or', 'legendaire', [0xFFC93C, 0xffe9a0]],
].forEach(([n, r, c, mf], i) => add('gants', 'ga_' + i, n, r, { c, mitt: !!mf }));
// ------------------------------------------------ coiffures
add('coiffure', 'co_court', 'Court', 'base', { sh: 'court' });
add('coiffure', 'co_queue', 'Queue de cheval', 'base', { sh: 'queue' });
add('coiffure', 'co_rase', 'Rasé', 'base', { sh: 'rase' });
add('coiffure', 'co_long', 'Long', 'base', { sh: 'long' });
[['brosse', 'En brosse', 'commun'], ['frange', 'Frange', 'commun'], ['milong', 'Mi-long', 'commun'], ['chignon', 'Chignon', 'commun'], ['tresses', 'Deux tresses', 'rare'], ['afro', 'Afro', 'rare'],
  ['mulet', 'Mulet', 'rare'], ['iroquoise', 'Iroquoise', 'epique'], ['boucles', 'Boucles', 'rare'], ['macaron', 'Macarons', 'epique'], ['meche', 'Mèche rebelle', 'commun'], ['chauve', 'Crâne lisse', 'commun'],
].forEach(([sh, n, r]) => add('coiffure', 'co_' + sh, n, r, { sh }));
// ------------------------------------------------ couleurs de cheveux
[['Brun', 'base', 0x3a2618], ['Noir', 'base', 0x141414], ['Châtain', 'base', 0x6b4a2a], ['Blond', 'base', 0xc9a35b], ['Roux', 'commun', 0xa8461e], ['Gris', 'commun', 0x8a8f96],
  ['Blanc platine', 'rare', 0xe8e4dc], ['Bleu glacier', 'rare', 0x6fc8ff], ['Rose', 'rare', 0xff7aa8], ['Vert', 'rare', 0x3ddc84], ['Violet', 'epique', 0x9b5cff], ['Rouge feu', 'epique', 0xe3242b], ['Or', 'legendaire', 0xffc93c], ['Arc-en-ciel', 'legendaire', 0xff7aa8, 1],
].forEach(([n, r, c, rb], i) => add('cheveux', 'ch_' + i, n, r, { c, rb: !!rb }));
// ------------------------------------------------ teint (tous offerts)
[0xf3d9c4, 0xe8c4a0, 0xd8a77f, 0xc08a62, 0xa0704a, 0x8d5a3b, 0x6a4128, 0x4a2c1a].forEach((c, i) => add('peau', 'pe_' + i, 'Teint ' + (i + 1), 'base', { c }));
// ------------------------------------------------ barbe
add('barbe', 'ba_non', 'Aucune', 'base', { sh: 'non' });
[['3j', 'Barbe de 3 jours', 'base'], ['courte', 'Barbe courte', 'commun'], ['longue', 'Barbe longue', 'rare'], ['moustache', 'Moustache', 'commun'], ['bouc', 'Bouc', 'commun'], ['guidon', 'Moustache guidon', 'epique'], ['favoris', 'Favoris', 'rare']]
  .forEach(([sh, n, r]) => add('barbe', 'ba_' + sh, n, r, { sh }));
// ------------------------------------------------ skis (alpin, fond, saut, ski-alpinisme)
add('skis', 'sk_base', 'Course rouge', 'base', { pat: 'bande', c: [0x15191d, 0xFF3D2E, 0xFF3D2E] });
add('skis', 'sk_blanc', 'Blancs', 'base', { pat: 'pointes', c: [0xF3F6F8, 0x2F6FE4, 0x2F6FE4] });
[
  ['bande', 'Bleu course', 'commun', [0x161b22, 0x2F6FE4, 0xF3F6F8]], ['double', 'Double bande', 'commun', [0xF3F6F8, 0xE3242B, 0x161b22]], ['pointes', 'Pointes jaunes', 'commun', [0x161b22, 0xFFC93C, 0xFFC93C]],
  ['bicolore', 'Bicolores', 'commun', [0x2F6FE4, 0xF3F6F8, 0x161b22]], ['damier', 'Damier', 'rare', [0xF3F6F8, 0x161b22, 0xE3242B]], ['flammes', 'Flammes', 'epique', [0x161b22, 0xFF6A1A, 0xFFC93C]],
  ['degrade', 'Dégradé lagon', 'rare', [0x00c2b8, 0x1d3f8f, 0xF3F6F8]], ['degrade', 'Dégradé soleil', 'rare', [0xFFC93C, 0xE3242B, 0x161b22]], ['bande', 'Bois naturel', 'rare', [0xc98a4b, 0x6b4a2a, 0x161b22]],
  ['double', 'Néon', 'rare', [0x161b22, 0x2ef2ff, 0xff2ec4]], ['pointes', 'Pointes or', 'epique', [0x161b22, 0xFFC93C, 0xFFC93C], 1], ['bicolore', 'Menthe', 'commun', [0x2ed3a0, 0xF3F6F8, 0x161b22]],
  ['damier', 'Damier rose', 'rare', [0xff5fa2, 0xF3F6F8, 0x161b22]], ['flammes', 'Flammes bleues', 'epique', [0x0b1530, 0x2F6FE4, 0x8FE3FF]], ['bande', 'Chrome', 'legendaire', [0xd5dde4, 0x6b7380, 0xFFC93C], 1],
  ['degrade', 'Aurore', 'legendaire', [0x2ef2a0, 0x9b5cff, 0x081a2b]], ['pointes', 'Fantôme', 'epique', [0xEDEFF2, 0xbfeaff, 0x8FE3FF]], ['double', 'Abeille', 'rare', [0xFFC93C, 0x161b22, 0x161b22]],
].forEach(([pat, n, r, c, m], i) => add('skis', 'sk_' + i, n, r, { pat, c, metal: !!m }));
// ------------------------------------------------ snowboards
add('board', 'sb_base', 'Rouge', 'base', { pat: 'bande', c: [0xFF3D2E, 0xF3F6F8, 0x161b22] });
add('board', 'sb_noir', 'Noire', 'base', { pat: 'pointes', c: [0x161b22, 0x8FE3FF, 0x8FE3FF] });
[
  ['bicolore', 'Split', 'commun', [0x2F6FE4, 0xF3F6F8, 0x161b22]], ['damier', 'Damier', 'rare', [0xF3F6F8, 0x161b22, 0xE3242B]], ['flammes', 'Flammes', 'epique', [0x161b22, 0xFF6A1A, 0xFFC93C]],
  ['degrade', 'Coucher de soleil', 'rare', [0xff8a3d, 0x7b2ff7, 0xFFC93C]], ['double', 'Rallye', 'commun', [0xF3F6F8, 0x2F6FE4, 0xE3242B]], ['bande', 'Forêt', 'commun', [0x2e6b4a, 0xf1e6cf, 0x161b22]],
  ['pointes', 'Pointes néon', 'rare', [0x161b22, 0x2ef2ff, 0xff2ec4]], ['degrade', 'Galaxie', 'legendaire', [0x7b2ff7, 0x070a1a, 0xF3F6F8]], ['bicolore', 'Pastel', 'commun', [0xffc2d1, 0xbfeaff, 0x2a3138]],
  ['damier', 'Damier or', 'legendaire', [0x161b22, 0xFFC93C, 0xFFC93C], 1], ['flammes', 'Givre', 'epique', [0xEDEFF2, 0x2F6FE4, 0x8FE3FF]], ['bande', 'Bois', 'rare', [0xc98a4b, 0x6b4a2a, 0xF3F6F8]],
  ['double', 'Zèbre', 'rare', [0xF3F6F8, 0x161b22, 0x161b22]], ['pointes', 'Citron', 'commun', [0xd7f23c, 0x161b22, 0x161b22]],
].forEach(([pat, n, r, c, m], i) => add('board', 'sb_' + i, n, r, { pat, c, metal: !!m }));
// ------------------------------------------------ bâtons
add('batons', 'bt_base', 'Carbone', 'base', { c: [0x15191d, 0xFF3D2E] });
[['Alu', 'commun', [0x9aa9b4, 0x161b22]], ['Rouges', 'commun', [0xE3242B, 0xF3F6F8]], ['Bleus', 'commun', [0x2F6FE4, 0xF3F6F8]], ['Néon', 'rare', [0xd7f23c, 0xff2ec4]], ['Bois', 'rare', [0x8a5a32, 0x2a3138]], ['Chrome', 'epique', [0xd5dde4, 0x161b22], 1], ['Or', 'legendaire', [0xFFC93C, 0x161b22], 1]]
  .forEach(([n, r, c, m], i) => add('batons', 'bt_' + i, n, r, { c, metal: !!m }));
// ------------------------------------------------ patins (bottine, lame)
add('patins', 'pa_base', 'Classiques', 'base', { c: [0xF3F6F8, 0xd5dde4] });
[['Noirs', 'commun', [0x161b22, 0xd5dde4]], ['Rouges', 'commun', [0xE3242B, 0xd5dde4]], ['Lame bleue', 'rare', [0x161b22, 0x2F6FE4], 1], ['Roses', 'rare', [0xff9bbd, 0xd5dde4]], ['Glacier', 'rare', [0x8FE3FF, 0xF3F6F8], 1], ['Lame or', 'legendaire', [0xF3F6F8, 0xFFC93C], 1], ['Lame or noire', 'epique', [0x161b22, 0xFFC93C], 1]]
  .forEach(([n, r, c, m], i) => add('patins', 'pa_' + i, n, r, { c, metal: !!m }));
// ------------------------------------------------ crosses de hockey
add('crosse', 'cr_base', 'Noire', 'base', { c: [0x2a2a2a, 0x111111, 0xF3F6F8] });
[['Bois', 'commun', [0xc98a4b, 0x6b4a2a, 0xF3F6F8]], ['Rouge', 'commun', [0xE3242B, 0x161b22, 0xF3F6F8]], ['Bleue', 'commun', [0x2F6FE4, 0x161b22, 0xF3F6F8]], ['Néon', 'rare', [0x161b22, 0xd7f23c, 0xff2ec4]], ['Or', 'legendaire', [0xFFC93C, 0x161b22, 0xFFC93C]]]
  .forEach(([n, r, c], i) => add('crosse', 'cr_' + i, n, r, { c }));
// ------------------------------------------------ bob, luge, skeleton : livrées
add('luge', 'lg_base', 'Couleurs du pays', 'base', { pays: 1 });
[['Course', 'commun', [0xE3242B, 0xF3F6F8, 0x161b22]], ['Glacier', 'commun', [0xF3F6F8, 0x2F6FE4, 0x8FE3FF]], ['Nuit', 'commun', [0x161b22, 0xFFC93C, 0xF3F6F8]], ['Menthe', 'rare', [0x2ed3a0, 0x161b22, 0xF3F6F8]],
  ['Fusée', 'rare', [0xF3F6F8, 0xFF6A1A, 0x161b22]], ['Néon', 'rare', [0x161b22, 0x2ef2ff, 0xff2ec4]], ['Requin', 'epique', [0x5d6b78, 0xF3F6F8, 0xE3242B]], ['Lave', 'epique', [0x3a0d0d, 0xFF3D2E, 0xFFC93C]],
  ['Chrome', 'legendaire', [0xd5dde4, 0x161b22, 0x2F6FE4], 1], ['Or olympique', 'legendaire', [0xFFC93C, 0x161b22, 0xF3F6F8], 1], ['Rose bonbon', 'commun', [0xff9bbd, 0xF3F6F8, 0x161b22]]]
  .forEach(([n, r, c, m], i) => add('luge', 'lg_' + i, n, r, { c, metal: !!m }));
// ------------------------------------------------ balais de curling
add('curling', 'cu_base', 'Rouge', 'base', { c: [0xFF3D2E, 0x2a3138] });
[['Bleu', 'commun', [0x2F6FE4, 0x2a3138]], ['Jaune', 'commun', [0xFFC93C, 0x161b22]], ['Écossais', 'rare', [0x0f5132, 0xE3242B]], ['Néon', 'rare', [0xff2ec4, 0x161b22]], ['Or', 'legendaire', [0xFFC93C, 0xF3F6F8]]]
  .forEach(([n, r, c], i) => add('curling', 'cu_' + i, n, r, { c }));
// ------------------------------------------------ traînées de neige (couleur de la poudreuse)
add('trainee', 'tr_base', 'Neige', 'base', { c: [0xffffff, 0xffffff] });
[['Glacier', 'commun', [0xbfeaff, 0x8FE3FF]], ['Rose', 'commun', [0xffc2d1, 0xff7aa8]], ['Menthe', 'commun', [0xbff5dc, 0x3ddc84]], ['Or', 'rare', [0xffe9a0, 0xFFC93C]], ['Violet', 'rare', [0xe0ccff, 0x9b5cff]],
  ['Feu', 'epique', [0xffd27a, 0xFF3D2E]], ['Aurore', 'epique', [0x7CFFB2, 0x9b5cff]], ['Arc-en-ciel', 'legendaire', [0xff7aa8, 0x2ef2ff], 1], ['Fumée noire', 'rare', [0x7d858f, 0x2a3138]], ['Paillettes', 'legendaire', [0xffffff, 0xFFC93C], 1]]
  .forEach(([n, r, c, rb], i) => add('trainee', 'tr_' + i, n, r, { c, rb: !!rb }));
// ------------------------------------------------ célébrations (podium, vestiaire)
export const CELEBS = ['bras', 'poing', 'saut', 'salut', 'coeur', 'avion', 'flex', 'reverence', 'danse', 'applaudir', 'chut', 'couronne', 'toupie', 'pistolets', 'victoire'];
add('celeb', 'ce_bras', 'Bras au ciel', 'base', { a: 'bras' });
add('celeb', 'ce_poing', 'Poing serré', 'base', { a: 'poing' });
[['saut', 'Saut de joie', 'commun'], ['salut', 'Salut', 'commun'], ['coeur', 'Cœur', 'rare'], ['avion', 'Avion', 'rare'], ['flex', 'Biceps', 'rare'], ['reverence', 'Révérence', 'commun'], ['danse', 'Danse', 'epique'],
  ['applaudir', 'Applaudir le public', 'commun'], ['chut', 'Chut !', 'rare'], ['couronne', 'Couronnement', 'legendaire'], ['toupie', 'Toupie', 'epique'], ['pistolets', 'Doigts pistolets', 'rare'], ['victoire', 'V de la victoire', 'commun']]
  .forEach(([a, n, r]) => add('celeb', 'ce_' + a, n, r, { a }));
// ------------------------------------------------ titres
add('titre', 'ti_base', 'Athlète', 'base', {});
['Rookie des neiges', 'Fondeur de l’extrême', 'Roi de la poudreuse', 'Reine de la poudreuse', 'Fusée sur glace', 'Le Chamois', 'Tireur d’élite', 'Briseur de records', 'Planeur', 'Machine à médailles', 'Vent du Nord',
  'Mur de glace', 'Pilote de bob', 'Danseur sur glace', 'Le Yéti', 'Avalanche', 'Spécialiste du virage', 'Sang-froid', 'Légende vivante', 'Champion du monde', 'Flocon d’or', 'Patron des pistes', 'Couteau suisse', 'Boss final']
  .forEach((n, i) => add('titre', 'ti_' + i, n, i < 8 ? 'commun' : i < 15 ? 'rare' : i < 20 ? 'epique' : 'legendaire'));
// ------------------------------------------------ badges (icônes de profil)
export const BADGE_IC = {
  flocon: 'M12 2v20M4 6l16 12M20 6L4 18M9 3l3 3 3-3M9 21l3-3 3 3', etoile: 'M12 2l3 7h7l-5.5 4.5 2 7.5-6.5-4.5-6.5 4.5 2-7.5L2 9h7z', eclair: 'M13 2L4 14h7l-1 8 9-12h-7z',
  coeur: 'M12 21s-8-5.5-8-11a4.5 4.5 0 018-3 4.5 4.5 0 018 3c0 5.5-8 11-8 11z', couronne: 'M3 18h18l-2-11-5 5-2-7-2 7-5-5z', montagne: 'M2 20l7-12 4 6 3-4 6 10z', cible: 'M12 3a9 9 0 110 18 9 9 0 010-18zm0 4a5 5 0 110 10 5 5 0 010-10zm0 4a1 1 0 110 2 1 1 0 010-2z',
  flamme: 'M12 2c1 4 6 6 6 12a6 6 0 01-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3-1-6 1-9z', bouclier: 'M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z', fusee: 'M12 2c4 3 5 8 4 13h-8C7 10 8 5 12 2zm-4 13l-3 4h4m7-4l3 4h-4m-3-9a2 2 0 110 4 2 2 0 010-4z',
  sapin: 'M12 2l6 8h-3l4 6h-5v4h-4v-4H5l4-6H6z', medaille: 'M8 2h8l-2 6h-4zM12 9a6 6 0 110 12 6 6 0 010-12z', crane: 'M12 2a8 8 0 00-8 8c0 3 2 5 3 5v4h10v-4c1 0 3-2 3-5a8 8 0 00-8-8zm-3 8a1.5 1.5 0 110 3 1.5 1.5 0 010-3zm6 0a1.5 1.5 0 110 3 1.5 1.5 0 010-3z',
  diamant: 'M6 3h12l4 6-10 12L2 9z', soleil: 'M12 7a5 5 0 110 10 5 5 0 010-10zM12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M4 20l2-2M18 6l2-2', lune: 'M20 15A9 9 0 019 4a9 9 0 1011 11z',
};
add('badge', 'bg_base', 'Flocon', 'base', { ic: 'flocon', c: 0x8FE3FF });
[['etoile', 'Étoile', 'commun', 0xFFC93C], ['eclair', 'Éclair', 'commun', 0xFFE14D], ['coeur', 'Cœur', 'commun', 0xff5fa2], ['montagne', 'Sommet', 'commun', 0xF3F6F8], ['cible', 'Cible', 'rare', 0xFF3D2E], ['flamme', 'Flamme', 'rare', 0xFF6A1A],
  ['bouclier', 'Bouclier', 'rare', 0x2F6FE4], ['fusee', 'Fusée', 'rare', 0x2ef2ff], ['sapin', 'Sapin', 'commun', 0x3ddc84], ['medaille', 'Médaille', 'epique', 0xFFC93C], ['crane', 'Pirate', 'epique', 0xF3F6F8], ['diamant', 'Diamant', 'legendaire', 0x8FE3FF],
  ['soleil', 'Soleil', 'rare', 0xFFC93C], ['lune', 'Lune', 'rare', 0xc79bff], ['couronne', 'Couronne', 'legendaire', 0xFFC93C]]
  .forEach(([ic, n, r, c]) => add('badge', 'bg_' + ic, n, r, { ic, c }));
// ------------------------------------------------ bannières de profil (fond de carte)
add('banniere', 'bn_base', 'Nuit', 'base', { g: ['#0E141B', '#1b2430'] });
[['Glacier', 'commun', ['#0b3a5c', '#8FE3FF']], ['Braise', 'commun', ['#3a0d0d', '#FF3D2E']], ['Forêt', 'commun', ['#0f2a1d', '#3ddc84']], ['Crépuscule', 'rare', ['#2a1460', '#ff8a3d']], ['Aurore', 'epique', ['#081a2b', '#2ef2a0', '#9b5cff']],
  ['Or', 'legendaire', ['#3a2a05', '#FFC93C', '#fff1c9']], ['Rose', 'commun', ['#3a0f24', '#ff7aa8']], ['Lagon', 'rare', ['#003a4a', '#00c2b8']], ['Galaxie', 'epique', ['#070a1a', '#7b2ff7', '#ff2e7a']], ['Damier', 'rare', ['#0E141B', '#F3F6F8'], 'damier'],
  ['Rayures', 'commun', ['#1d3f8f', '#2F6FE4'], 'rayures'], ['Néon', 'epique', ['#101010', '#2ef2ff', '#ff2ec4']], ['Givre', 'rare', ['#cfe6f5', '#ffffff']], ['Lave', 'epique', ['#1a0505', '#FF6A1A', '#FFC93C']], ['Olympe', 'legendaire', ['#0E141B', '#FFC93C', '#8FE3FF'], 'rayures']]
  .forEach(([n, r, g, m], i) => add('banniere', 'bn_' + i, n, r, { g, m }));

// ------------------------------------------------ pass (50 niveaux) : objets exclusifs aux paliers, pièces ailleurs
export const PASS_XP = 400; // XP par niveau
const passItems = [
  [3, 'titre', 'Abonné du pass', 'rare', {}], [5, 'tenue', 'Pass : Saison 1', 'epique', { pat: 'retro', c: [0x0E141B, 0x8FE3FF, 0xFF3D2E] }], [8, 'badge', 'Pass', 'rare', { ic: 'diamant', c: 0xFF3D2E }],
  [10, 'casque', 'Pass : Comète', 'epique', { sh: 'aileron', c: [0x0E141B, 0xFF3D2E] }], [12, 'trainee', 'Comète', 'epique', { c: [0xffb199, 0xFF3D2E] }], [15, 'skis', 'Pass : Comète', 'epique', { pat: 'flammes', c: [0x0E141B, 0xFF3D2E, 0x8FE3FF] }],
  [18, 'banniere', 'Pass : Saison 1', 'epique', { g: ['#0E141B', '#FF3D2E', '#8FE3FF'], m: 'rayures' }], [20, 'celeb', 'Moonwalk sur glace', 'epique', { a: 'toupie' }], [22, 'lunettes', 'Pass : Visière rouge', 'epique', { c: [0x0E141B, 0xFF3D2E], mir: true }],
  [25, 'board', 'Pass : Comète', 'epique', { pat: 'degrade', c: [0xFF3D2E, 0x0E141B, 0x8FE3FF] }], [28, 'gants', 'Pass : Comète', 'epique', { c: [0xFF3D2E, 0x8FE3FF] }], [30, 'tenue', 'Pass : Glace noire', 'legendaire', { pat: 'marbre', c: [0x07090c, 0x3a4250, 0x8FE3FF] }],
  [33, 'cheveux', 'Glace', 'epique', { c: 0xbfeaff }], [35, 'luge', 'Pass : Comète', 'legendaire', { c: [0x0E141B, 0xFF3D2E, 0x8FE3FF] }], [38, 'titre', 'Vétéran du pass', 'epique', {}],
  [40, 'casque', 'Pass : Couronne de glace', 'legendaire', { sh: 'couronne', c: [0x8FE3FF, 0xF3F6F8], metal: true }], [42, 'patins', 'Pass : Lames de glace', 'legendaire', { c: [0x0E141B, 0x8FE3FF], metal: true }],
  [45, 'banniere', 'Pass : Légende', 'legendaire', { g: ['#07090c', '#8FE3FF', '#FFC93C'] }], [48, 'badge', 'Légende du pass', 'legendaire', { ic: 'couronne', c: 0x8FE3FF }], [50, 'tenue', 'Pass : Légende', 'legendaire', { pat: 'aurore', c: [0x05080d, 0xFF3D2E, 0x8FE3FF] }],
];
passItems.forEach(([lvl, cat, n, r, d], i) => { I.push({ id: 'ps_' + lvl, cat, name: n, rar: r, src: 'pass', lvl, d }); });
export const PASS = Array.from({ length: 50 }, (_, i) => { const lvl = i + 1, it = I.find(x => x.src === 'pass' && x.lvl === lvl); return it ? { lvl, item: it.id } : { lvl, coins: lvl % 10 === 9 ? 400 : lvl % 2 ? 100 : 150 }; });

// quelques objets rares réservés aux coffres
for (const id of ['te_galaxie_21', 'te_aurore_19', 'ca_cornes_14', 'ca_couronne_16', 'sk_15', 'tr_7', 'tr_9', 'ch_13', 'bn_5', 'bg_couronne', 'ti_19', 'ti_23']) { const it = I.find(x => x.id === id); if (it) it.src = 'chest'; }
I.forEach(it => { if (it.src === 'shop') it.price = RAR[it.rar].price; });
export const ITEMS = I;
export const BY_ID = Object.fromEntries(I.map(x => [x.id, x]));
export const DEFAULT_LOADOUT = { tenue: 'te_pays', casque: 'ca_base', bonnet: 'bo_base', lunettes: 'lu_base', gants: 'ga_base', coiffure: 'co_court', cheveux: 'ch_0', peau: 'pe_1', barbe: 'ba_non', skis: 'sk_base', board: 'sb_base', batons: 'bt_base', patins: 'pa_base', crosse: 'cr_base', luge: 'lg_base', curling: 'cu_base', trainee: 'tr_base', celeb: 'ce_bras', titre: 'ti_base', badge: 'bg_base', banniere: 'bn_base' };
export const CHESTS = { simple: { n: 'Coffre', price: 300, w: { commun: 62, rare: 28, epique: 8.5, legendaire: 1.5 } }, premium: { n: 'Coffre premium', price: 900, w: { commun: 0, rare: 55, epique: 35, legendaire: 10 } } };
// boutique du jour : 8 objets tirés à partir de la date (identique pour tout le monde)
export function dailyShop(date = new Date()) {
  const key = date.getUTCFullYear() * 1000 + Math.floor((date - Date.UTC(date.getUTCFullYear(), 0, 1)) / 864e5);
  let s = key * 2654435761 % 4294967296; const rnd = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  const pool = I.filter(x => x.src === 'shop'), out = [], rars = ['commun', 'commun', 'commun', 'rare', 'rare', 'rare', 'epique', 'legendaire'];
  for (const r of rars) { const p = pool.filter(x => x.rar === r && !out.includes(x)); if (p.length) out.push(p[Math.floor(rnd() * p.length)]); }
  return out;
}
// ------------------------------------------------ résolution : tenue de l'athlète à partir des objets équipés
const hexOr = (v, d) => (typeof v === 'number' ? v : d);
export function resolveLook(lo = {}, kitCol) {
  const g = c => BY_ID[lo[c]] || BY_ID[DEFAULT_LOADOUT[c]];
  const te = g('tenue').d, k = kitCol || { suit: 0x2F6FE4, acc: 0xF3F6F8, acc2: 0xFF3D2E };
  const suit = te.pat === 'pays' ? { pat: 'flancs', c: [k.suit, k.acc, k.acc2], pays: 1 } : { pat: te.pat, c: te.c };
  const L = g('luge').d;
  return {
    suit, helmet: g('casque').d, beanie: g('bonnet').d, goggles: g('lunettes').d, gloves: g('gants').d, hair: g('coiffure').d.sh, hairC: hexOr(g('cheveux').d.c, 0x3a2618), hairRb: !!g('cheveux').d.rb,
    skin: hexOr(g('peau').d.c, 0xe8c4a0), beard: g('barbe').d.sh, skis: g('skis').d, board: g('board').d, poles: g('batons').d, skates: g('patins').d, stick: g('crosse').d,
    sled: L.pays ? { c: [k.acc2, k.suit, k.acc] } : L, broom: g('curling').d, trail: g('trainee').d, celeb: g('celeb').d.a,
  };
}
export function sanitizeLoadout(lo, owned) { const o = Object.assign({}, DEFAULT_LOADOUT); for (const c in DEFAULT_LOADOUT) { const id = lo && lo[c]; const it = BY_ID[id]; if (it && it.cat === c && (it.src === 'base' || !owned || owned.has(id))) o[c] = id; } return o; }
