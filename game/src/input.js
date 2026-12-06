// Keyboard and pointer input: raw events in, named actions out. This file
// knows nothing about screens or rules — main.js decides what each action
// means for the screen the game is on.
export const ACTION = {
  LETTER: 'letter',
  SERVE: 'serve',
  BACKSPACE: 'backspace',
  CLEAR: 'clear',
  START_TODAY: 'start-today',
  START_PRACTICE: 'start-practice',
  AGAIN: 'again',
  COPY: 'copy',
  MUTE: 'mute',
  TAP_TILE: 'tap-tile',
  TAP_ORDER: 'tap-order',
  SHOP_FRESH: 'shop-fresh',
  SHOP_CUSTOMER: 'shop-customer',
  SHOP_TIME: 'shop-time',
};

/**
 * Wire the canvas and the keyboard. `onAction(action, arg)` fires for every
 * game action; pointer taps resolve through `zoneAt(logicalX, logicalY)`,
 * which maps a point in the 1280x800 logical board to a zone id.
 */
export function wireInput(canvas, zoneAt, onAction) {
  // The canvas may be scaled to fit the window; scale the tap back to
  // logical board coordinates before asking which zone it landed in.
  const toLogical = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 800,
    };
  };

  canvas.addEventListener('pointerdown', (event) => {
    const point = toLogical(event);
    const zone = zoneAt(point.x, point.y);
    if (zone === null) return;
    event.preventDefault();
    if (zone.startsWith('tile-')) {
      onAction(ACTION.TAP_TILE, Number(zone.slice(5)));
    } else if (zone.startsWith('order-')) {
      onAction(ACTION.TAP_ORDER, Number(zone.slice(6)));
    } else {
      // Every other zone id is itself an action name.
      onAction(zone);
    }
  });

  window.addEventListener('keydown', (event) => {
    // Leave shortcuts with a modifier key alone.
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key;
    if (/^[a-zA-Z]$/.test(key)) {
      onAction(ACTION.LETTER, key.toUpperCase());
      event.preventDefault();
    } else if (key === 'Enter') {
      onAction(ACTION.SERVE);
      event.preventDefault();
    } else if (key === 'Backspace') {
      onAction(ACTION.BACKSPACE);
      event.preventDefault();
    } else if (key === 'Escape') {
      onAction(ACTION.CLEAR);
      event.preventDefault();
    } else if (key === 'm' || key === 'M') {
      onAction(ACTION.MUTE);
    }
  });
}
