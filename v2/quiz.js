/* =========================================================
   Опрос renah0cki: по одному вопросу в день.
   Ответы копятся на сервере (SQL 123), за три первых «да/нет» — награда (SQL 121).
   ========================================================= */
(() => {
'use strict';

/* ---------- 1. ВОПРОСЫ: q — вопрос, a — ответы (t — текст). Порядок и id не менять — ответы хранятся по id. ---------- */
const QUESTIONS = [
  { id: 'site', q: 'Вы любите renah0cki.xyz?', a: [{ t: 'Да' }, { t: 'Нет' }] },
  { id: 'ren', q: 'Вы любите Ренахоки?)', a: [{ t: 'Да' }, { t: 'Нет' }] },
  { id: 'jokes', q: 'Вы любите порой тупые приколы?)', a: [{ t: 'Да' }, { t: 'Нет' }] },
  { id: 'freq', q: 'Как часто ты на renah0cki?', a: [
    { t: 'Каждый день, и не по разу' },
    { t: 'Пару раз в неделю' },
    { t: 'Когда выходит что-то новое' },
    { t: 'Редко, но метко' },
  ]},
  { id: 'renahoki', q: 'Как ты относишься к ренахокам?', a: [
    { t: 'Обожаю, я свой' },
    { t: 'Спокойно, без фанатизма' },
    { t: 'Смотрю давно, ещё со старых стримов' },
    { t: 'Только начинаю разбираться' },
  ]},
  { id: 'season', q: 'Любимое время года?', a: [
    { t: 'Зима' },
    { t: 'Весна' },
    { t: 'Лето' },
    { t: 'Осень' },
  ]},
  { id: 'daytime', q: 'А время суток?', a: [
    { t: 'Утро' },
    { t: 'День' },
    { t: 'Вечер' },
    { t: 'Ночь' },
  ]},
  { id: 'theme', q: 'Тёмная или светлая тема?', a: [
    { t: 'Только тёмная' },
    { t: 'Тёмная, но не скучная' },
    { t: 'Светлая и спокойная' },
    { t: 'Светлая и яркая' },
  ]},
  { id: 'colors', q: 'Какие цвета тебе ближе?', a: [
    { t: 'Белый и голубой' },
    { t: 'Чёрный и золотой' },
    { t: 'Как в старых играх' },
    { t: 'Розовый, жёлтый, всё сразу' },
  ]},
  { id: 'font', q: 'Какой шрифт тебе приятнее читать?', a: [
    { t: 'Мягкий и округлый' },
    { t: 'Строгий и чистый' },
    { t: 'Квадратный, как в игре' },
    { t: 'Пухлый и весёлый' },
  ]},
  { id: 'mood', q: 'Каким должен быть сайт?', a: [
    { t: 'Уютным и тихим' },
    { t: 'Стильным, ничего лишнего' },
    { t: 'С характером и приколами' },
    { t: 'Ярким и живым' },
  ]},
  { id: 'device', q: 'Откуда ты чаще заходишь на сайт?', a: [
    { t: 'С телефона, лёжа в кровати' },
    { t: 'С компа, за столом' },
    { t: 'С компа, параллельно со стримом или игрой' },
    { t: 'С телефона, в дороге или на перерыве' },
  ]},
  { id: 'vibe', q: 'Что тебе ближе из этого?', a: [
    { t: 'Снег, плед и чай' },
    { t: 'Ночной город и неон' },
    { t: 'Ретро-игры и пиксель-арт' },
    { t: 'Мультики и стикеры' },
  ]},
  { id: 'media', q: 'Как ты смотришь арты и видео?', a: [
    { t: 'Спокойно листаю' },
    { t: 'Чтоб ничего не отвлекало' },
    { t: 'Ищу что-то необычное' },
    { t: 'Лайкаю всё подряд' },
  ]},
];

/* ---------- 2. ТАЙМИНГИ (мс) ---------- */
const TIMING = {
  showAfter: 700,   // через сколько после захода появляется опрос
  afterPick: 450,   // пауза после выбора ответа
  blackout: 3200,   // экран чернеет
  nameShow: 1700,   // надпись «твой стиль»
  lightUp: 1500,    // сайт проявляется в новом стиле
};

/* ---------- 2. СТИЛИ ----------
   vars — переменные сайта из v2.css (--bg, --panel, --accent…),
   top — фон шапки, font — шрифт, deco/decoSize — узор поверх фона,
   score — очки, копятся во время опроса. */
const STYLES = [
  {
    id: 'winter', name: 'зимний бело-синий', score: 0,
    font: "'Nunito', system-ui, sans-serif",
    top: 'rgba(234, 243, 251, .88)',
    deco: 'radial-gradient(circle at 20% 30%, rgba(255,255,255,.9) 0 2px, transparent 3px), radial-gradient(circle at 70% 60%, rgba(255,255,255,.9) 0 1.5px, transparent 2.5px)',
    decoSize: '140px 140px',
    vars: {
      '--bg': '#eaf3fb', '--panel': '#ffffff', '--panel-2': '#dcebf7', '--panel-3': '#cfe2f3', '--border': '#c8dcee',
      '--text': '#10263d', '--muted': '#5b7590', '--accent': '#2d7ff9', '--accent-2': '#5aa8ff', '--on-accent': '#ffffff',
    },
  },
  {
    id: 'night', name: 'ночной тёмный', score: 0,
    font: "'Manrope', system-ui, sans-serif",
    top: 'rgba(7, 8, 13, .88)',
    deco: 'none',   // без неподвижных точек-звёзд
    decoSize: '220px 220px',
    vars: {
      '--bg': '#07080d', '--panel': '#11131c', '--panel-2': '#1b1e2b', '--panel-3': '#242838', '--border': '#232736',
      '--text': '#e6e8ef', '--muted': '#878da3', '--accent': '#f0b35a', '--accent-2': '#d98f2b', '--on-accent': '#17120a',
    },
  },
  {
    id: 'pixel', name: 'ламповый пиксельный', score: 0,
    font: "'JetBrains Mono', ui-monospace, monospace",   // текст (плотный моноширинный); заголовки — Press Start 2P (quiz.css, секция 6)
    top: '#1a1c2c',
    deco: 'repeating-linear-gradient(0deg, rgba(0,0,0,.2) 0 1px, transparent 1px 3px)',
    decoSize: 'auto',
    vars: {
      '--bg': '#1a1c2c', '--panel': '#262b44', '--panel-2': '#333c57', '--panel-3': '#3e4a6b', '--border': '#0d0e17',
      '--text': '#f4f4f4', '--muted': '#94b0c2', '--accent': '#ffcd75', '--accent-2': '#38b764', '--on-accent': '#1a1c2c',
      '--radius': '0px',
    },
  },
  {
    id: 'cartoon', name: 'мультяшный яркий', score: 0,
    font: "'Fredoka', system-ui, sans-serif",
    top: 'rgba(255, 244, 214, .92)',
    deco: 'radial-gradient(circle, rgba(255,79,139,.14) 0 3px, transparent 3.5px)',
    decoSize: '26px 26px',
    vars: {
      '--bg': '#fff4d6', '--panel': '#ffffff', '--panel-2': '#ffe9b0', '--panel-3': '#ffe39a', '--border': '#1b1b1b',
      '--text': '#1b1b1b', '--muted': '#5a5246', '--accent': '#ff4f8b', '--accent-2': '#ff9f1c', '--on-accent': '#ffffff',
      '--radius': '22px',
    },
  },
];

/* очки стилей за каждый ответ: SCORES[id вопроса][номер ответа] = { стиль: очки } (на сайт тексты не завязаны) */
const SCORES = {"site":[null,null],"ren":[null,null],"jokes":[null,null],"freq":[{"night":1},{"winter":1},{"cartoon":1},{"pixel":1}],"renahoki":[{"cartoon":1},{"winter":1},{"pixel":1},{"night":1}],"season":[{"winter":1},{"cartoon":1},{"pixel":1},{"night":1}],"daytime":[{"winter":1},{"cartoon":1},{"pixel":1},{"night":1}],"theme":[{"night":2,"pixel":1},{"pixel":2,"night":1},{"winter":2,"cartoon":1},{"cartoon":2,"winter":1}],"colors":[{"winter":2},{"night":2},{"pixel":2},{"cartoon":2}],"font":[{"winter":1,"cartoon":1},{"night":2},{"pixel":2},{"cartoon":2}],"mood":[{"winter":2},{"night":2},{"pixel":1,"cartoon":1},{"cartoon":2}],"device":[{"night":2,"pixel":1},{"winter":1,"cartoon":1},{"pixel":2},{"cartoon":1}],"vibe":[{"winter":2},{"night":2},{"pixel":2},{"cartoon":2}],"media":[{"winter":1},{"night":2},{"pixel":1},{"cartoon":1}]};
const OWNER = '23c6cb47-27b0-45ac-8fd9-c43b84d57aba';
const LS_STYLE = 'rq_style';    // id стиля-победителя; 'none' — человек сам выбрал «обычный»
const saved = () => { const v = store.get(LS_STYLE); return v && v !== 'none' ? v : ''; };
const byId = id => STYLES.find(s => s.id === id);

/* ---------- 3. СЛУЖЕБНОЕ ---------- */
const K = matchMedia('(prefers-reduced-motion: reduce)').matches ? .35 : 1;
const wait = ms => new Promise(r => setTimeout(r, ms * K));
const store = {
  get: k => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} },
};
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
function loadFonts() {
  if (document.getElementById('rqFonts')) return;
  const l = el('link'); l.id = 'rqFonts'; l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600;700&family=Manrope:wght@400;600;700;800&family=Nunito:wght@400;600;700;800&family=JetBrains+Mono:wght@500;600;700;800&family=Press+Start+2P&family=Jersey+10&family=Playfair+Display:ital,wght@1,500;1,700&display=swap';
  document.head.append(l);
}

/* ---------- 5. ПРИМЕНИТЬ СТИЛЬ КО ВСЕМУ САЙТУ ---------- */
let applied = [];
function applyStyle(id) {
  const root = document.documentElement;
  applied.forEach(k => root.style.removeProperty(k));
  applied = [];
  root.classList.remove('rq-themed', 'rq-light', ...STYLES.map(s => 'rq-' + s.id));
  const st = byId(id);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (!st) { if (meta) meta.content = '#0b1220'; return; }
  loadFonts();
  const vars = { ...st.vars, '--rq-font': st.font, '--rq-top': st.top, '--rq-deco': st.deco, '--rq-deco-size': st.decoSize };
  for (const [k, v] of Object.entries(vars)) { root.style.setProperty(k, v); applied.push(k); }
  const light = ['winter', 'cartoon'].includes(st.id);   // светлые стили: лого и ники подправляются в quiz.css (секция 7)
  root.classList.add('rq-themed', 'rq-' + st.id);
  root.classList.toggle('rq-light', light);
  root.style.colorScheme = light ? 'light' : 'dark';
  applied.push('color-scheme');
  if (meta) meta.content = st.vars['--bg'];
}

// очки стилей по всем ответам; при ничьей — стиль последнего ответа, если он среди лидеров
function scoreStyle(answers) {
  STYLES.forEach(s => { s.score = 0; });
  let last = null;
  QUESTIONS.forEach(item => {
    const pts = (SCORES[item.id] || [])[answers[item.id]];
    if (!pts) return;
    for (const [id, n] of Object.entries(pts)) { const st = byId(id); if (st) st.score += n; }
    last = Object.entries(pts).sort((x, y) => y[1] - x[1])[0][0];
  });
  const max = Math.max(...STYLES.map(s => s.score));
  const leaders = STYLES.filter(s => s.score === max).map(s => s.id);
  return leaders.includes(last) ? last : leaders[0];
}

/* ---------- 4. ОПРОС: по одному вопросу в день ----------
   Расписание (SQL 123): последний вопрос открывается у всех в один день (end),
   вопрос №i — за (N-1-i) дней до него. Кто пропускал — получает все открытые разом.
   Ответы хранятся на сервере (quiz_answer); когда отвечены все — награда (site_quiz_submit). */
const N = QUESTIONS.length;
// на зеркалах (siroh0cki.xyz, sirolezhi.xyz) не спрашиваем про renah0cki/ренахоки; номера вопросов и даты не меняются
const HIDE = window.BRAND ? new Set(['site', 'ren', 'freq', 'renahoki']) : new Set();
const shown = i => !HIDE.has(QUESTIONS[i].id);
const LS_TESTER = 'rq_tester';   // '1' — видит приколы
let ST = null;                   // с сервера: { open, today, end, answers, done }
const dayDiff = (a, b) => Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 864e5);
const H = Math.ceil(N / 2);      // первая половина — от start, вторая — к end (как quiz_opens в SQL 123)
const addDays = (iso, d) => new Date(Date.parse(iso + 'T00:00:00Z') + d * 864e5).toISOString().slice(0, 10);
const opensOn = i => i < H ? addDays(ST.start, i) : addDays(ST.end, -(N - 1 - i));
const isOpen = i => opensOn(i) <= ST.today;
// когда следующий ещё закрытый вопрос: «завтра» или дата
const nextText = () => {
  const i = QUESTIONS.findIndex((_, j) => shown(j) && !isOpen(j));
  if (i < 0) return 'Ответ сохранён';
  const d = opensOn(i);
  return d === addDays(ST.today, 1) ? 'Следующий вопрос — завтра' : `Следующий вопрос — ${fmtDay(d)}`;
};
const fmtDay = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
const pending = () => QUESTIONS.map((_, i) => i).filter(i => shown(i) && isOpen(i) && ST.answers[QUESTIONS[i].id] == null);

let busy = false;
// list — номера вопросов для показа; test — пробный прогон без сохранения
async function runQuiz(list, { test = false } = {}) {
  if (busy || !list.length) return;
  busy = true;
  loadFonts();

  const wrap = el('div', 'rq');
  wrap.setAttribute('role', 'dialog');
  wrap.setAttribute('aria-modal', 'true');
  const aur = el('div', 'rq-aur');
  aur.setAttribute('aria-hidden', 'true');
  aur.append(el('i'), el('i'), el('i'));
  const card = el('div', 'rq-card');
  const dots = el('div', 'rq-dots');
  QUESTIONS.forEach((_, j) => { const d = el('i'); if (!shown(j)) d.hidden = true; dots.append(d); });
  const kick = el('div', 'rq-kick');
  const q = el('h2', 'rq-q');
  q.id = 'rqQ';
  wrap.setAttribute('aria-labelledby', 'rqQ');
  card.append(dots, kick, q);
  const row = el('div', 'rq-row');
  const skip = el('button', 'rq-skip', 'закрыть');   // только у пробного прогона: настоящий опрос обязателен
  skip.type = 'button';
  wrap.append(aur, card, row);
  if (test) wrap.append(skip);
  document.body.append(wrap);
  document.documentElement.style.overflow = 'hidden';
  requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('in')));

  let skipped = false;
  skip.onclick = () => { skipped = true; row.dispatchEvent(new Event('rq-skip')); };

  const say = async (k, t, ms) => {
    q.classList.add('out'); kick.classList.add('out'); await wait(350);
    kick.textContent = k; q.textContent = t;
    q.classList.remove('out'); kick.classList.remove('out');
    await wait(ms);
  };

  const answers = test ? {} : { ...ST.answers };
  const isDaily = !test && list.length === 1;
  for (let k = 0; k < list.length && !skipped; k++) {
    const i = list[k], item = QUESTIONS[i];
    [...dots.children].forEach((d, j) => { d.className = answers[QUESTIONS[j].id] != null ? 'done' : j === i ? 'now' : ''; });
    if (k > 0) { q.classList.add('out'); kick.classList.add('out'); await wait(350); q.classList.replace('out', 'pre'); kick.classList.remove('out'); }
    q.textContent = item.q;
    kick.textContent = `${isDaily ? 'вопрос дня · ' : 'вопрос '}${String(i + 1).padStart(2, '0')} / ${String(N).padStart(2, '0')}`;
    requestAnimationFrame(() => requestAnimationFrame(() => q.classList.remove('pre')));

    const n = await new Promise(resolve => {
      row.className = 'rq-row';
      row.replaceChildren(...item.a.map((a, m) => {
        const b = el('button', 'rq-a', a.t);
        b.type = 'button';
        b.style.setProperty('--i', m);
        b.onclick = () => { b.classList.add('chosen'); row.classList.add('lock'); resolve(m); };
        return b;
      }));
      row.addEventListener('rq-skip', () => resolve(null), { once: true });
      requestAnimationFrame(() => requestAnimationFrame(() => { row.classList.add('show'); row.firstChild.focus({ preventScroll: true }); }));
    });
    if (n == null) break;
    answers[item.id] = n;
    if (!test) window.v2api.rpc('quiz_answer', { p_qid: item.id, p_n: i, p_total: N, p_answer: n })
      .then(() => { ST.answers[item.id] = n; })
      .catch(e => console.warn('опрос: ответ не сохранён', e));
    await wait(TIMING.afterPick);
    row.classList.remove('show');
    await wait(250);
  }

  const all = QUESTIONS.every(it => answers[it.id] != null);
  if (skipped) { /* пробный прогон закрыт */ }
  else if (test && all && fullMenu()) {   // владелец / прошедший опрос: пробный прогон показывает стиль
    await finish(wrap, scoreStyle(answers), Promise.resolve(null));
    busy = false; syncMenu(); return;
  }
  else if (test) await say('пробный прогон', 'Ответы не сохранены', 1600);
  else if (!all) await say('спасибо за ответ', nextText(), 1800);
  else {   // ответил на все: считаем стиль, затемнение, сайт меняет вид, награда
    const win = scoreStyle(answers);
    const reward = sendAnswers(answers, win);
    await finish(wrap, win, reward);
    busy = false;
    syncMenu();
    return;
  }
  wrap.classList.remove('in');
  await wait(600);
  wrap.remove();
  document.documentElement.style.overflow = '';
  busy = false;
  syncMenu();
}

/* ответы → сервер: награда за 3 вопроса «да/нет» и роль «тестер» (SQL 121). «Да» — ответ №0. */
async function sendAnswers(a, style) {
  try {
    const r = await window.v2api.rpc('site_quiz_submit', { p_site: a.site === 0, p_ren: a.ren === 0, p_jokes: a.jokes === 0, p_style: style });
    store.set(LS_TESTER, r?.tester ? '1' : null);
    ST.done = true; ST.style = style;
    return r;
  } catch (e) { console.warn('опрос: награда не выдана', e); return null; }
}

/* ---------- 7. ЗАТЕМНЕНИЕ И НОВЫЙ ВИД САЙТА ---------- */
async function finish(wrap, win, reward) {
  const veil = el('div', 'rq-veil');
  const label = el('span');
  veil.append(label);
  document.body.append(veil);
  veil.style.setProperty('--vt', TIMING.blackout * K + 'ms');
  requestAnimationFrame(() => requestAnimationFrame(() => veil.classList.add('on')));
  await wait(TIMING.blackout);

  // под чёрным экраном: убираем опрос и меняем стиль сайта
  wrap.remove();
  document.documentElement.style.overflow = '';
  store.set('rq_auto', null);
  store.set(LS_STYLE, win);
  applyStyle(win);
  syncMenu();

  label.textContent = `твой стиль — ${byId(win).name}`;
  label.classList.add('show');
  await wait(TIMING.nameShow);
  label.classList.remove('show');
  await wait(600);
  const got = await Promise.race([reward, wait(1500).then(() => null)]);
  if (got?.coins > 0) {
    label.textContent = `+${got.coins} пузокоинов 🎁`;
    label.classList.add('show');
    await wait(TIMING.nameShow);
    label.classList.remove('show');
    await wait(600);
  }

  veil.style.setProperty('--vt', TIMING.lightUp * K + 'ms');
  veil.classList.remove('on');
  await wait(TIMING.lightUp);
  veil.remove();
}

/* ---------- 5. КНОПКА В УГЛУ (только там, где опрос открыт) ---------- */
const fx = el('div', 'rq-fx');
const fxBtn = el('button', null, '?');
fxBtn.type = 'button';
fxBtn.setAttribute('aria-label', 'вопрос дня');
const menu = el('div', 'rq-fx-menu');
menu.hidden = true;
const bInfo = el('div', 'rq-fx-cap');
const bToday = el('button', null, 'ответить на вопросы сейчас'); bToday.type = 'button';
const bAgain = el('button', null, 'пробный прогон (без сохранения)'); bAgain.type = 'button';
const bReset = el('button', null, 'сбросить стиль'); bReset.type = 'button';
const picks = el('div', 'rq-fx-picks');
picks.append(el('div', 'rq-fx-cap', 'посмотреть стиль'));
[{ id: null, name: 'обычный (как сейчас)' }, ...STYLES].forEach(s => {
  const b = el('button', null, s.name);
  b.type = 'button';
  b.dataset.pick = s.id || '';
  b.onclick = () => { store.set('rq_auto', null); store.set(LS_STYLE, s.id || 'none'); applyStyle(s.id); syncMenu(); };
  picks.append(b);
});
const sep = el('hr');
// стили, пробный прогон и выбор стиля открываются только после прохождения опроса (и владельцу), чтобы не спойлерить
const fullMenu = () => !!ST && (!!ST.done || window.v2api?.uid() === OWNER);
menu.append(picks, sep, bInfo, bToday, bAgain, bReset);
fx.append(menu, fxBtn);
function syncMenu() {
  if (!ST) return;
  const vis = QUESTIONS.filter((_, i) => shown(i));
  const answered = vis.filter(it => ST.answers[it.id] != null).length;
  bInfo.textContent = ST.done ? 'опрос пройден ✓' : `отвечено ${answered} из ${vis.length} · последний ${fmtDay(ST.end)}`;
  bToday.hidden = ST.done || !pending().length;
  const full = fullMenu();
  picks.hidden = sep.hidden = !full;
  bAgain.hidden = !full && !!window.BRAND;
  bReset.hidden = !full || !saved();
  const cur = saved();
  picks.querySelectorAll('[data-pick]').forEach(b => b.classList.toggle('on', b.dataset.pick === cur));
  renderSettings();
}
/* опрос и стили — в настройках (v2.js кладёт в страницу <div id="setQuiz"> и зовёт rqMountSettings) */
let setBox = null;
function renderSettings() {
  if (!setBox || !setBox.isConnected) { setBox = null; return; }
  if (!ST && !saved() && !noQuiz) { setBox.innerHTML = ''; return; }
  const full = !ST || fullMenu(), cur = saved();
  setBox.innerHTML = `<section class="rules-card sets-card"><h2>Стиль сайта</h2>
    ${ST && !ST.done ? `<p class="muted">${bInfo.textContent}</p>` : ''}
    ${full ? `<div class="rq-set-picks">${[{ id: '', name: 'обычный' }, ...STYLES.map(x => ({ id: x.id, name: x.name }))].map(x => `<button type="button" class="btn${x.id === cur ? ' accent' : ''}" data-rqpick="${x.id}">${x.name}</button>`).join('')}</div>` : '<p class="muted">Стиль сайта откроется после ответа на последний вопрос.</p>'}
    <div class="sets-acts" style="margin-top:10px">
      ${ST && !bToday.hidden ? '<button type="button" class="btn accent" data-rqact="today">Ответить на вопросы сейчас</button>' : ''}
    </div></section>`;
  setBox.onclick = e => {
    const pk = e.target.closest('[data-rqpick]'), ac = e.target.closest('[data-rqact]');
    if (pk) { const id = pk.dataset.rqpick || null; store.set('rq_auto', null); store.set(LS_STYLE, id || 'none'); applyStyle(id); renderSettings(); }
    else if (ac) { ac.dataset.rqact === 'today' ? bToday.onclick() : bAgain.onclick(); }
  };
}
window.rqMountSettings = box => { setBox = box; renderSettings(); };

document.addEventListener('click', e => { if (!fx.contains(e.target)) menu.hidden = true; });
bToday.onclick = () => { menu.hidden = true; runQuiz(pending()); };
bReset.onclick = () => { store.set('rq_auto', null); store.set(LS_STYLE, null); applyStyle(null); syncMenu(); menu.hidden = true; };
bAgain.onclick = () => { menu.hidden = true; runQuiz(QUESTIONS.map((_, i) => i).filter(shown), { test: true }); };

/* ---------- 6. СТАРТ: ждём аккаунт → спрашиваем сервер, открыт ли опрос и что сегодня ---------- */
let lastCheck = 0;
let noQuiz = null;
const NO_QUIZ_FROM = Date.parse('2026-12-29T00:00:00+03:00');
// спросить сервер, что сегодня, и показать неотвеченные открытые вопросы
async function check() {
  if (busy || !window.v2api?.uid()) return;
  lastCheck = Date.now();
  // аккаунты, созданные после конца опроса (28.12), опрос не проходят — стиль выбирают сами в настройках
  if (noQuiz == null) try { const r = await window.v2api.get(`profiles?id=eq.${window.v2api.uid()}&select=created_at`); if (r?.[0]) noQuiz = Date.parse(r[0].created_at) >= NO_QUIZ_FROM; } catch {}
  if (noQuiz !== false) { if (noQuiz) renderSettings(); return; }   // не узнали дату — не мучаем опросом, спросим в следующий раз
  let st; try { st = await window.v2api.rpc('quiz_state', {}); } catch { return; }
  if (!st?.open) { ST = null; fx.remove(); renderSettings(); return; }   // выбранный стиль остаётся и после конца опроса
  ST = st; ST.answers = ST.answers || {};
  if (!ST.start) ST.start = addDays(ST.end, -(N - 1));   // старый SQL без start
  if (ST.done) {   // прошёл — стиль с сервера (на новом устройстве тоже); нет на сервере — считаем по ответам
    const sty = ST.style || scoreStyle(ST.answers);
    if (sty && (!store.get(LS_STYLE) || store.get('rq_auto'))) { store.set('rq_auto', null); store.set(LS_STYLE, sty); applyStyle(sty); }   // стиль из опроса важнее случайного
  }
  syncMenu();
  if (ST.done) return;
  const list = pending();
  if (list.length) setTimeout(() => runQuiz(list), TIMING.showAfter);
}
// новый посетитель (метка из index.html): случайный стиль под тему устройства — тёмная → из тёмных, светлая → из светлых
if (store.get('rq_new')) {
  store.set('rq_new', null);
  if (!store.get(LS_STYLE)) {
    const list = matchMedia('(prefers-color-scheme: light)').matches ? ['winter', 'cartoon'] : ['none', 'night', 'pixel'];
    store.set(LS_STYLE, list[Math.floor(Math.random() * list.length)]);
    store.set('rq_auto', '1');
  }
}
applyStyle(saved());   // сохранённый стиль — сразу, без мигания
/* ---------- 6. СТАРТ: ждём вход в аккаунт (сколько угодно), потом спрашиваем сервер.
   Вкладка снова на экране и прошло больше 10 минут (например, наступил новый день) — проверяем ещё раз. */
async function boot() {
  while (!window.v2api?.uid()) await wait(1000);
  await check();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - lastCheck > 10 * 60e3) check(); });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

/* Зимняя тема: что не влезло в верхнюю строку меню — уходит в «Ещё ▾» */
(() => {
  const root = document.documentElement;
  let nav, more, menu, busy = false;
  const items = () => [...nav.querySelectorAll(':scope > .nav-item:not(.rq-more), :scope > .rq-more-menu > .nav-item')].sort((a, b) => a.dataset.i - b.dataset.i);
  function restore() {
    if (!nav) return;
    items().forEach(a => nav.insertBefore(a, more));
    more.hidden = true; menu.hidden = true; more.classList.remove('active');
  }
  function fit() {
    if (busy) return; busy = true;
    nav = nav || document.querySelector('.side .nav');
    if (!nav) { busy = false; return; }
    if (!more) {
      [...nav.children].forEach((a, i) => { a.dataset.i = i; });
      more = document.createElement('button'); more.type = 'button'; more.className = 'nav-item rq-more'; more.hidden = true; more.dataset.i = 999;
      more.innerHTML = '<span>Ещё ▾</span>';
      menu = document.createElement('div'); menu.className = 'rq-more-menu'; menu.hidden = true;
      nav.append(more, menu);
      more.addEventListener('click', e => { e.stopPropagation(); menu.hidden = !menu.hidden; });
      document.addEventListener('click', e => { if (!menu.hidden && !menu.contains(e.target)) menu.hidden = true; });
      menu.addEventListener('click', () => { menu.hidden = true; });
    }
    restore();
    if (root.classList.contains('rq-winter') && innerWidth > 900) {
      const vis = () => items().filter(a => !a.hidden && a.parentNode === nav);
      let guard = 20;
      const side = nav.closest('.side'), cs = getComputedStyle(side);
      const head = side.querySelector('.side-head'), bottom = side.querySelector('.side-bottom');
      const room = side.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - (head ? head.offsetWidth : 0) - (bottom ? bottom.offsetWidth : 0) - 70;
      const over = () => vis().reduce((w, a) => w + a.offsetWidth, 0) + (more.hidden ? 0 : more.offsetWidth) + 14 > room;
      while (over() && guard--) {
        const list = vis().filter(a => !a.classList.contains('active') && !a.classList.contains('wr-nav'));
        const last = list[list.length - 1]; if (!last) break;
        more.hidden = false; menu.prepend(last);
      }
      if (menu.children.length) {
        more.hidden = false;
        [...menu.children].reverse().forEach(a => menu.append(a));
        const all = items().filter(a => a.parentNode === menu).sort((a, b) => a.dataset.i - b.dataset.i);
        all.forEach(a => menu.append(a));
        more.classList.toggle('active', all.some(a => a.classList.contains('active')));
      }
    }
    busy = false;
  }
  let t = 0; const sched = () => { clearTimeout(t); t = setTimeout(fit, 80); };
  new MutationObserver(sched).observe(root, { attributes: true, attributeFilter: ['class'] });
  addEventListener('resize', sched);
  addEventListener('hashchange', () => setTimeout(fit, 200));
  addEventListener('load', () => { sched(); setTimeout(fit, 1500); });
  document.fonts?.ready.then(sched);
})();
