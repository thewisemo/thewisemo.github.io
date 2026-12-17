import * as THREE from 'three';
import { unzlibSync } from 'three/addons/libs/fflate.module.js';

// The bag is not modelled by hand: sim/cloth.c drops a 20 x 28 cm linen bag over the calendar, pulls the cord,
// lifts the calendar out and lays the empty bag down. tex/cloth.bin holds those frames; this file plays them back.
export const BAG = { w: 20, h: 28 };

export function readCloth(buf) {
  const H = new Uint16Array(buf.slice(0, 12)), [F, open, NV, NU, M] = H, N = NV * NU + 4 * M, raw = unzlibSync(new Uint8Array(buf, 12)), T = raw.length / 2, f = new Float32Array(F * N * 3), prev = new Int32Array(N * 3);
  let k = 0; for (let t = 0; t < F; t++) for (let c = 0; c < 3; c++) { let d = 0; for (let i = 0; i < N; i++, k++) { const u = raw[k] | raw[k + T] << 8; d += (u >> 1) ^ -(u & 1); const q = prev[c * N + i] += (d << 16) >> 16; f[(t * N + i) * 3 + c] = q / 500; } }
  return { F, open, NV, NU, M, N, f };
}

export function buildBag(tex, sim, q) {
  const { F, NV, NU, M, N, f } = sim, group = new THREE.Group(), X = 2, U = NU * X, V = (NV - 1) * X, W = U + 1, cur = new Float32Array(N * 3), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const pos = new Float32Array(W * (V + 1) * 3), nor = new Float32Array(pos.length), uv = new Float32Array(W * (V + 1) * 2), front = [], back = [];
  for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) { const k = (j * W + i) * 2; uv[k] = i / U * 2; uv[k + 1] = j / V; if (j < V && i < U) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; (i < U / 2 ? front : back).push(a, b, d, a, d, c); } }
  const geo = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(pos, 3), na = new THREE.BufferAttribute(nor, 3); pa.usage = na.usage = THREE.DynamicDrawUsage;
  geo.setAttribute('position', pa); geo.setAttribute('normal', na); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex([...front, ...back]); geo.addGroup(0, front.length, 0); geo.addGroup(front.length, back.length, 1);
  const cloth = (map) => new THREE.MeshPhysicalMaterial({ map, normalMap: tex.linen, normalScale: new THREE.Vector2(.55, .55), roughness: .93, sheen: .14, sheenRoughness: .7, sheenColor: new THREE.Color('#fff1da'), side: THREE.FrontSide });
  const m = new THREE.Mesh(geo, [cloth(tex.front), cloth(tex.back)]); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; group.add(m);
  const mi = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex.cloth, normalMap: tex.linen, normalScale: new THREE.Vector2(.4, .4), roughness: 1, color: '#d9c6a8', side: THREE.BackSide })); mi.receiveShadow = true; mi.frustumCulled = false; group.add(mi);

  // ---- the cord ends: four simulated strands, two meeting in a knot on each side
  const rope = new THREE.MeshStandardMaterial({ map: tex.rope, normalMap: tex.ropeN, normalScale: new THREE.Vector2(1.2, 1.2), roughness: .9, color: '#fff6e6' }), RS = 60, RR = 9, R = .15;
  const ropes = [0, 1, 2, 3].map(() => { const g = new THREE.BufferGeometry(), n = (RS + 1) * (RR + 1), idx = []; for (const [a, s] of [['position', 3], ['normal', 3], ['uv', 2]]) { const b = new THREE.BufferAttribute(new Float32Array(n * s), s); b.usage = THREE.DynamicDrawUsage; g.setAttribute(a, b); } for (let j = 0; j < RS; j++) for (let i = 0; i < RR; i++) { const a = j * (RR + 1) + i, b = a + 1, c = a + RR + 1, d = c + 1; idx.push(a, b, c, b, d, c); } g.setIndex(idx); const o = new THREE.Mesh(g, rope); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; group.add(o); return g; });
  const knots = [0, 1].map(() => { const g = new THREE.Group(), kn = new THREE.Mesh(new THREE.TorusKnotGeometry(.23, .145, 110, 10, 2, 3), rope); kn.scale.set(1, 1.15, .95); kn.castShadow = kn.receiveShadow = true; g.add(kn); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = .04 + .016 * (i % 5), o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V3(Math.cos(a) * r, -.27, Math.sin(a) * r), V3(Math.cos(a) * .12, -.6, Math.sin(a) * .1), V3(Math.cos(a) * .22, -.95 - .05 * (i % 4), Math.sin(a) * .12)), 6, .028, 5), rope); o.castShadow = true; g.add(o); } group.add(g); return g; });

  const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), row = new Float32Array((NV) * W * 3), dn = V3(0, -1, 0), v = V3(), P = [], tmp = V3(), B = V3(), Nn = V3(), Tt = V3();
  let last = -1;
  function show(t) {
    t = Math.min(F - 1, Math.max(0, t)); if (Math.abs(t - last) < 1e-4) return; last = t;
    const i1 = Math.min(F - 2, Math.floor(t)), k = t - i1, n3 = N * 3, o0 = Math.max(0, i1 - 1) * n3, o1 = i1 * n3, o2 = o1 + n3, o3 = Math.min(F - 1, i1 + 2) * n3;
    if (k === 0) for (let i = 0; i < n3; i++) cur[i] = f[o1 + i]; else if (i1 + 1 === sim.open || i1 === sim.open) for (let i = 0; i < n3; i++) cur[i] = f[o1 + i] + (f[o2 + i] - f[o1 + i]) * k; else for (let i = 0; i < n3; i++) cur[i] = cr(f[o0 + i], f[o1 + i], f[o2 + i], f[o3 + i], k);
    // twice the simulated resolution, smooth both ways
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = (j * NU + i) * 3, l = (j * NU + (i + NU - 1) % NU) * 3, b = (j * NU + (i + 1) % NU) * 3, c = (j * NU + (i + 2) % NU) * 3, o = (j * W + i * 2) * 3; for (let x = 0; x < 3; x++) { row[o + x] = cur[a + x]; row[o + 3 + x] = (9 * (cur[a + x] + cur[b + x]) - cur[l + x] - cur[c + x]) / 16; } }
    for (let j = 0; j < NV; j++) for (let x = 0; x < 3; x++) row[(j * W + U) * 3 + x] = row[j * W * 3 + x];
    const w3 = W * 3; for (let j = 0; j < NV; j++) { const a = j * w3, o = j * 2 * w3; for (let i = 0; i < w3; i++) pos[o + i] = row[a + i]; if (j < NV - 1) { const l = Math.max(0, j - 1) * w3, b = a + w3, c = Math.min(NV - 1, j + 2) * w3; for (let i = 0; i < w3; i++) pos[o + w3 + i] = (9 * (row[a + i] + row[b + i]) - row[l + i] - row[c + i]) / 16; } }
    for (let j = 0; j <= V; j++) { const t0 = Math.min(V, j + 1) * w3, b0 = Math.max(0, j - 1) * w3, r0 = j * w3; for (let i = 0; i <= U; i++) { const r = r0 + (i === U ? 1 : i + 1) * 3, l = r0 + (i === 0 ? U - 1 : i - 1) * 3, T = t0 + i * 3, b = b0 + i * 3, ax = pos[r] - pos[l], ay = pos[r + 1] - pos[l + 1], az = pos[r + 2] - pos[l + 2], bx = pos[T] - pos[b], by = pos[T + 1] - pos[b + 1], bz = pos[T + 2] - pos[b + 2]; const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, L = 1 / (Math.sqrt(x * x + y * y + z * z) + 1e-9), o = r0 + i * 3; nor[o] = x * L; nor[o + 1] = y * L; nor[o + 2] = z * L; } }
    pa.needsUpdate = na.needsUpdate = true;
    for (let s = 0; s < 4; s++) {
      const b0 = (NV * NU + s * M) * 3, g = ropes[s], p = g.attributes.position.array, n = g.attributes.normal.array, uvr = g.attributes.uv.array; let len = 0;
      const at = (u, out) => { const e = u * (M - 1), i = Math.min(M - 2, Math.floor(e)), h = e - i, a = b0 + Math.max(0, i - 1) * 3, b = b0 + i * 3, c = b + 3, d = b0 + Math.min(M - 1, i + 2) * 3; return out.set(cr(cur[a], cur[b], cur[c], cur[d], h), cr(cur[a + 1], cur[b + 1], cur[c + 1], cur[d + 1], h), cr(cur[a + 2], cur[b + 2], cur[c + 2], cur[d + 2], h)); };
      for (let j = 0; j <= RS; j++) P[j] = at(j / RS, P[j] || V3()); Nn.set(0, 0, 1);
      for (let j = 0; j <= RS; j++) { Tt.subVectors(P[Math.min(RS, j + 1)], P[Math.max(0, j - 1)]).normalize(); Nn.addScaledVector(Tt, -Nn.dot(Tt)); if (Nn.lengthSq() < 1e-6) Nn.set(1, 0, 0).addScaledVector(Tt, -Tt.x); Nn.normalize(); B.crossVectors(Tt, Nn); if (j) len += tmp.subVectors(P[j], P[j - 1]).length(); for (let i = 0; i <= RR; i++) { const a = i / RR * Math.PI * 2, c = Math.cos(a), d = Math.sin(a), o = (j * (RR + 1) + i) * 3; for (const [x, e] of [[0, 'x'], [1, 'y'], [2, 'z']]) { n[o + x] = Nn[e] * c + B[e] * d; p[o + x] = P[j][e] + n[o + x] * R; } uvr[o / 3 * 2] = -len / 1.05; uvr[o / 3 * 2 + 1] = i / RR; } }
      for (const a of ['position', 'normal', 'uv']) g.attributes[a].needsUpdate = true;
      if (s & 1) { const g2 = knots[s >> 1]; v.subVectors(P[RS], P[RS - 8]).normalize(); g2.position.copy(P[RS]).addScaledVector(v, .12); g2.quaternion.setFromUnitVectors(dn, v); const low = Math.max(0, .3 - g2.position.y); g2.position.y += low; }
    }
  }
  /** open: 0 tied → 1 mouth open. out: 0 calendar inside → 1 bag empty, laid on the table */
  const set = (open, out) => show(out > 0 ? sim.open + out * (F - 1 - sim.open) : open * sim.open); set(0, 0);
  return { group, set };
}
