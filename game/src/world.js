// The beachfront world: buildable plots, buildings, customers walking
// the promenade, coins flying to the till and floating "+$" labels.

import { CATALOG_BY_ID } from './config.js';

export const PLOT_W = 196;
export const PLOT_H = 150;
export const PLOT_GAP = 16;

// Eight plots in two rows of four, inside the 880-wide play area.
const PLOT_COLUMNS = Array.from({ length: 4 }, (_, i) => 24 + i * (PLOT_W + PLOT_GAP));
const PLOT_ROWS = [96, 300];
export const PLOTS = [];
for (const y of PLOT_ROWS) {
  for (const x of PLOT_COLUMNS) {
    PLOTS.push({ x, y, w: PLOT_W, h: PLOT_H });
  }
}

const SHIRT_COLORS = ['#e63946', '#2a9d8f', '#e9c46a', '#4361ee', '#f3722c', '#9b5de5', '#06d6a0', '#ef476f'];
const SKIN_TONES = ['#f2c89b', '#e8b88a', '#c98d5f', '#8d5524', '#ffdbac'];

/** A fresh building of the given type on a plot. */
export function makeBuilding(type, plotIndex) {
  return {
    type,
    plot: plotIndex,
    level: 1,
    price: CATALOG_BY_ID[type].basePrice,
    queue: [],
    serving: null,
    serveLeft: 0,
    servedToday: 0,
    earnedToday: 0,
    servedTotal: 0,
    earnedTotal: 0,
    builtDay: 0,
  };
}

/** A fresh customer: walks in from the pier, picks a building, pays, leaves. */
export function makeCustomer(rng, id) {
  return {
    id,
    x: -20,
    y: 520 + rng.range(-8, 8),
    tx: 0,
    ty: 0,
    speed: 55 + rng.range(0, 45),
    state: 'arriving', // arriving | walking | queuing | served | leaving | angry
    building: null,
    queuePos: 0,
    patience: 14 + rng.range(0, 10),
    wait: 0,
    color: rng.pick(SHIRT_COLORS),
    skin: rng.pick(SKIN_TONES),
    bob: rng.range(0, Math.PI * 2),
  };
}

/** A coin that flies from a building to the money counter. */
export function makeCoin(x, y, value) {
  return { x, y, sx: x, sy: y, tx: 120, ty: 30, t: 0, value };
}

/** A floating "+$12" label that rises and fades. */
export function makeFloater(x, y, text, color) {
  return { x, y, text, color: color || '#2a9d8f', t: 0 };
}

export function createWorld() {
  return {
    plots: PLOTS.map((p) => ({ ...p, building: null })),
    customers: [],
    coins: [],
    floaters: [],
    nextCustomerId: 1,
  };
}

/** Centre of a plot, where a building's door sits. */
export function plotCenter(plot) {
  return { x: plot.x + plot.w / 2, y: plot.y + plot.h / 2 };
}

/** Where a customer waits in a building's queue. */
export function queueSpot(plot, index) {
  return {
    x: plot.x + 18 + (index % 3) * 34,
    y: plot.y + plot.h - 26 - Math.floor(index / 3) * 30,
  };
}
