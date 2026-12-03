// Keyboard and touch input, in one place. The game reads this object
// every frame; the player module turns it into a car input. Touch
// buttons (left/right/throttle/brake/drift) mirror the same keys so the
// game also plays with a mouse or a finger.

export class Input {
  constructor() {
    this.keys = new Set();
    this.pressed = new Set(); // keys pressed since last frame (edge)
    this.touch = { left: false, right: false, up: false, down: false, drift: false };
    this.onKey = null; // (code) => void, for menus: Enter, P, M, R, Escape
    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
      if (!event.repeat) {
        this.pressed.add(event.code);
        if (this.onKey) this.onKey(event.code);
      }
      this.keys.add(event.code);
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.touch = { left: false, right: false, up: false, down: false, drift: false };
    });
  }

  bindTouchButton(element, name) {
    const down = (event) => {
      event.preventDefault();
      this.touch[name] = true;
    };
    const up = (event) => {
      event.preventDefault();
      this.touch[name] = false;
    };
    element.addEventListener('pointerdown', down);
    element.addEventListener('pointerup', up);
    element.addEventListener('pointerleave', up);
    element.addEventListener('pointercancel', up);
  }

  get down() {
    return this.keys.has('ArrowDown') || this.keys.has('KeyS') || this.touch.down;
  }

  get up() {
    return this.keys.has('ArrowUp') || this.keys.has('KeyW') || this.touch.up;
  }

  get left() {
    return this.keys.has('ArrowLeft') || this.keys.has('KeyA') || this.touch.left;
  }

  get right() {
    return this.keys.has('ArrowRight') || this.keys.has('KeyD') || this.touch.right;
  }

  get drift() {
    return this.keys.has('Space') || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touch.drift;
  }

  // The car input for this frame: throttle, brake, steer -1..1, drift.
  carInput() {
    const steer = (this.left ? -1 : 0) + (this.right ? 1 : 0);
    return { throttle: this.up, brake: this.down, steer, drift: this.drift };
  }

  consumePressed(code) {
    if (this.pressed.has(code)) {
      this.pressed.delete(code);
      return true;
    }
    return false;
  }

  endFrame() {
    this.pressed.clear();
  }
}
