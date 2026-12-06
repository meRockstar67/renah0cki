// Свой видеоплеер: заменяет стандартные контролы у всех <video controls> на сайте.
// Голубая шкала просмотренного, буфер, подсказка времени, громкость, скорость, полный экран, горячие клавиши.
(() => {
'use strict';
const t = s => (window.I18N ? window.I18N.t(s) : s);
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const IC = {
  play: svg('<path d="M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5z" fill="currentColor"/>'),
  pause: svg('<rect x="6" y="5" width="4" height="14" rx="1.2" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1.2" fill="currentColor"/>'),
  vol: svg('<path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  mute: svg('<path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  full: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'),
  exit: svg('<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'),
};
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const fmt = s => {
  if (!isFinite(s) || s < 0) s = 0;
  s = Math.floor(s);
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
};
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };

function enhance(v) {
  if (v.dataset.vp || v.closest('.vp') || !v.isConnected) return;
  v.dataset.vp = '1';
  v.controls = false;
  v.removeAttribute('controls');
  const w = document.createElement('div');
  w.className = 'vp paused';
  w.tabIndex = 0;
  v.parentNode.insertBefore(w, v);
  w.appendChild(v);
  w.insertAdjacentHTML('beforeend', `
    <button type="button" class="vp-big" aria-label="${t('Смотреть')}">${IC.play}</button>
    <div class="vp-spin"></div>
    <div class="vp-bar">
      <div class="vp-prog" role="slider" aria-label="${t('Перемотка')}" tabindex="-1">
        <div class="vp-track"><div class="vp-buf"></div><div class="vp-done"></div></div>
        <div class="vp-knob"></div><div class="vp-tip">0:00</div>
      </div>
      <div class="vp-row">
        <button type="button" class="vp-btn vp-play" aria-label="${t('Смотреть')}">${IC.play}</button>
        <div class="vp-volw">
          <button type="button" class="vp-btn vp-mute" aria-label="${t('Звук')}">${IC.vol}</button>
          <input class="vp-vol" type="range" min="0" max="1" step="0.05" aria-label="${t('Громкость')}">
        </div>
        <span class="vp-time"><b class="vp-cur">0:00</b> / <span class="vp-dur">0:00</span></span>
        <span class="vp-sp"></span>
        <button type="button" class="vp-btn vp-speed" aria-label="${t('Скорость')}">1×</button>
        <button type="button" class="vp-btn vp-q" aria-label="${t('Качество')}" hidden>720p</button>
        <button type="button" class="vp-btn vp-fs" aria-label="${t('На весь экран')}">${IC.full}</button>
      </div>
    </div>`);
  const $ = s => w.querySelector(s);
  const prog = $('.vp-prog'), done = $('.vp-done'), buf = $('.vp-buf'), knob = $('.vp-knob'), tip = $('.vp-tip');
  const playB = $('.vp-play'), big = $('.vp-big'), muteB = $('.vp-mute'), vol = $('.vp-vol'), speedB = $('.vp-speed'), fsB = $('.vp-fs');

  // громкость запоминаем между видео
  v.volume = Math.min(1, Math.max(0, +store.get('vp_vol', 1)));
  if (store.get('vp_muted', '0') === '1') v.muted = true;
  const drawVol = () => {
    const val = v.muted ? 0 : v.volume;
    vol.value = val;
    vol.style.setProperty('--p', val * 100 + '%');
    muteB.innerHTML = val ? IC.vol : IC.mute;
  };
  drawVol();

  const toggle = () => { if (v.paused || v.ended) v.play().catch(() => {}); else v.pause(); };
  const drawTime = () => {
    const d = v.duration || 0, p = d ? v.currentTime / d : 0;
    if (!raf || w.classList.contains('drag') || v.seeking) done.style.width = knob.style.left = p * 100 + '%';   // во время игры шкалу двигает loop
    $('.vp-cur').textContent = fmt(v.currentTime);
    if (v.buffered.length && d) buf.style.width = v.buffered.end(v.buffered.length - 1) / d * 100 + '%';
  };
  const drawState = () => {
    const p = v.paused || v.ended;
    w.classList.toggle('paused', p);
    playB.innerHTML = p ? IC.play : IC.pause;
    playB.setAttribute('aria-label', t(p ? 'Смотреть' : 'Пауза'));
    if (p) show(); else hideSoon();
  };

  // панель плавно прячется через 3 с, пока видео идёт
  let hideT;
  const show = () => { w.classList.add('ui'); clearTimeout(hideT); if (!v.paused) hideSoon(); };
  const hideSoon = () => { clearTimeout(hideT); hideT = setTimeout(() => { if (!v.paused && !w.classList.contains('drag')) w.classList.remove('ui'); }, 3000); };

  // шкала двигается каждый кадр, а не рывками по timeupdate (~4 раза в секунду)
  let raf = 0;
  // currentTime у браузера меняется с частотой кадров видео (~30/с), поэтому между его
  // обновлениями досчитываем время сами — линия едет ровно на любом экране
  let baseT = -1, baseAt = 0, shown = 0;
  const loop = () => {
    const now = performance.now(), d = v.duration || 0;
    if (v.currentTime !== baseT) { baseT = v.currentTime; baseAt = now; }
    if (d && !w.classList.contains('drag') && !v.seeking) {
      let est = Math.min(d, baseT + (now - baseAt) / 1000 * v.playbackRate);
      // мелкие поправки назад не показываем (линия не дёргается), большие — это перемотка
      if (est < shown && shown - est < 0.25) est = shown;
      shown = est;
      done.style.width = knob.style.left = est / d * 100 + '%';
    }
    raf = v.paused || v.ended ? 0 : requestAnimationFrame(loop);
  };
  v.addEventListener('playing', () => { if (!raf) raf = requestAnimationFrame(loop); });
  v.addEventListener('seeked', () => { shown = v.currentTime; baseT = -1; });
  v.addEventListener('play', drawState);
  v.addEventListener('pause', drawState);
  v.addEventListener('ended', drawState);
  v.addEventListener('timeupdate', drawTime);
  v.addEventListener('progress', drawTime);
  v.addEventListener('loadedmetadata', () => { $('.vp-dur').textContent = fmt(v.duration); drawTime(); });
  v.addEventListener('durationchange', () => { $('.vp-dur').textContent = fmt(v.duration); });
  v.addEventListener('volumechange', drawVol);
  v.addEventListener('waiting', () => w.classList.add('wait'));
  ['playing', 'canplay', 'seeked'].forEach(e => v.addEventListener(e, () => w.classList.remove('wait')));
  if (v.readyState >= 1) { $('.vp-dur').textContent = fmt(v.duration); drawTime(); }

  // клик по видео — пауза/старт, двойной — полный экран (на телефоне первый тап показывает панель)
  let clickT;
  v.addEventListener('click', e => {
    if (matchMedia('(hover: none)').matches && !w.classList.contains('ui') && !v.paused) { show(); return; }
    clearTimeout(clickT);
    clickT = setTimeout(toggle, 200);
  });
  v.addEventListener('dblclick', () => { clearTimeout(clickT); fs(); });
  big.addEventListener('click', toggle);
  playB.addEventListener('click', toggle);
  w.addEventListener('pointermove', show);
  w.addEventListener('pointerdown', show);
  w.addEventListener('mouseleave', () => { if (!v.paused) w.classList.remove('ui'); });

  // перемотка: тянуть по шкале, подсказка со временем под курсором
  const at = e => { const r = prog.getBoundingClientRect(); return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); };
  const seek = e => { if (v.duration) { v.currentTime = at(e) * v.duration; drawTime(); } };
  prog.addEventListener('pointerdown', e => {
    if (e.button) return;
    prog.setPointerCapture(e.pointerId);
    w.classList.add('drag');
    seek(e);
  });
  prog.addEventListener('pointermove', e => {
    const p = at(e);
    tip.textContent = fmt(p * (v.duration || 0));
    tip.style.left = p * 100 + '%';
    if (w.classList.contains('drag')) seek(e);
  });
  const end = () => { w.classList.remove('drag'); hideSoon(); };
  prog.addEventListener('pointerup', end);
  prog.addEventListener('pointercancel', end);

  vol.addEventListener('input', () => {
    v.volume = +vol.value;
    v.muted = +vol.value === 0;
    store.set('vp_vol', v.volume);
    store.set('vp_muted', v.muted ? '1' : '0');
  });
  muteB.addEventListener('click', () => {
    if (v.muted || !v.volume) { v.muted = false; if (!v.volume) v.volume = 0.6; } else v.muted = true;
    store.set('vp_vol', v.volume);
    store.set('vp_muted', v.muted ? '1' : '0');
  });
  speedB.addEventListener('click', () => {
    const i = SPEEDS.indexOf(v.playbackRate);
    v.playbackRate = SPEEDS[(i + 1) % SPEEDS.length] || 1;
    speedB.textContent = v.playbackRate + '×';
    speedB.classList.toggle('on', v.playbackRate !== 1);
  });

  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  const fs = () => {
    if (fsEl()) return (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    if (w.requestFullscreen) w.requestFullscreen().catch(() => {});
    else if (w.webkitRequestFullscreen) w.webkitRequestFullscreen();
    else if (v.webkitEnterFullscreen) v.webkitEnterFullscreen();   // iPhone: только сам <video>
  };
  fsB.addEventListener('click', fs);
  const drawFs = () => { const on = fsEl() === w; w.classList.toggle('fs', on); fsB.innerHTML = on ? IC.exit : IC.full; };
  document.addEventListener('fullscreenchange', drawFs);
  document.addEventListener('webkitfullscreenchange', drawFs);

  // клавиши, когда плеер в фокусе: пробел/K — пауза, ←/→ — 5 с, ↑/↓ — громкость, M — звук, F — экран
  w.addEventListener('keydown', e => {
    if (e.target === vol || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'k' || k === 'л') { e.preventDefault(); toggle(); }
    else if (k === 'arrowright') { e.preventDefault(); v.currentTime = Math.min(v.duration || 0, v.currentTime + 5); }
    else if (k === 'arrowleft') { e.preventDefault(); v.currentTime = Math.max(0, v.currentTime - 5); }
    else if (k === 'arrowup') { e.preventDefault(); v.muted = false; v.volume = Math.min(1, v.volume + 0.1); }
    else if (k === 'arrowdown') { e.preventDefault(); v.volume = Math.max(0, v.volume - 0.1); }
    else if (k === 'm' || k === 'ь') muteB.click();
    else if (k === 'f' || k === 'а') fs();
    else return;
    show();
  });
  // качество: лёгкая версия (720p) или оригинал; выбор запоминается для всех видео
  const qB = $('.vp-q'), light = v.getAttribute('src'), orig = v.dataset.orig;
  if (orig && light) {
    qB.hidden = false;
    let hd = false;
    const setQ = (on, keep) => {
      hd = on;
      qB.textContent = on ? 'HD' : '720p';
      qB.classList.toggle('on', on);
      qB.title = t(on ? 'Качество: оригинал' : 'Качество: 720p (быстрее грузится)');
      const url = on ? orig : light;
      if (v.getAttribute('src') === url) return;
      const at = v.currentTime, play = !v.paused && !v.ended, rate = v.playbackRate;
      v.src = url;
      if (keep && (at || play)) v.addEventListener('loadedmetadata', () => { v.currentTime = at; v.playbackRate = rate; if (play) v.play().catch(() => {}); }, { once: true });
    };
    qB.addEventListener('click', () => { setQ(!hd, true); store.set('vp_q', hd ? 'hd' : ''); });
    if (store.get('vp_q', '') === 'hd') setQ(true, false); else setQ(false, false);
  }
  drawState();
}

const scan = root => {
  if (root.matches?.('video[controls]')) enhance(root);
  root.querySelectorAll?.('video[controls]').forEach(enhance);
};
const start = () => {
  scan(document);
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && scan(n)))).observe(document.body, { childList: true, subtree: true });
};
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
