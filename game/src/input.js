// Keyboard + mouse + touch input. Keys are tracked as a live set plus an
// edge-triggered "pressed" set that the game loop consumes once per frame,
// so a tap of Space is exactly one pass even if the frame rate stutters.
import { norm } from './config.js';

const MOVE_KEYS = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

export class Input {
  constructor(canvas) {
    this.down = new Set();
    this.pressed = new Set();
    this.mouse = { x: 0, y: 0, clicked: false, rightClicked: false };
    this.touch = { active: false, x: 0, y: 0 };
    this.canvas = canvas;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => {
      this.down.clear();
      this.pressed.clear();
    });

    canvas.addEventListener('mousedown', (e) => {
      this._mousePos(e);
      if (e.button === 0) this.mouse.clicked = true;
      if (e.button === 2) this.mouse.rightClicked = true;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const t = e.touches[0];
      const r = canvas.getBoundingClientRect();
      this.touch.active = true;
      this.touch.x = ((t.clientX - r.left) / r.width) * canvas.width;
      this.touch.y = ((t.clientY - r.top) / r.height) * canvas.height;
      this.mouse.clicked = true;
    }, { passive: false });
    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const t = e.touches[0];
      const r = canvas.getBoundingClientRect();
      this.touch.x = ((t.clientX - r.left) / r.width) * canvas.width;
      this.touch.y = ((t.clientY - r.top) / r.height) * canvas.height;
    }, { passive: false });
    canvas.addEventListener('touchend', (e) => {
      e.preventDefault();
      this.touch.active = false;
    }, { passive: false });
  }

  _mousePos(e) {
    const r = this.canvas.getBoundingClientRect();
    this.mouse.x = ((e.clientX - r.left) / r.width) * this.canvas.width;
    this.mouse.y = ((e.clientY - r.top) / r.height) * this.canvas.height;
  }

  /** Movement vector from WASD/arrows, normalised; [0,0] when idle. */
  vector() {
    let x = 0;
    let y = 0;
    for (const code of this.down) {
      const v = MOVE_KEYS[code];
      if (v) {
        x += v[0];
        y += v[1];
      }
    }
    if (this.touch.active) {
      // Touch drag steers toward the finger; the match turns this into a
      // direction for the controlled player.
      return { tx: this.touch.x, ty: this.touch.y, touch: true };
    }
    const [nx, ny] = norm(x, y);
    return { x: nx, y: ny, touch: false };
  }

  sprinting() {
    return this.down.has('ShiftLeft') || this.down.has('ShiftRight');
  }

  /** Edge-triggered: true once per physical press, then consumed. */
  consume(code) {
    if (this.pressed.has(code)) {
      this.pressed.delete(code);
      return true;
    }
    return false;
  }

  consumeClick() {
    if (this.mouse.clicked) {
      this.mouse.clicked = false;
      return true;
    }
    return false;
  }

  consumeRightClick() {
    if (this.mouse.rightClicked) {
      this.mouse.rightClicked = false;
      return true;
    }
    return false;
  }

  /** Clear edge state at the end of a frame so nothing fires twice. */
  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
    this.mouse.rightClicked = false;
  }
}
