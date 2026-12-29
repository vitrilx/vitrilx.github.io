/* Play calling and play editor.
 * Before a snap on offense a PLAY button lets you pick the routes your two
 * receivers, tight end and running back run, or draw up your own. AUTO leaves
 * the game's own random routes alone. Nothing changes unless a play is picked.
 */
(function (root) {
  'use strict';
  if (!root || root.RBC27Playbook) return;
  var KEY = 'rbc27-playbook';
  var PATH = 0x05000000, PLAYERS = 0x6c, CONTROLLER = 0x69;

  // name: [engine route name, path asset]
  var ROUTES = {
    flat: ['route_flat', 0x00], slant: ['route_slant', 0x01], hitch: ['route_hitch', 0x17],
    curl: ['route_curl', 0x03], comeback: ['route_comeback', 0x04], out: ['route_out2', 0x06],
    dig: ['route_dig2', 0x09], post: ['route_post', 0x0b], corner: ['route_corner', 0x0c],
    go: ['route_streak', 0x0d],
    swing: ['route_fb_flat2', 0x14], check: ['route_fb_2', 0x0f], angle: ['route_fb_3', 0x10],
    arrow: ['route_fb_4', 0x11], wheel: ['route_fb_1', 0x0e], side: ['route_fb_flat', 0x13]
  };
  var LABEL = { flat: 'FLAT', slant: 'SLANT', hitch: 'HITCH', curl: 'CURL', comeback: 'COMEBACK', out: 'OUT', dig: 'DIG',
    post: 'POST', corner: 'CORNER', go: 'GO', swing: 'SWING', check: 'CHECK DOWN', angle: 'ANGLE', arrow: 'ARROW',
    wheel: 'OUT AND UP', side: 'FLAT' };
  var WIDE = ['slant', 'hitch', 'curl', 'comeback', 'out', 'dig', 'post', 'corner', 'go'];
  var BACK = ['side', 'swing', 'check', 'angle', 'arrow', 'wheel'];
  var SPOTS = [
    { id: 'wr1', label: 'TOP WR', list: WIDE }, { id: 'wr2', label: 'BOTTOM WR', list: WIDE },
    { id: 'slot', label: 'SLOT WR', list: WIDE }, { id: 'te', label: 'TIGHT END', list: WIDE }, { id: 'rb', label: 'RUNNING BACK', list: BACK }
  ];
  var PRESETS = {
    SLANTS: { wr1: 'slant', wr2: 'slant', slot: 'hitch', te: 'hitch', rb: 'side' },
    VERTICALS: { wr1: 'go', wr2: 'go', slot: 'go', te: 'post', rb: 'check' },
    CURLS: { wr1: 'curl', wr2: 'curl', slot: 'out', te: 'hitch', rb: 'swing' },
    OUTS: { wr1: 'out', wr2: 'out', slot: 'slant', te: 'dig', rb: 'angle' },
    'DEEP SHOT': { wr1: 'post', wr2: 'corner', slot: 'dig', te: 'dig', rb: 'side' },
    QUICK: { wr1: 'hitch', wr2: 'hitch', slot: 'slant', te: 'out', rb: 'arrow' }
  };
  var CUSTOM = ['MY PLAY 1', 'MY PLAY 2', 'MY PLAY 3'];

  function load() {
    var s = null;
    try { s = JSON.parse(root.localStorage.getItem(KEY)); } catch (_) {}
    s = s && typeof s === 'object' ? s : {};
    s.custom = s.custom || {};
    CUSTOM.forEach(function (name) {
      var play = s.custom[name] = s.custom[name] || { wr1: 'slant', wr2: 'go', slot: 'out', te: 'curl', rb: 'swing' };
      SPOTS.forEach(function (spot) { if (spot.list.indexOf(play[spot.id]) < 0) play[spot.id] = spot.list[0]; });
    });
    if (!PRESETS[s.call] && !s.custom[s.call]) s.call = 'AUTO';
    return s;
  }
  var state = load();
  function save() { try { root.localStorage.setItem(KEY, JSON.stringify(state)); } catch (_) {} }
  function playOf(name) { return PRESETS[name] || state.custom[name] || null; }

  function list(obj) {
    var out = [], all = root.GetWithArray(root.YYASSET_REF(obj));
    for (var k in all) if (Object.prototype.hasOwnProperty.call(all, k) && all[k]) out.push(all[k]);
    return out;
  }
  // The controller and ball while the player's offense is waiting to snap.
  function preSnap() {
    try {
      if (typeof root.GetWithArray !== 'function' || !root.global || !root.global.gmlmaster_ball) return null;
      if (root.RBC27 && root.RBC27.online && root.RBC27.online()) return null;
      var c = list(CONTROLLER)[0];
      if (!c || Number(c.gmlstate) !== 2 || Number(c.gmlkicking) !== 0) return null;
      if ([1, 2, 3, 4, 6].indexOf(Number(c.gmldown)) < 0) return null;
      if (root.RBDefense && root.RBDefense.opponent(c)) return null;
      var ball = list(0x6f)[0];
      if (!ball || Number(ball.gmlstate) !== 0) return null;
      return c;
    } catch (_) { return null; }
  }

  // A third receiver shares a side with one of the others: he is the slot.
  function spotOf(p, players) {
    var pos = Number(p.gmlposition);
    if (pos === 4) {
      var top = Number(p.y) < 300;
      var mates = players.filter(function (q) { return Number(q.gmlposition) === 4 && (Number(q.y) < 300) === top; });
      // The slot is the one lined up nearer the middle of the field.
      var inner = mates.some(function (q) { return q !== p && Math.abs(Number(q.y) - 300) > Math.abs(Number(p.y) - 300); });
      return inner ? 'slot' : top ? 'wr1' : 'wr2';
    }
    if (pos === 3) return p.gmlte_blocking ? null : 'te';
    if (pos === 2) return 'rb';
    return null;
  }
  function makePath(route, facing) {
    var path = root.path_duplicate(root.YYASSET_REF(PATH + ROUTES[route][1]));
    // Same left/right flip the game applies to its own routes.
    if (Number(facing) === -1) {
      root.path_mirror(path);
      root.path_shift(path, -root.path_get_x(path, 0), 0);
    }
    return path;
  }
  var changed = [];
  function restore(entry) {
    entry.p.gmlmy_route = entry.path;
    entry.p.gmlmy_route_name = entry.name;
    root.path_delete(entry.mine);
    entry.p.rbPlay = null;
  }
  function apply() {
    var players = list(PLAYERS);
    // Players are rebuilt every snap: free the paths held for the old ones.
    changed = changed.filter(function (entry) {
      if (players.indexOf(entry.p) >= 0) return true;
      try { if (root.path_exists(entry.path)) root.path_delete(entry.path); } catch (_) {}
      return false;
    });
    var play = playOf(state.call);
    var stamp = play ? state.call + JSON.stringify(play) : null;
    players.forEach(function (p) {
      if ((p.rbPlay || null) === stamp) return;
      var i = changed.findIndex(function (entry) { return entry.p === p; });
      if (i >= 0) { restore(changed[i]); changed.splice(i, 1); }
      var spot = play && spotOf(p, players);
      if (!spot || !root.path_exists(p.gmlmy_route)) return;
      var mine = makePath(play[spot], p.gmlfacing);
      changed.push({ p: p, path: p.gmlmy_route, name: p.gmlmy_route_name, mine: mine });
      p.gmlmy_route = mine;
      p.gmlmy_route_name = ROUTES[play[spot]][0];
      p.rbPlay = stamp;
    });
  }

  // ---- screen ------------------------------------------------------------
  // Built from the game's own menu kit (RBC27UI), in the team colour, so it
  // looks and clicks like the rest of the game.
  var button, panel, editing = null, frameId = 0;
  var COLORS = { wr1: '#ffd84a', wr2: '#ff8a80', slot: '#d7a8ff', te: '#8ef0ff', rb: '#ffffff' };
  var STARTS = { wr1: [0, 34], wr2: [0, 236], slot: [-20, 206], te: [0, 88], rb: [-70, 122] };
  var UI;
  function close() { panel.style.display = 'none'; root.cancelAnimationFrame(frameId); }
  function call(name) { state.call = name; save(); close(); tick(); }
  function field(key) {
    try { return Number(list(CONTROLLER)[0][key]); } catch (_) { return NaN; }
  }
  function facing() { return field('gmldrivedir') === -1 ? -1 : 1; }
  function teamColor() {
    var v = Number(root.global && root.global.gmlc_background);
    if (!(v >= 0)) return '#05326e';
    var hex = function (n) { return ('0' + (n & 255).toString(16)).slice(-2); };
    return '#' + hex(v) + hex(v >> 8) + hex(v >> 16); // engine colours are BGR
  }
  // Last names of the players on the field, by spot.
  function names() {
    var out = {}, players = list(PLAYERS);
    players.forEach(function (p) {
      var spot = spotOf(p, players);
      if (!spot || !p.gmlpmap) return;
      var name = root.ds_map_find_value(p.gmlpmap, 'lname');
      if (typeof name === 'string' && name) out[spot] = name.toUpperCase();
    });
    return out;
  }
  // Route points for one spot, in diagram pixels.
  function points(play, spot, dir, scrim) {
    var path = root.path_duplicate(root.YYASSET_REF(PATH + ROUTES[play[spot]][1]));
    var sx = scrim + STARTS[spot][0] * dir, sy = STARTS[spot][1];
    // Positive route y breaks toward the middle of the field.
    var inward = sy > 135 ? -1 : 1, out = [[sx, sy]];
    for (var i = 0; i < root.path_get_number(path); i++) {
      out.push([sx + root.path_get_point_x(path, i) * dir, sy + root.path_get_point_y(path, i) * inward]);
    }
    root.path_delete(path);
    return out;
  }
  function draw(canvas, play, dir, run) {
    var g = canvas.getContext('2d'), w = 400, h = 270;
    var scrim = dir === -1 ? 290 : 110;
    g.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    for (var x = 0; x < w; x += 40) { g.fillStyle = (x / 40) % 2 ? '#3f8a3a' : '#4a9a42'; g.fillRect(x, 0, 40, h); }
    g.fillStyle = '#ffffffaa';
    for (var line = 9; line < w; line += 40) g.fillRect(line, 0, 2, h);
    var togo = field('gmlyards');
    g.fillStyle = '#2f6bff'; g.fillRect(scrim - 2, 0, 4, h);
    if (togo > 0 && togo * 20 < 290) { g.fillStyle = '#ffe14a'; g.fillRect(scrim + togo * 20 * dir - 2, 0, 4, h); }
    // Linemen and quarterback.
    g.fillStyle = '#ffffffcc';
    [105, 120, 135, 150, 165].forEach(function (y) { g.fillRect(scrim - 14 * dir - 6, y - 6, 12, 12); });
    g.fillStyle = '#111'; g.fillRect(scrim - 56 * dir - 7, 128, 14, 14);
    if (!play) {
      g.fillStyle = '#fff'; g.font = '96px RBCOperator8,monospace'; g.textAlign = 'center'; g.fillText('?', w / 2 + 60 * dir, 170);
      return;
    }
    SPOTS.forEach(function (spot) {
      var pts = points(play, spot.id, dir, scrim);
      var path = function (dx, colour) {
        g.strokeStyle = g.fillStyle = colour; g.lineWidth = 7; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(pts[0][0] + dx, pts[0][1] + dx);
        pts.slice(1).forEach(function (pt) { g.lineTo(pt[0] + dx, pt[1] + dx); });
        g.stroke();
        var end = pts[pts.length - 1];
        g.fillRect(end[0] - 7 + dx, end[1] - 7 + dx, 14, 14);
      };
      path(3, '#0008'); path(0, COLORS[spot.id]);
      // The player: standing at the line, or running his route in the editor.
      var at = pts[0];
      if (run != null) {
        var total = 0, legs = [];
        for (var i = 1; i < pts.length; i++) { legs.push(Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); total += legs[i - 1]; }
        var left = Math.min(total, run);
        at = pts[pts.length - 1];
        for (var j = 0; j < legs.length; j++) {
          if (left <= legs[j]) {
            var f = legs[j] ? left / legs[j] : 0;
            at = [pts[j][0] + (pts[j + 1][0] - pts[j][0]) * f, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * f];
            break;
          }
          left -= legs[j];
        }
      }
      g.fillStyle = '#111'; g.fillRect(at[0] - 11, at[1] - 11, 22, 22);
      g.fillStyle = COLORS[spot.id]; g.fillRect(at[0] - 7, at[1] - 7, 14, 14);
    });
  }
  function downText() {
    var down = field('gmldown'), togo = field('gmlyards');
    var nth = ['', '1ST', '2ND', '3RD', '4TH'][down];
    return nth ? nth + ' &amp; ' + Math.max(1, Math.round(togo) || 10) : 'TWO POINT TRY';
  }
  function txt(x, y, w, h, html, cls, style) {
    return '<div class="' + (cls || '') + '" style="' + UI.at(x, y, w, h) + ';white-space:nowrap;overflow:hidden;' + (style || '') + '">' + html + '</div>';
  }
  function canvasAt(x, y, w, h, key) {
    return '<canvas data-draw="' + key + '" width="400" height="270" style="' + UI.at(x, y, w, h) + ';image-rendering:pixelated;pointer-events:none"></canvas>';
  }
  function open() {
    UI = root.RBC27UI;
    if (!UI) return;
    root.cancelAnimationFrame(frameId);
    var dir = facing(), h = '';
    if (editing) {
      var play = state.custom[editing], who = names();
      h += UI.header('EDIT ' + editing, { right: downText() });
      h += canvasAt(10, 36, 270, 182, 'edit') + '<div class="rbc-ui-frame" style="' + UI.at(8, 34, 274, 186) + ';pointer-events:none"></div>';
      SPOTS.forEach(function (spot, i) {
        var y = 33 + i * 38;
        h += txt(290, y, 182, 10, '<span style="color:' + COLORS[spot.id] + '">&#9632;</span> ' + spot.label +
          (who[spot.id] ? ' <span class="rbc-ui-dim">' + UI.esc(who[spot.id]) + '</span>' : ''), '', 'font-size:' + UI.gp(7));
        h += UI.button('&lt;', { attrs: { 'data-step': -1, 'data-spot': spot.id, style: UI.at(292, y + 12, 28, 22) } }) +
          txt(322, y + 18, 118, 11, LABEL[play[spot.id]], '', 'text-align:center') +
          UI.button('&gt;', { attrs: { 'data-step': 1, 'data-spot': spot.id, style: UI.at(442, y + 12, 28, 22) } });
      });
      h += UI.icon('back', { label: 'Playbook', attrs: { 'data-act': 'back', style: UI.at(8, 232, 32, 31) } });
      h += UI.button('RUN THIS PLAY &#9656;', { cls: 'rbc-ui-pick', attrs: { 'data-call': editing, style: UI.at(292, 232, 178, 30) } });
    } else {
      h += UI.header('PLAYBOOK', { right: downText() });
      ['AUTO'].concat(Object.keys(PRESETS), CUSTOM).forEach(function (name, i) {
        var x = 10 + (i % 5) * 93, y = 38 + Math.floor(i / 5) * 92;
        h += UI.button('', { cls: state.call === name ? 'rbc-ui-pick' : '', attrs: { 'data-call': name, 'aria-label': name, style: UI.at(x, y, 88, 84) } });
        h += canvasAt(x + 4, y + 4, 80, 54, name);
        h += txt(x, y + 66, 88, 11, name, '', 'text-align:center;pointer-events:none;font-size:' + UI.gp(7));
      });
      h += UI.icon('close', { label: 'Close', attrs: { 'data-act': 'close', style: UI.at(8, 232, 32, 31) } });
      CUSTOM.forEach(function (name, i) {
        h += UI.button('EDIT PLAY ' + (i + 1), { attrs: { 'data-edit': name, style: UI.at(76 + i * 134, 232, 126, 30) } });
      });
    }
    var colour = teamColor();
    panel.style.setProperty('--rbc-ui-fill', colour);
    panel.innerHTML = '<div class="rbc-ui-stage">' + h + '</div>';
    panel.style.display = 'flex';
    panel.querySelectorAll('canvas').forEach(function (canvas) {
      var key = canvas.getAttribute('data-draw');
      draw(canvas, key === 'edit' ? state.custom[editing] : playOf(key), dir);
    });
    if (editing) {
      // Run the routes over and over so the play can be seen developing.
      var canvas = panel.querySelector('canvas'), shown = editing, began = null;
      var loop = function (now) {
        if (panel.style.display === 'none' || editing !== shown) return;
        if (began == null) began = now;
        draw(canvas, state.custom[shown], dir, Math.max(0, (now - began) % 2600 - 300) * 0.2);
        frameId = root.requestAnimationFrame(loop);
      };
      frameId = root.requestAnimationFrame(loop);
    }
  }
  function onClick(ev) {
    var b = ev.target.closest && ev.target.closest('button');
    if (!b) return;
    var d = b.dataset;
    if (d.call) call(d.call);
    else if (d.edit) { editing = d.edit; open(); }
    else if (d.act === 'back') { editing = null; open(); }
    else if (d.act === 'close') close();
    else if (d.spot) {
      var spot = SPOTS.filter(function (s) { return s.id === d.spot; })[0], play = state.custom[editing];
      play[spot.id] = spot.list[(spot.list.indexOf(play[spot.id]) + Number(d.step) + spot.list.length) % spot.list.length];
      save(); open();
    }
  }
  // Keep taps on these controls from reaching the field underneath.
  function shield(node) {
    ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'click', 'keydown']
      .forEach(function (type) { node.addEventListener(type, function (ev) { ev.stopPropagation(); }, { passive: true }); });
  }
  function build() {
    var css = document.createElement('style');
    css.textContent =
      // Above the scorebug overlay, which must never cover the playbook.
      '#rbc-playbook.rbc-ui-screen{z-index:2147483647}' +
      '#rbc-play-btn{position:fixed;left:50%;transform:translateX(-50%);top:calc(var(--rbc-gp)*36 + env(safe-area-inset-top,0px));z-index:99980;' +
      'height:calc(var(--rbc-gp)*18);padding:0 calc(var(--rbc-gp)*8);font-family:RBCOperator8,monospace;font-size:calc(var(--rbc-gp)*7);white-space:nowrap}';
    document.head.appendChild(css);
    button = document.createElement('button');
    button.type = 'button';
    button.id = 'rbc-play-btn';
    button.className = 'rbc-ui-btn';
    button.style.display = 'none';
    button.addEventListener('click', function (ev) { ev.preventDefault(); editing = null; open(); });
    panel = document.createElement('div');
    panel.id = 'rbc-playbook';
    panel.className = 'rbc-ui-screen';
    panel.addEventListener('click', onClick);
    shield(button); shield(panel);
    document.body.appendChild(button);
    document.body.appendChild(panel);
  }

  function paused() {
    try { return list(CONTROLLER).length === 0; } catch (_) { return true; }
  }
  function tick() {
    if (!button) return;
    var c = preSnap();
    if (!c) {
      if (button.style.display !== 'none') button.style.display = 'none';
      if (panel.style.display !== 'none' && paused()) close();
      return;
    }
    try { apply(); } catch (e) { console.warn('[Playbook]', e); }
    if (root.RBC27UI) root.RBC27UI.install && root.RBC27UI.install();
    var label = 'PLAYBOOK: ' + state.call;
    if (button.textContent !== label) button.textContent = label;
    button.style.setProperty('--rbc-ui-fill', teamColor());
    var other = Array.prototype.some.call(document.querySelectorAll('.rbc-ui-screen'), function (s) { return s !== panel && s.style.display === 'flex'; });
    var shown = other || panel.style.display === 'flex' || document.querySelector('#rbc-pause[style*="flex"]') ? 'none' : 'block';
    if (button.style.display !== shown) button.style.display = shown;
  }

  root.RBC27Playbook = { open: function () { editing = null; open(); }, call: call, state: function () { return state; }, tick: tick };
  function start() { build(); root.setInterval(tick, 100); }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})(typeof window !== 'undefined' ? window : null);
