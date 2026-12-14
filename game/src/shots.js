import { createGame, stageEncounter, stageOutcome, stageReturn } from './state.js';

export function stageShot(name, seed) {
  const game = createGame(seed);
  game.revealMap = true;
  if (name === 'play') stageEncounter(game);
  else if (name === 'return') stageReturn(game);
  else if (name === 'end') stageOutcome(game);
  return game;
}
