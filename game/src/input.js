const DIRECTIONS = {
  ArrowUp: 'up', KeyW: 'up', KeyK: 'up',
  ArrowRight: 'right', KeyD: 'right', KeyL: 'right',
  ArrowDown: 'down', KeyS: 'down', KeyJ: 'down',
  ArrowLeft: 'left', KeyA: 'left', KeyH: 'left',
};
const GEAR_KEYS = ['rope', 'crampons', 'lantern', 'oilskin', 'bell', 'herbs'];

export function bindInput(game, redraw, newRun) {
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyR') {
      event.preventDefault();
      newRun();
      return;
    }
    if (event.repeat && !DIRECTIONS[event.code]) return;
    let action = null;
    if (DIRECTIONS[event.code]) action = { type: 'move', direction: DIRECTIONS[event.code] };
    else if (event.code === 'Enter' || event.code === 'Space') action = { type: 'start' };
    else if (event.code === 'KeyQ') action = { type: 'shove' };
    else if (event.code === 'KeyF') action = { type: 'brace' };
    else if (event.code === 'KeyT') action = { type: 'stone' };
    else if (event.code === 'KeyE') action = { type: 'interact' };
    else if (event.code === 'KeyU') action = { type: 'heal' };
    else if (event.code === 'KeyX') action = { type: 'drop' };
    else if (event.code === 'Period' || event.code === 'Numpad5') action = { type: 'rest' };
    else if (game.status === 'title' && /^Digit[1-6]$/.test(event.code)) {
      action = { type: 'select', item: GEAR_KEYS[Number(event.code.at(-1)) - 1] };
    }
    if (!action) return;
    event.preventDefault();
    act(game, action);
    redraw();
  });
  document.querySelector('#overlay').addEventListener('click', (event) => {
    if (event.target.closest('[data-start]')) {
      act(game, { type: 'start' });
      redraw();
    }
    const choice = event.target.closest('[data-gear]');
    if (choice) {
      act(game, { type: 'select', item: choice.dataset.gear });
      redraw();
    }
  });
  return { redraw };
}
import { act } from './state.js';

