// Linen drawstring bag: one parametric sheet, two sculpted states (closed / open) blended on the GPU with morph targets.
import * as THREE from 'three';
export const BAG = { w: 27, h: 39, cinch: 36 };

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
const CLOSED = [[0, .1, 11.6, .12], [.6, .05, 11.9, .6], [1.2, .5, 12, 1.0], [2.5, 1.72, 12, 1.5], [4, 3.12, 11.95, 2.2], [7, 5.95, 11.85, 3.45], [11, 9.75, 11.7, 4.55], [14, 12.6, 11.6, 4.9], [19, 17.2, 11.35, 4.95], [24, 22.0, 10.4, 4.45], [28, 25.6, 8.5, 3.7], [31.5, 28.6, 5.95, 2.85], [34, 30.6, 3.5, 2.1], [35.1, 31.5, 2.35, 1.7], [36, 32.3, 1.8, 1.45], [37, 33.2, 2.15, 1.7], [38, 34.1, 3.05, 2.35], [39, 34.9, 3.9, 3.0]];
const OPEN = [[0, .1, 11.6, .12], [.6, .05, 11.9, .6], [1.2, .5, 12, 1.0], [2.5, 1.72, 12, 1.5], [4, 3.12, 11.95, 2.2], [7, 5.95, 11.85, 3.45], [11, 9.75, 11.7, 4.55], [14, 12.6, 11.6, 4.9], [19, 17.2, 11.55, 5.1], [24, 22.1, 11.55, 5.15], [28, 26.0, 11.55, 5.15], [31.5, 29.4, 11.55, 5.15], [34, 31.9, 11.6, 5.15], [35.1, 33.0, 11.6, 5.15], [36, 33.9, 11.6, 5.2], [37, 34.8, 11.65, 5.25], [38, 35.8, 11.8, 5.4], [39, 36.7, 12.1, 5.7]];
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

/** surface point. u: 0→.5 front (left→right), .5→1 back. open: 0|1. raw: no pleats */
export function surf(u, h, open, raw = false) {
  const [y0, a, b] = sample(open ? OPEN : CLOSED, h), e = mix(2.55, 2.1, sm(18, 33, h));
  const t = angleAt(a, Math.max(b, .02), e, u), c = Math.cos(t), s = Math.sin(t);
  let x = -a * Math.sign(c) * Math.abs(c) ** (2 / e), z = b * Math.sign(s) * Math.abs(s) ** (2 / e), y = y0;
  let nx = -c / a, nz = s / Math.max(b, .25); const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
  if (!raw) {
    const w = 2 * Math.PI * u, px = -Math.cos(w) * 4.3, pz = Math.sin(w) * 4.3; let d = 0;
    const ph = 19 * w + 1.5 * Math.sin(3 * w + .6) + 1.1 * Math.sin(5 * w + 2.1), ph2 = 10 * w + 1.7 * Math.sin(2 * w + 1.2) + .9 * Math.sin(3 * w);
    const pl = (q) => { const v = Math.cos(q); return Math.sign(v) * Math.abs(v) ** .8; };
    // stuffed body: soft lumps from the filling + long diagonal drags
    const body = sm(1, 6, h) * (1 - sm(31, 35.5, h) * (open ? .4 : 1));
    d += body * (.34 * noise(px * .55, h * .13, pz * .55) + .16 * noise(px * 1.25 + 9, h * .26, pz * 1.25) + .05 * noise(px * 3 + 4, h * .7, pz * 3));
    const rid = 1 - Math.abs(noise(px * .9 + h * .05, h * .085 + 3, pz * .9)); d += body * .1 * (rid ** 6);
    // creases where the base folds
    d -= sm(6, 2.6, h) * sm(.4, 1.8, h) * .13 * Math.max(0, pl(ph2 + h * .5));
    const chan = sm(35, 35.4, h) * (1 - sm(36.7, 37.1, h)); d += chan * (open ? .16 : .3);
    if (!open) {
      const near = Math.exp(-Math.pow((h - 36) / 2.2, 2)), below = sm(20, 34.7, h) * (h < 36 ? 1 : 0), above = sm(36.2, 39, h);
      d += .34 * near * pl(ph) + .62 * below * (1 - near) * mix(pl(ph2), pl(ph), sm(28, 35, h)) * sm(19, 30, h);
      d += above * (.95 * pl(ph2 + .5) + .35 * pl(ph)); y += above * (.28 * Math.cos(ph2 + 1) + .18 * noise(px * 1.4, 4, pz * 1.4));
    } else {
      d += sm(24, 36, h) * (.3 * Math.sin(ph2) + .16 * noise(px * 1.1, h * .3, pz * 1.1)) + Math.exp(-Math.pow((h - 36) / .7, 2)) * .13 * pl(ph * 1.6);
      y += sm(31, 39, h) * (.45 * noise(px * .8, 2, pz * .8) - .35 * Math.cos(2 * w) ** 2);
    }
    if (h < 3.2) d *= .25 + .75 * h / 3.2; x += nx * d; z += nz * d; if (h > 1 && h < 4) y = Math.max(.03, y);
  }
  return { x, y, z, nx, nz };
}

export const BED = 31.2, fit = (t) => ({ x: mix(.56, 1, t), y: mix(.76, 1, t), z: mix(.56, 1, t) });   // the bed shrinks with the neck so nothing can cross the cloth
export function pellets(q) {
  let s = 11; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, out = [], r0 = q ? .3 : .37, n = q ? 3000 : 1700, a = 10.5, b = 4.2;
  for (let i = 0; i < n; i++) { const t = R() * 6.2832, d = Math.sqrt(R()), x = Math.cos(t) * d * a, z = Math.sin(t) * d * b, y = BED - R() * 1.5 - .7 * d * d + .35 * Math.sin(x * .9) * Math.cos(z * 1.3), r = r0 * (.82 + R() * .36); out.push({ x, y, z, r, k: R() }); } return out;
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
  const us = (i) => i / U, pc = state(U, V, 0, us), po = state(U, V, 1, us), nc = normals(pc, idx, U, V), no = normals(po, idx, U, V);
  // front and back share vertices positions but carry their own print → two index ranges, uv.x doubled
  const uv = new Float32Array((U + 1) * (V + 1) * 2); let k = 0; for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) { uv[k++] = us(i) * 2; uv[k++] = j / V; }
  const front = [], back = []; for (let t = 0; t < idx.length; t += 6) ((t / 6) % U < U / 2 ? front : back).push(...idx.slice(t, t + 6));
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pc, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nc, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex([...front, ...back]); geo.addGroup(0, front.length, 0); geo.addGroup(front.length, back.length, 1);
  geo.morphAttributes.position = [new THREE.BufferAttribute(po, 3)]; geo.morphAttributes.normal = [new THREE.BufferAttribute(no, 3)]; geo.computeBoundingSphere(); geo.boundingSphere.radius *= 1.3;
  const cloth = (map) => new THREE.MeshPhysicalMaterial({ map, normalMap: tex.linen, normalScale: new THREE.Vector2(.55, .55), roughness: .93, sheen: .35, sheenRoughness: .7, sheenColor: new THREE.Color('#fff1da'), side: THREE.FrontSide });
  const mats = [cloth(tex.front), cloth(tex.back)], m = new THREE.Mesh(geo, mats); m.castShadow = m.receiveShadow = true; group.add(m);
  const inner = new THREE.MeshStandardMaterial({ map: tex.cloth, normalMap: tex.linen, normalScale: new THREE.Vector2(.4, .4), roughness: 1, color: '#d9c6a8', side: THREE.BackSide });
  const mi = new THREE.Mesh(geo, inner); mi.receiveShadow = true; group.add(mi);

  // ---- cords: a ring in the casing and a doubled strand with a knot on each side
  const rope = new THREE.MeshStandardMaterial({ map: tex.rope, normalMap: tex.ropeN, normalScale: new THREE.Vector2(1.2, 1.2), roughness: .9, color: '#fff6e6' });
  const tube = (A, B, r, closed, seg) => { const mk = (pts) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed, 'centripetal'), seg, r, 9, closed), a = mk(A), b = mk(B); a.morphAttributes.position = [b.attributes.position]; a.morphAttributes.normal = [b.attributes.normal]; const L = new THREE.CatmullRomCurve3(A, closed).getLength(), w = a.attributes.uv; for (let i = 0; i < w.count; i++) w.setX(i, w.getX(i) * L / 1.3); const o = new THREE.Mesh(a, rope); o.castShadow = o.receiveShadow = true; group.add(o); morph.push(o); return o; };
  const morph = [m, mi], V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const on = (u, h, open, off) => { const s = surf(u, h, open, false); return V3(s.x + s.nx * off, s.y, s.z + s.nz * off); };
  const knots = [];
  for (const side of [0, 1]) {
    const U0 = side ? .5 : 0, dir = side ? -1 : 1, X = side ? 1 : -1, ends = [];
    for (const k of [0, 1]) {
      const path = (open) => {
        const s = surf(U0, 36, open, true), o = open ? .2 : .36, j = k ? .34 : 0, p = [V3(s.x - X * .25, s.y + (k ? -.16 : .16), k ? .16 : -.16), V3(s.x + X * (o + .25), s.y + (k ? -.2 : .12), k ? .28 : -.04), V3(s.x + X * (o + .72), s.y - .75 - j * .4, .45 + j * .8)];
        const route = open ? [[.012, 34.0, .5], [.018, 32.2, .4], [.024, 30.4, .4], [.028, 28.8, .42], [.03, 27.6, .5]] : [[.034, 33.0, .62], [.05, 29.8, .42], [.055, 26.6, .4], [.057, 23.6, .42], [.057, 21.8, .5]];
        for (const [du, h, off] of route) { const q = on(U0 + dir * (du + (k ? .0105 : -.0105) * sm(33.6, 30.5, h) * sm(open ? 27.4 : 21.4, open ? 29.5 : 25, h)), h, open, off); p.push(q); } return p;
      };
      const A = path(0), B = path(1); tube(A, B, .2, false, 110); ends.push([A.at(-1), B.at(-1)]);
    }
    const g = new THREE.Group(), kn = new THREE.Mesh(new THREE.TorusKnotGeometry(.33, .2, 110, 10, 2, 3), rope); kn.scale.set(1, 1.15, .95); kn.castShadow = kn.receiveShadow = true; g.add(kn);
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = .05 + .02 * (i % 5), q = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V3(Math.cos(a) * r, -.35, Math.sin(a) * r), V3(Math.cos(a) * .16, -.8, Math.sin(a) * .13), V3(Math.cos(a) * .34, -1.3 - .06 * (i % 4), Math.sin(a) * .16)), 6, .034, 5), rope); q.castShadow = true; g.add(q); }
    group.add(g); knots.push({ g, a: ends[0][0], b: ends[0][1] });
  }
  // ---- foam pellets: the calendar sits buried in them and comes up through the bed
  const pel = pellets(q), bed = new THREE.Group(), geoP = new THREE.IcosahedronGeometry(1, q ? 2 : 1), matP = new THREE.MeshStandardMaterial({ color: '#fff', roughness: .85 }), M = new THREE.Matrix4(), cc = new THREE.Color();
  const inst = (list) => { const o = new THREE.InstancedMesh(geoP, matP, list.length); list.forEach((p, i) => { M.makeScale(p.r, p.r, p.r).setPosition(p.x, p.y, p.z); o.setMatrixAt(i, M); o.setColorAt(i, cc.setHSL(.1, .32, .9 + p.k * .07)); }); o.receiveShadow = true; o.frustumCulled = false; bed.add(o); return o; };
  inst(pel); group.add(bed);

  const set = (t) => { for (const o of morph) o.morphTargetInfluences[0] = t; for (const k of knots) k.g.position.lerpVectors(k.a, k.b, t).add(V3(0, -.25, .02)); bed.visible = t > .04; const f = fit(t); bed.scale.set(f.x, f.y, f.z); };
  for (const o of morph) o.updateMorphTargets(); set(0);
  return { group, set };
}
