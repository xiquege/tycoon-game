// Mouse and keyboard input: the game polls clicks once per step, so a
// click is never read twice and never lost between frames.

export function createInput(canvas) {
  const input = {
    x: 0,
    y: 0,
    inside: false,
    clicks: [],
    keys: new Set(),
    pressed: new Set(),
  };
  const toGameCoords = (e) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (canvas.width / r.width),
      y: (e.clientY - r.top) * (canvas.height / r.height),
    };
  };
  canvas.addEventListener('mousemove', (e) => {
    const p = toGameCoords(e);
    input.x = p.x;
    input.y = p.y;
    input.inside = true;
  });
  canvas.addEventListener('mouseleave', () => { input.inside = false; });
  canvas.addEventListener('mousedown', (e) => {
    const p = toGameCoords(e);
    input.x = p.x;
    input.y = p.y;
    input.clicks.push({ x: p.x, y: p.y, button: e.button });
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    input.keys.add(e.key);
    input.pressed.add(e.key);
    if ([' ', 'ArrowUp', 'ArrowDown'].includes(e.key)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.key));
  window.addEventListener('blur', () => input.keys.clear());
  return input;
}

/** Take and clear the clicks queued since the last step. */
export function takeClicks(input) {
  const clicks = input.clicks;
  input.clicks = [];
  return clicks;
}

/** Take and clear keys pressed since the last step. */
export function takeKeys(input) {
  const keys = input.pressed;
  input.pressed = new Set();
  return keys;
}
