import { GEAR_STASHES } from './gear.js';
import { regionRandom } from './rng.js';

export const MAP_WIDTH = 39;
export const MAP_HEIGHT = 17;

export const REGION_NAMES = [
  'The Last Hearth', 'Pinehook Switchback', 'The Broken Stair', 'Blueglass Shelf',
  'Whisperdark Cave', 'The Scree Choir', 'Stormshelf', 'The High Cairn', 'Homeward Gate',
];

export const QUESTS = [
  { kind: 'relic', noun: 'recover the Dawn Bell', marker: '*' },
  { kind: 'curse', noun: 'break the frost-bound curse', marker: '&' },
  { kind: 'beast', noun: 'drive out the whiteback beast', marker: 'B' },
];

export const HAZARDS = {
  1: { name: 'cliff ledge', glyph: '!', gear: 'rope' },
  2: { name: 'blue ice', glyph: '~', gear: 'crampons' },
  3: { name: 'dark cave', glyph: 'd', gear: 'lantern' },
  4: { name: 'storm shelf', glyph: 's', gear: 'oilskin' },
  5: { name: 'beast trail', glyph: 'b', gear: 'bell' },
};

const DIRECTIONS = [
  { dx: 0, dy: -1 }, { dx: 1, dy: 0 }, { dx: 0, dy: 1 }, { dx: -1, dy: 0 },
];

function chooseQuest(random) {
  return { ...QUESTS[Math.floor(random() * QUESTS.length)], region: 4 + Math.floor(random() * 3) };
}

function inside(x, y) {
  return x > 0 && x < MAP_WIDTH - 1 && y > 0 && y < MAP_HEIGHT - 1;
}

function createRegion(seed, index, quest, altered = false) {
  const random = regionRandom(seed, index);
  const tiles = Array.from({ length: MAP_HEIGHT }, () => Array(MAP_WIDTH).fill('.'));
  const elevations = Array.from({ length: MAP_HEIGHT }, () => Array(MAP_WIDTH).fill(index * 280));
  for (let x = 0; x < MAP_WIDTH; x += 1) {
    tiles[0][x] = '#';
    tiles[MAP_HEIGHT - 1][x] = '#';
  }
  for (let y = 0; y < MAP_HEIGHT; y += 1) {
    tiles[y][0] = '#';
    tiles[y][MAP_WIDTH - 1] = '#';
  }
  tiles[0][19] = index < 8 ? '.' : '#';
  tiles[MAP_HEIGHT - 1][19] = index > 0 ? '.' : '#';

  for (let y = 1; y < MAP_HEIGHT - 1; y += 1) {
    for (let x = 1; x < MAP_WIDTH - 1; x += 1) {
      const ridge = Math.max(0, 4 - Math.abs(x - 19));
      elevations[y][x] = index * 280 + ridge * 14 + (y < 8 ? 12 : 0) + Math.floor(random() * 13);
      const terrain = random();
      if (terrain < 0.075) tiles[y][x] = '#';
      else if (terrain < 0.235) tiles[y][x] = 'Y';
      else if (terrain < 0.385) tiles[y][x] = ',';
      else if (terrain < 0.525) tiles[y][x] = '^';
      else if (terrain < 0.665) tiles[y][x] = ':';
      else if (terrain < 0.755) tiles[y][x] = '~';
      else if (terrain < 0.825) tiles[y][x] = '"';
    }
  }

  // Keep the summit trail, exits and gear spurs connected through the dense terrain.
  for (let y = 1; y < MAP_HEIGHT - 1; y += 1) {
    for (let x = 18; x <= 20; x += 1) tiles[y][x] = '.';
  }
  for (let x = 2; x < MAP_WIDTH - 2; x += 1) tiles[8][x] = x % 4 === 0 ? ',' : '.';
  for (const stash of GEAR_STASHES.filter((entry) => entry.region === index)) {
    const stepX = Math.sign(stash.x - 19);
    for (let x = 19; x !== stash.x; x += stepX) tiles[stash.y][x] = '.';
    tiles[stash.y][stash.x] = '.';
  }

  // Each region has a dominant landmark threaded into the trail.
  const motifs = ['^', 'Y', '~', '=', 'd', '%', 's', '^', ','];
  const motif = motifs[index];
  for (let n = 0; n < 8; n += 1) {
    const x = n < 4 ? 5 + n * 2 : 25 + (n - 4) * 2;
    const y = 3 + (n % 4) * 3;
    if (inside(x, y) && tiles[y][x] !== '#') tiles[y][x] = motif;
  }
  if (index >= 1 && index <= 5) {
    const hazard = HAZARDS[index];
    tiles[8][19] = hazard.glyph;
  } else if (index === 6) tiles[8][19] = '=';

  const stashes = GEAR_STASHES.filter((stash) => stash.region === index);
  for (const stash of stashes) tiles[stash.y][stash.x] = '+';

  if (quest.region === index && !altered) {
    tiles[4][19] = quest.marker;
    if (quest.kind === 'beast') tiles[5][19] = '.';
  }
  let shortcut = null;
  if (altered) {
    if (index === 1) {
      for (let x = 24; x < 29; x += 1) tiles[10][x] = '#';
    } else if (index === 2) {
      for (let x = 7; x < 15; x += 1) tiles[7][x] = '=';
    } else if (index === 3) {
      for (let y = 5; y < 11; y += 1) tiles[y][29] = '.';
      tiles[8][29] = ':';
      shortcut = { x: 29, y: 8 };
    }
  }
  return { index, name: REGION_NAMES[index], tiles, elevations, altered, shortcut };
}

export function createWorld(seed) {
  const random = regionRandom(seed, 99);
  const quest = chooseQuest(random);
  const regions = Array.from({ length: 9 }, (_, index) => createRegion(seed, index, quest));
  return { seed: seed >>> 0, quest, regions, stashes: GEAR_STASHES.map((stash) => ({ ...stash, taken: false })) };
}

export function updatePass(world) {
  for (const region of world.regions) {
    const updated = createRegion(world.seed, region.index, world.quest, true);
    region.tiles = updated.tiles;
    region.altered = true;
    region.shortcut = updated.shortcut;
  }
}

export function getTile(region, x, y) {
  return region.tiles[y]?.[x] ?? '#';
}

export function setTile(region, x, y, glyph) {
  if (inside(x, y)) region.tiles[y][x] = glyph;
}

export function getElevation(region, x, y) {
  return region.elevations[y]?.[x] ?? 0;
}

export function neighborPositions(x, y) {
  return DIRECTIONS.map(({ dx, dy }) => ({ x: x + dx, y: y + dy }));
}
