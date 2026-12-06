// Keyboard and pointer input: raw events in, named actions out. main.js
// decides what each action does for the screen the game is on.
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
 * game action; pointer taps resolve through `zoneAt(logicalX, logicalY)`.
 */
export function wireInput(canvas, zoneAt, onAction) {
  const toLogical = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 800,
    };
  };

  canvas.addEventListener('pointerdown', (event) => {
    const { x, y } = toLogical(event);
    const zone = zoneAt(x, y);
    if (!zone) return;
    event.preventDefault();
    if (zone.startsWith('tile-')) onAction(ACTION.TAP_TILE, Number(zone.slice(5)));
    else if (zone.startsWith('order-')) onAction(ACTION.TAP_ORDER, Number(zone.slice(6)));
    else onAction(zone);
  });

  window.addEventListener('keydown', (event) => {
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
