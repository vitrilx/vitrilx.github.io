/* MY STADIUM: your own end zones and midfield logo for your home games. */
(function () {
  'use strict';
  var KEY = 'rbc27-stadium';
  var COLORS = ['', '#8c1d18', '#d35400', '#c99700', '#1e6b30', '#0f766e', '#154aa8', '#0b1f4d', '#4b1d7a', '#b0246b', '#111111', '#6b7078'];
  var cfg = { on: true, color: '', left: '', right: '', logo: '' };
  try { Object.assign(cfg, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  var logoImg = null;

  function loadLogo() {
    logoImg = null;
    if (!cfg.logo) return Promise.resolve();
    return new Promise(function (done) {
      var i = new Image();
      i.onload = function () { logoImg = i; done(); };
      i.onerror = done;
      i.src = cfg.logo;
    });
  }
  function fontReady() {
    var art = window.RBC27HighSchoolFields;
    return art ? art.ready().catch(function () {}) : Promise.resolve();
  }
  loadLogo();

  function master() {
    try { return yyInst(null, null, 0x62); } catch (e) { return null; }
  }
  function mine(homeUid) {
    var h = window.global && window.global.rbCareerHS;
    if (h && h.school) {
      var t = window.RBC27HighSchools && window.RBC27HighSchools.fieldTeam(homeUid);
      return !!t && t.name === h.school.name;
    }
    var m = master();
    return !!m && Number(m.gmlmyteam_id) >= 0 && Number(m.gmlmyteam_id) === Number(homeUid);
  }
  function custom() { return !!(cfg.color || cfg.left.trim() || cfg.right.trim() || cfg.logo); }

  function rotated(ctx, r, art, dir) {
    ctx.save();
    ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
    ctx.translate(Math.round(r.x + r.w / 2), Math.round(r.y + r.h / 2));
    ctx.rotate(dir * Math.PI / 2);
    ctx.drawImage(art, -art.width / 2, -art.height / 2);
    ctx.restore();
  }
  // Cover the old midfield art with 5-yard strips of clean turf, each taken
  // from elsewhere on this field so that the mowing stripes still line up.
  function clearMidfield(ctx, left, cy) {
    var goal = left.x + left.w, top = left.y + 2;
    function shade(k) {
      var d = ctx.getImageData(goal + k * 50 + 4, top, 42, 3).data, c = [0, 0, 0];
      for (var i = 0; i < d.length; i += 4) { c[0] += d[i]; c[1] += d[i + 1]; c[2] += d[i + 2]; }
      return c.map(function (v) { return v / (d.length / 4); });
    }
    var sources = [2, 3, 4, 5, 14, 15, 16, 17].map(function (k) { return { k: k, c: shade(k) }; });
    [8, 9, 10, 11].forEach(function (k) {
      var want = shade(k);
      var far = function (s) { return Math.abs(s.c[0] - want[0]) + Math.abs(s.c[1] - want[1]) + Math.abs(s.c[2] - want[2]); };
      var best = sources.reduce(function (a, s) { return far(s) < far(a) ? s : a; });
      ctx.drawImage(ctx.canvas, goal + best.k * 50, cy - 45, 50, 90, goal + k * 50, cy - 45, 50, 90);
    });
  }
  // left/right are the end zone boxes of one field on ctx.
  function paintField(ctx, left, right) {
    var art = window.RBC27HighSchoolFields;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    [[left, cfg.left, -1], [right, cfg.right, 1]].forEach(function (z) {
      var r = z[0], text = z[1].trim().toUpperCase();
      if (!cfg.color && !text) return;
      // Words with no chosen colour keep the end zone's own colour.
      var fill = cfg.color;
      if (!fill) {
        var p = ctx.getImageData(r.x + 3, r.y + 3, 1, 1).data;
        fill = 'rgb(' + p[0] + ',' + p[1] + ',' + p[2] + ')';
      }
      ctx.fillStyle = fill;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      if (text && art) {
        var words = art.endzoneLettering(text, r.h - 12, Math.min(68, r.w - 12), '#FFFFFF', '#000000');
        rotated(ctx, r, words, z[2]);
      }
    });
    if (logoImg) {
      var cx = Math.round((left.x + left.w + right.x) / 2), cy = left.y + Math.floor(left.h / 2);
      clearMidfield(ctx, left, cy);
      ctx.drawImage(logoImg, Math.round(cx - logoImg.width / 2), Math.round(cy - logoImg.height / 2));
    }
    ctx.restore();
  }
  function copy(source) {
    var c = document.createElement('canvas');
    c.width = source.naturalWidth || source.width;
    c.height = source.naturalHeight || source.height;
    var ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(source, 0, 0);
    return c;
  }
  // Called by the field loader just before the art goes to the graphics card.
  function paint(source, geo, homeUid) {
    if (!cfg.on || !custom() || !mine(homeUid)) return source;
    try {
      var tile = !!source.tile, out = copy(tile ? source.tile : source), ctx = out.getContext('2d');
      (tile ? [0] : geo.rows).forEach(function (row) {
        var dx = tile ? -geo.tileX : 0;
        var y = tile ? geo.left.y - geo.firstRow : row + geo.left.y - geo.firstRow;
        paintField(ctx,
          { x: geo.left.x + dx, y: y, w: geo.left.w, h: geo.left.h },
          { x: geo.right.x + dx, y: y, w: geo.right.w, h: geo.right.h });
      });
      return tile ? Object.assign({}, source, { tile: out }) : out;
    } catch (e) {
      console.warn('[Stadium] Could not paint the field', e);
      return source;
    }
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {}
    if (window.RBC27FieldRefresh) window.RBC27FieldRefresh();
  }

  // ---- screen ----
  var screen = null;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function preview() {
    var cv = screen && screen.querySelector('canvas');
    if (!cv) return;
    var ctx = cv.getContext('2d');
    for (var i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 ? '#3f8a3a' : '#479440';
      ctx.fillRect(i * 100, 0, 100, 170);
    }
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    for (var x = 100; x <= 1100; x += 50) ctx.fillRect(x - 1, 0, 2, 170);
    ctx.fillStyle = '#7b7f86';
    ctx.fillRect(0, 0, 100, 170); ctx.fillRect(1100, 0, 100, 170);
    paintField(ctx, { x: 0, y: 0, w: 100, h: 170 }, { x: 1100, y: 0, w: 100, h: 170 });
  }
  function draw() {
    var UI = window.RBC27UI, at = UI.at;
    var h = UI.header('MY STADIUM', { right: cfg.on ? 'ON' : 'OFF' }) +
      '<canvas width="1200" height="170" style="' + at(30, 42, 420, 60) + ';image-rendering:pixelated;border:1px solid #fff"></canvas>' +
      '<div style="' + at(30, 109, 100, 10) + ';font-size:' + UI.gp(7) + '">END ZONE COLOR</div>';
    COLORS.forEach(function (c, i) {
      h += '<button type="button" data-color="' + c + '" style="' + at(30 + i * 35, 120, 30, 20) +
        ';background:' + (c || 'transparent') + ';color:#fff;font:inherit;font-size:' + UI.gp(5) +
        ';border:' + (cfg.color === c ? '3px solid #ffda64' : '1px solid #fff') + ';padding:0">' + (c ? '' : 'NONE') + '</button>';
    });
    [['left', 'LEFT END ZONE', 30], ['right', 'RIGHT END ZONE', 248]].forEach(function (f) {
      h += '<div style="' + at(f[2], 148, 150, 10) + ';font-size:' + UI.gp(7) + '">' + f[1] + '</div>' +
        '<input data-text="' + f[0] + '" maxlength="14" value="' + esc(cfg[f[0]]) + '" placeholder="TYPE HERE" style="' + at(f[2], 159, 202, 22) +
        ';box-sizing:border-box;font:inherit;font-size:' + UI.gp(9) + ';text-transform:uppercase;background:#fff;color:#111;border:0;padding:0 6px">';
    });
    h += '<div style="' + at(30, 189, 150, 10) + ';font-size:' + UI.gp(7) + '">MIDFIELD LOGO</div>' +
      UI.button(cfg.logo ? 'CHANGE PICTURE' : 'PICK A PICTURE', { attrs: { 'data-act': 'pick', style: at(30, 201, 130, 22) } }) +
      (cfg.logo ? UI.button('REMOVE', { attrs: { 'data-act': 'nologo', style: at(166, 201, 70, 22) } }) : '') +
      '<div style="' + at(248, 204, 202, 20) + ';font-size:' + UI.gp(6) + ';opacity:.75">SHOWS AT YOUR SCHOOL\'S HOME GAMES</div>' +
      '<input type="file" accept="image/*" hidden>' +
      UI.icon('back', { label: 'Back', attrs: { 'data-act': 'close', style: at(5, 232, 32, 31) } }) +
      UI.button(cfg.on ? 'TURN OFF' : 'TURN ON', { attrs: { 'data-act': 'toggle', style: at(150, 232, 86, 30) } }) +
      UI.button('RESET', { attrs: { 'data-act': 'reset', style: at(244, 232, 86, 30) } });
    screen.querySelector('.rbc-ui-stage').innerHTML = h;
    preview();
  }
  function pickLogo(file) {
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      var k = Math.min(1, 128 / img.width, 84 / img.height);
      var c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * k));
      c.height = Math.max(1, Math.round(img.height * k));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      cfg.logo = c.toDataURL('image/png');
      save();
      loadLogo().then(function () { if (screen) draw(); });
    };
    img.onerror = function () { URL.revokeObjectURL(url); };
    img.src = url;
  }
  function close() {
    if (screen) screen.remove();
    screen = null;
    document.body.classList.remove('rbc-stadium-open');
  }
  function open() {
    var UI = window.RBC27UI;
    if (!UI || screen) return;
    screen = document.createElement('div');
    screen.id = 'rbc-stadium';
    screen.className = 'rbc-ui-screen';
    screen.style.display = 'flex';
    screen.innerHTML = '<div class="rbc-ui-stage"></div>';
    document.body.appendChild(screen);
    document.body.classList.add('rbc-stadium-open');
    screen.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act],[data-color]');
      if (!b) return;
      if (b.hasAttribute('data-color')) { cfg.color = b.getAttribute('data-color'); save(); draw(); return; }
      var a = b.getAttribute('data-act');
      if (a === 'close') { close(); return; }
      if (a === 'pick') { screen.querySelector('input[type=file]').click(); return; }
      if (a === 'nologo') cfg.logo = '';
      if (a === 'toggle') cfg.on = !cfg.on;
      if (a === 'reset') Object.assign(cfg, { on: true, color: '', left: '', right: '', logo: '' });
      save();
      loadLogo().then(function () { if (screen) draw(); });
    });
    screen.addEventListener('input', function (e) {
      var k = e.target.getAttribute('data-text');
      if (!k) return;
      cfg[k] = e.target.value;
      save(); preview();
    });
    screen.addEventListener('change', function (e) {
      if (e.target.type === 'file' && e.target.files[0]) pickLogo(e.target.files[0]);
    });
    // Keep typing and taps away from the game underneath.
    ['keydown', 'keyup', 'keypress', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend'].forEach(function (t) {
      screen.addEventListener(t, function (e) { e.stopPropagation(); });
    });
    draw();
    Promise.all([fontReady(), loadLogo()]).then(preview);
  }

  // A button beside OPTIONS on the home screen.
  setInterval(function () {
    var UI = window.RBC27UI, opt = document.querySelector('[data-act="options"].rbc-ui-btn');
    if (!UI || !opt || opt.parentNode.querySelector('#rbc-stadium-btn')) return;
    opt.insertAdjacentHTML('afterend', UI.button('STADIUM', { attrs: { id: 'rbc-stadium-btn', style: UI.at(42, 232, 74, 30) } }));
    opt.parentNode.querySelector('#rbc-stadium-btn').addEventListener('click', function (e) { e.stopPropagation(); open(); });
  }, 500);

  var css = document.createElement('style');
  css.textContent = '#rbc-stadium.rbc-ui-screen{z-index:2147483647}body.rbc-stadium-open #rbc-scorebug{visibility:hidden!important}';
  document.head.appendChild(css);

  window.RBC27Stadium = { open: open, close: close, paint: paint, config: cfg };
})();
