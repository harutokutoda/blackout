/* The playable day: draws the grid, takes choices, saves progress. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var key = Daily.todayKey();
  var practice, day, state, on, diesel, paint;

  function allOn() { var o = {}; Power.DISTRICTS.forEach(function (d) { o[d.id] = true; }); return o; }
  function clock(h) { return (h < 10 ? '0' : '') + h + ':00'; }

  function start(forcePractice) {
    var data = Blackout.load();
    practice = forcePractice;
    day = Daily.makeDay(key, practice ? 'practice-' + Math.random() : null);
    on = allOn(); diesel = false;
    state = Power.newState();
    if (!practice) {
      var p = data.progress;
      if (p && p.key === key) { state = p.state; on = Object.assign(allOn(), p.on); }
    }
    $('end').hidden = true;
    $('controls').hidden = false;
    $('title').textContent = practice ? 'Practice city' : 'Daily · Day ' + day.number;
    $('cond').textContent = day.condition.name + '. ' + day.condition.note;
    render();
    if (!practice && data.history[key]) finish(data.history[key]);
  }

  function render() {
    var R = Power.RULES;
    var h = day.hours[Math.min(state.hour, 23)];
    var p = Power.preview(day, state.over ? Object.assign({}, state, { hour: 23 }) : state, on, diesel);

    $('clock').textContent = clock(Math.min(state.hour, 23));
    $('morale').textContent = state.morale;
    $('moraleBar').style.width = state.morale + '%';
    $('moraleBar').className = state.morale < 30 ? 'low' : '';
    $('battery').textContent = state.battery;
    $('batteryBar').style.width = (state.battery / R.batteryCap * 100) + '%';
    $('fuel').textContent = state.fuel;

    var scale = Math.max(150, p.load, p.gen + R.batteryRate);
    var backup = Math.min(state.battery, R.batteryRate);
    $('loadBar').style.width = (p.load / scale * 100) + '%';
    $('genBar').style.width = (p.gen / scale * 100) + '%';
    $('backupBar').style.width = (backup / scale * 100) + '%';
    $('loadNum').textContent = p.load + ' MW';
    $('genNum').textContent = p.gen + (backup ? ' + ' + backup : '') + ' MW';
    $('mix').textContent = 'Hydro ' + h.hydro + ' · Solar ' + h.solar + (diesel ? ' · Diesel ' + R.diesel : '') + ' · Battery up to ' + backup;

    var v = $('verdict');
    if (p.trip) { v.textContent = 'Overloaded. Running this hour blacks out the whole city (' + p.change + ' morale). Switch something off.'; v.className = 'bad'; }
    else if (p.change < 0) { var d = p.toBattery - p.fromBattery; v.textContent = 'Stable. Battery ' + (d > 0 ? '+' : '') + d + ' MWh · Morale ' + p.change + '.'; v.className = 'warn'; }
    else { var b = p.toBattery - p.fromBattery, m = Math.min(p.change, 100 - state.morale); v.textContent = 'Stable. Battery ' + (b > 0 ? '+' : '') + b + ' MWh · Morale ' + (m > 0 ? '+' : '') + m + '.'; v.className = 'ok'; }

    Power.DISTRICTS.forEach(function (d) {
      var b = $('d-' + d.id);
      b.setAttribute('aria-pressed', on[d.id]);
      b.querySelector('b').textContent = h.demand[d.id] + ' MW';
      var run = state.offRun[d.id];
      b.querySelector('small').textContent = on[d.id] ? (run ? 'Restoring' : 'Powered') : (run ? 'Off ' + run + ' h, anger rising' : 'Switched off');
    });
    var dz = $('diesel');
    dz.disabled = state.fuel === 0;
    dz.setAttribute('aria-pressed', diesel);
    dz.querySelector('small').textContent = state.fuel === 0 ? 'Out of fuel' : diesel ? 'Burns 1 fuel this hour' : state.fuel + ' hours of fuel';

    var rows = '';
    for (var i = state.hour + 1; i < Math.min(24, state.hour + 4); i++) {
      var f = day.hours[i], total = 0;
      for (var k in f.demand) total += f.demand[k];
      rows += '<tr><td>' + clock(i) + '</td><td>' + total + '</td><td>' + (f.hydro + f.solar) + '</td></tr>';
    }
    $('forecast').innerHTML = rows || '<tr><td colspan="3">This is the last hour.</td></tr>';

    $('timeline').innerHTML = Array.from({ length: 24 }, function (_, i) {
      return '<i class="' + (state.log[i] || (i === state.hour ? 'now' : '')) + '"></i>';
    }).join('');

    paint(on);
  }

  function run() {
    if (state.over) return;
    var tripped = Power.preview(day, state, on, diesel).trip;
    state = Power.step(day, state, on, diesel);
    diesel = false;
    if (tripped) {
      document.body.classList.remove('flash'); void document.body.offsetWidth;
      document.body.classList.add('flash');
    }
    var data = Blackout.load();
    if (!practice) data.progress = { key: key, state: state, on: on };
    var res = null;
    if (state.over) {
      res = Power.result(state);
      res.log = state.log;
      if (!practice) { data.history[key] = res; data.progress = null; }
    }
    if (!practice) Blackout.save(data);
    render();
    if (res) finish(res);
  }

  function shareText(res) {
    var icon = { full: '🟨', cut: '🟧', trip: '⬛' };
    var cells = (res.log || []).map(function (x) { return icon[x]; });
    var lines = [];
    for (var i = 0; i < cells.length; i += 8) lines.push(cells.slice(i, i + 8).join(''));
    return '⚡ BLACKOUT ' + (practice ? 'practice city' : 'Day ' + day.number) + '\n' +
      (res.survived ? 'City survived' : 'Blackout at hour ' + res.hours) + ' · ' + res.score + ' pts · morale ' + res.morale + '\n' + lines.join('\n');
  }

  function finish(res) {
    $('controls').hidden = true;
    $('end').hidden = false;
    $('endTitle').textContent = res.survived ? 'The city made it to midnight' : 'The city went dark';
    $('endStars').textContent = '★★★'.slice(0, res.stars) + '☆☆☆'.slice(res.stars);
    $('endScore').textContent = res.score;
    $('endDetail').textContent = res.survived ? 'Final morale ' + res.morale + ' of 100.' : 'Morale ran out after ' + res.hours + ' hours.';
    $('share').textContent = shareText(res);
    $('copy').textContent = 'Copy result';
    $('end').scrollIntoView({ block: 'nearest' });
  }

  Power.DISTRICTS.forEach(function (d) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'switch'; b.id = 'd-' + d.id;
    b.innerHTML = '<span>' + d.name + '</span><b></b><small></small>';
    b.addEventListener('click', function () { on[d.id] = !on[d.id]; render(); });
    $('switches').appendChild(b);
  });
  var dz = document.createElement('button');
  dz.type = 'button'; dz.className = 'switch gen'; dz.id = 'diesel';
  dz.innerHTML = '<span>Diesel backup</span><b>+' + Power.RULES.diesel + ' MW</b><small></small>';
  dz.addEventListener('click', function () { diesel = !diesel; render(); });
  $('switches').appendChild(dz);

  paint = Blackout.skyline(document.querySelector('[data-skyline]'));
  $('run').addEventListener('click', run);
  $('again').addEventListener('click', function () { start(true); window.scrollTo(0, 0); });
  $('copy').addEventListener('click', function () {
    var btn = this;
    var fail = function () {
      var r = document.createRange(); r.selectNodeContents($('share'));
      var s = getSelection(); s.removeAllRanges(); s.addRange(r);
      btn.textContent = 'Selected, now copy it';
    };
    if (!navigator.clipboard) return fail();
    navigator.clipboard.writeText($('share').textContent).then(function () { btn.textContent = 'Copied'; }, fail);
  });
  start(location.hash === '#practice');
  window.addEventListener('hashchange', function () { start(location.hash === '#practice'); });
})();
