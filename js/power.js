/* Grid rules. No DOM here, so balance changes are easy to test. */
(function (root) {
  'use strict';
  var DISTRICTS = [
    { id: 'hospital', name: 'Hospital',    cost: 16 },
    { id: 'water',    name: 'Water pumps', cost: 8 },
    { id: 'street1',  name: 'Street 1 houses', cost: 2 },
    { id: 'street2',  name: 'Street 2 houses', cost: 2 },
    { id: 'street3',  name: 'Street 3 houses', cost: 2 },
    { id: 'metro',    name: 'Metro',       cost: 5 },
    { id: 'industry', name: 'Factories',   cost: 4 }
  ];
  var RULES = { batteryCap: 70, batteryStart: 30, batteryRate: 25, diesel: 20, dieselHours: 5, recover: 2, tripCost: 25 };

  function newState() {
    return { hour: 0, morale: 100, battery: RULES.batteryStart, fuel: RULES.dieselHours,
             offRun: { hospital: 0, water: 0, street1: 0, street2: 0, street3: 0, metro: 0, industry: 0 }, served: 0, log: [], over: false };
  }

  /* What happens this hour if the player runs it with these choices. */
  function preview(day, s, on, diesel) {
    var h = day.hours[s.hour];
    var load = 0;
    DISTRICTS.forEach(function (d) { if (on[d.id]) load += h.demand[d.id]; });
    var gen = h.hydro + h.solar + (diesel && s.fuel > 0 ? RULES.diesel : 0);
    var gap = load - gen;
    var fromBattery = gap > 0 ? Math.min(gap, s.battery, RULES.batteryRate) : 0;
    var toBattery = gap < 0 ? Math.min(-gap, RULES.batteryCap - s.battery) : 0;
    var trip = gap > fromBattery;
    var change = 0;
    if (trip) change = -RULES.tripCost;
    else {
      var cut = false;
      DISTRICTS.forEach(function (d) {
        if (on[d.id]) return;
        cut = true;
        var cost = d.cost;
        if (d.id === 'metro' && ((s.hour >= 7 && s.hour <= 9) || (s.hour >= 17 && s.hour <= 19))) cost = 9;
        change -= Math.round(cost * (1 + 0.5 * (s.offRun[d.id] || 0)));
      });
      if (!cut) change = RULES.recover;
    }
    return { load: load, gen: gen, fromBattery: fromBattery, toBattery: toBattery, trip: trip, change: change };
  }

  function step(day, s, on, diesel) {
    if (s.over) return s;
    var p = preview(day, s, on, diesel);
    var next = JSON.parse(JSON.stringify(s));
    if (diesel && s.fuel > 0) next.fuel--;
    // A tripped grid disconnects everything, so the battery is not drained.
    next.battery = p.trip ? s.battery : s.battery - p.fromBattery + p.toBattery;
    next.morale = Math.max(0, Math.min(100, s.morale + p.change));
    var cuts = 0;
    DISTRICTS.forEach(function (d) {
      var dark = p.trip || !on[d.id];
      next.offRun[d.id] = dark ? (s.offRun[d.id] || 0) + 1 : 0;
      if (dark) cuts++;
    });
    if (!p.trip) next.served += p.load;
    next.log.push(p.trip ? 'trip' : cuts ? 'cut' : 'full');
    next.hour++;
    next.over = next.morale <= 0 || next.hour >= 24;
    return next;
  }

  function result(s) {
    var survived = s.hour >= 24 && s.morale > 0;
    return {
      survived: survived,
      hours: survived ? 24 : s.hour,
      morale: s.morale,
      score: s.served + s.morale * 10 + (survived ? 500 : 0),
      stars: !survived ? 0 : s.morale >= 65 ? 3 : s.morale >= 35 ? 2 : 1
    };
  }

  var api = { DISTRICTS: DISTRICTS, RULES: RULES, newState: newState, preview: preview, step: step, result: result };
  root.Power = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
