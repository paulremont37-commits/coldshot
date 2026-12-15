// Outils partagés par les modules de sports
import { flagHTML, flagCanvas, COUNTRIES } from '../data.js';
const T = window.THREE;

// ---------------------------------------------------------------- particules (neige soulevée, copeaux de glace)
export function spray(C, n = 400, o = {}) {
  const pos = new Float32Array(n * 3), vel = new Float32Array(n * 3), life = new Float32Array(n), al = new Float32Array(n);
  const rnd = new Float32Array(n); for (let i = 0; i < n; i++) { pos[i * 3 + 1] = -9999; rnd[i] = Math.random(); }
  const tr = o.trail, c1 = tr ? tr.c[0] : (o.color || 0xffffff), c2 = tr ? tr.c[1] : c1;
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('alpha', new T.BufferAttribute(al, 1)); g.setAttribute('rnd', new T.BufferAttribute(rnd, 1));
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uS: { value: (o.size || .22) * C.R.domElement.height }, uC: { value: new T.Color(c1) }, uC2: { value: new T.Color(c2) }, uRb: { value: tr && tr.rb ? 1 : 0 } },
    vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nattribute float alpha;attribute float rnd;varying float vA;varying float vR;uniform float uS;void main(){vA=alpha;vR=rnd;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=uS*(.4+.6*alpha)/-mv.z;gl_Position=projectionMatrix*mv;\n#include <logdepthbuf_vertex>\n}',
    fragmentShader: '#include <logdepthbuf_pars_fragment>\nvarying float vA;varying float vR;uniform vec3 uC;uniform vec3 uC2;uniform float uRb;void main(){\n#include <logdepthbuf_fragment>\nvec2 d=gl_PointCoord-.5;float r=dot(d,d);if(r>.25)discard;vec3 c=uRb>.5?clamp(abs(fract(vR+vec3(0.,2./3.,1./3.))*6.-3.)-1.,0.,1.)*.8+.2:mix(uC,uC2,vR);gl_FragColor=vec4(c*1.6,vA*(1.-r*4.)*.8);}' });
  const pts = new T.Points(g, m); pts.frustumCulled = false; C.world.add(pts);
  let k = 0;
  return {
    emit(x, y, z, vx, vy, vz, cnt, spread = 1) { for (let c = 0; c < cnt; c++) { const i = k; k = (k + 1) % n; pos[i * 3] = x + (Math.random() - .5) * .3; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z + (Math.random() - .5) * .3; vel[i * 3] = vx + (Math.random() - .5) * spread * 2; vel[i * 3 + 1] = vy + Math.random() * spread; vel[i * 3 + 2] = vz + (Math.random() - .5) * spread * 2; life[i] = .5 + Math.random() * .7; } },
    update(dt) { for (let i = 0; i < n; i++) { if (life[i] <= 0) { al[i] = 0; continue; } life[i] -= dt; vel[i * 3 + 1] -= 6 * dt; const dr = Math.exp(-dt * 2.2); vel[i * 3] *= dr; vel[i * 3 + 2] *= dr; pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt; al[i] = Math.min(1, life[i] * 1.6); } g.attributes.position.needsUpdate = true; g.attributes.alpha.needsUpdate = true; m.uniforms.uS.value = (o.size || .22) * C.R.domElement.height; },
  };
}

// ---------------------------------------------------------------- tribunes avec public
export function stands(C, x, y, z, yaw, w, rows, colors, o = {}) {
  const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = yaw;
  const B = new C.Builder(); const rh = .45, rd = .8;
  for (let r = 0; r < rows; r++) B.box(w, .12, rd, r % 2 ? 0x4b5560 : 0x56616c, 0, r * rh + .06, -r * rd);
  B.box(w, rows * rh, .2, 0x2a3138, 0, rows * rh / 2, -rows * rd + .2);
  if (o.roof) { B.box(w + 1, .2, rows * rd + 1.5, 0x1b2129, 0, rows * rh + 3.2, -rows * rd / 2 + .3); for (let i = -1; i <= 1; i += 2) B.box(.25, rows * rh + 3.2, .25, 0x2a3138, i * (w / 2), (rows * rh + 3.2) / 2, -rows * rd + .3); }
  const m = B.mesh(); m.receiveShadow = true; g.add(m);
  const pts = []; for (let r = 0; r < rows; r++) for (let i = 0; i < Math.floor(w / .62); i++) if (Math.random() < (o.fill ?? .85)) pts.push([-w / 2 + .31 + i * .62 + (Math.random() - .5) * .1, r * rh + .12, -r * rd - .1, Math.PI + (Math.random() - .5) * .3]);
  g.add(C.crowd(pts.map(p => [p[0], p[1], p[2], 0]), colors));
  return g;
}
export const CROWD_COLS = [0xFF3D2E, 0x2F6FE4, 0xF3F6F8, 0xFFC93C, 0x1E9E54, 0x0a0e12, 0xE86A1C, 0x8B3FE0, 0xC81E3C, 0x6fa8dc];

// arche d'arrivée / départ
export function arch(C, w = 14, h = 6, text = 'ARRIVÉE', sub = 'COLDSHOT WINTER GAMES') {
  const g = new T.Group(); const B = new C.Builder();
  B.box(.7, h, .7, 0x0a0e12, -w / 2, h / 2, 0); B.box(.7, h, .7, 0x0a0e12, w / 2, h / 2, 0); B.box(w + .7, 1.6, .8, 0x0a0e12, 0, h + .3, 0);
  g.add(B.mesh(C.vcMat({ roughness: .5 })));
  const t = C.bannerTex(text, sub, '#0a0e12', '#F3F6F8', '#FF3D2E');
  for (const sd of [1, -1]) { const p = new T.Mesh(new T.PlaneGeometry(w, 1.45), new T.MeshBasicMaterial({ map: t })); p.position.set(0, h + .3, sd * .41); if (sd < 0) p.rotation.y = Math.PI; g.add(p); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
// panneau de chrono géant
export function bigScreen(C, w = 8, h = 4.5) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 288; const ctx = cv.getContext('2d'); const tex = new T.CanvasTexture(cv);
  const g = new T.Group(); const B = new C.Builder(); B.box(w + .4, h + .4, .4, 0x0a0e12, 0, h / 2 + 3, -.22); B.box(.4, 3, .4, 0x1b2129, -w / 3, 1.5, -.3); B.box(.4, 3, .4, 0x1b2129, w / 3, 1.5, -.3); g.add(B.mesh());
  const scr = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, toneMapped: false })); scr.position.y = h / 2 + 3; g.add(scr);
  let last = '';
  return { g, draw(lines, hl) { const key = lines.join('|') + hl; if (key === last) return; last = key; ctx.fillStyle = '#05080b'; ctx.fillRect(0, 0, 512, 288); ctx.fillStyle = '#FF3D2E'; ctx.fillRect(0, 0, 512, 44); ctx.fillStyle = '#fff'; ctx.font = 'italic 800 34px "Barlow Condensed",sans-serif'; ctx.textBaseline = 'middle'; ctx.fillText(lines[0] || '', 16, 23); ctx.font = 'italic 700 40px "Barlow Condensed",sans-serif'; for (let i = 1; i < Math.min(6, lines.length); i++) { ctx.fillStyle = i === hl ? '#8FE3FF' : '#F3F6F8'; ctx.fillText(lines[i], 16, 44 + i * 46 - 16); } tex.needsUpdate = true; } };
}
// drapeaux de pays sur mâts le long d'un chemin
export function flagRow(C, pts, codes) { const g = new T.Group(); pts.forEach((p, i) => { const c = codes[i % codes.length]; const mast = new T.Mesh(new T.CylinderGeometry(.03, .03, 4, 6), C.mat(0xc9d3db, { metalness: .5, roughness: .4 })); mast.position.set(p[0], p[1] + 2, p[2]); g.add(mast); const f = C.flagMesh(texFlag(c), 1.2, .8); f.position.set(p[0], p[1] + 3.5, p[2]); f.rotation.y = p[3] || 0; g.add(f); }); return g; }
const flagTexCache = {}; export function texFlag(c) { if (!flagTexCache[c]) { flagTexCache[c] = new T.CanvasTexture(flagCanvas(c, 120, 80)); flagTexCache[c].userData = { keep: true }; } return flagTexCache[c]; }

// filet de sécurité (type B) le long d'un chemin [[x,y,z]]
const netTexF = C => C.ctex(64, 64, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(255,61,46,.95)'; c.lineWidth = 3; for (let i = 0; i <= w; i += 8) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); } }, 'bnet', true);
export function netAlong(C, pts, h = 3, o = {}) {
  const n = pts.length; const P = new Float32Array(n * 2 * 3), UV = new Float32Array(n * 2 * 2), idx = []; let d = 0;
  for (let i = 0; i < n; i++) { const p = pts[i]; if (i) d += Math.hypot(p[0] - pts[i - 1][0], p[2] - pts[i - 1][2]); P.set([p[0], p[1], p[2], p[0], p[1] + h, p[2]], i * 6); UV.set([d / 3, 0, d / 3, h / 3], i * 4); if (i < n - 1) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('uv', new T.BufferAttribute(UV, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: netTexF(C), transparent: false, side: T.DoubleSide, alphaTest: .45, color: o.color || 0xffffff }));
  return m;
}

// ---------------------------------------------------------------- HUD
export const fl = flagHTML;
export function hudTime(C, title, time, sub, split) {
  return `<div class="hev">${title}</div><div class="htime">${time}</div>${sub ? `<div class="hsub">${sub}</div>` : ''}${split ? `<span class="hsplit ${split[0] ? 'g' : 'r'}">${split[1]}</span>` : ''}`;
}
export function hudList(C, title, rows, max = 6) { // rows: [{pos,name,country,val,me}]
  return `<div class="hev">${title}</div><div class="hlist">${rows.slice(0, max).map(r => `<div class="${r.me ? 'me' : ''}"><i>${r.pos ?? ''}</i>${r.country ? flagHTML(r.country) : ''}<span>${C.U.esc(r.name)}</span><b>${r.val ?? ''}</b></div>`).join('')}</div>`;
}

// ---------------------------------------------------------------- simulation des temps des adversaires
export function simField(field, base, rng, o = {}) { // base : temps de référence (≈ un très bon athlète)
  const sp = o.spread ?? .07, noise = o.noise ?? .009, dnf = o.dnf ?? .05, k = o.diffK || 0;
  return field.map(a => { const d = rng() < dnf * (1.25 - a.skill); const f = (.988 - k * .03) + (1 - a.skill) * sp + rng.gauss() * noise; return { ...a, val: d ? Infinity : base * f, dnf: d }; });
}
export function fieldEntries(C, list, kind = 'time', dec = 2) { return list.map(a => ({ name: a.name, country: a.country, me: !!a.me, val: a.dnf ? (kind === 'time' ? Infinity : -Infinity) : a.val, disp: a.dnf ? '' : kind === 'time' ? C.U.fmt(a.val, dec) : C.U.pts(a.val, 1), dnf: !!a.dnf, dnfTxt: a.dnfTxt, detail: a.detail || '' })); }

// ---------------------------------------------------------------- caméras
export function tvCut(C, list) { // alterne des plans fixes : list de fonctions(t) -> [pos, look]
  let i = 0, t = 0; return { update(dt) { t += dt; }, next() { i = (i + 1) % list.length; t = 0; }, get i() { return i; }, get t() { return t; }, cur() { return list[i](t); } };
}
export const kmh = v => Math.round(v * 3.6);
export function athleteFor(C, a, kit, o = {}) { const k = (COUNTRIES[a.country] || COUNTRIES.FRA).k; const kc = a.me ? { suit: a.suit, acc: a.acc, acc2: a.acc2 } : { suit: k[0], acc: k[1], acc2: k[2] }; const { tag, ...rest } = o; return C.athlete(Object.assign({ kit, num: a.num, ...kc, look: a.me ? a.look : undefined }, rest, { tag: tag ? a.name : null, flag: tag ? flagCanvas(a.country, 60, 40) : null })); }
