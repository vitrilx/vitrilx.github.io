/* CFL MODE: the nine Canadian clubs in West and East divisions, an 18 week
 * season, division playoffs and the Grey Cup. Matches use Canadian rules on the
 * field: 110 yards, three downs, 12 a side and single points.
 * Saved in this browser under 'rbc27-cfl'. Rosters are made up. */
(function () {
  'use strict';
  var KEY = 'rbc27-cfl', BASE = 930000, WEEKS = 18, WEST = 5;
  function club(name, mascot, code, primary, secondary, helmet, pants) {
    return { name: name, mascot: mascot, code: code, primary: primary, secondary: secondary, helmet: helmet, pants: pants };
  }
  // West first (0-4), then East (5-8).
  var CLUBS = [
    club('BC', 'Lions', 'CBCL', 'f15a22', '101418', 'f15a22', 'ffffff'),
    club('Calgary', 'Stampeders', 'CCGY', 'c8102e', 'ffffff', 'c8102e', 'ffffff'),
    club('Edmonton', 'Elks', 'CEDM', '1f5b3a', 'f2b61f', '1f5b3a', 'f2b61f'),
    club('Saskatchewan', 'Roughriders', 'CSSK', '00694e', 'ffffff', '00694e', 'ffffff'),
    club('Winnipeg', 'Blue Bombers', 'CWPG', '17325c', 'b9975b', '17325c', 'b9975b'),
    club('Hamilton', 'Tiger-Cats', 'CHAM', '101418', 'ffb81c', '101418', 'ffb81c'),
    club('Toronto', 'Argonauts', 'CTOR', '14284b', '6cace4', '14284b', 'ffffff'),
    club('Ottawa', 'Redblacks', 'COTT', 'a6192e', '101418', '101418', '101418'),
    club('Montreal', 'Alouettes', 'CMTL', '7a1f35', '1d3c6e', '7a1f35', 'ffffff')
  ];
  var FIRST = 'Aaron Andre Brady Bryce Caleb Cam Darius Devin Eli Evan Grant Isaiah Jaden Jalen Jordan Josh Kyle Logan Malik Marcus Mason Micah Noah Quentin Reggie Trent Trey Tyler Xavier Zach'.split(' ');
  var LAST = 'Adams Banks Bell Brooks Carter Coleman Cruz Dawson Ellis Fields Foster Gaines Greer Hayes Holland Jennings Lambert Mayfield Mercer Monroe Nash Okafor Parrish Porter Reyes Rhodes Sampson Sutton Tate Vance Walker Whitfield Woods York'.split(' ');
  var state = null, screen = null, view = 'hub', busy = false, note = '', page = null;
  var slot = KEY, me = null, leave = null;
  // Coach Mode and each career player keep separate saves.
  function load(key) {
    slot = key; state = null;
    try { state = JSON.parse(localStorage.getItem(slot) || 'null'); } catch (e) {}
  }
  load(KEY);
  // Your career player takes over the starting spot at his position.
  function join(s, user) {
    var pos = { LB: 'OLB', CB: 'DB' }[me.pos] || me.pos, roster = s.teams[user];
    var spot = roster.filter(function (p) { return p.pos === pos; }).sort(function (a, b) { return b.ovr - a.ovr; })[0];
    if (!spot) throw Error('No roster spot for ' + me.pos);
    spot.name = me.name; spot.ovr = me.ovr; spot.age = me.age;
    s.rbDepthChart = { club: user, ids: [spot.id] };
    s.me = { id: spot.id, name: me.name, pos: me.pos, games: 0, stats: {} };
  }
  function tally(lines) {
    var line = lines && lines.get(state.me.id);
    state.me.games++;
    Object.keys(line || {}).forEach(function (k) { state.me.stats[k] = (state.me.stats[k] || 0) + line[k]; });
  }
  // A week you skip still counts: your player gets a line that fits his
  // position, his rating and how many points his club scored.
  function simLine(points) {
    var m = state.me, q = Math.max(0.6, Math.min(1.3, 1 + (m.ovr - 75) / 50));
    var roll = function (lo, hi) { return Math.round((lo + Math.random() * (hi - lo)) * q); };
    var tds = Math.floor(points / 7), some = function (share) {
      for (var i = 0, n = 0; i < tds; i++) if (Math.random() < share) n++;
      return n;
    };
    var pos = m.pos, line = {};
    if (pos === 'QB') {
      var att = 24 + rnd(15);
      line = { attempts: att, complete: Math.min(att, Math.round(att * Math.min(0.78, 0.52 * q + Math.random() * 0.16))),
        yards: roll(160, 300), touchdowns: some(0.7), int: Math.random() < 0.55 / q ? 1 + rnd(2) : 0 };
    } else if (pos === 'RB') line = { rush_yards: roll(30, 105), rush_touchdowns: some(0.3), yards: roll(0, 35) };
    else if (pos === 'WR' || pos === 'TE') {
      var catches = roll(2, pos === 'WR' ? 8 : 6);
      line = { complete: catches, yards: catches * (8 + rnd(8)), touchdowns: Math.min(catches, some(pos === 'WR' ? 0.3 : 0.2)) };
    } else if (pos !== 'K' && pos !== 'OL') line = { tackles: roll(pos === 'LB' ? 4 : 1, pos === 'LB' ? 10 : 6),
      sacks: Math.random() < (pos === 'DL' ? 0.4 : pos === 'LB' ? 0.25 : 0.05) * q ? 1 : 0,
      int: Math.random() < (pos === 'DB' || pos === 'S' ? 0.15 : 0.04) * q ? 1 : 0 };
    return line;
  }
  function statLine() {
    var m = state.me, s = m.stats, n = function (k) { return Math.round(s[k] || 0); };
    var parts = m.pos === 'QB' ? [n('complete') + '/' + n('attempts'), n('yards') + ' YDS', n('touchdowns') + ' TD', n('int') + ' INT']
      : m.pos === 'RB' ? [n('rush_yards') + ' RUSH YDS', n('rush_touchdowns') + ' TD', n('yards') + ' REC YDS']
      : m.pos === 'WR' || m.pos === 'TE' ? [n('complete') + ' CATCHES', n('yards') + ' YDS', n('touchdowns') + ' TD']
      : [n('tackles') + ' TKL', n('sacks') + ' SACKS', n('int') + ' INT'];
    if (m.pos === 'K' || m.pos === 'OL') parts = [];
    return [m.name.toUpperCase(), m.pos, m.games + ' GP'].concat(parts).join('  ');
  }

  function core() { return window.RBC27FranchiseCore; }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function save() {
    try { localStorage.setItem(slot, JSON.stringify(state)); return true; }
    catch (e) { note = 'COULD NOT SAVE: STORAGE IS FULL'; return false; }
  }

  // ---- league ----
  // Two full round robins of nine clubs: 18 weeks, 16 games and two byes each.
  function schedule() {
    var ring = [0, 1, 2, 3, 4, 5, 6, 7, 8].sort(function () { return Math.random() - 0.5; }), first = [];
    ring.push(-1);
    for (var r = 0; r < 9; r++) {
      var games = [];
      for (var i = 0; i < 5; i++) {
        var a = ring[i], b = ring[9 - i], flip = (r + i) % 2;
        if (a >= 0 && b >= 0) games.push({ home: flip ? b : a, away: flip ? a : b, h: null, a: null });
      }
      first.push(games);
      ring.splice(1, 0, ring.pop());
    }
    return first.concat(first.map(function (week) {
      return week.map(function (g) { return { home: g.away, away: g.home, h: null, a: null }; });
    }));
  }
  function division(id) { return id < WEST ? 0 : 1; }
  function standing(d) { return table().filter(function (r) { return division(r.id) === d; }); }
  async function create(user) {
    var C = core();
    await C.ensureRosters();
    // The franchise core supplies player ratings and lineups; only its first
    // eight roster slots are used, with new names and spring-league ratings.
    var s = C.create(user, 'Coach', Date.now() >>> 0);
    var used = {};
    s.teams = s.teams.map(function (roster, id) {
      if (id > 8) return [];
      return roster.map(function (p) {
        var first, last;
        do { first = FIRST[rnd(FIRST.length)]; last = LAST[rnd(LAST.length)]; } while (used[first + last] && Object.keys(used).length < 900);
        used[first + last] = 1;
        var q = Object.assign({}, p, { name: first + ' ' + last, ovr: Math.max(55, Math.min(86, p.ovr - 8 + rnd(5) - 2)), years: 9 });
        delete q.last; delete q.nflPotential;
        return q;
      });
    });
    s.market = []; s.weeks = schedule(); s.week = 1; s.year = 1; s.champs = [];
    if (me) join(s, user);
    state = s;
    return save();
  }
  function table() {
    var rows = CLUBS.map(function (_, id) { return { id: id, w: 0, l: 0, t: 0, pf: 0, pa: 0 }; });
    state.weeks.slice(0, WEEKS).forEach(function (games) {
      games.forEach(function (g) {
        if (g.h === null) return;
        [[g.home, g.h, g.a], [g.away, g.a, g.h]].forEach(function (x) {
          var r = rows[x[0]];
          r.pf += x[1]; r.pa += x[2];
          r[x[1] > x[2] ? 'w' : x[1] < x[2] ? 'l' : 't']++;
        });
      });
    });
    return rows.sort(function (p, q) { return (q.w * 2 + q.t) - (p.w * 2 + p.t) || (q.pf - q.pa) - (p.pf - p.pa) || q.pf - p.pf; });
  }
  function myGame() {
    var games = state.weeks[state.week - 1];
    return games && games.find(function (g) { return g.home === state.user || g.away === state.user; }) || null;
  }
  function simulate(g) {
    var C = core(), h = C.teamRatings(state, g.home), a = C.teamRatings(state, g.away);
    function points(off, def) { return Math.max(0, Math.round(19 + (off - def) * 3 + (Math.random() - 0.5) * 24)); }
    g.h = points(h[0], a[1]) + 2; g.a = points(a[0], h[1]);
    if (g.h === g.a) g[rnd(2) ? 'h' : 'a'] += 2;   // overtime: no ties
  }
  // Finish the week: play out the rest, then set up what comes next.
  function advance(score) {
    var games = state.weeks[state.week - 1], mine = myGame(), playoffs = state.week > WEEKS;
    games.forEach(function (g) {
      if (g === mine && score) { g.a = score[0]; g.h = score[1]; } else simulate(g);
      if (playoffs && g.h === g.a) g[rnd(2) ? 'h' : 'a'] += 3;
    });
    if (!score && mine && state.me) tally(new Map([[state.me.id, simLine(mine.home === state.user ? mine.h : mine.a)]]));
    var won = function (g) { return g.h > g.a ? g.home : g.away; };
    var game = function (home, away) { return { home: home, away: away, h: null, a: null }; };
    if (state.week === WEEKS) {
      // Division semifinals: second hosts third.
      state.seeds = [0, 1].map(function (d) { return standing(d).slice(0, 3).map(function (r) { return r.id; }); });
      state.weeks.push(state.seeds.map(function (s) { return game(s[1], s[2]); }));
    } else if (state.week === WEEKS + 1) {
      state.weeks.push(state.seeds.map(function (s, d) { return game(s[0], won(games[d])); }));
    } else if (state.week === WEEKS + 2) {
      state.weeks.push([game(won(games[0]), won(games[1]))]);
    } else if (state.week === WEEKS + 3) {
      state.champs.push({ year: state.year, team: won(games[0]) });
      state.phase = 'over';
      save();
      return;
    }
    state.week++;
    save();
  }
  function newSeason() {
    state.teams.forEach(function (roster) {
      roster.forEach(function (p) { p.age++; p.ovr = Math.max(55, Math.min(90, p.ovr + rnd(5) - 2)); });
    });
    state.year++; state.week = 1; state.phase = 'season'; state.weeks = schedule();
    save();
  }
  function play() {
    var match = window.RBC27FranchiseMatch;
    if (busy || !match || !myGame()) return;
    busy = true; note = '';
    if (screen) screen.style.display = 'none';
    // The match wants GameMaker colour order (blue, green, red).
    var bgr = function (h) { return h.slice(4) + h.slice(2, 4) + h.slice(0, 2); };
    var clubs = CLUBS.map(function (c) {
      return Object.assign({}, c, { primary: bgr(c.primary), secondary: bgr(c.secondary), helmet: bgr(c.helmet), pants: bgr(c.pants) });
    });
    // The home screen sits over the game; put it away for the match.
    if (window.RBC27Home) window.RBC27Home.close();
    var options = { ufl: true, cfl: true };
    if (state.me && me) {
      options.career = { id: state.me.id, fields: me.fields };
      window.RBC27LeaguePos = me.pos;   // you control only your position
    }
    match.play(state, clubs, function (score, error, lines) {
      busy = false; window.RBC27LeaguePos = null;
      if (score) {
        if (state.me) tally(lines);
        advance(score);
        note = 'FINAL SCORE SAVED';
      } else note = String(error || 'MATCH NOT PLAYED').toUpperCase();
      if (window.RBC27Home) window.RBC27Home.open();
      if (screen) { screen.style.display = 'flex'; view = 'hub'; draw(); }
    }, options);
  }

  // ---- screen ----
  // Laid out like the NFL franchise hub: club colour, stars by the title,
  // the week timeline, framed standings and a row of buttons along the bottom.
  var logos = {};
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function identity(id) {
    var c = CLUBS[id];
    return { uid: BASE + id, name: c.name, mascot: c.mascot, primary: '#' + c.primary, secondary: '#' + c.secondary };
  }
  function logo(id, x, y, w, h) {
    var art = window.RBC27HighSchoolFields, url = logos[id];
    if (!url && art) url = logos[id] = art.menuLogoUrl(identity(id));
    return url ? '<img alt="" src="' + url + '" style="' + window.RBC27UI.at(x, y, w, h) + ';object-fit:contain;image-rendering:pixelated">' : '';
  }
  function text(x, y, w, s, size, extra) {
    var UI = window.RBC27UI;
    return '<div style="' + UI.at(x, y, w, 12) + ';font-size:' + UI.gp(size || 8) + ';white-space:nowrap;overflow:hidden;' + (extra || '') + '">' + esc(s) + '</div>';
  }
  var mid = 'text-align:center';
  function frame(title, x, y, w, h) {
    var UI = window.RBC27UI;
    return '<div class="rbc-ui-frame" style="' + UI.at(x, y, w, h) + '"><div class="rbc-ui-ft"><span style="font-size:' + UI.gp(7) + '">' + esc(title) + '</span></div></div>';
  }
  function box(label, x, y, w, h, left) {
    var UI = window.RBC27UI;
    return '<div class="rbc-ui-frame" style="' + UI.at(x, y, w, h) + ';filter:drop-shadow(0 ' + UI.gp(2) + ' 0 #606060)"></div>' +
      '<div style="' + UI.at(x, y - 4, w, 9) + ';display:flex;justify-content:' + (left ? 'flex-start;padding-left:' + UI.gp(8) : 'center') + ';white-space:nowrap">' +
      '<span style="background:var(--rbc-ui-fill,#0b3069);padding:0 ' + UI.gp(3) + '">' + esc(label) + '</span></div>';
  }
  function btn(label, act, x, y, w, h, size) {
    var UI = window.RBC27UI;
    return UI.button(label, { attrs: { 'data-act': act, style: UI.at(x, y, w, h) + ';font-size:' + UI.gp(size || 8) } });
  }
  function stars(x, y, w, n, side) {
    var UI = window.RBC27UI, full = Math.floor(n / 2), h = '';
    for (var i = 0; i < full; i++) h += '<b>★</b>';
    if (n % 2) h += '<b class="h">★</b>';
    return '<div style="' + UI.at(x, y, w, 12) + ';' + mid + '"><span class="rbc-ui-stars ' + side + '">' + h + '</span></div>';
  }
  function title(word) {
    var UI = window.RBC27UI;
    var d = UI.gp(1), n = UI.gp(-1), edge = 'text-shadow:' + d + ' 0 #101010,' + n + ' 0 #101010,0 ' + d + ' #101010,0 ' + n + ' #101010';
    var row = function (x, colors) {
      return colors.map(function (col, i) {
        return '<div style="' + UI.at(x + i * 18, 4, 18, 22) + ';font-size:' + UI.gp(23) + ';line-height:1;color:' + col + ';text-align:center;' + edge + '">★</div>';
      }).join('');
    };
    return UI.header(word) + row(112, ['#c8102e', '#ffffff', '#5b74c9']) + row(314, ['#5b74c9', '#ffffff', '#c8102e']);
  }
  function pill(x, w, label) {
    var UI = window.RBC27UI;
    return '<div class="rbc-ui-panel rbc-ui-pill" style="' + UI.at(x, 8, w, 16) + ';min-width:0">' + esc(label) + '</div>';
  }
  var full = function (id) { return CLUBS[id].name + ' ' + CLUBS[id].mascot; };
  function record(id) {
    var r = table().find(function (q) { return q.id === id; });
    return r.w + '-' + r.l + (r.t ? '-' + r.t : '');
  }
  function lum(hex) { var n = parseInt(hex, 16); return (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; }
  // Secondary colour, unless white text or the white markers would vanish on it.
  function accent() { var c = CLUBS[state.user].secondary; return lum(c) > 0.85 ? '#969aa2' : '#' + c; }
  function weekName(n) { return n === WEEKS + 1 ? 'SEMIFINAL' : n === WEEKS + 2 ? 'DIV. FINAL' : n >= WEEKS + 3 ? 'GREY CUP' : 'WEEK ' + n; }
  // Previous, current and next week on the grey schedule band.
  function timeline() {
    var UI = window.RBC27UI, band = accent();
    var h = '<div style="' + UI.at(0, 36, 480, 72) + ';background:' + band + ';box-shadow:0 0 0 100vmax ' + band + ';clip-path:inset(0 -100vmax)"></div>';
    var shade = 'text-shadow:' + UI.gp(.8) + ' ' + UI.gp(.8) + ' 0 #222';
    var weeks = [state.week - 1, state.week, state.week + 1];
    if (state.phase === 'over') weeks = [state.week - 1, state.week];
    var from = state.week > 1 ? 48 : 240, to = state.phase === 'over' || state.week >= WEEKS + 3 ? 240 : 480;
    h += '<div style="' + UI.at(from, 86, to - from, 2) + ';background:#fff;box-shadow:0 ' + UI.gp(2) + ' 0 #444"></div>';
    weeks.forEach(function (n, i) {
      var x = 48 + i * 192, games = state.weeks[n - 1];
      var g = games && games.find(function (q) { return q.home === state.user || q.away === state.user; });
      if (n < 1 || (n > WEEKS + 3)) return;
      var line = !g ? (n <= WEEKS ? 'BYE WEEK' : games ? 'NOT PLAYING' : 'TO BE DECIDED') : '';
      if (g) {
        var home = g.home === state.user;
        line = (home ? 'vs ' : 'at ') + CLUBS[home ? g.away : g.home].name.toUpperCase();
        if (g.h !== null) {
          var us = home ? g.h : g.a, them = home ? g.a : g.h;
          h += text(x - 60, 96, 120, (us > them ? 'W ' : us < them ? 'L ' : 'T ') + us + '-' + them, 7, mid + ';' + shade);
        }
      }
      h += text(x - 90, 46, 180, weekName(n), 8, mid + ';' + shade) + text(x - 95, 63, 190, line, 7, mid + ';' + shade) +
        '<div style="' + UI.at(x - 12, 81, 24, 12) + ';background:' + (n === state.week && state.phase !== 'over' ? '#ffda64' : '#fff') +
        ';border-radius:50%;box-shadow:0 ' + UI.gp(2) + ' 0 #444"></div>';
    });
    return h;
  }
  function hub() {
    var UI = window.RBC27UI, game = myGame(), over = state.phase === 'over', gold = '#ffda64';
    var h = title('CFL') + pill(8, 52, record(state.user)) + pill(420, 52, 'Y' + state.year) + timeline();
    if (over) h += text(20, 99, 440, 'CHAMPIONS · ' + full(state.champs[state.champs.length - 1].team), 8, mid + ';color:' + gold);
    else if (state.week > WEEKS) h += text(20, 96, 440, game ? (state.week > WEEKS + 2 ? 'THE GREY CUP' : 'PLAYOFFS') : 'NOT PLAYING THIS WEEK', 8, mid + ';color:' + gold);
    // Standings by division. Tap the box for the other one.
    var d = page === null ? division(state.user) : page;
    var rank = standing(division(state.user)).findIndex(function (r) { return r.id === state.user; });
    h += box(d ? 'EAST' : 'WEST', 24, 128, 208, 80, 40) +
      '<div style="' + UI.at(166, 124, 60, 9) + ';background:var(--rbc-ui-fill,#0b3069)"></div>' +
      text(168, 124, 16, 'W', 8, mid) + text(188, 124, 16, 'L', 8, mid) + text(208, 124, 16, 'T', 8, mid);
    standing(d).forEach(function (r, i) {
      var y = 138 + i * 13.5, color = r.id === state.user ? 'color:' + gold : '';
      h += logo(r.id, 26, y - 2, 14, 11) + text(42, y, 122, CLUBS[r.id].name.toUpperCase(), 8, color) +
        text(168, y, 16, String(r.w), 8, mid + ';' + color) + text(188, y, 16, String(r.l), 8, mid + ';' + color) +
        text(208, y, 16, String(r.t), 8, mid + ';' + color);
    });
    h += '<div data-act="page" style="' + UI.at(24, 128, 208, 80) + ';cursor:pointer"></div>';
    // Season meter, where the franchise shows its fans bar.
    var done = over ? WEEKS + 3 : state.week - 1;
    h += box(over ? 'SEASON OVER' : weekName(state.week), 248, 128, 208, 32) +
      '<div style="' + UI.at(256, 136, 192, 17) + ';background:#000"></div>' +
      '<div style="' + UI.at(258, 138, Math.round(188 * done / (WEEKS + 3)), 13) + ';background:' + accent() + '"></div>';
    var rating = core().teamRatings(state, state.user);
    var place = ['1ST', '2ND', '3RD', '4TH', '5TH'][rank];
    h += box('PLACE', 248, 176, 64, 32) + text(248, 188, 64, place, 8, mid) +
      box('OFFENSE', 320, 176, 64, 32) + stars(320, 187, 64, rating[0], 'o') +
      box('DEFENSE', 392, 176, 64, 32) + stars(392, 187, 64, rating[1], 'd');
    var mine = state.me && (!note || note === 'FINAL SCORE SAVED');
    if (note && !mine && !over && state.week <= WEEKS) h += text(100, 214, 280, note, 7, mid);
    if (mine) h += text(20, 216, 440, statLine(), 7, mid + ';color:' + gold);
    // Bottom row.
    h += btn('NEW', 'reset', 50, 233, 39, 30, 7) + btn('SCORES', 'scores', 99, 233, 86, 30) +
      btn('ROSTER', 'roster', 195, 233, 86, 30);
    if (over) h += btn('NEW SEASON ▶', 'season', 339, 233, 134, 30);
    else if (game) h += btn('SIM WEEK', 'sim', 291, 233, 86, 30) + btn('PLAY ▶', 'play', 387, 233, 86, 30);
    else h += btn('SIM WEEK ▶', 'sim', 371, 233, 102, 30);
    return h;
  }
  function scores() {
    var over = state.phase === 'over';
    var last = state.weeks.slice(0, over ? state.week : state.week - 1).pop();
    var next = over ? null : state.weeks[state.week - 1];
    var h = title('SCORES');
    [[last, 'LAST RESULTS', 44], [next, 'THIS WEEK', 136]].forEach(function (part) {
      if (!part[0]) return;
      h += box(part[1], 80, part[2], 320, 80);
      part[0].forEach(function (g, i) {
        var y = part[2] + 9 + i * 14, a = CLUBS[g.away].name.toUpperCase(), b = CLUBS[g.home].name.toUpperCase();
        var color = g.home === state.user || g.away === state.user ? ';color:#ffda64' : '';
        h += text(104, y, 112, a, 8, 'text-align:right' + color) + text(304, y, 112, b, 8, color.slice(1)) +
          text(216, y, 88, g.h === null ? 'at' : g.a + ' - ' + g.h, 8, mid + color);
      });
    });
    return h;
  }
  function picker() {
    var UI = window.RBC27UI, h = title('CFL') + text(40, 36, 400, 'PICK YOUR TEAM', 9, mid);
    CLUBS.forEach(function (c, i) {
      var x = 8 + (i % 5) * 94, y = 54 + Math.floor(i / 5) * 84;
      h += UI.button(logo(i, 18, 6, 52, 34).replace('<img ', '<img class="cfl-mark" ') +
        '<span>' + esc(c.name.toUpperCase()) + '</span><span style="font-size:' + UI.gp(6) + '">' + esc(c.mascot.toUpperCase()) + '</span>',
        { cls: 'rbc-ui-tile cfl-tile', attrs: { 'data-act': 'team' + i, style: UI.at(x, y, 88, 72) + ';--rbc-ui-fill:#' + c.primary + ';font-size:' + UI.gp(6) } });
    });
    if (note) h += text(40, 224, 400, note, 7, mid);
    return h;
  }
  function roster() {
    var h = title('ROSTER') + pill(8, 100, CLUBS[state.user].mascot.toUpperCase()) +
      frame('OFFENSE', 8, 42, 228, 182) + frame('DEFENSE & KICKING', 244, 42, 228, 182);
    var list = core().lineup(state, state.user);
    [list.slice(0, 11), list.slice(11)].forEach(function (side, col) {
      side.forEach(function (p, i) {
        var x = 16 + col * 236, y = 52 + i * (col ? 13 : 15);
        h += text(x, y, 34, p.pos, 7, 'color:#ffda64') + text(x + 34, y, 140, p.name, 7) + text(x + 186, y, 28, String(Math.round(p.ovr)), 7, mid);
      });
    });
    return h;
  }
  function draw() {
    var UI = window.RBC27UI, at = UI.at, color = state ? '#' + CLUBS[state.user].primary : null;
    var back = UI.icon('back', { label: 'Back', attrs: { 'data-act': 'back', style: at(8, 233, 32, 30) } });
    if (color) screen.style.setProperty('--rbc-ui-fill', color);
    else screen.style.removeProperty('--rbc-ui-fill');
    screen.querySelector('.rbc-ui-stage').innerHTML = (!state ? picker() : view === 'roster' ? roster() : view === 'scores' ? scores() : hub()) + back;
  }
  function close() {
    if (screen) screen.remove();
    screen = null;
    document.body.classList.remove('rbc-cfl-open');
    var done = leave; leave = null; me = null;
    // A finished match leaves the game in an empty room; reload to the menu.
    if (window.__rbcCflPlayed) location.reload();
    else if (done) done();
  }
  function click(e) {
    var el = e.target.closest('[data-act]');
    if (!el || busy) return;
    var a = el.getAttribute('data-act');
    note = '';
    if (a.indexOf('team') === 0) {
      busy = true; note = 'BUILDING THE LEAGUE...'; draw();
      create(Number(a.slice(4))).catch(function (err) { console.warn('[CFL]', err); note = 'COULD NOT BUILD THE LEAGUE'; })
        .then(function () { busy = false; view = 'hub'; if (note === 'BUILDING THE LEAGUE...') note = ''; if (screen) draw(); });
      return;
    }
    if (a === 'back') { if (view !== 'hub') view = 'hub'; else return close(); }
    else if (a === 'roster') view = 'roster';
    else if (a === 'scores') view = 'scores';
    else if (a === 'page') page = (page === null ? division(state.user) : page) ? 0 : 1;
    else if (a === 'sim') advance();
    else if (a === 'season') newSeason();
    else if (a === 'play') { window.__rbcCflPlayed = true; return play(); }
    else if (a === 'reset') {
      if (el.dataset.sure) { state = null; try { localStorage.removeItem(slot); } catch (e2) {} }
      else { el.dataset.sure = '1'; el.textContent = 'SURE?'; return; }
    }
    draw();
  }
  // open() is Coach Mode; open(player, onLeave) is your career player.
  async function open(player, onLeave) {
    if (!window.RBC27UI || !core() || screen) return;
    me = player || null; leave = onLeave || null; note = ''; page = null;
    load(me ? KEY + '-career:' + me.name : KEY);
    // A save for another position (same name, new career) starts over.
    if (me && state && state.me && state.me.pos !== me.pos) state = null;
    screen = document.createElement('div');
    screen.id = 'rbc-cfl';
    screen.className = 'rbc-ui-screen';
    screen.style.display = 'flex';
    screen.innerHTML = '<div class="rbc-ui-stage"></div>';
    document.body.appendChild(screen);
    document.body.classList.add('rbc-cfl-open');
    screen.addEventListener('click', click);
    view = 'hub';
    if (state) await core().ensureRosters().catch(function () {});
    if (window.RBC27HighSchoolFields) await window.RBC27HighSchoolFields.menuReady().catch(function () {});
    if (screen) draw();
  }

  setInterval(function () {
    var UI = window.RBC27UI, opt = document.querySelector('[data-act="options"].rbc-ui-btn');
    if (!UI || !opt || opt.parentNode.querySelector('#rbc-cfl-btn')) return;
    opt.insertAdjacentHTML('afterend', UI.button('CFL', { attrs: { id: 'rbc-cfl-btn', style: UI.at(283, 248, 35, 14) } }));
    opt.parentNode.querySelector('#rbc-cfl-btn').addEventListener('click', function (e) { e.stopPropagation(); open(); });
  }, 500);

  var css = document.createElement('style');
  css.textContent = '#rbc-cfl.rbc-ui-screen{z-index:2147483647}body.rbc-cfl-open #rbc-cfl-btn{visibility:hidden}' +
    '#rbc-cfl .rbc-ui-stage .cfl-tile{justify-content:flex-end;padding-bottom:calc(var(--rbc-gp)*5)}#rbc-cfl .cfl-mark{pointer-events:none}';
  document.head.appendChild(css);

  // The field loader paints each CFL home field with the club's colours.
  window.RBC27CFL = {
    open: open,
    career: open,
    team: function (uid) {
      var c = CLUBS[Number(uid) - BASE];
      return c ? { uid: Number(uid), name: c.name, mascot: c.mascot, primary: '#' + c.primary, secondary: '#' + c.secondary } : null;
    },
    state: function () { return state; }
  };
})();

/* CFL before the snap: receiver motion (the waggle) and the 20-second play clock. */
(function (root) {
  'use strict';
  var CONTROLLER = 0x69, PLAYER = 0x6c, BALL = 0x6f, POPUP = 0x4f;
  var LIMIT = 20, BACK = 60, STEP = 0.55;
  var movers = null, used = 0, last = 0, box = null;

  function list(obj) {
    var out = [], all = root.GetWithArray(root.YYASSET_REF(obj));
    for (var k in all) if (Object.prototype.hasOwnProperty.call(all, k) && all[k]) out.push(all[k]);
    return out;
  }
  // Your offense lined up and waiting to snap.
  function preSnap() {
    try {
      if (root.RBCF !== true || typeof root.GetWithArray !== 'function') return null;
      var c = list(CONTROLLER)[0];
      if (!c || Number(c.gmlstate) !== 2 || Number(c.gmlkicking) !== 0) return null;
      if ([1, 2, 3, 4, 6].indexOf(Number(c.gmldown)) < 0) return null;
      if (root.RBDefense && root.RBDefense.opponent(c)) return null;
      var ball = list(BALL)[0];
      if (!ball || Number(ball.gmlstate) !== 0) return null;
      // Wait until the offense has actually lined up (not still in kickoff order).
      if (!list(PLAYER).some(function (p) { return p.gmloffense && Number(p.gmlposition) === 4; })) return null;
      return c;
    } catch (_) { return null; }
  }
  function shown(id) {
    var el = root.document.getElementById(id);
    return !!(el && el.offsetParent !== null);
  }
  // The clock waits while a question, the playbook or another tab is up.
  function held() { return root.document.hidden || list(POPUP).length > 0 || shown('rbc-playbook'); }

  function startMotion(c) {
    var wide = list(PLAYER).filter(function (p) { return p.gmloffense && Number(p.gmlposition) === 4; });
    movers = wide.map(function (p) {
      var home = Number(p.x), from = home - BACK * Number(p.gmlfacing), anim = p.gmlanim;
      p.x = from;
      try { root.gml_Script_s_set_anim(p, c, 2); } catch (_) {}
      return { p: p, c: c, home: home, at: from, anim: anim };
    });
  }
  function stepMotion(frames) {
    movers.forEach(function (m) {
      if (m.done) return;
      var dir = Number(m.p.gmlfacing);
      m.at += STEP * frames * dir;
      if ((m.at - m.home) * dir >= 0) {
        m.at = m.home;
        m.done = true;
        try { root.gml_Script_s_set_anim(m.p, m.c, m.anim); } catch (_) {}
      }
      m.p.x = m.at;
    });
  }
  // The one-yard neutral zone: nobody on defense lines up closer than that.
  function neutralZone(c) {
    var ball = Number(c.gmlx_scrim);
    list(0x6d).forEach(function (p) {
      if (!p.gmloffense && Math.abs(Number(p.x) - ball) <= 24) p.x = ball - 34 * Number(p.gmlfacing);
    });
  }
  function clock(seconds) {
    if (seconds === null) { if (box) box.style.display = 'none'; return; }
    if (!box) {
      box = root.document.createElement('div');
      box.id = 'rbc-playclock';
      box.style.cssText = 'position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:9000;' +
        'padding:4px 12px;border-radius:6px;background:rgba(0,0,0,.72);color:#fff;' +
        'font:14px RBCOperator8,monospace;pointer-events:none';
      root.document.body.appendChild(box);
    }
    box.style.display = '';
    box.style.color = seconds <= 5 ? '#ff6a5c' : '#fff';
    box.textContent = 'PLAY CLOCK ' + seconds;
  }
  function delayOfGame(c) {
    var half = root.rbHF ? root.rbHF() : 55;
    var from = Number(c.gmlscrimmage), to = Math.max(-half + 1, from - 5);
    c.gmlscrimmage = to;
    c.gmlyards = Number(c.gmlyards) + (from - to);
    if (root.RBC27Home && root.RBC27Home.toast) root.RBC27Home.toast('DELAY OF GAME: 5 YARDS');
    try { root.gml_Script_s_set_up_play(c, c, false); } catch (error) { console.error(error); }
  }
  function tick(now) {
    var dt = last ? Math.min(100, now - last) : 0;
    last = now;
    var c = preSnap();
    if (!c) {
      // Snapped or left the field: the next line-up starts fresh.
      var ball = root.RBCF === true && typeof root.GetWithArray === 'function' ? list(BALL)[0] : null;
      if (!ball || Number(ball.gmlstate) !== 0) { movers = null; used = 0; }
      clock(null);
    } else if (!held()) {
      neutralZone(c);
      if (!movers || !movers.length || !movers.every(function (m) { return Math.abs(Number(m.p.x) - m.at) < 0.01; })) startMotion(c);
      stepMotion(dt / 16.7);
      used += dt / 1000;
      if (used >= LIMIT) { used = 0; movers = null; delayOfGame(c); }
      clock(Math.max(0, Math.ceil(LIMIT - used)));
    }
    root.requestAnimationFrame(tick);
  }
  root.requestAnimationFrame(tick);
})(window);
