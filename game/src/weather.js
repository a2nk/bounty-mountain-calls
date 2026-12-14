const FRONT = ['clear', 'wind', 'snow', 'storm'];
const WEATHER = {
  clear: { icon: '☼', label: 'CLEAR', note: 'full sight · easy breath', stamina: 0, sight: 18 },
  wind: { icon: '»', label: 'CROSSWIND', note: 'foes close distance faster', stamina: 0, sight: 15 },
  snow: { icon: '*', label: 'DRIVING SNOW', note: 'short sight · climbing costs +1', stamina: 0, sight: 11 },
  storm: { icon: '!', label: 'SQUALL', note: 'short sight · lose 1 stamina each turn', stamina: 1, sight: 9 },
};

export function weatherAt(seed, region, turn) {
  const drift = ((seed >>> 4) + Math.floor(turn / 4) + region * 2) % FRONT.length;
  return WEATHER[FRONT[drift]];
}

export function visibilityRadius(game) {
  if (game.revealMap) return 40;
  const weather = weatherAt(game.seed, game.regionIndex, game.turn);
  const weatherSight = Math.max(20, weather.sight);
  if (game.regionIndex === 3 && !game.pack.includes('lantern')) return Math.min(weatherSight, 20);
  return weatherSight;
}
