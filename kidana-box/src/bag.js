// Linen drawstring bag: one parametric sheet, three sculpted states (tied / open / lying empty) blended on the GPU with morph targets.
import * as THREE from 'three';
export const BAG = { w: 20, h: 28, cinch: 25.45 };

// ---- value noise
const P = new Uint8Array(512); { let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; const a = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 512; i++) P[i] = a[i & 255]; }
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10), mix = (a, b, t) => a + (b - a) * t;
function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = fade(x - X), fy = fade(y - Y), fz = fade(z - Z);
  const g = (i, j, k) => P[(P[(P[(X + i) & 255] + Y + j) & 255] + Z + k) & 255] / 127.5 - 1;
  return mix(mix(mix(g(0, 0, 0), g(1, 0, 0), fx), mix(g(0, 1, 0), g(1, 1, 0), fx), fy), mix(mix(g(0, 0, 1), g(1, 0, 1), fx), mix(g(0, 1, 1), g(1, 1, 1), fx), fy), fz);
}
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- section profiles along the cloth length h (cm from the bottom seam): [h, y, halfWidth, halfDepth]
// state 0: tied with only the calendar inside · 1: untied, mouth open · 2: empty, lying flat
const FOOT = [[0, .1, 7.5, .12], [.8, .04, 7.9, .95], [1.7, .12, 8.0, 1.85], [2.4, .62, 8.05, 2.45], [3.2, 1.4, 8.1, 2.62], [5, 3.2, 8.3, 2.45], [7, 5.18, 8.5, 2.0], [10, 8.15, 8.72, 1.72]];
const STATES = [
  [...FOOT, [14, 12.12, 8.85, 1.62], [18, 16.08, 8.66, 1.72], [20.5, 18.55, 8.2, 1.95], [22.5, 20.4, 7.1, 2.0], [23.8, 21.5, 5.9, 1.9], [24.6, 22.15, 5.0, 1.75], [25.45, 22.85, 4.35, 1.6], [26.3, 23.65, 4.6, 1.75], [27.2, 24.5, 5.1, 2.1], [28, 25.2, 5.6, 2.45]],
  // open: roomy all the way up, so the 13.4 x 4 base can slide out without touching the cloth
  [[0, .1, 7.5, .12], [.8, .04, 7.9, .95], [1.7, .12, 8.0, 1.85], [2.4, .62, 8.1, 2.5], [3.2, 1.4, 8.15, 2.78], [5, 3.2, 8.2, 2.88], [7, 5.2, 8.25, 2.88], [10, 8.2, 8.25, 2.88], [14, 12.2, 8.25, 2.9], [18, 16.2, 8.25, 2.95], [20.5, 18.7, 8.25, 3.0], [22.5, 20.7, 8.25, 3.05], [23.8, 22, 8.25, 3.1], [24.6, 22.8, 8.25, 3.12], [25.45, 23.65, 8.25, 3.15], [26.3, 24.5, 8.3, 3.2], [27.2, 25.4, 8.4, 3.3], [28, 26.15, 8.55, 3.45]],
  [[0, 0, 9.85, .1], [1.2, 1.2, 9.96, .26], [5, 5, 9.96, .36], [14, 14, 9.94, .4], [21, 21, 9.9, .38], [23.8, 23.75, 9.7, .36], [24.6, 24.5, 9.5, .4], [25.45, 25.3, 9.35, .42], [26.3, 26.1, 9.45, .4], [28, 27.75, 9.6, .42]]];
function sample(T, h) {
  let i = 0; while (i < T.length - 2 && h > T[i + 1][0]) i++;
  const a = T[Math.max(0, i - 1)], b = T[i], c = T[i + 1], d = T[Math.min(T.length - 1, i + 2)], L = c[0] - b[0], t = (h - b[0]) / L, o = [];
  for (let k = 1; k < 4; k++) { // monotone-ish hermite
    const s0 = (c[k] - b[k]) / L; let m0 = i === 0 ? s0 : ((b[k] - a[k]) / (b[0] - a[0]) + s0) / 2, m1 = i === T.length - 2 ? s0 : (s0 + (d[k] - c[k]) / (d[0] - c[0])) / 2;
    const t2 = t * t, t3 = t2 * t; o.push((2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m0 * L + (-2 * t3 + 3 * t2) * c[k] + (t3 - t2) * m1 * L);
  } return o;
}
// superellipse, parametrised by arc length so the print is not stretched
const cache = new Map();
function arc(a, b, e) {
  const key = Math.round(b / a * 50) + '|' + Math.round(e * 20); if (cache.has(key)) return cache.get(key);
  const r = Math.round(b / a * 50) / 50, N = 720, L = new Float32Array(N + 1), f = (t) => [-Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** (2 / e), r * Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** (2 / e)];
  let p = f(0); for (let i = 1; i <= N; i++) { const q = f(i / N * 2 * Math.PI); L[i] = L[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1]); p = q; }
  const o = { L, N }; cache.set(key, o); return o;
}
const angleAt = (a, b, e, u) => { const { L, N } = arc(a, b, e), t = (((u % 1) + 1) % 1) * L[N]; let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] < t) lo = m; else hi = m; } return (lo + (t - L[lo]) / Math.max(1e-6, L[hi] - L[lo])) / N * 2 * Math.PI; };

/** surface point. u: 0→.5 front (left→right), .5→1 back. st: 0 tied · 1 open · 2 flat. raw: no folds */
export function surf(u, h, st, raw = false) {
  const [y0, a, b] = sample(STATES[st], h), e = st === 2 ? 3.2 : st === 1 ? mix(4.6, 3.3, sm(3, 12, h)) : mix(4.6, 1.85, sm(3, 12, h)) + .35 * sm(16, 20, h);
  const t = angleAt(a, Math.max(b, .02), e, u), c = Math.cos(t), s = Math.sin(t);
  let x = -a * Math.sign(c) * Math.abs(c) ** (2 / e), z = b * Math.sign(s) * Math.abs(s) ** (2 / e), y = y0, d = 0;
  let nx = -c / a, nz = s / Math.max(b, .25); const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
  if (!raw) {
    const w = 2 * Math.PI * u, px = -Math.cos(w) * 3.2, pz = Math.sin(w) * 3.2, side = Math.sign(z) || 1;
    const ph = 15 * w + 1.5 * Math.sin(3 * w + .6) + 1.1 * Math.sin(5 * w + 2.1), ph2 = 8 * w + 1.7 * Math.sin(2 * w + 1.2) + .9 * Math.sin(3 * w), pl = (q) => { const v = Math.cos(q); return Math.sign(v) * Math.abs(v) ** .8; };
    const chan = sm(24.5, 24.85, h) * (1 - sm(26.05, 26.4, h));
    if (st === 2) {                                                              // empty: just creases, and the soft ridges the calendar left behind
      const f = sm(.2, 2, h) * sm(0, .9, b - Math.abs(0) + .7);
      d += f * (.13 * noise(x * .28, h * .2, side * 3) + .07 * noise(x * .7 + 4, h * .5, side * 5) + .1 * (1 - Math.abs(noise(x * .16 + h * .1, h * .13 - x * .05, side * 2 + 7))) ** 8);
      d += chan * (.1 + .05 * pl(ph * 1.3)) + sm(23, 25.4, h) * .07 * Math.sin(x * 2.1 + Math.sin(x)); y += sm(26, 28, h) * .12 * noise(x * .6, 1, side);
    } else {
      const loose = sm(2.5, 6, h) * (1 - sm(24, 25.4, h) * .8);
      // the cloth hangs: vertical drags and slack at the sides where nothing holds it out
      d += loose * (.2 * noise(px * .8, h * .12, pz * .8) + .11 * noise(px * 1.7 + 9, h * .22, pz * 1.7) + .04 * noise(px * 3.4 + 4, h * .7, pz * 3.4));
      d += loose * .09 * (1 - Math.abs(noise(px * 1.1 + h * .07, h * .1 + 3, pz * 1.1))) ** 4 + sm(6, 14, h) * .1 * Math.sin(ph2 * .6 + h * .12);
      d -= sm(8, 3.4, h) * sm(2.2, 3.4, h) * .07 * Math.max(0, pl(ph2 + h * .8)); d += chan * (st ? .12 : .2);
      if (!st) {
        const near = Math.exp(-(((h - 25.45) / 1.6) ** 2)), below = sm(15.5, 24.6, h) * (h < 25.45 ? 1 : 0), above = sm(25.6, 28, h);
        d += .33 * near * pl(ph) + .34 * below * (1 - near) * mix(pl(ph2), pl(ph), sm(20, 24.8, h)) + above * (.5 * pl(ph2 + .5) + .28 * pl(ph)); y += above * (.2 * Math.cos(ph2 + 1) + .14 * noise(px * 1.4, 4, pz * 1.4));
      } else { d += sm(16, 25.4, h) * (.2 * Math.sin(ph2) + .14 * noise(px * 1.1, h * .3, pz * 1.1)) + Math.exp(-(((h - 25.45) / .6) ** 2)) * .1 * pl(ph * 1.6); y += sm(22, 28, h) * (.35 * noise(px * .8, 2, pz * .8) - .3 * Math.cos(2 * w) ** 2); }
      if (st === 1) d = d > 0 ? d : d * .35;                                     // folds may fall outward, hardly inward: the calendar passes here
      if (h < 3) d *= h / 3;
    }
    x += nx * d; z += nz * d; if (st < 2 && h > .8 && h < 4) y = Math.max(.03, y);
  }
  return { x, y, z, nx, nz };
}

function sheet(U, V) {
  const idx = []; for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const a = j * (U + 1) + i, b = a + 1, c = a + U + 1, d = c + 1; idx.push(a, b, d, a, d, c); } return idx;
}
function state(U, V, open, us) {
  const p = new Float32Array((U + 1) * (V + 1) * 3), hs = []; let k = 0;
  for (let j = 0; j <= V; j++) { const t = j / V, h = BAG.h * t; hs.push(h); for (let i = 0; i <= U; i++) { const q = surf(us(i), h, open); p[k++] = q.x; p[k++] = q.y; p[k++] = q.z; } }
  return p;
}
function normals(p, idx, U, V) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); const n = g.attributes.normal.array;
  for (let j = 0; j <= V; j++) { const a = j * (U + 1) * 3, b = a + U * 3; const x = n[a] + n[b], y = n[a + 1] + n[b + 1], z = n[a + 2] + n[b + 2], l = Math.hypot(x, y, z) || 1; for (const o of [a, b]) { n[o] = x / l; n[o + 1] = y / l; n[o + 2] = z / l; } }
  return n;
}
export function buildBag(tex, q) {
  const U = q ? 480 : 300, V = q ? 260 : 170, group = new THREE.Group(), idx = sheet(U, V);
  const us = (i) => i / U, [pc, po, pf] = [0, 1, 2].map((k) => state(U, V, k, us)), [nc, no, nf] = [pc, po, pf].map((p) => normals(p, idx, U, V)), BA = (a) => new THREE.BufferAttribute(a, 3);
  // front and back share vertices positions but carry their own print → two index ranges, uv.x doubled
  const uv = new Float32Array((U + 1) * (V + 1) * 2); let k = 0; for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) { uv[k++] = us(i) * 2; uv[k++] = j / V; }
  const front = [], back = []; for (let t = 0; t < idx.length; t += 6) ((t / 6) % U < U / 2 ? front : back).push(...idx.slice(t, t + 6));
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pc, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nc, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex([...front, ...back]); geo.addGroup(0, front.length, 0); geo.addGroup(front.length, back.length, 1);
  geo.morphAttributes.position = [BA(po), BA(pf)]; geo.morphAttributes.normal = [BA(no), BA(nf)]; geo.computeBoundingSphere(); geo.boundingSphere.radius *= 1.3;
  const cloth = (map) => new THREE.MeshPhysicalMaterial({ map, normalMap: tex.linen, normalScale: new THREE.Vector2(.55, .55), roughness: .93, sheen: .35, sheenRoughness: .7, sheenColor: new THREE.Color('#fff1da'), side: THREE.FrontSide });
  const mats = [cloth(tex.front), cloth(tex.back)], m = new THREE.Mesh(geo, mats); m.castShadow = m.receiveShadow = true; group.add(m);
  const inner = new THREE.MeshStandardMaterial({ map: tex.cloth, normalMap: tex.linen, normalScale: new THREE.Vector2(.4, .4), roughness: 1, color: '#d9c6a8', side: THREE.BackSide });
  const mi = new THREE.Mesh(geo, inner); mi.receiveShadow = true; group.add(mi);

  // ---- cords: they run inside the sewn channel and leave it at the sides, doubled, with a knot
  const rope = new THREE.MeshStandardMaterial({ map: tex.rope, normalMap: tex.ropeN, normalScale: new THREE.Vector2(1.2, 1.2), roughness: .9, color: '#fff6e6' }), V3 = (x, y, z) => new THREE.Vector3(x, y, z), morph = [m, mi], R = .155;
  const tube = (paths) => { const [a, ...rest] = paths.map((p) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p, false, 'centripetal'), 110, R, 9)); a.morphAttributes.position = rest.map((g) => g.attributes.position); a.morphAttributes.normal = rest.map((g) => g.attributes.normal); const L = new THREE.CatmullRomCurve3(paths[0]).getLength(), w = a.attributes.uv; for (let i = 0; i < w.count; i++) w.setX(i, w.getX(i) * L / 1.05); const o = new THREE.Mesh(a, rope); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; group.add(o); morph.push(o); };
  const on = (u, h, st, off) => { const q = surf(u, h, st); return V3(q.x + q.nx * off, q.y, q.z + q.nz * off); }, knots = [];
  const ROUTE = [[[.03, 24.0, .5], [.05, 21.8, .34], [.058, 19.4, .32], [.06, 17, .33], [.06, 15.4, .42]], [[.014, 24.1, .45], [.022, 22.6, .32], [.03, 21, .32], [.034, 19.5, .33], [.036, 18.4, .42]]];
  for (const side of [0, 1]) {
    const U0 = side ? .5 : 0, dir = side ? -1 : 1, X = side ? 1 : -1, ends = [];
    for (const k of [0, 1]) {
      const path = (st) => {
        const q = surf(U0, 25.45, st, true), j = k ? .28 : 0, sp = k ? 1 : -1;
        if (st === 2) return [V3(q.x - X * .25, q.y + sp * -.13, 0), V3(q.x + X * .35, q.y + sp * -.15, -.05), V3(q.x + X * .95, q.y - .7 - j * .5, -.25), V3(q.x + X * (1.2 + sp * .12), q.y - 2.6, -.3), V3(q.x + X * (1.05 + sp * .17), q.y - 4.8, -.3), V3(q.x + X * (1.35 + sp * .16), q.y - 6.8, -.3), V3(q.x + X * 1.5, q.y - 8.2, -.28)];
        const p = [V3(q.x - X * .25, q.y - sp * .13, sp * .13), V3(q.x + X * .45, q.y - sp * .13, .08 + sp * .13), V3(q.x + X * .8, q.y - .6 - j * .4, .4 + j * .7)];
        for (const [du, h, off] of ROUTE[st]) p.push(on(U0 + dir * (du + sp * .012 * sm(24, 21.5, h) * sm(st ? 18.3 : 15.2, st ? 20 : 18, h)), h, st, off)); return p;
      };
      const P = [0, 1, 2].map(path); tube(P); ends.push(P.map((p) => p.at(-1)));
    }
    const g = new THREE.Group(), kn = new THREE.Mesh(new THREE.TorusKnotGeometry(.26, .155, 110, 10, 2, 3), rope); kn.scale.set(1, 1.15, .95); kn.castShadow = kn.receiveShadow = true; g.add(kn);
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = .04 + .016 * (i % 5), q = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V3(Math.cos(a) * r, -.27, Math.sin(a) * r), V3(Math.cos(a) * .13, -.62, Math.sin(a) * .1), V3(Math.cos(a) * .27, -1.02 - .05 * (i % 4), Math.sin(a) * .12)), 6, .028, 5), rope); q.castShadow = true; g.add(q); }
    group.add(g); knots.push({ g, e: ends[0] });
  }
  /** open: 0 tied → 1 open. lay: 0 standing → 1 empty and flat */
  const set = (open, lay) => { const o = open * (1 - lay); for (const k of morph) { k.morphTargetInfluences[0] = o; k.morphTargetInfluences[1] = lay; } for (const k of knots) k.g.position.set(0, -.2, .02).addScaledVector(k.e[0], 1 - o - lay).addScaledVector(k.e[1], o).addScaledVector(k.e[2], lay); };
  for (const o of morph) o.updateMorphTargets(); set(0, 0);
  return { group, set };
}
