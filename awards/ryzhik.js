// Рыжик: фигурка на главной премии. Тянется курсором, руки/ноги болтаются, при отпускании пружинит обратно.
(() => {
  const W = 343, H = 585, BASE = '/awards/ryzhik/';
  // [имя, bbox x, y, w, h] — в координатах холста 343×585
  const P = {
    body: [40, 0, 264, 448], armL: [226, 116, 110, 200], armR: [0, 158, 133, 116],
    legL: [188, 414, 54, 96], legR: [47, 348, 70, 100], bootL: [162, 476, 106, 108], bootR: [40, 415, 114, 122],
  };
  // точки вращения (плечо, бедро, щиколотка) и пределы углов
  const J = {
    armL: { p: [282, 158], lim: 70 }, armR: { p: [118, 226], lim: 70 },
    legL: { p: [214, 416], lim: 35 }, legR: { p: [84, 352], lim: 35 },
    bootL: { p: [220, 496], lim: 28 }, bootR: { p: [94, 438], lim: 28 },
  };
  const img = n => { const [x, y, w, h] = P[n]; return `<img src="${BASE}${n}.webp?v=1" alt="" draggable="false" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">`; };
  const grp = (n, inner) => `<div class="rz-j" data-j="${n}" style="transform-origin:${J[n].p[0]}px ${J[n].p[1]}px">${inner}</div>`;

  const root = document.createElement('div');
  root.className = 'rz'; root.setAttribute('aria-hidden', 'true');
  root.innerHTML = `<div class="rz-in">${grp('legL', grp('bootL', img('bootL')) + img('legL'))}${grp('armL', img('armL'))}${grp('legR', grp('bootR', img('bootR')) + img('legR'))}${grp('armR', img('armR'))}${img('body')}</div>`;
  const inner = root.firstChild;
  const joints = {};
  root.querySelectorAll('[data-j]').forEach(el => {
    const n = el.dataset.j, [bx, by, bw, bh] = P[n];
    joints[n] = { el, a: 0, v: 0, r: [bx + bw / 2 - J[n].p[0], by + bh / 2 - J[n].p[1]], lim: J[n].lim };
  });

  let S = 0.42, home = [0, 0], pos = [0, 0], vel = [0, 0], acc = [0, 0], tilt = 0, tiltV = 0;
  let drag = null, last = 0, shown = false, placed = false;

  function calcHome() {
    const mob = innerWidth < 700;
    S = mob ? 0.26 : 0.42;
    const vw = document.documentElement.clientWidth;
    home = [vw - W * S / 2 - (mob ? 8 : 34), (mob ? 64 : 84) + H * 0.45 * S];
  }
  function onHome() { const h = location.hash.replace(/^#\/?/, ''); return !h || (!h.startsWith('n/') && !h.startsWith('stats')); }
  function sync() {
    const want = onHome();
    if (want && !shown) {
      document.body.append(root); shown = true;
      calcHome(); if (!placed) { pos = [...home]; vel = [0, 0]; placed = true; }
      last = 0; requestAnimationFrame(tick);
    } else if (!want && shown) { root.remove(); shown = false; drag = null; }
  }

  root.addEventListener('pointerdown', e => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    drag = { id: e.pointerId, off: [e.pageX - pos[0], e.pageY - pos[1]], t: [pos[0], pos[1]] };
    root.setPointerCapture(e.pointerId); root.classList.add('grab');
  });
  root.addEventListener('pointermove', e => { if (drag && e.pointerId === drag.id) drag.t = [e.pageX - drag.off[0], e.pageY - drag.off[1]]; });
  const up = e => { if (drag && e.pointerId === drag.id) { drag = null; root.classList.remove('grab'); } };
  root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
  addEventListener('resize', () => { calcHome(); });
  addEventListener('hashchange', sync);

  const clamp = (v, m) => Math.max(-m, Math.min(m, v));
  function tick(now) {
    if (!shown) return;
    const dt = last ? Math.min(0.033, (now - last) / 1000) : 1 / 60; last = now;
    const pv = [...vel];
    if (drag) {
      // за курсором, чуть сглаженно
      const nx = pos[0] + (drag.t[0] - pos[0]) * Math.min(1, dt * 28), ny = pos[1] + (drag.t[1] - pos[1]) * Math.min(1, dt * 28);
      vel = [(nx - pos[0]) / dt, (ny - pos[1]) / dt]; pos = [nx, ny];
    } else {
      // пружина домой с перелётом
      const k = 55, c = 4.2;
      vel[0] += (-k * (pos[0] - home[0]) - c * vel[0]) * dt; vel[1] += (-k * (pos[1] - home[1]) - c * vel[1]) * dt;
      pos[0] += vel[0] * dt; pos[1] += vel[1] * dt;
    }
    const ra = [(vel[0] - pv[0]) / dt, (vel[1] - pv[1]) / dt];
    acc = [acc[0] + (ra[0] - acc[0]) * 0.35, acc[1] + (ra[1] - acc[1]) * 0.35];
    // наклон тела от скорости
    const tt = clamp(vel[0] * 0.012, 28);
    tiltV += (-120 * (tilt - tt) - 12 * tiltV) * dt; tilt += tiltV * dt;
    // конечности: маятники с пружиной, их раскачивает ускорение
    let busy = Math.hypot(vel[0], vel[1]) > 2 || Math.hypot(pos[0] - home[0], pos[1] - home[1]) > 0.5 || drag;
    for (const n in joints) {
      const j = joints[n], F = [-acc[0] / S, -acc[1] / S];
      const drive = (j.r[0] * F[1] - j.r[1] * F[0]) * 0.0009;
      j.v += (-170 * j.a - 7 * j.v + drive) * dt; j.a = clamp(j.a + j.v * dt, j.lim);
      if (Math.abs(j.a) > 0.05 || Math.abs(j.v) > 0.5) busy = true;
      j.el.style.transform = `rotate(${j.a.toFixed(2)}deg)`;
    }
    if (Math.abs(tilt) > 0.05) busy = true;
    root.style.transform = `translate(${pos[0].toFixed(1)}px,${pos[1].toFixed(1)}px)`;
    inner.style.transform = `scale(${S}) rotate(${tilt.toFixed(2)}deg)`;
    if (busy || !placed) requestAnimationFrame(tick);
    else { last = 0; idle = true; }
  }
  let idle = false;
  // будим цикл, когда что-то происходит
  const wake = () => { if (shown && idle) { idle = false; last = 0; requestAnimationFrame(tick); } };
  root.addEventListener('pointerdown', wake);
  addEventListener('resize', wake);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sync); else sync();
})();
