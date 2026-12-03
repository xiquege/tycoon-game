// Mango Bay Tycoon — every number the economy runs on.
// The catalogue, the sky and the surprises live in one place, so the
// simulation, the world and the renderer never disagree about a price,
// a payout or a rainy day.

export const STEP = 1 / 60; // one fixed simulation step, in seconds
export const DAY_SECONDS = 60; // a game day lasts one real minute
export const SEASON_DAYS = 30;
export const START_MONEY = 300;
export const GOAL_NET_WORTH = 10000;
export const MAX_STAFF = 6;
export const HIRE_COST = 100;
export const STAFF_WAGE = 15;
export const RESALE_FRACTION = 0.6; // buildings count toward net worth
export const SELLBACK_FRACTION = 0.5; // cash back when a building is sold
export const PRICE_CAP_MULT = 3; // a price may not exceed 3x its base

/** One buildable business. Prices are what one guest pays. */
export const BUILDINGS = [
  {
    id: 'lemonade', name: 'Lemonade Stand', short: 'Lemonade', emoji: '🍋',
    cost: 60, basePrice: 4, service: 3.0, capacity: 2, upkeep: 4,
    color: '#f7c948', dark: '#b98a12',
    blurb: 'Fast, cheap, and the crowds are always thirsty.',
  },
  {
    id: 'taco', name: 'Taco Truck', short: 'Taco Truck', emoji: '🌮',
    cost: 180, basePrice: 9, service: 4.5, capacity: 3, upkeep: 10,
    color: '#ef8354', dark: '#a34d22',
    blurb: 'Hot food with steady lines and solid margins.',
  },
  {
    id: 'surf', name: 'Surf Shop', short: 'Surf Shop', emoji: '🏄',
    cost: 450, basePrice: 22, service: 7.0, capacity: 3, upkeep: 22,
    color: '#4cc9f0', dark: '#1d7ea6',
    blurb: 'Rentals and lessons for the surf crowd.',
  },
  {
    id: 'arcade', name: 'Arcade', short: 'Arcade', emoji: '🕹️',
    cost: 900, basePrice: 14, service: 5.0, capacity: 6, upkeep: 38,
    color: '#b5179e', dark: '#6d0d60',
    blurb: 'Machines that eat tokens all day long.',
  },
  {
    id: 'ferris', name: 'Ferris Wheel', short: 'Ferris Wheel', emoji: '🎡',
    cost: 1800, basePrice: 26, service: 9.0, capacity: 8, upkeep: 70,
    color: '#ff6b9d', dark: '#b03a63',
    blurb: 'The landmark on the skyline. Huge crowds, huge bills.',
  },
  {
    id: 'hotel', name: 'Seaside Hotel', short: 'Hotel', emoji: '🏨',
    cost: 3500, basePrice: 48, service: 12.0, capacity: 6, upkeep: 130,
    color: '#7bd389', dark: '#3e7d44',
    blurb: 'Rooms over the water. The empire-maker.',
  },
];

export const CATALOG_BY_ID = Object.fromEntries(
  BUILDINGS.map((entry) => [entry.id, entry]),
);

/** What one more level costs for a building of this type. Caps at 3. */
export function upgradeCost(typeId, level) {
  return Math.round(CATALOG_BY_ID[typeId].cost * 0.8 * level);
}

export const WEATHERS = [
  { id: 'sunny', emoji: '☀️', name: 'Sunny', demand: 1.3, tint: '#fff3c4' },
  { id: 'cloudy', emoji: '⛅', name: 'Cloudy', demand: 1.0, tint: '#e8eef2' },
  { id: 'rainy', emoji: '🌧️', name: 'Rainy', demand: 0.45, tint: '#cdd8e4' },
  { id: 'heatwave', emoji: '🥵', name: 'Heatwave', demand: 1.6, tint: '#ffe0a3' },
  { id: 'breeze', emoji: '🌊', name: 'Sea Breeze', demand: 1.15, tint: '#d6f0ff' },
];

export const STAFF_NAMES = [
  'Milo', 'June', 'Kai', 'Rosa', 'Ben', 'Lulu', 'Omar', 'Pip',
  'Nia', 'Theo', 'Ada', 'Max', 'Ivy', 'Leo', 'Zoe', 'Sam',
];

export const EVENTS = [
  {
    id: 'festival', name: 'Beach Festival!', emoji: '🎉',
    text: 'A festival floods the bay with visitors.',
    demand: 1.8, applies: () => true,
  },
  {
    id: 'critic', name: 'Food Critic Visits', emoji: '⭐',
    text: 'A critic loved your strip. Reputation up!',
    demand: 1.2, rep: 0.15, applies: (g) => g.reputation >= 0.5,
  },
  {
    id: 'storm', name: 'Storm Warning', emoji: '⛈️',
    text: 'A storm keeps everyone indoors today.',
    demand: 0.5, applies: () => true,
  },
  {
    id: 'influencer', name: 'Influencer Drop-by', emoji: '📸',
    text: 'An influencer posted your pier. Crowds incoming!',
    demand: 1.5, applies: (g) => g.reputation >= 0.4,
  },
  {
    id: 'supplier', name: 'Supplier Price Hike', emoji: '📦',
    text: 'Supplies cost more today. Upkeep doubled.',
    demand: 1.0, upkeepMult: 2, applies: () => true,
  },
  {
    id: 'quiet', name: 'Quiet Tuesday', emoji: '😴',
    text: 'A slow day on the bay. Nothing to do but wait.',
    demand: 0.8, applies: () => true,
  },
];

/** Money formatting: $1,234 (negative as -$1,234). */
export function money(n) {
  const whole = Math.abs(Math.round(n)).toLocaleString('en-US');
  return `${n < 0 ? '-' : ''}$${whole}`;
}
