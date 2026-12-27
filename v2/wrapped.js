/* «Итоги 2026» — истории как в Spotify Wrapped .
   Данные: rpc year_recap(2026) (SQL 122). На localhost без данных — демо-цифры. */
(() => {
'use strict';
const YEAR = 2026;
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = x => Number(x && typeof x === 'object' ? x.v : x) || 0;
const fmt = n => Math.round(n).toLocaleString('ru-RU');
const plural = (n, one, few, many) => { const a = Math.abs(n) % 10, b = Math.abs(n) % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many; };
const pick = a => a[Math.floor(Math.random() * a.length)];
const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const TYPE = { art: ['арты', '🎨'], video: ['видео', '🎬'], fanfic: ['фанфики', '📖'] };

const DEMO = {
  year: YEAR, demo: true,
  joined: { v: '2026-03-14T12:00:00Z' }, name: { v: 'Ренахок', username: 'renahok' },
  likes_given: { v: 1337 }, comments: { v: 214 }, comment_likes_got: { v: 96 },
  fav_type: { v: 'art', n: 802 }, fav_author: { v: 'Пузо', username: 'puzo', avatar_url: '', n: 143 }, follows: { v: 12 },
  works: { v: 7, art: 5, video: 1, fanfic: 1, views: 4820 }, likes_got: { v: 389 },
  top_work: { v: 'Зимний Ренахоки', content_type: 'art', cover_image_url: '', views: 1204, n: 118 }, followers: { v: 41 },
  coins: { got: 2350, spent: 1890 }, shop: { v: 6, paid: 1600 }, reactions: { v: 22, coins: 260 }, advent: { v: 7 }, ach: { v: 11 }, votes: { v: 9 },
  y_posts: { v: 87, replies: 342, reposts: 25, total: 454 }, y_dms: { v: 1290, chats: 18 }, y_calls: { v: 14, min: 386 },
  month: { v: 11, n: 300 }, hour: { v: 2, n: 120 }, days: { v: 143 },
  quiz: { v: 'cartoon', tester: true }, rank: { score: 2400, users: 2263, beat_pct: 94 },
};

/* ---------- фразы ---------- */
function coinPhrase(got, spent) {
  if (got <= 0) return 'Пузокоины любят тех, кто заходит каждый день';
  const left = got - spent;
  if (got >= 10000) return spent / got > .9 ? pick(['Заработал целое состояние и почти всё потратил. Уважаю.', 'Магазин тебя точно запомнил.']) : pick(['Настоящий богач сайта. Магазин уже нервничает.', 'Столько пузокоинов — хватит на пол-магазина.']);
  if (got >= 1000) return spent / got > .9 ? 'Всё заработанное честно ушло в дело' : left > got / 2 ? 'Хорошая копилка. Есть на что потратить в новом году' : 'Заработал и с удовольствием потратил';
  if (got >= 200) return pick(['Неплохое начало. В новом году накопишь больше', 'Пузокоины капают потихоньку']);
  return pick(['Первые пузокоины уже есть. Дальше — больше', 'Скромно, но это только начало']);
}
function likePhrase(n) {
  if (n >= 1000) return pick(['Лайк-машина. Палец уже просит отпуск.', 'Столько сердечек — хватит на целую валентинку размером с сайт.', 'Если бы лайки были пузокоинами — ты бы купил весь магазин. Дважды.']);
  if (n >= 300) return pick(['Щедрая душа: авторы это чувствуют.', 'Твой палец — лучший друг каждого художника.', 'Это уже не лайки, это образ жизни.']);
  if (n >= 50) return pick(['Ровно столько, чтобы авторы улыбались чаще.', 'Немного, но от души.', 'Каждый из них кому-то сделал день.']);
  if (n > 0) return pick(['Лайки на вес золота — ты их не раздаёшь кому попало.', 'Редкие, но меткие.']);
  return 'В следующем году — больше сердечек, мы верим.';
}
function commentPhrase(n) {
  if (n >= 300) return 'Ты практически ведёшь свой блог в комментах.';
  if (n >= 100) return pick(['Без тебя в комментах было бы слишком тихо.', 'Голос народа — это буквально ты.']);
  if (n >= 20) return pick(['Каждый коммент — маленький подарок автору.', 'Ты умеешь поддержать словом.']);
  if (n > 0) return 'Мало слов — много смысла.';
  return 'Ты из тех, кто молча ценит. Это тоже любовь.';
}
function hourPhrase(h) {
  if (h >= 0 && h < 5) return ['🦉', 'Ночная сова', 'Пока все спят, ты листаешь арты. Уважаем, но ложись пораньше.'];
  if (h < 9) return ['🌅', 'Ранняя пташка', 'Утро начинается не с кофе, а с renah0cki.'];
  if (h < 13) return ['☕', 'Утренний скроллер', 'Лучший способ проснуться — свежая лента.'];
  if (h < 18) return ['🌤', 'Дневной житель', 'Обеденный перерыв официально посвящён ренахокам.'];
  return ['🌙', 'Вечерний гость', 'Вечер, плед и лента — идеальный план.'];
}
function archetype(d) {
  const L = num(d.likes_given), C = num(d.comments), W = num(d.works), H = d.hour ? num(d.hour) : 12;
  const list = [
    [W >= 3, '🎨', 'Творец', 'Ты не просто смотришь — ты создаёшь. Сайт держится на таких, как ты.', 'a-rose'],
    [d._role === 'dm', '💌', 'Душа переписок', 'Никто на сайте не переписывался в Y больше тебя. Персонажи без тебя скучают.', 'a-violet'],
    [C >= 50 && C * 3 >= L, '💬', 'Главный комментатор', 'Твои слова авторы перечитывают по три раза.', 'a-ice'],
    [L >= 500, '❤️', 'Лайк-машина', 'Сердечки вылетают быстрее, чем грузятся картинки.', 'a-rose'],
    [num(d.shop) >= 5, '💅', 'Модник сайта', 'Рамки, баннеры, цвета ника — твой профиль сияет.', 'a-mint'],
    [num(d.advent) >= 6, '🎁', 'Охотник за подарками', 'Ни одного дня без открытого окошка адвента.', 'a-ember'],
    [L + C > 0, '✨', 'Верный зритель', 'Ты всегда рядом — и это главное.', 'a-mint'],
    [true, '👀', 'Тихий наблюдатель', 'Видишь всё, говоришь мало. Загадочно.', 'a-mint'],
  ];
  return list.find(x => x[0]);
}
function wishes(d) {
  const w = [];
  if (num(d.works) > 0) w.push(['🎨', 'Вдохновения без выгорания и тысяч лайков на каждую работу']);
  else w.push(['🖌', 'Может, в 2027 выложишь свою первую работу? Мы ждём!']);
  if (d.hour && num(d.hour) < 5) w.push(['😴', 'Высыпаться хотя бы иногда. Лента подождёт, честно']);
  if (num(d.coins?.got) > 0) w.push(['🪙', 'Полного кошелька пузокоинов и самых редких предметов в магазине']);
  w.push(...[['🍀', 'Удачи во всём, за что возьмёшься'], ['😂', 'Побольше тупых приколов, от которых болит живот'], ['🫶', 'Людей рядом, с которыми легко'], ['🚀', 'Чтобы 2027 был ещё круче, чем 2026']]);
  return w.slice(0, 2).concat(w.slice(2).sort(() => Math.random() - .5).slice(0, 2));
}

/* ---------- слайды ---------- */
// приёмы вёрстки: k — подпись моно, t — фраза (em = курсив-акцент), n — огромная цифра, u — единица курсивом, q — цитата
const L = (txt, i, cls = '') => `<div class="wr-ln ${cls}" style="--i:${i}">${txt}</div>`;
const K = (txt, i = 0) => L(esc(txt), i, 'wr-k');
const N = (n, i = 1, suf = '') => L(`<b class="wr-n" data-count="${Math.round(n)}" style="--ch:${fmt(Math.round(n)).length}">0</b>${suf ? `<span class="wr-n wr-n-s">${suf}</span>` : ''}`, i, 'wr-nl');
const U = (txt, i) => L(txt, i, 'wr-u');
const T = (txt, i) => L(txt, i, 'wr-t');
const Q = (txt, i) => L(esc(txt), i, 'wr-q');
const AVA = (url, name) => url ? `<img class="wr-ava" src="${esc(url)}" alt="">` : `<span class="wr-ava wr-ava-f">${esc((name || '?')[0])}</span>`;
const RING = txt => `<svg class="wr-ring" viewBox="0 0 200 200" aria-hidden="true"><defs><path id="wrRp" d="M100,100 m-82,0 a82,82 0 1,1 164,0 a82,82 0 1,1 -164,0"/></defs><text><textPath href="#wrRp">${esc(txt)}</textPath></text></svg>`;
// тема = пара цветов сияния
const TH = { ice: 'a-ice', rose: 'a-rose', ember: 'a-ember', mint: 'a-mint', violet: 'a-violet', gold: 'a-gold', night: 'a-night' };

function buildSlides(d) {
  const S = [];
  const Y = d.year || YEAR;
  const name = d.name?.v || window.v2api?.me?.()?.display_name || 'ренахок';
  const likes = num(d.likes_given), comm = num(d.comments), works = num(d.works);

  S.push({ t: TH.night, lab: 'интро', dur: 6500, noDeco: true, html: `
    <div class="wr-c wr-intro">
      ${K('renah0cki — итоги года', 0)}
      <div class="wr-year" aria-label="${Y}">
        <span class="wr-year-o">${Y}</span>
        <span class="wr-year-f">${String(Y).split('').map((c, i) => `<span style="--i:${i}">${c}</span>`).join('')}</span>
      </div>
      ${T(`<em>${esc(name)},</em><br>это был твой год`, 5)}
      ${L('листай → касанием справа', 8, 'wr-hint')}
    </div>` });

  const joined = d.joined?.v ? new Date(d.joined.v) : null;
  if (joined) {
    const start = joined.getFullYear() < Y ? new Date(Y, 0, 1) : joined;
    const daysWith = Math.max(1, Math.round((Math.min(Date.now(), new Date(Y, 11, 31)) - start) / 864e5));
    const fresh = joined.getFullYear() === Y;
    S.push({ t: TH.ice, lab: 'вместе', html: `
      <div class="wr-c">
        ${K(fresh ? 'первый день на сайте' : 'с нами весь год', 0)}
        ${T(fresh ? `<em>${joined.getDate()} ${MONTHS_GEN[joined.getMonth()]}</em>` : '<em>с первого января</em>', 1)}
        ${N(daysWith, 2)}
        ${U(`${plural(daysWith, 'день', 'дня', 'дней')} вместе`, 3)}
        ${num(d.days) ? Q(`${fmt(num(d.days))} из них — по-настоящему активные`, 5) : ''}
      </div>` });
  }

  S.push({ t: TH.rose, lab: 'лайки', html: `
    <div class="wr-c">
      ${K('лайков от тебя', 0)}
      ${N(likes, 1)}
      ${U(`${plural(likes, 'сердечко', 'сердечка', 'сердечек')} за ${Y}`, 2)}
      ${Q(likePhrase(likes), 4)}
    </div>` });

  if (d.fav_type?.v || d.fav_author?.v) {
    const tp = TYPE[d.fav_type?.v], fa = d.fav_author;
    S.push({ t: TH.violet, lab: 'любимое', html: `
      <div class="wr-c">
        ${tp ? K('больше всего ты лайкаешь', 0) + T(`<em class="wr-xl">${tp[0]}</em>`, 1) : ''}
        ${fa?.v ? `<div class="wr-sep"></div>` + K('твой любимый автор', 3)
          + L(`<div class="wr-person">${AVA(fa.avatar_url, fa.v)}<div><b>${esc(fa.v)}</b><small>@${esc(fa.username || '')}</small></div></div>`, 4)
          + Q(`${fmt(num(fa.n))} ${plural(num(fa.n), 'лайк', 'лайка', 'лайков')} от тебя. Кажется, это любовь`, 6) : ''}
      </div>` });
  }

  S.push({ t: TH.ice, lab: 'комментарии', html: `
    <div class="wr-c">
      ${K('комментариев написано', 0)}
      ${N(comm, 1)}
      ${num(d.comment_likes_got) ? U(`и <b>${fmt(num(d.comment_likes_got))}</b> ${plural(num(d.comment_likes_got), 'лайк', 'лайка', 'лайков')} на них`, 2) : U(plural(comm, 'комментарий', 'комментария', 'комментариев'), 2)}
      ${Q(commentPhrase(comm), 4)}
    </div>` });

  if (works > 0) {
    const w = d.works, tw = d.top_work;
    const parts = [['art', 'арты'], ['video', 'видео'], ['fanfic', 'фанфики']].filter(([k]) => num(w[k]))
      .map(([k, l]) => `<div><b>${num(w[k])}</b><span>${l}</span></div>`).join('');
    S.push({ t: TH.ember, lab: 'твои работы', html: `
      <div class="wr-c">
        ${K('ты — автор. работ за год', 0)}
        ${N(works, 1)}
        ${L(`<div class="wr-mini">${parts}<div><b>${fmt(num(w.views))}</b><span>просмотров</span></div><div><b>${fmt(num(d.likes_got))}</b><span>лайков</span></div></div>`, 2)}
        ${tw?.v ? L(`<div class="wr-work">${tw._img ? `<img src="${esc(tw._img)}" alt="">` : tw._vid ? `<video src="${esc(tw._vid)}#t=0.5" muted playsinline preload="metadata"></video>` : '<span class="wr-work-f">✦</span>'}<div><small>хит года</small><b>${esc(tw.v)}</b><span>${fmt(num(tw.n))} лайков · ${fmt(num(tw.views))} просмотров</span></div></div>`, 4) : ''}
      </div>` });
  }

  if (d.month?.v || d.hour) {
    const m = num(d.month), h = num(d.hour), hp = hourPhrase(h);
    S.push({ t: TH.night, lab: 'время', html: `
      <div class="wr-c">
        ${m ? K('самый жаркий месяц', 0) + T(`<em class="wr-xl wr-cap">${MONTHS[m - 1]}</em>`, 1) : ''}
        ${d.hour ? `<div class="wr-sep"></div>` + K('чаще всего ты здесь в', 3) + N(h, 4, ':00') + U(`${hp[1].toLowerCase()}`, 5) + Q(hp[2], 6) : ''}
      </div>` });
  }

  const got = num(d.coins?.got), spent = num(d.coins?.spent);
  if (got || spent || num(d.shop) || num(d.advent)) {
    const row = (l, v, i) => L(`<div class="wr-row"><span>${l}</span><i></i><b data-count="${Math.round(v)}">0</b></div>`, i);
    S.push({ t: TH.gold, lab: 'пузокоины', html: `
      <div class="wr-c">
        ${K('пузокоины ' + Y, 0)}
        ${N(got, 1)}
        ${U('получено за год', 2)}
        <div class="wr-table">
          ${row('потрачено', spent, 3)}
          ${num(d.shop) ? row('вещей из магазина', num(d.shop), 4) : ''}
          ${num(d.reactions) ? row('реакций с коинами', num(d.reactions), 5) : ''}
          ${num(d.advent) ? row('окошек адвента', num(d.advent), 6) : ''}
        </div>
        ${Q(coinPhrase(got, spent), 8)}
      </div>` });
  }

  const yp = d.y_posts || {}, ydm = num(d.y_dms), ytot = num(yp.total) || num(yp);
  if (ytot + ydm >= 20 || num(d.y_calls)) {
    const mins = num(d.y_calls?.min);
    const cells = [
      [num(yp), plural(num(yp), 'пост', 'поста', 'постов')],
      [num(yp.replies), plural(num(yp.replies), 'ответ', 'ответа', 'ответов')],
      [ydm, 'сообщений в ЛС'],
      [num(d.y_dms?.chats), plural(num(d.y_dms?.chats), 'диалог', 'диалога', 'диалогов')],
      [num(d.y_calls), plural(num(d.y_calls), 'звонок', 'звонка', 'звонков')],
      [mins, 'минут разговоров'],
    ].filter(c => c[0]).map(c => `<div><b>${fmt(c[0])}</b><span>${c[1]}</span></div>`).join('');
    S.push({ t: TH.mint, lab: 'переписки', html: `
      <div class="wr-c">
        ${K('переписки Y', 0)}
        ${N(ytot + ydm, 1)}
        ${U('сообщений написано тобой', 2)}
        ${L(`<div class="wr-mini">${cells}</div>`, 3)}
        ${Q(ytot + ydm >= 200 ? pick(['Это уже не переписка — это сериал.', 'Y без тебя был бы заметно тише.']) : ydm > ytot ? pick(['Самое интересное всегда в личке.', 'Ты тот самый человек, который «щас, отвечу в лс».']) : pick(['Лента Y стала живее благодаря тебе.', 'Твои посты в Y не прошли незамеченными.']), 5)}
      </div>` });
  }

  if (d.rank && d.rank.beat_pct > 0) {
    const p = num(d.rank.beat_pct);
    S.push({ t: TH.violet, lab: 'место', html: `
      <div class="wr-c">
        ${K('ты активнее, чем', 0)}
        ${N(p, 1, '%')}
        ${U('людей на сайте', 2)}
        ${L(`<div class="wr-meter"><i style="--p:${p}%"></i></div>`, 3)}
        ${Q(p >= 95 ? 'Ты в самом топе сайта. Это серьёзно' : p >= 75 ? 'Ты в элите. Серьёзно' : p >= 40 ? 'Крепкая середина — а в следующем году рвём вверх?' : 'Разгон только начинается', 5)}
      </div>` });
  }

  const ar = archetype(d);
  S.push({ t: ar[4], lab: 'тип года', dur: 7500, noDeco: true, html: `
    <div class="wr-c wr-center">
      ${L(`<div class="wr-medal">${RING(`твой тип года ✦ renah0cki ${Y} ✦ `)}<span>${ar[1]}</span></div>`, 0)}
      ${K('твой тип года', 2)}
      ${T(`<em class="wr-xl">${ar[2]}</em>`, 3)}
      ${Q(ar[3], 5)}
    </div>` });

  const cell = (v, l, cls = '') => `<div class="${cls}"><b>${typeof v === 'number' ? fmt(v) : v}</b><span>${l}</span></div>`;
  S.push({ t: TH.night, lab: 'итоги', dur: 9000, noDeco: true, html: `
    <div class="wr-c wr-sum-wrap">
      ${L(`<div class="wr-sum">
        <div class="wr-sum-top"><span>renah0cki</span><span>${Y}</span></div>
        <div class="wr-sum-name"><em>${esc(name)}</em><small>${ar[1]} ${esc(ar[2])}</small></div>
        <div class="wr-grid">
          ${cell(likes, 'лайков', 'hl')}${cell(comm, 'комментов')}
          ${works ? cell(works, 'работ') : cell(num(d.days), 'активных дней')}${cell(num(d.coins?.got), 'пузокоинов')}
          ${num(d.y_posts?.total) + num(d.y_dms) ? cell(num(d.y_posts?.total) + num(d.y_dms), 'сообщений в Y') : cell(num(d.ach), 'достижений')}${d.rank ? cell(num(d.rank.beat_pct) + '%', 'активнее других') : cell(num(d.advent), 'окошек адвента')}
        </div>
        ${d.fav_author?.v ? `<div class="wr-sum-row"><span>любимый автор</span><b>${esc(d.fav_author.v)}</b></div>` : ''}
        ${d.month?.v ? `<div class="wr-sum-row"><span>месяц года</span><b class="wr-cap">${MONTHS[num(d.month) - 1]}</b></div>` : ''}
      </div>`, 0)}
      ${L('<button type="button" class="wr-btn" data-wr-share>Скопировать итоги</button>', 2)}
    </div>` });

  const W = wishes(d);
  S.push({ t: TH.ice, lab: 'в ' + (Y + 1), dur: 11000, snow: true, noDeco: true, html: `
    <div class="wr-c">
      ${K('в ' + (Y + 1) + ' мы желаем тебе', 0)}
      <div class="wr-wish">${W.map((x, i) => L(`<div class="wr-wi"><span>0${i + 1}</span><p>${esc(x[1])}</p></div>`, 1 + i * 1.4, '')).join('')}</div>
      ${T('<em>Спасибо, что ты с нами.</em> До встречи в новом году', 8)}
      ${L('<button type="button" class="wr-btn wr-btn-ghost" data-wr-restart>↺ Ещё раз</button>', 9)}
    </div>` });
  return S;
}

/* верх экрана: огромные контурные слова темы бегут строками + тонкая орбита */
function deco(word) {
  const w = esc(String(word || '').toUpperCase());
  const line = (k, dir) => `<div class="wr-dl${k === 1 ? " mid" : ""}" style="--k:${k}"><span class="${dir}">${(w + ' <i>✦</i> ').repeat(8)}</span></div>`;
  return `<div class="wr-deco" aria-hidden="true"><svg class="wr-orbit" viewBox="0 0 400 400"><circle cx="200" cy="200" r="190"/><circle cx="200" cy="200" r="120"/><circle class="dot" cx="200" cy="10" r="5"/></svg>${line(0, '')}${line(1, 'wr-rev')}${line(2, '')}</div>`;
}

/* ---------- плеер историй ---------- */
let ov = null, slides = [], cur = 0, timer = 0, t0 = 0, left = 0, paused = false, DATA = null;
function countUp(root) {
  root.querySelectorAll('[data-count]').forEach(el => {
    const to = +el.dataset.count, delay = 350 + (parseFloat(getComputedStyle(el.closest('.wr-ln') || el).getPropertyValue('--i')) || 0) * 140;
    const dur = Math.min(1800, 700 + String(to).length * 180);
    setTimeout(() => {
      const s = performance.now();
      const f = t => { const k = Math.max(0, Math.min(1, (t - s) / dur)), e = 1 - Math.pow(1 - k, 4); el.textContent = fmt(to * e); if (k < 1 && el.isConnected) requestAnimationFrame(f); };
      requestAnimationFrame(f);
    }, delay);
  });
}
function show(i) {
  if (i < 0) i = 0;
  if (i >= slides.length) return;   // последний слайд остаётся, закрыть — крестиком
  cur = i;
  const sl = slides[i], st = $('.wr-slide', ov);
  st.className = 'wr-slide ' + sl.t;
  st.innerHTML = `<div class="wr-aur" aria-hidden="true"><i></i><i></i><i></i></div>${sl.snow ? '<div class="wr-snow" aria-hidden="true"><i></i><i></i></div>' : ''}<div class="wr-grain" aria-hidden="true"></div>
    ${sl.noDeco ? '' : deco(sl.lab)}
    <div class="wr-meta"><span>renah0cki <i>✦</i> ${DATA?.year || YEAR}</span><span>${String(i + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}</span></div>
    ${sl.html}
    <div class="wr-foot"><span>${esc(sl.lab || '')}</span><span>${DATA?.demo ? 'демо-данные' : ''}</span></div>`;
  void st.offsetWidth;
  st.classList.add('in');
  countUp(st);
  ov.querySelectorAll('.wr-bar').forEach((b, k) => { b.classList.toggle('done', k < i); b.classList.remove('run'); b.style.setProperty('--dur', (sl.dur || 6000) + 'ms'); });
  const bar = ov.querySelectorAll('.wr-bar')[i]; void bar.offsetWidth; bar.classList.add('run');
  ov.classList.toggle('paused', false); paused = false;
  left = sl.dur || 6000;
  if (i < slides.length - 1) arm(); else clearTimeout(timer);
}
function arm() {
  if (cur >= slides.length - 1) return; clearTimeout(timer); t0 = performance.now(); timer = setTimeout(() => show(cur + 1), left); }
function pause(on) {
  if (on === paused) return;
  paused = on; ov.classList.toggle('paused', on);
  if (on) { clearTimeout(timer); left -= performance.now() - t0; } else arm();
}
function close() {
  clearTimeout(timer);
  if (!ov) return;
  ov.classList.add('out');
  const o = ov; ov = null;
  setTimeout(() => o.remove(), 300);
  document.documentElement.classList.remove('wr-lock');
  removeEventListener('keydown', onKey);
}
function onKey(e) {
  if (e.key === 'Escape') close();
  else if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); show(cur + 1); }
  else if (e.key === 'ArrowLeft') show(cur - 1);
}
function shareText(d) {
  const ar = archetype(d);
  return `Мои итоги ${d.year || YEAR} на renah0cki ✨\n❤️ ${fmt(num(d.likes_given))} лайков · 💬 ${fmt(num(d.comments))} комментов` +
    (num(d.works) ? ` · 🎨 ${num(d.works)} работ` : '') + (d.rank ? `\n🔥 Активнее ${num(d.rank.beat_pct)}% людей на сайте` : '') + `\n${ar[1]} Мой тип года — ${ar[2]}\nhttps://renah0cki.xyz`;
}
/* пробные итоги только для владельца: ?wrapped=demo | mini | zero | top | mid | low | winter | night | pixel | cartoon | video | fanfic | noy */
function variant(name) {
  const D = JSON.parse(JSON.stringify(DEMO)), set = o => Object.assign(D, o);
  const quiz = st => set({ quiz: { v: st, tester: true } });
  switch (name) {
    case 'demo': break;
    case 'mini': set({ likes_given: { v: 7 }, comments: { v: 3 }, comment_likes_got: { v: 1 }, follows: { v: 1 }, works: { v: 0 }, likes_got: { v: 0 }, followers: { v: 0 }, top_work: null,
      coins: { got: 120, spent: 40 }, shop: { v: 1, paid: 40 }, reactions: { v: 2, coins: 10 }, advent: { v: 2 }, ach: { v: 1 }, votes: { v: 1 },
      y_posts: { v: 2, replies: 1, reposts: 0, total: 3 }, y_dms: { v: 4, chats: 1 }, y_calls: { v: 0, min: 0 }, days: { v: 5 }, rank: { score: 40, users: 2263, beat_pct: 12 } }); break;
    case 'zero': set({ likes_given: { v: 0 }, comments: { v: 0 }, comment_likes_got: { v: 0 }, follows: { v: 0 }, fav_type: null, fav_author: null, works: { v: 0 }, likes_got: { v: 0 }, followers: { v: 0 }, top_work: null,
      coins: { got: 0, spent: 0 }, shop: { v: 0, paid: 0 }, reactions: { v: 0, coins: 0 }, advent: { v: 0 }, ach: { v: 0 }, votes: { v: 0 }, y_posts: { v: 0, replies: 0, reposts: 0, total: 0 }, y_dms: { v: 0, chats: 0 }, y_calls: { v: 0, min: 0 }, days: { v: 1 }, quiz: null, rank: null }); break;
    case 'top': set({ rank: { score: 9000, users: 2263, beat_pct: 99 } }); break;
    case 'mid': set({ rank: { score: 900, users: 2263, beat_pct: 55 } }); break;
    case 'low': set({ rank: { score: 90, users: 2263, beat_pct: 15 } }); break;
    case 'winter': case 'night': case 'pixel': case 'cartoon': quiz(name); break;
    case 'video': set({ fav_type: { v: 'video', n: 500 }, works: { v: 3, art: 0, video: 3, fanfic: 0, views: 900 }, top_work: { ...D.top_work, v: 'Мой первый влог', content_type: 'video' } }); break;
    case 'fanfic': set({ fav_type: { v: 'fanfic', n: 300 }, works: { v: 2, art: 0, video: 0, fanfic: 2, views: 300 }, top_work: { ...D.top_work, v: 'Тихая зима', content_type: 'fanfic' } }); break;
    case 'noy': set({ y_posts: { v: 0, replies: 0, reposts: 0, total: 0 }, y_dms: { v: 0, chats: 0 }, y_calls: { v: 0, min: 0 } }); break;
    default: return null;
  }
  return D;
}
async function load() {
  const api = window.v2api;
  if (!api?.uid()) throw new Error('Войди в аккаунт, чтобы увидеть свои итоги');
  const vm = /[?&]wrapped=(\w+)/.exec(location.search);
  if (vm && api.uid() === '23c6cb47-27b0-45ac-8fd9-c43b84d57aba') { const v = variant(vm[1]); if (v) return v; }
  const d = await api.rpc('year_recap', { p_year: YEAR });
  try { await workCover(d?.top_work); } catch {}
  try { const r = await api.get(`year_roles?user_id=eq.${api.uid()}&select=role`); if (r && r[0]) d._role = r[0].role; } catch {}
  return d;
}
const thumb = u => { const m = String(u || '').match(/^https:\/\/cdn\.renah0cki\.xyz\/file\/(.+)$/); return m && /\.(jpe?g|png|webp|gif|avif|bmp)$/i.test(m[1]) ? `https://cdn.renah0cki.xyz/thumb/240/${m[1]}` : u; };
// обложка хита года: cover → первая картинка арта → кадр YouTube → кадр своего видео
async function workCover(tw) {
  if (!tw || !tw.id) return;
  if (tw.cover_image_url) { tw._img = thumb(tw.cover_image_url); return; }
  const r = await window.v2api.get(`content?id=eq.${encodeURIComponent(tw.id)}&select=source_url,media_items,content_type`);
  const c = r && r[0]; if (!c) return;
  const src = c.source_url || '';
  const y = (src.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/) || [])[1];
  if (c.content_type === 'video') {
    if (y) tw._img = `https://img.youtube.com/vi/${y}/mqdefault.jpg`;
    else if (/\.(mp4|webm|mov|m4v)(\?|$)/i.test(src)) tw._vid = src;
    return;
  }
  const first = src || (Array.isArray(c.media_items) && c.media_items[0]?.url) || '';
  if (/\.(mp4|webm|mov|m4v)(\?|$)/i.test(first)) tw._vid = first; else if (first) tw._img = thumb(first);
}
async function open() {
  if (ov) return;
  ov = document.createElement('div');
  ov.className = 'wr-ov';
  ov.innerHTML = `<div class="wr-stage"><div class="wr-bars"></div><button type="button" class="wr-x" aria-label="Закрыть">✕</button>
    <div class="wr-slide a-night in"><div class="wr-aur" aria-hidden="true"><i></i><i></i><i></i></div><div class="wr-grain"></div><div class="wr-c wr-center"><div class="wr-load"><i></i><i></i><i></i></div><div class="wr-k">собираем твой год</div></div></div>
    <div class="wr-tap wr-prev"></div><div class="wr-tap wr-next"></div></div>`;
  document.body.append(ov);
  document.documentElement.classList.add('wr-lock');
  addEventListener('keydown', onKey);
  let d;
  try { d = await load(); }
  catch (e) {
    if (/^(localhost|127\.)/.test(location.hostname)) d = DEMO;
    else { $('.wr-slide', ov).innerHTML = `<div class="wr-aur" aria-hidden="true"><i></i><i></i><i></i></div><div class="wr-c wr-center"><div class="wr-t"><em>Упс.</em></div><div class="wr-q">${esc(e.message || 'Не получилось загрузить итоги')}</div></div>`; return; }
  }
  if (!ov) return;
  DATA = d;
  slides = buildSlides(d);
  $('.wr-bars', ov).innerHTML = slides.map(() => '<span class="wr-bar"><i></i></span>').join('') ;
  let downAt = 0, holdT = 0;
  const stage = $('.wr-stage', ov);
  stage.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; downAt = performance.now(); holdT = setTimeout(() => pause(true), 180); });
  stage.addEventListener('pointerup', e => {
    clearTimeout(holdT);
    if (e.target.closest('button')) return;
    const held = performance.now() - downAt > 220;
    if (paused) { pause(false); if (held) return; }
    if (held) return;
    const r = stage.getBoundingClientRect();
    show(e.clientX - r.left < r.width * .3 ? cur - 1 : cur + 1);
  });
  stage.addEventListener('pointercancel', () => { clearTimeout(holdT); pause(false); });
  stage.addEventListener('click', e => {
    if (e.target.closest('.wr-x')) close();
    else if (e.target.closest('[data-wr-restart]')) show(0);
    else if (e.target.closest('[data-wr-share]')) {
      navigator.clipboard?.writeText(shareText(DATA)).then(() => { e.target.textContent = 'Скопировано ✓'; }, () => {});
    }
  });
  document.addEventListener('visibilitychange', () => { if (ov) pause(document.hidden); });
  show(0);
}

/* ---------- кнопки входа: пункт в меню и плашка над лентой ---------- */
function mountEntry() {
  const nav = $('.nav');
  if (nav && !$('#navWrapped')) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'nav-item wr-nav'; b.id = 'navWrapped';
    b.innerHTML = `<svg viewBox="0 0 24 24"><path d="M12 3.5l2.2 5.3 5.3 2.2-5.3 2.2L12 18.5l-2.2-5.3L4.5 11l5.3-2.2z"/></svg><span>Итоги ${YEAR}</span>`;
    b.addEventListener('click', open);
    nav.prepend(b);
  }
}
const isFeed = () => /^(#\/?)?$/.test(location.hash);
function mountBanner() {
  const feed = $('#page');
  if (!feed || $('.wr-banner') || !isFeed() || !window.v2api?.uid()) return;
  if (sessionStorage.getItem('wr_banner_off')) return;
  const b = document.createElement('div');
  b.className = 'wr-banner';
  b.innerHTML = `<div class="wr-banner-art" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="wr-banner-txt"><b>Твои итоги ${YEAR} готовы ✨</b><span>Лайки, любимый автор, твой тип года и пожелания на ${YEAR + 1}</span></div>
    <button type="button" class="wr-banner-go">Смотреть</button><button type="button" class="wr-banner-x" aria-label="Скрыть">✕</button>`;
  b.querySelector('.wr-banner-go').addEventListener('click', open);
  b.querySelector('.wr-banner-x').addEventListener('click', () => { sessionStorage.setItem('wr_banner_off', '1'); b.remove(); });
  feed.prepend(b);
}
/* Итоги открываются 28.12.2026 в 12:00 по Москве: время проверяет сервер (recap_open, SQL 150), здесь только прячем кнопки до этого момента */
const OPEN_AT = Date.parse('2026-12-28T12:00:00+03:00');
let started = false;
function start() {
  if (started) return; started = true;
  mountEntry();
  setTimeout(mountBanner, 600);
  const pg = $('#page');
  if (pg) new MutationObserver(() => { if (!$('.wr-banner', pg) && pg.firstElementChild) mountBanner(); }).observe(pg, { childList: true });
  addEventListener('hashchange', () => { if (!isFeed()) $('.wr-banner')?.remove(); else setTimeout(mountBanner, 300); });
  if (/[?&]wrapped\b/.test(location.search)) setTimeout(open, 800);
}
async function boot() {
  if (/^(localhost|127\.)/.test(location.hostname)) return start();
  let n = 0;
  while (!window.v2api?.uid() && n++ < 120) await new Promise(r => setTimeout(r, 1000));
  if (!window.v2api?.uid()) return;
  let ok = false;
  try { ok = !!(await window.v2api.rpc('recap_open', {})); } catch { ok = false; }
  if (ok) return start();
  const left = OPEN_AT - Date.now();   // страница открыта заранее: проверим ещё раз, когда придёт время
  if (left > 0 && left < 3 * 864e5) setTimeout(boot, left + 3000);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
window.rnWrapped = { open, close, go: i => show(i), pause };
})();
