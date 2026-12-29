/* Your own UFL and CFL logos. Save a PNG over any blank file in the logos
 * folder. A file that is still blank (or missing) keeps the lettered badge. */
(function () {
  'use strict';
  var TEAMS = ['Birmingham Stallions', 'Columbus Aviators', 'Dallas Renegades', 'DC Defenders', 'Houston Gamblers',
    'Louisville Kings', 'Orlando Storm', 'St. Louis Battlehawks', 'BC Lions', 'Calgary Stampeders', 'Edmonton Elks',
    'Saskatchewan Roughriders', 'Winnipeg Blue Bombers', 'Hamilton Tiger-Cats', 'Toronto Argonauts', 'Ottawa Redblacks',
    'Montreal Alouettes'];
  function slug(s) { return String(s).toLowerCase().replace(/\./g, '').replace(/[^a-z0-9]+/g, '-'); }
  var ready = {};
  TEAMS.forEach(function (name) {
    var key = slug(name), img = new Image();
    img.onload = function () {
      try {
        // Find the drawn part, so padding around a logo does not shrink it.
        var c = document.createElement('canvas'), w = c.width = img.naturalWidth, h = c.height = img.naturalHeight;
        var x = c.getContext('2d');
        x.drawImage(img, 0, 0);
        var d = x.getImageData(0, 0, w, h).data, x0 = w, y0 = h, x1 = -1, y1 = -1;
        for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
          if (d[(j * w + i) * 4 + 3] > 8) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); }
        }
        if (x1 >= 0) ready[key] = { img: img, x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
      } catch (e) { console.warn('[Logos] ' + key, e); }
    };
    img.src = 'logos/' + key + '.png?v=2';   // bump when a logo changes
  });
  window.RBC27Logos = {
    // A fresh canvas each time: the field painter discards it after use.
    canvas: function (team, w, h) {
      var art = team && ready[slug(team.name + ' ' + team.mascot)];
      if (!art) return null;
      var c = document.createElement('canvas'), x = c.getContext('2d');
      c.width = w; c.height = h;
      var k = Math.min(w / art.w, h / art.h), dw = Math.round(art.w * k), dh = Math.round(art.h * k);
      x.imageSmoothingQuality = 'high';
      x.drawImage(art.img, art.x, art.y, art.w, art.h, Math.round((w - dw) / 2), Math.round((h - dh) / 2), dw, dh);
      return c;
    }
  };
})();
