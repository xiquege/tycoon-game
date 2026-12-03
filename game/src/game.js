// Mango Bay Tycoon: the state machine. Title → playing → day-end
// summary → … → profit screen at the end of the 30-day season, plus
// every player action: build, upgrade, price, sell, hire, pause, speed.

import {
  CATALOG_BY_ID, DAY_SECONDS, GOAL_NET_WORTH, HIRE_COST, MAX_STAFF,
  PRICE_CAP_MULT, RESALE_FRACTION, SEASON_DAYS, SELLBACK_FRACTION,
  STAFF_NAMES, STAFF_WAGE, START_MONEY, STEP, money, upgradeCost,
} from './config.js';
import { RNG } from './random.js';
import { logLine, newDay, stepSim } from './sim.js';
import { createWorld, makeBuilding } from './world.js';
import { hitTest } from './render.js';
import { takeClicks, takeKeys } from './input.js';
import { checkAchievements, freshAchievements } from './achievements.js';
import { buyCampaign } from './marketing.js';
import { freshVipStats } from './vip.js';

const RESTART_SEED_JUMP = 7919;

/** A brand-new season. The seed is kept so replays stay deterministic. */
export function createGame(seed) {
  const game = {
    seed,
    rng: new RNG(seed),
    state: 'title', // title | playing | dayend | profit
    paused: false,
    speed: 1,
    money: START_MONEY,
    day: 1,
    dayTime: 0,
    dayIncome: 0,
    dayCustomers: 0,
    dayServed: 0,
    dayAngry: 0,
    daySummary: null,
    weather: null,
    event: null,
    upkeepMult: 1,
    reputation: 0.5,
    staff: [],
    ledger: [],
    stats: { earned: 0, spent: 0, customers: 0, served: 0, angry: 0 },
    world: createWorld(),
    selected: null, // plot index or null
    sidebarTab: 'shop',
    spawnAcc: 0,
    netWorth: START_MONEY,
    won: false,
    shotMode: false,
    muted: false,
  };
  newDay(game);
  game.day = 1;
  logLine(game, `Welcome to Mango Bay! You start with ${money(START_MONEY)}. Build something.`, 0);
  game.achievements = freshAchievements();
  game.campaigns = [];
  game.vipStats = freshVipStats();
  return game;
}

/** Begin a fresh season from the title screen. */
export function startGame(game, sound) {
  const fresh = createGame(game.seed);
  Object.assign(game, fresh);
  game.state = 'playing';
  if (sound) sound.click();
}

/** The building on the selected plot, or null when there is none. */
function selectedBuilding(game) {
  if (game.selected == null) return null;
  return game.world.plots[game.selected]?.building ?? null;
}

/** Net worth shown in the top strip: cash + 60% of building costs. */
export function currentNetWorth(game) {
  let worth = game.money;
  for (const plot of game.world.plots) {
    if (plot.building) {
      worth += Math.round(CATALOG_BY_ID[plot.building.type].cost * RESALE_FRACTION);
    }
  }
  return worth;
}

/** Pay for something, or complain when the player cannot afford it. */
function spend(game, amount, sound) {
  if (game.money < amount) {
    if (sound) sound.error();
    return false;
  }
  game.money -= amount;
  game.stats.spent += amount;
  return true;
}

function buildAt(game, plotIndex, typeId, sound) {
  const def = CATALOG_BY_ID[typeId];
  const plot = game.world.plots[plotIndex];
  if (!def || !plot || plot.building) return;
  if (!spend(game, def.cost, sound)) return;
  const b = makeBuilding(typeId, plotIndex);
  b.builtDay = game.day;
  plot.building = b;
  logLine(game, `Built ${def.name} for ${money(def.cost)}`, -def.cost);
  checkAchievements(game, sound);
  if (sound) sound.build();
}

function upgradeSelected(game, sound) {
  const b = selectedBuilding(game);
  if (!b) return;
  if (b.level >= 3) {
    if (sound) sound.error();
    return;
  }
  const cost = upgradeCost(b.type, b.level);
  if (!spend(game, cost, sound)) return;
  b.level += 1;
  logLine(game, `${CATALOG_BY_ID[b.type].name} upgraded to level ${b.level} for ${money(cost)}`, -cost);
  if (sound) sound.build();
}

function changePrice(game, delta, sound) {
  const b = selectedBuilding(game);
  if (!b) return;
  const def = CATALOG_BY_ID[b.type];
  b.price = Math.max(1, Math.min(def.basePrice * PRICE_CAP_MULT, b.price + delta));
  if (sound) sound.click();
}

function sellSelected(game, sound) {
  const b = selectedBuilding(game);
  if (!b) return;
  const refund = Math.round(CATALOG_BY_ID[b.type].cost * SELLBACK_FRACTION);
  game.money += refund;
  for (const c of [...b.queue, b.serving].filter(Boolean)) {
    c.state = 'leaving';
    c.tx = -20;
    c.ty = c.y;
    c.building = null;
  }
  game.world.plots[game.selected].building = null;
  game.selected = null;
  logLine(game, `Sold ${CATALOG_BY_ID[b.type].name} for ${money(refund)}`, refund);
  if (sound) sound.click();
}

function hireStaff(game, sound) {
  if (game.staff.length >= MAX_STAFF) {
    if (sound) sound.error();
    return;
  }
  if (!spend(game, HIRE_COST, sound)) return;
  const taken = new Set(game.staff.map((s) => s.name));
  const name = STAFF_NAMES.find((n) => !taken.has(n)) || `Helper ${game.staff.length + 1}`;
  game.staff.push({ name, wage: STAFF_WAGE });
  logLine(game, `Hired ${name} for ${money(HIRE_COST)} (+${money(STAFF_WAGE)}/day)`, -HIRE_COST);
  if (sound) sound.hire();
}

/** One UI action from a click, keyed by what hitTest returned. */
const ACTIONS = {
  start(game, _action, sound) { startGame(game, sound); },
  restart(game, _action, sound) {
    const fresh = createGame((game.seed + RESTART_SEED_JUMP) >>> 0);
    Object.assign(game, fresh);
    game.state = 'playing';
  },
  plot(game, action, sound) {
    game.selected = action.index;
    if (sound) sound.click();
  },
  deselect(game) { game.selected = null; },
  shop(game, action, sound) {
    if (game.selected != null) buildAt(game, game.selected, action.id, sound);
  },
  upgrade(game, _action, sound) { upgradeSelected(game, sound); },
  priceUp(game, _action, sound) { changePrice(game, 1, sound); },
  priceDown(game, _action, sound) { changePrice(game, -1, sound); },
  sell(game, _action, sound) { sellSelected(game, sound); },
  hire(game, _action, sound) { hireStaff(game, sound); },
  campaign(game, action, sound) { buyCampaign(game, action.id, sound); },
  tab(game, action, sound) {
    game.sidebarTab = action.tab;
    if (sound) sound.click();
  },
  pause(game, _action, sound) {
    game.paused = !game.paused;
    if (sound) sound.click();
  },
  speed(game, action, sound) {
    game.speed = action.value;
    if (sound) sound.click();
  },
  mute(game) { game.muted = !game.muted; },
  nextDay(game, _action, sound) {
    game.state = 'playing';
    if (sound) sound.click();
  },
};

function applyAction(game, action, sound) {
  const run = ACTIONS[action.kind];
  if (run) run(game, action, sound);
}

/** Keys that work on the title / day-end / profit screens. */
function handleOverlayKeys(game, keys, sound) {
  if (game.state === 'title') {
    for (const k of keys) if (k === 'Enter' || k === ' ') startGame(game, sound);
  } else if (game.state === 'dayend') {
    for (const k of keys) if (k === 'Enter' || k === ' ') game.state = 'playing';
  } else if (game.state === 'profit') {
    for (const k of keys) {
      if (k === 'Enter' || k === 'r' || k === 'R') {
        applyAction(game, { kind: 'restart' }, sound);
      }
    }
  }
}

/** Clicks on the title / day-end / profit screens. */
function handleOverlayClicks(game, clicks, sound) {
  const wanted = game.state === 'title' ? 'start'
    : game.state === 'dayend' ? 'nextDay'
    : 'restart';
  for (const c of clicks) {
    const a = hitTest(game, c.x, c.y);
    if (a.kind === wanted) applyAction(game, a, sound);
  }
}

/** Keys that work while playing: pause, speed, deselect, mute. */
function handlePlayingKeys(game, keys) {
  for (const k of keys) {
    if (k === ' ') game.paused = !game.paused;
    else if (k === '1') game.speed = 1;
    else if (k === '2') game.speed = 2;
    else if (k === 'a' || k === 'A') game.sidebarTab = 'ads';
    else if (k === 'Escape') game.selected = null;
    else if (k === 'm' || k === 'M') game.muted = !game.muted;
  }
}

/** One fixed step: input, then the economy. */
export function stepGame(game, input, sound) {
  const clicks = takeClicks(input);
  const keys = takeKeys(input);

  if (game.state !== 'playing') {
    handleOverlayKeys(game, keys, sound);
    handleOverlayClicks(game, clicks, sound);
    return;
  }

  // Playing.
  handlePlayingKeys(game, keys);
  for (const c of clicks) {
    const a = hitTest(game, c.x, c.y);
    if (a.kind !== 'none') applyAction(game, a, sound);
  }
  if (!game.paused) {
    const steps = game.speed === 2 ? 2 : 1;
    for (let i = 0; i < steps; i += 1) stepSim(game, STEP, sound);
  }
  game.netWorth = currentNetWorth(game);
}

export { DAY_SECONDS, GOAL_NET_WORTH, SEASON_DAYS };
