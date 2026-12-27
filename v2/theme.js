(function () {
  var LIST = [
    ['blue', 'Синяя', '#0b1220', '#6cc4ff'],
    ['black', 'Чёрная', '#000000', '#6cc4ff'],
    ['violet', 'Фиолетовая', '#120d20', '#b69cff'],
    ['pink', 'Розовая', '#1c0d16', '#ff8fc4'],
    ['green', 'Зелёная', '#0a1612', '#5fe0a8']
  ];
  function row(id) { return LIST.filter(function (t) { return t[0] === id; })[0] || LIST[0]; }
  function get() { try { return row(localStorage.getItem('v2_theme'))[0]; } catch (e) { return 'blue'; } }
  function apply(id) {
    document.documentElement.setAttribute('data-theme', id);
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', row(id)[2]);
  }
  window.THEME = {
    list: LIST,
    get: get,
    set: function (id) { id = row(id)[0]; try { localStorage.setItem('v2_theme', id); } catch (e) {} apply(id); }
  };
  apply(get());
  window.addEventListener('storage', function (e) { if (e.key === 'v2_theme') apply(get()); });
})();
