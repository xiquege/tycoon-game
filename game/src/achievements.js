// Mango Bay Tycoon — milestones. Twelve one-off goals that pay a cash
// bonus and a little reputation the moment the player hits them, so a
// good season keeps handing out small celebrations along the way.
// The catalogue lives in config.js; this file only knows how to test
// each goal against the live game and how to hand out the reward.

import { ACHIEVEMENTS, money } from './config.js';

/** The per-season milestone book-keeping a fresh game starts with. */
export function freshAchievements() {
  return { unlocked: [], toast: null, toastT: 0, queue: [] };
}

/** How many businesses are open on the strip right now. */
function openCount(game) {
  let n = 0;
  for (const plot of game.world.plots) {
    if (plot.building) n += 1;
  }
  return n;
}

/** What each goal kind measures, given the game and the goal's target. */
const TESTS = {
  sale(g) { return g.stats.served >= 1; },
  served(g, target) { return g.stats.served >= target; },
  earned(g, target) { return g.stats.earned >= target; },
  shops(g, target) { return openCount(g) >= target; },
  reputation(g, target) { return g.reputation >= target; },
  vip(g) { return g.vipStats.served >= 1; },
  day(g, target) { return g.day >= target; },
};

/** The current number behind one goal, for the milestones panel. */
function currentValue(game, def) {
  if (def.goal === 'sale') return game.stats.served;
  if (def.goal === 'served') return game.stats.served;
  if (def.goal === 'earned') return Math.floor(game.stats.earned);
  if (def.goal === 'shops') return openCount(game);
  if (def.goal === 'reputation') return game.reputation;
  if (def.goal === 'vip') return game.vipStats.served;
  if (def.goal === 'day') return game.day;
  return 0;
}

/** Progress on one milestone: what the player has, what it needs. */
export function achievementProgress(game, def) {
  return {
    have: currentValue(game, def),
    want: def.target ?? 1,
    done: game.achievements.unlocked.includes(def.id),
  };
}

/** Hand out one milestone's reward: cash, reputation, a ledger line. */
function award(game, def, sound) {
  game.money += def.bonus;
  game.reputation = Math.min(1, game.reputation + def.rep);
  game.achievements.unlocked.push(def.id);
  game.achievements.queue.push(`${def.emoji} ${def.name}! +${money(def.bonus)}`);
  showNextToast(game);
  game.ledger.unshift({
    day: game.day,
    text: `🏆 Milestone: ${def.name} — bonus ${money(def.bonus)}`,
    amount: def.bonus,
  });
  if (game.ledger.length > 60) game.ledger.pop();
  if (sound && sound.jingle) sound.jingle();
  else if (sound) sound.coin();
}

/** Pop the next queued toast onto the screen, if none is showing. */
function showNextToast(game) {
  const book = game.achievements;
  if (book.toast) return;
  const next = book.queue.shift();
  if (!next) return;
  book.toast = next;
  book.toastT = 6;
}

/**
 * Age the milestone toast by one step and roll the next queued
 * celebration in when it fades. Called from the simulation step.
 */
export function advanceToast(game, dt) {
  const book = game.achievements;
  if (!book) return;
  if (book.toast) {
    book.toastT -= dt;
    if (book.toastT <= 0) {
      book.toast = null;
      showNextToast(game);
    }
  } else if (book.queue.length > 0) {
    showNextToast(game);
  }
}

/**
 * Check every milestone that is still locked and award any the player
 * has just reached. Cheap enough to call after each sale, each build
 * and each day-end; a milestone can only ever pay out once.
 */
export function checkAchievements(game, sound) {
  if (!game.achievements) return;
  for (const def of ACHIEVEMENTS) {
    if (game.achievements.unlocked.includes(def.id)) continue;
    const test = TESTS[def.goal];
    if (!test) continue;
    if (test(game, def.target)) award(game, def, sound);
  }
}
