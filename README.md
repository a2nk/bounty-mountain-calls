# When the Mountain Calls

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/a2nk/bounty-mountain-calls/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/a2nk/bounty-mountain-calls/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An offline, seeded ASCII roguelike about crossing a nine-region mountain pass, choosing what to carry, and finding your way home after the mountain changes.

## How to play

Follow the true clue north to the quest region, complete the single objective, then return south to the hearth. The pass is connected from Region 1 through Region 9; reaching the objective is only half the journey. Death ends the run.

## Controls

- Move: arrow keys, WASD, or vi keys HJKL
- At the title, choose starting gear with 1–6, then press Enter (or click the prompt)
- Q: shove the foe ahead; F: brace against a hit; T: throw a distracting stone
- E: interact; U: consume herbs; X: drop the last pack item; .: rest
- R: begin a new run with a new seed
- Set a repeatable run with `?seed=12345`; screenshot scenes use `?shot=start|play|return|end&seed=12345`

## Systems

Nine connected regions are generated deterministically from the seed. Elevation changes stamina cost; descents are quick but noisy. Clear, crosswind, snow and squall fronts advance every few turns and change sight, climbing, stamina and enemy pressure. Gear has real weight and opens distinct routes: rope for cliff, crampons for ice, lantern for dark cave, oilskin for the storm shelf, bell to frighten beasts, herbs to heal. Carrying capacity is five weight.

Four ordinary foes telegraph their next action and behave differently. High ground improves a bump attack; ice can slide you, scree carries sound, and rivers tax stamina. Shove, brace and stone each have a cooldown. Completing the quest triggers an avalanche, flood and rockfall; changed tiles and a shortcut reshape the return.

## Run

With Node 22, run `node serve.ts`, then open <http://localhost:8080>. The game is plain local HTML and JavaScript modules; it makes no network requests and uses no external assets.

Credit: by Aanx Code.
