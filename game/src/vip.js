// Mango Bay Tycoon — VIP guests. Every so often a well-heeled visitor
// walks the promenade: they pay several times the normal price, but
// they will not wait around. Serve one quickly and the bay's
// reputation jumps; let one storm off angry and it drops instead.
// They show up more often once the strip has earned a good name, and
// never before the second day, so the opening rush stays ordinary.

import { VIP_TUNING } from './config.js';

/** The per-season VIP book-keeping a fresh game starts with. */
export function freshVipStats() {
  return { spawned: 0, served: 0, lost: 0 };
}

/** True while any VIP is on the promenade, queuing or being served. */
export function vipPresent(game) {
  return game.world.customers.some((c) => c.vip);
}

/**
 * Maybe turn a newly admitted customer into a VIP. Called once per
 * arrival, after the customer has picked a building: a VIP always has
 * somewhere to spend. Only one VIP at a time, and the odds climb with
 * the strip's reputation.
 */
export function maybeMakeVip(game, customer) {
  if (game.day < VIP_TUNING.minDay) return;
  if (vipPresent(game)) return;
  const odds = VIP_TUNING.baseChance + VIP_TUNING.repChance * game.reputation;
  if (!game.rng.chance(odds)) return;
  customer.vip = true;
  customer.payMult = VIP_TUNING.payMult;
  customer.patience = Math.min(customer.patience, VIP_TUNING.patience);
  customer.speed += 25;
  game.vipStats.spawned += 1;
  game.ledger.unshift({
    day: game.day,
    text: '👑 A VIP guest arrived! Serve them fast for a big payout.',
    amount: 0,
  });
  if (game.ledger.length > 60) game.ledger.pop();
}

/** What one guest pays: VIPs pay several times the ticket price. */
export function vipPayout(customer, basePrice) {
  if (!customer.vip) return basePrice;
  return Math.round(basePrice * (customer.payMult || VIP_TUNING.payMult));
}

/** The reward for serving a VIP well: a real reputation jump. */
export function vipServedBonus(game, customer) {
  if (!customer.vip) return;
  game.vipStats.served += 1;
  game.reputation = Math.min(1, game.reputation + VIP_TUNING.repServed);
}

/**
 * The cost of letting a VIP walk away angry: a reputation hit several
 * times worse than an ordinary guest's, plus a ledger line so the
 * player knows exactly what happened.
 */
export function vipWalkedAway(game, customer) {
  if (!customer.vip) return;
  game.vipStats.lost += 1;
  game.reputation = Math.max(0, game.reputation - VIP_TUNING.repLost);
  game.ledger.unshift({
    day: game.day,
    text: '👑 A VIP left angry — word gets around fast.',
    amount: 0,
  });
  if (game.ledger.length > 60) game.ledger.pop();
}
