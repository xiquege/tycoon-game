// The tycoon economy: days tick, weather and events shift demand,
// customers walk in, queue, pay and leave, and every coin lands in the
// ledger. Pure rules over the game state; rendering never touches it.

import {
  CATALOG_BY_ID, DAY_SECONDS, EVENTS, GOAL_NET_WORTH, RESALE_FRACTION, SEASON_DAYS,
  STAFF_WAGE, WEATHERS, money,
} from './config.js';
import { makeCoin, makeCustomer, makeFloater, plotCenter, queueSpot } from './world.js';
import { checkAchievements, advanceToast } from './achievements.js';
import { activeCampaignBoost, tickCampaigns } from './marketing.js';
import { maybeMakeVip, vipPayout, vipServedBonus, vipWalkedAway } from './vip.js';

const MAX_CUSTOMERS = 26;
const ANGRY_REP_HIT = 0.012;
const SERVED_REP_BOOST = 0.004;
const WEEKEND_BOOST = 1.35;
const OVERPRICE_LIMIT = 1.8;
const OVERPRICE_WALK_AWAY = 0.5;
const MAX_CREW_SPEED = 2.2;

/** Every plot that currently has a business on it. */
export function openShops(game) {
  return game.world.plots.filter((p) => p.building).map((p) => p.building);
}

export function logLine(game, text, amount) {
  game.ledger.unshift({ day: game.day, text, amount });
  if (game.ledger.length > 60) game.ledger.pop();
}

/** Roll a new day: weather, maybe an event, reset the daily counters. */
export function newDay(game) {
  const rng = game.rng;
  game.weather = rng.pick(WEATHERS);
  game.event = null;
  game.upkeepMult = 1;
  // One event on roughly half the days, never on day 1.
  if (game.day > 1 && rng.chance(0.5)) {
    const possible = EVENTS.filter((e) => e.applies(game));
    if (possible.length > 0) {
      game.event = rng.pick(possible);
      if (game.event.rep) {
        game.reputation = Math.min(1, game.reputation + game.event.rep);
      }
      if (game.event.upkeepMult) game.upkeepMult = game.event.upkeepMult;
      logLine(game, `${game.event.emoji} ${game.event.name} — ${game.event.text}`, 0);
    }
  }
  game.dayTime = 0;
  game.dayIncome = 0;
  game.dayCustomers = 0;
  game.dayServed = 0;
  game.dayAngry = 0;
  for (const plot of game.world.plots) {
    if (plot.building) {
      plot.building.servedToday = 0;
      plot.building.earnedToday = 0;
    }
  }
  game.spawnAcc = 0;
}

/** How much demand today multiplies the arrival rate. */
function demandFor(game) {
  let d = game.weather.demand;
  const dayOfWeek = (game.day - 1) % 7;
  if (dayOfWeek >= 5) d *= WEEKEND_BOOST; // weekend crowds
  if (game.event) d *= game.event.demand;
  d *= activeCampaignBoost(game);
  d *= 0.8 + 0.5 * game.reputation;
  return d;
}

/** How much faster service runs with staff on the payroll. */
function crewSpeed(game) {
  return Math.min(MAX_CREW_SPEED, 1 + 0.2 * game.staff.length);
}

/** How many guests may wait at one building. */
function queueLimit(building) {
  return CATALOG_BY_ID[building.type].capacity + building.level - 1;
}

/** Pick a building for a new customer, or null to just stroll. */
function pickBuilding(game) {
  const open = openShops(game);
  if (open.length === 0) return null;
  const rng = game.rng;
  const options = [];
  for (const b of open) {
    const def = CATALOG_BY_ID[b.type];
    const busy = b.queue.length + (b.serving ? 1 : 0);
    if (busy >= queueLimit(b)) continue;
    // Overpricing scares people off: above 1.8x base, half walk away.
    if (b.price > def.basePrice * OVERPRICE_LIMIT && rng.chance(OVERPRICE_WALK_AWAY)) continue;
    const appeal = (1 + 0.3 * (b.level - 1)) * (1 + 0.15 * (b.price / def.basePrice));
    options.push({ building: b, appeal });
  }
  if (options.length === 0) return null;
  const total = options.reduce((sum, o) => sum + o.appeal, 0);
  let roll = rng.float() * total;
  for (const o of options) {
    roll -= o.appeal;
    if (roll <= 0) return o.building;
  }
  return options[options.length - 1].building;
}

function admitCustomer(game) {
  const rng = game.rng;
  const c = makeCustomer(rng, game.world.nextCustomerId++);
  const b = pickBuilding(game);
  if (b) {
    c.building = b;
    c.state = 'arriving';
    maybeMakeVip(game, c);
    const plot = game.world.plots[b.plot];
    c.tx = plot.x + plot.w / 2;
    c.ty = plot.y + plot.h + 14;
    b.queue.push(c);
    c.queuePos = b.queue.indexOf(c);
  } else {
    // Window-shopping: stroll across the promenade and leave.
    c.state = 'stroll';
    c.tx = 880;
    c.ty = 520 + rng.range(-10, 10);
  }
  game.world.customers.push(c);
}

/** Walk one customer a step toward its target; true once it arrives. */
function walkToward(c, dt) {
  const dx = c.tx - c.x;
  const dy = c.ty - c.y;
  const dist = Math.hypot(dx, dy);
  const step = c.speed * dt;
  if (dist <= step) {
    c.x = c.tx;
    c.y = c.ty;
    return true;
  }
  c.x += (dx / dist) * step;
  c.y += (dy / dist) * step;
  return false;
}

/** Serve one building for a step: start the next guest, finish the current one. */
function serveOne(game, plot, b, dt, speed, sound) {
  const world = game.world;
  // Refresh queue positions after angry leavers.
  b.queue.forEach((c, i) => { c.queuePos = i; });
  if (!b.serving && b.queue.length > 0) {
    b.serving = b.queue.shift();
    b.serving.state = 'served';
    const def = CATALOG_BY_ID[b.type];
    b.serveLeft = def.service / speed / (1 + 0.2 * (b.level - 1));
  }
  if (!b.serving) return;
  b.serveLeft -= dt;
  // The served customer waits at the door while paying.
  const door = plotCenter(plot);
  b.serving.x += (door.x - b.serving.x) * Math.min(1, dt * 5);
  b.serving.y += (door.y + 30 - b.serving.y) * Math.min(1, dt * 5);
  if (b.serveLeft > 0) return;
  const c = b.serving;
  b.serving = null;
  const paid = vipPayout(c, b.price);
  game.money += paid;
  game.dayIncome += paid;
  b.earnedToday += paid;
  b.earnedTotal += paid;
  b.servedToday += 1;
  b.servedTotal += 1;
  game.dayServed += 1;
  game.stats.served += 1;
  game.stats.earned += paid;
  game.reputation = Math.min(1, game.reputation + SERVED_REP_BOOST);
  const doorPos = plotCenter(plot);
  world.coins.push(makeCoin(doorPos.x, doorPos.y, paid));
  world.floaters.push(makeFloater(doorPos.x, doorPos.y - 34, `+$${paid}`, '#2a9d8f'));
  if (c.vip) {
    vipServedBonus(game, c);
    world.floaters.push(makeFloater(doorPos.x, doorPos.y - 58, '👑 VIP!', '#b98a12'));
  }
  checkAchievements(game, sound);
  if (sound) sound.coin();
  c.state = 'leaving';
  c.tx = 900;
  c.ty = 520 + game.rng.range(-10, 10);
  c.building = null;
}

/** Coins arc to the till, floaters rise and fade. */
function animateEffects(world, dt) {
  for (const coin of world.coins) {
    coin.t += dt * 2.2;
    const t = Math.min(1, coin.t);
    const ease = 1 - (1 - t) * (1 - t);
    coin.x = coin.sx + (coin.tx - coin.sx) * ease;
    coin.y = coin.sy + (coin.ty - coin.sy) * ease - Math.sin(t * Math.PI) * 40;
  }
  world.coins = world.coins.filter((c) => c.t < 1);
  for (const f of world.floaters) {
    f.t += dt;
    f.y -= dt * 26;
  }
  world.floaters = world.floaters.filter((f) => f.t < 1.2);
}
export function stepSim(game, dt, sound) {
  game.dayTime += dt;
  const world = game.world;
  // Milestone toasts fade a few seconds after they pop up.
  advanceToast(game, dt);

  // --- arrivals ---
  const open = openShops(game).length;
  if (open > 0 && world.customers.length < MAX_CUSTOMERS) {
    const rate = 0.55 * demandFor(game) * (0.5 + 0.35 * open);
    game.spawnAcc += rate * dt;
    while (game.spawnAcc >= 1) {
      game.spawnAcc -= 1;
      admitCustomer(game);
      game.dayCustomers += 1;
      game.stats.customers += 1;
    }
  }

  // --- customers ---
  const speed = crewSpeed(game);
  for (const c of world.customers) {
    c.bob += dt * 6;
    if (c.state === 'arriving' || c.state === 'stroll' || c.state === 'leaving') {
      if (walkToward(c, dt)) {
        if (c.state === 'arriving') c.state = 'queuing';
        else c.state = 'gone';
      }
    } else if (c.state === 'queuing') {
      c.wait += dt;
      if (c.building) {
        const plot = world.plots[c.building.plot];
        const spot = queueSpot(plot, c.queuePos);
        c.x += (spot.x - c.x) * Math.min(1, dt * 5);
        c.y += (spot.y - c.y) * Math.min(1, dt * 5);
      }
      if (c.wait > c.patience) {
        // Gave up: angry, reputation takes a hit.
        c.state = 'leaving';
        c.tx = -20;
        c.ty = c.y;
        if (c.building) {
          const q = c.building.queue;
          const i = q.indexOf(c);
          if (i >= 0) q.splice(i, 1);
          c.building = null;
        }
        game.dayAngry += 1;
        game.stats.angry += 1;
        game.reputation = Math.max(0, game.reputation - ANGRY_REP_HIT);
        vipWalkedAway(game, c);
        world.floaters.push(makeFloater(c.x, c.y - 18, '😠', '#e63946'));
      }
    }
  }
  world.customers = world.customers.filter((c) => c.state !== 'gone');

  // --- service at each building ---
  for (const plot of world.plots) {
    if (plot.building) serveOne(game, plot, plot.building, dt, speed, sound);
  }

  animateEffects(world, dt);

  // --- end of day ---
  if (game.dayTime >= DAY_SECONDS) endDay(game, sound);
}

/** Close the books on a day: upkeep, wages, summary, next day or profit. */
export function endDay(game, sound) {
  tickCampaigns(game);
  const open = openShops(game);
  const upkeep = open.reduce(
    (sum, b) => sum + CATALOG_BY_ID[b.type].upkeep * (1 + 0.5 * (b.level - 1)),
    0,
  ) * game.upkeepMult;
  const wages = game.staff.length * STAFF_WAGE;
  game.money -= upkeep + wages;
  game.stats.spent += upkeep + wages;
  const profit = game.dayIncome - upkeep - wages;
  game.daySummary = {
    income: game.dayIncome,
    upkeep,
    wages,
    profit,
    served: game.dayServed,
    angry: game.dayAngry,
    customers: game.dayCustomers,
  };
  logLine(game, `Day ${game.day}: income ${money(game.dayIncome)}, upkeep ${money(upkeep)}, wages ${money(wages)}`, profit);
  checkAchievements(game, sound);
  if (sound) sound.dayEnd(profit >= 0);
  if (game.day >= SEASON_DAYS) {
    game.state = 'profit';
    game.netWorth = game.money + open.reduce((s, b) => s + Math.round(CATALOG_BY_ID[b.type].cost * RESALE_FRACTION), 0);
    game.won = game.netWorth >= GOAL_NET_WORTH;
    if (sound) sound.fanfare(game.won);
  } else {
    game.day += 1;
    newDay(game);
    game.state = 'dayend';
  }
}

/** Net worth right now: cash plus 60% of building costs. */
export function netWorth(game) {
  const open = openShops(game);
  return game.money + open.reduce((s, b) => s + Math.round(CATALOG_BY_ID[b.type].cost * RESALE_FRACTION), 0);
}
