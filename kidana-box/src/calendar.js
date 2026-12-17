// Desk calendar: acrylic plate 12.9 wide, 17.2 clear of a 13.4×4×3 light-wood base (measured on the sample), 13 leaves 12×16 on two gold rings.
import * as THREE from 'three';
export const LEAVES = 13, MONTHS = ['الغلاف', 'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const RX = 4, HOLE = 1.2, RING = { y: 19.85, r: 1.5 }, W = 12, H = 16, SEG = 26;
function rounded(w, h, r) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
export function buildCalendar(tex) {
  const g = new THREE.Group();
  const side = new THREE.MeshStandardMaterial({ map: tex.wood, roughness: .6 }), W0 = 13.4, H0 = 3, D0 = 4, R0 = .32;
  // base: hand-rounded block, logo on one side, the title on the other
  const bs = new THREE.ExtrudeGeometry(rounded(W0 - .5, H0 - .5, .12), { depth: D0 - .5, bevelSize: .25, bevelThickness: .25, bevelSegments: 6, steps: 1, curveSegments: 6 }); bs.translate(0, H0 / 2, -(D0 - .5) / 2);
  const bp = bs.attributes.position, bn = bs.attributes.normal, bu = bs.attributes.uv; for (let i = 0; i < bp.count; i++) { const ny = Math.abs(bn.getY(i)); bu.setXY(i, bp.getX(i) / 14.8 + .5, ny > .7 ? bp.getZ(i) / 4.4 + .5 : bp.getY(i) / 4 + .1); }
  const base = new THREE.Mesh(bs, side); base.castShadow = base.receiveShadow = true; g.add(base);
  for (const [map, w, h, s] of [[tex.logo, 12, 12 * 182 / 1058, 1], [tex.title, 10, 10 * tex.title.image.height / tex.title.image.width, -1]]) { const d = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: .45, polygonOffset: true, polygonOffsetFactor: -2 })); d.position.set(0, H0 / 2, s * (D0 / 2 + .004)); if (s < 0) d.rotation.y = Math.PI; d.receiveShadow = true; g.add(d); }
  const slot = new THREE.Mesh(new THREE.PlaneGeometry(12.94, .56), new THREE.MeshBasicMaterial({ color: '#4d3a26' })); slot.rotation.x = -Math.PI / 2; slot.position.set(0, 3.004, 0); g.add(slot);
  // acrylic
  const sh = rounded(12.9, 18.2, .5); for (const x of [-RX, RX]) { const h = new THREE.Path(); h.absarc(x, 9.1 - 1.5, .55, 0, Math.PI * 2, true); sh.holes.push(h); }
  const ag = new THREE.ExtrudeGeometry(sh, { depth: .44, bevelSize: .03, bevelThickness: .03, bevelSegments: 2, curveSegments: 20 }); ag.translate(0, 2 + 9.1, -.22);
  const glass = new THREE.MeshPhysicalMaterial({ color: '#eef6f6', roughness: .03, transparent: true, opacity: .13, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.5, depthWrite: false }), edge = new THREE.MeshPhysicalMaterial({ color: '#d7ebea', roughness: .08, transparent: true, opacity: .5, clearcoat: 1, envMapIntensity: 1.8, depthWrite: false });
  const ac = new THREE.Mesh(ag, [glass, edge]); ac.renderOrder = 2; g.add(ac);
  // rings
  const gold = new THREE.MeshStandardMaterial({ color: '#e2b566', metalness: 1, roughness: .17, envMapIntensity: 1.25 });
  for (const x of [-RX, RX]) { const r = new THREE.Mesh(new THREE.TorusGeometry(RING.r, .17, 18, 72), gold); r.rotation.y = Math.PI / 2 + (x < 0 ? .1 : -.1); r.position.set(x, RING.y, 0); r.castShadow = true; g.add(r); }
  // leaves
  const leaves = [];
  for (let i = 0; i < LEAVES; i++) {
    const lg = new THREE.Group(), mk = (back) => {
      const geo = new THREE.PlaneGeometry(W, H, 8, SEG); if (back) { const ix = geo.index.array; for (let k = 0; k < ix.length; k += 3) { const t = ix[k]; ix[k] = ix[k + 1]; ix[k + 1] = t; } const u = geo.attributes.uv; for (let k = 0; k < u.count; k++) u.setX(k, 1 - u.getX(k)); }
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#fcf5ed', roughness: .78, alphaMap: tex.holes, alphaTest: .5 })); m.castShadow = !back; m.receiveShadow = true; m.userData.leaf = i; lg.add(m); return m;
    }; const f = mk(false), b = mk(true); g.add(lg); leaves.push({ g: lg, f, b, th: -1, tgt: 0, i });
  }
  const A0 = .03, A1 = Math.PI * 2 - .03;                                   // resting angles: leaning on the base, front and back
  function pose(L, p, depthF, depthB) {                                         // p: 0 front → 1 back
    const e = p, th = A0 + (A1 - A0) * e, fl = Math.sin(Math.PI * e);
    // the hole slides along the ring from its front-bottom to its back-bottom
    const ra = .3 + (2 * Math.PI - .6) * e, off = (1 - e) * depthF - e * depthB;
    const hy = RING.y - Math.cos(ra) * RING.r - .2 * Math.cos(th), hz = Math.sin(ra) * RING.r + off + .2 * Math.sin(th);
    const bend = fl * .62 * Math.cos(Math.PI * e * .9) + .04, P = [], N = [], ds = H / SEG;
    const a = (l) => th - bend * Math.max(0, l) / H + (e > .5 ? 1 : 0) * 0;    // direction angle from "down" toward +z
    let y = hy, z = hz; { const t = a(0); y += Math.cos(t) * HOLE; z -= Math.sin(t) * HOLE; }
    for (let j = 0; j <= SEG; j++) { const l = j * ds - HOLE, t = a(l); P.push([y, z]); N.push([Math.sin(t), Math.cos(t)]); const tm = a(l + ds / 2); y -= Math.cos(tm) * ds; z += Math.sin(tm) * ds; }
    for (const [m, s] of [[L.f, 1], [L.b, -1]]) { const p3 = m.geometry.attributes.position, n3 = m.geometry.attributes.normal, o = s * .008; for (let j = 0; j <= SEG; j++) for (let i = 0; i <= 8; i++) { const k = j * 9 + i; p3.setXYZ(k, (i / 8 - .5) * W, P[j][0] + N[j][0] * o, P[j][1] + N[j][1] * o); n3.setXYZ(k, 0, N[j][0] * s, N[j][1] * s); } p3.needsUpdate = n3.needsUpdate = true; }
  }
  leaves.forEach((l) => { l.f.frustumCulled = l.b.frustumCulled = false; });
  const layout = (L, p) => { if (Math.abs(p - L.th) < 1e-5) return false; L.th = p; pose(L, p, (LEAVES - 1 - L.i) * .035, L.i * .035); return true; };
  leaves.forEach((l) => layout(l, 0));
  return { group: g, leaves, layout };
}
