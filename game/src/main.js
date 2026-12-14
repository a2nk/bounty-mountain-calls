import { bindInput } from './input.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import { createGame } from './state.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
let seed = Number.parseInt(params.get('seed') ?? '', 10);
if (!Number.isInteger(seed)) seed = Math.floor(Math.random() * 0x100000000);
seed >>>= 0;
let game = shot ? stageShot(shot, seed) : createGame(seed);

function redraw() {
  render(game);
  if (shot) window.__shotReady = true;
}

function newRun() {
  seed = (Math.floor(Math.random() * 0x100000000) ^ Date.now()) >>> 0;
  const url = new URL(window.location.href);
  url.searchParams.set('seed', String(seed));
  url.searchParams.delete('shot');
  window.history.replaceState({}, '', url);
  game = createGame(seed);
  redraw();
}

if (shot) {
  redraw();
} else {
  bindInput(game, redraw, newRun);
  redraw();
}
