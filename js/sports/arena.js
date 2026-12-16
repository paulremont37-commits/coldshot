// Salle de glace partagée : patinoire ou anneau, tribunes, éclairage, reflets
import { CROWD_COLS, bigScreen } from './lib.js';
const T = window.THREE;

// glace avec marquages dessinés sur une texture
export function iceSurface(C, w, d, draw, o = {}) {
  const res = o.res || 1024; const tex = C.ctex(res, Math.round(res * d / w), (c, W, H) => { const gr = c.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#eef6fb'); gr.addColorStop(1, '#e3eef6'); c.fillStyle = gr; c.fillRect(0, 0, W, H); const r = C.U.rng(5); for (let i = 0; i < 900; i++) { c.strokeStyle = `rgba(255,255,255,${.1 + r() * .25})`; c.lineWidth = r() < .9 ? .6 : 1.2; c.beginPath(); const x = r() * W, y = r() * H, a = r() * 6.3, l = 4 + r() * 50; c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); } draw(c, W, H, W / w); });
  tex.anisotropy = C.Q.aniso;
  const m = new T.MeshStandardMaterial({ map: tex, color: 0xc4d4e0, roughness: .42, metalness: 0, envMapIntensity: .85 }); // .42 : plus de « tache de soleil » aveuglante sur la glace en salle
  const mesh = new T.Mesh(o.geo || new T.PlaneGeometry(w, d), m); mesh.rotation.x = -Math.PI / 2; mesh.receiveShadow = true;
  if (o.mirror !== false) C.mirror(mesh, o.refl ?? .32, .5);
  // reflets de la salle : capture unique de l'environnement depuis le centre de la glace
  if (C.Q.post) { let done = 0; const crt = new T.WebGLCubeRenderTarget(256, { format: T.RGBAFormat, type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); const cc = new T.CubeCamera(.5, 800, crt);
    mesh.onBeforeRender = (r, sc) => { if (done++ !== 2) return; mesh.visible = false; cc.position.set(mesh.position.x, mesh.position.y + 1.2, mesh.position.z); sc.add(cc); try { cc.update(r, sc); m.envMap = crt.texture; m.envMapIntensity = .7; m.roughness = .4; m.needsUpdate = true; } catch (e) { } sc.remove(cc); mesh.visible = true; };
    mesh.userData.cubeRT = crt; }
  return mesh;
}
// salle : sol, murs, gradins avec public, toit avec rampes lumineuses
export function hall(C, w, d, o = {}) {
  const g = new T.Group(); const rows = o.rows || 14, rng = C.U.rng(o.seed || 3);
  const B = new C.Builder();
  const W = w + 2 * (o.gap ?? 4), D = d + 2 * (o.gap ?? 4);
  B.box(W + 60, .2, D + 60, 0x1b2129, 0, -.12, 0);
  // gradins sur les 4 côtés
  const crowdPts = [];
  const tier = (len, cx, cz, yaw) => { for (let r = 0; r < rows; r++) { const off = r * .85 + 1.5, y = .6 + r * .5; const x = cx - Math.sin(yaw) * off * 0 + Math.sin(yaw + Math.PI / 2) * 0; B.box(len, .5, .85, r % 2 ? 0x2a3440 : 0x323d4a, cx + Math.sin(yaw) * -off, y - .25, cz + Math.cos(yaw) * -off, 0, yaw, 0); for (let i = 0; i < len / .62; i++) if (rng() < (o.fill ?? .82)) { const u = -len / 2 + .31 + i * .62; crowdPts.push([cx + Math.cos(yaw) * u + Math.sin(yaw) * -off, y, cz - Math.sin(yaw) * u + Math.cos(yaw) * -off, yaw]); } } };
  tier(W, 0, D / 2, Math.PI); tier(W, 0, -D / 2, 0); tier(D, W / 2, 0, -Math.PI / 2); tier(D, -W / 2, 0, Math.PI / 2);
  // murs et toit
  const H = 6 + rows * .5 + 6; B.box(W + 2 * rows * .85 + 8, H, .5, 0x10161c, 0, H / 2, D / 2 + rows * .85 + 3); B.box(W + 2 * rows * .85 + 8, H, .5, 0x10161c, 0, H / 2, -D / 2 - rows * .85 - 3); B.box(.5, H, D + 2 * rows * .85 + 8, 0x10161c, W / 2 + rows * .85 + 3, H / 2, 0); B.box(.5, H, D + 2 * rows * .85 + 8, 0x10161c, -W / 2 - rows * .85 - 3, H / 2, 0);
  B.box(W + 2 * rows * .85 + 8, .5, D + 2 * rows * .85 + 8, 0x0c1116, 0, H, 0);
  const m = B.mesh(C.vcMat({ roughness: .9 })); m.receiveShadow = true; g.add(m);
  g.add(C.crowd(crowdPts, CROWD_COLS));
  // rampes lumineuses (émissives) + lumières ponctuelles
  const lm = new T.MeshBasicMaterial({ color: 0xffffff }); const lg = new T.BoxGeometry(W * .8, .15, .5);
  for (let i = -2; i <= 2; i++) { const l = new T.Mesh(lg, lm); l.position.set(0, H - .5, i * D / 6); g.add(l); }
  for (const [x, z] of [[-W / 3, -D / 4], [W / 3, -D / 4], [-W / 3, D / 4], [W / 3, D / 4]]) { const pl = new T.PointLight(0xeef4ff, .14, 120, 1.5); pl.position.set(x, H - 2, z); g.add(pl); }
  // écran géant suspendu (cube)
  const scr = bigScreen(C, Math.min(12, w * .25), Math.min(6.5, w * .14)); scr.g.position.set(0, H - 12, 0); scr.g.children[0].visible = false; g.add(scr.g); scr.g.children.forEach(c => { c.position.y -= 3; });
  const scr2 = new T.Mesh(scr.g.children[1].geometry, scr.g.children[1].material); scr2.position.copy(scr.g.children[1].position); scr2.rotation.y = Math.PI; scr.g.add(scr2);
  return { g, scr, H };
}
export function boardsRink(C, w, d, r, h = 1.1) { // bandes de patinoire avec plexiglas
  const g = new T.Group(); const pts = []; const seg = 10;
  const corner = (cx, cz, a0) => { for (let i = 0; i <= seg; i++) { const a = a0 + i / seg * Math.PI / 2; pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } };
  corner(w / 2 - r, d / 2 - r, 0); corner(-w / 2 + r, d / 2 - r, Math.PI / 2); corner(-w / 2 + r, -d / 2 + r, Math.PI); corner(w / 2 - r, -d / 2 + r, Math.PI * 1.5); pts.push(pts[0]);
  const mk = (h0, h1, mat) => { const P = new Float32Array(pts.length * 6), idx = []; pts.forEach(([x, z], i) => { P.set([x, h0, z, x, h1, z], i * 6); if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }); const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setIndex(idx); geo.computeVertexNormals(); return new T.Mesh(geo, mat); };
  g.add(mk(0, h, new T.MeshStandardMaterial({ color: 0xf3f6f8, roughness: .5, side: T.DoubleSide })));
  g.add(mk(h - .18, h, new T.MeshStandardMaterial({ color: 0xFFC93C, roughness: .5, side: T.DoubleSide })));
  g.add(mk(h, h + 1.6, new T.MeshStandardMaterial({ color: 0xcfe8f5, transparent: true, opacity: .12, roughness: .05, side: T.DoubleSide, depthWrite: false })));
  return { g, pts };
}
