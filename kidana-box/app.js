// Kidana box — image-sequence player (84 Cycles frames) + lazy 3D model
(() => {
  const N = 84, FPS = 30;
  const stage = document.getElementById('stage'), cv = document.getElementById('seq'), ctx = cv.getContext('2d');
  const hint = document.getElementById('hintText'), bar = document.getElementById('loadBar');
  const scrub = document.getElementById('scrub'), steps = [...document.querySelectorAll('#steps button')];
  const frames = new Array(N); let loaded = 0, cur = 0, target = 0, raf = 0, last = 0;

  const src = (i) => `seq/${String(i).padStart(3, '0')}.webp`;
  function load(i) {
    return new Promise((res) => { const im = new Image(); im.decoding = 'async'; im.onload = im.onerror = () => { frames[i] = im; loaded++; bar.style.width = (loaded / N * 100) + '%'; res(); }; im.src = src(i); });
  }
  // first frame right away, then the rest in order (so playback can start while the tail streams in)
  load(0).then(() => { draw(0); stage.classList.add('ready'); (async () => { for (let i = 1; i < N; i += 6) await Promise.all(Array.from({ length: 6 }, (_, k) => i + k < N ? load(i + k) : null)); })(); });

  function draw(i) {
    let k = i; while (k > 0 && !(frames[k] && frames[k].naturalWidth)) k--;
    const im = frames[k]; if (im && im.naturalWidth) ctx.drawImage(im, 0, 0, cv.width, cv.height);
  }
  function setUI() {
    scrub.value = Math.round(cur);
    const p = cur / (N - 1);
    steps.forEach((b) => b.classList.toggle('on', Math.abs(+b.dataset.at - p) < 0.17 || (+b.dataset.at === 0 && p < 0.1)));
    hint.textContent = p > 0.98 ? 'اضغط تاني تتقفل' : p < 0.02 ? 'اضغط على العلبة تتفتح' : '…';
  }
  function tick(t) {
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 0; last = t;
    const dir = Math.sign(target - cur);
    if (dir) { cur += dir * FPS * dt; if ((dir > 0 && cur >= target) || (dir < 0 && cur <= target)) cur = target; }
    draw(Math.round(cur)); setUI();
    if (cur !== target) raf = requestAnimationFrame(tick); else { raf = 0; last = 0; stage.classList.remove('busy'); }
  }
  function go(to) { target = Math.max(0, Math.min(N - 1, to)); stage.classList.add('busy'); if (!raf) raf = requestAnimationFrame(tick); }
  const toggle = () => go(target > (N - 1) / 2 ? 0 : N - 1);

  stage.addEventListener('click', toggle);
  stage.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  steps.forEach((b) => b.addEventListener('click', () => go(Math.round(+b.dataset.at * (N - 1)))));
  scrub.addEventListener('input', () => { cancelAnimationFrame(raf); raf = 0; last = 0; cur = target = +scrub.value; draw(cur); setUI(); });
  setUI();

  // ---------------------------------------------------------------- 3D model (loaded only on demand)
  const box = document.getElementById('mvBox'), bar3 = document.getElementById('mvBar'), play = document.getElementById('mvPlay');
  document.getElementById('load3d').addEventListener('click', (e) => {
    e.currentTarget.textContent = 'بيحمّل…';
    const s = document.createElement('script'); s.type = 'module';
    s.src = 'https://unpkg.com/@google/model-viewer@3.5.0/dist/model-viewer.min.js';
    s.onload = () => {
      const mv = document.createElement('model-viewer');
      Object.entries({ src: 'model/box.glb', alt: 'مجسّم علبة كدانة', 'camera-controls': '', 'touch-action': 'pan-y', 'shadow-intensity': '1.1', 'shadow-softness': '0.8', exposure: '0.8', 'tone-mapping': 'neutral', 'environment-image': 'neutral', 'camera-orbit': '-30deg 64deg 1m', 'camera-target': '0.1m 0.09m 0m', 'field-of-view': '28deg', 'min-camera-orbit': 'auto auto 0.35m', 'max-camera-orbit': 'auto auto 1.6m', 'interaction-prompt': 'none' }).forEach(([k, v]) => mv.setAttribute(k, v));
      box.innerHTML = ''; box.append(mv); bar3.hidden = false;
      let open = false;
      play.addEventListener('click', () => {
        open = !open; play.textContent = open ? 'اقفل العلبة' : 'افتح العلبة';
        mv.animationName = open ? 'Open' : 'Close';
        mv.currentTime = 0;
        mv.play({ repetitions: 1 });
      });
    };
    document.head.append(s);
  });
})();
