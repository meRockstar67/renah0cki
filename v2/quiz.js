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
};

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
  l.href = 'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@1,500;1,700&display=swap';
  document.head.append(l);
}

/* ---------- 4. ОПРОС: по одному вопросу в день ----------
   Расписание (SQL 123): последний вопрос открывается у всех в один день (end),
   вопрос №i — за (N-1-i) дней до него. Кто пропускал — получает все открытые разом.
   Ответы хранятся на сервере (quiz_answer); когда отвечены все — награда (site_quiz_submit). */
const N = QUESTIONS.length;
// на зеркалах (siroh0cki.xyz, sirolezhi.xyz) не спрашиваем про renah0cki/ренахоки; номера вопросов и даты не меняются
const HIDE = window.BRAND ? new Set(['site', 'ren', 'freq', 'renahoki']) : new Set();
const shown = i => !HIDE.has(QUESTIONS[i].id);
const LS_SKIP = 'rq_skip_day';   // день, когда опрос отложили кнопкой «потом»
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
  const skip = el('button', 'rq-skip', test ? 'закрыть' : 'потом');
  skip.type = 'button';
  wrap.append(aur, card, row, skip);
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
  if (skipped) { if (!test) store.set(LS_SKIP, ST.today); }
  else if (test) await say('пробный прогон', 'Ответы не сохранены', 1600);
  else if (!all) await say('спасибо за ответ', nextText(), 1800);
  else {   // ответил на все — награда; что из этого выйдет, узнаешь позже
    const got = await sendAnswers(answers);
    await say('это был последний вопрос', 'Спасибо! Что из этого выйдет — скоро узнаешь', 2400);
    if (got?.coins > 0) await say('подарок', `+${got.coins} пузокоинов`, 1800);
  }
  wrap.classList.remove('in');
  await wait(600);
  wrap.remove();
  document.documentElement.style.overflow = '';
  busy = false;
  syncMenu();
}

/* ответы → сервер: награда за 3 вопроса «да/нет» и роль «тестер» (SQL 121). «Да» — ответ №0. */
async function sendAnswers(a) {
  try {
    const r = await window.v2api.rpc('site_quiz_submit', { p_site: a.site === 0, p_ren: a.ren === 0, p_jokes: a.jokes === 0 });
    store.set(LS_TESTER, r?.tester ? '1' : null);
    ST.done = true;
    return r;
  } catch (e) { console.warn('опрос: награда не выдана', e); return null; }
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
menu.append(bInfo, bToday, bAgain);
fx.append(menu, fxBtn);
function syncMenu() {
  if (!ST) return;
  const vis = QUESTIONS.filter((_, i) => shown(i));
  const answered = vis.filter(it => ST.answers[it.id] != null).length;
  bInfo.textContent = ST.done ? 'опрос пройден ✓' : `отвечено ${answered} из ${vis.length} · последний ${fmtDay(ST.end)}`;
  bToday.hidden = ST.done || !pending().length;
}
fxBtn.onclick = () => { syncMenu(); menu.hidden = !menu.hidden; };
document.addEventListener('click', e => { if (!fx.contains(e.target)) menu.hidden = true; });
bToday.onclick = () => { menu.hidden = true; runQuiz(pending()); };
bAgain.onclick = () => { menu.hidden = true; runQuiz(QUESTIONS.map((_, i) => i).filter(shown), { test: true }); };

/* ---------- 6. СТАРТ: ждём аккаунт → спрашиваем сервер, открыт ли опрос и что сегодня ---------- */
let lastCheck = 0;
// спросить сервер, что сегодня, и показать неотвеченные открытые вопросы
async function check() {
  if (busy || !window.v2api?.uid()) return;
  lastCheck = Date.now();
  let st; try { st = await window.v2api.rpc('quiz_state', {}); } catch { return; }
  if (!st?.open) { ST = null; fx.remove(); return; }
  ST = st; ST.answers = ST.answers || {};
  if (!ST.start) ST.start = addDays(ST.end, -(N - 1));   // старый SQL без start
  if (!fx.isConnected) document.body.append(fx);
  syncMenu();
  if (ST.done) return;
  const list = pending();
  if (list.length && store.get(LS_SKIP) !== ST.today) setTimeout(() => runQuiz(list), TIMING.showAfter);
}
/* ---------- 6. СТАРТ: ждём вход в аккаунт (сколько угодно), потом спрашиваем сервер.
   Вкладка снова на экране и прошло больше 10 минут (например, наступил новый день) — проверяем ещё раз. */
async function boot() {
  while (!window.v2api?.uid()) await wait(1000);
  await check();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - lastCheck > 10 * 60e3) check(); });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
