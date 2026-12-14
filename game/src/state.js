import { canCarry, GEAR, PACK_LIMIT, packWeight } from './gear.js';
import { createEnemies, ENEMY_TYPES, enemyIntent, livingEnemies, takeEnemyTurns } from './enemies.js';
import { weatherAt } from './weather.js';
import { createWorld, getElevation, getTile, HAZARDS, MAP_HEIGHT, MAP_WIDTH, setTile, updatePass } from './world.js';

const FACING = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };
const COOLDOWNS = { shove: 0, brace: 0, stone: 0 };

function addLog(game, message) {
  game.logEntries.unshift(message);
  game.logEntries.length = Math.min(game.logEntries.length, 7);
}

function createPlayer() {
  return { x: 19, y: 15, hp: 12, maxHp: 12, stamina: 10, maxStamina: 10, facing: 'up', braced: false, cooldowns: { ...COOLDOWNS }, stones: 3 };
}

export function createGame(seed, startingGear = ['rope']) {
  const world = createWorld(seed);
  const player = createPlayer();
  const game = {
    seed: seed >>> 0, world, quest: world.quest, regionIndex: 0, player, pack: [],
    turn: 0, status: 'title', objectiveDone: false, changed: false, outcome: null,
    enemies: [], enemiesByRegion: Array.from({ length: 9 }, (_, index) => createEnemies(seed, index, world.quest)),
    logEntries: [], message: '', startingGear: [...startingGear], stashTaken: new Set(),
    noise: 0, objectiveActivated: false,
  };
  for (const item of startingGear) {
    if (GEAR[item] && canCarry(game.pack, item)) game.pack.push(item);
  }
  game.log = (message) => addLog(game, message);
  game.enemies = game.enemiesByRegion[0];
  addLog(game, 'The pass opens north. Your clue is true; the weather is not kind.');
  return game;
}

export function beginRun(game) {
  if (game.status !== 'title') return;
  game.status = 'playing';
  addLog(game, `You shoulder ${game.pack.map((item) => GEAR[item].name).join(' + ') || 'an empty pack'}.`);
}

export function toggleStartingGear(game, item) {
  if (game.status !== 'title' || !GEAR[item]) return;
  if (game.startingGear.includes(item)) {
    game.startingGear = game.startingGear.filter((chosen) => chosen !== item);
  } else if (canCarry(game.startingGear, item)) {
    game.startingGear.push(item);
  } else {
    addLog(game, `That choice exceeds the ${PACK_LIMIT}-weight pack.`);
  }
  game.pack = [...game.startingGear];
}

function finish(game, outcome) {
  game.status = 'ended';
  game.outcome = outcome;
  if (outcome === 'home') addLog(game, 'You reach the hearth. The mountain releases its hold.');
  else addLog(game, 'The pass takes you. Your trail ends here.');
}

function completeQuest(game) {
  if (game.objectiveDone) return;
  game.objectiveDone = true;
  updatePass(game.world);
  game.changed = true;
  game.enemiesByRegion = game.enemiesByRegion.map((enemies) => enemies);
  game.enemies = game.enemiesByRegion[game.regionIndex];
  addLog(game, 'The mountain breaks loose: avalanche, flood, rockfall. The return trail is changed.');
}

function transition(game, direction) {
  const next = game.regionIndex + direction;
  if (next < 0 || next >= 9) return false;
  game.regionIndex = next;
  game.enemies = game.enemiesByRegion[next];
  game.player.y = direction > 0 ? MAP_HEIGHT - 2 : 1;
  game.player.x = 19;
  addLog(game, `Region ${next + 1}/9 · ${game.world.regions[next].name}.`);
  if (game.objectiveDone && next < 4) addLog(game, 'The old trail is buried; follow the gold-marked shortcut.');
  return true;
}

function moveActor(game, dx, dy) {
  const { player } = game;
  const nx = player.x + dx;
  const ny = player.y + dy;
  if (ny < 1 && dx === 0) return transition(game, 1);
  if (ny >= MAP_HEIGHT - 1 && dx === 0) {
    if (game.regionIndex === 0 && game.objectiveDone) {
      finish(game, 'home');
      return true;
    }
    return transition(game, -1);
  }
  if (nx < 1 || nx >= MAP_WIDTH - 1 || ny < 1 || ny >= MAP_HEIGHT - 1) return false;
  const region = game.world.regions[game.regionIndex];
  const tile = getTile(region, nx, ny);
  if (tile === '#') {
    addLog(game, 'Rockfall blocks that way.');
    return false;
  }
  const enemy = livingEnemies(game.enemies).find((foe) => foe.x === nx && foe.y === ny);
  if (enemy) {
    const highGround = getElevation(region, player.x, player.y) > getElevation(region, enemy.x, enemy.y);
    const damage = highGround ? 3 : 2;
    enemy.hp = Math.max(0, enemy.hp - damage);
    addLog(game, `You strike the ${ENEMY_TYPES[enemy.type].name} for ${damage}.`);
    if (enemy.hp === 0) {
      addLog(game, `${ENEMY_TYPES[enemy.type].name} falls.`);
      if (enemy.quest && game.quest.kind === 'beast') completeQuest(game);
    }
    return true;
  }

  const here = getElevation(region, player.x, player.y);
  const there = getElevation(region, nx, ny);
  const climb = Math.max(0, there - here);
  const weather = weatherAt(game.seed, game.regionIndex, game.turn);
  let cost = 1 + (climb > 8 ? 1 : 0) + (weather.label === 'DRIVING SNOW' && climb > 0 ? 1 : 0);
  if (tile === '=') cost += 1;
  if (game.player.stamina < cost) {
    addLog(game, 'Not enough stamina to climb; rest or take the lower route.');
    return false;
  }
  player.stamina -= cost;
  if (there < here - 8) {
    player.stamina = Math.min(player.maxStamina, player.stamina + 1);
    game.noise += 2;
    addLog(game, 'You descend fast; scree clatters and draws every ear.');
  }
  player.x = nx;
  player.y = ny;
  player.facing = dx < 0 ? 'left' : dx > 0 ? 'right' : dy < 0 ? 'up' : 'down';
  if (tile === '%') {
    game.noise += 2;
    for (const foe of livingEnemies(game.enemies)) foe.distracted = Math.max(0, foe.distracted - 1);
    addLog(game, 'Scree rattles underfoot. The pass hears you.');
  }
  if (tile === '^') addLog(game, 'You take the high ground; the next strike has the advantage.');
  const hazard = Object.values(HAZARDS).find((entry) => entry.glyph === tile);
  if (hazard) resolveHazard(game, hazard);
  if (tile === '~' && !game.pack.includes('crampons')) {
    const [sx, sy] = FACING[player.facing];
    const slideTile = getTile(region, player.x + sx, player.y + sy);
    if (slideTile !== '#' && slideTile !== undefined && !livingEnemies(game.enemies).some((foe) => foe.x === player.x + sx && foe.y === player.y + sy)) {
      player.x += sx;
      player.y += sy;
      addLog(game, 'The ice takes your feet: you slide one tile.');
    }
  }
  pickupGear(game);
  checkObjective(game);
  return true;
}

function resolveHazard(game, hazard) {
  const prepared = game.pack.includes(hazard.gear);
  if (prepared) {
    addLog(game, `${GEAR[hazard.gear].name} opens a safe way across the ${hazard.name}.`);
    return;
  }
  if (hazard.gear === 'lantern') {
    addLog(game, 'Darkness closes in. A lantern would reveal the cave route.');
  } else if (hazard.gear === 'bell') {
    addLog(game, 'The beast trail is live; a bell would send it fleeing.');
    const beast = livingEnemies(game.enemies).find((enemy) => enemy.type === 'beast');
    if (beast) beast.windup = true;
    else game.player.stamina = Math.max(0, game.player.stamina - 1);
  } else {
    game.player.hp = Math.max(0, game.player.hp - 1);
    game.player.stamina = Math.max(0, game.player.stamina - 1);
    addLog(game, `The ${hazard.name} bites hard. ${GEAR[hazard.gear].name} would make a safe crossing.`);
  }
}

function pickupGear(game) {
  const stash = game.world.stashes.find((item) => !game.stashTaken.has(item.item) && item.region === game.regionIndex && item.x === game.player.x && item.y === game.player.y);
  if (!stash) return;
  if (!canCarry(game.pack, stash.item)) {
    addLog(game, `${GEAR[stash.item].name} is too heavy for this pack. Drop something with X.`);
    return;
  }
  game.pack.push(stash.item);
  game.stashTaken.add(stash.item);
  addLog(game, `Found ${GEAR[stash.item].name} (${GEAR[stash.item].weight} weight).`);
}

function checkObjective(game) {
  if (game.objectiveDone || game.regionIndex !== game.quest.region) return;
  if (game.quest.kind === 'relic' && game.player.x === 19 && game.player.y === 4) {
    game.objectiveActivated = true;
    addLog(game, 'The Dawn Bell is yours. Its note rolls down the valley.');
    completeQuest(game);
  } else if (game.quest.kind === 'curse' && game.player.x === 19 && game.player.y === 4 && !game.objectiveActivated) {
    game.objectiveActivated = true;
    addLog(game, 'You break the curse-mark. The ice begins to groan.');
    completeQuest(game);
  }
}

function tick(game) {
  game.turn += 1;
  for (const ability of Object.keys(game.player.cooldowns)) {
    game.player.cooldowns[ability] = Math.max(0, game.player.cooldowns[ability] - 1);
  }
  const weather = weatherAt(game.seed, game.regionIndex, game.turn);
  if (weather.stamina) {
    game.player.stamina = Math.max(0, game.player.stamina - weather.stamina);
    addLog(game, 'The squall steals a breath (−1 stamina).');
  }
  takeEnemyTurns(game);
  if (game.player.hp <= 0) finish(game, 'fallen');
  if (game.player.hp === 0) game.status = 'ended';
}

function facingEnemy(game) {
  const [dx, dy] = FACING[game.player.facing];
  return livingEnemies(game.enemies).find((enemy) => enemy.x === game.player.x + dx && enemy.y === game.player.y + dy);
}

function ability(game, name) {
  const player = game.player;
  if (name === 'shove') {
    if (player.cooldowns.shove) return addLog(game, `Shove cools for ${player.cooldowns.shove} more turn(s).`);
    const enemy = facingEnemy(game);
    if (!enemy) return addLog(game, 'No foe in front to shove.');
    const [dx, dy] = FACING[player.facing];
    const nx = enemy.x + dx;
    const ny = enemy.y + dy;
    enemy.hp = Math.max(0, enemy.hp - 1);
    enemy.distracted = 1;
    if (nx > 0 && nx < MAP_WIDTH - 1 && ny > 0 && ny < MAP_HEIGHT - 1 && getTile(game.world.regions[game.regionIndex], nx, ny) !== '#' && !livingEnemies(game.enemies).some((foe) => foe !== enemy && foe.x === nx && foe.y === ny)) {
      enemy.x = nx;
      enemy.y = ny;
    }
    player.cooldowns.shove = 3;
    addLog(game, `You shove the ${ENEMY_TYPES[enemy.type].name} off line.`);
    if (enemy.hp === 0 && enemy.quest) completeQuest(game);
  } else if (name === 'brace') {
    if (player.cooldowns.brace) return addLog(game, `Brace cools for ${player.cooldowns.brace} more turn(s).`);
    player.braced = true;
    player.stamina = Math.min(player.maxStamina, player.stamina + 1);
    player.cooldowns.brace = 3;
    addLog(game, 'You brace: next incoming blow is blunted.');
  } else if (name === 'stone') {
    if (player.cooldowns.stone) return addLog(game, `Stone cools for ${player.cooldowns.stone} more turn(s).`);
    if (player.stones <= 0) return addLog(game, 'No throwing stones remain.');
    const enemy = livingEnemies(game.enemies).sort((a, b) => (Math.abs(a.x - player.x) + Math.abs(a.y - player.y)) - (Math.abs(b.x - player.x) + Math.abs(b.y - player.y)))[0];
    player.stones -= 1;
    player.cooldowns.stone = 4;
    if (enemy) enemy.distracted = 2;
    addLog(game, enemy ? `Your stone skips wide; the ${ENEMY_TYPES[enemy.type].name} turns toward the sound.` : 'Your stone rings off empty rock.');
  } else if (name === 'heal') {
    if (!game.pack.includes('herbs')) return addLog(game, 'No herbs in your pack.');
    if (player.hp === player.maxHp) return addLog(game, 'You are already whole.');
    player.hp = Math.min(player.maxHp, player.hp + 3);
    game.pack.splice(game.pack.indexOf('herbs'), 1);
    addLog(game, 'Bitter herbs restore three hearts.');
  } else if (name === 'drop') {
    const item = game.pack.pop();
    if (!item) return addLog(game, 'Your pack is already empty.');
    game.world.stashes.push({ region: game.regionIndex, x: player.x, y: player.y, item, taken: false });
    addLog(game, `You set down ${GEAR[item].name}; travel light.`);
  }
}

export function act(game, action) {
  if (game.status === 'title' && action.type === 'select') {
    toggleStartingGear(game, action.item);
    return;
  }
  if (game.status === 'title' && action.type === 'start') {
    beginRun(game);
    return;
  }
  if (game.status !== 'playing') return;
  let didAction = false;
  if (action.type === 'move') {
    const [dx, dy] = FACING[action.direction] ?? [0, 0];
    didAction = moveActor(game, dx, dy);
  } else if (action.type === 'shove' || action.type === 'brace' || action.type === 'stone' || action.type === 'heal' || action.type === 'drop') {
    ability(game, action.type);
    didAction = true;
  } else if (action.type === 'rest') {
    game.player.stamina = Math.min(game.player.maxStamina, game.player.stamina + 3);
    addLog(game, 'You stop to breathe. The mountain keeps moving.');
    didAction = true;
  } else if (action.type === 'interact') {
    checkObjective(game);
    if (!game.objectiveDone) addLog(game, 'Nothing here answers your call.');
    didAction = true;
  }
  if (didAction && game.status === 'playing') tick(game);
  if (game.status === 'playing' && game.player.hp <= 0) finish(game, 'fallen');
}

export function resetGame(seed) {
  return createGame(seed);
}

export function clueFor(game) {
  const direction = game.objectiveDone ? 'SOUTH' : 'NORTH';
  const region = game.objectiveDone ? 1 : game.quest.region + 1;
  const name = game.world.regions[region - 1].name;
  return game.objectiveDone
    ? `TRUE CLUE · Go ${direction} to Region ${region}/9 (${name}); the hearth is your only way home.`
    : `TRUE CLUE · Go ${direction} to Region ${region}/9 (${name}); the ${game.quest.kind === 'relic' ? 'relic' : game.quest.kind === 'curse' ? 'curse-mark' : 'beast'} is there.`;
}

export function intentsFor(game) {
  return livingEnemies(game.enemies).slice(0, 4).map((enemy) => ({ ...enemyIntent(enemy), enemy }));
}

export function stageEncounter(game) {
  beginRun(game);
  game.regionIndex = 3;
  game.player.x = 19;
  game.player.y = 10;
  game.turn = 17;
  game.enemies = game.enemiesByRegion[3].filter((enemy) => !enemy.quest);
  game.enemies[0] = { id: 'shot-wolf', type: 'wolf', x: 19, y: 8, hp: 3, cooldown: 1, distracted: 0, windup: true };
  game.enemies[1] = { id: 'shot-goat', type: 'goat', x: 25, y: 10, hp: 4, cooldown: 0, distracted: 0, windup: false };
  game.player.hp = 8;
  game.player.stamina = 5;
  addLog(game, 'The wolf blocks the stair; the goat is winding up beyond it.');
}

export function stageReturn(game) {
  beginRun(game);
  game.regionIndex = 3;
  game.player.x = 19;
  game.player.y = 10;
  game.turn = 42;
  completeQuest(game);
  game.enemies = game.enemiesByRegion[5].filter((enemy) => !enemy.quest);
  game.player.hp = 9;
  game.player.stamina = 4;
  addLog(game, 'You turn south into the broken return pass.');
}

export function stageOutcome(game) {
  stageReturn(game);
  game.regionIndex = 0;
  game.player.x = 19;
  game.player.y = 15;
  game.enemies = game.enemiesByRegion[0];
  game.turn = 67;
  finish(game, 'home');
}

export function runSummary(game) {
  return {
    title: game.outcome === 'home' ? 'HOME, AT LAST' : 'LOST TO THE MOUNTAIN',
    turns: game.turn,
    quest: game.quest.noun,
    region: `${game.regionIndex + 1}/9 · ${game.world.regions[game.regionIndex].name}`,
    gear: game.pack.map((item) => GEAR[item].name).join(', ') || 'none',
    weight: packWeight(game.pack),
  };
}
