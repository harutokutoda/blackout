/* Daily challenge: the UTC date is the seed, so every player gets the same city on the same day. */
(function (root) {
  'use strict';
  var LAUNCH = Date.UTC(2026, 11, 13);

  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng(seed) { // mulberry32
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var CONDITIONS = [
    { id: 'clear',    name: 'Clear skies',     note: 'A normal day on the grid.' },
    { id: 'monsoon',  name: 'Monsoon clouds',  note: 'Rivers run high, solar is weak.', hydro: 1.08, solar: 0.35 },
    { id: 'dry',      name: 'Dry season',      note: 'Low rivers cut hydro output.',    hydro: 0.9,  solar: 1.15 },
    { id: 'cold',     name: 'Cold snap',       note: 'Heaters push up demand at home.', homes: 1.15 },
    { id: 'festival', name: 'Festival night',  note: 'The evening peak is brighter than usual.', evening: 1.18 },
    { id: 'orders',   name: 'Factory rush',    note: 'Industry wants more power in work hours.', industry: 1.2 }
  ];

  function todayKey(now) { return (now || new Date()).toISOString().slice(0, 10); }
  function dayNumber(key) { return Math.round((Date.parse(key + 'T00:00:00Z') - LAUNCH) / 86400000) + 1; }

  /* seed is only passed for practice cities; the daily city is seeded by its date. */
  function makeDay(key, seed) {
    var rand = rng(hash('blackout:' + (seed || key)));
    var c = CONDITIONS[Math.floor(rand() * CONDITIONS.length)];
    var jitter = function (v, spread) { return Math.max(0, Math.round(v * (1 + (rand() - 0.5) * spread))); };
    var hours = [];
    for (var h = 0; h < 24; h++) {
      var morning = h >= 5 && h <= 8, work = h >= 9 && h <= 16, evening = h >= 17 && h <= 21;
      var rush = (h >= 7 && h <= 9) || (h >= 17 && h <= 19);
      var homes = morning ? 30 : work ? 18 : evening ? 38 : h >= 22 ? 22 : 14;
      homes *= (c.homes || 1) * (evening ? (c.evening || 1) : 1);
      var industry = (h >= 9 && h <= 17 ? 30 : h >= 5 && h <= 21 ? 14 : 8) * (work ? (c.industry || 1) : 1);
      var demand = {
        hospital: jitter(work ? 14 : 12, 0.1),
        water: jitter(morning ? 16 : (h >= 17 && h <= 19) ? 14 : 8, 0.15),
        street1: jitter(homes / 3, 0.3),
        street2: jitter(homes / 3, 0.3),
        street3: jitter(homes / 3, 0.3),
        industry: jitter(industry, 0.14),
        metro: jitter(h <= 4 ? 3 : rush ? 18 : 10, 0.12)
      };
      var sun = h >= 6 && h <= 17 ? Math.sin((h - 5.5) / 12 * Math.PI) : 0;
      hours.push({
        demand: demand,
        hydro: jitter(52 * (c.hydro || 1), 0.1),
        solar: jitter(28 * sun * (c.solar === undefined ? 1 : c.solar), 0.3)
      });
    }
    return { key: key, number: dayNumber(key), condition: c, hours: hours };
  }

  var api = { todayKey: todayKey, dayNumber: dayNumber, makeDay: makeDay };
  root.Daily = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
