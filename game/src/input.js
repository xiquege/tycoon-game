// Mango Bay Tycoon — input. Pointer and keyboard events land in small
// queues the game loop drains once per fixed step, so a click is never
// handled twice and a held key does not repeat its action. Pointer
// positions are converted from page pixels to game pixels using the
// canvas's own rectangle, so the game still lines up when the canvas
// is stretched by CSS to fill the window.

/** Wire the canvas and the keyboard up, and hand back the queues. */
export function createInput(canvas) {
  const input = {
    canvas,
    clicks: [],
    keys: [],
    pointer: { x: 0, y: 0, down: false },
    trail: [],
  };

  /** Page coordinates into game coordinates (1280x800 space). */
  function toGame(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    const at = toGame(event.clientX, event.clientY);
    input.pointer.x = at.x;
    input.pointer.y = at.y;
    input.pointer.down = true;
    input.clicks.push(at);
    if (canvas.setPointerCapture) {
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch (e) {
        void e; // capture is a nicety, not a requirement
      }
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    const at = toGame(event.clientX, event.clientY);
    input.pointer.x = at.x;
    input.pointer.y = at.y;
    input.trail.push(at);
    if (input.trail.length > 12) input.trail.shift();
  });

  function releasePointer(event) {
    const at = toGame(event.clientX, event.clientY);
    input.pointer.x = at.x;
    input.pointer.y = at.y;
    input.pointer.down = false;
  }
  canvas.addEventListener('pointerup', releasePointer);
  canvas.addEventListener('pointercancel', releasePointer);
  canvas.addEventListener('pointerleave', () => {
    input.pointer.down = false;
  });
  window.addEventListener('blur', () => {
    input.pointer.down = false;
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return; // held keys must not re-trigger toggles
    if (event.key === ' ') event.preventDefault();
    input.keys.push(event.key);
  });

  return input;
}

/** Drain the click queue: every pointer-down since the last step. */
export function takeClicks(input) {
  const out = input.clicks;
  input.clicks = [];
  return out;
}

/** Drain the key queue: every fresh key press since the last step. */
export function takeKeys(input) {
  const out = input.keys;
  input.keys = [];
  return out;
}

/** Drain the recent pointer trail, newest last (for hover effects). */
export function takeTrail(input) {
  const out = input.trail;
  input.trail = [];
  return out;
}
