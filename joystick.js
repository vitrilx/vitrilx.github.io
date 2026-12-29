// Virtual joystick for touch screens. Shows only while you control the runner.
// Behind the line it steers the rollout; past the line a push is one move.
(function () {
  if (!('ontouchstart' in window) && !navigator.maxTouchPoints) return;
  var base = document.createElement('div'), knob = document.createElement('div');
  base.id = 'rbc27-stick';
  base.style.cssText = 'position:fixed;left:calc(3vw + env(safe-area-inset-left,0px));bottom:calc(3vh + env(safe-area-inset-bottom,0px));width:112px;height:112px;' +
    'border-radius:50%;background:rgba(0,0,0,.28);border:3px solid rgba(255,255,255,.55);z-index:9999;display:none;' +
    'touch-action:none;user-select:none;-webkit-user-select:none';
  knob.style.cssText = 'position:absolute;left:32px;top:32px;width:48px;height:48px;border-radius:50%;' +
    'background:rgba(255,255,255,.75);pointer-events:none';
  base.appendChild(knob);
  document.body.appendChild(base);
  var finger = null, pushed = false, reach = 40, dead = 18;
  var SIZES = {small: 88, medium: 112, large: 144};
  var applied = '';
  // Options > Gameplay > Joystick. The knob and its travel scale with the pad.
  function resize(size) {
    if (size === applied) return;
    applied = size;
    var d = SIZES[size] || SIZES.medium, k = Math.round(d * 0.43);
    base.style.width = base.style.height = d + 'px';
    knob.style.width = knob.style.height = k + 'px';
    knob.style.left = knob.style.top = ((d - 6 - k) / 2) + 'px';
    reach = d * 0.36; dead = d * 0.16;
  }
  function reset() {
    finger = null; pushed = false;
    window.RBC27Stick = null; window.RBC27StickPush = null;
    knob.style.transform = '';
  }
  function move(touch) {
    var box = base.getBoundingClientRect();
    var dx = touch.clientX - box.left - box.width / 2, dy = touch.clientY - box.top - box.height / 2;
    var len = Math.hypot(dx, dy), max = reach;
    if (len > max) { dx *= max / len; dy *= max / len; }
    knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    var far = len > dead;
    window.RBC27Stick = far ? {x: dx, y: dy} : null;
    if (far && !pushed) window.RBC27StickPush = {x: dx, y: dy};
    pushed = far;
  }
  function mine(e) {
    for (var i = 0; i < e.changedTouches.length; i++)
      if (e.changedTouches[i].identifier === finger) return e.changedTouches[i];
    return null;
  }
  function swallow(e) { e.preventDefault(); e.stopPropagation(); }
  base.addEventListener('touchstart', function (e) {
    swallow(e);
    if (finger !== null) return;
    finger = e.changedTouches[0].identifier;
    move(e.changedTouches[0]);
  }, {passive: false});
  base.addEventListener('touchmove', function (e) { swallow(e); var t = mine(e); if (t) move(t); }, {passive: false});
  ['touchend', 'touchcancel'].forEach(function (name) {
    base.addEventListener(name, function (e) { swallow(e); if (mine(e)) reset(); }, {passive: false});
  });
  ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click'].forEach(function (name) {
    base.addEventListener(name, function (e) { e.stopPropagation(); });
  });
  setInterval(function () {
    var size = 'medium';
    try { size = localStorage.getItem('rbc27.joystickSize') || 'medium'; } catch (_) {}
    if (size !== 'off') resize(size);
    var show = size !== 'off' && Date.now() - (window.RBC27RunnerAt || 0) < 250;
    if (show === (base.style.display !== 'none')) return;
    if (!show) reset();
    base.style.display = show ? 'block' : 'none';
  }, 80);
})();
