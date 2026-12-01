// Рыжик: фигурка на верёвке на главной премии. Тянется курсором за любую часть (рука/нога поворачиваются за курсором),
// остальное болтается, при отпускании пружинит обратно на место.
(() => {
  const W = 343, H = 585, OX = 171.5, OY = 263.25, BASE = '/awards/ryzhik/';
  // bbox частей в координатах холста 343×585
  const P = {
    body: [40, 0, 264, 448], armL: [226, 116, 110, 200], armR: [0, 158, 133, 116],
    legL: [188, 414, 54, 96], legR: [47, 348, 70, 100], bootL: [162, 476, 106, 108], bootR: [40, 415, 114, 122],
  };
  // точки вращения (плечо, бедро, щиколотка), пределы углов (свободно / когда тянут)
  const J = {
    armL: { p: [282, 158], lim: 70, hold: 160 }, armR: { p: [118, 226], lim: 70, hold: 160 },
    legL: { p: [214, 416], lim: 35, hold: 95 }, legR: { p: [84, 352], lim: 35, hold: 95 },
    bootL: { p: [220, 496], lim: 28, hold: 28 }, bootR: { p: [94, 438], lim: 28, hold: 28 },
  };
  const ROPE_AT = [176, 14]; // макушка — куда привязана верёвка
  const img = n => { const [x, y, w, h] = P[n]; return `<img src="${BASE}${n}.webp?v=1" alt="" draggable="false" data-part="${n}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">`; };
  const grp = (n, inner) => `<div class="rz-j" data-j="${n}" style="transform-origin:${J[n].p[0]}px ${J[n].p[1]}px">${inner}</div>`;

  const root = document.createElement('div');
  root.className = 'rz'; root.setAttribute('aria-hidden', 'true');
  root.innerHTML = `<div class="rz-in">${grp('legL', grp('bootL', img('bootL')) + img('legL'))}${grp('legR', grp('bootR', img('bootR')) + img('legR'))}${grp('armR', img('armR'))}${img('body')}${grp('armL', img('armL'))}</div>`;
  const inner = root.firstChild;
  const NS = 'http://www.w3.org/2000/svg';
  const rope = document.createElementNS(NS, 'svg'); rope.setAttribute('class', 'rz-rope'); rope.setAttribute('aria-hidden', 'true');
  // цепочка брелка: металлические звенья вдоль кривой + разъёмное кольцо у макушки
  rope.innerHTML = `<defs><linearGradient id="rzMetal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#c9ccd1"/><stop offset=".6" stop-color="#7d828a"/><stop offset="1" stop-color="#e6e8eb"/></linearGradient></defs><g class="rz-chain"></g><g class="rz-ring"><circle class="rz-ring-s"/><circle class="rz-ring-a"/><circle class="rz-ring-b"/></g>`;
  const chainG = rope.querySelector('.rz-chain'), ringEls = [...rope.querySelectorAll('.rz-ring circle')];
  const links = [];
  const linkEl = () => { const g = document.createElementNS(NS, 'g'); g.innerHTML = '<ellipse class="rz-l-s"/><ellipse class="rz-l-m"/>'; chainG.append(g); return { g, s: g.firstChild, m: g.lastChild }; };

  const joints = {};
  root.querySelectorAll('[data-j]').forEach(el => {
    const n = el.dataset.j, [bx, by, bw, bh] = P[n];
    joints[n] = { n, el, a: 0, v: 0, r: [bx + bw / 2 - J[n].p[0], by + bh / 2 - J[n].p[1]], lim: J[n].lim, hold: J[n].hold };
  });
  const LIMB = { armL: 'armL', armR: 'armR', legL: 'legL', bootL: 'legL', legR: 'legR', bootR: 'legR' };

  let S = 0.42, home = [0, 0], anchor = [0, 0], ropeLen = 100, pos = [0, 0], vel = [0, 0], acc = [0, 0], tilt = 0, tiltV = 0;
  let drag = null, last = 0, shown = false, placed = false, idle = false;

  const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
  const rot = ([x, y], a) => { const c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; };
  // холст → страница и обратно (с учётом масштаба и наклона тела)
  const toPage = ([x, y]) => { const [rx, ry] = rot([(x - OX) * S, (y - OY) * S], rad(tilt)); return [pos[0] + rx, pos[1] + ry]; };
  const toCanvas = ([x, y]) => { const [rx, ry] = rot([x - pos[0], y - pos[1]], -rad(tilt)); return [OX + rx / S, OY + ry / S]; };

  function calcHome() {
    const mob = innerWidth < 700;
    S = mob ? 0.26 : 0.42;
    const vw = document.documentElement.clientWidth;
    home = [vw - W * S / 2 - (mob ? 34 : 150), (mob ? 78 : 104) + OY * S];
    anchor = [home[0] + (ROPE_AT[0] - OX) * S, 0];
    ropeLen = home[1] + (ROPE_AT[1] - OY) * S - anchor[1];
  }
  function onHome() { const h = location.hash.replace(/^#\/?/, ''); return !h || (!h.startsWith('n/') && !h.startsWith('stats')); }
  function sync() {
    const want = onHome();
    if (want && !shown) {
      document.body.append(rope, root); shown = true;
      calcHome(); if (!placed) { pos = [...home]; vel = [0, 0]; placed = true; }
      wake(true);
    } else if (!want && shown) { root.remove(); rope.remove(); shown = false; drag = null; }
  }

  root.addEventListener('pointerdown', e => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    const part = e.target.dataset?.part, limb = LIMB[part] ? joints[LIMB[part]] : null;
    drag = { id: e.pointerId, off: [e.pageX - pos[0], e.pageY - pos[1]], t: [e.pageX, e.pageY], limb, s: [e.pageX, e.pageY], st: performance.now() };
    if (limb) {
      // точка хвата в системе конечности (без её текущего поворота)
      const c = toCanvas([e.pageX, e.pageY]), pv = J[limb.n].p;
      drag.local = rot([c[0] - pv[0], c[1] - pv[1]], -rad(limb.a));
      drag.len = Math.hypot(...drag.local);
    }
    root.setPointerCapture(e.pointerId); root.classList.add('grab');
    wake();
  });
  root.addEventListener('pointermove', e => { if (drag && e.pointerId === drag.id) drag.t = [e.pageX, e.pageY]; });
  // двойной тап/клик (без перетаскивания) — открыть ссылку
  const LINK = 'https://t.me/weirdCoff';
  let lastTap = 0;
  const up = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const now = performance.now(), tap = e.type === 'pointerup' && now - drag.st < 350 && Math.hypot(e.pageX - drag.s[0], e.pageY - drag.s[1]) < 10;
    drag = null; root.classList.remove('grab');
    if (!tap) { lastTap = 0; return; }
    if (now - lastTap < 400) { lastTap = 0; window.open(LINK, '_blank', 'noopener'); } else lastTap = now;
  };
  root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
  addEventListener('resize', () => { calcHome(); wake(); });
  addEventListener('hashchange', sync);

  const clamp = (v, m) => Math.max(-m, Math.min(m, v));
  function tick(now) {
    if (!shown) return;
    const dt = last ? Math.min(0.033, (now - last) / 1000) : 1 / 60; last = now;
    const pv = [...vel];
    if (drag) {
      let tx = drag.t[0] - drag.off[0], ty = drag.t[1] - drag.off[1], follow = 28;
      if (drag.limb) {
        // тянут за руку/ногу: тело отстаёт, держится на длину конечности от курсора
        const pvt = toPage(J[drag.limb.n].p), dx = drag.t[0] - pvt[0], dy = drag.t[1] - pvt[1], d = Math.hypot(dx, dy) || 1;
        const reach = drag.len * S;
        tx = pos[0] + (d > reach ? dx * (1 - reach / d) : 0); ty = pos[1] + (d > reach ? dy * (1 - reach / d) : 0);
        follow = 9;
      }
      const k = Math.min(1, dt * follow);
      const nx = pos[0] + (tx - pos[0]) * k, ny = pos[1] + (ty - pos[1]) * k;
      vel = [(nx - pos[0]) / dt, (ny - pos[1]) / dt]; pos = [nx, ny];
    } else {
      // пружина домой с перелётом (как резинка)
      const k = 55, c = 4.2;
      vel[0] += (-k * (pos[0] - home[0]) - c * vel[0]) * dt; vel[1] += (-k * (pos[1] - home[1]) - c * vel[1]) * dt;
      pos[0] += vel[0] * dt; pos[1] += vel[1] * dt;
    }
    const ra = [(vel[0] - pv[0]) / dt, (vel[1] - pv[1]) / dt];
    acc = [acc[0] + (ra[0] - acc[0]) * 0.35, acc[1] + (ra[1] - acc[1]) * 0.35];
    const tt = clamp(vel[0] * 0.012, 28);
    tiltV += (-120 * (tilt - tt) - 12 * tiltV) * dt; tilt += tiltV * dt;
    let busy = !!drag || Math.hypot(vel[0], vel[1]) > 2 || Math.hypot(pos[0] - home[0], pos[1] - home[1]) > 0.5 || Math.abs(tilt) > 0.05;
    for (const n in joints) {
      const j = joints[n];
      if (drag?.limb === j) {
        // схваченная конечность поворачивается так, чтобы точка хвата смотрела на курсор
        const c = toCanvas(drag.t), p = J[n].p;
        const want = deg(Math.atan2(c[1] - p[1], c[0] - p[0]) - Math.atan2(drag.local[1], drag.local[0]));
        let d = ((want - j.a + 540) % 360) - 180;
        const ta = clamp(j.a + d, j.hold);
        j.v = (ta - j.a) / dt * 0.5; j.a += (ta - j.a) * Math.min(1, dt * 22);
      } else {
        const F = [-acc[0] / S, -acc[1] / S];
        const drive = (j.r[0] * F[1] - j.r[1] * F[0]) * 0.0009;
        j.v += (-170 * j.a - 7 * j.v + drive) * dt;
        j.a += j.v * dt;
        if (Math.abs(j.a) > j.lim) { j.a = clamp(j.a, j.lim + (Math.abs(j.a) - j.lim) * 0.9); }
      }
      if (Math.abs(j.a) > 0.05 || Math.abs(j.v) > 0.5) busy = true;
      j.el.style.transform = `rotate(${j.a.toFixed(2)}deg)`;
    }
    root.style.transform = `translate(${pos[0].toFixed(1)}px,${pos[1].toFixed(1)}px)`;
    inner.style.transform = `scale(${S}) rotate(${tilt.toFixed(2)}deg)`;
    drawRope();
    if (busy) requestAnimationFrame(tick); else { last = 0; idle = true; }
  }
  function drawRope() {
    const [ex, ey] = toPage(ROPE_AT), [ax, ay] = anchor;
    const d = Math.hypot(ex - ax, ey - ay), slack = Math.max(0, ropeLen - d);
    // провисание, когда цепь не натянута
    const mx = (ax + ex) / 2, my = (ay + ey) / 2, sag = Math.min(160, slack * 0.7);
    const nx = d ? -(ey - ay) / d : 0;
    const cx = mx + nx * sag * Math.sign(ex - ax || 1) * 0.35, cy = my + sag;
    const k = S / 0.42 * 0.75 + 0.25;              // масштаб цепи (на телефоне мельче)
    const R = 9 * k;                               // кольцо у макушки
    const rc = [ex, ey - R * 0.55];                // центр кольца
    // кривая до верха кольца, выборка по длине
    const tx = rc[0], ty = rc[1] - R;
    const pts = [], N = 48; let len = 0;
    for (let i = 0; i <= N; i++) {
      const t = i / N, u = 1 - t;
      const p = [u * u * ax + 2 * u * t * cx + t * t * tx, u * u * ay + 2 * u * t * cy + t * t * ty];
      if (i) len += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
      pts.push([p[0], p[1], len]);
    }
    const L = 11 * k, n = Math.max(2, Math.round(len / L)), step = len / n;
    while (links.length < n) links.push(linkEl());
    links.forEach((l, i) => { l.g.style.display = i < n ? '' : 'none'; });
    let j = 1;
    for (let i = 0; i < n; i++) {
      const at = (i + 0.5) * step;
      while (j < N && pts[j][2] < at) j++;
      const a = pts[j - 1], b = pts[j], f = (at - a[2]) / ((b[2] - a[2]) || 1);
      const x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f;
      const ang = deg(Math.atan2(b[1] - a[1], b[0] - a[0]));
      const flat = i % 2 === 0;                     // звенья чередуются: плашмя / ребром
      const rx = step * 0.72, ry = flat ? L * 0.42 : L * 0.14, sw = 1.9 * k;
      const l = links[i];
      for (const e of [l.s, l.m]) { e.setAttribute('cx', 0); e.setAttribute('cy', 0); e.setAttribute('rx', rx.toFixed(2)); e.setAttribute('ry', ry.toFixed(2)); }
      l.s.style.strokeWidth = (sw + 1.4 * k).toFixed(2); l.m.style.strokeWidth = sw.toFixed(2);
      l.g.setAttribute('transform', `translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${ang.toFixed(1)})`);
    }
    ringEls.forEach((c, i) => {
      c.setAttribute('cx', rc[0].toFixed(1)); c.setAttribute('cy', rc[1].toFixed(1));
      c.setAttribute('r', (R - (i === 2 ? 1.6 * k : 0)).toFixed(2));
      c.style.strokeWidth = ((i === 0 ? 3.6 : 1.8) * k).toFixed(2);
    });
  }
  function wake(force) { if (shown && (idle || force)) { idle = false; last = 0; requestAnimationFrame(tick); } }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sync); else sync();
})();
