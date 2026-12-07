// Keyboard + mouse. One job: the current input state with edge detection.
// Space passes, F or right-click shoots, Shift sprints, P pauses, M mutes, R restarts.
export function makeInput(canvas) {
  const keys = new Set();
  const justPressed = new Set();
  const mouse = { x: 640, y: 360, moved: false, clicked: false, rightClicked: false };

  function toLocal(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (canvas.width / r.width),
      y: (e.clientY - r.top) * (canvas.height / r.height),
    };
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) justPressed.add(e.code);
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.addEventListener('mousemove', (e) => {
    const p = toLocal(e);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.moved = true;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toLocal(e);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.moved = true;
    if (e.button === 0) mouse.clicked = true;
    if (e.button === 2) mouse.rightClicked = true;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    keys,
    justPressed,
    mouse,
    axis() {
      let x = 0;
      let y = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      const l = Math.hypot(x, y) || 1;
      return { x: x / l, y: y / l, active: x !== 0 || y !== 0 };
    },
    sprint() {
      return keys.has('ShiftLeft') || keys.has('ShiftRight');
    },
    pressed(code) {
      return justPressed.has(code);
    },
    endFrame() {
      justPressed.clear();
      mouse.clicked = false;
      mouse.rightClicked = false;
    },
  };
}
