/* Shared by every page: saved data, stats, the skyline and the page chrome. */
(function () {
  'use strict';
  var KEY = 'blackout.v1';
  var memory = { history: {}, progress: null };

  function load() {
    try {
      var d = JSON.parse(localStorage.getItem(KEY));
      if (d && d.history) return d;
    } catch (e) { /* storage blocked or damaged: fall back to this visit's memory */ }
    return memory;
  }
  function save(d) {
    memory = d;
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* keep going without saving */ }
  }

  function stats(today) {
    var h = load().history, keys = Object.keys(h).sort();
    var best = 0, run = 0, prev = null, top = 0, survived = 0;
    keys.forEach(function (k) {
      var r = h[k], t = Date.parse(k + 'T00:00:00Z');
      if (r.survived) {
        survived++;
        run = (prev !== null && t - prev === 86400000) ? run + 1 : 1;
        prev = t;
      } else { run = 0; prev = null; }
      best = Math.max(best, run);
      top = Math.max(top, r.score);
    });
    var live = prev !== null && Date.parse(today + 'T00:00:00Z') - prev <= 86400000;
    return { played: keys.length, survived: survived, streak: live ? run : 0, bestStreak: best, bestScore: top, keys: keys, history: h };
  }

  /* A 2.5D (isometric) city with five districts. A district's windows go dark when it loses power.
     World coordinates: x runs down-right, y runs down-left, z is height. */
  function pt(x, y, z) { return ((x - y) * 0.86 + 180).toFixed(1) + ',' + ((x + y) * 0.45 + 52 - z).toFixed(1); }
  function poly(cls, points) { return '<polygon class="' + cls + '" points="' + points.map(function (p) { return pt(p[0], p[1], p[2]); }).join(' ') + '"/>'; }
  function box(x, y, w, d, h, windows) {
    var X = x + w, Y = y + d;
    var out = poly('left', [[x, Y, 0], [X, Y, 0], [X, Y, h], [x, Y, h]]) +
              poly('right', [[X, y, 0], [X, Y, 0], [X, Y, h], [X, y, h]]) +
              poly('roof', [[x, y, h], [X, y, h], [X, Y, h], [x, Y, h]]);
    if (windows === false) return out;
    for (var z = 4; z + 4 <= h; z += 8) {
      for (var a = x + 3; a + 4 <= X - 2; a += 8) out += poly('win', [[a, Y, z], [a + 4, Y, z], [a + 4, Y, z + 4], [a, Y, z + 4]]);
      for (var b = y + 3; b + 4 <= Y - 2; b += 8) out += poly('win side', [[X, b, z], [X, b + 4, z], [X, b + 4, z + 4], [X, b, z + 4]]);
    }
    return out;
  }
  /* Each entry is [x, y, width, depth, height, windows]. Listed back to front. */
  var BLOCKS = [
    { id: 'water', label: 'WATER', at: [246, 48], parts: [[12, 12, 20, 20, 26], [40, 14, 16, 16, 14], [16, 40, 36, 14, 10]] },
    { id: 'metro', label: 'METRO', at: [289, 171], parts: [[140, 12, 18, 18, 46], [166, 16, 22, 20, 24], [136, 44, 56, 10, 9]] },
    { id: 'hospital', label: 'HOSPITAL', at: [236, 112], parts: [[76, 76, 22, 44, 24], [98, 76, 26, 22, 38]] },
    { id: 'street1', label: 'ST1', at: [115, 149], parts: [[10, 136, 13, 11, 12], [29, 136, 13, 11, 16], [48, 136, 13, 11, 12]] },
    { id: 'street2', label: 'ST2', at: [96, 159], parts: [[10, 158, 13, 11, 16], [29, 158, 13, 11, 12], [48, 158, 13, 11, 14]] },
    { id: 'street3', label: 'ST3', at: [77, 169], parts: [[10, 180, 13, 11, 12], [29, 180, 13, 11, 14], [48, 180, 13, 11, 16]] },
    { id: 'industry', label: 'WORKS', at: [179, 228], parts: [[138, 138, 9, 9, 48, false], [154, 138, 9, 9, 38, false], [138, 154, 50, 18, 16], [150, 178, 38, 14, 12]] }
  ];
  function skyline(el) {
    var svg = '<svg viewBox="0 24 360 224" role="img" aria-label="Isometric city showing which districts have power">' +
      poly('base-left', [[0, 200, -9], [200, 200, -9], [200, 200, 0], [0, 200, 0]]) +
      poly('base-right', [[200, 0, -9], [200, 200, -9], [200, 200, 0], [200, 0, 0]]) +
      poly('ground', [[0, 0, 0], [200, 0, 0], [200, 200, 0], [0, 200, 0]]);
    [66, 130].forEach(function (r) {
      svg += poly('road', [[r, 0, 0], [r + 5, 0, 0], [r + 5, 200, 0], [r, 200, 0]]) +
             poly('road', [[0, r, 0], [200, r, 0], [200, r + 5, 0], [0, r + 5, 0]]);
    });
    [150, 172, 194].forEach(function (y) { svg += poly('road', [[4, y, 0], [66, y, 0], [66, y + 3, 0], [4, y + 3, 0]]); });
    var labels = '';
    BLOCKS.forEach(function (b) {
      svg += '<g class="district" data-id="' + b.id + '">';
      b.parts.forEach(function (p) { svg += box(p[0], p[1], p[2], p[3], p[4], p[5]); });
      if (b.id === 'hospital') svg += poly('cross', [[108, 80, 38], [114, 80, 38], [114, 94, 38], [108, 94, 38]]) +
                                      poly('cross', [[104, 84, 38], [118, 84, 38], [118, 90, 38], [104, 90, 38]]);
      svg += '</g>';
      labels += '<text data-label="' + b.id + '" x="' + b.at[0] + '" y="' + b.at[1] + '">' + b.label + '</text>';
    });
    el.innerHTML = svg + labels + '</svg>';
    return function (on) {
      el.querySelectorAll('.district, text').forEach(function (g) {
        g.classList.toggle('dark', !on[g.getAttribute('data-id') || g.getAttribute('data-label')]);
      });
    };
  }

  window.Blackout = { load: load, save: save, stats: stats, skyline: skyline };

  /* A page left open past 00:00 UTC offers the new city. It never reloads by itself, so a run in progress is safe. */
  var openedOn = Daily.todayKey();
  function checkNewDay() {
    if (Daily.todayKey() === openedOn || document.getElementById('newday')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'newday'; b.className = 'btn';
    b.textContent = 'A new city has arrived. Load it';
    b.addEventListener('click', function () { location.hash = ''; location.reload(); });
    document.querySelector('main').prepend(b);
  }
  setInterval(checkNewDay, 30000);
  document.addEventListener('visibilitychange', checkNewDay);

  var sky = document.querySelector('[data-skyline]');
  if (sky && !document.body.classList.contains('playing')) skyline(sky);

  var card = document.getElementById('today');
  if (card) {
    var key = Daily.todayKey(), day = Daily.makeDay(key), s = stats(key), done = s.history[key];
    card.querySelector('[data-num]').textContent = 'Day ' + day.number;
    card.querySelector('[data-cond]').textContent = day.condition.name;
    card.querySelector('[data-note]').textContent = day.condition.note;
    card.querySelector('[data-state]').textContent = done
      ? 'Played today: ' + done.score + ' points. A new city arrives at 00:00 UTC.'
      : 'Ready to play. Streak: ' + s.streak;
    card.querySelector('[data-play]').textContent = done ? 'See your result' : 'Play now';
  }

  var statsRoot = document.getElementById('stats');
  if (statsRoot) {
    var st = stats(Daily.todayKey());
    var set = function (k, v) { statsRoot.querySelector('[data-' + k + ']').textContent = v; };
    set('played', st.played);
    set('rate', st.played ? Math.round(st.survived / st.played * 100) + '%' : '–');
    set('streak', st.streak);
    set('beststreak', st.bestStreak);
    set('bestscore', st.bestScore);
    var list = statsRoot.querySelector('[data-history]');
    if (!st.played) list.innerHTML = '<li class="empty">No days recorded yet. <a href="game.html">Play today\'s city</a> to start a streak.</li>';
    else list.innerHTML = st.keys.slice().reverse().map(function (k) {
      var r = st.history[k];
      var strip = (r.log || []).map(function (x) { return '<i class="' + (x === 'trip' || x === 'cut' ? x : 'full') + '"></i>'; }).join('');
      return '<li><div><strong>' + k.replace(/[^0-9-]/g, '') + '</strong><span>' + (r.survived ? 'Survived' : 'Blacked out') +
             ' · ' + Number(r.score) + ' pts</span></div><div class="strip">' + strip + '</div></li>';
    }).join('');
  }
})();
