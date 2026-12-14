import { GEAR, PACK_LIMIT, packWeight, STARTING_GEAR } from './gear.js';
import { ENEMY_TYPES, livingEnemies } from './enemies.js';
import { visibilityRadius, weatherAt } from './weather.js';
import { getElevation, getTile, HAZARDS, MAP_HEIGHT, MAP_WIDTH } from './world.js';
import { clueFor, intentsFor, runSummary } from './state.js';

const $ = (selector) => document.querySelector(selector);
const glyphClasses = {
  '#': 'wall', '.': 'floor', '^': 'high', ':': 'scree', '%': 'scree',
  '~': 'ice', '=': 'water', 'd': 'cave', 's': 'cliff', '!': 'cliff',
  'Y': 'pine', ',': 'snow', '"': 'snow',
  '*': 'objective', '&': 'objective', 'B': 'boss', '+': 'gear',
};

function esc(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function renderMap(game) {
  const region = game.world.regions[game.regionIndex];
  const radius = visibilityRadius(game);
  const enemies = livingEnemies(game.enemies);
  const cells = [];
  for (let y = 0; y < MAP_HEIGHT; y += 1) {
    for (let x = 0; x < MAP_WIDTH; x += 1) {
      let glyph = getTile(region, x, y);
      let className = glyphClasses[glyph] ?? 'floor';
      const isVisible = Math.abs(x - game.player.x) + Math.abs(y - game.player.y) <= radius;
      if (game.player.x === x && game.player.y === y) {
        glyph = '@';
        className = 'hero';
      } else if (!isVisible) {
        glyph = '·';
        className = 'fog';
      } else {
        const enemy = enemies.find((foe) => foe.x === x && foe.y === y);
        const stash = game.world.stashes.find((item) => !game.stashTaken.has(item.item) && item.region === game.regionIndex && item.x === x && item.y === y);
        if (enemy) {
          glyph = ENEMY_TYPES[enemy.type].glyph;
          className = enemy.type === 'beast' ? 'boss' : 'enemy';
        } else if (stash) {
          glyph = GEAR[stash.item].glyph;
          className = 'gear';
        } else if (region.shortcut?.x === x && region.shortcut?.y === y) {
          glyph = ':';
          className = 'shortcut';
        }
      }
      cells.push(`<span class="cell ${className}">${esc(glyph)}</span>`);
    }
  }
  $('#map').innerHTML = cells.join('');
  $('#map').setAttribute('aria-label', `Region ${game.regionIndex + 1} map, player at ${game.player.x}, ${game.player.y}`);
}

function renderTitle(game) {
  const overlay = $('#overlay');
  overlay.hidden = game.status !== 'title' && game.status !== 'ended';
  if (game.status === 'title') {
    const gearButtons = STARTING_GEAR.map((item, index) => {
      const selected = game.startingGear.includes(item);
      return `<span class="choice ${selected ? 'selected' : ''}" data-gear="${item}">${index + 1} ${GEAR[item].name} · ${GEAR[item].weight}w ${selected ? '✓' : ''}</span>`;
    }).join('');
    overlay.innerHTML = `<div class="title-card">
      <h2>WHEN THE MOUNTAIN CALLS</h2>
      <div class="intro">Nine regions. One true clue. A pass that changes when you do.</div>
      <div class="questline"><b>YOUR QUEST:</b> ${esc(game.quest.noun)} in Region ${game.quest.region + 1}/9 · ${esc(game.world.regions[game.quest.region].name)}</div>
      <div class="clue">${esc(clueFor(game))}</div>
      <p class="intro">Choose your starting load. The pack holds ${PACK_LIMIT} weight; every extra ounce costs a climb.</p>
      <div class="choice-list">${gearButtons}</div>
      <div class="prompt" data-start>PRESS ENTER TO TAKE THE NORTH TRAIL</div>
      <div class="intro">R redraws the mountain with a new seed · ?seed= fixes it</div>
    </div>`;
  } else if (game.status === 'ended') {
    const summary = runSummary(game);
    overlay.innerHTML = `<div class="title-card">
      <h2 class="outcome">${esc(summary.title)}</h2>
      <div class="intro">${game.outcome === 'home' ? 'The objective is done; the changed pass is behind you.' : 'The pass closes over your unfinished trail.'}</div>
      <div class="report">
        <span>OUTCOME</span><b>${game.outcome === 'home' ? 'QUEST COMPLETE · HOME REACHED' : 'DEATH · RUN ENDED'}</b>
        <span>QUEST</span><b>${esc(summary.quest)}</b>
        <span>LAST REGION</span><b>${esc(summary.region)}</b>
        <span>TURNS</span><b>${summary.turns}</b>
        <span>PACK</span><b>${esc(summary.gear)} · ${summary.weight}/${PACK_LIMIT}w</b>
        <span>SEED</span><b>${game.seed}</b>
      </div>
      <div class="prompt">PRESS R FOR A NEW MOUNTAIN</div>
    </div>`;
  }
}

export function render(game) {
  $('#seed').textContent = `SEED ${game.seed}`;
  $('#region').textContent = `Region ${game.regionIndex + 1}/9 · ${game.world.regions[game.regionIndex].name}`;
  $('#elevation').textContent = `ALT ${Math.round(getElevation(game.world.regions[game.regionIndex], game.player.x, game.player.y))} m`;
  $('#quest').innerHTML = `${game.objectiveDone ? '<span style="color:var(--mint)">OBJECTIVE COMPLETE · RETURN HOME</span><br>' : 'QUEST · '}${esc(game.quest.noun)} <span style="color:var(--muted)">— Region ${game.quest.region + 1}/9</span>`;
  $('#clue').textContent = clueFor(game);
  $('#turn').textContent = `Turn ${game.turn}`;
  $('#hp').innerHTML = `<span class="meter">${'♥'.repeat(game.player.hp)}${'·'.repeat(game.player.maxHp - game.player.hp)}</span> ${game.player.hp}/${game.player.maxHp}`;
  $('#stamina').innerHTML = `<span class="meter">${'▰'.repeat(game.player.stamina)}${'▱'.repeat(game.player.maxStamina - game.player.stamina)}</span> ${game.player.stamina}/${game.player.maxStamina}`;
  $('#pack-weight').textContent = `${packWeight(game.pack)}/${PACK_LIMIT}w`;
  $('#pack-limit').textContent = `${packWeight(game.pack)}/${PACK_LIMIT} weight`;
  $('#stones').textContent = `${game.player.stones} · Q${game.player.cooldowns.shove}/F${game.player.cooldowns.brace}/T${game.player.cooldowns.stone}`;
  $('#pack').innerHTML = game.pack.length
    ? game.pack.map((item) => `<div class="gear-row"><strong>${GEAR[item].glyph} ${esc(GEAR[item].name)}</strong><span class="weight">${GEAR[item].weight}w</span></div>`).join('')
    : '<div class="empty">No gear carried.</div>';
  const weather = weatherAt(game.seed, game.regionIndex, game.turn);
  $('#weather').textContent = `${weather.icon} ${weather.label}`;
  $('#weather-hint').textContent = weather.note;
  const intents = intentsFor(game);
  $('#intents').innerHTML = intents.length
    ? intents.map((entry) => `<div class="intent"><span class="intent-icon">${esc(entry.icon)}</span><span><b>${esc(entry.title)}</b> <small>— ${esc(entry.detail)}</small></span></div>`).join('')
    : '<div class="empty">No foe in sight. The pass is listening.</div>';
  $('#log').innerHTML = game.logEntries.map((line) => `<div class="log-entry">› ${esc(line)}</div>`).join('');
  $('#changed').hidden = !game.changed || game.status === 'ended' || game.regionIndex === 0 && game.objectiveDone;
  renderMap(game);
  renderTitle(game);
}
