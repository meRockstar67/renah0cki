(() => {
'use strict';
const ruCoin = n => { const x = Math.abs(Math.trunc(Number(String(n ?? '').replace(/[^\d.-]/g, '')) || 0)), a = x % 10, b = x % 100; return a === 1 && b !== 11 ? 'пузокоин' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'пузокоина' : 'пузокоинов'; };

const SB_URL = 'https://api.renah0cki.xyz';
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzk0NjgyNjI0LCJleHAiOjE5NTIzNjI2MjR9.KOLZWhB7uFppGB8SoJ-hT7Ilz4lAb2yPuxrzZN-ynZA';
const API = 'https://cdn.renah0cki.xyz';
const DEFAULT_IMG = 'https://renah0cki.xyz/logo.png';
const FONTS = {
  Inter: '"Inter", system-ui, sans-serif',
  Montserrat: '"Montserrat", system-ui, sans-serif',
  Unbounded: '"Unbounded", system-ui, sans-serif',
  'Russo One': '"Russo One", system-ui, sans-serif',
  Spectral: '"Spectral", Georgia, serif',
};
const DEFAULTS = {
  duration: 8, min: 1, show_message: true, sound: true, sound_preset: 'chime', sound_url: '', volume: 75,
  tts: true, tts_voice: 'female', tts_viewer_pick: true, tts_volume: 85, tts_rate: 1, tts_engine: 'eleven', tts_model: 'turbo', tts_el_female: '', tts_el_male: '',
  theme: 'glass', anim: 'pop', layout: 'top',
  accent: '#8b5cf6', text_color: '#f3f4fa', bg_color: '#0e0e18', bg_alpha: 82,
  font: 'Inter', head_size: 34, msg_size: 20, img_size: 92, image_url: '', da_image_url: '', dn_image_url: '',
};

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('ru-RU');
let toastT;
function toast(msg, err = false) {
  const t = $('#toast'); t.textContent = msg; t.classList.toggle('err', err); t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3200);
}

function readSession() { try { return JSON.parse(localStorage.getItem('fh_session')); } catch { return null; } }
function jwtExp(t) { try { return JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000; } catch { return 0; } }
let refreshing = null;
async function getToken() {
  const s = readSession();
  if (!s?.token) return null;
  if (jwtExp(s.token) - Date.now() > 60e3) return s.token;
  if (!s.refreshToken) return null;
  if (!refreshing) refreshing = (async () => {
    try {
      const r = await fetch(`${SB_URL}/auth/v1/token?grant_type=refresh_token`, { method: 'POST', headers: { apikey: SB_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: s.refreshToken }) });
      if (!r.ok) { const f = readSession(); if (f?.token && jwtExp(f.token) - Date.now() > 60e3) return f.token; if ([400, 401, 403].includes(r.status) && f?.refreshToken === s.refreshToken) { try { localStorage.removeItem('fh_session'); sessionStorage.setItem('rn_relogin', '1'); } catch {} location.reload(); } return null; }
      const d = await r.json();
      localStorage.setItem('fh_session', JSON.stringify({ ...(readSession() || s), token: d.access_token, refreshToken: d.refresh_token }));
      return d.access_token;
    } catch { return null; } finally { setTimeout(() => { refreshing = null; }, 0); }
  })();
  return refreshing;
}
async function sb(path, body, strict = false) {
  const t = await getToken();
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, {
    method: body !== undefined ? 'POST' : 'GET',
    headers: { apikey: SB_KEY, Authorization: 'Bearer ' + (t || SB_KEY), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) { if (strict) throw new Error(j?.message || j?.error || 'HTTP ' + r.status); return null; }
  return j;
}
async function aucApi(path, body) {
  const t = await getToken();
  const r = await fetch(API + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}) },
    body: JSON.stringify(body || {}),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'HTTP ' + r.status);
  return d;
}
async function uploadFile(file) {
  const token = await getToken();
  if (!token) throw new Error('Нужно войти');
  const mime = file.type || (/\.avif$/i.test(file.name) ? 'image/avif' : /\.webp$/i.test(file.name) ? 'image/webp' : 'application/octet-stream');
  const r = await fetch(API + '/upload', {
    method: 'POST',
    headers: { 'Content-Type': mime, 'X-File-Name': encodeURIComponent(file.name), 'X-User-Id': S.uid, Authorization: 'Bearer ' + token },
    body: file,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.url) throw new Error(j.error || 'Ошибка загрузки');
  return j.url;
}

const S = { uid: readSession()?.user?.id || null, me: null, isAdmin: false, dockKey: '', alert: { ...DEFAULTS } };

function hexToRgba(hex, a) {
  const m = String(hex || '').replace('#', '').match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return `rgba(14, 14, 24, ${a})`;
  return `rgba(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}, ${a})`;
}

const DA_SVG = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 69 80"><path fill="#f57507" d="M34.86 46.59h-5.42a1.1 1.1 0 0 1-1.11-1.1l.48-4.89a1.1 1.1 0 0 1 1.11-.91h5.42a1.1 1.1 0 0 1 1.11 1.1l-.48 4.88a1.1 1.1 0 0 1-1.11.92zm.87-9.57h-5.52a1.1 1.1 0 0 1-1.11-1.06l1.5-16.51a1.1 1.1 0 0 1 1.11-.94h5.52a1.1 1.1 0 0 1 1.11 1.06l-1.54 16.52a1.1 1.1 0 0 1-1.06.93zm32.46-19.25c.59.68.88 1.57.8 2.46l-2.16 24.53c-.07.8-.43 1.55-1.01 2.11L48.17 63.91a3.3 3.3 0 0 1-2.35.94H27.04L10.5 80l1.28-15.16H3.37A3.37 3.37 0 0 1 .01 61.2L5.15 3.01A3.38 3.38 0 0 1 8.5 0h42.83c.99 0 1.92.43 2.56 1.17l14.3 16.6zM55.11 40.08l1.37-15.14a3.3 3.3 0 0 0-.86-2.45l-8.07-9.25a3.3 3.3 0 0 0-2.54-1.16H19.6a3.38 3.38 0 0 0-3.36 3.01l-3.03 34.07a3.37 3.37 0 0 0 3.36 3.64h24.99c.87 0 1.7-.33 2.33-.92l10.21-9.67c.59-.56.94-1.32 1.01-2.13z"/></svg>');
const DN_SVG = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#ffc21a"/><path fill="#1d4fd7" d="M32 49s-15-9.2-15-20.1C17 23.4 21.2 19 26.3 19c2.6 0 4.6 1.3 5.7 3.2 1.1-1.9 3.1-3.2 5.7-3.2C42.8 19 47 23.4 47 28.9 47 39.8 32 49 32 49z"/></svg>');

/* звук алерта с настройками c (база или база + вариация) */
let ac = null, prevSnd = null;
function playPreviewSound(c = S.alert) {
  const volRaw = Math.max(0, Math.min(1, (Number(c.volume ?? 75)) / 100));
  if (c.sound === false || volRaw <= 0.001) return;
  try { prevSnd?.pause(); } catch {}
  if (/^https:\/\//i.test(c.sound_url || '')) {
    prevSnd = new Audio(c.sound_url);
    prevSnd.volume = volRaw;
    prevSnd.play().catch(() => toast('Не удалось воспроизвести звук', true));
    return;
  }
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    const t = ac.currentTime, vol = volRaw * 0.45, p = c.sound_preset || 'chime';
    const seq = p === 'coin'
      ? [[987.77, 0, .09, 'triangle'], [1318.5, .08, .35, 'triangle']]
      : p === 'crystal'
        ? [[1046.5, 0, .45, 'sine'], [1567.98, .07, .5, 'sine'], [2093, .14, .65, 'sine']]
        : p === 'soft'
          ? [[523.25, 0, .55, 'sine'], [659.25, .06, .55, 'sine'], [783.99, .12, .6, 'sine']]
          : [[880, 0, .5, 'sine'], [1318.5, .09, .55, 'sine'], [1760, .18, .6, 'sine']];
    seq.forEach(([freq, delay, dur, type]) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(0, t + delay);
      g.gain.linearRampToValueAtTime(vol, t + delay + .02);
      g.gain.exponentialRampToValueAtTime(0.0008, t + delay + dur);
      o.connect(g).connect(ac.destination);
      o.start(t + delay); o.stop(t + delay + dur + .05);
    });
  } catch {}
}

let prevAudio = null;
async function playPreviewTts() {
  const vol = Math.max(0, Math.min(1, (Number(S.alert.tts_volume ?? 85)) / 100));
  if (vol <= 0.001) return toast('Громкость озвучки на 0%');
  const voice = S.alert.tts_voice === 'male' ? 'male' : 'female';
  const rate = Math.max(0.65, Math.min(1.6, Number(S.alert.tts_rate) || 1));
  const text = 'Топ стрим, удачи сегодня!';
  try { prevAudio?.pause(); } catch {}
  try {
    const t = await getToken();
    const el = S.alert.tts_engine === 'edge' ? 'off' : (S.alert['tts_el_' + voice] || EL_LIST?.def?.[voice] || '');
    const r = await fetch(`${API}/auc/tts?voice=${encodeURIComponent(voice)}&rate=${encodeURIComponent(rate.toFixed(2))}&text=${encodeURIComponent(text)}${el ? '&el=' + encodeURIComponent(el) + '&m=' + encodeURIComponent(S.alert.tts_model || 'turbo') : ''}`, t ? { headers: { Authorization: 'Bearer ' + t } } : undefined);
    if (!r.ok) throw new Error('tts ' + r.status);
    const url = URL.createObjectURL(await r.blob());
    prevAudio = new Audio(url);
    prevAudio.volume = vol;
    prevAudio.onended = () => URL.revokeObjectURL(url);
    await prevAudio.play();
  } catch {
    if ('speechSynthesis' in window) {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ru-RU'; u.volume = vol; u.rate = rate; u.pitch = voice === 'male' ? 0.82 : 1.08;
      speechSynthesis.speak(u);
    } else toast('Озвучка недоступна', true);
  }
}

/* общая форма: только озвучка и общее */
function applyTtsUi() {
  const a = S.alert;
  $('#ttsVolVal').textContent = `${a.tts_volume}%`;
  $('#ttsRateVal').textContent = `${Number(a.tts_rate || 1).toFixed(2)}×`;
  document.querySelectorAll('[data-seg="tts_voice"] button').forEach(b => b.classList.toggle('on', b.dataset.val === (a.tts_voice === 'male' ? 'male' : 'female')));
  const eng = a.tts_engine === 'edge' ? 'edge' : 'eleven';
  document.querySelectorAll('[data-seg="tts_engine"] button').forEach(b => b.classList.toggle('on', b.dataset.val === eng));
  const ev = $('#elVoices'); if (ev) ev.hidden = eng !== 'eleven';
}
function fillForm() {
  const f = $('#alertForm'), a = S.alert;
  f.min.value = a.min;
  f.show_message.checked = !!a.show_message;
  f.tts.checked = a.tts !== false;
  f.tts_viewer_pick.checked = a.tts_viewer_pick !== false;
  f.tts_volume.value = a.tts_volume ?? 85;
  f.tts_rate.value = a.tts_rate ?? 1;
  f.tts_model.value = a.tts_model || 'turbo';
  fillElVoices();
  applyTtsUi();
}
// голоса ElevenLabs (ключ и свои голоса — из meowlay на сервере)
let EL_LIST = null;
async function loadElVoices() {
  try { EL_LIST = await aucApi('/auc/admin/do', { a: 'eleven_voices' }); }
  catch (e) { EL_LIST = { voices: [], def: {}, error: e.message }; }
  fillElVoices();
}
function fillElVoices() {
  const f = $('#alertForm'); if (!f || !EL_LIST) return;
  const a = S.alert, L = EL_LIST.voices || [];
  for (const slot of ['female', 'male']) {
    const sel = f['tts_el_' + slot], cur = a['tts_el_' + slot] || EL_LIST.def?.[slot] || '';
    const opts = L.slice();
    if (cur && !opts.some(v => v.id === cur)) opts.unshift({ id: cur, name: 'Голос ' + cur.slice(0, 6) + '…' });
    sel.innerHTML = opts.length ? opts.map(v => `<option value="${esc(v.id)}"${v.id === cur ? ' selected' : ''}>${esc(v.name)}${v.gender ? ' · ' + esc(v.gender) : ''}</option>`).join('') : '<option value="">Нет голосов</option>';
  }
  vpRender();
  if (EL_LIST.error) $('#elHint').textContent = 'ElevenLabs недоступен: ' + EL_LIST.error + '. Донаты озвучит голос Microsoft.';
}

function readForm() {
  const f = $('#alertForm');
  S.alert = {
    ...S.alert,
    min: Math.max(1, Number(f.min.value) || 1),
    show_message: f.show_message.checked,
    tts: f.tts.checked,
    tts_viewer_pick: f.tts_viewer_pick.checked,
    tts_volume: Number(f.tts_volume.value),
    tts_rate: Number(f.tts_rate.value) || 1,
    tts_el_female: f.tts_el_female.value || S.alert.tts_el_female || '',
    tts_el_male: f.tts_el_male.value || S.alert.tts_el_male || '',
    tts_model: f.tts_model.value || 'turbo',
  };
  applyTtsUi();
  vpRender();
  if (!$('#varEd').hidden) drawPreview();
}

function renderLinks() {
  const me = S.me;
  if (!me?.username) return;
  const myUrl = `${location.origin}/donate/${encodeURIComponent(me.username)}`;
  $('#myLink').textContent = myUrl;
  $('#myLinkOpen').href = myUrl;
  $('#openMyDonate').href = myUrl;
  $('#openMyDonate').hidden = false;

  const on = me.coin_donate_enabled !== false;
  const tag = $('#myStateTag');
  tag.textContent = on ? 'Включена' : 'Отключена';
  tag.className = 'tag ' + (on ? 'ok' : 'off');
  const tb = $('#myToggle');
  tb.textContent = on ? 'Отключить' : 'Подключить';
  tb.className = 'btn sm ' + (on ? 'ghost' : 'pri');

  $('#obsLinks').hidden = !S.isAdmin;
  $('#obsStudio').hidden = !S.isAdmin;
  $('#varBox').hidden = !S.isAdmin;
  if (S.isAdmin) {
    $('#feedDockLink').textContent = `${location.origin}/donate-settings/feed.html${S.dockKey ? '?key=' + encodeURIComponent(S.dockKey) : ''}`;
    $('#feedWidgetLink').textContent = `${location.origin}/donate-settings/feed-widget.html`;
    $('#alertLink').textContent = `${location.origin}/auc/alert.html`;
    $('#overlayLink').textContent = `${location.origin}/auc/overlay.html`;
    $('#aucLink').textContent = `${location.origin}/auc/`;
  }
}

async function init() {
  if (!S.uid) { $('#needLogin').hidden = false; return; }
  const [profs, mine, adm] = await Promise.all([
    sb(`profiles?id=eq.${S.uid}&select=id,username,display_name,avatar_url,coin_donate_enabled`),
    sb('auc_donations?select=id,user_id,recipient_id,user_name,amount,message,kind,lot_label,created_at&order=id.desc&limit=15'),
    aucApi('/auc/admin/state').catch(() => null),
  ]);
  S.me = Array.isArray(profs) ? profs[0] : null;
  if (!S.me) { $('#needLogin').hidden = false; return; }
  $('#content').hidden = false;
  $('#mePill').hidden = false;
  $('#meName').textContent = S.me.display_name || S.me.username;
  $('#meAva').src = S.me.avatar_url || DEFAULT_IMG;

  if (adm?.config) {
    S.isAdmin = true;
    S.alert = { ...DEFAULTS, ...(adm.config.alert || {}) };
    const dk = await aucApi('/auc/feed/admin', { a: 'dock_key' }).catch(() => null);
    if (dk?.key) S.dockKey = dk.key;
    fillForm();
    loadElVoices();
    renderVars();
    openVar('__def', 1, true);
    initTw(adm.integrations);
  }
  renderLinks();

  if (Array.isArray(mine) && mine.length) {
    $('#mineBox').hidden = false;
    $('#mine').innerHTML = mine.map(m => {
      const incoming = m.recipient_id === S.uid && m.user_id !== S.uid;
      const tag = incoming
        ? `<span class="src wallet">получено от ${esc(m.user_name)}</span>`
        : m.kind === 'bid'
          ? `<span class="src site">ставка${m.lot_label ? ': ' + esc(m.lot_label) : ''}</span>`
          : '<span class="src">донат</span>';
      return `<li class="item"><span class="main"><b${incoming ? ' class="inc"' : ''}>${incoming ? '+' : ''}${fmt(m.amount)} ${ruCoin(m.amount)}</b> ${tag}</span>
        <span class="side">${new Date(m.created_at).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>${m.message ? `<span class="meta">«${esc(m.message)}»</span>` : ''}</li>`;
    }).join('');
  }
}

document.addEventListener('click', async e => {
  const c = e.target.closest('[data-copy]');
  if (c) {
    navigator.clipboard.writeText($('#' + c.dataset.copy).textContent).then(() => toast('Ссылка скопирована'), () => toast('Не удалось скопировать', true));
    return;
  }
  const vseg = e.target.closest('[data-seg="tts_voice"] button');
  if (vseg) { S.alert.tts_voice = vseg.dataset.val; applyTtsUi(); return; }
  const eseg = e.target.closest('[data-seg="tts_engine"] button');
  if (eseg) { S.alert.tts_engine = eseg.dataset.val; applyTtsUi(); return; }
  const bg = e.target.closest('#bgPick [data-bg]');
  if (bg) {
    $('#stage').dataset.bg = bg.dataset.bg;
    document.querySelectorAll('#bgPick button').forEach(b => b.classList.toggle('on', b === bg));
    return;
  }
  if (e.target.closest('[data-test-obs]')) {
    try { await aucApi('/auc/admin/do', { a: 'test_alert', voice: S.alert.tts_voice }); toast('Тестовый донат на 100 отправлен в OBS'); }
    catch (err) { toast(err.message, true); }
  }
});

$('#myToggle').addEventListener('click', async () => {
  const nextOn = !(S.me?.coin_donate_enabled !== false);
  try {
    const r = await sb('rpc/coin_donate_toggle', { p_enabled: nextOn }, true);
    S.me.coin_donate_enabled = r?.coin_donate_enabled ?? nextOn;
    toast(S.me.coin_donate_enabled ? 'Приём донатов включён' : 'Приём донатов отключён');
    renderLinks();
  } catch (err) { toast(err.message, true); }
});

$('#alertForm').addEventListener('input', readForm);
$('#alertForm').addEventListener('change', readForm);
$('#playTtsBtn').addEventListener('click', playPreviewTts);
$('#alertForm').addEventListener('submit', async e => {
  e.preventDefault();
  readForm();
  const btn = $('#saveBtn'); btn.disabled = true; btn.textContent = 'Сохраняю…';
  try {
    await aucApi('/auc/admin/do', { a: 'config', config: { alert: S.alert } });
    toast('Сохранено — OBS обновится сам');
  } catch (err) { toast(err.message, true); }
  finally { btn.disabled = false; btn.textContent = 'Сохранить'; }
});

/* ===================== ВАРИАЦИИ АЛЕРТА (как в DonationAlerts) =====================
   Хранятся в настройках алерта: S.alert.variations = [{ id, name, group, on, src, cond, amount, amount2, ... }].
   Виджет /auc/alert.html выбирает подходящую по сумме; группа N — отдельный источник alert.html?group=N. */
const VAR_NUM = { duration: 0, text_delay: 0, text_dur: 0, img_size: 0, volume: 75, head_size: 0, msg_size: 0, bg_alpha: 82 };
const DEF_ID = '__def';   // «Вариация по умолчанию» = общие настройки алерта (S.alert)
const SRC_LABEL = { all: 'Все донаты', coin: 'Пузокоины', da: 'DonationAlerts', dn: 'Donatello' };
const SRC_IC = { all: '★', coin: 'П', da: 'D', dn: '♥' };
const vars = () => (Array.isArray(S.alert.variations) ? S.alert.variations : (S.alert.variations = []));
let extraGroups = new Set();
let vEdit = null;   // id вариации в редакторе

const condText = v => v.cond === 'eq' ? `= ${fmt(v.amount)} ₽` : v.cond === 'range' ? `${fmt(v.amount)}–${fmt(v.amount2)} ₽` : `от ${fmt(v.amount)} ₽`;
function groupLink(g) { return `${location.origin}/auc/alert.html${g > 1 ? '?group=' + g : ''}`; }

function renderVars() {
  const list = vars();
  const groups = [...new Set([1, ...list.map(v => +v.group || 1), ...extraGroups])].sort((a, b) => a - b);
  $('#varGroups').innerHTML = groups.map(g => {
    const items = list.filter(v => (+v.group || 1) === g).sort((a, b) => (+a.amount || 0) - (+b.amount || 0));
    const tiles = items.map(v => `
      <div class="vtile${v.on === false ? ' off' : ''}${vEdit === v.id ? ' sel' : ''}" data-vid="${esc(v.id)}">
        <span class="vt-ic s-${esc(v.src || 'all')}" title="${esc(SRC_LABEL[v.src || 'all'])}">${SRC_IC[v.src || 'all'] || '★'}</span>
        <button type="button" class="vt-main" data-vopen="${esc(v.id)}"><b>${esc(v.name || condText(v))}</b><small>${esc(condText(v))}</small></button>
        <span class="vt-acts">
          <label class="sw" title="Включить / выключить"><input type="checkbox" data-vtoggle="${esc(v.id)}"${v.on !== false ? ' checked' : ''}><i></i></label>
          <button type="button" class="vt-gear" data-vopen="${esc(v.id)}" title="Настроить">⚙</button>
        </span>
      </div>`).join('');
    const def = g === 1 ? `
      <div class="vtile${vEdit === DEF_ID ? ' sel' : ''}">
        <span class="vt-ic s-def">D</span>
        <button type="button" class="vt-main" data-vdef><b>Вариация по умолчанию</b><small>когда не подошла ни одна</small></button>
        <span class="vt-acts"><button type="button" class="vt-gear" data-vdef title="Настроить">⚙</button></span>
      </div>` : '';
    return `<div class="vgrp">
      <div class="vgrp-head">
        <h3>Группа ${g}</h3>
        <span class="vgrp-link"><code>${esc(groupLink(g))}</code><button type="button" class="btn sm" data-vcopy="${g}">Копировать ссылку для OBS</button></span>
      </div>
      <div class="vtiles">${def}${tiles}
        <button type="button" class="vtile add" data-vadd="${g}">+ Добавить новую вариацию</button>
      </div>
      ${g > 1 ? '<p class="muted tiny">Добавь эту ссылку в OBS отдельным источником «Браузер» — он покажет только вариации этой группы.</p>' : ''}
    </div>`;
  }).join('');
}

function vForm() { return $('#varEd'); }
function vTab(name) {
  document.querySelectorAll('.var-tabs [data-vt]').forEach(b => b.classList.toggle('on', b.dataset.vt === name));
  document.querySelectorAll('.var-pane').forEach(p => { p.hidden = p.dataset.vp !== name; });
}
function vSyncUi() {
  const f = vForm();
  $('#vAmt2').hidden = f.cond.value !== 'range';
  for (const k of Object.keys(VAR_NUM)) { const m = f.querySelector(`[data-mirror="${k}"]`); if (m && document.activeElement !== m) m.value = f[k].value; }
  f.accent.disabled = !f.accent_on.checked;
  f.text_color.disabled = !f.text_on.checked;
  f.bg_color.disabled = !f.bg_on.checked;
  f.img_glow_color.disabled = f.img_glow_mode.value !== 'color';
  f.image_url.disabled = f.img_none.checked;
  f.sound_url.disabled = f.snd_off.checked;
  const url = f.img_none.checked ? '' : f.image_url.value.trim();
  $('#vImg').hidden = !/^https:\/\//i.test(url);
  if (/^https:\/\//i.test(url) && $('#vImg').src !== url) $('#vImg').src = url;
  $('#vImgNone').hidden = /^https:\/\//i.test(url);
  $('#vImgNone').textContent = f.img_none.checked ? 'без картинки' : f.classList.contains('is-def') ? 'стандартная' : 'как в «по умолчанию»';
}
function defAsVar() {
  const a = S.alert;
  return {
    id: DEF_ID, name: 'Вариация по умолчанию', group: 1, on: true, src: 'all', cond: 'gte', amount: 100,
    duration: a.duration ?? 8, text_delay: a.text_delay ?? 0, text_dur: a.text_dur ?? 0,
    theme: a.theme, anim: a.anim, layout: a.layout === 'none' ? 'top' : a.layout, font: a.font,
    accent: a.accent, text_color: a.text_color, bg_color: a.bg_color, bg_alpha: a.bg_alpha,
    image_url: a.layout === 'none' ? 'none' : (a.image_url || ''), img_size: a.img_size ?? 92, img_anim: a.img_anim || 'bob',
    img_x: a.img_x || 0, img_y: a.img_y || 0, img_glow: a.img_glow || 'accent', img_round: a.img_round || 'on',
    sound_url: a.sound === false ? 'off' : (a.sound_url || ''), volume: a.volume ?? 75,
    tts: a.tts === false ? 'off' : 'on', head_tpl: a.head_tpl || '', head_size: a.head_size ?? 34, msg_size: a.msg_size ?? 20,
  };
}
function openVar(id, group, quiet = false) {
  const isDef = id === DEF_ID;
  let v = isDef ? defAsVar() : vars().find(x => x.id === id);
  if (!v) {
    v = { id: 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: '', group: group || 1, on: true, src: 'all', cond: 'gte', amount: 100, _new: true };
  }
  vEdit = v.id;
  const f = vForm();
  f._v = v;
  const gs = [...new Set([1, 2, 3, ...vars().map(x => +x.group || 1), ...extraGroups, +v.group || 1])].sort((a, b) => a - b);
  f.group.innerHTML = gs.map(g => `<option value="${g}">Группа ${g}</option>`).join('');
  f.name.value = v.name || '';
  f.group.value = String(+v.group || 1);
  f.on.checked = v.on !== false;
  f.src.value = v.src || 'all';
  f.cond.value = v.cond || 'gte';
  f.amount.value = v.amount ?? 0;
  f.amount2.value = v.amount2 ?? '';
  for (const [k, d] of Object.entries(VAR_NUM)) f[k].value = v[k] ?? d;
  f.theme.value = v.theme || ''; f.anim.value = v.anim || ''; f.layout.value = v.layout || ''; f.font.value = v.font || '';
  f.accent_on.checked = !!v.accent; f.accent.value = v.accent || S.alert.accent || '#8b5cf6';
  f.text_on.checked = !!v.text_color; f.text_color.value = v.text_color || S.alert.text_color || '#f3f4fa';
  f.bg_on.checked = !!v.bg_color; f.bg_color.value = v.bg_color || S.alert.bg_color || '#0e0e18';
  if (v.bg_alpha == null) f.bg_alpha.value = S.alert.bg_alpha ?? 82;
  f.img_none.checked = v.image_url === 'none'; f.image_url.value = v.image_url && v.image_url !== 'none' ? v.image_url : '';
  f.snd_off.checked = v.sound_url === 'off'; f.sound_url.value = v.sound_url && v.sound_url !== 'off' ? v.sound_url : '';
  if (v.volume == null) f.volume.value = S.alert.volume ?? 75;
  f.tts.value = v.tts || '';
  f.head_tpl.value = v.head_tpl || '';
  f.img_anim.value = v.img_anim || '';
  f.img_x.value = v.img_x ?? 0; f.img_y.value = v.img_y ?? 0;
  const gl = v.img_glow || '';
  f.img_glow_mode.value = /^#/.test(gl) ? 'color' : gl;
  if (/^#[0-9a-f]{6}$/i.test(gl)) f.img_glow_color.value = gl;
  f.img_round.value = v.img_round || '';
  f.classList.toggle('is-def', isDef);
  // у «по умолчанию» нет варианта «как в по умолчанию» и галочек «свой»
  f.querySelectorAll('select option[value=""]').forEach(o => { o.hidden = o.disabled = isDef; });
  if (isDef) {
    f.accent_on.checked = f.text_on.checked = f.bg_on.checked = true;
    f.da_image_url.value = S.alert.da_image_url || '';
    f.dn_image_url.value = S.alert.dn_image_url || '';
    f.sound_preset.value = S.alert.sound_preset || 'chime';
  }
  $('#varTitle').textContent = isDef ? 'Вариация по умолчанию' : v._new ? 'Новая вариация' : `Вариация «${v.name || condText(v)}»`;
  $('#varDel').hidden = !!v._new || isDef;
  $('#varClose').hidden = isDef;
  vTab('main');
  vSyncUi();
  f.hidden = false;
  renderVars();
  drawPreview();
  if (!quiet) f.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function closeVar() { openVar(DEF_ID, 1, true); }
function readVar() {
  const f = vForm(), num = (x, lo, hi) => Math.max(lo, Math.min(hi, Number(x) || 0));
  const v = {
    id: f._v.id,
    name: f.name.value.trim().slice(0, 40),
    group: num(f.group.value, 1, 9) || 1,
    on: f.on.checked,
    src: f.src.value,
    cond: f.cond.value,
    amount: num(f.amount.value, 0, 1e9),
    duration: num(f.duration.value, 0, 300),
    text_delay: num(f.text_delay.value, 0, 60),
    text_dur: num(f.text_dur.value, 0, 300),
  };
  if (v.cond === 'range') v.amount2 = num(f.amount2.value, v.amount, 1e9) || v.amount;
  if (f.theme.value) v.theme = f.theme.value;
  if (f.anim.value) v.anim = f.anim.value;
  if (f.layout.value) v.layout = f.layout.value;
  if (f.font.value) v.font = f.font.value;
  if (f.accent_on.checked) v.accent = f.accent.value;
  if (f.text_on.checked) v.text_color = f.text_color.value;
  if (f.bg_on.checked) { v.bg_color = f.bg_color.value; v.bg_alpha = num(f.bg_alpha.value, 0, 100); }
  const img = f.image_url.value.trim(), snd = f.sound_url.value.trim();
  if (f.img_none.checked) v.image_url = 'none'; else if (img) v.image_url = img;
  if (f.snd_off.checked) v.sound_url = 'off'; else if (snd) v.sound_url = snd;
  if (+f.img_size.value > 0) v.img_size = num(f.img_size.value, 48, 240);
  if (+f.head_size.value > 0) v.head_size = num(f.head_size.value, 18, 60);
  if (+f.msg_size.value > 0) v.msg_size = num(f.msg_size.value, 12, 40);
  if (Number(f.volume.value) !== Number(S.alert.volume ?? 75)) v.volume = num(f.volume.value, 0, 100);
  if (f.tts.value) v.tts = f.tts.value;
  if (f.img_anim.value) v.img_anim = f.img_anim.value;
  v.img_x = num(f.img_x.value, -600, 600); v.img_y = num(f.img_y.value, -600, 600);
  if (f.img_round.value) v.img_round = f.img_round.value;
  if (f.img_glow_mode.value) v.img_glow = f.img_glow_mode.value === 'color' ? f.img_glow_color.value : f.img_glow_mode.value;
  const tpl = f.head_tpl.value.trim().slice(0, 120); if (tpl) v.head_tpl = tpl;
  return v;
}
// «по умолчанию»: поля редактора -> общие настройки алерта
function readDef() {
  const f = vForm(), num = (x, lo, hi, d) => { const n = Number(x); return Number.isFinite(n) && x !== '' ? Math.max(lo, Math.min(hi, n)) : d; };
  const a = { ...S.alert };
  a.duration = num(f.duration.value, 3, 60, 8);
  a.text_delay = num(f.text_delay.value, 0, 60, 0);
  a.text_dur = num(f.text_dur.value, 0, 300, 0);
  a.theme = f.theme.value || a.theme; a.anim = f.anim.value || a.anim; a.font = f.font.value || a.font;
  a.layout = f.img_none.checked ? 'none' : (f.layout.value || (a.layout === 'none' ? 'top' : a.layout));
  a.accent = f.accent.value; a.text_color = f.text_color.value; a.bg_color = f.bg_color.value; a.bg_alpha = num(f.bg_alpha.value, 0, 100, 82);
  a.image_url = f.image_url.value.trim();
  a.da_image_url = f.da_image_url.value.trim();
  a.dn_image_url = f.dn_image_url.value.trim();
  a.img_size = num(f.img_size.value, 48, 240, 92);
  a.img_anim = f.img_anim.value || 'bob';
  a.img_x = num(f.img_x.value, -600, 600, 0); a.img_y = num(f.img_y.value, -600, 600, 0);
  a.img_round = f.img_round.value || 'on';
  a.img_glow = f.img_glow_mode.value === 'color' ? f.img_glow_color.value : (f.img_glow_mode.value || 'accent');
  a.sound = !f.snd_off.checked; a.sound_url = f.sound_url.value.trim(); a.sound_preset = f.sound_preset.value;
  a.volume = num(f.volume.value, 0, 100, 75);
  a.tts = f.tts.value !== 'off';
  a.head_tpl = f.head_tpl.value.trim().slice(0, 120);
  a.head_size = num(f.head_size.value, 18, 60, 34);
  a.msg_size = num(f.msg_size.value, 12, 40, 20);
  return a;
}

/* ---------- превью: показывает именно тот донат, который сейчас настраивается ---------- */
const PREV_FONTS = FONTS;
const VAR_KEYS = ['theme', 'anim', 'layout', 'accent', 'text_color', 'bg_color', 'bg_alpha', 'font', 'head_size', 'msg_size', 'img_size', 'img_anim', 'img_x', 'img_y', 'img_glow', 'img_round', 'volume', 'head_tpl', 'text_delay', 'text_dur'];
function mergedCfg() {
  const f = vForm();
  if (f.classList.contains('is-def')) return { cfg: readDef(), v: null };
  const v = readVar(), c = { ...S.alert, _v: v };
  for (const k of VAR_KEYS) if (v[k] !== undefined && v[k] !== null && v[k] !== '') c[k] = v[k];
  if (+v.duration > 0) c.duration = +v.duration;
  if (v.image_url) c._img = v.image_url;
  if (v.sound_url === 'off') c.sound = false; else if (v.sound_url) { c.sound = true; c.sound_url = v.sound_url; }
  if (v.tts === 'off') c.tts = false; else if (v.tts === 'on') c.tts = true;
  return { cfg: c, v };
}
function sampleOf(v) {
  const src = v?.src || 'coin';
  const amount = v ? (+v.amount || 0) : 100;
  const unit = src === 'da' ? 'RUB' : src === 'dn' ? 'UAH' : ruCoin(amount);
  return { src, amount, amountText: `${fmt(amount)} ${unit}`, name: 'Зритель', msg: 'Топ стрим, удачи сегодня!' };
}
let prevTimers = [];
function drawPreview(play = false) {
  if (vForm().hidden) return;
  const { cfg: c, v } = mergedCfg(), d = sampleOf(v);
  const r = document.documentElement.style, al = $('#prevAl');
  const kind = d.src === 'da' || d.src === 'dn' ? d.src : 'coin';
  const hex = x => /^#[0-9a-f]{6}$/i.test(x || '');
  const acc = v && hex(v.accent) ? v.accent : kind === 'da' ? '#ff8a24' : kind === 'dn' ? '#ffc21a' : (hex(c.accent) ? c.accent : '#8b5cf6');
  al.dataset.theme = c.theme || 'glass';
  al.dataset.anim = c.anim || 'pop';
  al.dataset.layout = c._img === 'none' || c.layout === 'none' ? 'none' : (c.layout || 'top');
  r.setProperty('--al-accent', acc);
  r.setProperty('--al-text', hex(c.text_color) ? c.text_color : '#f3f4fa');
  r.setProperty('--al-bg', hexToRgba(c.bg_color || '#0e0e18', Math.max(0, Math.min(100, Number(c.bg_alpha ?? 82))) / 100));
  r.setProperty('--al-font', PREV_FONTS[c.font] || PREV_FONTS.Inter);
  r.setProperty('--al-hsz', (c.head_size || 34) + 'px');
  r.setProperty('--al-msz', (c.msg_size || 20) + 'px');
  r.setProperty('--al-isz', (c.img_size || 92) + 'px');
  const https = x => /^https:\/\//i.test(x || '');
  const src = https(c._img) ? c._img : kind === 'da' ? (https(c.da_image_url) ? c.da_image_url : DA_SVG)
    : kind === 'dn' ? (https(c.dn_image_url) ? c.dn_image_url : DN_SVG) : (https(c.image_url) ? c.image_url : DEFAULT_IMG);
  if ($('#prevImg').src !== src) $('#prevImg').src = src;
  $('#prevImg').dataset.ia = c.img_anim || 'bob';
  r.setProperty('--al-ix', (+c.img_x || 0) + 'px');
  r.setProperty('--al-iy', (+c.img_y || 0) + 'px');
  $('#prevImg').classList.toggle('no-glow', c.img_glow === 'off');
  $('#prevImg').classList.toggle('round', c.img_round !== 'off');
  $('#prevImg').classList.toggle('square', c.img_round === 'off');
  if (/^#[0-9a-f]{6}$/i.test(c.img_glow || '')) r.setProperty('--al-img-glow', hexToRgba(c.img_glow, 0.7)); else r.removeProperty('--al-img-glow');
  // заголовок по шаблону
  const h = $('#prevH'); h.innerHTML = '';
  const tpl = (c.head_tpl || '').trim() || '{username} — {amount}';
  for (const part of tpl.split(/(\{username\}|\{amount\}|\{message\})/)) {
    if (part === '{username}') h.append(d.name);
    else if (part === '{amount}') { const b = document.createElement('b'); b.textContent = d.amountText; h.append(b); }
    else if (part === '{message}') h.append(d.msg);
    else if (part) h.append(part);
  }
  $('#prevM').hidden = c.show_message === false;
  const when = v ? (v.cond === 'eq' ? `ровно ${fmt(v.amount)} ₽` : v.cond === 'range' ? `от ${fmt(v.amount)} до ${fmt(v.amount2 || v.amount)} ₽` : `от ${fmt(v.amount)} ₽`) : 'не подошла ни одна вариация';
  $('#prevNote').textContent = `Так будет выглядеть донат ${when}${v && v.src && v.src !== 'all' ? ' · ' + SRC_LABEL[v.src] : ''}. Длительность ${c.duration || 8} с.`;
  if (!play) return;
  // проиграть: появление, звук, задержка и длительность текста
  prevTimers.forEach(clearTimeout); prevTimers = [];
  const body = $('#prevBody'), tD = +c.text_delay || 0, tT = +c.text_dur || 0;
  al.classList.remove('show'); void al.offsetWidth;
  body.classList.toggle('txt-off', tD > 0);
  prevTimers.push(setTimeout(() => {
    al.classList.add('show');
    playPreviewSound(c);
    if (tD > 0) prevTimers.push(setTimeout(() => body.classList.remove('txt-off'), tD * 1000));
    if (tT > 0) prevTimers.push(setTimeout(() => body.classList.add('txt-off'), (tD + tT) * 1000));
    prevTimers.push(setTimeout(() => { al.classList.remove('show'); prevTimers.push(setTimeout(() => { body.classList.remove('txt-off'); al.classList.add('show'); }, 900)); }, (c.duration || 8) * 1000));
  }, 120));
}
async function saveVars(msg) {
  try {
    await aucApi('/auc/admin/do', { a: 'config', config: { alert: { variations: vars() } } });
    toast(msg || 'Вариации сохранены — OBS обновится сам');
    return true;
  } catch (err) { toast(err.message, true); return false; }
}

$('#varEd').addEventListener('input', e => {
  const f = vForm(), k = e.target.dataset.mirror;
  if (k) f[k].value = e.target.value;
  vSyncUi();
  drawPreview();
});
$('#varEd').addEventListener('change', () => { vSyncUi(); drawPreview(); });
$('#replayBtn').addEventListener('click', () => drawPreview(true));
$('#vPosReset').addEventListener('click', () => { const f = vForm(); f.img_x.value = 0; f.img_y.value = 0; vSyncUi(); drawPreview(); });
{
  const wrap = $('#prevAl .al-img-wrap');
  let drag = null;
  wrap.addEventListener('pointerdown', e => {
    if (vForm().hidden) return;
    e.preventDefault();
    const f = vForm();
    drag = { x: e.clientX, y: e.clientY, ox: +f.img_x.value || 0, oy: +f.img_y.value || 0 };
    wrap.setPointerCapture(e.pointerId);
    wrap.classList.add('dragging');
  });
  wrap.addEventListener('pointermove', e => {
    if (!drag) return;
    const f = vForm(), clamp = n => Math.max(-600, Math.min(600, Math.round(n)));
    f.img_x.value = clamp(drag.ox + e.clientX - drag.x);
    f.img_y.value = clamp(drag.oy + e.clientY - drag.y);
    drawPreview();
  });
  const end = () => { if (!drag) return; drag = null; wrap.classList.remove('dragging'); vSyncUi(); };
  wrap.addEventListener('pointerup', end);
  wrap.addEventListener('pointercancel', end);
}
document.querySelectorAll('.var-tabs [data-vt]').forEach(b => b.addEventListener('click', () => vTab(b.dataset.vt)));
$('#varClose').addEventListener('click', closeVar);
$('#varEd').addEventListener('submit', async e => {
  e.preventDefault();
  if (vForm().classList.contains('is-def')) {
    const a = readDef();
    for (const [u, what] of [[a.image_url, 'картинку'], [a.da_image_url, 'картинку DA'], [a.dn_image_url, 'картинку Donatello'], [a.sound_url, 'звук']]) {
      if (u && !/^https:\/\//i.test(u)) return toast(`Ссылка на ${what} должна начинаться с https://`, true);
    }
    S.alert = a;
    try { await aucApi('/auc/admin/do', { a: 'config', config: { alert: S.alert } }); toast('Вариация по умолчанию сохранена — OBS обновится сам'); }
    catch (err) { toast(err.message, true); }
    return;
  }
  const v = readVar();
  for (const [u, what] of [[v.image_url, 'картинку'], [v.sound_url, 'звук']]) {
    if (u && u !== 'none' && u !== 'off' && !/^https:\/\//i.test(u)) return toast(`Ссылка на ${what} должна начинаться с https://`, true);
  }
  const list = vars(), i = list.findIndex(x => x.id === v.id);
  if (i >= 0) list[i] = v; else list.push(v);
  extraGroups.delete(v.group);
  if (await saveVars()) { vForm()._v = v; $('#varDel').hidden = false; $('#varTitle').textContent = `Вариация «${v.name || condText(v)}»`; renderVars(); }
});
$('#varDel').addEventListener('click', async () => {
  const v = vForm()._v; if (!v || !confirm(`Удалить вариацию «${v.name || condText(v)}»?`)) return;
  S.alert.variations = vars().filter(x => x.id !== v.id);
  if (await saveVars('Вариация удалена')) closeVar();
});
$('#varAddGroup').addEventListener('click', () => {
  const used = new Set([1, ...vars().map(v => +v.group || 1), ...extraGroups]);
  let g = 2; while (used.has(g) && g < 9) g++;
  if (used.has(g)) return toast('Максимум 9 групп', true);
  extraGroups.add(g); renderVars();
});
$('#varGroups').addEventListener('click', async e => {
  const t = e.target;
  const open = t.closest('[data-vopen]'); if (open) return openVar(open.dataset.vopen);
  const add = t.closest('[data-vadd]'); if (add) return openVar(null, +add.dataset.vadd);
  if (t.closest('[data-vdef]')) return openVar(DEF_ID);
  const cp = t.closest('[data-vcopy]');
  if (cp) navigator.clipboard.writeText(groupLink(+cp.dataset.vcopy)).then(() => toast('Ссылка скопирована'), () => toast('Не удалось скопировать', true));
});
$('#varGroups').addEventListener('change', async e => {
  const id = e.target.dataset?.vtoggle; if (!id) return;
  const v = vars().find(x => x.id === id); if (!v) return;
  v.on = e.target.checked;
  if (vEdit === id) vForm().on.checked = v.on;
  renderVars();
  await saveVars(v.on ? 'Вариация включена' : 'Вариация выключена');
});
$('#vImgClear').addEventListener('click', () => { const f = vForm(); f.image_url.value = ''; f.img_none.checked = false; vSyncUi(); });
$('#vSndClear').addEventListener('click', () => { const f = vForm(); f.sound_url.value = ''; f.snd_off.checked = false; vSyncUi(); });
let vSnd = null;
$('#vSndPlay').addEventListener('click', () => {
  if (vForm().snd_off.checked) return toast('Звук выключен');
  playPreviewSound(mergedCfg().cfg);
});
async function vUpload(input, field, label) {
  const file = input.files?.[0]; input.value = '';
  if (!file) return;
  if (file.size > 15 * 1048576) return toast('Файл больше 15 МБ', true);
  try {
    toast(`Загружаю ${label}…`);
    const url = await uploadFile(file);
    const f = vForm(); f[field].value = url;
    if (field === 'image_url') f.img_none.checked = false; else if (field === 'sound_url') f.snd_off.checked = false;
    vSyncUi(); drawPreview(); toast('Загружено — нажми «Сохранить»');
  } catch (err) { toast(err.message, true); }
}
$('#vImgFile').addEventListener('change', e => vUpload(e.target, 'image_url', 'картинку'));
document.querySelectorAll('#varEd [data-up]').forEach(inp => inp.addEventListener('change', e => vUpload(e.target, e.target.dataset.up, 'картинку')));
$('#vSndFile').addEventListener('change', e => vUpload(e.target, 'sound_url', 'звук'));

/* ===================== ПОДБОР ГОЛОСА ELEVENLABS ===================== */
let VP = { src: 'mine', lib: [], page: 0, more: false, busy: false, audio: null, playing: '', t: 0 };
function vpCur(slot) { return S.alert['tts_el_' + slot] || EL_LIST?.def?.[slot] || ''; }
function vpItems() {
  const q = ($('#vpSearch')?.value || '').trim().toLowerCase(), g = $('#vpGender')?.value || '';
  if (VP.src === 'lib') return VP.lib;
  return (EL_LIST?.voices || []).filter(v => (!q || (v.name + ' ' + (v.gender || '')).toLowerCase().includes(q)) && (!g || !v.gender || v.gender === g));
}
function vpRender() {
  const box = $('#vpList'); if (!box) return;
  const list = vpItems(), cf = vpCur('female'), cm = vpCur('male');
  const meta = v => [v.gender === 'female' ? '♀' : v.gender === 'male' ? '♂' : '', v.age, v.accent, v.use, v.desc].filter(Boolean).map(esc).join(' · ');
  box.innerHTML = list.length ? list.map((v, i) => `<div class="vp-row${v.id === cf || v.id === cm ? ' cur' : ''}">
      <button type="button" class="vp-play${VP.playing === v.id ? ' on' : ''}" data-vplay="${i}" title="Послушать">${VP.playing === v.id ? '■' : '▶'}</button>
      <div><div class="vp-name">${esc(v.name)}</div><div class="vp-meta">${meta(v) || (VP.src === 'mine' ? 'твой голос' : '')}</div></div>
      <div class="vp-acts">
        <button type="button" class="btn sm${v.id === cf ? ' on' : ''}" data-vset="female" data-vi="${i}">${v.id === cf ? '♀ стоит' : '♀ Женский'}</button>
        <button type="button" class="btn sm${v.id === cm ? ' on' : ''}" data-vset="male" data-vi="${i}">${v.id === cm ? '♂ стоит' : '♂ Мужской'}</button>
      </div></div>`).join('')
    : `<div class="vp-empty">${VP.busy ? 'Загрузка…' : EL_LIST?.error ? esc(EL_LIST.error) : 'Ничего не нашлось'}</div>`;
  $('#vpMore').hidden = !(VP.src === 'lib' && VP.more);
  $('#vpLang').hidden = VP.src !== 'lib';
}
async function vpLoadLib(more) {
  VP.busy = true;
  if (!more) { VP.lib = []; VP.page = 0; vpRender(); }
  try {
    const r = await aucApi('/auc/admin/do', { a: 'eleven_library', search: $('#vpSearch').value, gender: $('#vpGender').value, lang: $('#vpLang').value, page: VP.page });
    VP.lib = more ? VP.lib.concat(r.voices || []) : (r.voices || []);
    VP.more = !!r.has_more;
  } catch (e) { toast(e.message, true); }
  VP.busy = false;
  vpRender();
}
function vpStop() { try { VP.audio?.pause(); } catch {} VP.audio = null; VP.playing = ''; }
async function vpPlay(v) {
  if (VP.playing === v.id) { vpStop(); vpRender(); return; }
  vpStop();
  VP.playing = v.id; vpRender();
  try {
    let src = v.preview;
    if (!src) {
      const t = await getToken();
      const r = await fetch(`${API}/auc/tts?voice=female&rate=1.00&text=${encodeURIComponent('Привет! Спасибо за донат, топ стрим!')}&el=${encodeURIComponent(v.id)}&m=${encodeURIComponent(S.alert.tts_model || 'turbo')}`, t ? { headers: { Authorization: 'Bearer ' + t } } : undefined);
      if (!r.ok) throw new Error('Не удалось озвучить');
      src = URL.createObjectURL(await r.blob());
    }
    if (VP.playing !== v.id) return;
    const a = new Audio(src);
    VP.audio = a;
    a.volume = Math.max(0.05, Math.min(1, (Number(S.alert.tts_volume ?? 85)) / 100));
    a.onended = a.onerror = () => { if (VP.audio === a) { VP.playing = ''; VP.audio = null; vpRender(); } };
    await a.play();
  } catch (e) { if (VP.playing === v.id) { VP.playing = ''; vpRender(); } toast(e.message || 'Не удалось проиграть', true); }
}
async function vpSet(slot, v) {
  let id = v.id;
  if (VP.src === 'lib' && v.owner && !(EL_LIST?.voices || []).some(x => x.id === id)) {
    try { id = (await aucApi('/auc/admin/do', { a: 'eleven_add', id: v.id, owner: v.owner, name: v.name })).id || id; }
    catch (e) { toast(e.message, true); return; }
  }
  EL_LIST = EL_LIST || { voices: [], def: {} };
  EL_LIST.voices = EL_LIST.voices || [];
  if (!EL_LIST.voices.some(x => x.id === id)) EL_LIST.voices.push({ id, name: v.name, gender: v.gender || '', preview: v.preview || '' });
  S.alert['tts_el_' + slot] = id;
  if (S.alert.tts_engine === 'edge') { S.alert.tts_engine = 'eleven'; applyTtsUi(); }
  fillElVoices();
  toast(`${slot === 'male' ? '♂ Мужской' : '♀ Женский'} голос: ${v.name}. Нажми «Сохранить»`);
}
document.addEventListener('click', e => {
  const src = e.target.closest('[data-vsrc]');
  if (src) {
    VP.src = src.dataset.vsrc;
    document.querySelectorAll('[data-vsrc]').forEach(b => b.classList.toggle('on', b === src));
    if (VP.src === 'lib' && !VP.lib.length) vpLoadLib(false); else vpRender();
    return;
  }
  const pl = e.target.closest('[data-vplay]');
  if (pl) { const v = vpItems()[+pl.dataset.vplay]; if (v) vpPlay(v); return; }
  const st = e.target.closest('[data-vset]');
  if (st) { const v = vpItems()[+st.dataset.vi]; if (v) vpSet(st.dataset.vset, v); return; }
  const vid = e.target.closest('[data-vid]');
  if (vid) {
    const id = $('#vpId').value.trim();
    if (!/^[A-Za-z0-9]{8,40}$/.test(id)) return toast('Это не похоже на ID голоса ElevenLabs', true);
    vpSet(vid.dataset.vid, { id, name: 'Голос ' + id.slice(0, 6) + '…' });
    return;
  }
  if (e.target.closest('#vpMore')) { VP.page++; vpLoadLib(true); }
});
['vpSearch', 'vpGender', 'vpLang'].forEach(id => $('#' + id)?.addEventListener('input', () => {
  if (VP.src !== 'lib') return vpRender();
  clearTimeout(VP.t); VP.t = setTimeout(() => vpLoadLib(false), 400);
}));
$('#vpSearch')?.addEventListener('keydown', e => { if (e.key === 'Enter') e.preventDefault(); });

// пропорции картинки в превью — для скруглённой рамки по её форме
$('#prevImg').addEventListener('load', e => {
  const i = e.target, ar = i.naturalWidth && i.naturalHeight ? i.naturalWidth / i.naturalHeight : 1;
  i.style.setProperty('--al-ar', Math.max(.2, Math.min(5, ar)).toFixed(4));
});
/* ===================== АЛЕРТЫ TWITCH =====================
   S.alert.tw = { tw_sub|tw_gift|tw_raid|tw_follow: { on, text, image_url ('none' — без картинки), sound_url ('off' — без звука),
   volume, duration, show_message, tts } }. Сервер шлёт событие в /auc/alert.html, только если on === true.
   Пока раздел видит только владелец (гейт новых фич). */
const TW_DEV_IDS = ['23c6cb47-27b0-45ac-8fd9-c43b84d57aba'];
const TW_KINDS = [
  { t: 'tw_sub', name: 'Подписка и продление', text: '{username} — подписка {months} мес.!', msg: true },
  { t: 'tw_gift', name: 'Подарочные сабки', text: '{username} дарит {count} саб.!' },
  { t: 'tw_raid', name: 'Рейд', text: 'Рейд от {username}: {viewers} зрителей!' },
  { t: 'tw_follow', name: 'Фолловер', text: '{username} — новый фолловер!' },
];
const TW_SVG_PREV = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2400 2800"><path fill="#9146ff" d="M500 0 0 500v1800h600v500l500-500h400l900-900V0H500zm1700 1300-400 400h-400l-350 350v-350H600V200h1600v1100z"/><rect fill="#9146ff" x="1700" y="550" width="200" height="600"/><rect fill="#9146ff" x="1150" y="550" width="200" height="600"/></svg>');
const twCfg = t => {
  if (!S.alert.tw || typeof S.alert.tw !== 'object') S.alert.tw = {};
  return (S.alert.tw[t] = { on: false, text: '', image_url: '', sound_url: '', volume: 75, duration: 6, show_message: true, tts: false, ...(S.alert.tw[t] || {}) });
};
function renderTwConn(ints) {
  const tw = ints?.twitch || {}, tag = $('#twConnTag'), note = $('#twConnNote');
  const ok = tw.state === 'ok', subs = tw.subs || {};
  tag.textContent = ok ? 'Twitch: ' + (tw.login || 'подключён') : 'Twitch не подключён';
  tag.className = 'tag ' + (ok ? 'ok' : 'off');
  const miss = ok ? [!subs.sub && 'подписки и гифты', !subs.follow && 'фолловы', subs.raid === false && 'рейды'].filter(Boolean) : [];
  note.hidden = ok && !miss.length;
  note.textContent = !ok ? 'Подключи Twitch в ленте событий (кнопка «Подключить» у Twitch) — без этого алерты не придут, но тест работает.'
    : `Twitch не дал доступ к: ${miss.join(', ')}. Переподключи Twitch в ленте событий («Обновить права» / «Переподкл.»).`;
}
function renderTw() {
  $('#twList').innerHTML = TW_KINDS.map(k => {
    const c = twCfg(k.t), img = c.image_url === 'none' ? '' : c.image_url, snd = c.sound_url === 'off' ? '' : c.sound_url;
    return `<div class="tw-item${c.on ? '' : ' off'}" data-tw="${k.t}">
      <div class="tw-top">
        <span class="tw-name"><i></i>${esc(k.name)}</span>
        <label class="check"><input type="checkbox" data-k="on"${c.on ? ' checked' : ''}><span>Включён</span></label>
        <button type="button" class="btn sm" data-tw-test>▶ Тест</button>
      </div>
      <div class="tw-body">
        <label class="field"><span class="lbl">Текст</span><input class="in" data-k="text" maxlength="200" value="${esc(c.text)}" placeholder="${esc(k.text)}"></label>
        <div class="tw-media">
          <img class="tw-prev" alt="" src="${esc(/^https:\/\//i.test(img) ? img : TW_SVG_PREV)}"${c.image_url === 'none' ? ' style="opacity:.25"' : ''}>
          <div class="tw-acts">
            <input class="in" data-k="image_url" value="${esc(img)}" placeholder="Картинка или гифка https://… (пусто — логотип Twitch)">
            <label class="btn sm">Загрузить<input type="file" data-tw-up="image_url" accept="image/*,.gif,.webp,.avif" hidden></label>
            <label class="check"><input type="checkbox" data-k="img_none"${c.image_url === 'none' ? ' checked' : ''}><span>Без картинки</span></label>
          </div>
        </div>
        <div class="tw-media">
          <span class="tw-snd">🔊</span>
          <div class="tw-acts">
            <input class="in" data-k="sound_url" value="${esc(snd)}" placeholder="Звук .mp3 https://… (пусто — встроенная мелодия)">
            <label class="btn sm">Загрузить MP3<input type="file" data-tw-up="sound_url" accept="audio/*,.mp3,.wav,.ogg,.m4a" hidden></label>
            <button type="button" class="btn sm ghost" data-tw-play>Прослушать</button>
            <label class="check"><input type="checkbox" data-k="snd_off"${c.sound_url === 'off' ? ' checked' : ''}><span>Без звука</span></label>
          </div>
        </div>
        <div class="grid2">
          <div class="field"><div class="field-top"><span class="lbl">Громкость</span><b class="val" data-v="volume">${+c.volume}%</b></div>
            <input class="range" type="range" data-k="volume" min="0" max="100" step="1" value="${+c.volume}"></div>
          <label class="field"><span class="lbl">Длительность, сек</span><input class="in" type="number" data-k="duration" min="2" max="60" inputmode="numeric" value="${+c.duration}"></label>
        </div>
        ${k.msg ? `<div class="toggles">
          <label class="check"><input type="checkbox" data-k="show_message"${c.show_message !== false ? ' checked' : ''}><span>Показывать сообщение подписчика</span></label>
          <label class="check"><input type="checkbox" data-k="tts"${c.tts ? ' checked' : ''}><span>Озвучивать сообщение (голос из настроек ниже)</span></label>
        </div>` : ''}
      </div>
    </div>`;
  }).join('');
}
function readTw(item) {
  const c = twCfg(item.dataset.tw), q = k => item.querySelector(`[data-k="${k}"]`);
  c.on = q('on').checked;
  c.text = q('text').value.trim().slice(0, 200);
  const img = q('image_url').value.trim(), snd = q('sound_url').value.trim();
  c.image_url = q('img_none').checked ? 'none' : img;
  c.sound_url = q('snd_off').checked ? 'off' : snd;
  q('image_url').disabled = q('img_none').checked;
  q('sound_url').disabled = q('snd_off').checked;
  c.volume = Math.max(0, Math.min(100, Math.round(+q('volume').value || 0)));
  c.duration = Math.max(2, Math.min(60, Math.round(+q('duration').value || 6)));
  if (q('show_message')) c.show_message = q('show_message').checked;
  if (q('tts')) c.tts = q('tts').checked;
  item.classList.toggle('off', !c.on);
  item.querySelector('[data-v="volume"]').textContent = c.volume + '%';
  const pv = item.querySelector('.tw-prev');
  pv.src = /^https:\/\//i.test(img) ? img : TW_SVG_PREV;
  pv.style.opacity = c.image_url === 'none' ? '.25' : '';
}
async function saveTw() {
  document.querySelectorAll('#twList [data-tw]').forEach(readTw);
  await aucApi('/auc/admin/do', { a: 'config', config: { alert: { tw: S.alert.tw } } });
}
function initTw(ints) {
  if (!S.isAdmin || !TW_DEV_IDS.includes(S.uid)) return;
  $('#twBox').hidden = false;
  renderTwConn(ints);
  renderTw();
  document.querySelectorAll('#twList [data-tw]').forEach(readTw);
  const list = $('#twList');
  const onEdit = e => { const it = e.target.closest('[data-tw]'); if (it && e.target.dataset.k) readTw(it); };
  list.addEventListener('input', onEdit);
  list.addEventListener('change', onEdit);
  list.addEventListener('change', async e => {
    const inp = e.target.closest('[data-tw-up]'); if (!inp || !inp.files?.[0]) return;
    const it = inp.closest('[data-tw]'), key = inp.dataset.twUp;
    try {
      toast('Загружаю…');
      const url = await uploadFile(inp.files[0]);
      it.querySelector(`[data-k="${key}"]`).value = url;
      it.querySelector(`[data-k="${key === 'image_url' ? 'img_none' : 'snd_off'}"]`).checked = false;
      readTw(it); toast('Загружено — не забудь сохранить');
    } catch (err) { toast(err.message, true); }
    inp.value = '';
  });
  list.addEventListener('click', async e => {
    const it = e.target.closest('[data-tw]'); if (!it) return;
    if (e.target.closest('[data-tw-play]')) {
      readTw(it);
      const c = twCfg(it.dataset.tw);
      playPreviewSound({ ...S.alert, sound: c.sound_url !== 'off', sound_url: c.sound_url === 'off' ? '' : c.sound_url, volume: c.volume });
      return;
    }
    const b = e.target.closest('[data-tw-test]'); if (!b) return;
    b.disabled = true;
    try {
      await saveTw();
      await aucApi('/auc/admin/do', { a: 'tw_test', type: it.dataset.tw });
      toast('Тест отправлен в OBS (настройки сохранены)');
    } catch (err) { toast(err.message, true); }
    finally { b.disabled = false; }
  });
  $('#twSave').addEventListener('click', async () => {
    const btn = $('#twSave'); btn.disabled = true; btn.textContent = 'Сохраняю…';
    try { await saveTw(); toast('Алерты Twitch сохранены — OBS обновится сам'); }
    catch (err) { toast(err.message, true); }
    finally { btn.disabled = false; btn.textContent = 'Сохранить алерты Twitch'; }
  });
}

init();
})();
