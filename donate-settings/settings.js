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
  tts: true, tts_voice: 'female', tts_viewer_pick: true, tts_volume: 85, tts_rate: 1, tts_engine: 'eleven', tts_el_female: '', tts_el_male: '',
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

let ac = null, prevSnd = null;
function playPreviewSound() {
  const volRaw = Math.max(0, Math.min(1, (Number(S.alert.volume ?? 75)) / 100));
  if (volRaw <= 0.001) return;
  try { prevSnd?.pause(); } catch {}
  if (/^https:\/\//i.test(S.alert.sound_url || '')) {
    prevSnd = new Audio(S.alert.sound_url);
    prevSnd.volume = volRaw;
    prevSnd.play().catch(() => toast('Не удалось воспроизвести MP3', true));
    return;
  }
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    const t = ac.currentTime;
    const vol = volRaw * 0.45;
    const p = S.alert.sound_preset || 'chime';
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
    const r = await fetch(`${API}/auc/tts?voice=${encodeURIComponent(voice)}&rate=${encodeURIComponent(rate.toFixed(2))}&text=${encodeURIComponent(text)}${el ? '&el=' + encodeURIComponent(el) : ''}`, t ? { headers: { Authorization: 'Bearer ' + t } } : undefined);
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

function applyPreview() {
  const a = S.alert;
  const r = document.documentElement.style;
  const al = $('#prevAl');
  al.dataset.theme = a.theme;
  al.dataset.anim = a.anim;
  al.dataset.layout = a.layout;
  r.setProperty('--al-accent', a.accent);
  r.setProperty('--al-text', a.text_color);
  r.setProperty('--al-bg', hexToRgba(a.bg_color, Math.max(0, Math.min(100, Number(a.bg_alpha))) / 100));
  r.setProperty('--al-font', FONTS[a.font] || FONTS.Inter);
  r.setProperty('--al-hsz', a.head_size + 'px');
  r.setProperty('--al-msz', a.msg_size + 'px');
  r.setProperty('--al-isz', (a.img_size ?? 92) + 'px');
  const src = /^https:\/\//i.test(a.image_url || '') ? a.image_url : DEFAULT_IMG;
  if ($('#prevImg').src !== src) $('#prevImg').src = src;
  $('#prevM').hidden = !a.show_message;

  $('#bgAlphaVal').textContent = `${a.bg_alpha}%`;
  $('#headSizeVal').textContent = `${a.head_size}px`;
  $('#msgSizeVal').textContent = `${a.msg_size}px`;
  $('#imgSizeVal').textContent = `${a.img_size ?? 92}px`;
  $('#volVal').textContent = `${a.volume}%`;
  $('#ttsVolVal').textContent = `${a.tts_volume}%`;
  $('#ttsRateVal').textContent = `${Number(a.tts_rate || 1).toFixed(2)}×`;

  document.querySelectorAll('[data-seg="theme"] button').forEach(b => b.classList.toggle('on', b.dataset.val === a.theme));
  document.querySelectorAll('[data-seg="tts_voice"] button').forEach(b => b.classList.toggle('on', b.dataset.val === (a.tts_voice === 'male' ? 'male' : 'female')));
  const eng = a.tts_engine === 'edge' ? 'edge' : 'eleven';
  document.querySelectorAll('[data-seg="tts_engine"] button').forEach(b => b.classList.toggle('on', b.dataset.val === eng));
  const ev = $('#elVoices'); if (ev) ev.hidden = eng !== 'eleven';
  document.querySelectorAll('#swatches [data-accent]').forEach(b => b.classList.toggle('on', b.dataset.accent.toLowerCase() === a.accent.toLowerCase()));
}

function fillForm() {
  const f = $('#alertForm');
  const a = S.alert;
  f.anim.value = a.anim;
  f.layout.value = a.layout;
  f.image_url.value = a.image_url || '';
  f.da_image_url.value = a.da_image_url || '';
  f.dn_image_url.value = a.dn_image_url || '';
  f.img_size.value = a.img_size ?? 92;
  f.accent.value = a.accent;
  f.text_color.value = a.text_color;
  f.bg_color.value = a.bg_color;
  f.bg_alpha.value = a.bg_alpha;
  f.font.value = a.font;
  f.head_size.value = a.head_size;
  f.msg_size.value = a.msg_size;
  f.duration.value = a.duration;
  f.min.value = a.min;
  f.show_message.checked = !!a.show_message;
  f.sound.checked = !!a.sound;
  f.sound_url.value = a.sound_url || '';
  f.sound_preset.value = a.sound_preset;
  f.volume.value = a.volume;
  f.tts.checked = a.tts !== false;
  f.tts_viewer_pick.checked = a.tts_viewer_pick !== false;
  f.tts_volume.value = a.tts_volume ?? 85;
  f.tts_rate.value = a.tts_rate ?? 1;
  fillElVoices();
  applyPreview();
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
  if (EL_LIST.error) $('#elHint').textContent = 'ElevenLabs недоступен: ' + EL_LIST.error + '. Донаты озвучит голос Microsoft.';
}

function readForm() {
  const f = $('#alertForm');
  S.alert = {
    ...S.alert,
    anim: f.anim.value,
    layout: f.layout.value,
    image_url: f.image_url.value.trim(),
    da_image_url: f.da_image_url.value.trim(),
    dn_image_url: f.dn_image_url.value.trim(),
    img_size: Number(f.img_size.value) || 92,
    accent: f.accent.value,
    text_color: f.text_color.value,
    bg_color: f.bg_color.value,
    bg_alpha: Number(f.bg_alpha.value),
    font: f.font.value,
    head_size: Number(f.head_size.value),
    msg_size: Number(f.msg_size.value),
    duration: Math.min(60, Math.max(3, Number(f.duration.value) || 8)),
    min: Math.max(1, Number(f.min.value) || 1),
    show_message: f.show_message.checked,
    sound: f.sound.checked,
    sound_url: f.sound_url.value.trim(),
    sound_preset: f.sound_preset.value,
    volume: Number(f.volume.value),
    tts: f.tts.checked,
    tts_viewer_pick: f.tts_viewer_pick.checked,
    tts_volume: Number(f.tts_volume.value),
    tts_rate: Number(f.tts_rate.value) || 1,
    tts_el_female: f.tts_el_female.value || S.alert.tts_el_female || '',
    tts_el_male: f.tts_el_male.value || S.alert.tts_el_male || '',
  };
  applyPreview();
}

function replayAnim() {
  const al = $('#prevAl');
  al.classList.remove('show');
  void al.offsetWidth;
  setTimeout(() => {
    al.classList.add('show');
    if (S.alert.sound) playPreviewSound();
    if (S.alert.tts) setTimeout(playPreviewTts, S.alert.sound ? 600 : 80);
  }, 80);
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
  const seg = e.target.closest('[data-seg="theme"] button');
  if (seg) { S.alert.theme = seg.dataset.val; applyPreview(); return; }
  const vseg = e.target.closest('[data-seg="tts_voice"] button');
  if (vseg) { S.alert.tts_voice = vseg.dataset.val; applyPreview(); return; }
  const eseg = e.target.closest('[data-seg="tts_engine"] button');
  if (eseg) { S.alert.tts_engine = eseg.dataset.val; applyPreview(); return; }
  const sw = e.target.closest('#swatches [data-accent]');
  if (sw) { S.alert.accent = sw.dataset.accent; $('#alertForm').accent.value = sw.dataset.accent; applyPreview(); return; }
  const bg = e.target.closest('#bgPick [data-bg]');
  if (bg) {
    $('#stage').dataset.bg = bg.dataset.bg;
    document.querySelectorAll('#bgPick button').forEach(b => b.classList.toggle('on', b === bg));
    return;
  }
  if (e.target.closest('[data-test-obs]')) {
    try { await aucApi('/auc/admin/do', { a: 'test_alert', voice: S.alert.tts_voice }); toast('Тестовый донат отправлен в OBS'); }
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
$('#playSoundBtn').addEventListener('click', playPreviewSound);
$('#playTtsBtn').addEventListener('click', playPreviewTts);
$('#replayBtn').addEventListener('click', replayAnim);
$('#clearImg').addEventListener('click', () => { $('#alertForm').image_url.value = ''; readForm(); });
$('#clearDaImg').addEventListener('click', () => { $('#alertForm').da_image_url.value = ''; readForm(); });
$('#clearDnImg').addEventListener('click', () => { $('#alertForm').dn_image_url.value = ''; readForm(); });
$('#clearSound').addEventListener('click', () => { $('#alertForm').sound_url.value = ''; readForm(); });

async function handleUploadTo(inputEl, targetName, kindLabel = 'файл') {
  const file = inputEl.files?.[0];
  inputEl.value = '';
  if (!file) return;
  if (file.size > 15 * 1048576) return toast('Файл больше 15 МБ', true);
  try {
    toast(`Загружаю ${kindLabel}…`);
    const url = await uploadFile(file);
    $('#alertForm')[targetName].value = url;
    readForm();
    toast('Загружено — нажми «Сохранить настройки»');
  } catch (err) { toast(err.message, true); }
}
$('#imgFile').addEventListener('change', e => handleUploadTo(e.target, 'image_url', 'картинку'));
$('#daImgFile').addEventListener('change', e => handleUploadTo(e.target, 'da_image_url', 'картинку'));
$('#dnImgFile').addEventListener('change', e => handleUploadTo(e.target, 'dn_image_url', 'картинку'));
$('#soundFile').addEventListener('change', e => handleUploadTo(e.target, 'sound_url', 'звук'));

$('#resetBtn').addEventListener('click', () => {
  S.alert = { ...DEFAULTS, variations: S.alert.variations || [] };   // вариации сброс не трогает
  fillForm();
  toast('Сброшено к стандарту — нажми «Сохранить»');
});

$('#alertForm').addEventListener('submit', async e => {
  e.preventDefault();
  readForm();
  if (S.alert.image_url && !/^https:\/\//i.test(S.alert.image_url)) return toast('Ссылка на картинку должна начинаться с https://', true);
  if (S.alert.da_image_url && !/^https:\/\//i.test(S.alert.da_image_url)) return toast('Ссылка на картинку DA должна начинаться с https://', true);
  if (S.alert.dn_image_url && !/^https:\/\//i.test(S.alert.dn_image_url)) return toast('Ссылка на картинку Donatello должна начинаться с https://', true);
  if (S.alert.sound_url && !/^https:\/\//i.test(S.alert.sound_url)) return toast('Ссылка на звук должна начинаться с https://', true);
  const btn = $('#saveBtn'); btn.disabled = true; btn.textContent = 'Сохраняю…';
  try {
    await aucApi('/auc/admin/do', { a: 'config', config: { alert: S.alert } });
    toast('Настройки OBS сохранены и применены');
  } catch (err) { toast(err.message, true); }
  finally { btn.disabled = false; btn.textContent = 'Сохранить настройки'; }
});

/* ===================== ВАРИАЦИИ АЛЕРТА (как в DonationAlerts) =====================
   Хранятся в настройках алерта: S.alert.variations = [{ id, name, group, on, src, cond, amount, amount2, ... }].
   Виджет /auc/alert.html выбирает подходящую по сумме; группа N — отдельный источник alert.html?group=N. */
const VAR_NUM = { duration: 0, text_delay: 0, text_dur: 0, img_size: 0, volume: 75, head_size: 0, msg_size: 0, bg_alpha: 82 };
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
      <div class="vtile">
        <span class="vt-ic s-def">D</span>
        <button type="button" class="vt-main" data-vdef><b>Вариация по умолчанию</b><small>общие настройки ниже</small></button>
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
  f.image_url.disabled = f.img_none.checked;
  f.sound_url.disabled = f.snd_off.checked;
  const url = f.img_none.checked ? '' : f.image_url.value.trim();
  $('#vImg').hidden = !/^https:\/\//i.test(url);
  if (/^https:\/\//i.test(url) && $('#vImg').src !== url) $('#vImg').src = url;
  $('#vImgNone').hidden = /^https:\/\//i.test(url);
  $('#vImgNone').textContent = f.img_none.checked ? 'без картинки' : 'как в общих';
}
function openVar(id, group) {
  let v = vars().find(x => x.id === id);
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
  $('#varDel').hidden = !!v._new;
  vTab('main');
  vSyncUi();
  f.hidden = false;
  renderVars();
  f.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function closeVar() { vEdit = null; vForm().hidden = true; renderVars(); }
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
  const tpl = f.head_tpl.value.trim().slice(0, 120); if (tpl) v.head_tpl = tpl;
  return v;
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
});
$('#varEd').addEventListener('change', vSyncUi);
document.querySelectorAll('.var-tabs [data-vt]').forEach(b => b.addEventListener('click', () => vTab(b.dataset.vt)));
$('#varClose').addEventListener('click', closeVar);
$('#varEd').addEventListener('submit', async e => {
  e.preventDefault();
  const v = readVar();
  for (const [u, what] of [[v.image_url, 'картинку'], [v.sound_url, 'звук']]) {
    if (u && u !== 'none' && u !== 'off' && !/^https:\/\//i.test(u)) return toast(`Ссылка на ${what} должна начинаться с https://`, true);
  }
  const list = vars(), i = list.findIndex(x => x.id === v.id);
  if (i >= 0) list[i] = v; else list.push(v);
  extraGroups.delete(v.group);
  if (await saveVars()) { vForm()._v = v; $('#varDel').hidden = false; renderVars(); }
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
  if (t.closest('[data-vdef]')) { $('#obsStudio').scrollIntoView({ behavior: 'smooth' }); return; }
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
  const f = vForm(), url = f.sound_url.value.trim() || S.alert.sound_url;
  try { vSnd?.pause(); } catch {}
  if (f.snd_off.checked) return toast('У вариации выключен звук');
  if (!/^https:\/\//i.test(url || '')) return playPreviewSound();
  vSnd = new Audio(url); vSnd.volume = Math.max(0, Math.min(1, Number(f.volume.value) / 100));
  vSnd.play().catch(() => toast('Не удалось воспроизвести', true));
});
async function vUpload(input, field, label) {
  const file = input.files?.[0]; input.value = '';
  if (!file) return;
  if (file.size > 15 * 1048576) return toast('Файл больше 15 МБ', true);
  try {
    toast(`Загружаю ${label}…`);
    const url = await uploadFile(file);
    const f = vForm(); f[field].value = url;
    if (field === 'image_url') f.img_none.checked = false; else f.snd_off.checked = false;
    vSyncUi(); toast('Загружено — нажми «Сохранить»');
  } catch (err) { toast(err.message, true); }
}
$('#vImgFile').addEventListener('change', e => vUpload(e.target, 'image_url', 'картинку'));
$('#vSndFile').addEventListener('change', e => vUpload(e.target, 'sound_url', 'звук'));

init();
})();
