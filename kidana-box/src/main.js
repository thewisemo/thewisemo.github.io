import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildBag, readCloth } from './bag.js';
import { buildCalendar, LEAVES, MONTHS } from './calendar.js';

const $ = (s) => document.querySelector(s), root = document.documentElement, stage = $('#stage');
const mobile = matchMedia('(pointer:coarse)').matches || innerWidth < 720, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: location.hash === '#shot' }); } catch (e) { stage.classList.add('nogl'); throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 2 : 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = .88;

const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 1, 400), BG = new THREE.Color('#3a241b'); scene.background = BG; scene.fog = new THREE.Fog(BG, 140, 290);
const ctl = new OrbitControls(cam, renderer.domElement); Object.assign(ctl, { enableDamping: true, dampingFactor: .07, enablePan: false, minPolarAngle: .55, maxPolarAngle: 1.52, minDistance: 26, maxDistance: 190, rotateSpeed: mobile ? .75 : .6, zoomSpeed: .7 });

// ---------------------------------------------------------------- light: a small softbox studio baked to an environment map
{
  const s = new THREE.Scene(); s.background = new THREE.Color('#1d120d'); const box = (w, h, x, y, z, c, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  box(16, 12, -14, 14, 10, '#fff3e2', 6); box(5, 18, 17, 8, 6, '#ffe2c0', 4.2); box(20, 6, 0, 18, -10, '#fff0de', 3.4); box(3, 16, -18, 6, -8, '#ffd9b0', 4); box(44, 44, 0, -16, 0, '#4a2f24', .9);
  const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromScene(s, .035, .1, 100).texture; scene.environmentIntensity = .86;
}
const key = new THREE.DirectionalLight('#fffaf3', 2.9); key.position.set(-26, 46, 34); key.castShadow = true; key.shadow.mapSize.setScalar(mobile ? 1536 : 2048); Object.assign(key.shadow.camera, { left: -44, right: 44, top: 50, bottom: -30, near: 5, far: 150 }); key.shadow.radius = 4; key.shadow.bias = -.0006; key.shadow.normalBias = .07; scene.add(key);
scene.add(new THREE.HemisphereLight('#fffaf2', '#b08f74', .55));
const fill = new THREE.DirectionalLight('#fff6ea', .5); scene.add(fill);
const rim = new THREE.DirectionalLight('#ffcf9a', 1.0); rim.position.set(30, 22, -34); scene.add(rim);

// table: satin umber, light pool in the middle, dissolving into the backdrop
{
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'), g = x.createRadialGradient(512, 512, 0, 512, 512, 512); g.addColorStop(0, '#553a30'); g.addColorStop(.22, '#472f26'); g.addColorStop(.5, '#35221a'); g.addColorStop(1, '#271812'); x.fillStyle = g; x.fillRect(0, 0, 1024, 1024);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const f = new THREE.Mesh(new THREE.CircleGeometry(230, 64), new THREE.MeshStandardMaterial({ map: t, roughness: .62, metalness: 0, envMapIntensity: .55 })); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; scene.add(f);
}
const contact = (w, d, o) => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.filter = 'blur(20px)'; x.fillStyle = '#000'; x.beginPath(); x.roundRect(58, 58, 140, 140, 30); x.fill(); if (!('filter' in x)) { const g = x.createRadialGradient(128, 128, 30, 128, 128, 120); g.addColorStop(0, '#000'); g.addColorStop(1, '#0000'); x.clearRect(0, 0, 256, 256); x.fillStyle = g; x.fillRect(0, 0, 256, 256); } const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.83, d * 1.83), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: o, depthWrite: false, color: '#1a0c06' })); m.rotation.x = -Math.PI / 2; m.position.y = .015; return m; };

// ---------------------------------------------------------------- textures
const tl = new THREE.TextureLoader(), aniso = renderer.capabilities.getMaxAnisotropy(); let done = 0, need = 0;
const T = (u, srgb = true, rep) => new Promise((r) => { need++; tl.load('tex/' + u + '?v=13', (t) => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } done++; $('#bar').style.transform = `scaleX(${done / need})`; r(t); }, undefined, () => { done++; r(null); }); });
function ropeTex() { // two-ply braid, drawn once
  const W = 128, H = 64, c = document.createElement('canvas'), n = document.createElement('canvas'); c.width = n.width = W; c.height = n.height = H; const x = c.getContext('2d'), y = n.getContext('2d'), a = x.createImageData(W, H), b = y.createImageData(W, H), h = (i, j) => { const u = i / W, v = j / H, p = Math.abs(Math.sin(Math.PI * (4 * u + 2 * v))), q = Math.abs(Math.sin(Math.PI * (4 * u - 2 * v))); return Math.max(p * (Math.floor(4 * u - 2 * v) & 1 ? 1 : .7), q * (Math.floor(4 * u + 2 * v) & 1 ? .7 : 1)); };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = (j * W + i) * 4, v = h(i, j), dx = h(i + 1, j) - h(i - 1, j), dy = h(i, j + 1) - h(i, j - 1), s = .62 + .38 * v; a.data.set([240 * s, 224 * s, 194 * s, 255], k); b.data.set([128 - dx * 150, 128 + dy * 150, 235, 255], k); }
  x.putImageData(a, 0, 0); y.putImageData(b, 0, 0); return [c, n].map((q, i) => { const t = new THREE.CanvasTexture(q); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (!i) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; });
}
function holes() { const c = document.createElement('canvas'); c.width = 768; c.height = 1024; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 768, 1024); x.fillStyle = '#000'; for (const s of [-1, 1]) { x.beginPath(); x.arc(384 + s * 4 * 64, 1.2 * 64, 24, 0, 7); x.fill(); } const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; }

// ---------------------------------------------------------------- app
let bag, cal, calShadow, bagShadow, flatShadow;
const S = { open: 0, out: 0, flip: 0, busy: false, dims: false }, pad = (i) => 'p' + String(i).padStart(2, '0') + '.webp';
const ease = (t) => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const anims = new Set(), tween = (ms, f, e = ease) => new Promise((r) => { const a = { t: 0, ms: calm ? Math.min(ms, 250) : ms, f, e, r }; anims.add(a); });
const soft = (t) => t * t * (3 - 2 * t), portrait = () => innerWidth / innerHeight < .85;
const spots = () => portrait() ? { bag: [.6, 17.5, -.07], cal: [-.4, -15.2, .05], T: [0, 4, -.4], D: 116, az: 0, el: .74, T0: [0, 10.2, 0], D0: 88 } : { bag: [9, 12.6, -.2], cal: [-9.8, 1.2, .2], T: [0, 6.2, 0], D: 74, az: 0, el: .6, T0: [0, 12.1, 0], D0: 63 };
function fit(d) { const a = cam.aspect, need = portrait() ? 0.5 : 1.25; return d * Math.max(1, need / a); }
function camTo(target, dist, az, el, ms = 1500) {
  const t0 = ctl.target.clone(), s0 = new THREE.Spherical().setFromVector3(cam.position.clone().sub(ctl.target)), t1 = new THREE.Vector3(...target); let dz = az - s0.theta; dz = Math.atan2(Math.sin(dz), Math.cos(dz)); const s = new THREE.Spherical();
  return tween(ms, (k) => { ctl.target.lerpVectors(t0, t1, k); s.set(lerp(s0.radius, dist, k), lerp(s0.phi, Math.PI / 2 - el, k), s0.theta + dz * k); cam.position.setFromSpherical(s).add(ctl.target); });
}
// ---- the calendar's way out: straight up, over the mouth, down on the table
function place() {
  const p = spots(), o = S.out, up = ease(clamp(o / .4)), over = ease(clamp((o - .34) / .4)), down = ease(clamp((o - .58) / .42)), lay = ease(clamp((o - .42) / .42));
  // nothing inside to hold it up any more: the cloth folds back and settles flat, print side up
  const bx = lerp(0, p.bag[0], over), bz = lerp(0, p.bag[1], over); bag.group.position.set(bx, 0, bz); bag.group.rotation.set(0, p.bag[2] * over, 0); bag.set(S.open, o);
  bagShadow.position.set(bx, .015, bz); bagShadow.material.opacity = .8 * clamp(1 - lay * 2.5); const c = Math.cos(p.bag[2]), s = Math.sin(p.bag[2]); flatShadow.position.set(bx - s * 14, .012, bz - c * 14); flatShadow.rotation.z = p.bag[2]; flatShadow.material.opacity = .62 * clamp(lay * 4 - 3);
  const top = 28.62, y = lerp(lerp(.22, top, up), 0, down); cal.group.position.set(lerp(0, p.cal[0], over), y, lerp(0, p.cal[1], over)); cal.group.rotation.set(0, lerp(0, p.cal[2], over), 0);
  cal.group.visible = S.open > .02 || o > 0; calShadow.position.set(cal.group.position.x, .02, cal.group.position.z); calShadow.rotation.z = cal.group.rotation.y; calShadow.material.opacity = .75 * clamp(1 - y / 7) * (o > .5 ? 1 : 0);
}
const flips = cal => cal.leaves.forEach((l) => cal.layout(l, clamp(S.flip - l.i)));

async function openBag() {
  if (S.busy) return; S.busy = true; ui(); const p = spots();
  camTo([0, 13.5, 0], fit(p.D0 * 1.1), .1, .5, 1400); await tween(1700, (k) => { S.open = k; place(); }, soft);
  camTo([0, 22, 0], fit(p.D0) * 1.5, .04, .3, 1350).then(() => camTo(p.T, fit(p.D), p.az, p.el, 2100)); await tween(3900, (k) => { S.out = k; place(); }, (t) => t);
  stage.classList.add('out'); S.busy = false; ui();
}
async function closeBag() {
  if (S.busy) return; S.busy = true; ui(); const p = spots(), f0 = S.flip;
  stage.classList.remove('out'); near = rear = false; want = 0; $('#turn b').textContent = 'الضهر';
  if (f0 > 0) { camTo(p.T, fit(p.D), p.az, p.el, 700); await tween(300 + 70 * f0, (k) => { S.flip = f0 * (1 - k); flips(cal); }); }
  camTo([0, 22, 0], fit(p.D0) * 1.5, .04, .34, 1700); await tween(3200, (k) => { S.out = 1 - k; place(); }, (t) => t); camTo(p.T0, fit(p.D0), -.3, .13, 1400); await tween(1900, (k) => { S.open = 1 - k; place(); }, soft); S.busy = false; ui();
}
let want = 0, run = false, near = false, rear = false;
const view = () => { const p = spots(), q = p.cal; return S.out < .5 ? [p.T0, fit(p.D0)] : near ? [portrait() ? [q[0], 7.6, q[1]] : [q[0] * .9, 11.4, q[1]], portrait() ? fit(76) : fit(57)] : [p.T, fit(p.D)]; };
function look(n) { if (n === near || S.busy || S.out < .5) return; near = n; camTo(...view(), rear ? Math.PI : n ? (portrait() ? .06 : .16) : 0, n ? .14 : spots().el, 1300); }
async function flipTo(n) { want = clamp(n, 0, LEAVES - 1); look(want > 0); ui(); if (run) return; run = true; while (Math.round(S.flip) !== want) { const a = Math.round(S.flip), b = a + Math.sign(want - a); await tween(Math.abs(want - a) > 2 ? 330 : 950, (k) => { S.flip = lerp(a, b, k); flips(cal); }, (t) => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2); S.flip = b; } run = false; }

function ui() {
  const out = S.out > .5; $('#main b').textContent = out ? 'رجّعه الكيس' : 'افتح الكيس'; $('#main').disabled = S.busy; $('#nav').inert = !out || S.busy; $('#name').textContent = MONTHS[want]; $('#count').textContent = want ? `${want} / 12` : '2027'; $('#prev').disabled = want === 0; $('#next').disabled = want === LEAVES - 1; $('#dimb').setAttribute('aria-pressed', S.dims);
  
}
$('#main').onclick = () => S.out > .5 ? closeBag() : openBag(); $('#next').onclick = () => flipTo(want + 1); $('#prev').onclick = () => flipTo(want - 1);
const turn = () => { if (S.busy) return; const th = new THREE.Spherical().setFromVector3(cam.position.clone().sub(ctl.target)).theta; rear = Math.cos(th) > 0; camTo(...view(), rear ? Math.PI : 0, near ? .14 : spots().el, 1700); $('#turn b').textContent = rear ? 'الوش' : 'الضهر'; }; $('#turn').onclick = turn;
$('#dimb').onclick = () => { S.dims = !S.dims; ui(); };
addEventListener('keydown', (e) => { if (S.out > .5 && e.key === 'ArrowLeft') flipTo(want + 1); if (S.out > .5 && e.key === 'ArrowRight') flipTo(want - 1); if (e.key === 'Escape') stage.classList.remove('fsx'); });
$('#fs').onclick = () => { if (document.fullscreenElement) return document.exitFullscreen(); if (stage.classList.contains('fsx')) return stage.classList.remove('fsx'); const fb = () => stage.classList.add('fsx'); stage.requestFullscreen ? stage.requestFullscreen().catch(fb) : fb(); };

// tap the calendar to turn a page, tap the bag to open or close it
const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(); let dn = null; const cv = renderer.domElement;
cv.addEventListener('pointerdown', (e) => { dn = [e.clientX, e.clientY, performance.now()]; stage.classList.add('touched'); });
cv.addEventListener('pointerup', (e) => {
  if (!dn || Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) > 7 || performance.now() - dn[2] > 450 || S.busy) return; const r = cv.getBoundingClientRect(); v2.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(v2, cam);
  const hc = S.out > .5 && ray.intersectObjects(cal.leaves.flatMap((l) => [l.f, l.b]), false)[0], box = S.out > .5 ? new THREE.Box3(new THREE.Vector3(-9.8, 0, -27.5), new THREE.Vector3(9.8, 1.2, .3)) : new THREE.Box3(new THREE.Vector3(-8.5, 0, -3), new THREE.Vector3(8.5, 25.5, 3)), inv = bag.group.matrixWorld.clone().invert(), hb = ray.ray.clone().applyMatrix4(inv).intersectBox(box, new THREE.Vector3());
  if (hc) { const back = ray.ray.direction.dot(new THREE.Vector3(0, 0, 1).applyQuaternion(cal.group.quaternion)) > 0; flipTo(want + (back ? -1 : 1)); } else if (near) look(false); else if (hb) S.out > .5 ? closeBag() : openBag();
});

// ---------------------------------------------------------------- dimensions: thin lines projected to SVG
const D = { bag: [[[-11, 0, .6], [-11, 24.2, .6], 'القماش 28'], [[-10, -.9, 1], [10, -.9, 1], 'القماش 20']], flat: [[[-11.4, .5, 0], [-11.4, .5, -27.6], 'الكيس 28'], [[-10, .5, 1.2], [10, .5, 1.2], 'الكيس 20']], cal: [[[-6.7, -.2, 2.8], [6.7, -.2, 2.8], '13.4'], [[7.6, 0, 2], [7.6, 3, 2], '3'], [[7.6, 3, 2], [7.6, 20.2, .3], '17.2'], [[-7, 3.35, 1], [-7, 19.35, 1], '16'], [[-6, 22, .3], [6, 22, .3], '12']] };
const svg = $('#dims'), dl = []; for (const [w, l] of Object.entries(D)) for (const [a, b, t] of l) { const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.innerHTML = '<line/><line/><line/><text dy=".35em"></text>'; g.lastChild.textContent = t; svg.append(g); dl.push({ w, a: new THREE.Vector3(...a), b: new THREE.Vector3(...b), g }); }
const va = new THREE.Vector3(), vb = new THREE.Vector3();
function dims(W, H) {
  svg.style.opacity = S.dims ? 1 : 0; if (!S.dims) return;
  for (const d of dl) { const grp = d.w !== 'cal' ? bag.group : cal.group, vis = d.w === 'bag' ? S.out === 0 && S.open < .02 : d.w === 'flat' ? S.out > .99 && !near : S.out > .99; d.g.style.display = vis ? '' : 'none'; if (!vis) continue; va.copy(d.a).applyMatrix4(grp.matrixWorld).project(cam); vb.copy(d.b).applyMatrix4(grp.matrixWorld).project(cam); const x1 = (va.x + 1) * W / 2, y1 = (1 - va.y) * H / 2, x2 = (vb.x + 1) * W / 2, y2 = (1 - vb.y) * H / 2, l = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / l * 5, ny = (x2 - x1) / l * 5; const L = d.g.children, s = (e, a, b, c, f) => { e.setAttribute('x1', a); e.setAttribute('y1', b); e.setAttribute('x2', c); e.setAttribute('y2', f); }; s(L[0], x1, y1, x2, y2); s(L[1], x1 - nx, y1 - ny, x1 + nx, y1 + ny); s(L[2], x2 - nx, y2 - ny, x2 + nx, y2 + ny); L[3].setAttribute('x', (x1 + x2) / 2); L[3].setAttribute('y', (y1 + y2) / 2); d.g.style.opacity = l < 14 ? 0 : 1; }
}
let VW = 1, VH = 1, lastP = null;
function size() { VW = stage.clientWidth; VH = stage.clientHeight; renderer.setSize(VW, VH, false); cam.aspect = VW / VH; cam.updateProjectionMatrix(); svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`); if (bag) { place(); const p = portrait(); if (lastP !== null && p !== lastP || !S.busy && !stage.classList.contains('touched')) { const q = spots(), o = S.out > .5; camTo(...view(), o ? q.az : -.3, o ? q.el : .13, 1); } lastP = p; } }
new ResizeObserver(size).observe(stage);
let prev = 0; function frame(t) {
  const dt = Math.min(50, t - prev || 16); prev = t;
  for (const a of [...anims]) { a.t = Math.min(1, a.t + dt / a.ms); a.f(a.t === 1 ? a.e(1) : a.e(a.t)); if (a.t === 1) { anims.delete(a); a.r(); } }
  ctl.update(); fill.position.copy(cam.position).setY(cam.position.y + 14); renderer.render(scene, cam); dims(VW, VH);
}

(async () => {
  size(); const [front, back, linen, cloth, logo, title, wood, cover, coverB, sim] = await Promise.all([T('bag_front.webp'), T('bag_back.webp'), T('linen_n.webp', false, [4, 6.5]), T('cloth.webp', true, [8, 13]), T('base_logo.webp'), T('base_title.webp'), T('wood.webp'), T(pad(0)), T(pad(1)), fetch('tex/cloth.bin?v=8').then((r) => r.arrayBuffer()).then(readCloth)]);
  back.offset.x = -1; back.wrapS = THREE.RepeatWrapping; const [rope, ropeN] = ropeTex();
  bag = buildBag({ front, back, linen, cloth, rope, ropeN }, sim); cal = buildCalendar({ logo, title, wood, holes: holes() }); scene.add(bag.group, cal.group); bagShadow = contact(17, 5.6, .8); flatShadow = contact(19.5, 27.5, .6); calShadow = contact(13.4, 4.2, .75); scene.add(bagShadow, flatShadow, calShadow);
  const skin = (i, f, b) => { for (const [m, t] of [[cal.leaves[i].f, f], [cal.leaves[i].b, b]]) if (t) { m.material.map = t; m.material.color.set('#fff'); m.material.needsUpdate = true; } }; skin(0, cover, coverB);
  const q = spots(); ctl.target.set(...q.T0); cam.position.setFromSpherical(new THREE.Spherical(fit(q.D0), Math.PI / 2 - .13, -.3)).add(ctl.target); place(); ui(); lastP = portrait();
  if (location.hash === '#dev') window.__k = { S, place, flips: () => flips(cal), cam, ctl, spots, fit, camTo, openBag, flipTo, look, frame, THREE, renderer, scene };
  renderer.compile(scene, cam); renderer.setAnimationLoop(frame); requestAnimationFrame(() => requestAnimationFrame(() => stage.classList.add('ready')));
  for (let i = 1; i < LEAVES; i++) skin(i, ...await Promise.all([T(pad(i * 2)), T(pad(i * 2 + 1))])); stage.classList.add('all');
})();
