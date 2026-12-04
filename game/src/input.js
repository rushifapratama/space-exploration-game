// STARLIGHT DRIFT — input: keyboard and mouse, one place.
//
// The game reads this, never the DOM directly. Keys are held state (thrust,
// turn, brake); the rest are one-shot hooks the controller fills in: start,
// scan, survey, restart, pause, mute, and a click with its canvas position.

const HANDLED_KEYS = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ',
  'w', 'a', 's', 'd', 'e', 'r', 'm', 'p', 'Enter',
]);

/** Attach listeners to `canvas`; `hooks` is filled in by the controller. */
export function createInput(canvas, hooks) {
  const keys = new Set();
  let lastClick = null;

  function codeOf(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }

  function onKeyDown(event) {
    const code = codeOf(event);
    if (HANDLED_KEYS.has(event.key) || HANDLED_KEYS.has(code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(code);
    if (hooks.onGesture) hooks.onGesture();
    if (code === 'Enter' && hooks.onStart) hooks.onStart();
    if (code === ' ' && hooks.onScan) hooks.onScan();
    if (code === 'e' && hooks.onSurvey) hooks.onSurvey();
    if (code === 'r' && hooks.onRestart) hooks.onRestart();
    if (code === 'p' && hooks.onPause) hooks.onPause();
    if (code === 'm' && hooks.onMute) hooks.onMute();
  }

  function onKeyUp(event) {
    keys.delete(codeOf(event));
  }

  function onMouseDown(event) {
    if (hooks.onGesture) hooks.onGesture();
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    lastClick = { x, y };
    if (hooks.onClick) hooks.onClick(x, y);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    /** The held-key state the physics reads each frame. */
    held() {
      return {
        left: keys.has('ArrowLeft') || keys.has('a'),
        right: keys.has('ArrowRight') || keys.has('d'),
        thrust: keys.has('ArrowUp') || keys.has('w'),
        brake: keys.has('ArrowDown') || keys.has('s'),
      };
    },
    /** The last mouse click in canvas pixels, or null. */
    lastClick() {
      return lastClick;
    },
    /** Forget every held key (on focus loss, so the ship stops by itself). */
    clear() {
      keys.clear();
    },
  };
}
