/* CONFERENCE SWAP: trade two schools' conferences from next season.
 * Writes the same team-map moves as the game's own conference invites
 * (rb_conference_move), so the game moves the schools and builds the
 * schedule itself. */
(function () {
  'use strict';
  var KEY = 'rb_conference_move';
  var screen = null, pick = { a: null, b: null, conf: null, page: 0 }, note = '';

  function master() { try { return window.RBC27.master(); } catch (e) { return null; } }
  function get(map, k) { return ds_map_find_value(map, k); }
  // Coach Mode college saves only: the game moves nobody in other modes.
  function ready() {
    var m = master();
    try {
      return !!(m && m.gmlco_mode && !m.rbHS && !m.gmlqb_mode && m.gmlconferences &&
        ds_exists(m.gmlteamlist, 2) && ds_list_size(m.gmlteamlist) > 0 && Number(m.gmlmyteam_id) >= 0);
    } catch (e) { return false; }
  }
  function conferences() {
    var m = master(), out = {};
    for (var i = 0; i < array_length(m.gmlconferences); i++) {
      var c = yyInst(m, m, m.gmlconferences[i]);
      out[Number(c.gmluid)] = { id: Number(c.gmluid), tla: String(c.gmltla), name: String(c.gmlname), tier: Number(c.gmltier) };
    }
    return out;
  }
  function moves(map) {
    try { var l = JSON.parse(String(get(map, KEY) || '[]')); return Array.isArray(l) ? l : []; } catch (e) { return []; }
  }
  function store(map, list) { ds_map_set(map, KEY, list.length ? JSON.stringify(list) : ''); }
  function schools() {
    var m = master(), out = [], confs = conferences(), special = window.RBC27RealignmentCore.SPECIAL;
    for (var i = 0; i < ds_list_size(m.gmlteamlist); i++) {
      var t = ds_list_find_value(m.gmlteamlist, i);
      if (!ds_exists(t, 1)) continue;
      var c = confs[Number(get(t, 'conference'))];
      // Independents and pro placeholder teams have no conference to trade.
      if (!c || !(c.tier > 0) || special.indexOf(c.id) >= 0) continue;
      out.push({ map: t, id: Number(get(t, 'uid')), name: String(get(t, 'name')), conf: c,
        pending: moves(t).find(function (v) { return !v.applied; }) || null,
        mine: Number(get(t, 'uid')) === Number(m.gmlmyteam_id) });
    }
    return out;
  }
  function save() {
    var m = master();
    try { gml_Script_s_savegame(m, m); return true; } catch (e) { console.warn('[Realign] save failed', e); return false; }
  }
  function swap(a, b) {
    if (!a || !b || a.conf.id === b.conf.id || a.conf.tier !== b.conf.tier || a.pending || b.pending) return false;
    var m = master(), season = (Number(m.gmlyear) || 1) + 1, tag = a.id + '-' + b.id + '-' + season;
    store(a.map, moves(a.map).concat([{ season: season, from: a.conf.id, to: b.conf.id, rivals: [], swap: tag }]));
    store(b.map, moves(b.map).concat([{ season: season, from: b.conf.id, to: a.conf.id, rivals: [], swap: tag }]));
    return save();
  }
  function cancel(tag) {
    schools().forEach(function (s) {
      var list = moves(s.map), kept = list.filter(function (v) { return v.applied || v.swap !== tag; });
      if (kept.length !== list.length) store(s.map, kept);
    });
    save();
  }

  // ---- season length ----
  // Stored on the first team in the save, so it is saved with the game.
  var LENGTH = 'rb_season_games', LENGTHS = [0, 10, 8];
  function keeper(m) {
    return m && ds_exists(m.gmlteamlist, 2) && ds_list_size(m.gmlteamlist) ? ds_list_find_value(m.gmlteamlist, 0) : null;
  }
  function length() {
    var t = keeper(master());
    return t && ds_map_exists(t, LENGTH) ? Number(ds_map_find_value(t, LENGTH)) || 0 : 0;
  }
  function setLength(n) {
    var t = keeper(master());
    if (!t) return false;
    ds_map_set(t, LENGTH, n);
    return save();
  }
  // Drop games until schools are down to the chosen number. Rivalry games and
  // conference games go last. No school is left more than one game short.
  function trim(m, games) {
    var t = keeper(m), n = t && ds_map_exists(t, LENGTH) ? Number(ds_map_find_value(t, LENGTH)) : 0;
    if (!(n > 0) || m.rbHS) return games;
    var count = {}, gone = new Set();
    games.forEach(function (g) { count[g.home] = (count[g.home] || 0) + 1; count[g.away] = (count[g.away] || 0) + 1; });
    var order = games.slice().sort(function (p, q) {
      function keep(g) { return (g.name ? 2 : 0) + (g.kind === 'conference' ? 1 : 0); }
      return keep(p) - keep(q) || q.week - p.week;
    });
    [n, n - 1].forEach(function (floor) {
      order.forEach(function (g) {
        var h = count[g.home], a = count[g.away];
        if (gone.has(g) || Math.max(h, a) <= n || Math.min(h, a) <= floor) return;
        gone.add(g); count[g.home]--; count[g.away]--;
      });
    });
    return games.filter(function (g) { return !gone.has(g); });
  }
  window.RBC27SeasonLength = { trim: trim, get: length, set: setLength };

  // ---- screen ----
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function choose(label, data, x, y, w, h, size) {
    var UI = window.RBC27UI;
    return '<button type="button" class="rbc-ui-btn" ' + data + ' style="' + UI.at(x, y, w, h) + ';font-size:' + UI.gp(size || 7) +
      ';overflow:hidden;white-space:nowrap">' + esc(label) + '</button>';
  }
  function draw() {
    var UI = window.RBC27UI, at = UI.at, all = schools(), h = UI.header('REALIGNMENT');
    var line = function (y, text, size) {
      return '<div style="' + at(20, y, 440, 12) + ';font-size:' + UI.gp(size || 8) + ';text-align:center">' + esc(text) + '</div>';
    };
    var describe = function (s) { return s ? s.name + ' (' + s.conf.tla + ')' : '?'; };
    var a = all.find(function (s) { return s.id === pick.a; }), b = all.find(function (s) { return s.id === pick.b; });
    if (a && b) {
      h += line(70, describe(a), 11) + line(92, 'TRADES PLACES WITH') + line(110, describe(b), 11) +
        line(140, 'STARTS NEXT SEASON') +
        choose('CONFIRM SWAP', 'data-act="confirm"', 170, 165, 140, 30, 9);
    } else if (pick.conf === null) {
      h += line(38, a ? 'PICK A CONFERENCE FOR ' + a.name.toUpperCase() + ' TO JOIN' : 'PICK THE FIRST SCHOOL\'S CONFERENCE');
      var seen = {}, list = [];
      all.forEach(function (s) {
        if (a && (s.conf.tier !== a.conf.tier || s.conf.id === a.conf.id)) return;
        if (!seen[s.conf.id]) { seen[s.conf.id] = 1; list.push(s.conf); }
      });
      list.sort(function (p, q) { return p.tier - q.tier || p.tla.localeCompare(q.tla); });
      var pages = Math.max(1, Math.ceil(list.length / 30));
      pick.page %= pages;
      list.slice(pick.page * 30, pick.page * 30 + 30).forEach(function (c, i) {
        h += choose(c.tla, 'data-conf="' + c.id + '"', 24 + (i % 6) * 73, 54 + Math.floor(i / 6) * 25, 68, 21);
      });
      if (pages > 1) h += choose('MORE', 'data-act="more"', 388, 200, 68, 22);
      // Swaps already waiting for the rollover.
      var tags = {};
      all.forEach(function (s) { if (s.pending && s.pending.swap) (tags[s.pending.swap] = tags[s.pending.swap] || []).push(s); });
      var waiting = Object.keys(tags);
      if (!a && waiting.length) {
        var t = waiting[0];
        h += '<div style="' + at(24, 206, 280, 12) + ';font-size:' + UI.gp(7) + '">WAITING: ' +
          esc(tags[t].map(function (s) { return s.name; }).join(' / ')) + (waiting.length > 1 ? ' +' + (waiting.length - 1) : '') +
          '</div>' + choose('UNDO', 'data-undo="' + esc(t) + '"', 310, 200, 64, 22);
      }
      if (note) h += line(182, note, 7);
      if (!a) {
        var len = length();
        h += choose('SEASON: ' + (len ? len + ' GAMES' : 'FULL'), 'data-act="length"', 180, 232, 140, 30, 8) +
          '<div style="' + at(326, 236, 148, 24) + ';font-size:' + UI.gp(6) + ';opacity:.75">APPLIES FROM NEXT SEASON</div>';
      }
    } else {
      var here = all.filter(function (s) { return s.conf.id === pick.conf; })
        .sort(function (p, q) { return p.name.localeCompare(q.name); });
      h += line(38, 'PICK A SCHOOL');
      var n = Math.max(1, Math.ceil(here.length / 20));
      pick.page %= n;
      here.slice(pick.page * 20, pick.page * 20 + 20).forEach(function (s, i) {
        h += choose((s.mine ? '★ ' : '') + s.name + (s.pending ? ' (MOVING)' : ''), 'data-school="' + s.id + '"' + (s.pending ? ' disabled' : ''),
          24 + (i % 4) * 109, 54 + Math.floor(i / 4) * 30, 104, 25, 6);
      });
      if (n > 1) h += choose('MORE', 'data-act="more"', 388, 206, 68, 22);
    }
    h += UI.icon('back', { label: 'Back', attrs: { 'data-act': 'back', style: at(5, 232, 32, 31) } });
    screen.querySelector('.rbc-ui-stage').innerHTML = h;
  }
  function close() {
    if (screen) screen.remove();
    screen = null;
    document.body.classList.remove('rbc-realign-open');
  }
  function open() {
    if (!window.RBC27UI || !window.RBC27RealignmentCore || screen || !ready()) return;
    pick = { a: null, b: null, conf: null, page: 0 }; note = '';
    screen = document.createElement('div');
    screen.id = 'rbc-realign';
    screen.className = 'rbc-ui-screen';
    screen.style.display = 'flex';
    screen.innerHTML = '<div class="rbc-ui-stage"></div>';
    document.body.appendChild(screen);
    document.body.classList.add('rbc-realign-open');
    screen.addEventListener('click', function (e) {
      var el = e.target.closest('button');
      if (!el) return;
      var d = el.dataset;
      note = '';
      if (d.conf) { pick.conf = Number(d.conf); pick.page = 0; }
      else if (d.school) {
        if (pick.a === null) pick.a = Number(d.school); else pick.b = Number(d.school);
        pick.conf = null; pick.page = 0;
      } else if (d.undo) { cancel(d.undo); note = 'SWAP CANCELLED'; }
      else if (d.act === 'more') pick.page++;
      else if (d.act === 'length') setLength(LENGTHS[(LENGTHS.indexOf(length()) + 1) % LENGTHS.length]);
      else if (d.act === 'confirm') {
        var all = schools();
        var ok = swap(all.find(function (s) { return s.id === pick.a; }), all.find(function (s) { return s.id === pick.b; }));
        pick = { a: null, b: null, conf: null, page: 0 };
        note = ok ? 'SWAP SAVED. IT STARTS NEXT SEASON.' : 'THAT SWAP COULD NOT BE SAVED';
      } else if (d.act === 'back') {
        if (pick.b !== null) pick.b = null;
        else if (pick.conf !== null) pick.conf = null;
        else if (pick.a !== null) pick.a = null;
        else { close(); return; }
        pick.page = 0;
      }
      draw();
    });
    draw();
  }

  // A button on the home screen, only when a college dynasty is loaded.
  setInterval(function () {
    var UI = window.RBC27UI, opt = document.querySelector('[data-act="options"].rbc-ui-btn');
    if (!UI || !opt) return;
    var old = opt.parentNode.querySelector('#rbc-realign-btn');
    if (!ready()) { if (old) old.remove(); return; }
    if (old) return;
    opt.insertAdjacentHTML('afterend', UI.button('REALIGN', { attrs: { id: 'rbc-realign-btn', style: UI.at(119, 232, 74, 30) } }));
    opt.parentNode.querySelector('#rbc-realign-btn').addEventListener('click', function (e) { e.stopPropagation(); open(); });
  }, 500);

  var css = document.createElement('style');
  css.textContent = '#rbc-realign.rbc-ui-screen{z-index:2147483647}body.rbc-realign-open #rbc-scorebug{visibility:hidden!important}';
  document.head.appendChild(css);
  window.RBC27Realign = { open: open, close: close, schools: schools, swap: swap, cancel: cancel };
})();
