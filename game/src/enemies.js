import { MAP_WIDTH, MAP_HEIGHT, getTile } from './world.js';
import { weatherAt } from './weather.js';

export const ENEMY_TYPES = {
  wolf: { name: 'ridge wolf', glyph: 'w', icon: '↗', hp: 3, intent: 'stalks, then pounces' },
  goat: { name: 'horned goat', glyph: 'g', icon: '!', hp: 4, intent: 'lowers horns for a charge' },
  wraith: { name: 'ice wraith', glyph: 'W', icon: '◉', hp: 3, intent: 'reaches through the cold' },
  bandit: { name: 'pass bandit', glyph: 'b', icon: '$', hp: 4, intent: 'circles, looking for your pack' },
  beast: { name: 'whiteback beast', glyph: 'B', icon: '‼', hp: 8, intent: 'gathers itself to maul' },
};

const SPAWNS = [
  { x: 8, y: 5 }, { x: 29, y: 6 }, { x: 9, y: 12 }, { x: 30, y: 12 },
  { x: 19, y: 6 }, { x: 22, y: 10 },
];

export function createEnemies(seed, regionIndex, quest) {
  const enemies = [];
  for (let n = 0; n < 2; n += 1) {
    const id = (seed + regionIndex * 17 + n * 31) >>> 0;
    const type = ['wolf', 'goat', 'wraith', 'bandit'][(id + n) % 4];
    const spawn = SPAWNS[(id >>> 3) % SPAWNS.length];
    enemies.push({ id: `${regionIndex}-${n}`, type, x: spawn.x, y: spawn.y, hp: ENEMY_TYPES[type].hp, cooldown: n, distracted: 0, windup: false });
  }
  if (quest.kind === 'beast' && quest.region === regionIndex) {
    enemies.push({ id: 'quest-beast', type: 'beast', x: 19, y: 4, hp: ENEMY_TYPES.beast.hp, cooldown: 0, distracted: 0, windup: false, quest: true });
  }
  return enemies;
}

function clearTile(game, enemy, x, y) {
  if (x <= 0 || x >= MAP_WIDTH - 1 || y <= 0 || y >= MAP_HEIGHT - 1 || getTile(game.world.regions[game.regionIndex], x, y) === '#') return false;
  if (game.player.x === x && game.player.y === y) return false;
  return !game.enemies.some((other) => other !== enemy && other.hp > 0 && other.x === x && other.y === y);
}

export function enemyIntent(enemy) {
  const type = ENEMY_TYPES[enemy.type];
  if (enemy.distracted > 0) return { icon: '…', title: 'turns aside', detail: 'stone skipping somewhere close' };
  if (enemy.windup || enemy.type === 'goat') return { icon: type.icon, title: enemy.windup ? 'CHARGES NOW' : 'sets its horns', detail: type.intent };
  return { icon: type.icon, title: type.name, detail: type.intent };
}

function moveToward(game, enemy, options = {}) {
  const dx = Math.sign(game.player.x - enemy.x);
  const dy = Math.sign(game.player.y - enemy.y);
  const axes = Math.abs(game.player.x - enemy.x) > Math.abs(game.player.y - enemy.y)
    ? [{ x: dx, y: 0 }, { x: 0, y: dy }]
    : [{ x: 0, y: dy }, { x: dx, y: 0 }];
  for (const axis of axes) {
    if (axis.x === 0 && axis.y === 0) continue;
    const nx = enemy.x + axis.x;
    const ny = enemy.y + axis.y;
    if (options.avoidPlayer && nx === game.player.x && ny === game.player.y) continue;
    if (clearTile(game, enemy, nx, ny)) {
      enemy.x = nx;
      enemy.y = ny;
      return true;
    }
  }
  return false;
}

function strike(game, enemy, damage, message) {
  if (game.player.braced) {
    damage = Math.max(0, damage - 2);
    game.player.braced = false;
    game.log('Your brace absorbs the blow.');
  }
  if (damage > 0) game.player.hp = Math.max(0, game.player.hp - damage);
  game.log(`${message}${damage ? ` (-${damage} heart${damage > 1 ? 's' : ''})` : ' (held)'}`);
}

export function takeEnemyTurns(game) {
  const weather = weatherAt(game.seed, game.regionIndex, game.turn);
  const windPush = weather.label === 'CROSSWIND' ? 2 : 0;
  const whiteout = weather.label === 'DRIVING SNOW' || weather.label === 'SQUALL';
  for (const enemy of game.enemies) {
    if (enemy.hp <= 0) continue;
    if (enemy.distracted > 0) {
      enemy.distracted -= 1;
      if (enemy.distracted === 0) game.log(`The ${ENEMY_TYPES[enemy.type].name} finds your trail again.`);
      continue;
    }
    const distance = Math.abs(game.player.x - enemy.x) + Math.abs(game.player.y - enemy.y);
    if (distance === 1) {
      if (enemy.type === 'wolf' && enemy.cooldown % 2 === 0) {
        enemy.windup = true;
        game.log('The ridge wolf coils to spring.');
      } else if (enemy.type === 'goat' && !enemy.windup) {
        enemy.windup = true;
        game.log('The horned goat lowers its head.');
      } else if (enemy.type === 'bandit' && game.pack.length > 0 && enemy.cooldown % 2 === 0) {
        const stolen = game.pack.pop();
        game.log(`The bandit snatches your ${stolen}.`);
        strike(game, enemy, 1, 'The bandit kicks you away');
      } else {
        const damage = enemy.type === 'beast' ? 3 : enemy.type === 'wraith' ? 2 : enemy.type === 'goat' ? 2 : 1;
        strike(game, enemy, damage, `${ENEMY_TYPES[enemy.type].name} strikes`);
        if (enemy.type === 'wraith') game.player.stamina = Math.max(0, game.player.stamina - 2);
        if (enemy.type === 'goat') {
          const dx = Math.sign(game.player.x - enemy.x);
          const dy = Math.sign(game.player.y - enemy.y);
          const px = game.player.x + dx;
          const py = game.player.y + dy;
          if (clearTile(game, enemy, px, py)) { game.player.x = px; game.player.y = py; }
        }
        enemy.windup = false;
      }
    } else if (enemy.type === 'wraith') {
      if (distance <= (whiteout ? 4 : 5) && (game.turn + enemy.cooldown) % 2 === 0) {
        game.player.stamina = Math.max(0, game.player.stamina - (weather.label === 'SQUALL' ? 2 : 1));
        game.log('The wraith drains the warmth from your breath.');
      } else if (distance < 9) moveToward(game, enemy);
    } else if (enemy.type === 'bandit') {
      if (distance < 8 && (game.turn + enemy.cooldown) % 2 === 0) moveToward(game, enemy, { avoidPlayer: true });
      else if (distance <= 2) moveToward(game, enemy, { avoidPlayer: true });
    } else if (enemy.type === 'goat' && enemy.windup) {
      const dx = Math.sign(game.player.x - enemy.x);
      const dy = Math.sign(game.player.y - enemy.y);
      for (let n = 0; n < 2; n += 1) {
        const nx = enemy.x + dx;
        const ny = enemy.y + dy;
        if (nx === game.player.x && ny === game.player.y) {
          strike(game, enemy, 2, 'The goat’s charge catches you');
          enemy.windup = false;
          break;
        }
        if (!clearTile(game, enemy, nx, ny)) break;
        enemy.x = nx;
        enemy.y = ny;
      }
    } else if (enemy.type === 'wolf') {
      if (distance < 9 + windPush) moveToward(game, enemy);
      if (enemy.windup) {
        if (Math.abs(game.player.x - enemy.x) + Math.abs(game.player.y - enemy.y) === 1) strike(game, enemy, 2, 'The wolf pounces');
        enemy.windup = false;
      }
    } else if (distance < 8 + windPush) {
      moveToward(game, enemy);
    }
    enemy.cooldown += 1;
  }
  if (game.player.hp <= 0) game.status = 'dead';
}

export function livingEnemies(enemies) {
  return enemies.filter((enemy) => enemy.hp > 0);
}
