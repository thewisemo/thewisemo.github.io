// Kidana box — Cycles image-sequence player: tap to play / rewind, drag to scrub, fullscreen
(() => {
  const N = 132;                                     // frames 1..264 of the Blender film, every 2nd
  const big = Math.max(screen.width, screen.height) * (devicePixelRatio || 1) >= 1500;
  const DIR = big ? 'seq' : 'seq-m';
  const PHASES = [[0, 'مقفولة'], [0.07, 'الغطا بيتشال وينام جنبها'], [0.30, 'الأكريليك بيطلع من الحشوة'], [0.55, 'وبيقف جوه العلبة'], [0.64, 'لفّة كاملة حوالين العلبة'], [0.995, 'خلصت — اضغط ترجع للأول']];

  const $ = (id) => document.getElementById(id);
  const stage = $('stage'), cv = $('seq'), ctx = cv.getContext('2d');
  const playBtn = $('play'), playTxt = $('playTxt'), playIcon = $('playIcon'), prog = $('prog'), phaseEl = $('phase'), dragHint = $('drag');
  const frames = new Array(N); let loaded = 0;
  let cur = 0, target = 0, speed = 24, raf = 0, last = 0, shown = -1;

  // ticks on the track
  document.querySelectorAll('.track b').forEach((b) => { b.style.insetInlineStart = (+b.dataset.p * 100) + '%'; });

  // ---------------------------------------------------------------- loading
  const src = (i) => `${DIR}/${String(i).padStart(3, '0')}.webp`;
  const load = (i) => new Promise((res) => { const im = new Image(); im.decoding = 'async'; im.onload = im.onerror = () => { frames[i] = im; loaded++; $('loadBar').style.width = (loaded / N * 100) + '%'; if (loaded === N) stage.classList.add('loaded'); res(); }; im.src = src(i); });
  load(0).then(() => {
    const f = frames[0]; if (f.naturalWidth) { cv.width = f.naturalWidth; cv.height = f.naturalHeight; }
    draw(0); stage.classList.add('ready');
    (async () => { for (let i = 1; i < N; i += 8) await Promise.all(Array.from({ length: 8 }, (_, k) => (i + k < N ? load(i + k) : null))); })();
  });

  function draw(i) {
    let k = Math.max(0, Math.min(N - 1, Math.round(i)));
    while (k > 0 && !(frames[k] && frames[k].naturalWidth)) k--;          // not streamed in yet → nearest earlier frame
    if (k === shown) return; const im = frames[k];
    if (im && im.naturalWidth) { ctx.drawImage(im, 0, 0, cv.width, cv.height); shown = k; }
  }
  let lastPhase = '';
  function ui() {
    const p = cur / (N - 1);
    prog.style.width = (p * 100) + '%';
    let txt = PHASES[0][1]; for (const [at, t] of PHASES) if (p >= at) txt = t;
    if (txt !== lastPhase) { lastPhase = txt; phaseEl.classList.add('swap'); setTimeout(() => { phaseEl.textContent = txt; phaseEl.classList.remove('swap'); }, 180); }
    const atEnd = p > 0.98, running = cur !== target;
    playTxt.textContent = running ? (target > cur ? 'إيقاف' : 'بيرجع…') : atEnd ? 'من الأول' : p < 0.02 ? 'افتح العلبة' : 'كمّل';
    playIcon.setAttribute('d', running && target > cur ? 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z' : atEnd ? 'M12 5a7 7 0 1 1-6.6 4.7M5 4v5h5' : 'M8 5.5v13l10.5-6.5z');
    playIcon.style.fill = atEnd && !running ? 'none' : ''; playIcon.style.stroke = atEnd && !running ? 'currentColor' : ''; playIcon.style.strokeWidth = '2.2';
  }

  // ---------------------------------------------------------------- playback
  function tick(t) {
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 0; last = t;
    const dir = Math.sign(target - cur);
    if (dir) { cur += dir * speed * dt; if ((dir > 0 && cur >= target) || (dir < 0 && cur <= target)) cur = target; }
    draw(cur); ui();
    if (cur !== target) raf = requestAnimationFrame(tick); else { raf = 0; last = 0; }
  }
  function go(to, fps) { target = Math.max(0, Math.min(N - 1, to)); speed = fps; if (!raf) raf = requestAnimationFrame(tick); ui(); }
  function stop() { target = cur; }
  function press() {
    if (cur !== target) { if (target > cur) stop(); return ui(); }   // playing → pause
    if (cur >= N - 1.5) go(0, 90);                                    // at the end → rewind fast to the first frame
    else go(N - 1, 22);                                               // otherwise play to the end (open + orbit) and stop
  }
  playBtn.addEventListener('click', (e) => { e.stopPropagation(); press(); });

  // ---------------------------------------------------------------- drag to scrub (finger or mouse); a tap = play/rewind
  let down = null;
  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    down = { x: e.clientX, y: e.clientY, f: cur, id: e.pointerId, moved: false };
  });
  stage.addEventListener('pointermove', (e) => {
    if (!down || e.pointerId !== down.id) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (!down.moved) { if (Math.abs(dx) < 8) return; if (Math.abs(dy) > Math.abs(dx)) { down = null; return; } down.moved = true; stage.setPointerCapture(e.pointerId); stage.classList.add('dragging'); stop(); dragHint.classList.add('gone'); }
    const per = stage.clientWidth / (N * 0.9);                       // a full swipe ≈ the whole film
    cur = target = Math.max(0, Math.min(N - 1, down.f + dx / per));
    draw(cur); ui();
  });
  const up = (e) => {
    if (!down || e.pointerId !== down.id) return;
    const wasTap = !down.moved; down = null; stage.classList.remove('dragging');
    if (wasTap && e.type === 'pointerup') press();
  };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  stage.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { stop(); cur = target = Math.max(0, Math.min(N - 1, cur + (e.key === 'ArrowRight' ? 2 : -2))); draw(cur); ui(); } });

  // ---------------------------------------------------------------- fullscreen (native, or a fixed overlay where the API is missing — iPhone)
  $('fs').addEventListener('click', (e) => {
    e.stopPropagation();
    if (document.fullscreenElement) return document.exitFullscreen();
    if (stage.classList.contains('fsx')) { stage.classList.remove('fsx'); document.documentElement.style.overflow = ''; return; }
    if (stage.requestFullscreen) stage.requestFullscreen().catch(() => fallback()); else fallback();
  });
  function fallback() { stage.classList.add('fsx'); document.documentElement.style.overflow = 'hidden'; }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && stage.classList.contains('fsx')) { stage.classList.remove('fsx'); document.documentElement.style.overflow = ''; } });

  ui();
})();
