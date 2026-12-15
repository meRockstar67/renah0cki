(() => {
'use strict';

const SB_URL = 'https://api.renah0cki.xyz';
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzk0NjgyNjI0LCJleHAiOjE5NTIzNjI2MjR9.KOLZWhB7uFppGB8SoJ-hT7Ilz4lAb2yPuxrzZN-ynZA';
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const QS = new URLSearchParams(location.search);
const API = (LOCAL && QS.get('api')) || 'https://cdn.renah0cki.xyz';
const SB = (LOCAL && QS.get('sb')) || SB_URL;
const LS_SESSION = 'fh_session';
const W_ = window.AucWheel;

const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('ru-RU');
const SRC = { da: 'DonationAlerts', donatello: 'Donatello', donatepay: 'DonatePay', donatex: 'DonateX', twitch: 'Twitch', site: 'coin', wallet: 'кошелёк', manual: 'вручную' };
const ST = { active: 'на лоте', queue: 'ожидает', won: 'победа', refunded: 'возвращено', kept: 'оставлено', failed: 'ошибка возврата' };
const AST = { idle: 'не начат', running: 'идёт', paused: 'пауза', ended: 'ставки закрыты', closed: 'завершён' };
const PTS = new Set(['twitch']);
const time = t => new Date(t).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
const dtime = t => new Date(t).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' });
const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c; };
const mmss = s => { s = Math.max(0, Math.ceil(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
const ls = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };

let toastT;
function toast(msg, err = false) { const t = $('#toast'); t.textContent = msg; t.classList.toggle('err', err); t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3500); }

function readSession() { try { return JSON.parse(localStorage.getItem(LS_SESSION)); } catch { return null; } }
function jwtExp(t) { try { return JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000; } catch { return 0; } }
let refreshing = null;
async function getToken() {
  const s = readSession();
  if (!s?.token) return null;
  if (jwtExp(s.token) - Date.now() > 60e3) return s.token;
  if (!s.refreshToken) return null;
  if (!refreshing) refreshing = (async () => {
    try {
      const r = await fetch(`${SB}/auth/v1/token?grant_type=refresh_token`, { method: 'POST', headers: { apikey: SB_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: s.refreshToken }) });
      if (!r.ok) { const f = readSession(); if (f?.token && jwtExp(f.token) - Date.now() > 60e3) return f.token; if ([400, 401, 403].includes(r.status) && f?.refreshToken === s.refreshToken) { try { localStorage.removeItem('fh_session'); sessionStorage.setItem('rn_relogin', '1'); } catch {} location.reload(); } return null; }
      const d = await r.json();
      localStorage.setItem(LS_SESSION, JSON.stringify({ ...(readSession() || s), token: d.access_token, refreshToken: d.refresh_token }));
      return d.access_token;
    } catch { return null; } finally { setTimeout(() => { refreshing = null; }, 0); }
  })();
  return refreshing;
}
async function aucApi(path, body) {
  const t = await getToken();
  const r = await fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify(body || {}) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(d.error || 'HTTP ' + r.status); e.status = r.status; throw e; }
  return d;
}

const _sMin = ls.get('auc_startmin');
const _sSec = ls.get('auc_startsec');
const _initSec = _sSec !== null && _sSec !== '' && Number.isFinite(Number(_sSec))
  ? Math.max(0, Math.min(36000, Math.round(Number(_sSec))))
  : (_sMin !== null && _sMin !== '' && Number.isFinite(Number(_sMin)) ? Math.max(0, Math.min(600, Number(_sMin))) * 60 : 600);
const S = {
  pub: null, adm: null, isAdmin: false, tab: 'lots', off: 0, prevStatus: null,
  uid: readSession()?.user?.id || null,
  q: 'wait', qSort: ls.get('auc_qsort') || 'new', flt: { don: true, pts: true },
  fltSvc: { da: true, donatello: true, twitch: true, site: true, donatepay: true, donatex: true },
  startMin: Math.floor(_initSec / 60), startSec: _initSec,
  search: '', hist: { items: [], end: false }, busy: 0, ver: 0, tmp: 0, shown: null,
  view: { pct: ls.get('auc_pct') !== '0', bars: ls.get('auc_bars') !== '0', hide: ls.get('auc_hide') === '1', rules: ls.get('auc_rules') !== '0', compact: ls.get('auc_compact') === '1',
    total: ls.get('auc_total') !== '0', names: ls.get('auc_names') === '1', links: ls.get('auc_links') !== '0', elapsed: ls.get('auc_elapsed') === '1' },
};
const setStartSec = sec => {
  S.startSec = Math.max(0, Math.min(36000, Math.round(Number(sec) || 0)));
  S.startMin = Math.floor(S.startSec / 60);
  ls.set('auc_startsec', String(S.startSec));
  ls.set('auc_startmin', String(S.startMin));
};
const WH = { rot: 0, spinning: false, lastSpin: null, result: null, stop: null, auto: ls.get('auc_autospin') === '1', hoverId: null, hideOut: false, custom: null, elimQueue: null, elimKey: '', dropInfoHidden: ls.get('auc_drop_info_off') === '1', rnd: ls.get('auc_spin_rnd') === '1' };
const spinRange = () => { const c = v => Math.min(120, Math.max(3, Math.round(Number(v) || 0))); let a = c(ls.get('auc_spin_min') || 15), b = c(ls.get('auc_spin_max') || 40); if (a > b) [a, b] = [b, a]; return [a, b]; };
function syncDice() { document.body.classList.toggle('spin-rnd', WH.rnd); const d = $('#paDice'); if (d) { d.classList.toggle('on', WH.rnd); d.setAttribute('aria-pressed', String(WH.rnd)); } const [a, b] = spinRange(); if ($('#paSpinMin') && document.activeElement !== $('#paSpinMin')) $('#paSpinMin').value = a; if ($('#paSpinMax') && document.activeElement !== $('#paSpinMax')) $('#paSpinMax').value = b; }
const A = () => S.adm || S.pub;
const lotsMap = () => new Map((A()?.lots || []).map(l => [l.id, l]));
const lotLabel = id => { const l = lotsMap().get(id); return l ? `#${l.num} ${l.name}` : '—'; };
const accepting = () => { const a = A()?.auction; return !!a && (['running', 'paused'].includes(a.status) || (a.status === 'idle' && a.accepting)); };

let admT;
function connect() {
  const es = new EventSource(API + '/auc/events');
  es.onmessage = ev => {
    let d; try { d = JSON.parse(ev.data); } catch { return; }
    if (!d) return;
    S.pub = d; S.off = Date.parse(d.now) - Date.now();
    if (S.isAdmin) { clearTimeout(admT); admT = setTimeout(loadAdmin, 50); }
    render();
  };
  es.addEventListener('spin', ev => { try { onSpin(JSON.parse(ev.data)); } catch {} });
}
async function loadAdmin() {
  if (S.busy) { clearTimeout(admT); admT = setTimeout(loadAdmin, 400); return; }
  const v = S.ver;
  try {
    const d = await aucApi('/auc/admin/state');
    if (S.busy || v !== S.ver) { clearTimeout(admT); admT = setTimeout(loadAdmin, 400); return; }
    S.adm = d; S.isAdmin = true; S.off = Date.parse(d.now) - Date.now();
    render();
  } catch (e) {
    if (e.status === 401 || e.status === 403) { S.isAdmin = false; S.adm = null; render(); }
  }
}

function rulesHtml(t) {
  return String(t || '').split(/\r?\n/).map(line => {
    let h = esc(line).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    if (/^#\s/.test(line)) return `<h3>${h.replace(/^#\s+/, '')}</h3>`;
    if (/^##\s/.test(line)) return `<h4>${h.replace(/^##\s+/, '')}</h4>`;
    return line.trim() ? `<p>${h}</p>` : '';
  }).join('');
}

function render() {
  const d = A(); if (!d) return;
  const a = d.auction;
  document.querySelectorAll('[data-adm]').forEach(el => { el.hidden = !S.isAdmin; });
  if (!S.isAdmin && !['lots', 'wheel'].includes(S.tab)) S.tab = 'lots';
  document.querySelectorAll('#tabs [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === S.tab));
  $('#aTitle').textContent = a.title;
  const ch = $('#aStatus');
  if (ch) { ch.textContent = a.status === 'idle' && a.accepting ? 'приём донатов' : (AST[a.status] || a.status); ch.className = 'chip ' + (a.status === 'idle' && a.accepting ? 'accept' : a.status); }
  const at = $('#aTotal'); if (at) at.textContent = `${fmt(d.total)} б.`;
  const lft = $('#lfTotal'); if (lft) lft.innerHTML = `<span class="dim">Всего:</span> <b>${fmt(d.total)}</b> <span class="dim">₽</span>`;
  const rh = rulesHtml(d.config?.rules);
  if ($('#rules').dataset.h !== rh) { $('#rules').innerHTML = rh; $('#rules').dataset.h = rh; }
  $('#lotCount').textContent = `${d.lots.length} ${plural(d.lots.length, 'лот', 'лота', 'лотов')}`;
  { const pa = curTheme() === 'pointauc', eb = $('#eyeBtn'); eb.classList.toggle('off', pa ? !S.view.total : S.view.hide); eb.title = pa ? (S.view.total ? 'Скрыть общую сумму' : 'Показать общую сумму') : 'Скрыть суммы'; }
  document.body.classList.toggle('hide-sums', S.view.hide);
  document.body.classList.toggle('no-pct', !S.view.pct);
  document.body.classList.toggle('no-bars', !S.view.bars);
  document.body.classList.toggle('pa-no-rules', !S.view.rules);
  document.body.classList.toggle('pa-compact', !!S.view.compact);
  document.body.classList.toggle('no-total', !S.view.total);
  document.body.classList.toggle('show-elapsed', !!S.view.elapsed);
  document.body.classList.toggle('show-names', !!S.view.names);
  document.body.classList.toggle('tab-page', ['settings', 'history', 'bids', 'wallets'].includes(S.tab));
  document.querySelectorAll('[data-pa]').forEach(b => b.classList.toggle('on', !!S.view[b.dataset.pa]));
  const wheel = S.tab === 'wheel';
  document.body.classList.toggle('tab-wheel', wheel); $('#wapp').hidden = !wheel;
  renderView(); if (!wheel) renderRight(); tickClock();
  if (S.isAdmin && WH.auto && S.prevStatus === 'running' && ((a.status === 'paused' && (a.left_ms || 0) <= 0) || a.status === 'ended') && !WH.spinning) { setTab('wheel'); setTimeout(doSpin, 700); }
  S.prevStatus = a.status; S.ready = true;
}

function tickClock() {
  const a = A()?.auction; if (!a) return;
  const now = Date.now() + S.off;
  let left = null, el = 0;
  if (a.status === 'running' && a.ends_at) left = (Date.parse(a.ends_at) - now) / 1000;
  else if (a.status === 'paused') left = (a.left_ms || 0) / 1000;
  if (a.started_at) el = ((a.ended_at && a.status !== 'running' && a.status !== 'paused' ? Date.parse(a.ended_at) : now) - Date.parse(a.started_at)) / 1000;
  const big = $('#timer');
  const target = left ?? (a.status === 'idle' ? S.startSec : 0);
  const tnow = performance.now(), dt = Math.min(500, tnow - (S.shownAt || tnow)); S.shownAt = tnow;
  let shown = target, jump = false;
  if (S.ready && S.shown != null && S.shownFor === a.id && Math.abs(target - S.shown) > 1.2) {
    shown = target + (S.shown - target) * Math.pow(0.8, dt / 16.7); jump = Math.abs(target - shown) > 1.2;
    if (!jump) shown = target;
  }
  S.shown = shown; S.shownFor = a.id;
  const txt = (el2, t) => { if (el2.textContent !== t) el2.textContent = t; };
  txt(big, mmss(shown));
  const cls = 'clock-big ' + (a.status === 'running' ? (left <= 30 ? 'low' : 'run') : 'idle') + (jump ? ' jump' : '');
  if (big.className !== cls) big.className = cls;
  txt($('#limit'), left == null ? (a.status === 'idle' ? mmss(shown) : mmss(el)) : mmss(el + shown));
  txt($('#elapsed'), mmss(el));
  const p = $('#playBtn'); const run = a.status === 'running';
  p.classList.toggle('on', run);
  const icon = run ? '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l10-6.5z"/></svg>';
  if (p.dataset.i !== String(run)) { p.innerHTML = icon; p.dataset.i = String(run); }
  p.disabled = false;
}
(function frame() { tickClock(); requestAnimationFrame(frame); })();
setInterval(tickClock, 500);

function renderView() {
  const v = $('#view'); const t = S.tab;
  if (t === 'wheel') return renderWheelTab();
  if (t === 'lots') return renderLots(v);
  if (v.dataset.tab !== t) { v.dataset.tab = t; v.className = 'pane'; v.style.cssText = ''; v.innerHTML = ''; }
  if (t === 'bids') return v.innerHTML = bidsHtml();
  if (t === 'wallets') return v.innerHTML = walletsHtml();
  if (t === 'history') { if (!v.querySelector('.hs-top')) { v.classList.add('hs-pane'); loadStats(); } return; }
  if (t === 'settings') {
    v.classList.add('st-pane');
    const key = JSON.stringify([S.adm?.config, S.adm?.integrations, S.adm?.streamer, S.view, S.qSort, curTheme()]);
    if (!$('#setForm') || (v._stKey !== key && !v.contains(document.activeElement))) { v.innerHTML = settingsHtml(); v._stKey = key; }
  }
}

function leave(el) {
  if (el.classList.contains('leaving')) return;
  el.style.height = el.offsetHeight + 'px'; el.classList.add('leaving');
  requestAnimationFrame(() => { el.style.height = '0px'; el.style.opacity = '0'; el.style.paddingTop = el.style.paddingBottom = '0px'; el.style.marginTop = '-4px'; });
  el.style.minHeight = '0px';
  setTimeout(() => el.remove(), 330);
}
function keyed(box, items, keyOf, build, update, emptyHtml) {
  box.querySelectorAll(':scope > .empty').forEach(e => { if (items.length) e.remove(); });
  const old = new Map([...box.children].filter(c => c.dataset.k && !c.classList.contains('leaving')).map(c => [c.dataset.k, c]));
  if (!items.length) {
    old.forEach(leave);
    // надпись «пусто» — только когда уходящие строки исчезнут, иначе она прыгает вверх
    const put = () => {
      if ([...box.children].some(c => c.dataset.k && !c.classList.contains('leaving'))) return;
      const e = box.querySelector(':scope > .empty');
      if (!e) box.insertAdjacentHTML('beforeend', emptyHtml); else if (e.outerHTML !== emptyHtml) e.outerHTML = emptyHtml;
    };
    if (box.querySelector(':scope > .leaving')) { clearTimeout(box._emptyT); box._emptyT = setTimeout(put, 340); } else put();
    return;
  }
  const first = new Map(); old.forEach((el, k) => first.set(k, el.getBoundingClientRect().top));
  const keep = new Set(); let prev = null;
  for (const it of items) {
    const k = String(keyOf(it)); keep.add(k);
    let el = old.get(k);
    if (!el) { el = build(it); el.dataset.k = k; if (S.ready) { el.classList.add('enter'); el.addEventListener('animationend', () => el.classList.remove('enter'), { once: true }); } }
    update(el, it);
    const want = prev ? prev.nextSibling : box.firstChild;
    if (want !== el) box.insertBefore(el, want);
    prev = el;
  }
  old.forEach((el, k) => { if (!keep.has(k)) leave(el); });
  old.forEach((el, k) => {
    if (!keep.has(k)) return;
    const dy = first.get(k) - el.getBoundingClientRect().top; if (Math.abs(dy) < 1) return;
    el.style.transition = 'none'; el.style.transform = `translateY(${dy}px)`;
    requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transition = 'transform .5s cubic-bezier(.2,.7,.2,1)'; el.style.transform = ''; }));
  });
}
function tween(el, to, f = fmt) {
  to = Number(to) || 0;
  const from = el._v ?? to; el._v = to;
  cancelAnimationFrame(el._raf);
  if (from === to || !S.ready) { el.textContent = f(to); return; }
  const t0 = performance.now(), d = 650;
  const whole = Number.isInteger(from) && Number.isInteger(to);
  const step = now => { const p = Math.min(1, (now - t0) / d); const x = from + (to - from) * (1 - Math.pow(1 - p, 3)); el.textContent = f(whole && p < 1 ? Math.round(x) : x); if (p < 1) el._raf = requestAnimationFrame(step); };
  el._raf = requestAnimationFrame(step);
  const row = el.closest('.lrow');
  if (row && to > from) { row.classList.add('bump'); clearTimeout(row._bt); row._bt = setTimeout(() => row.classList.remove('bump'), 800); }
}

const LOT_ACTS = id => `<button class="ib" data-act="lotPlus" data-id="${id}" title="Прибавить" aria-label="Добавить баллы">+</button><input class="pa-only pa-extra" type="number" step="any" inputmode="decimal" placeholder="₽" data-extra="${id}" aria-label="Прибавить к лоту"><button class="ib" data-act="lotDel" data-id="${id}" title="Удалить слот" aria-label="Удалить"><svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg></button><button class="ib" data-act="lotRename" data-id="${id}" title="Дополнительно / Переименовать" aria-label="Переименовать"><svg class="pa-hide" viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg><svg class="pa-only pa-fill" viewBox="0 0 24 24"><path d="M6 10c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2m12 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2m-6 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2"/></svg></button>`;
function renderLots(v) {
  if (v.dataset.tab !== 'lots') {
    v.dataset.tab = 'lots'; v.className = 'lots-view';
    v.innerHTML = `<div class="lots-top"><div class="thead"><span class="c">N</span><span class="c hash">#</span><span>Название</span><input id="lotSearch" type="search" placeholder="Поиск среди лотов…" aria-label="Поиск лота" value="${esc(S.search)}"><span class="r">Сумма</span></div>
      <form class="addbar" data-form="lotAdd">
        <input class="in" name="name" maxlength="80" placeholder="Название нового лота" aria-label="Название лота" autocomplete="off">
        <input class="in sum-in" name="sum" type="number" step="any" min="0" inputmode="decimal" placeholder="₽" aria-label="Сумма">
        <select class="in" name="unit" aria-label="Единица"><option value="pts">б.</option><option value="RUB">₽</option></select>
        <button class="add-btn">+ Добавить лот</button>
      </form></div>
      <div class="tbody" id="lotRows"></div>`;
  }
  const f = $('.addbar', v);
  if (f) {
    f.hidden = !S.isAdmin;
    f.classList.toggle('is-closed', A().auction.status === 'closed');
    f.querySelectorAll('input,select,button').forEach(x => { x.disabled = false; });
  }
  const d = A(); const all = d.lots;
  const max = Math.max(1, ...all.map(l => +l.total)); const sum = all.reduce((s, l) => s + +l.total, 0) || 1;
  const q = S.search.trim().toLowerCase();
  const lots = q ? all.filter(l => l.name.toLowerCase().includes(q) || String(l.num) === q.replace('#', '')) : all;
  const win = d.auction.winner_lot;
  keyed($('#lotRows'), lots, l => l.id,
    l => { const el = document.createElement('div'); el.className = 'lrow'; el.dataset.lot = l.id;
      el.innerHTML = `<span class="bar"></span><span class="c n"></span><span class="c hash"></span><span class="nm"></span><span class="acts"></span><span class="r sum"><b></b><small></small></span>`; return el; },
    (el, l) => {
      el.classList.toggle('win', win === l.id);
      $('.bar', el).style.width = (+l.total / max * 100).toFixed(1) + '%';
      $('.n', el).textContent = all.indexOf(l) + 1; $('.hash', el).textContent = l.num; if (!el._editing) { const dn = S.view.names && S.isAdmin ? lotDonors(l.id) : []; const h = lotNameHtml(l.name) + (dn.length ? `<small class="donors">${esc(dn.slice(0, 6).join(', '))}${dn.length > 6 ? ` и ещё ${dn.length - 6}` : ''}</small>` : ''); if (el._nmh !== h) { $('.nm', el).innerHTML = h; el._nmh = h; } }
      $('.nm', el).classList.toggle('nm-can', S.isAdmin); $('.nm', el).title = S.isAdmin ? 'Нажми, чтобы переименовать' : '';
      if (el._adm !== S.isAdmin) { $('.acts', el).innerHTML = S.isAdmin ? LOT_ACTS(l.id) : ''; el._adm = S.isAdmin; }
      $('.sum', el).classList.toggle('sum-can', S.isAdmin); $('.sum', el).title = S.isAdmin ? 'Нажми, чтобы изменить сумму' : '';
      if (el._sumHold != null && Math.abs(+l.total - el._sumHold) > .001 && Date.now() < el._sumHoldT) { /* ждём подтверждения сервера */ }
      else if (!el._sumEdit) { el._sumHold = null; tween($('.sum b', el), +l.total); }
      $('.sum small', el).textContent = (+l.total / sum * 100).toFixed(1) + '%';
    },
    `<div class="empty">${q ? 'Ничего не нашлось' : 'Лотов пока нет — добавьте первый'}</div>`);
}

function startSumEdit(sumEl) {
  const row = sumEl.closest('.lrow'), id = Number(row?.dataset.lot), l = lotsMap().get(id);
  if (!l || row._sumEdit) return;
  row._sumEdit = true;
  const b = $('b', sumEl), was = +l.total; b.hidden = true;
  sumEl.insertAdjacentHTML('afterbegin', '<input class="sum-edit" type="text" inputmode="decimal" autocomplete="off" aria-label="Сумма лота">');
  const inp = $('.sum-edit', sumEl); inp.value = String(was);
  inp.focus(); const n = inp.value.length; inp.setSelectionRange(n, n);   // курсор в конец, как в pointauc
  const val = () => { const v = Number(inp.value.replace(/\s/g, '').replace(',', '.')); return Number.isFinite(v) && v >= 0 ? Math.round(v * 100) / 100 : null; };
  const showTotal = v => { const lft = $('#lfTotal'); if (lft) lft.innerHTML = `<span class="dim">Всего:</span> <b>${fmt(+A().total - was + v)}</b> <span class="dim">₽</span>`; };
  inp.addEventListener('input', () => { inp.value = inp.value.replace(/[^\d.,]/g, ''); const v = val(); if (v != null) showTotal(v); });
  let done = false;
  const finish = async save => {
    if (done) return; done = true;
    const v = val(); inp.remove(); b.hidden = false; row._sumEdit = false;
    if (!save || v == null || v === was) { showTotal(was); return; }
    cancelAnimationFrame(b._raf); b._v = v; b.textContent = fmt(v);   // сразу новое число, без прокрутки
    row._sumHold = v; row._sumHoldT = Date.now() + 4000;
    try { await admDo({ a: 'lot', op: 'total', id, name: String(v) }); }
    catch (err) { row._sumHold = null; b._v = was; b.textContent = fmt(was); showTotal(was); toast(err.message, true); }
  };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); finish(true); } else if (e.key === 'Escape') { e.preventDefault(); finish(false); } });
  inp.addEventListener('blur', () => finish(true));
}

function startLotEdit(nm) {
  const row = nm.closest('.lrow'), id = Number(row?.dataset.lot), l = lotsMap().get(id);
  if (!l || row._editing) return;
  row._editing = true;
  nm.innerHTML = `<input class="nm-edit" maxlength="80" aria-label="Название лота" autocomplete="off">`;
  const inp = nm.firstChild; inp.value = l.name; inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length);
  let done = false;
  const finish = async save => {
    if (done) return; done = true;
    const v = inp.value.trim();
    row._editing = false; row._nmh = null;
    nm.innerHTML = lotNameHtml(save && v ? v : l.name);
    if (save && v && v !== l.name) {
      try { await admDo({ a: 'lot', op: 'rename', id, name: v }); } catch (err) { nm.textContent = l.name; toast(err.message, true); }
    }
  };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); finish(true); } else if (e.key === 'Escape') { e.preventDefault(); finish(false); } });
  inp.addEventListener('blur', () => finish(true));
}

function normTxt(s) {
  return String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9#]+/gi, ' ').trim();
}
function bigrams(s) {
  const m = new Map();
  for (let i = 0; i < s.length - 1; i++) { const g = s.slice(i, i + 2); m.set(g, (m.get(g) || 0) + 1); }
  return m;
}
function findSimilarLot(msg, lots) {
  const m = normTxt(msg);
  if (!m || !lots?.length) return null;
  const numM = m.match(/#(\d+)/);
  if (numM) { const byNum = lots.find(l => l.num === Number(numM[1])); if (byNum) return byNum; }
  const mClean = m.replace(/#\d+/g, '').trim();
  if (mClean.length < 2) return null;
  const mWords = mClean.split(' ').filter(w => w.length >= 2);
  const mBi = bigrams(mClean.replace(/\s+/g, ''));
  let best = null, bestScore = 0;
  for (const l of lots) {
    const ln = normTxt(l.name);
    if (!ln) continue;
    let sc = 0;
    if (mClean === ln) sc = 1;
    else if (mClean.length >= 3 && (ln.includes(mClean) || mClean.includes(ln))) {
      sc = 0.8 + 0.15 * (Math.min(mClean.length, ln.length) / Math.max(mClean.length, ln.length));
    } else {
      const lWords = ln.split(' ').filter(w => w.length >= 2);
      let hits = 0;
      for (const w of mWords) {
        if (lWords.some(lw => lw === w || (w.length >= 3 && (lw.startsWith(w) || w.startsWith(lw))))) hits++;
      }
      const wordSc = mWords.length && lWords.length ? hits / Math.max(mWords.length, lWords.length) : 0;
      const lBi = bigrams(ln.replace(/\s+/g, ''));
      let inter = 0, tot = 0;
      mBi.forEach((c, g) => { tot += c; inter += Math.min(c, lBi.get(g) || 0); });
      lBi.forEach(c => { tot += c; });
      const dice = tot ? (2 * inter) / tot : 0;
      sc = Math.max(wordSc * 0.85, dice);
    }
    if (sc > bestScore) { bestScore = sc; best = l; }
  }
  return bestScore >= 0.35 ? best : null;
}
// «Добавить все»: ставка идёт на лот с точно таким же названием (без учёта регистра и лишних пробелов), иначе — новым лотом
const bidText = b => String(b.message || b.meta?.message || '').replace(/\s+/g, ' ').trim().slice(0, 80);
const sameKey = s => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase().replace(/ё/g, 'е');
async function addAllBids() {
  const q = (S.adm?.bids || []).filter(b => b.status === 'queue' && bidText(b)).sort((x, y) => x.id - y.id);
  if (!q.length) return toast('Нет ставок с текстом', true);
  const map = new Map();
  (A().lots || []).forEach(l => { const k = sameKey(l.name); if (!map.has(k)) map.set(k, l.id); });
  let toOld = 0, made = 0, fail = 0;
  await batch(async () => {
    for (const b of q) {
      const name = bidText(b), k = sameKey(name);
      try {
        let id = map.get(k);
        if (id == null) { id = (await aucApi('/auc/admin/do', { a: 'lot', op: 'add', name })).id; map.set(k, id); made++; } else toOld++;
        await aucApi('/auc/admin/do', { a: 'assign', bid: b.id, lot: id });
      } catch (e) { fail++; }
    }
  });
  toast(`Добавлено: ${q.length - fail} (новых лотов ${made}, в существующие ${toOld})${fail ? `, ошибок ${fail}` : ''}`, !!fail);
}
function donHtml(b, opts, lots, idx = -1) {
  const msg = b.message || b.meta?.message || '';
  const unit = b.orig_amount != null && !['manual', 'wallet'].includes(b.source) ? `${fmt(b.orig_amount)} ${esc(b.orig_unit || '')}` : '';
  const sim = S.isAdmin && b.status === 'queue' ? findSimilarLot(msg, lots) : null;
  const isQ = S.isAdmin && b.status === 'queue';
  return `${isQ ? `<span class="pa-only pa-bh"><span class="pa-bt">${fmt(b.points)} ${esc(b.user_name)}</span><button class="pa-bx" data-act="dismiss" data-id="${b.id}" title="Удалить" aria-label="Удалить">✕</button></span>` : ''}
    <span class="who${isQ ? ' pa-hide' : ''}">${esc(b.user_name)}</span><span class="amt${isQ ? ' pa-hide' : ''}">+${fmt(b.points)}${unit ? `<small>${unit}</small>` : ''}</span>
    ${msg ? `<span class="msg">${esc(msg)}</span>` : ''}
    <span class="meta${isQ ? ' pa-hide' : ''}"><span class="src ${b.source}">${SRC[b.source]}</span>${b.status !== 'queue' ? `<span class="st ${b.status}">${ST[b.status]}</span>${b.lot_id ? ' ' + esc(lotLabel(b.lot_id)) : ''}` : ''}<span>${time(b.created_at)}</span>${b.refund_to ? `<span>→ ${esc(b.refund_to)}</span>` : ''}</span>
    ${isQ ? `<span class="q-btns">${sim ? `<button class="btn sm ok q-sim" data-act="assignSim" data-id="${b.id}" data-lot="${sim.id}" title="Вкинуть в похожий лот #${sim.num} «${esc(sim.name)}»"><span class="pa-hide">→ #${sim.num} ${esc(sim.name)}</span><span class="pa-only">К ${esc(sim.name)}</span></button>` : ''}<span class="pa-split"><button class="btn sm outline q-new" data-act="assignNew" data-id="${b.id}" title="${msg ? `Создать новый лот «${esc(msg.slice(0, 60))}»` : 'Создать новый лот'}">${idx === 0 ? '<kbd class="pa-only pa-hk">1</kbd>' : ''}<span class="pa-hide">+ Новый лот</span><span class="pa-only">Новый</span></button><span class="pa-only pa-rnd-w"><button type="button" class="pa-drop" data-act="rndMenu" data-id="${b.id}" title="Ещё" aria-label="Ещё" aria-haspopup="true">▾</button></span></span><button class="ib bad pa-hide" data-act="dismiss" data-id="${b.id}" title="Удалить из ожидающих (без возврата)" aria-label="Удалить">✕</button></span><span class="acts pa-hide"><select data-assign="${b.id}" aria-label="Поставить на лот"><option value="">На лот…</option>${opts}</select><button class="ib" data-act="refund" data-id="${b.id}" title="Вернуть" aria-label="Вернуть">↩</button></span>` : ''}
    ${S.isAdmin && b.status === 'failed' ? `<span class="acts"><button class="btn sm" data-act="retry">Повторить</button><button class="btn sm ghost" data-act="markDone" data-id="${b.id}">Уже вернул</button></span>` : ''}`;
}
const PA_SVCS = [
  { id: 'da', title: 'DonationAlerts', sym: '₽', connected: d => !!d.integrations?.da?.name,
    logo: '<svg class="pa-plogo" viewBox="0 0 69 80" title="DonationAlerts"><path fill="#f57507" stroke="none" d="M34.86 46.59h-5.42a1.1 1.1 0 0 1-1.11-1.1l.48-4.89a1.1 1.1 0 0 1 1.11-.91h5.42a1.1 1.1 0 0 1 1.11 1.1l-.48 4.88a1.1 1.1 0 0 1-1.11.92zm.87-9.57h-5.52a1.1 1.1 0 0 1-1.11-1.06l1.5-16.51a1.1 1.1 0 0 1 1.11-.94h5.52a1.1 1.1 0 0 1 1.1 1.06l-1.54 16.52a1.1 1.1 0 0 1-1.06.93zm32.46-19.25c.59.68.88 1.57.8 2.46l-2.16 24.53c-.07.8-.43 1.55-1.01 2.11L48.17 63.91a3.3 3.3 0 0 1-2.35.94H27.04L10.5 80l1.28-15.16H3.37A3.37 3.37 0 0 1 .01 61.2L5.15 3.01A3.38 3.38 0 0 1 8.5 0h42.83c.99 0 1.92.43 2.56 1.17l14.3 16.6zM55.11 40.08l1.37-15.14a3.3 3.3 0 0 0-.86-2.45l-8.07-9.25a3.3 3.3 0 0 0-2.54-1.16H19.6a3.38 3.38 0 0 0-3.36 3.01l-3.03 34.07a3.37 3.37 0 0 0 3.36 3.64h24.99c.87 0 1.7-.33 2.33-.92l10.21-9.67c.59-.56.94-1.32 1.01-2.13z"/></svg>' },
  { id: 'donatello', title: 'Donatello', sym: '₴', connected: d => !!d.integrations?.donatello?.connected,
    logo: '<svg class="pa-plogo" viewBox="0 0 64 64" title="Donatello"><circle fill="#ffc21a" stroke="none" cx="32" cy="32" r="30"/><path fill="#1d4fd7" stroke="none" d="M32 49s-15-9.2-15-20.1C17 23.4 21.2 19 26.3 19c2.6 0 4.6 1.3 5.7 3.2 1.1-1.9 3.1-3.2 5.7-3.2C42.8 19 47 23.4 47 28.9 47 39.8 32 49 32 49z"/></svg>' },
  { id: 'twitch', title: 'Twitch — баллы канала', sym: '✦', connected: d => !!d.integrations?.twitch?.login,
    logo: '<svg class="pa-plogo" viewBox="0 0 2400 2800" title="Twitch"><path fill="#9146ff" stroke="none" d="M500 0 0 500v1800h600v500l500-500h400l900-900V0H500zm1700 1300-400 400h-400l-350 350v-350H600V200h1600v1100z"/><rect fill="#9146ff" stroke="none" x="1700" y="550" width="200" height="600"/><rect fill="#9146ff" stroke="none" x="1150" y="550" width="200" height="600"/></svg>' },
  { id: 'site', title: 'Puzocoins', sym: '<svg class="pa-coin" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="#f5c542" stroke="#b8860b" stroke-width="1.5"/><circle cx="12" cy="12" r="6" fill="none" stroke="#b8860b" stroke-width="1.3"/><path d="M12 8.4l1.1 2.3 2.5.3-1.8 1.7.5 2.5L12 14l-2.3 1.2.5-2.5-1.8-1.7 2.5-.3z" fill="#b8860b"/></svg>', connected: d => d.config?.site_enabled !== false,
    logo: '<img class="pa-plogo" src="https://renah0cki.xyz/logo.png" alt="Puzocoins" title="Puzocoins">' },
  { id: 'donatepay', title: 'DonatePay', sym: '₽', connected: d => !!d.integrations?.donatepay?.connected,
    logo: '<svg class="pa-plogo wide" viewBox="0 0 29 15" title="DonatePay"><path fill="#44AB4F" stroke="none" d="M21.063 5.802a.91.91 0 1 1 1.832 0 .91.91 0 0 1-1.832 0zm-1.984 1.957a.91.91 0 1 1 1.831 0 .91.91 0 0 1-1.831 0zm4.884-.904a.91.91 0 1 1 0 1.807.91.91 0 0 1 0-1.807zm-2.9 2.861a.91.91 0 1 1 1.832 0 .91.91 0 0 1-1.832 0z"/><path fill="#44AB4F" stroke="none" fill-rule="evenodd" d="M15.704 11.208C17.135 13.245 18.946 14.834 21.903 14.834 25.816 14.834 29 11.694 29 7.834S25.81.834 21.903.834c-2.175 0-3.859.918-5.1 2.189-1.215 1.243-2.068 2.788-2.909 4.313l-.084.153c-.86 1.557-1.729 3.077-2.758 4.138-.514.53-1.057.965-1.7 1.264-.645.301-1.375.46-2.255.46-3.1 0-5.592-2.459-5.592-5.517 0-3.043 2.507-5.516 5.592-5.516 2.504 0 3.992 1.398 5.237 3.266.263-.456.543-.92.84-1.39C11.764 2.293 9.96.835 7.097.835 3.184.834 0 3.974 0 7.834s3.19 7 7.097 7c2.155 0 3.838-.918 5.067-2.189.83-.857 1.488-1.862 2.093-2.908l.28-.485.257.497c.195.377.574 1.007.91 1.459zm.647-1.69c1.31 2.135 2.844 3.832 5.552 3.832 3.085 0 5.593-2.473 5.593-5.516 0-3.059-2.492-5.516-5.593-5.516-1.807 0-2.97.646-4.02 1.722-.857.876-1.65 2.257-2.35 3.497l-.054.096.02.108c.047.236.207.579.366.889.166.323.354.655.486.888z"/><path fill="#44AB4F" stroke="none" d="M6.41 5.35h1.222v1.807h1.831V8.36H7.632v1.806H6.41V8.361H4.579V7.157H6.41z"/></svg>' },
  { id: 'donatex', title: 'DonateX', sym: '₽', connected: d => !!d.integrations?.donatex?.connected,
    logo: '<svg class="pa-plogo" viewBox="0 0 2000 2000" title="DonateX"><circle fill="#020203" stroke="none" cx="1000" cy="996" r="820"/><path fill="#5d7be8" stroke="none" d="M1000.3 847.9 770.6 560c-7.6-9.5-19.1-15-31.3-15.1l-225-.1 364.4 455.4 121.6 152 232.6 290.7c7.7 9.6 19.3 15.1 31.6 15l221.2-2L1122 1000.3z"/><path fill="#b172f4" stroke="none" d="M1125.4 960.1c4.1 4.8 18.3 3.5 22.3-1.3l344.2-414.9-216.4.1c-11.7 0-22.8 5.5-30.1 15.1L1028.1 827c-3.5 4.3-3.4 10.5.2 14.8z"/><path fill="#4fa2f1" stroke="none" d="M857.3 1033.5c-6.3-7.6-18-7.7-24.4-.1l-355.6 423.3 216.4-.3c11.8.1 26.5-9.1 33.9-18.6l223.9-269.6c3.4-4.2 6.6-12.7 3.2-16.9z"/></svg>' },
];
function renderPaIntegrations() {
  const d = S.adm; if (!d) return;
  const pillsEl = $('#paPills'), cardEl = $('#paConnectCard'), logosEl = $('#paConnectLogos');
  if (!pillsEl || !cardEl || !logosEl) return;
  const conn = PA_SVCS.filter(s => s.connected(d));
  const unconn = PA_SVCS.filter(s => !s.connected(d));
  const ph = conn.map(s => `<button type="button" class="pa-pill${S.fltSvc[s.id] !== false ? ' on' : ''}" data-pa-svc="${s.id}" title="${esc(s.title)}"><i class="pa-dot"></i><span class="pa-pcur">${s.sym}</span>${s.logo}</button>`).join('');
  if (pillsEl.dataset.h !== ph) { pillsEl.innerHTML = ph; pillsEl.dataset.h = ph; }
  pillsEl.hidden = !conn.length;
  const lh = unconn.map(s => s.logo.replace('class="pa-plogo ', 'class="').replace('class="pa-plogo"', '')).join('');
  if (logosEl.dataset.h !== lh) { logosEl.innerHTML = lh; logosEl.dataset.h = lh; }
  cardEl.hidden = !unconn.length;
}
function renderRight() {
  document.querySelectorAll('.seg2 button').forEach(b => b.classList.toggle('on', b.dataset.q === S.q));
  const d = A();
  const bids = S.isAdmin ? (S.adm?.bids || []) : (d.recent || []);
  const pending = bids.filter(b => b.status === 'queue');
  $('#qN').textContent = pending.length || '';
  const aa = $('#addAll'); if (aa) aa.hidden = !(S.isAdmin && S.q === 'wait' && pending.some(b => bidText(b)));
  let list = S.q === 'wait' ? pending : bids.filter(b => b.status !== 'queue');
  list = list.filter(b => (PTS.has(b.source) ? S.flt.pts : S.flt.don) && (b.source in S.fltSvc ? S.fltSvc[b.source] !== false : true));
  list = list.slice().sort((x, y) => S.qSort === 'old' ? x.id - y.id : y.id - x.id).slice(0, 150);
  const a = d.auction;
  const empty = S.q === 'wait' && S.isAdmin && !accepting() && a.status === 'idle'
    ? `<div class="empty"><b>Донатов пока нет</b><p>Включите приём — донаты и баллы будут приходить до старта таймера.</p><button class="btn outline" data-act="acceptOn">Начать принимать донаты</button></div>`
    : `<div class="empty"><b>${S.q === 'wait' ? 'Ожидающих нет' : 'Пока пусто'}</b>${S.q === 'wait' ? '<p>Сюда попадают донаты без понятного лота. Перетащите донат на лот или выберите лот из списка.</p>' : ''}</div>`;
  const fresh = Date.now() + S.off - 15000;
  const opts = d.lots.slice().sort((x, y) => x.num - y.num).map(l => `<option value="${l.id}">#${l.num} ${esc(l.name)}</option>`).join('');
  keyed($('#dlist'), list, b => S.q + b.id,
    () => document.createElement('div'),
    (el, b) => {
      el.className = 'don don-' + (b.source || 'manual') + (b.status === 'queue' ? ' don-q' : '') + (Date.parse(b.created_at) > fresh ? ' fresh' : '') + (el.classList.contains('enter') ? ' enter' : '');
      if (S.isAdmin && b.status === 'queue') { el.draggable = true; el.dataset.bid = b.id; } else { el.draggable = false; delete el.dataset.bid; }
      const h = donHtml(b, opts, d.lots, list.indexOf(b));
      if (el._h !== h && !el.contains(document.activeElement)) { el.innerHTML = h; el._h = h; }
    }, empty);
  if (S.isAdmin && S.adm) {
    const c = S.adm.config;
    const ac = $('#autoCreate'); if (ac && document.activeElement !== ac) ac.checked = c.auto_add === 'create';
    $('#qSort').value = S.qSort;
    $('#acceptTg').checked = !!a.accepting || ['running', 'paused'].includes(a.status);
    $('#acceptTg').disabled = ['running', 'paused', 'ended', 'closed'].includes(a.status);
    $('#noRefTg').checked = !!c.no_refund;
    document.querySelectorAll('.flt').forEach(b => b.classList.toggle('on', S.flt[b.dataset.flt]));
    renderPaIntegrations();
  }
}

const LOGO = 'https://renah0cki.xyz/logo.png';
const DEFAULT_PRESETS = [
  { id: 'watch', title: 'Просмотровый', rules: '# Просмотровый аукцион\nКидайте видео/ролики без запрещёнки Twitch.', start_min: 15, mode: 'normal', no_refund: false, reroll_on: false, reroll_price: 500, reroll_sec: 60, reroll_x2: false },
  { id: 'all',   title: 'Аук на всё',   rules: '# Аукцион на всё\nЛюбые лоты в рамках правил Twitch.', start_min: 60, mode: 'normal', no_refund: false, reroll_on: false, reroll_price: 1000, reroll_sec: 60, reroll_x2: true },
  { id: 'movie', title: 'Аук на фильм', rules: '# Аукцион на фильм\nЗагадывайте фильмы, аниме или сериалы.', start_min: 30, mode: 'normal', no_refund: false, reroll_on: true, reroll_price: 1000, reroll_sec: 60, reroll_x2: true },
  { id: 'game',  title: 'Игровой аук',  rules: '# Игровой аукцион\nИгры на прохождение или челлендж.', start_min: 30, mode: 'normal', no_refund: false, reroll_on: false, reroll_price: 1000, reroll_sec: 60, reroll_x2: false },
];
function getPresets() {
  const saved = A()?.config?.wheel?.presets;
  return Array.isArray(saved) && saved.length ? saved : DEFAULT_PRESETS;
}
function activePreset() {
  const list = getPresets();
  const aid = A()?.config?.wheel?.active_preset;
  return list.find(p => p.id === aid) || list.find(p => p.title === A()?.auction?.title) || list[0];
}
async function applyPreset(p) {
  if (!p) return;
  WH.rerollCount = 0;
  if (p.start_min != null && p.start_min >= 0) { setStartSec(Math.max(0, Math.min(600, Math.round(p.start_min))) * 60); }
  const wheelPatch = {
    active_preset: p.id,
    mode: p.mode === 'elim' ? 'elim' : 'normal',
    reroll_on: !!p.reroll_on,
    reroll_price: Math.max(0, Number(p.reroll_price) || 0),
    reroll_sec: Math.max(5, Math.min(3600, Math.round(Number(p.reroll_sec) || 60))),
    reroll_x2: !!p.reroll_x2,
  };
  Object.assign(WH.local, wheelPatch);
  await batch(async () => {
    await admDo({ a: 'control', op: 'title', title: p.title });
    await admDo({ a: 'config', config: { rules: p.rules ?? '', no_refund: !!p.no_refund, wheel: wheelPatch } });
  });
  for (const k of Object.keys(wheelPatch)) delete WH.local[k];
  toast(`Пресет «${p.title}» применён`);
}
function openPresetEditor(p, isNew = false) {
  const c = wcfg(), cfg = A()?.config || {};
  const cur = isNew
    ? { id: 'p_' + Date.now().toString(36), title: '', rules: cfg.rules || '', start_min: S.startMin ?? 30, mode: c.mode || 'normal', no_refund: !!cfg.no_refund, reroll_on: !!c.reroll_on, reroll_price: c.reroll_price ?? 1000, reroll_sec: c.reroll_sec ?? 60, reroll_x2: !!c.reroll_x2 }
    : { ...p };
  const list = getPresets();
  const delBtn = !isNew && list.length > 1 ? `<button type="button" class="btn bad" data-act="presetDel" data-id="${esc(cur.id)}">Удалить</button>` : '';
  sheet(isNew ? 'Новый пресет' : `Пресет «${cur.title}»`, `
    <label class="field"><span>Название пресета</span><input class="in" name="title" maxlength="80" required placeholder="Например: Аук на фильм" value="${esc(cur.title)}"></label>
    <div class="rates">
      <label>Таймер (мин)<input class="in" name="start_min" type="number" min="0" max="600" inputmode="numeric" value="${esc(cur.start_min ?? 30)}"></label>
      <label>Режим колеса<select class="in" name="mode"><option value="normal" ${cur.mode !== 'elim' ? 'selected' : ''}>Обычный</option><option value="elim" ${cur.mode === 'elim' ? 'selected' : ''}>Выбывание</option></select></label>
    </div>
    <label class="check"><input type="checkbox" name="no_refund" ${cur.no_refund ? 'checked' : ''}><span>Без возврата баллов проигравшим</span></label>
    <label class="check"><input type="checkbox" name="reroll_on" ${cur.reroll_on ? 'checked' : ''}><span>Показывать «Реролл — сумма + таймер» над лотом</span></label>
    <div class="rates">
      <label>Сумма реролла (₽)<input class="in" name="reroll_price" type="number" min="0" step="any" inputmode="decimal" value="${esc(cur.reroll_price ?? 1000)}"></label>
      <label>Таймер реролла (сек)<input class="in" name="reroll_sec" type="number" min="5" max="3600" inputmode="numeric" value="${esc(cur.reroll_sec ?? 60)}"></label>
    </div>
    <label class="check"><input type="checkbox" name="reroll_x2" ${cur.reroll_x2 ? 'checked' : ''}><span>Умножать сумму ×2 при реролле</span></label>
    <label class="field" style="margin-top:8px"><span>Правила для этого пресета</span><textarea class="in" name="rules" maxlength="5000" rows="6" placeholder="# Заголовок, **жирный**">${esc(cur.rules || '')}</textarea></label>
    <div class="sheet-acts">${delBtn}<button class="btn ghost" value="cancel" formnovalidate>Отмена</button><button class="btn pri" value="ok">Сохранить</button></div>`,
    async f => {
      const title = String(f.get('title') || '').trim().slice(0, 80);
      if (!title) throw new Error('Укажи название пресета');
      const rawMin = f.get('start_min');
      const next = {
        id: cur.id, title,
        rules: String(f.get('rules') || ''),
        start_min: Math.max(0, Math.min(600, Math.round(rawMin === '' ? 0 : Number(rawMin) || 0))),
        mode: f.get('mode') === 'elim' ? 'elim' : 'normal',
        no_refund: f.get('no_refund') === 'on',
        reroll_on: f.get('reroll_on') === 'on',
        reroll_price: Math.max(0, Number(f.get('reroll_price')) || 0),
        reroll_sec: Math.max(5, Math.min(3600, Math.round(Number(f.get('reroll_sec')) || 60))),
        reroll_x2: f.get('reroll_x2') === 'on',
      };
      const curList = getPresets().map(x => ({ ...x }));
      const idx = curList.findIndex(x => x.id === next.id);
      if (idx >= 0) curList[idx] = next; else curList.push(next);
      await admDo({ a: 'config', config: { wheel: { presets: curList } } });
      await applyPreset(next);
    });
}

const WDEF = { mode: 'normal', elim_kind: 'new', split: 10, palette: 'rainbow', labels: 'radial', hide_sum: false, full_text: false, image: '', accel: false, sound: 'ticks', volume: 0.5, reroll_on: false, reroll_price: 1000, reroll_sec: 60, reroll_x2: false };
const PAL_NAMES = { pointauc: 'Обычный', rainbow: 'Радуга', ocean: 'Океан', sunset: 'Закат', forest: 'Лес', noir: 'Нуар', cyber: 'Кибер', pastel: 'Пастель', berry: 'Ягода', gold: 'Золото', ice: 'Лёд' };
const THEMES = [
  ['violet',   'Фиолетовый', '#a78bfa'],
  ['pointauc', 'PointAuc',   '#228be6'],
  ['ice',      'Лёд / Зима', '#6cc4ff'],
  ['emerald',  'Изумруд',    '#34d399'],
  ['sakura',   'Сакура',     '#f472b6'],
  ['sunset',   'Закат',      '#fb923c'],
  ['cyber',    'Киберпанк',  '#22d3ee'],
  ['gold',     'Золото',     '#fbbf24'],
];
const curTheme = () => ls.get('auc_theme') || 'violet';
function applyTheme(t) {
  if (!t || t === 'violet') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
  ls.set('auc_theme', t || 'violet');
  if (S.tab === 'wheel') renderWheelTab();
}
WH.local = {}; WH.out = new Set(); WH.lastSeg = null; WH.lastTick = 0; WH.msg = ''; WH.rerollCount = 0; WH.rerollAuc = null;
WH.wl = { num: ls.get('auc_wl_num') !== '0', pct: ls.get('auc_wl_pct') !== '0', sum: ls.get('auc_wl_sum') === '1' };
const wcfg = () => ({ ...WDEF, ...(A()?.config?.wheel || {}), ...WH.local });
const wheelPal = c => (curTheme() === 'pointauc' && !A()?.config?.wheel?.palette && !WH.local.palette) ? 'pointauc' : (c.palette || (curTheme() === 'pointauc' ? 'pointauc' : 'rainbow'));
const wheelSplit = c => Math.max(0.1, Math.min(1, (Number(c.split) || 10) / 10));
function syncCenterImg() {
  const src = wcfg().image || LOGO;
  const ci = $('#wCenterImg'); if (ci && ci.dataset.src !== src) { ci.dataset.src = src; ci.src = src; }
  const pr = $('#wImgPrev'); if (pr && pr.dataset.src !== src) { pr.dataset.src = src; pr.src = src; }
}
const STV = { all: null, loading: false, q: '' };
function stvUrl(e) {
  const h = e.host || e.data?.host;
  if (h?.url) {
    const base = h.url.startsWith('//') ? 'https:' + h.url : h.url;
    const files = (h.files || []).filter(f => f.format === 'WEBP' || /\.webp$/i.test(f.name));
    const pick = files.find(f => /^3x\./i.test(f.name)) || files.find(f => /^4x\./i.test(f.name)) || files.find(f => /^2x\./i.test(f.name)) || files[0];
    if (pick) return `${base}/${pick.name}`;
  }
  return `https://cdn.7tv.app/emote/${e.id}/3x.webp`;
}
function render7tv() {
  const grids = [$('#w7tvGrid'), $('#pa7tvGrid')].filter(Boolean);
  if (!grids.length) return;
  let html;
  if (STV.loading) html = '<div class="w7tv-msg">Загрузка 7TV…</div>';
  else {
    const ql = STV.q.toLowerCase();
    const list = (STV.all || []).filter(e => !ql || e.name.toLowerCase().includes(ql));
    if (!list.length) html = '<div class="w7tv-msg">Ничего не нашлось</div>';
    else {
      const cur = wcfg().image || '';
      html = list.map(e => `<button type="button" class="w7tv-btn${cur === e.url ? ' on' : ''}" data-act="set7tv" data-url="${esc(e.url)}" title="${esc(e.name)}"><img src="${esc(e.url)}" alt="${esc(e.name)}" loading="lazy"></button>`).join('');
    }
  }
  for (const g of grids) g.innerHTML = html;
}
async function load7tv(q = '') {
  STV.q = q.trim();
  if (STV.all) return render7tv();
  STV.loading = true; render7tv();
  try {
    let emotes = null;
    for (const url of ['https://7tv.io/v3/users/twitch/926384072', 'https://7tv.io/v3/users/01HTCNBS6R0004PQK0CR95YHP0']) {
      try {
        const r = await fetch(url);
        if (!r.ok) continue;
        const d = await r.json();
        emotes = d.emote_set?.emotes;
        const setId = d.emote_set?.id || (d.connections || []).map(c => c.emote_set_id).find(Boolean);
        if ((!emotes || !emotes.length) && setId) {
          const r2 = await fetch(`https://7tv.io/v3/emote-sets/${setId}`);
          if (r2.ok) emotes = (await r2.json()).emotes;
        }
        if (emotes && emotes.length) break;
      } catch {}
    }
    STV.all = (emotes || []).map(e => ({ id: e.id, name: e.name, url: stvUrl(e) }));
  } catch { STV.all = []; }
  STV.loading = false; render7tv();
}
const wheelSourceLots = () => WH.custom || (A()?.lots || []);
const isElimMode = m => m === 'elim' || m === 'battle';
function wheelLots() {
  const c = wcfg();
  const elim = isElimMode(c.mode);
  const lots = wheelSourceLots().filter(l => +l.total > 0 && !(elim && WH.out.has(l.id)));
  if (c.mode === 'battle') return lots.map(l => ({ id: l.id, num: l.num, name: l.name, total: +l.total, w: 1 }));
  if (c.mode === 'elim' && c.elim_kind === 'classic') return lots.map(l => ({ id: l.id, num: l.num, name: l.name, total: +l.total, w: 1 / +l.total }));
  return lots.map(l => ({ id: l.id, num: l.num, name: l.name, total: +l.total }));
}
const drawOpts = hi => { const c = wcfg(); syncCenterImg(); return { hi, labels: c.labels, hideSum: curTheme() === 'pointauc' ? true : c.hide_sum, fullText: c.full_text, htmlImg: true, accel: c.accel, pointauc: curTheme() === 'pointauc' }; };
function drawStatic() {
  if (S.tab !== 'wheel' || WH.spinning) return;
  const c = wcfg();
  const S2 = W_.segs(wheelLots(), wheelPal(c), wheelSplit(c));
  W_.draw($('#wheelCv'), S2, WH.rot, drawOpts(WH.hoverId ?? WH.result?.id));
  if (!WH.result && !WH.msg) { const s = W_.at(S2, WH.rot); setTop(s ? s.name : ' ', false); }
}
function setTop(text, win) { const t = $('#wTop'); if (t.textContent !== text) t.textContent = text; t.classList.toggle('win', !!win); }

function renderWheelTab() {
  const c = wcfg(); const d = A(); if (!d) return;
  const pal = wheelPal(c), elim = isElimMode(c.mode);
  const activeLots = wheelLots();
  const segs = W_.segs(activeLots, pal, wheelSplit(c));
  const wsum = segs.reduce((x, s) => x + s.weight, 0) || 1;
  const chance = new Map();
  for (const s of segs) chance.set(s.id, (chance.get(s.id) || 0) + s.weight / wsum * 100);
  const allLots = wheelSourceLots().filter(l => +l.total > 0);
  const shownLots = (elim && WH.hideOut ? allLots.filter(l => !WH.out.has(l.id)) : allLots)
    .slice().sort((x, y) => {
      const ox = elim && WH.out.has(x.id) ? 1 : 0, oy = elim && WH.out.has(y.id) ? 1 : 0;
      if (ox !== oy) return ox - oy;
      return (+y.total - +x.total) || ((chance.get(y.id) ?? -1) - (chance.get(x.id) ?? -1));
    });
  $('#wlN').textContent = allLots.length;
  const tn = $('#wlTotalN'); if (tn) tn.textContent = activeLots.length;
  const ho = $('#paHideOut'); if (ho) { ho.checked = WH.hideOut; ho.closest('.pa-whide').style.visibility = elim ? 'visible' : 'hidden'; }
  document.querySelectorAll('[data-wl]').forEach(b => b.classList.toggle('on', WH.wl[b.dataset.wl]));
  keyed($('#wlItems'), shownLots, l => l.id,
    () => {
      const el = document.createElement('div'); el.className = 'wli';
      el.innerHTML = `<i class="pa-hide"></i><span class="no pa-hide"></span><span class="nm"></span><span class="am pa-only"></span><span class="pa-wdiv pa-only"></span><span class="pc"></span><span class="pa-wcap pa-only"><svg class="pa-wflash" viewBox="0 0 24 24"><path d="m6 14 3 3v5h6v-5l3-3V9H6zm5-12h2v3h-2zM3.5 5.88 4.91 4.47 7.04 6.59 5.62 8zm13.46.71 2.12-2.12 1.41 1.41-2.12 2.12z"/></svg><span class="pa-wglow"></span></span>`;
      return el;
    },
    (el, l) => {
      el.dataset.wlid = l.id;
      const col = W_.colorOf(l.num, pal);
      const dot = $('i', el); if (dot) dot.style.background = col;
      const no = $('.no', el); if (no) { no.hidden = !WH.wl.num; no.textContent = '#' + l.num; no.style.color = col; }
      $('.nm', el).textContent = l.name;
      const out = elim && WH.out.has(l.id);
      el.classList.toggle('out', out); el.classList.toggle('hot', !out && WH.result?.id === l.id);
      const am = $('.am', el); if (am) am.textContent = fmt(l.total);
      const pctTxt = out ? '—' : (chance.get(l.id) ?? 0).toFixed(1) + ' %';
      $('.pc', el).innerHTML = curTheme() === 'pointauc'
        ? pctTxt
        : (WH.wl.pct ? (out ? '—' : (chance.get(l.id) ?? 0).toFixed(1) + '%') : '') + (WH.wl.sum ? `<small>${fmt(l.total)}</small>` : '');
      const gl = $('.pa-wglow', el); if (gl) gl.style.color = col;
    }, '<div class="empty" style="min-height:120px;padding:20px">Нет участников</div>');
  const outBox = $('#wlOut');
  outBox.hidden = !(elim && WH.out.size);
  if (!outBox.hidden) outBox.innerHTML = `<span>Выбыло: ${WH.out.size}</span>${S.isAdmin ? '<button class="btn sm" data-act="elimReset">Вернуть всех</button>' : ''}`;
  if (S.isAdmin) {
    document.querySelectorAll('[data-wv]').forEach(b => { const [k, v] = b.dataset.wv.split(':'); b.classList.toggle('on', c[k] === v); });
    const pals = $('#wPals');
    if (pals && !pals.children.length) pals.innerHTML = Object.keys(W_.PALETTES).map(p => `<button class="pal" data-pal="${p}"><i style="background:linear-gradient(90deg,${W_.PALETTES[p].slice(0, 5).join(',')})"></i>${PAL_NAMES[p] || p}</button>`).join('');
    pals?.querySelectorAll('.pal').forEach(b => b.classList.toggle('on', b.dataset.pal === pal));
    const stSel = $('#paWheelStyle');
    if (stSel) {
      if (!stSel.options.length) stSel.innerHTML = ['pointauc', ...Object.keys(W_.PALETTES).filter(k => k !== 'pointauc')].map(p => `<option value="${p}">${PAL_NAMES[p] || p}</option>`).join('');
      if (document.activeElement !== stSel) stSel.value = pal;
    }
    const db = $('#paDropBox'); if (db) db.hidden = c.mode !== 'elim';
    const da = $('#paDropAlert'); if (da) {
      da.hidden = WH.dropInfoHidden;
      const dt = $('#paDropText');
      if (dt) dt.textContent = c.elim_kind === 'classic'
        ? 'Классическое выбывание: чем дороже лот, тем меньше его сектор и ниже шанс выбыть в текущем раунде.'
        : 'Только финальный победитель выбирается пропорционально его стоимости. Очередь выбывания генерируется после этого для создания интриги.';
    }
    const sp = $('#paSplit'); if (sp && document.activeElement !== sp) sp.value = c.split ?? 10;
    document.querySelectorAll('[data-wb]').forEach(i => { i.checked = !!c[i.dataset.wb]; });
    if (document.activeElement !== $('#wSound')) $('#wSound').value = c.sound;
    if (document.activeElement !== $('#wVol')) $('#wVol').value = c.volume;
    if (document.activeElement !== $('#wRrPrice')) $('#wRrPrice').value = c.reroll_price ?? 1000;
    if (document.activeElement !== $('#wRrSec')) $('#wRrSec').value = c.reroll_sec ?? 60;
    syncCenterImg();
    if (!STV.all && !STV.loading) load7tv(''); else render7tv();
    $('#autoSpin').checked = WH.auto;
    const secVal = WH.sec ?? d.config?.wheel_sec ?? 10;
    if (document.activeElement !== $('#spinSec')) $('#spinSec').value = secVal;
    if (document.activeElement !== $('#paSpinSec') && $('#paSpinSec')) $('#paSpinSec').value = secVal;
    $('#spinBtn').disabled = WH.spinning;
    if ($('#paSpinBtn')) $('#paSpinBtn').disabled = WH.spinning;
    const res = $('#wRes');
    const can = WH.result && !WH.spinning && !WH.custom && d.auction.status !== 'closed';
    const h = can ? `<button class="btn ok" data-act="finishWin">Завершить: победил «${esc(WH.result.name)}»</button>` : '';
    if (res.dataset.h !== h) { res.innerHTML = h; res.dataset.h = h; }
  }
  if (WH.result && !WH.spinning) setTop(`Победитель: ${WH.result.name}`, true);
  else if (WH.msg && !WH.spinning) setTop(WH.msg, false);
  drawStatic();
}
window.addEventListener('resize', drawStatic);

function ensureNewDropoutQueue(lots) {
  const key = lots.map(l => `${l.id}:${l.total}`).join('|');
  if (WH.elimQueue && WH.elimQueue.length && WH.elimKey === key) return WH.elimQueue;
  const total = lots.reduce((s, l) => s + +l.total, 0) || 1;
  let x = (crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32) * total;
  let finalWin = lots[lots.length - 1];
  for (const l of lots) { if ((x -= +l.total) < 0) { finalWin = l; break; } }
  const rest = lots.filter(l => l.id !== finalWin.id).slice();
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor((crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32) * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  WH.elimQueue = rest.map(l => l.id);
  WH.elimKey = key;
  return WH.elimQueue;
}
// случайное число 0..1: стандартный генератор браузера или Random.org (если недоступен — стандартный)
async function rngValue() {
  if ((ls.get('auc_rng') || 'crypto') !== 'randomorg') return undefined;
  try {
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 4000);
    const r = await fetch('https://www.random.org/decimal-fractions/?num=1&dec=10&col=1&format=plain&rnd=new', { signal: ctl.signal, cache: 'no-store' });
    clearTimeout(tm);
    const v = parseFloat(await r.text());
    if (r.ok && v >= 0 && v < 1) return v;
    throw new Error('bad');
  } catch { toast('Random.org недоступен — использован стандартный генератор', true); return undefined; }
}
async function doSpin() {
  if (WH.spinning) return;
  const c = wcfg();
  const lots = wheelLots();
  if (!lots.length) return toast('Нет участников для прокрута', true);
  const elim = isElimMode(c.mode);
  if (elim && lots.length === 1) { WH.result = { ...lots[0] }; WH.msg = ''; toast(`Победитель: ${lots[0].name}`); return renderWheelTab(); }
  const segs = W_.segs(lots, wheelPal(c), wheelSplit(c));
  const rawSec = curTheme() === 'pointauc' ? $('#paSpinSec')?.value : $('#spinSec')?.value;
  let sec;
  if (WH.rnd && curTheme() === 'pointauc') { const [a, b] = spinRange(); sec = a + Math.floor(Math.random() * (b - a + 1)); }   // тайно: нигде не показываем
  else { sec = Math.min(120, Math.max(3, Number(rawSec) || A().config?.wheel_sec || 10)); WH.sec = sec; }
  let winSeg;
  if (c.mode === 'elim' && c.elim_kind !== 'classic') {
    const q = ensureNewDropoutQueue(lots);
    const nextId = q.find(id => lots.some(l => l.id === id));
    const matches = segs.filter(s => s.id === nextId);
    winSeg = matches.length ? matches[Math.floor(Math.random() * matches.length)] : W_.pick(segs);
  } else {
    winSeg = W_.pick(segs, await rngValue());
  }
  const from = WH.rot % (Math.PI * 2);
  const to = W_.target(winSeg, from, Math.max(5, Math.round(sec / 1.3)));
  const evMode = elim ? 'elim' : 'normal';
  if (WH.custom) {
    return onSpin({ id: 'c_' + Date.now(), lots, winner: winSeg.id, from, to, ms: sec * 1000, mode: evMode, startAt: Date.now() + 80 });
  }
  try {
    const ev = await aucApi('/auc/admin/do', { a: 'spin', lots, winner: winSeg.id, from, to, ms: sec * 1000, mode: evMode });
    setTimeout(() => { if (WH.lastSpin !== ev.id) onSpin(ev); }, 1200);
  } catch (e) { toast(e.message, true); }
}
let winFxStop = null, winRrT = null;
function stopWinRr() { if (winRrT) { clearInterval(winRrT); winRrT = null; } }
function burstConfetti(accentHex) {
  winFxStop?.();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = $('#winFx'); if (!cv) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = innerWidth, H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cols = [accentHex || '#a78bfa', '#fde047', '#38bdf8', '#f472b6', '#4ade80', '#ffffff'];
  const ps = Array.from({ length: 78 }, (_, i) => {
    const left = i % 2 === 0;
    const ang = left ? (-0.95 + Math.random() * 0.7) : (-2.19 - Math.random() * 0.7);
    const spd = 7 + Math.random() * 11;
    return {
      x: left ? W * 0.14 : W * 0.86, y: H * 0.62,
      vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 3,
      w: 5 + Math.random() * 6, h: 3 + Math.random() * 4,
      r: Math.random() * 6.28, vr: (Math.random() - .5) * .25,
      col: cols[i % cols.length], life: 1,
    };
  });
  let dead = false;
  const step = () => {
    if (dead) return;
    ctx.clearRect(0, 0, W, H);
    let alive = 0;
    for (const p of ps) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.24; p.vx *= 0.99; p.r += p.vr;
      if (p.y > H * 0.72) p.life -= 0.022;
      if (p.life <= 0 || p.y > H + 30) continue;
      alive++;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      ctx.fillStyle = p.col; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    if (alive) requestAnimationFrame(step); else ctx.clearRect(0, 0, W, H);
  };
  requestAnimationFrame(step);
  winFxStop = () => { dead = true; ctx.clearRect(0, 0, W, H); };
}
function hideWinner() {
  winFxStop?.(); winFxStop = null;
  stopWinRr();
  const ov = $('#winOver'); if (ov) ov.hidden = true;
}
function showWinner(lot) {
  if (!lot) return;
  const ov = $('#winOver'), card = $('#winCard'); if (!ov || !card) return;
  stopWinRr();
  const d = A(), c = wcfg();
  if (d?.auction?.id !== WH.rerollAuc) { WH.rerollAuc = d?.auction?.id ?? null; WH.rerollCount = 0; }
  const sum = +lot.total || 0;
  const totalAll = (d?.lots || []).reduce((s, l) => s + (+l.total || 0), 0) || 1;
  const pct = Math.min(100, (sum / totalAll) * 100);
  const pctStr = pct.toFixed(1);
  const bids = S.isAdmin ? (S.adm?.bids || []) : (d?.recent || []);
  const donCount = bids.filter(b => b.lot_id === lot.id && ['active', 'won'].includes(b.status)).length;
  const segCol = lot.color || W_.colorOf(lot.num, wheelPal(c));
  const rrOn = !!c.reroll_on;
  const rrMult = c.reroll_x2 ? Math.pow(2, WH.rerollCount) : 1;
  const rrPrice = Math.max(0, Number(c.reroll_price) || 0) * rrMult;
  const rrSec = Math.max(5, Math.min(3600, Math.round(Number(c.reroll_sec) || 60)));
  card.style.setProperty('--win-glow', segCol);
  card.innerHTML = `<div class="win-badge"><svg viewBox="0 0 24 24"><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4"/></svg></div>
    <div class="win-sub">Победитель розыгрыша</div>
    ${rrOn ? `<div class="win-reroll"><span>Реролл — <b>${fmt(rrPrice)}р</b></span><span class="wr-tm" id="winRerollTm">${mmss(rrSec)}</span>${c.reroll_x2 && WH.rerollCount > 0 ? `<span class="wr-x">×${rrMult}</span>` : ''}</div>` : ''}
    <div class="win-title-wrap">
      ${lot.num ? `<span class="win-lotno">Лот #${lot.num}</span>` : ''}
      <div class="win-title-row">
        <h2 class="win-title">${esc(lot.name)}</h2>
        <button type="button" class="win-copy" data-act="copy" data-id="${esc(lot.name)}" title="Скопировать название" aria-label="Скопировать название"><svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg></button>
      </div>
    </div>
    <div class="win-stats">
      <div class="win-stat hi"><span>Сумма</span><b>${fmt(sum)} <small>б.</small></b></div>
      <div class="win-stat hi"><span>Доля</span><b>${pctStr}%</b></div>
      <div class="win-stat"><span>Донатов</span><b>${donCount}</b></div>
    </div>
    <div class="win-share">
      <div class="win-share-h"><span>Доля в аукционе</span><b>${pctStr}%</b></div>
      <div class="win-bar"><i style="width:0%" data-w="${pct.toFixed(2)}%"></i></div>
    </div>
    ${S.isAdmin ? `<div class="win-acts">
      ${WH.custom ? '' : '<button type="button" class="btn win-pri" data-act="winFinish">✓ Подтвердить и завершить аукцион</button>'}
      <div class="win-acts-row">
        <button type="button" class="btn win-out" data-act="winOk">${WH.custom ? 'Закрыть' : 'Подтвердить'}</button>
        <button type="button" class="btn win-sec" data-act="winReroll">↻ Реролл</button>
      </div>
    </div>` : `<div class="win-acts"><button type="button" class="btn win-sec" data-act="winOk">Закрыть</button></div>`}`;
  ov.hidden = false;
  burstConfetti(segCol);
  if (rrOn) {
    const endAt = Date.now() + rrSec * 1000;
    winRrT = setInterval(() => {
      const tm = $('#winRerollTm'); if (!tm) return stopWinRr();
      const left = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      tm.textContent = mmss(left);
      tm.className = 'wr-tm' + (left === 0 ? ' done' : left <= 10 ? ' low' : '');
      if (left <= 0) stopWinRr();
    }, 200);
  }
  requestAnimationFrame(() => requestAnimationFrame(() => { const bar = $('.win-bar i', ov); if (bar) bar.style.width = bar.dataset.w; }));
}
function onSpin(ev) {
  if (WH.lastSpin === ev.id) return;
  hideWinner();
  WH.lastSpin = ev.id; WH.spinning = true; WH.result = null; WH.msg = '';
  if (S.tab !== 'wheel') setTab('wheel'); else renderWheelTab();
  const cv = $('#wheelCv'); const ptr = curTheme() === 'pointauc' ? $('#paWPtr') : $('#wPtr');
  const c0 = wcfg();
  const segs = W_.segs(ev.lots, wheelPal(c0), wheelSplit(c0));
  WH.stop?.();
  WH.stop = W_.spin(cv, segs, ev.from, ev.to, ev.ms, ev.startAt - S.off, drawOpts(),
    s => {
      if (!s || s.id === WH.lastSeg) return;
      WH.lastSeg = s.id; setTop(s.name, false);
      const now = performance.now();
      if (now - WH.lastTick > 35) {
        WH.lastTick = now;
        const c = wcfg(); if (c.sound === 'ticks') W_.tick(+c.volume);
        ptr?.classList.add('kick'); requestAnimationFrame(() => requestAnimationFrame(() => ptr?.classList.remove('kick')));
      }
    },
    rot => {
      WH.rot = rot; WH.spinning = false;
      const landed = segs.find(s => s.id === ev.winner) || W_.at(segs, rot);
      if (ev.mode === 'elim' && landed) {
        WH.out.add(landed.id);
        if (WH.elimQueue) WH.elimQueue = WH.elimQueue.filter(id => id !== landed.id);
        const rest = wheelSourceLots().filter(l => +l.total > 0 && !WH.out.has(l.id));
        if (rest.length === 1) { WH.result = { ...rest[0] }; renderWheelTab(); showWinner(WH.result); return; }
        else { WH.msg = `Выбыл: ${landed.name}`; toast(`Выбыл: ${landed.name} · осталось ${rest.length}`); }
      } else if (landed) { WH.result = landed; renderWheelTab(); showWinner(WH.result); return; }
      renderWheelTab();
    });
}

let wSaveT = null, wPatch = {};
function setW(patch) {
  Object.assign(WH.local, patch); Object.assign(wPatch, patch);
  if ('mode' in patch || 'elim_kind' in patch) { WH.out.clear(); WH.elimQueue = null; WH.result = null; WH.msg = ''; }
  renderWheelTab();
  clearTimeout(wSaveT);
  wSaveT = setTimeout(async () => {
    const p = wPatch; wPatch = {};
    try { await aucApi('/auc/admin/do', { a: 'config', config: { wheel: p } }); await loadAdmin(); for (const k of Object.keys(p)) if (WH.local[k] === p[k]) delete WH.local[k]; }
    catch (e) { toast(e.message, true); }
  }, 350);
}
async function uploadImage(file) {
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) return toast('Картинка больше 5 МБ', true);
  const t = await getToken();
  const r = await fetch(API + '/upload', { method: 'POST', headers: { 'Content-Type': file.type, 'X-File-Name': encodeURIComponent(file.name).slice(0, 100), ...(t ? { Authorization: 'Bearer ' + t } : {}) }, body: file });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.url) return toast(d.error || 'Не удалось загрузить', true);
  setW({ image: d.url }); toast('Картинка обновлена');
}

function bidItem(b) {
  const can = ['active', 'queue', 'failed'].includes(b.status);
  const msg = b.message || b.meta?.message || '';
  return `<li class="item">
    <span class="main"><b>${esc(b.user_name)}</b> <span class="src ${b.source}">${SRC[b.source]}</span> <span class="st ${b.status}">${ST[b.status]}</span></span>
    <span class="side">${fmt(b.points)} б.${b.orig_amount != null && !['manual', 'wallet'].includes(b.source) ? ` <span class="muted">(${fmt(b.orig_amount)} ${esc(b.orig_unit || '')})</span>` : ''}</span>
    <span class="meta">${dtime(b.created_at)} · ${esc(b.lot_id ? lotLabel(b.lot_id) : 'без лота')}${msg ? ` · «${esc(msg)}»` : ''}${b.refund_to ? ` · → ${esc(b.refund_to)}` : ''}${b.note ? ` · ${esc(b.note)}` : ''}</span>
    ${can ? `<span class="acts">${b.status !== 'failed' ? `<button class="btn sm" data-act="assign" data-id="${b.id}">${b.status === 'queue' ? 'На лот' : 'Перенести'}</button>` : ''}
      <button class="btn sm bad" data-act="refund" data-id="${b.id}">Вернуть</button>
      ${b.status === 'failed' ? `<button class="btn sm ghost" data-act="markDone" data-id="${b.id}">Уже вернул сам</button>` : ''}</span>` : ''}
  </li>`;
}
let bidFilter = 'all';
function bidsHtml() {
  const all = S.adm?.bids || [];
  const f = { all: () => true, live: b => ['active', 'queue'].includes(b.status), won: b => b.status === 'won', refunded: b => b.status === 'refunded', failed: b => b.status === 'failed' }[bidFilter];
  const sum = s => all.filter(b => b.status === s).reduce((x, b) => x + +b.points, 0);
  const list = all.filter(f);
  return `<div class="box"><h2 class="h2">Все ставки аукциона</h2>
    <div class="filters"><div class="seg">${[['all', 'Все'], ['live', 'Активные'], ['won', 'Победа'], ['refunded', 'Возвраты'], ['failed', 'Ошибки']].map(([k, t]) => `<button data-act="bidFilter" data-id="${k}" class="${bidFilter === k ? 'on' : ''}">${t}</button>`).join('')}</div>
    <button class="btn sm" data-act="manual">+ Ставка вручную</button></div>
    <div class="summary"><div><span>На лотах</span><b>${fmt(sum('active'))} б.</b></div><div><span>У победителя</span><b>${fmt(sum('won'))} б.</b></div><div><span>Возвращено</span><b>${fmt(sum('refunded'))} б.</b></div></div>
    ${list.length ? `<ol class="items">${list.map(bidItem).join('')}</ol>` : '<div class="empty">Пусто</div>'}</div>`;
}
function walletsHtml() {
  const w = S.adm?.wallets || [];
  return `<div class="box"><h2 class="h2">Кошельки аукциона</h2>
    <p class="hint">Сюда возвращаются баллы с донатов (деньги не вернуть). Их можно поставить на лот в любом аукционе — по просьбе зрителя.</p>
    <div class="filters"><button class="btn sm" data-act="walletAdd">+ Начислить вручную</button></div>
    ${w.length ? `<ol class="items">${w.map(x => `<li class="item"><span class="main"><b>${esc(x.name)}</b></span><span class="side">${fmt(x.balance)} б.</span>
      <span class="acts"><button class="btn sm ok" data-act="walletSpend" data-id="${esc(x.name)}" ${A().auction.status === 'closed' ? 'disabled' : ''}>Поставить на лот</button><button class="btn sm ghost" data-act="walletAdj" data-id="${esc(x.name)}">Изменить</button></span></li>`).join('')}</ol>` : '<div class="empty">Пока пусто</div>'}</div>`;
}

const KIND = { bid: 'ставка', assign: 'перенос', refund: 'возврат', won: 'победа', kept: 'без возврата', wallet: 'кошелёк', lot: 'лот', auction: 'аукцион', error: 'ошибка', info: 'инфо', donation: 'донат' };
function historyShell(inner = false) {
  const opts = (S.adm?.auctions || []).map(x => `<option value="${x.id}" ${S.histAuction === x.id ? 'selected' : ''}>${esc(x.title)} · ${new Date(x.created_at).toLocaleDateString('ru-RU')}</option>`).join('');
  return `<div class="${inner ? 'hs-logb' : 'box'}">${inner ? '' : '<h2 class="h2">История: что, откуда и куда</h2>'}
    <div class="filters"><input class="in" id="hq" type="search" placeholder="Поиск по нику или тексту" aria-label="Поиск по истории">
      <select class="in" id="hsc" aria-label="Какой аукцион"><option value="cur">Текущий аукцион</option><option value="all" ${S.histAuction === 'all' ? 'selected' : ''}>Все аукционы</option>${opts}</select>
      <button class="btn sm" data-act="csv">CSV</button></div>
    <ol class="items hist" id="histList"></ol><button class="btn sm ghost" id="histMore" data-act="histMore" hidden>Показать ещё</button></div>`;
}
const histScope = () => { const v = $('#hsc')?.value || 'cur'; return v === 'cur' ? A().auction.id : v === 'all' ? null : Number(v); };
async function loadHistory(more = false) {
  const before = more ? S.hist.items.at(-1)?.id : null;
  try {
    const rows = await aucApi('/auc/admin/history', { q: $('#hq')?.value.trim() || '', auction: histScope(), before, limit: 200 });
    S.hist.items = more ? S.hist.items.concat(rows) : rows; S.hist.end = rows.length < 200;
    const el = $('#histList'); if (!el) return;
    el.innerHTML = S.hist.items.length ? S.hist.items.map(h => `<li class="item"><span class="t">${dtime(h.ts)}</span><span class="main"><span class="k k-${h.kind}">${KIND[h.kind] || h.kind}</span> ${esc(h.text)}</span></li>`).join('') : '<div class="empty">Ничего не найдено</div>';
    $('#histMore').hidden = S.hist.end;
  } catch (e) { toast(e.message, true); }
}
async function exportCsv() {
  const rows = await aucApi('/auc/admin/history', { q: $('#hq')?.value.trim() || '', auction: histScope(), limit: 5000 });
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = '﻿' + ['время;тип;ник;источник;баллы;лот;куда;текст', ...rows.reverse().map(h =>
    [dtime(h.ts), KIND[h.kind] || h.kind, h.user_name, SRC[h.source] || h.source || '', h.points ?? '', h.lot_name, h.target, h.text].map(q).join(';'))].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `auc-history-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function convExample(rub, uah) {
  const n = v => { const x = Math.round((Number(v) || 0) * 100) / 100; return x.toLocaleString('ru-RU'); };
  return `Пример: 500 ₽ → <b>${n(500 * rub)}</b> б. · 100 ₴ → <b>${n(100 * uah)}</b> б. · 300 пузокоинов → <b>${n(300 * rub)}</b> б.`;
}
document.addEventListener('input', e => {
  const f = e.target.closest?.('#setForm');
  if (!f || !/^rate_(RUB|UAH)$/.test(e.target.name)) return;
  const rub = Number(f.rate_RUB.value) || 0, uah = Number(f.rate_UAH.value) || 0;
  const c = document.getElementById('convCoin'); if (c) c.textContent = (Math.round(rub * 100) / 100).toLocaleString('ru-RU');
  const ex = document.getElementById('convEx'); if (ex) ex.innerHTML = convExample(rub, uah);
});
/* ---------- настройки (как в pointauc: разделы + навигация справа, всё сохраняется само) ---------- */
const ACC_SWATCHES = ['#228be6', '#4f9a59', '#38a89d', '#e3a52b', '#d67676', '#a481de'];
const BG_GEO = 'geo';
function tmCfg() {
  const t = S.adm?.config?.timer || {};
  const g = (k, on, sec) => ({ on: t[k]?.on ?? on, sec: Number(t[k]?.sec ?? sec) });
  return { leader: g('leader', false, 30), lot: g('lot', false, 60), bid: g('bid', false, 30), above: g('above', false, 120) };
}
const stSw = (name, on, attrs = '') => `<label class="st-sw"><input type="checkbox" ${name ? `name="${name}"` : ''} ${attrs} ${on ? 'checked' : ''}><i></i></label>`;
const stRow = (label, ctrl, help = '') => `<div class="st-row"><span class="st-l">${label}${help ? ` <span class="tip" title="${esc(help)}">?</span>` : ''}</span><span class="st-c">${ctrl}</span></div>`;
const stUnit = (name, val, unit, attrs = '') => `<label class="st-unit"><input class="in" name="${name}" type="number" inputmode="decimal" value="${esc(val)}" ${attrs}><b>${unit}</b></label>`;
const stSeg = (name, cur, opts) => `<div class="st-seg" data-seg="${name}">${opts.map(([v, t]) => `<button type="button" data-v="${v}" class="${cur === v ? 'on' : ''}">${t}</button>`).join('')}</div>`;
function intCard(key, title, I, body, btns) {
  return `<div class="int"><div class="int-h"><span class="dot ${I?.state || ''}"></span><b>${title}</b><span class="muted">${esc(I?.login || I?.name || '')}</span></div>${body ? `<p>${body}</p>` : ''}<div class="row">${btns}</div></div>`;
}
function settingsHtml() {
  const d = S.adm; const c = d.config; const I = d.integrations || {};
  const r = c.rates || {};
  const rate = (k, label) => `<label>${label}<input class="in" name="rate_${k}" type="number" step="any" min="0" inputmode="decimal" value="${esc(r[k] ?? '')}"></label>`;
  const siteOn = c.site_enabled !== false;
  const sNick = d.streamer?.name || '';
  const donate = sNick ? `${location.origin}/donate/${encodeURIComponent(sNick)}` : `${location.origin}/donate/`;
  const t = tmCfg(); const w = wcfg();
  const acc = ls.get('auc_acc') || ''; const bg = ls.get('auc_bg') || '';
  const autoMode = c.auto_add === 'create' ? 'create' : c.auto_add === 'match' ? 'match' : 'none';
  const evRow = (k, ico, label, unit = 'с.') => `<div class="st-ev"><label class="st-chk"><input type="checkbox" name="tm_${k}_on" ${t[k].on ? 'checked' : ''}><span>${ico}${label}</span></label>${stUnit(`tm_${k}_sec`, k === 'above' ? Math.round(t[k].sec / 6) / 10 : t[k].sec, unit, 'min="0" step="any"')}</div>`;
  const ICO = {
    leader: '<svg viewBox="0 0 24 24"><path d="M7 4v14M4 7l3-3 3 3M17 20V6M14 17l3 3 3-3"/></svg>',
    lot: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/></svg>',
    bid: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.6 3.6-6 7-6s6.2 2.4 7 6"/></svg>',
    above: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/></svg>',
  };
  const sec = (id, ico, title, body) => `<section class="st-sec" id="${id}"><h2 class="st-h">${ico}${title}</h2>${body}</section>`;
  return `<div class="st-wrap"><form class="st-main" id="setForm" data-form="settings" autocomplete="off">
  ${sec('st-timer', '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 1.5M9 2h6"/></svg>', 'Таймер', `<div class="st-card">
    ${stRow('Начальное время', `<label class="st-unit"><input class="in" data-loc="startMin" type="number" min="0" max="600" step="any" inputmode="decimal" value="${esc(Math.round(S.startSec / 6) / 10)}"><b>мин.</b></label>`, 'С какого времени стартует таймер нового аукциона')}
    ${stRow('Показывать общее время аукциона', stSw('', S.view.elapsed, 'data-view="elapsed"'), 'Под таймером — сколько аукцион уже идёт')}
    <div class="st-sub"><div class="st-subh">Добавлять время при событии</div>
      ${evRow('leader', ICO.leader, 'Смена лидера')}
      ${evRow('lot', ICO.lot, 'Новый лот')}
      ${evRow('bid', ICO.bid, 'Новый донат')}
      <div class="st-subh">Исключения</div>
      ${evRow('above', ICO.above, 'Время таймера больше чем', 'мин.')}
      <p class="hint">Если на таймере больше этого — время не добавляется. Несколько событий сразу (новый лот + донат + смена лидера) — добавляется наибольшее.</p>
    </div></div>`)}

  ${sec('st-look', '<svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 0 0 18h1.5a2.5 2.5 0 0 0 0-5H12a2 2 0 0 1 0-4h4.5A4.5 4.5 0 0 0 12 3z"/></svg>', 'Внешний вид', `<div class="st-card">
    <div class="st-subh">Фон аукциона</div>
    <div class="st-bgs">
      <label class="st-bg st-bg-add ${bg && bg !== BG_GEO ? 'on' : ''}" title="Своя картинка"${bg && bg !== BG_GEO ? ` style="background-image:url('${esc(bg)}')"` : ''}><input type="file" accept="image/*" id="bgFile" hidden><span>+</span></label>
      <button type="button" class="st-bg ${!bg ? 'on' : ''}" data-act="setBg" data-id="" title="Без фона"></button>
      <button type="button" class="st-bg st-bg-geo ${bg === BG_GEO ? 'on' : ''}" data-act="setBg" data-id="${BG_GEO}" title="Геометрия"><span>Геометрия</span></button>
    </div>
    ${stRow('Основной цвет', `<span class="st-accs">${ACC_SWATCHES.map(h => `<button type="button" class="st-acc ${(acc || ACC_SWATCHES[0]).toLowerCase() === h ? 'on' : ''}" data-act="setAcc" data-id="${h}" style="--c:${h}" title="${h}"></button>`).join('')}<label class="st-hex"><i style="background:${esc(acc || ACC_SWATCHES[0])}"></i><input class="in" id="accHex" maxlength="7" value="${esc(acc || ACC_SWATCHES[0])}" aria-label="Свой цвет"></label></span>`)}
    ${stRow('Показать сумму аукциона', stSw('', S.view.total, 'data-view="total"'))}
    ${stRow('Показать шансы на победу', stSw('', S.view.pct, 'data-view="pct"'))}
    ${stRow('Полоски у лотов', stSw('', S.view.bars, 'data-view="bars"'))}
    ${stRow('Имена зрителей в таблице', stSw('', S.view.names, 'data-view="names"'), 'Под названием лота — кто на него донатил')}
    ${stRow('Заменять ссылки в названии лота на текст', stSw('', S.view.links, 'data-view="links"'), 'Длинная ссылка показывается коротко: сайт и путь, по клику открывается')}
    ${stRow('Скрыть стоимости лотов и ставок', stSw('', S.view.hide, 'data-view="hide"'))}
    ${stRow('Цветовая гамма', `<select class="in st-sel" id="themeSel">${THEMES.map(([k, n]) => `<option value="${k}" ${curTheme() === k ? 'selected' : ''}>${n}</option>`).join('')}</select>`)}
  </div>`)}

  ${sec('st-bids', '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h10"/></svg>', 'Ставки общее', `<div class="st-card">
    ${stRow('Автоматическая обработка ставок', stSeg('auto_add', autoMode, [['none', 'Никогда'], ['match', 'При совпадении'], ['create', 'Всегда']]),
      'Никогда — все ставки ждут в «Ставках», раскидываешь вручную. При совпадении — если текст совпал с лотом (или «#номер»), ставка идёт в него, иначе ждёт. Всегда — совпало с лотом → в него, нет → создаётся новый лот.')}
    ${stRow('Текст ставок', stSeg('bid_text', c.bid_text === 'name' ? 'name' : 'message', [['message', 'Сообщение'], ['name', 'Имя зрителя']]), 'По чему искать и называть лот: по сообщению доната или по нику зрителя')}
    ${stRow('Сортировка', `<select class="in st-sel" id="qSortSet"><option value="old" ${S.qSort === 'old' ? 'selected' : ''}>Сначала старые</option><option value="new" ${S.qSort !== 'old' ? 'selected' : ''}>Сначала новые</option></select>`)}
    ${stRow('Мин. донат пузокоинами', stUnit('min_site_bid', c.min_site_bid, 'шт.', 'min="1" step="1"'))}
    <div class="st-subh">Конвертация денег в баллы</div>
    <p class="hint">Сколько баллов аукциона даёт донат. Пузокоин считается как рубль. Донат с кодом RN-… — пополнение пузокоинов, аукцион его не трогает.</p>
    <div class="conv">
      <label class="conv-row"><span class="conv-cur">1 ₽</span><span class="conv-eq">=</span><input class="in" name="rate_RUB" type="number" step="any" min="0" inputmode="decimal" required value="${esc(r.RUB ?? 1)}"><span class="conv-u">баллов</span></label>
      <label class="conv-row"><span class="conv-cur">1 ₴</span><span class="conv-eq">=</span><input class="in" name="rate_UAH" type="number" step="any" min="0" inputmode="decimal" required value="${esc(r.UAH ?? 2)}"><span class="conv-u">баллов</span></label>
      <div class="conv-row muted"><span class="conv-cur">1 пузокоин</span><span class="conv-eq">=</span><b class="conv-coin" id="convCoin">${esc(r.RUB ?? 1)}</b><span class="conv-u">баллов (как 1 ₽)</span></div>
    </div>
    <p class="hint conv-ex" id="convEx">${convExample(r.RUB ?? 1, r.UAH ?? 2)}</p>
    <details class="conv-more"><summary>Другие валюты</summary>
      <div class="rates">${rate('USD', '1 $')}${rate('EUR', '1 €')}${rate('KZT', '1 ₸')}${rate('BYN', '1 BYN')}</div><p class="hint">Баллы канала Twitch идут как есть: 777 баллов = 777 баллов аукциона.</p>
    </details>
  </div>`)}

  ${sec('st-points', '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 8 8"/></svg>', 'Баллы канала', `<div class="ints">
    ${intCard('twitch', 'Twitch', I.twitch, `${esc(I.twitch?.text || '')}${I.twitch?.rewards?.length ? ` · награды: ${I.twitch.rewards.join(', ')}` : ''}`,
      `${I.twitch?.login ? `<button type="button" class="btn sm" data-act="twRewards">Обновить награды</button><button type="button" class="btn sm ghost" data-act="disc" data-id="twitch">Отключить</button>` : ''}
       <button type="button" class="btn sm ${I.twitch?.login ? 'ghost' : 'pri'}" data-act="conn" data-id="twitch" ${I.twitch?.configured ? '' : 'disabled'}>${I.twitch?.login ? 'Переподключить' : 'Подключить Twitch'}</button>`)}
    <label class="st-field">Награды Twitch (цены через запятую)<input class="in" name="twitch_costs" value="${esc((c.twitch_costs || []).join(', '))}"></label>
  </div>`)}

  ${sec('st-don', '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M14.5 9.5c-.4-.9-1.3-1.5-2.5-1.5-1.5 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1 2-2.5 2c-1.2 0-2.1-.6-2.5-1.5M12 6.5v1.5M12 16v1.5"/></svg>', 'Донаты', `<div class="ints">
    ${intCard('da', 'DonationAlerts', I.da, esc(I.da?.text || ''),
      `<button type="button" class="btn sm ${I.da?.name ? 'ghost' : 'pri'}" data-act="conn" data-id="da" ${I.da?.configured ? '' : 'disabled'}>${I.da?.name ? 'Переподключить' : 'Подключить DonationAlerts'}</button>${I.da?.name ? '<button type="button" class="btn sm ghost" data-act="disc" data-id="da">Отключить</button>' : ''}`)}
    ${intCard('donatello', 'Donatello', I.donatello, `${esc(I.donatello?.text || '')} · ссылка виджета: donatello.to → Віджети → Алерти (отдельный виджет, не тот, что для пузокоїнів сайта)`,
      `<button type="button" class="btn sm ${I.donatello?.connected ? 'ghost' : 'pri'}" data-act="tok" data-id="donatello">${I.donatello?.connected ? 'Сменить ссылку' : 'Вставить ссылку'}</button>${I.donatello?.connected ? '<button type="button" class="btn sm ghost" data-act="disc" data-id="donatello">Отключить</button>' : ''}`)}
    ${intCard('donatepay', 'DonatePay', I.donatepay, `${esc(I.donatepay?.text || '')} · API-ключ: donatepay.ru → Настройки → API`,
      `<button type="button" class="btn sm ${I.donatepay?.connected ? 'ghost' : 'pri'}" data-act="tok" data-id="donatepay">${I.donatepay?.connected ? 'Сменить ключ' : 'Ввести ключ'}</button>${I.donatepay?.connected ? '<button type="button" class="btn sm ghost" data-act="disc" data-id="donatepay">Отключить</button>' : ''}`)}
    ${intCard('donatex', 'DonateX', I.donatex, `${esc(I.donatex?.text || '')} · токен: donatex.gg → Настройки → API и доступ`,
      `<button type="button" class="btn sm ${I.donatex?.connected ? 'ghost' : 'pri'}" data-act="tok" data-id="donatex">${I.donatex?.connected ? 'Сменить токен' : 'Ввести токен'}</button>${I.donatex?.connected ? '<button type="button" class="btn sm ghost" data-act="disc" data-id="donatex">Отключить</button>' : ''}`)}
    ${intCard('site', 'Пузокоины', { state: siteOn ? 'ok' : '', name: sNick }, siteOn ? 'Подключён · зрители донатят пузокоины по личной ссылке и могут выбрать лот.' : 'Отключён · приём донатов пузокоинами по личной ссылке остановлен.',
      `<code class="code">${esc(donate)}</code><button type="button" class="btn sm" data-act="copy" data-id="${esc(donate)}">Копировать</button><a class="btn sm ghost" href="${esc(donate)}">Открыть</a><button type="button" class="btn sm ${siteOn ? 'ghost' : 'pri'}" data-act="siteToggle" data-id="${siteOn ? '0' : '1'}">${siteOn ? 'Отключить' : 'Подключить'}</button>`)}
  </div>`)}

  ${sec('st-wheel', '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 4v8l5.6 5.6"/></svg>', 'Колесо', `<div class="st-card">
    ${stRow('Колесо крутится', stUnit('wheel_sec', c.wheel_sec || 20, 'с.', 'min="3" max="120" step="1"'))}
    ${stRow('Реролл победителя', stSw('reroll_on', w.reroll_on), 'Показывать «Реролл — сумма + таймер» над выпавшим лотом')}
    ${stRow('Сумма реролла', stUnit('reroll_price', w.reroll_price ?? 1000, '₽', 'min="0" step="any"'))}
    ${stRow('Таймер реролла', stUnit('reroll_sec', w.reroll_sec ?? 60, 'с.', 'min="5" max="3600" step="1"'))}
    ${stRow('Умножать сумму ×2 при каждом «Реролле»', stSw('reroll_x2', w.reroll_x2))}
  </div>`)}

  ${sec('st-other', '<svg viewBox="0 0 24 24"><path d="M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5z"/></svg>', 'Прочее', `<div class="st-card">
    <div class="st-subh">Оверлей для OBS</div>
    <p class="hint">Источник «Браузер», 600×800: таймер, топ лотов, колесо.</p>
    <div class="row"><code class="code">${esc(d.overlay)}</code><button type="button" class="btn sm" data-act="copy" data-id="${esc(d.overlay)}">Копировать</button></div>
    <div class="st-subh">Пресеты настроек</div>
    <p class="hint">Сохрани все настройки аукциона и вида в файл — и загрузи их обратно (или на другом компьютере).</p>
    <div class="row"><button type="button" class="btn sm" data-act="cfgExport">Экспорт</button><label class="btn sm pri">Импорт<input type="file" accept="application/json,.json" id="cfgImport" hidden></label></div>
  </div>`)}
  </form>
  <nav class="st-nav" aria-label="Разделы настроек">
    <div class="st-navh">Сайт</div>
    <a href="#st-timer" data-act="stGo" data-id="st-timer">Таймер</a><a href="#st-look" data-act="stGo" data-id="st-look">Внешний вид</a>
    <div class="st-navh">Интеграции</div>
    <a href="#st-bids" data-act="stGo" data-id="st-bids">Ставки общее</a><a href="#st-points" data-act="stGo" data-id="st-points">Баллы канала</a><a href="#st-don" data-act="stGo" data-id="st-don">Донаты</a>
    <div class="st-navh">Прочее</div>
    <a href="#st-wheel" data-act="stGo" data-id="st-wheel">Колесо</a><a href="#st-other" data-act="stGo" data-id="st-other">Оверлей и пресеты</a>
  </nav></div><div class="st-saved" id="stSaved">Сохранено ✓</div>`;
}

// все поля сервера из формы настроек → config
function readSettingsForm(f) {
  const fd = new FormData(f);
  const num = (k, lo, hi, d) => { const v = Number(fd.get(k)); return Number.isFinite(v) && fd.get(k) !== '' ? Math.max(lo, Math.min(hi, v)) : d; };
  const rates = { ...S.adm.config.rates };
  for (const [k, v] of fd) if (k.startsWith('rate_') && v !== '') rates[k.slice(5)] = Number(v);
  if (!(rates.RUB > 0) || !(rates.UAH > 0)) throw new Error('Курс ₽ и ₴ должен быть больше 0');
  rates.site = rates.RUB;
  const ev = k => ({ on: fd.get(`tm_${k}_on`) === 'on', sec: Math.round(num(`tm_${k}_sec`, 0, 3600, 30)) });
  const above = { on: fd.get('tm_above_on') === 'on', sec: Math.round(num('tm_above_sec', 0, 600, 2) * 60) };
  const cfg = {
    rates, min_site_bid: Math.round(num('min_site_bid', 1, 1e7, 10)), wheel_sec: Math.round(num('wheel_sec', 3, 120, 20)),
    twitch_costs: String(fd.get('twitch_costs') || '').split(/[,\s]+/).filter(Boolean),
    timer: { leader: ev('leader'), lot: ev('lot'), bid: ev('bid'), above },
    wheel: { reroll_on: fd.get('reroll_on') === 'on', reroll_price: num('reroll_price', 0, 1e9, 0), reroll_sec: Math.round(num('reroll_sec', 5, 3600, 60)), reroll_x2: fd.get('reroll_x2') === 'on' },
  };
  // старые поля держим в согласии с «Новым донатом» — на случай, если SQL 125 ещё не применён
  cfg.add_sec = cfg.timer.bid.on ? cfg.timer.bid.sec : 0;
  cfg.add_below_sec = above.on ? Math.min(3600, above.sec) : 3600;
  return cfg;
}
let setSaveT = null;
function saveSettingsSoon(f, now = false) {
  clearTimeout(setSaveT);
  setSaveT = setTimeout(async () => {
    try { const cfg = readSettingsForm(f); WH.rerollCount = 0; await admDo({ a: 'config', config: cfg }); stSaved(); }
    catch (e) { toast(e.message, true); }
  }, now ? 0 : 700);
}
function stSaved() { const n = $('#stSaved'); if (n) { n.classList.add('show'); clearTimeout(n._t); n._t = setTimeout(() => n.classList.remove('show'), 1600); } else toast('Сохранено'); }

/* ---------- внешний вид: цвет и фон (хранятся в браузере) ---------- */
function applyLook() {
  const root = document.documentElement;
  const acc = ls.get('auc_acc');
  if (acc && /^#[0-9a-f]{6}$/i.test(acc)) {
    const n = parseInt(acc.slice(1), 16), rr = n >> 16, gg = (n >> 8) & 255, bb = n & 255;
    root.style.setProperty('--pa-acc', acc);
    root.style.setProperty('--pa-acc-soft', `rgba(${rr}, ${gg}, ${bb}, .2)`);
    root.style.setProperty('--pa-acc-dark', `rgb(${Math.round(rr * .6)}, ${Math.round(gg * .6)}, ${Math.round(bb * .6)})`);
  } else ['--pa-acc', '--pa-acc-soft', '--pa-acc-dark'].forEach(k => root.style.removeProperty(k));
  const bg = ls.get('auc_bg') || '';
  document.body.classList.toggle('auc-bg-geo', bg === BG_GEO);
  document.body.classList.toggle('auc-bg-img', !!bg && bg !== BG_GEO);
  if (bg && bg !== BG_GEO) document.body.style.setProperty('--auc-bg', `url("${bg.replace(/"/g, '%22')}")`); else document.body.style.removeProperty('--auc-bg');
}
async function uploadBg(file) {
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) return toast('Картинка больше 5 МБ', true);
  const t = await getToken();
  const r = await fetch(API + '/upload', { method: 'POST', headers: { 'Content-Type': file.type, 'X-File-Name': encodeURIComponent(file.name).slice(0, 100), ...(t ? { Authorization: 'Bearer ' + t } : {}) }, body: file });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.url) return toast(d.error || 'Не удалось загрузить', true);
  ls.set('auc_bg', d.url); applyLook(); if (S.tab === 'settings') $('#view').innerHTML = settingsHtml(); toast('Фон обновлён');
}

/* ---------- экспорт / импорт настроек ---------- */
const LOOK_KEYS = ['auc_theme', 'auc_acc', 'auc_bg', 'auc_pct', 'auc_bars', 'auc_hide', 'auc_rules', 'auc_compact', 'auc_total', 'auc_names', 'auc_links', 'auc_elapsed', 'auc_qsort', 'auc_startsec', 'auc_startmin', 'auc_rng', 'auc_presets'];
function exportCfg() {
  const c = S.adm.config;
  const out = { app: 'renah0cki-auc', v: 1, at: new Date().toISOString(),
    server: { rates: c.rates, min_site_bid: c.min_site_bid, wheel_sec: c.wheel_sec, twitch_costs: c.twitch_costs, timer: c.timer, wheel: c.wheel, auto_add: c.auto_add, bid_text: c.bid_text, rules: c.rules, no_refund: c.no_refund, add_sec: c.add_sec, add_below_sec: c.add_below_sec },
    local: Object.fromEntries(LOOK_KEYS.map(k => [k, ls.get(k)]).filter(([, v]) => v != null)) };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }));
  a.download = `auc-settings-${new Date().toISOString().slice(0, 10)}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
async function importCfg(file) {
  if (!file) return;
  let d; try { d = JSON.parse(await file.text()); } catch { return toast('Это не файл настроек', true); }
  if (d?.app !== 'renah0cki-auc') return toast('Это не файл настроек аукциона', true);
  const sv = d.server || {}; const cfg = {};
  for (const k of ['rates', 'min_site_bid', 'wheel_sec', 'twitch_costs', 'timer', 'wheel', 'auto_add', 'bid_text', 'rules', 'no_refund', 'add_sec', 'add_below_sec']) if (sv[k] != null) cfg[k] = sv[k];
  for (const [k, v] of Object.entries(d.local || {})) if (LOOK_KEYS.includes(k) && typeof v === 'string') ls.set(k, v);
  await admDo({ a: 'config', config: cfg });
  toast('Настройки загружены'); setTimeout(() => location.reload(), 700);
}

/* ---------- ссылки в названии лота → короткий текст ---------- */
const URL_RE = /https?:\/\/[^\s<>"']+/gi;
function lotNameHtml(name) {
  const s = String(name || '');
  if (!S.view.links || !URL_RE.test(s)) return esc(s);
  URL_RE.lastIndex = 0;
  let out = '', last = 0;
  for (const m of s.matchAll(URL_RE)) {
    out += esc(s.slice(last, m.index));
    let short = m[0];
    try { const u = new URL(m[0]); short = u.hostname.replace(/^www\./, '') + (u.pathname.length > 1 ? (u.pathname.length > 18 ? u.pathname.slice(0, 16) + '…' : u.pathname) : ''); } catch {}
    out += `<a class="nm-link" href="${esc(m[0])}" target="_blank" rel="noopener noreferrer" title="${esc(m[0])}">${esc(short)}</a>`;
    last = m.index + m[0].length;
  }
  return out + esc(s.slice(last));
}
// кто донатил на лот (из всех ставок аукциона, видно только админу)
function lotDonors(id) {
  const m = new Map();
  for (const b of S.adm?.bids || []) if (b.lot_id === id && ['active', 'won', 'kept'].includes(b.status) && b.source !== 'manual') m.set(b.user_name, (m.get(b.user_name) || 0) + +b.points);
  return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([n]) => n);
}

/* ---------- «История аукционов»: статистика за период (SQL 125: auc_stats) + журнал событий ---------- */
async function sbRpc(fn, args) {
  const t = await getToken();
  const r = await fetch(`${SB}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: SB_KEY, 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify(args || {}) });
  const d = await r.json().catch(() => null);
  if (!r.ok) { const e = new Error(d?.message || 'HTTP ' + r.status); e.status = r.status; e.code = d?.code; throw e; }
  return d;
}
const isoDay = dt => { const d = new Date(dt); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const ST_ = { from: null, to: null, data: null, err: null, loading: false, heat: 'auc', top: 'wins', page: 0 };
(() => { const to = new Date(); const from = new Date(to); from.setFullYear(to.getFullYear() - 1); ST_.from = isoDay(from); ST_.to = isoDay(to); })();
const money = n => (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('ru-RU', { maximumFractionDigits: 2 });
const short = n => { n = Number(n) || 0; return n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace('.0', '') + 'M' : n >= 1e4 ? (n / 1e3).toFixed(n >= 1e5 ? 0 : 1).replace('.0', '') + 'K' : money(n); };

async function loadStats() {
  ST_.loading = true; ST_.err = null; drawStats();
  try {
    const to = new Date(ST_.to + 'T00:00:00'); to.setDate(to.getDate() + 1);
    ST_.data = await sbRpc('auc_stats', { p_from: new Date(ST_.from + 'T00:00:00').toISOString(), p_to: to.toISOString() });
  } catch (e) {
    ST_.data = null;
    ST_.err = /auc_stats|PGRST202|function/i.test(e.message + (e.code || '')) ? 'Статистика появится после SQL 125 (auc_stats).' : e.message;
  }
  ST_.loading = false; ST_.page = 0; drawStats();
}
function statsCalc(d) {
  const A = d.auctions || [], U = d.users || [];
  const order = A.slice().sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).map(a => a.id);
  const pos = new Map(order.map((id, i) => [id, i]));
  for (const u of U) {   // стрик — сколько аукционов подряд участвовал
    const idx = (u.aucs || []).map(id => pos.get(id)).filter(x => x != null).sort((a, b) => a - b);
    let best = 0, cur = 0, prev = -2;
    for (const i of idx) { cur = i === prev + 1 ? cur + 1 : 1; best = Math.max(best, cur); prev = i; }
    u.streak = best; u.part = idx.length;
  }
  const sum = k => A.reduce((s, a) => s + (Number(a[k]) || 0), 0);
  const top = U.slice().sort((a, b) => b.wins - a.wins || b.don + b.pts - a.don - a.pts)[0];
  return { A, U, pts: sum('pts'), don: sum('don'), bids: sum('bids'), top: top?.wins ? top : null };
}
function heatHtml(A) {
  const byDay = new Map();
  for (const a of A) { const k = isoDay(a.at); const v = byDay.get(k) || { auc: 0, pts: 0, don: 0 }; v.auc++; v.pts += +a.pts || 0; v.don += +a.don || 0; byDay.set(k, v); }
  const mode = ST_.heat; const val = v => !v ? 0 : mode === 'auc' ? v.auc : mode === 'pts' ? v.pts : mode === 'don' ? v.don : v.auc + (v.pts > 0) + (v.don > 0);
  const max = Math.max(1, ...[...byDay.values()].map(val));
  const end = new Date(ST_.to + 'T00:00:00'); const start = new Date(ST_.from + 'T00:00:00');
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));   // с понедельника
  const weeks = []; const months = [];
  for (let d = new Date(start), w = 0; d <= end; w++) {
    const col = [];
    for (let i = 0; i < 7; i++, d.setDate(d.getDate() + 1)) {
      const k = isoDay(d), v = byDay.get(k), x = val(v);
      if (i === 0 && d.getDate() <= 7) months.push([w, d.toLocaleDateString('ru-RU', { month: 'short' }).replace('.', '')]);
      const lvl = x ? Math.min(4, Math.ceil(x / max * 4)) : 0;
      const tip = `${new Date(k).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })}${v ? ` · аукционов ${v.auc} · баллов ${money(v.pts)} · донатов ${money(v.don)} ₽` : ' · пусто'}`;
      col.push(d > end ? '<i class="h-x"></i>' : `<i class="h-${lvl}" title="${esc(tip)}"></i>`);
    }
    weeks.push(`<span class="hcol">${col.join('')}</span>`);
  }
  return `<div class="heat-wrap"><div class="heat-m">${months.map(([w, n]) => `<span style="grid-column:${w + 1}">${n}</span>`).join('')}</div>
    <div class="heat-b"><div class="heat-d"><span>Пн</span><span></span><span>Ср</span><span></span><span>Пт</span><span></span><span>Вс</span></div><div class="heat">${weeks.join('')}</div></div></div>`;
}
function statsHtml() {
  const head = `<div class="hs-top"><h1 class="hs-title">История аукционов</h1>
    <div class="hs-range"><input class="in" type="date" id="hsFrom" value="${ST_.from}" max="${ST_.to}" aria-label="С"><span>—</span><input class="in" type="date" id="hsTo" value="${ST_.to}" min="${ST_.from}" aria-label="По"></div></div>`;
  const log = `<details class="box hs-log" id="hsLog" ${S.histAuction ? 'open' : ''}><summary class="h2">Журнал событий: что, откуда и куда</summary>${historyShell(true)}</details>`;
  if (ST_.loading && !ST_.data) return head + '<div class="hs-load"><span class="spin"></span></div>' + log;
  if (ST_.err) return head + `<div class="box empty">${esc(ST_.err)}</div>` + log;
  if (!ST_.data) return head + log;
  const c = statsCalc(ST_.data);
  const card = (cls, ico, v, label) => `<div class="hs-card ${cls}">${ico}<div><b>${v}</b><span>${label}</span></div></div>`;
  const I = {
    cup: '<svg viewBox="0 0 24 24"><path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v4M8 20h8"/></svg>',
    users: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M3 20c.6-3.4 3-5.5 6-5.5s5.4 2.1 6 5.5M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.8c1.6.8 2.7 2.6 3 5.2"/></svg>',
    gem: '<svg viewBox="0 0 24 24"><path d="M6 4h12l3 5-9 11L3 9zM3 9h18M9 4l3 16M15 4l-3 16"/></svg>',
    heart: '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>',
    ticket: '<svg viewBox="0 0 24 24"><path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4zM10 7v10" stroke-dasharray="2 2"/></svg>',
    crown: '<svg viewBox="0 0 24 24"><path d="M4 8l4 4 4-7 4 7 4-4-2 10H6z"/></svg>',
  };
  // дни недели (доля аукционов)
  const wd = [0, 0, 0, 0, 0, 0, 0]; for (const a of c.A) wd[(new Date(a.at).getDay() + 6) % 7]++;
  const wdMax = Math.max(1, ...wd), wdSum = c.A.length || 1;
  const WDN = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
  // лучшие участники
  const TOPS = { wins: ['Победы', u => u.wins, v => `${v} ${plural(v, 'победа', 'победы', 'побед')}`], pts: ['Баллы', u => u.pts, v => `${money(v)} б.`], don: ['Донаты', u => u.don, v => `${money(v)} ₽`], part: ['Участие', u => u.part, v => `${v} ${plural(v, 'аукцион', 'аукциона', 'аукционов')}`], streak: ['Стрик', u => u.streak, v => `${v} подряд`] };
  const [, gv, fv] = TOPS[ST_.top];
  const tops = c.U.filter(u => gv(u) > 0).sort((a, b) => gv(b) - gv(a)).slice(0, 10);
  // баллы vs донаты (в ₽ по курсу)
  const rub = Number(ST_.data.rub) || 1, ptsR = c.pts / rub, both = ptsR + c.don || 1;
  const pp = Math.round(ptsR / both * 100);
  const biggest = c.A.slice().sort((a, b) => b.total - a.total)[0];
  // список аукционов
  const PER = 8, pages = Math.max(1, Math.ceil(c.A.length / PER)); ST_.page = Math.min(ST_.page, pages - 1);
  const list = c.A.slice(ST_.page * PER, ST_.page * PER + PER);
  return head + `<div class="hs-cards">
      ${card('c-green', I.cup, c.A.length, 'аукционы')}${card('c-violet', I.users, c.U.length, 'участники')}${card('c-teal', I.gem, short(c.pts), 'баллы')}
      ${card('c-red', I.heart, short(c.don) + ' ₽', 'донаты')}${card('c-yellow', I.ticket, c.bids, 'ставки')}${card('c-gold', I.crown, c.top ? esc(c.top.name) : '—', 'топ победитель')}
    </div>
    <div class="hs-grid">
      <div class="hs-main">
        <div class="hs-row2">
          <div class="box hs-act"><div class="hs-bh"><h2 class="h2">Активность аукционов</h2><div class="hs-chips">${[['auc', 'Аукционы'], ['pts', 'Баллы'], ['don', 'Донаты'], ['all', 'Сводно']].map(([k, n]) => `<button type="button" class="hs-chip ${ST_.heat === k ? 'on' : ''}" data-act="hsHeat" data-id="${k}">${n}</button>`).join('')}</div></div>${heatHtml(c.A)}</div>
          <div class="box hs-wd"><h2 class="h2">Дни недели</h2><div class="wd">${wd.map((n, i) => `<div class="wd-c" title="${WDN[i]}: ${n} ${plural(n, 'аукцион', 'аукциона', 'аукционов')}"><small>${Math.round(n / wdSum * 100)}%</small><span><i style="height:${Math.max(3, n / wdMax * 100)}%"></i></span><b>${WDN[i]}</b></div>`).join('')}</div></div>
        </div>
        <div class="hs-listh"><h2 class="h2">Предыдущие аукционы</h2></div>
        ${list.length ? `<div class="hs-list">${list.map(a => `<button type="button" class="hs-auc" data-act="hsOpen" data-id="${a.id}">
            <span class="hs-at">${new Date(a.at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' })}<small>${new Date(a.at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</small></span>
            <span class="hs-t"><b>${esc(a.title)}</b><small>${a.winner ? `🏆 ${esc(a.winner.name)} · ${money(a.winner.total)} б.` : a.status === 'closed' ? 'без победителя' : 'идёт сейчас'}</small></span>
            <span class="hs-n"><b>${money(a.total)}</b><small>баллов</small></span><span class="hs-n"><b>${a.lots}</b><small>лотов</small></span><span class="hs-n"><b>${a.users}</b><small>участн.</small></span></button>`).join('')}</div>
          ${pages > 1 ? `<div class="hs-pg"><button type="button" data-act="hsPage" data-id="${ST_.page - 1}" ${ST_.page ? '' : 'disabled'}>‹</button>${Array.from({ length: pages }, (_, i) => `<button type="button" data-act="hsPage" data-id="${i}" class="${i === ST_.page ? 'on' : ''}">${i + 1}</button>`).join('')}<button type="button" data-act="hsPage" data-id="${ST_.page + 1}" ${ST_.page < pages - 1 ? '' : 'disabled'}>›</button></div>` : ''}`
          : '<div class="box empty">В этом диапазоне дат пока нет аукционов.</div>'}
      </div>
      <div class="hs-side">
        <div class="box"><h2 class="h2">Лучшие участники</h2><div class="hs-chips">${Object.entries(TOPS).map(([k, [n]]) => `<button type="button" class="hs-chip ${ST_.top === k ? 'on' : ''}" data-act="hsTop" data-id="${k}">${n}</button>`).join('')}</div>
          ${tops.length ? `<ol class="hs-top10">${tops.map((u, i) => `<li><span class="hs-pl p${i + 1}">${i + 1}</span><b>${esc(u.name)}</b><span>${fv(gv(u))}</span></li>`).join('')}</ol>` : '<div class="empty">В этом контексте пока нет участников.</div>'}</div>
        <div class="box"><h2 class="h2">Баллы и донаты</h2>
          <div class="hs-split"><div><b class="c-teal">${short(c.pts)}</b><small>баллы · ${pp}%</small></div><div class="r"><b class="c-red">${short(c.don)} ₽</b><small>донаты · ${100 - pp}%</small></div></div>
          <div class="hs-bar"><i style="width:${pp}%"></i></div>
          <div class="hs-mini"><span>Самый большой аукцион</span><b>${biggest ? `${esc(biggest.title)} · ${money(biggest.total)} б.` : '—'}</b></div>
          <div class="hs-mini"><span>Больше всех задонатил</span><b>${(() => { const u = c.U.slice().sort((a, b) => b.don - a.don)[0]; return u?.don ? `${esc(u.name)} · ${money(u.don)} ₽` : '—'; })()}</b></div>
        </div>
      </div>
    </div>` + log;
}
function drawStats() {
  if (S.tab !== 'history') return;
  const v = $('#view'); const open = $('#hsLog')?.open;
  const q = $('#hq')?.value, sc = $('#hsc')?.value;
  v.innerHTML = statsHtml();
  if (open != null && $('#hsLog')) $('#hsLog').open = open;
  if (q != null && $('#hq')) $('#hq').value = q;
  if (sc != null && $('#hsc')) $('#hsc').value = sc;
  if ($('#histList')) loadHistory();
}

let sheetSubmit = null;
function sheet(title, html, onSubmit) {
  $('#sheetTitle').textContent = title; $('#sheetBody').innerHTML = html; sheetSubmit = onSubmit;
  const d = $('#sheet'); if (!d.open) d.showModal();
  setTimeout(() => d.querySelector('.sheet-body input:not([type=radio]):not([type=checkbox]):not([type=hidden]), .sheet-body textarea')?.focus(), 50);
}
const closeSheet = () => $('#sheet').close();
$('#sheetBody').addEventListener('change', e => { const n = $('#newLotF'); if (e.target.name === 'lot' && n) n.hidden = e.target.value !== 'new'; });
$('#sheetForm').addEventListener('submit', async e => {
  if (e.submitter?.value === 'cancel') return;
  e.preventDefault();
  if (!sheetSubmit) return closeSheet();
  const btn = e.submitter; if (btn) btn.disabled = true;
  try { const keep = await sheetSubmit(new FormData(e.target)); if (!keep) closeSheet(); }
  catch (err) { toast(err.message, true); }
  finally { if (btn) btn.disabled = false; }
});
const acts = (label, cls = 'pri') => `<div class="sheet-acts"><button class="btn ghost" value="cancel" formnovalidate>Отмена</button><button class="btn ${cls}" value="ok">${label}</button></div>`;
const lotPick = (sel, withNew = true, name = 'lot') => `<ul class="pick">${A().lots.map(l => `<li><label><input type="radio" name="${name}" value="${l.id}" ${sel === l.id ? 'checked' : ''}><span class="grow">#${l.num} ${esc(l.name)}</span><span class="muted num">${fmt(l.total)}</span></label></li>`).join('')}
  ${withNew ? `<li><label><input type="radio" name="${name}" value="new"><span class="grow">Новый лот…</span></label></li>` : ''}</ul>`;
function pop(anchor, html) {
  const p = $('#pop'); p.innerHTML = html; p.hidden = false;
  const r = anchor.getBoundingClientRect();
  if (document.documentElement.dataset.theme === 'pointauc' && innerWidth >= 1100 && r.right < 90) {
    const top = Math.min(Math.max(8, r.top), innerHeight - p.offsetHeight - 8);
    p.style.top = top + 'px'; p.style.left = Math.min(r.right + 10, innerWidth - p.offsetWidth - 8) + 'px';
    return;
  }
  const top = r.bottom + 6 + p.offsetHeight > innerHeight ? Math.max(8, r.top - 6 - p.offsetHeight) : r.bottom + 6;
  p.style.top = top + 'px'; p.style.left = Math.min(Math.max(8, r.left), innerWidth - p.offsetWidth - 8) + 'px';
}
const closePop = () => { $('#pop').hidden = true; };

const isoAt = ms => new Date(ms).toISOString();
function applyLocal(b) {
  const d = S.adm; if (!d) return null;
  const a = d.auction, now = Date.now() + S.off;
  const lot = id => d.lots.find(l => l.id === id);
  const onLot = (id, p) => { const l = lot(id); if (l) { l.total = +l.total + p; l.bids = (+l.bids || 0) + (p > 0 ? 1 : -1); } };
  const newLot = (name, pts = 0) => {
    name = String(name || '').trim().slice(0, 80);
    if (!name) return null;
    const ex = d.lots.find(l => l.name.toLowerCase() === name.toLowerCase()); if (ex) return ex.id;
    const id = 'tmp' + (++S.tmp);
    d.lots.push({ id, num: d.lots.reduce((m, l) => Math.max(m, l.num), 0) + 1, name, total: pts, bids: pts ? 1 : 0 });
    return id;
  };
  let key = null;
  switch (b.a) {
    case 'control': {
      const s = Number(b.sec) || 0;
      if (b.op === 'start' && a.status === 'idle') {
        if (s > 0) Object.assign(a, { status: 'running', ends_at: isoAt(now + s * 1000), started_at: isoAt(now), left_ms: null });
        else Object.assign(a, { status: 'paused', left_ms: 0, ends_at: null });
      } else if (b.op === 'start' && a.status === 'paused') {
        const ms = (a.left_ms || 0) > 0 ? a.left_ms : Math.max(0, s * 1000);
        if (ms > 0) Object.assign(a, { status: 'running', ends_at: isoAt(now + ms), left_ms: null });
      } else if (b.op === 'pause' && a.status === 'running') Object.assign(a, { status: 'paused', left_ms: Math.max(0, Date.parse(a.ends_at) - now), ends_at: null });
      else if (b.op === 'add' && a.status === 'running') {
        const ms = Math.max(0, Date.parse(a.ends_at) - now + s * 1000);
        if (ms <= 0) Object.assign(a, { status: 'paused', left_ms: 0, ends_at: null });
        else a.ends_at = isoAt(now + ms);
      } else if (b.op === 'add' && a.status === 'paused') a.left_ms = Math.max(0, (a.left_ms || 0) + s * 1000);
      else if (b.op === 'set') {
        const ms = Math.max(0, s * 1000);
        if (a.status === 'running' && ms > 0) a.ends_at = isoAt(now + ms);
        else Object.assign(a, { status: 'paused', left_ms: ms, ends_at: null, ended_at: null });
      } else if (b.op === 'stop') Object.assign(a, { status: 'ended', ends_at: null, left_ms: null, ended_at: isoAt(now) });
      else if (b.op === 'reopen') Object.assign(a, { status: 'paused', left_ms: Math.max(0, s) * 1000, ended_at: null });
      else if (b.op === 'title' && b.title) a.title = String(b.title).trim().slice(0, 80);
      break;
    }
    case 'accept': a.accepting = !!b.on; break;
    case 'config': {
      const { wheel, alert, ...rest } = b.config || {};
      Object.assign(d.config, rest);
      if (wheel) d.config.wheel = { ...(d.config.wheel || {}), ...wheel };
      if (alert) d.config.alert = { ...(d.config.alert || {}), ...alert };
      break;
    }
    case 'lot':
      if (b.op === 'add') { const id = newLot(b.name, +b._pts || 0); if (id && String(id).startsWith('tmp')) { key = id; d.total = +d.total + (+b._pts || 0); } }
      else if (b.op === 'rename') { const l = lot(b.id); if (l && b.name) l.name = String(b.name).trim().slice(0, 80); }
      else if (b.op === 'delete') {
        const l = lot(b.id); if (!l) break;
        d.lots = d.lots.filter(x => x !== l);
        (d.bids || []).forEach(x => { if (x.lot_id === l.id && x.status === 'active') { x.lot_id = null; x.status = 'queue'; d.queue_count++; } });
      }
      break;
    case 'manual': if (!b._noLocal && b.lot) { onLot(b.lot, Number(b.points) || 0); d.total = +d.total + (Number(b.points) || 0); } break;
    case 'assign': {
      const x = (d.bids || []).find(y => y.id === b.bid); if (!x || !['active', 'queue'].includes(x.status)) break;
      const to = b.name ? newLot(b.name) : b.lot; if (to == null || !lot(to)) break;
      if (x.status === 'active' && x.lot_id) onLot(x.lot_id, -x.points);
      if (x.status === 'queue') d.queue_count = Math.max(0, d.queue_count - 1);
      x.status = 'active'; x.lot_id = to; onLot(to, +x.points);
      break;
    }
    case 'refund': case 'mark': {
      const x = (d.bids || []).find(y => y.id === b.bid); if (!x || !['active', 'queue', 'failed'].includes(x.status)) break;
      if (x.status === 'active' && x.lot_id) onLot(x.lot_id, -x.points);
      if (x.status !== 'failed') d.total = +d.total - x.points;
      if (x.status === 'queue') d.queue_count = Math.max(0, d.queue_count - 1);
      x.status = b.a === 'mark' && b.result === 'kept' ? 'kept' : 'refunded';
      break;
    }
    case 'wallet':
      if (b.op === 'spend') { const w = (d.wallets || []).find(x => x.name === b.name); if (w) w.balance -= +b.points; if (b.lot) { onLot(b.lot, +b.points); d.total = +d.total + +b.points; } }
      break;
    default: return null;
  }
  d.lots.sort((x, y) => y.total - x.total || x.num - y.num);
  S.ver++; render();
  return key;
}
function rekey(tmp, id) {
  // временный id лота → настоящий и в данных, иначе следующая отрисовка пересоздаст строку (дёргается)
  const d = S.adm;
  if (d) { (d.lots || []).forEach(l => { if (l.id === tmp) l.id = id; }); (d.bids || []).forEach(b => { if (b.lot_id === tmp) b.lot_id = id; }); }
  if (WH.out?.has?.(tmp)) { WH.out.delete(tmp); WH.out.add(id); }
  document.querySelectorAll(`[data-k="${tmp}"]`).forEach(el => { el.dataset.k = String(id); if (el.dataset.lot) el.dataset.lot = id; el._adm = null; });
}
function applyState(d) { S.adm = d; S.isAdmin = true; S.off = Date.parse(d.now) - Date.now(); render(); }
async function admDo(body, okMsg) {
  const key = applyLocal(body);
  S.busy++;
  try {
    const r = await aucApi('/auc/admin/do', body);
    if (key && r.id) rekey(key, r.id);
    if (okMsg) toast(okMsg);
    if (--S.busy === 0) { if (r.state) applyState(r.state); else loadAdmin(); }
    return r;
  } catch (e) {
    if (--S.busy === 0) { S.ver++; loadAdmin(); }
    throw e;
  }
}
async function batch(fn) { S.busy++; try { return await fn(); } finally { if (--S.busy === 0) loadAdmin(); } }
function finishSheet(winnerId) {
  const d = A(); const top = winnerId ?? d.lots[0]?.id ?? null;
  const live = (S.adm?.bids || []).filter(b => ['active', 'queue', 'failed'].includes(b.status));
  const by = s => live.filter(b => b.source === s).length;
  sheet('Завершить аукцион', `<p class="hint">Ставки на победителя остаются (пузокоины с него уходят тебе), остальным баллы возвращаются.</p>
    ${lotPick(top, false, 'winner')}
    <label class="check"><input type="checkbox" name="refund" ${S.adm?.config?.no_refund ? '' : 'checked'}><span>Вернуть баллы всем, кроме победителя</span></label>
    <div class="summary">
      <div><span>Пузокоины → обратно зрителю</span><b>${by('site')}</b></div>
      <div><span>Twitch → баллы канала обратно</span><b>${by('twitch')}</b></div>
      <div><span>Донаты, вручную → кошелёк аукциона</span><b>${by('da') + by('donatello') + by('donatepay') + by('donatex') + by('manual') + by('wallet')}</b></div>
    </div>${acts('Завершить', 'ok')}`,
    async f => {
      const r = await admDo({ a: 'finish', winner: f.get('winner') ? Number(f.get('winner')) : null, refund: f.get('refund') === 'on' });
      if (r.new_auction) { WH.result = null; WH.out.clear(); WH.msg = ''; }
      toast(r.new_auction
        ? `Завершено (победа ${r.won}, возвращено ${r.refunded}${r.kept ? `, оставлено ${r.kept}` : ''}) — начат новый аукцион`
        : `Готово: победа ${r.won}, возвращено ${r.refunded}${r.kept ? `, оставлено ${r.kept}` : ''}${r.failed ? `, ошибок ${r.failed} — см. «Все ставки»` : ''}`, !!r.failed);
    });
}
const setTab = t => {
  const was = S.tab; S.tab = t; closePop(); render();
  if (was !== t) { const el = t === 'wheel' ? $('#wapp') : $('#view'); el.classList.remove('fade-in'); void el.offsetWidth; el.classList.add('fade-in'); }
};

document.addEventListener('click', async e => {
  if (!e.target.closest('#pop') && !e.target.closest('[data-act=aucList],[data-act=view],[data-act=theme],[data-act=wSoundPop]')) closePop();
  if (!e.target.closest('#paImgPop') && !e.target.closest('[data-act=wImgPop]')) { const ip = $('#paImgPop'); if (ip && !ip.hidden) ip.hidden = true; }
  const tab = e.target.closest('#tabs [data-tab]'); if (tab) return setTab(tab.dataset.tab);
  const q = e.target.closest('.seg2 button'); if (q) { S.q = q.dataset.q; return renderRight(); }
  const wv = e.target.closest('[data-wv]'); if (wv) { const [k, v] = wv.dataset.wv.split(':'); return setW({ [k]: v }); }
  const pl = e.target.closest('[data-pal]'); if (pl) return setW({ palette: pl.dataset.pal });
  const wl = e.target.closest('[data-wl]'); if (wl) { const k = wl.dataset.wl; WH.wl[k] = !WH.wl[k]; ls.set('auc_wl_' + k, WH.wl[k] ? '1' : '0'); return renderWheelTab(); }
  const psvc = e.target.closest('[data-pa-svc]'); if (psvc) {
    const k = psvc.dataset.paSvc;
    S.fltSvc[k] = S.fltSvc[k] === false;
    return renderRight();
  }
  const pa = e.target.closest('[data-pa]'); if (pa) {
    const k = pa.dataset.pa;
    if (k === 'connect') return setTab('settings');
    if (k === 'int') { document.body.classList.toggle('pa-int-open'); return; }
    S.view[k] = !S.view[k]; ls.set('auc_' + k, S.view[k] ? '1' : '0'); return render();
  }
  const fl = e.target.closest('.flt'); if (fl) { S.flt[fl.dataset.flt] = !S.flt[fl.dataset.flt]; return renderRight(); }
  if (!e.target.closest('.pa-rnd-w')) document.querySelectorAll('.pa-rnd-menu').forEach(m => m.remove());
  const smc = e.target.closest('.lrow .sum.sum-can'); if (smc && S.isAdmin && !e.target.closest('.sum-edit')) return startSumEdit(smc);
  const nmc = e.target.closest('.lrow .nm.nm-can'); if (nmc && S.isAdmin && !e.target.closest('.nm-edit') && !e.target.closest('a')) return startLotEdit(nmc);
  const sg = e.target.closest('.st-seg button'); if (sg) {
    const box = sg.parentElement, k = box.dataset.seg, v = sg.dataset.v;
    box.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === sg));
    try { await admDo({ a: 'config', config: { [k]: v } }); stSaved(); } catch (err) { toast(err.message, true); }
    return;
  }
  const el = e.target.closest('[data-act]'); if (!el) return;
  const act = el.dataset.act, id = el.dataset.id, nid = Number(id);
  const a = A()?.auction;
  try {
    switch (act) {
      case 'setTimer': {
        if (!S.isAdmin) return;
        const curSec = Math.max(0, Math.round(S.shown ?? S.startSec));
        const cm = Math.floor(curSec / 60), cs = curSec % 60;
        return sheet('Установить таймер', `
          <div class="rates">
            <label>Минуты<input class="in" name="m" type="number" min="0" max="600" inputmode="numeric" value="${cm}"></label>
            <label>Секунды<input class="in" name="s" type="number" min="0" max="59" inputmode="numeric" value="${cs}"></label>
          </div>
          <div class="sheet-acts"><button type="button" class="btn ghost" data-act="zeroTimer">00:00</button><button class="btn ghost" value="cancel" formnovalidate>Отмена</button><button class="btn pri" value="ok">Применить</button></div>`,
          async f => {
            const total = Math.max(0, Math.min(36000, (Math.max(0, Math.floor(Number(f.get('m')) || 0)) * 60) + Math.max(0, Math.min(59, Math.floor(Number(f.get('s')) || 0)))));
            setStartSec(total);
            if (a.status === 'closed') {
              WH.result = null;
              await batch(async () => {
                await admDo({ a: 'new', title: activePreset()?.title || a.title || 'Аукцион' });
                await admDo({ a: 'control', op: 'set', sec: total });
              });
            } else if (a.status === 'idle') {
              try { await admDo({ a: 'control', op: 'set', sec: total }); } catch { tickClock(); }
            } else {
              await admDo({ a: 'control', op: 'set', sec: total });
            }
          });
      }
      case 'zeroTimer': {
        closeSheet();
        setStartSec(0);
        if (a.status === 'idle') {
          try { await admDo({ a: 'control', op: 'set', sec: 0 }); } catch { tickClock(); }
        } else if (['running', 'paused', 'ended'].includes(a.status)) {
          await admDo({ a: 'control', op: 'set', sec: 0 });
        }
        return tickClock();
      }
      case 'play':
        if (a.status === 'closed') {
          WH.result = null;
          await batch(async () => {
            await admDo({ a: 'new', title: activePreset()?.title || a.title || 'Аукцион' });
            if (S.startSec > 0) await admDo({ a: 'control', op: 'start', sec: S.startSec });
          });
          return;
        }
        if (a.status === 'idle') {
          if (S.startSec <= 0) return toast('Задай время (+1 или клик по таймеру)');
          return admDo({ a: 'control', op: 'start', sec: S.startSec });
        }
        if (a.status === 'running') return admDo({ a: 'control', op: 'pause' });
        if (a.status === 'paused') {
          const ms = a.left_ms || 0;
          if (ms <= 0 && S.startSec <= 0) return toast('Задай время (+1 или клик по таймеру)');
          return admDo({ a: 'control', op: 'start', sec: ms > 0 ? Math.ceil(ms / 1000) : S.startSec });
        }
        if (a.status === 'ended') {
          const sec = S.startSec > 0 ? S.startSec : 60;
          return admDo({ a: 'control', op: 'start', sec });
        }
        return;
      case 'minus': case 'plus': case 'plus2': {
        const dlt = act === 'plus2' ? 2 : act === 'plus' ? 1 : -1;
        if (a.status === 'closed') {
          WH.result = null;
          setStartSec(Math.max(0, S.startSec + dlt * 60));
          await admDo({ a: 'new', title: activePreset()?.title || a.title || 'Аукцион' });
          return tickClock();
        }
        if (a.status === 'idle') { setStartSec(Math.max(0, S.startSec + dlt * 60)); return tickClock(); }
        if (a.status === 'ended') return admDo({ a: 'control', op: 'set', sec: Math.max(0, dlt * 60) });
        if (['running', 'paused'].includes(a.status)) return admDo({ a: 'control', op: 'add', sec: 60 * dlt });
        return;
      }
      case 'reset':
        if (a.status === 'closed') { WH.result = null; return admDo({ a: 'new', title: activePreset()?.title || a.title || 'Аукцион' }); }
        if (['running', 'paused', 'ended'].includes(a.status)) return admDo({ a: 'control', op: 'set', sec: S.startSec });
        if (a.status === 'idle') { setStartSec(S.startSec > 0 ? 0 : 600); return tickClock(); }
        return;
      case 'addAll': return addAllBids();
      case 'acceptOn': return admDo({ a: 'accept', on: true }, 'Приём донатов включён');
      case 'finish': if (a.status === 'closed') return sheet('Новый аукцион', `<label class="field"><span>Название</span><input class="in" name="t" maxlength="80" value="Аукцион"></label>${acts('Создать')}`,
          f => { WH.result = null; return admDo({ a: 'new', title: f.get('t') }, 'Создан новый аукцион'); });
        return finishSheet();
      case 'finishWin': return finishSheet(WH.result?.id);
      case 'winOk': hideWinner(); WH.rerollCount = 0; return;
      case 'winReroll': hideWinner(); WH.rerollCount++; WH.result = null; WH.out.clear(); WH.elimQueue = null; WH.msg = ''; return doSpin();
      case 'winFinish': {
        const w = WH.result; hideWinner(); WH.rerollCount = 0;
        if (WH.custom) return;
        if (!w) return finishSheet();
        const r = await admDo({ a: 'finish', winner: w.id, refund: !S.adm?.config?.no_refund });
        if (r.new_auction) { WH.result = null; WH.out.clear(); WH.elimQueue = null; WH.msg = ''; setTab('lots'); }
        toast(r.new_auction
          ? `Победил «${w.name}» — начат новый аукцион`
          : `Готово: победа ${r.won}, возвращено ${r.refunded}${r.failed ? `, ошибок ${r.failed}` : ''}`, !!r.failed);
        return;
      }
      case 'spin': return doSpin();
      case 'dice': {
        if (curTheme() === 'pointauc') { WH.rnd = !WH.rnd; ls.set('auc_spin_rnd', WH.rnd ? '1' : '0'); return syncDice(); }
        const v = 10 + Math.floor(Math.random() * 41);
        if ($('#spinSec')) $('#spinSec').value = v;
        if ($('#paSpinSec')) $('#paSpinSec').value = v;
        WH.sec = v;
        return;
      }
      case 'elimReset': WH.out.clear(); WH.elimQueue = null; WH.result = null; WH.msg = ''; return renderWheelTab();
      case 'wCollapse': document.body.classList.toggle('pa-wcol-collapsed'); setTimeout(drawStatic, 180); return;
      case 'wImgPop': {
        const ip = $('#paImgPop'); if (!ip) return;
        ip.hidden = !ip.hidden;
        if (!ip.hidden && !STV.all && !STV.loading) load7tv(''); else if (!ip.hidden) render7tv();
        return;
      }
      case 'wSoundPop': {
        const c = wcfg();
        return pop(el, `
          <div class="pa-spop">
            <label><input type="checkbox" data-wb="sound_on" ${c.sound === 'ticks' ? 'checked' : ''}>Щелчки колеса</label>
            <div class="pa-spop-r"><span>Громкость</span><input type="range" id="paVolPop" min="0" max="1" step="0.05" value="${c.volume}"><button type="button" class="btn sm" data-act="soundTest">▶</button></div>
            <label><input type="checkbox" data-wb="accel" ${c.accel ? 'checked' : ''}>Ускорение в начале</label>
            <label><input type="checkbox" data-wb="reroll_on" ${c.reroll_on ? 'checked' : ''}>Показывать «Реролл»</label>
            <label><input type="checkbox" id="paAutoSpinPop" ${WH.auto ? 'checked' : ''}>Крутить само по таймеру</label>
          </div>`);
      }
      case 'dropInfoHide': WH.dropInfoHidden = true; ls.set('auc_drop_info_off', '1'); return renderWheelTab();
      case 'dropHelp': return sheet('Выбывание', `<p class="hint"><b>Новое</b> — сначала честно выбирается финальный победитель пропорционально его сумме, затем случайно строится порядок выбывания остальных участников для интриги.</p><p class="hint"><b>Классическое</b> — размер сектора обратно пропорционален сумме лота: чем больше сумма, тем меньше шанс выбыть в каждом раунде.</p><div class="sheet-acts"><button class="btn pri" value="cancel">Понятно</button></div>`, null);
      case 'rngHelp': return sheet('Генерация случайных чисел', `<p class="hint"><b>Стандартный</b> — криптографически стойкий генератор браузера <code>crypto.getRandomValues()</code>: непредсказуемый и равномерный выбор победителя.</p><p class="hint"><b>Random.org</b> — случайное число берётся с сервиса random.org (атмосферный шум). Если сервис не ответил за 4 секунды — используется стандартный генератор.</p><div class="sheet-acts"><button class="btn pri" value="cancel">Понятно</button></div>`, null);
      case 'wheelImport': {
        const curText = WH.custom ? WH.custom.map(x => `${x.name} - ${x.total}`).join('\n') : '';
        const rst = WH.custom ? '<button type="button" class="btn ghost" data-act="wheelImportClear">Вернуть лоты аука</button>' : '';
        return sheet('Импортировать своих участников', `<p class="hint">По одному на строку. Можно указать вес через дефис или двоеточие: <code>Название - 100</code> (без числа = 1).</p>
          <label class="field"><span>Участники</span><textarea class="in" name="raw" rows="10" placeholder="Участник 1 - 100&#10;Участник 2 - 50">${esc(curText)}</textarea></label>
          <div class="sheet-acts">${rst}<button class="btn ghost" value="cancel" formnovalidate>Отмена</button><button class="btn pri" value="ok">Применить</button></div>`,
          f => {
            const lines = String(f.get('raw') || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
            if (!lines.length) { WH.custom = null; WH.out.clear(); WH.elimQueue = null; WH.result = null; WH.msg = ''; renderWheelTab(); return; }
            WH.custom = lines.map((line, i) => {
              const m = line.match(/^(.+?)\s*[-–—:|]\s*(\d+(?:[.,]\d+)?)$/);
              const name = (m ? m[1] : line).trim().slice(0, 80);
              const total = m ? Math.max(0.01, Number(m[2].replace(',', '.')) || 1) : 1;
              return { id: 'c' + (i + 1), num: i + 1, name, total };
            });
            WH.out.clear(); WH.elimQueue = null; WH.result = null; WH.msg = '';
            renderWheelTab();
            toast(`Загружено участников: ${WH.custom.length}`);
          });
      }
      case 'wheelImportClear': closeSheet(); WH.custom = null; WH.out.clear(); WH.elimQueue = null; WH.result = null; WH.msg = ''; renderWheelTab(); toast('Возвращены лоты аукциона'); return;
      case 'imgReset': return setW({ image: '' });
      case 'set7tv': { const ip = $('#paImgPop'); if (ip) ip.hidden = true; return setW({ image: el.dataset.url || '' }); }
      case 'theme': {
        const cur = curTheme();
        return pop(el, THEMES.map(([k, n, c]) => `<button class="${cur === k ? 'on' : ''}" data-act="setTheme" data-id="${k}"><i class="theme-dot" style="background:${c}"></i>${n}${cur === k ? '<small>✓</small>' : ''}</button>`).join(''));
      }
      case 'setTheme': applyTheme(id); closePop(); return;
      case 'stGo': { e.preventDefault(); const sec = document.getElementById(id); if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); document.querySelectorAll('.st-nav a').forEach(x => x.classList.toggle('on', x === el)); return; }
      case 'setBg': ls.set('auc_bg', id || ''); applyLook(); $('#view').innerHTML = settingsHtml(); return;
      case 'setAcc': ls.set('auc_acc', id); applyLook(); $('#view').innerHTML = settingsHtml(); return;
      case 'cfgExport': return exportCfg();
      case 'hsHeat': ST_.heat = id; return drawStats();
      case 'hsTop': ST_.top = id; return drawStats();
      case 'hsPage': ST_.page = Math.max(0, nid); return drawStats();
      case 'hsOpen': { S.histAuction = nid; const lg = $('#hsLog'); if (lg) { lg.open = true; const sc = $('#hsc'); if (sc) { if (![...sc.options].some(o => o.value === id)) sc.insertAdjacentHTML('beforeend', `<option value="${id}">аукцион #${id}</option>`); sc.value = id; } loadHistory(); lg.scrollIntoView({ behavior: 'smooth', block: 'start' }); } return; }
      case 'soundTest': { const c = wcfg(); [0, 90, 170, 240, 300].forEach(t => setTimeout(() => W_.tick(+c.volume), t)); return; }
      case 'retry': { const r = await admDo({ a: 'retry' }); return toast(`Повторено: ${r.retried}, успешно: ${r.ok}`); }
      case 'archive': S.histAuction = 'all'; $('#view').dataset.tab = ''; return setTab('history');
      case 'aucList': {
        const list = getPresets();
        const cur = activePreset();
        const rows = list.map(p => `<button class="${cur?.id === p.id ? 'on' : ''}" data-act="presetPick" data-id="${esc(p.id)}">${esc(p.title)}<small>${cur?.id === p.id ? '✓' : (p.start_min ? p.start_min + 'м' : '')}</small></button>`).join('');
        const extra = S.isAdmin ? `<div class="pop-sep"></div><button data-act="presetEdit">✎ Редактировать пресет</button><button class="pop-add" data-act="presetNew">+ Новый пресет</button>` : '';
        return pop(el, rows + extra);
      }
      case 'presetPick': {
        closePop();
        if (!S.isAdmin) return;
        const p = getPresets().find(x => x.id === id);
        if (p) return applyPreset(p);
        return;
      }
      case 'presetEdit': closePop(); return openPresetEditor(activePreset(), false);
      case 'presetNew': closePop(); return openPresetEditor(null, true);
      case 'presetDel': {
        const curList = getPresets().filter(x => x.id !== id);
        if (!curList.length) return;
        closeSheet();
        await admDo({ a: 'config', config: { wheel: { presets: curList } } });
        await applyPreset(curList[0]);
        return;
      }
      case 'openAuc': closePop(); if (nid === A().auction.id) return setTab('lots'); S.histAuction = nid; $('#view').dataset.tab = ''; return setTab('history');
      case 'view': return pop(el, `<label><input type="checkbox" data-view="pct" ${S.view.pct ? 'checked' : ''}>Проценты</label><label><input type="checkbox" data-view="bars" ${S.view.bars ? 'checked' : ''}>Полоски</label><label><input type="checkbox" data-view="hide" ${S.view.hide ? 'checked' : ''}>Скрыть суммы</label>`);
      case 'eye': if (curTheme() === 'pointauc') { S.view.total = !S.view.total; ls.set('auc_total', S.view.total ? '1' : '0'); } else { S.view.hide = !S.view.hide; ls.set('auc_hide', S.view.hide ? '1' : '0'); } return render();
      case 'title': return sheet('Название аукциона', `<label class="field"><span>Название</span><input class="in" name="t" maxlength="80" value="${esc(a.title)}"></label>${acts('Сохранить')}`,
        f => admDo({ a: 'control', op: 'title', title: f.get('t') }));
      case 'rules': return sheet('Правила', `<p class="hint"><b># Заголовок</b>, <b>## Подзаголовок</b>, <b>**жирный**</b>. Пустое поле — правил нет.</p>
        <label class="field"><span>Текст</span><textarea class="in" name="r" maxlength="5000" rows="12">${esc(A().config?.rules || '')}</textarea></label>${acts('Сохранить')}`,
        async f => {
          const rules = String(f.get('r') || '');
          const cur = activePreset();
          const list = getPresets().map(x => x.id === cur?.id ? { ...x, rules } : x);
          return admDo({ a: 'config', config: { rules, wheel: { presets: list } } }, 'Правила сохранены');
        });
      case 'lotRename': { const l = lotsMap().get(nid); return sheet(`Лот #${l.num}`, `<label class="field"><span>Название</span><input class="in" name="n" maxlength="80" value="${esc(l.name)}"></label>${acts('Сохранить')}`,
        f => admDo({ a: 'lot', op: 'rename', id: nid, name: f.get('n') })); }
      case 'lotDel': { const l = lotsMap().get(nid); return admDo({ a: 'lot', op: 'delete', id: nid }, `Лот «${l?.name || ''}» удалён`); }
      case 'lotPlus': {
        const ex = el.closest('.lrow')?.querySelector('.pa-extra');
        const v = Number(ex?.value);
        if (ex && v) { ex.value = ''; return admDo({ a: 'manual', lot: nid, user: 'Стример', points: v }, 'Баллы добавлены'); }
        return sheet('Добавить баллы', `<input type="hidden" name="lot" value="${nid}"><p class="hint">Лот ${esc(lotLabel(nid))}</p>
          <label class="field"><span>Ник</span><input class="in" name="u" maxlength="60" required autocomplete="off" value="Стример"></label>
          <label class="field"><span>Баллы</span><input class="in" name="p" type="number" step="any" min="0.01" inputmode="decimal" required></label>${acts('Добавить')}`,
          f => admDo({ a: 'manual', lot: f.get('lot') ? Number(f.get('lot')) : null, user: f.get('u'), points: Number(f.get('p')) }, 'Баллы добавлены'));
      }
      case 'manual': return sheet('Добавить баллы', `${lotPick(null, false)}
        <label class="field"><span>Ник</span><input class="in" name="u" maxlength="60" required autocomplete="off" value="Стример"></label>
        <label class="field"><span>Баллы</span><input class="in" name="p" type="number" step="any" min="0.01" inputmode="decimal" required></label>${acts('Добавить')}`,
        f => admDo({ a: 'manual', lot: f.get('lot') ? Number(f.get('lot')) : null, user: f.get('u'), points: Number(f.get('p')) }, 'Баллы добавлены'));
      case 'assign': return sheet('Перенести ставку', `${lotPick(null)}<label class="field" id="newLotF" hidden><span>Название нового лота</span><input class="in" name="n" maxlength="80"></label>${acts('Перенести')}`,
        f => { const l = f.get('lot'); if (!l) throw new Error('Выбери лот'); return admDo({ a: 'assign', bid: nid, lot: l === 'new' ? null : Number(l), name: l === 'new' ? f.get('n') : null }, 'Перенесено'); });
      case 'assignSim': {
        const lotId = Number(el.dataset.lot);
        return admDo({ a: 'assign', bid: nid, lot: lotId }, `Вкинуто в ${lotLabel(lotId)}`);
      }
      case 'rndMenu': {
        const w = el.closest('.pa-rnd-w'), was = w.querySelector('.pa-rnd-menu');
        document.querySelectorAll('.pa-rnd-menu').forEach(m => m.remove());
        if (!was) w.insertAdjacentHTML('beforeend', `<div class="pa-rnd-menu" role="menu"><button type="button" role="menuitem" data-act="assignRnd" data-id="${nid}">🎲 Случайный лот</button></div>`);
        return;
      }
      case 'assignRnd': {
        document.querySelectorAll('.pa-rnd-menu').forEach(m => m.remove());
        const lots = (A()?.lots || []).filter(l => !l.deleted);
        if (!lots.length) return toast('Лотов пока нет', true);
        const l = lots[Math.floor(Math.random() * lots.length)];
        return admDo({ a: 'assign', bid: nid, lot: l.id }, `🎲 Упало в #${l.num} ${l.name}`);
      }
      case 'assignNew': {
        const b = S.adm.bids.find(x => x.id === nid);
        const msg = String(b?.message || b?.meta?.message || '').trim().slice(0, 80);
        if (msg) return admDo({ a: 'assign', bid: nid, lot: null, name: msg }, `Новый лот «${msg}»`);
        return sheet('Новый лот из ставки', `<label class="field"><span>Название лота</span><input class="in" name="n" maxlength="80" required placeholder="Название нового лота"></label>${acts('Создать')}`,
          f => { const n = String(f.get('n') || '').trim(); if (!n) throw new Error('Укажи название'); return admDo({ a: 'assign', bid: nid, lot: null, name: n }, `Новый лот «${n}»`); });
      }
      case 'dismiss': {
        const b = S.adm.bids.find(x => x.id === nid);
        if (!b) return;
        return admDo({ a: 'mark', bid: nid, result: 'kept' }, 'Удалено из ожидающих');
      }
      case 'refund': {
        const r = await admDo({ a: 'refund', bid: nid });
        toast(r.status === 'failed' ? 'Не получилось вернуть — см. ошибку' : 'Возвращено', r.status === 'failed');
        return;
      }
      case 'markDone': return admDo({ a: 'mark', bid: nid, result: 'refunded' }, 'Отмечено');
      case 'bidFilter': bidFilter = id; return renderView();
      case 'walletSpend': { const w = S.adm.wallets.find(x => x.name === id); return sheet(`Кошелёк «${w.name}»`, `<p class="hint">Доступно ${fmt(w.balance)} б.</p>${lotPick(null, false)}
        <label class="field"><span>Сколько поставить</span><input class="in" name="p" type="number" step="any" min="0.01" max="${w.balance}" value="${w.balance}" required></label>${acts('Поставить')}`,
        f => admDo({ a: 'wallet', op: 'spend', name: w.name, points: Number(f.get('p')), lot: f.get('lot') ? Number(f.get('lot')) : null }, 'Поставлено')); }
      case 'walletAdj': case 'walletAdd': return sheet(act === 'walletAdd' ? 'Начислить в кошелёк' : `Кошелёк «${id}»`, `
        <label class="field"><span>Ник</span><input class="in" name="u" maxlength="60" value="${esc(id || '')}" required></label>
        <label class="field"><span>Изменение (минус — списать)</span><input class="in" name="p" type="number" step="any" required></label>${acts('Сохранить')}`,
        f => admDo({ a: 'wallet', op: 'adjust', name: f.get('u'), points: Number(f.get('p')) }, 'Сохранено'));
      case 'histMore': return loadHistory(true);
      case 'csv': return exportCsv();
      case 'conn': { const r = await admDo({ a: 'connect', service: id }); location.href = r.url; return; }
      case 'disc': return admDo({ a: 'disconnect', service: id }, 'Отключено');
      case 'siteToggle': { const on = id === '1'; return admDo({ a: 'config', config: { site_enabled: on } }, on ? 'Донаты пузокоинами подключены' : 'Донаты пузокоинами отключены'); }
      case 'tok': return sheet(({ donatepay: 'Ключ DonatePay', donatex: 'Токен DonateX', donatello: 'Ссылка виджета Donatello' })[id], `<p class="hint">${id === 'donatello' ? 'В кабинете Donatello создай ОТДЕЛЬНЫЙ виджет «Алерти» (не тот, что подключён к сайту для пузокоинов) и вставь его ссылку. ' : ''}Хранится только на сервере и больше нигде не показывается.</p>
        <label class="field"><span>${({ donatepay: 'API-ключ', donatex: 'Внешний токен', donatello: 'https://donatello.to/widget/…/token/…' })[id]}</span><input class="in" name="t" type="password" autocomplete="off" required></label>${acts('Сохранить')}`,
        f => admDo({ a: 'token', service: id, token: f.get('t') }, 'Подключено'));
      case 'twRewards': { const r = await admDo({ a: 'twitch_rewards' }); return toast('Награды: ' + r.rewards.map(x => x.cost).join(', ')); }
      case 'copy': await navigator.clipboard.writeText(id).catch(() => {}); return toast('Скопировано');
    }
  } catch (err) { toast(err.message, true); }
});

document.addEventListener('change', async e => {
  const t = e.target;
  try {
    if (t.dataset.view) { S.view[t.dataset.view] = t.checked; ls.set('auc_' + t.dataset.view, t.checked ? (t.dataset.view === 'hide' ? '1' : '1') : '0'); return render(); }
    if (t.dataset.assign) {
      const bidId = Number(t.dataset.assign); const v = t.value; if (!v) return;
      const b = S.adm.bids.find(x => x.id === bidId);
      return admDo(v === 'new' ? { a: 'assign', bid: bidId, lot: null, name: String(b.message || b.meta?.message || '').slice(0, 80) } : { a: 'assign', bid: bidId, lot: Number(v) }, 'На лоте');
    }
    if (t.id === 'acceptTg') return admDo({ a: 'accept', on: t.checked }, t.checked ? 'Приём донатов включён' : 'Приём донатов выключен');
    if (t.id === 'noRefTg') return admDo({ a: 'config', config: { no_refund: t.checked } }, t.checked ? 'Без возврата: включено' : 'Возврат проигравшим включён');
    if (t.id === 'autoCreate') return admDo({ a: 'config', config: { auto_add: t.checked ? 'create' : 'none' } }, t.checked ? 'Ставки раскладываются по лотам автоматически' : 'Ставки ждут в «Ожидающих» — раскидываешь вручную');
    if (t.id === 'qSort') { S.qSort = t.value; ls.set('auc_qsort', t.value); return renderRight(); }
    if (t.id === 'hsc') return loadHistory();
    if (t.id === 'hsFrom' || t.id === 'hsTo') { if (!t.value) return; if (t.id === 'hsFrom') ST_.from = t.value; else ST_.to = t.value; if (ST_.from > ST_.to) [ST_.from, ST_.to] = [ST_.to, ST_.from]; return loadStats(); }
    if (t.dataset.loc === 'startMin') { setStartSec(Math.max(0, Math.min(600, Number(t.value) || 0)) * 60); tickClock(); return stSaved(); }
    if (t.id === 'themeSel') { applyTheme(t.value); return; }
    if (t.id === 'qSortSet') { S.qSort = t.value; ls.set('auc_qsort', t.value); if ($('#qSort')) $('#qSort').value = t.value; renderRight(); return stSaved(); }
    if (t.id === 'bgFile') { await uploadBg(t.files[0]); t.value = ''; return; }
    if (t.id === 'cfgImport') { await importCfg(t.files[0]); t.value = ''; return; }
    if (t.closest('#setForm') && t.name) return saveSettingsSoon(t.closest('#setForm'));
    if (t.id === 'autoSpin' || t.id === 'paAutoSpinPop') { WH.auto = t.checked; ls.set('auc_autospin', WH.auto ? '1' : '0'); if ($('#autoSpin')) $('#autoSpin').checked = WH.auto; }
    if (t.dataset.wb === 'sound_on') return setW({ sound: t.checked ? 'ticks' : 'none' });
    if (t.dataset.wb) return setW({ [t.dataset.wb]: t.checked });
    if (t.id === 'paHideOut') { WH.hideOut = t.checked; return renderWheelTab(); }
    if (t.id === 'paWheelStyle') return setW({ palette: t.value });
    if (t.id === 'paRng') { ls.set('auc_rng', t.value); return toast(t.value === 'randomorg' ? 'Победитель выбирается через Random.org' : 'Стандартный генератор'); }
    if (t.id === 'wSound') return setW({ sound: t.value });
    if (t.id === 'wRrPrice') { WH.rerollCount = 0; return setW({ reroll_price: Math.max(0, Number(t.value) || 0) }); }
    if (t.id === 'wRrSec') return setW({ reroll_sec: Math.max(5, Math.min(3600, Math.round(Number(t.value) || 60))) });
    if (t.id === 'wImgFile' || t.id === 'paImgFile') { await uploadImage(t.files[0]); t.value = ''; const ip = $('#paImgPop'); if (ip) ip.hidden = true; return; }
    if (t.id === 'paSpinMin' || t.id === 'paSpinMax') { ls.set(t.id === 'paSpinMin' ? 'auc_spin_min' : 'auc_spin_max', String(Math.min(120, Math.max(3, Math.round(Number(t.value) || 3))))); const [a, b] = spinRange(); ls.set('auc_spin_min', String(a)); ls.set('auc_spin_max', String(b)); $('#paSpinMin').value = a; $('#paSpinMax').value = b; return; }
    if (t.id === 'spinSec' || t.id === 'paSpinSec') { WH.sec = Math.max(3, Math.min(120, Number(t.value) || 10)); if ($('#spinSec')) $('#spinSec').value = WH.sec; if ($('#paSpinSec')) $('#paSpinSec').value = WH.sec; return; }
  } catch (err) { toast(err.message, true); render(); }
});
let hqT, stvT;
document.addEventListener('input', e => {
  if (e.target.id === 'accHex' && /^#[0-9a-f]{6}$/i.test(e.target.value.trim())) { const hx = e.target.value.trim().toLowerCase(); ls.set('auc_acc', hx); applyLook(); const sw = e.target.previousElementSibling; if (sw) sw.style.background = hx; document.querySelectorAll('.st-acc').forEach(b => b.classList.toggle('on', b.dataset.id === hx)); }
  if (e.target.id === 'hq') { clearTimeout(hqT); hqT = setTimeout(() => loadHistory(), 300); }
  if (e.target.id === 'w7tvSearch' || e.target.id === 'pa7tvSearch') { STV.q = e.target.value.trim(); render7tv(); }
  if (e.target.id === 'lotSearch') { S.search = e.target.value; renderLots($('#view')); }
  if (e.target.id === 'wVol' || e.target.id === 'paVolPop') setW({ volume: Number(e.target.value) });
  if (e.target.id === 'paSplit') setW({ split: Number(e.target.value) });
});
$('#wlItems')?.addEventListener('mouseover', e => {
  const r = e.target.closest('.wli');
  const id = r ? (Number.isFinite(Number(r.dataset.wlid)) && !String(r.dataset.wlid).startsWith('c') ? Number(r.dataset.wlid) : r.dataset.wlid) : null;
  if (id !== WH.hoverId) { WH.hoverId = id; drawStatic(); }
});
$('#wlItems')?.addEventListener('mouseleave', () => {
  if (WH.hoverId != null) { WH.hoverId = null; drawStatic(); }
});
document.addEventListener('submit', async e => {
  const f = e.target.closest('[data-form]'); if (!f) return;
  e.preventDefault();
  const fd = new FormData(f);
  try {
    if (f.dataset.form === 'lotAdd') {
      const n = String(fd.get('name') || '').trim(); if (!n) return;
      let pts = Number(fd.get('sum')) || 0;
      if (pts > 0 && fd.get('unit') === 'RUB') pts *= Number(S.adm?.config?.rates?.RUB) || 1;
      f.name.value = ''; f.sum.value = ''; f.name.focus();
      await batch(async () => {
        if (A()?.auction?.status === 'closed') { WH.result = null; await admDo({ a: 'new', title: activePreset()?.title || A()?.auction?.title || 'Аукцион' }); }
        const r = await admDo({ a: 'lot', op: 'add', name: n, _pts: pts });
        if (pts > 0 && r.id) await admDo({ a: 'manual', lot: r.id, user: 'Стример', points: pts, _noLocal: true });
      });
    } else if (f.dataset.form === 'settings') {
      return saveSettingsSoon(f, true);
    } else if (f.dataset.form === 'settings_old') {
      const rates = { ...S.adm.config.rates };
      for (const [k, v] of fd) if (k.startsWith('rate_') && v !== '') rates[k.slice(5)] = Number(v);
      if (!(rates.RUB > 0) || !(rates.UAH > 0)) return toast('Курс ₽ и ₴ должен быть больше 0', true);
      rates.site = rates.RUB;
      const wheel = {
        reroll_on: fd.get('reroll_on') === 'on',
        reroll_price: Math.max(0, Number(fd.get('reroll_price')) || 0),
        reroll_sec: Math.max(5, Math.min(3600, Math.round(Number(fd.get('reroll_sec')) || 60))),
        reroll_x2: fd.get('reroll_x2') === 'on',
      };
      WH.rerollCount = 0;
      await admDo({ a: 'config', config: { rates, add_sec: +fd.get('add_sec'), add_below_sec: +fd.get('add_below_sec'), min_site_bid: +fd.get('min_site_bid'),
        wheel_sec: +fd.get('wheel_sec'), twitch_costs: String(fd.get('twitch_costs')).split(/[,\s]+/).filter(Boolean), wheel } }, 'Сохранено');
    }
  } catch (err) { toast(err.message, true); }
});

document.addEventListener('dragstart', e => { const d = e.target.closest?.('.don[data-bid]'); if (d) { e.dataTransfer.setData('text/plain', d.dataset.bid); e.dataTransfer.effectAllowed = 'move'; } });
document.addEventListener('dragover', e => { const r = e.target.closest?.('.lrow'); if (r) { e.preventDefault(); document.querySelectorAll('.lrow.drop').forEach(x => x !== r && x.classList.remove('drop')); r.classList.add('drop'); } });
document.addEventListener('dragleave', e => { const r = e.target.closest?.('.lrow'); if (r && !r.contains(e.relatedTarget)) r.classList.remove('drop'); });
document.addEventListener('drop', async e => {
  const r = e.target.closest?.('.lrow'); if (!r) return;
  e.preventDefault(); r.classList.remove('drop');
  const bid = Number(e.dataTransfer.getData('text/plain')); if (!bid) return;
  try { await admDo({ a: 'assign', bid, lot: Number(r.dataset.lot) }, 'На лоте'); } catch (err) { toast(err.message, true); }
});

$('#winOver').addEventListener('click', e => { if (e.target === $('#winOver')) hideWinner(); });
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.matches?.('.pa-extra')) {
    e.preventDefault();
    const v = Number(e.target.value), lid = Number(e.target.dataset.extra);
    if (v && lid) { e.target.value = ''; admDo({ a: 'manual', lot: lid, user: 'Стример', points: v }, 'Баллы добавлены').catch(err => toast(err.message, true)); }
    return;
  }
  if (e.key === 'Escape' && !$('#winOver').hidden) { hideWinner(); return; }
  if (e.code !== 'Space' || S.tab !== 'wheel' || !S.isAdmin || $('#sheet').open || !$('#winOver').hidden) return;
  if (e.target.closest('input, textarea, select, button, [contenteditable]')) return;
  e.preventDefault(); doSpin();
});

applyLook();
syncDice();
if ($('#paRng')) $('#paRng').value = ls.get('auc_rng') || 'crypto';
connect();
if (S.uid) loadAdmin();
fetch(API + '/auc/state').then(r => r.json()).then(d => { if (!S.pub && d?.auction) { S.pub = d; S.off = Date.parse(d.now) - Date.now(); render(); } }).catch(() => {});
})();
