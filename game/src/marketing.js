// Mango Bay Tycoon — advertising. The player can buy a campaign that
// lifts demand for a few days, then it runs out and the crowds drift
// back to normal. Flyers are cheap and gentle, radio is the workhorse,
// and an influencer costs real money for a real surge — none of them
// is strong enough to break the economy on its own.

import { CAMPAIGN_BY_ID, MAX_CAMPAIGN_BOOST, money } from './config.js';

/** Combined demand multiplier from every campaign still running. */
export function activeCampaignBoost(game) {
  let extra = 0;
  for (const running of game.campaigns) {
    const def = CAMPAIGN_BY_ID[running.id];
    if (def) extra += def.boost - 1;
  }
  return Math.min(MAX_CAMPAIGN_BOOST, 1 + extra);
}

/** Days left on one campaign, or 0 when it is not running. */
export function campaignDaysLeft(game, id) {
  const running = game.campaigns.find((c) => c.id === id);
  return running ? running.daysLeft : 0;
}

/** True while at least one campaign is still on the air. */
export function anyCampaignActive(game) {
  return game.campaigns.length > 0;
}

/**
 * Buy a campaign: pay once, run it for its full length. Buying the
 * same campaign twice while it is still running is refused, so the
 * player cannot stack three identical flyer runs into a cheap surge.
 * Returns true when the campaign started.
 */
export function buyCampaign(game, id, sound) {
  const def = CAMPAIGN_BY_ID[id];
  if (!def) {
    if (sound) sound.error();
    return false;
  }
  if (game.campaigns.some((c) => c.id === id)) {
    if (sound) sound.error();
    return false;
  }
  if (game.money < def.cost) {
    if (sound) sound.error();
    return false;
  }
  game.money -= def.cost;
  game.stats.spent += def.cost;
  game.campaigns.push({ id, daysLeft: def.days });
  game.ledger.unshift({
    day: game.day,
    text: `${def.emoji} ${def.name} campaign started — ${def.days} days at demand x${def.boost}`,
    amount: -def.cost,
  });
  if (game.ledger.length > 60) game.ledger.pop();
  if (sound) sound.build();
  return true;
}

/**
 * Count every running campaign down by one day; the ones that hit zero
 * drop off and get a ledger line so the player notices the crowds
 * thinning. Called once per day-end, never mid-day.
 */
export function tickCampaigns(game) {
  for (const running of [...game.campaigns]) {
    running.daysLeft -= 1;
    if (running.daysLeft > 0) continue;
    const at = game.campaigns.indexOf(running);
    if (at >= 0) game.campaigns.splice(at, 1);
    const def = CAMPAIGN_BY_ID[running.id];
    const name = def ? def.name : running.id;
    game.ledger.unshift({
      day: game.day,
      text: `📣 ${name} campaign ended — the buzz fades.`,
      amount: 0,
    });
    if (game.ledger.length > 60) game.ledger.pop();
  }
}

/** A short badge line for the top strip, e.g. "📣 x1.50". */
export function campaignBadge(game) {
  if (game.campaigns.length === 0) return '';
  return `📣 x${activeCampaignBoost(game).toFixed(2)}`;
}
