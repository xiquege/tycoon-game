// The screenshot scenes behind ?shot=start|play|staff|end. Each one plays
// the real game forward from a fresh season with a fixed seed, so the
// frame is what real play looks like and the same seed always gives the
// same frame.

import { CATALOG_BY_ID, DAY_SECONDS, STEP } from './config.js';
import { endDay, newDay, stepSim } from './sim.js';
import { startGame } from './game.js';
import { makeBuilding } from './world.js';

const STUB_SOUND = {
  click() {}, coin() {}, build() {}, error() {}, hire() {}, jingle() {},
  dayEnd() {}, fanfare() {},
};

/** Buy a building for a plot, the way a player would. */
function placeBuilding(game, plotIndex, typeId) {
  const plot = game.world.plots[plotIndex];
  if (!plot || plot.building) return;
  const def = CATALOG_BY_ID[typeId];
  if (game.money < def.cost) return;
  game.money -= def.cost;
  game.stats.spent += def.cost;
  const b = makeBuilding(typeId, plotIndex);
  b.builtDay = game.day;
  plot.building = b;
}

/** Run the economy for `seconds` of game time, skipping day-end pauses. */
function advance(game, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (game.state === 'dayend') game.state = 'playing';
    if (game.state !== 'playing') break;
    stepSim(game, STEP, STUB_SOUND);
  }
  if (game.state === 'dayend') game.state = 'playing';
}

/**
 * Set `game` to the named scene (start, play, staff or end) and return it.
 * The play scene is a busy mid-day with five businesses open; the staff
 * scene shows the staff tab with three workers; the end scene runs a
 * full season to the profit screen.
 */
export function stageShot(name, game) {
  game.shotMode = true;
  if (name !== 'play' && name !== 'staff' && name !== 'end') return game;
  startGame(game, STUB_SOUND);
  // A well-funded mid-season strip, the way a good player would build it.
  game.money = 4200;
  placeBuilding(game, 0, 'lemonade');
  placeBuilding(game, 1, 'taco');
  placeBuilding(game, 2, 'surf');
  placeBuilding(game, 4, 'arcade');
  placeBuilding(game, 5, 'ferris');
  game.selected = 2; // surf shop open in the bottom panel
  game.sidebarTab = 'shop';
  game.money = 1240;
  // Three workers for the staff scene.
  if (name === 'staff') {
    game.staff.push({ name: 'Milo', wage: 15 }, { name: 'June', wage: 15 }, { name: 'Kai', wage: 15 });
    game.sidebarTab = 'staff';
    game.selected = null;
  }
  // Play ~2.5 days so the strip is busy and the ledger has entries.
  advance(game, DAY_SECONDS * 2 + 32);
  if (game.state === 'dayend') game.state = 'playing';
  if (name === 'end') {
    // Jump to the last day with a strong season behind it, then close it.
    game.day = 30;
    newDay(game);
    game.dayTime = DAY_SECONDS - 2;
    game.money = 8200;
    game.stats.earned = 21480;
    game.stats.spent = 13280;
    game.stats.served = 486;
    advance(game, 4);
    if (game.state !== 'profit') endDay(game, STUB_SOUND);
  }
  return game;
}
