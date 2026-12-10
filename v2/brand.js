/* Зеркала сайта: тот же renah0cki, но на другом домене другое название.
   siroh0cki.xyz — всё «renah0cki» → «siroh0cki», посты с тегом #renamid скрыты.
   sirolezhi.xyz — всё «renah0cki» → «sirolezhi».
   Ссылки (href/src) не трогаем — меняется только видимый текст. Проверка на localhost: ?brand=siroh0cki / ?brand=off */
(function () {
  var BRANDS = {
    'siroh0cki.xyz': { name: 'siroh0cki', cut: 4, hideTags: ['renamid'] },
    'sirolezhi.xyz': { name: 'sirolezhi', cut: 4, hideTags: [] }
  };
  var host = location.hostname.replace(/^www\./, '');
  var B = BRANDS[host] || null;
  if (!B && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    try {
      var q = new URLSearchParams(location.search).get('brand');
      if (q != null) localStorage.setItem('brand_test', q === 'off' ? '' : q);
      var t = localStorage.getItem('brand_test');
      if (t) B = BRANDS[t + '.xyz'] || null;
    } catch (e) {}
  }
  window.BRAND = B;
  if (!B) return;

  var NAME = B.name;
  var RE = /renah0cki(?!bot|-ext)/gi;
  function sub(s) {
    return s.replace(RE, function (m) {
      if (m === m.toUpperCase()) return NAME.toUpperCase();
      if (m[0] === m[0].toUpperCase()) return NAME[0].toUpperCase() + NAME.slice(1);
      return NAME;
    });
  }
  window.BRAND.sub = sub;
  // скрытые теги: запросы постов сразу без них (см. api() в v2.js)
  window.BRAND.contentFilter = B.hideTags.length
    ? '&or=(tags.is.null,tags.not.ov.{' + B.hideTags.join(',') + '})'
    : '';
  window.BRAND.hidden = function (tags) {
    return Array.isArray(tags) && tags.some(function (t) { return B.hideTags.indexOf(String(t).toLowerCase()) >= 0; });
  };

  document.title = sub(document.title);
  var man = document.querySelector('link[rel=manifest]');
  if (man) man.href = '/manifest-' + NAME + '.json';
  var am = document.querySelector('meta[name=apple-mobile-web-app-title]');
  if (am) am.content = NAME;

  var ATTRS = ['alt', 'title', 'aria-label', 'placeholder', 'data-tip'];
  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1, NOSCRIPT: 1 };
  function fixEl(el) {
    for (var i = 0; i < ATTRS.length; i++) {
      var v = el.getAttribute && el.getAttribute(ATTRS[i]);
      if (v && RE.test(v)) { RE.lastIndex = 0; el.setAttribute(ATTRS[i], sub(v)); }
      RE.lastIndex = 0;
    }
  }
  function fixText(n) {
    var v = n.nodeValue;
    if (v && v.length >= 9 && RE.test(v)) { RE.lastIndex = 0; n.nodeValue = sub(v); }
    RE.lastIndex = 0;
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { if (!root.parentNode || !SKIP[root.parentNode.nodeName]) fixText(root); return; }
    if (root.nodeType !== 1 || SKIP[root.nodeName]) return;
    fixEl(root);
    var w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) { return n.nodeType === 1 && SKIP[n.nodeName] ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; }
    });
    var n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) fixText(n); else fixEl(n); }
  }
  function logo() {
    document.querySelectorAll('.logo-txt img').forEach(function (img) {
      var s = document.createElement('span');
      s.className = 'brand-word';
      s.innerHTML = '<i>' + NAME.slice(0, B.cut) + '</i><b>' + NAME.slice(B.cut) + '</b>';
      img.replaceWith(s);
    });
  }
  var st = document.createElement('style');
  st.textContent = '.brand-word{display:inline-flex;font-weight:900;font-size:25px;line-height:1;letter-spacing:.5px;font-style:normal}' +
    '.brand-word i{font-style:normal;color:#0b1220;-webkit-text-stroke:1.6px #e8eef7;paint-order:stroke fill}' +
    '.brand-word b{font-weight:900;color:#7cc4f0;-webkit-text-stroke:1.6px #0b1220;paint-order:stroke fill;text-shadow:0 0 1px #e8eef7}';
  document.head.appendChild(st);

  function start() {
    logo();
    walk(document.body);
    new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) {
        var m = ms[i];
        if (m.type === 'characterData') fixText(m.target);
        else if (m.type === 'attributes') fixEl(m.target);
        else for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]);
      }
      if (RE.test(document.title)) { RE.lastIndex = 0; document.title = sub(document.title); }
      RE.lastIndex = 0;
    }).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
