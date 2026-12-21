// Keyboard, mouse and touch, folded into one small input object.
export function makeInput(canvas) {
  const keys = new Set();
  const input = { steerX: 0, steerY: 0, throttleUp: false, throttleDown: false,
                  spray: false, pressed: new Set(), anyGesture: false };
  const drag = { on: false, x: 0, y: 0, sx: 0, sy: 0 };

  addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    keys.add(e.code); input.anyGesture = true;
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.addEventListener('pointerdown', (e) => {
    input.anyGesture = true;
    drag.on = true; drag.sx = drag.x = e.clientX; drag.sy = drag.y = e.clientY;
    if (e.pointerType === 'mouse') input.sprayMouse = true;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => { if (drag.on) { drag.x = e.clientX; drag.y = e.clientY; } });
  const release = () => { drag.on = false; input.sprayMouse = false; };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  input.poll = () => {
    let x = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0)
          - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
    let y = (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0);
    // W/S are throttle, so pitch lives on the arrows (and drag).
    if (drag.on) {
      x += Math.max(-1, Math.min(1, (drag.x - drag.sx) / 130));
      y += Math.max(-1, Math.min(1, (drag.y - drag.sy) / 130));
    }
    input.steerX = Math.max(-1, Math.min(1, x));
    input.steerY = Math.max(-1, Math.min(1, y));
    input.throttleUp = keys.has('KeyW') || keys.has('ShiftLeft');
    input.throttleDown = keys.has('KeyS') || keys.has('ControlLeft');
    input.spray = keys.has('Space') || !!input.sprayMouse;
    return input;
  };
  input.takePresses = () => { const p = new Set(input.pressed); input.pressed.clear(); return p; };
  return input;
}
