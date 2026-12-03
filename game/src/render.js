// Mango Bay Tycoon: everything on screen, and every click target.
// hitTest mirrors the drawing geometry exactly — the panel buttons are
// defined once and shared by both — so a click on a button does what
// the button says.

import {
  BUILDINGS, CATALOG_BY_ID, DAY_SECONDS, GOAL_NET_WORTH, SEASON_DAYS,
  MAX_STAFF, HIRE_COST, SELLBACK_FRACTION, STAFF_WAGE, money, upgradeCost,
} from './config.js';
import { currentNetWorth } from './game.js';
import { ACHIEVEMENTS, CAMPAIGNS } from './config.js';
import { achievementProgress } from './achievements.js';
import { campaignBadge, campaignDaysLeft } from './marketing.js';

export const W = 1280;
export const H = 800;
const TOP_H = 56;
const SIDE_X = 880;
const SIDE_W = 400;

// ---- layout: every rectangle the player can click ----

const TOP_BTNS = {
  pause: { x: 1044, y: 12, w: 46, h: 32 },
  speed1: { x: 1096, y: 12, w: 46, h: 32 },
  speed2: { x: 1148, y: 12, w: 46, h: 32 },
  mute: { x: 1200, y: 12, w: 56, h: 32 },
};
const SIDE_TABS = {
  shop: { x: SIDE_X, y: TOP_H, w: 100, h: 36 },
  staff: { x: SIDE_X + 100, y: TOP_H, w: 100, h: 36 },
  ledger: { x: SIDE_X + 200, y: TOP_H, w: 100, h: 36 },
  ads: { x: SIDE_X + 300, y: TOP_H, w: 100, h: 36 },
};
const CARD = { x: SIDE_X + 12, w: SIDE_W - 24, h: 96, gap: 10, y0: 104 };
const HIRE = { x: SIDE_X + 12, y: 104, w: SIDE_W - 24, h: 44 };
const BOTTOM = { x: 16, y: 578, w: 848, h: 206 };
const NEXT_DAY = { x: 540, y: 500, w: 200, h: 48 };
const START = { x: 490, y: 560, w: 300, h: 64 };
const AGAIN = { x: 540, y: 640, w: 200, h: 48 };

/** The four buttons in the bottom panel, shared by hitTest and drawing. */
function panelButtons() {
  return {
    upgrade: { x: BOTTOM.x + 560, y: BOTTOM.y + 96, w: 130, h: 40 },
    sell: { x: BOTTOM.x + 700, y: BOTTOM.y + 96, w: 130, h: 40 },
    priceDown: { x: BOTTOM.x + 300, y: BOTTOM.y + 96, w: 40, h: 40 },
    priceUp: { x: BOTTOM.x + 420, y: BOTTOM.y + 96, w: 40, h: 40 },
  };
}

function shopCardRect(i) {
  return { x: CARD.x, y: CARD.y0 + i * (CARD.h + CARD.gap), w: CARD.w, h: CARD.h };
}

/** One advertising campaign card in the Ads tab. */
function adsCardRect(i) {
  return { x: CARD.x, y: 104 + i * 78, w: CARD.w, h: 68 };
}

function inside(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

/** What a click at (x, y) means, given the current state. */
export function hitTest(game, x, y) {
  if (game.state === 'title') {
    return inside(x, y, START) ? { kind: 'start' } : { kind: 'none' };
  }
  if (game.state === 'dayend') {
    return inside(x, y, NEXT_DAY) ? { kind: 'nextDay' } : { kind: 'none' };
  }
  if (game.state === 'profit') {
    return inside(x, y, AGAIN) ? { kind: 'restart' } : { kind: 'none' };
  }
  // Playing: top-strip buttons first.
  if (inside(x, y, TOP_BTNS.pause)) return { kind: 'pause' };
  if (inside(x, y, TOP_BTNS.speed1)) return { kind: 'speed', value: 1 };
  if (inside(x, y, TOP_BTNS.speed2)) return { kind: 'speed', value: 2 };
  if (inside(x, y, TOP_BTNS.mute)) return { kind: 'mute' };
  // Sidebar tabs.
  if (inside(x, y, SIDE_TABS.shop)) return { kind: 'tab', tab: 'shop' };
  if (inside(x, y, SIDE_TABS.staff)) return { kind: 'tab', tab: 'staff' };
  if (inside(x, y, SIDE_TABS.ledger)) return { kind: 'tab', tab: 'ledger' };
  if (inside(x, y, SIDE_TABS.ads)) return { kind: 'tab', tab: 'ads' };
  // Sidebar content.
  if (x >= SIDE_X) {
    if (game.sidebarTab === 'shop') {
      for (let i = 0; i < BUILDINGS.length; i += 1) {
        if (inside(x, y, shopCardRect(i))) return { kind: 'shop', id: BUILDINGS[i].id };
      }
    } else if (game.sidebarTab === 'staff') {
      if (inside(x, y, HIRE)) return { kind: 'hire' };
    } else if (game.sidebarTab === 'ads') {
      for (let i = 0; i < CAMPAIGNS.length; i += 1) {
        if (inside(x, y, adsCardRect(i))) return { kind: 'campaign', id: CAMPAIGNS[i].id };
      }
    }
    return { kind: 'none' };
  }
  // Bottom panel: selected building actions.
  if (game.selected != null) {
    const plot = game.world.plots[game.selected];
    if (plot?.building) {
      const btns = panelButtons();
      if (inside(x, y, btns.upgrade)) return { kind: 'upgrade' };
      if (inside(x, y, btns.sell)) return { kind: 'sell' };
      if (inside(x, y, btns.priceDown)) return { kind: 'priceDown' };
      if (inside(x, y, btns.priceUp)) return { kind: 'priceUp' };
    }
  }
  // Plots.
  for (let i = 0; i < game.world.plots.length; i += 1) {
    const p = game.world.plots[i];
    if (x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h) {
      return { kind: 'plot', index: i };
    }
  }
  // Clicked empty play area: deselect.
  if (x < SIDE_X && y > TOP_H) return { kind: 'deselect' };
  return { kind: 'none' };
}

// ---- drawing helpers ----

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function levelStars(n) {
  return '★'.repeat(n) + '☆'.repeat(3 - n);
}

/** A small pill button with a centred label. */
function paintPill(ctx, r, label, active, font) {
  ctx.fillStyle = active ? '#f7c948' : '#2a5a7d';
  rounded(ctx, r.x, r.y, r.w, r.h, 8);
  ctx.fill();
  ctx.fillStyle = active ? '#12324f' : '#ffffff';
  ctx.font = font || 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + 1);
  ctx.textAlign = 'left';
}

/** A solid-colour button with a centred label in the given colours.
 * `labelY` is the text baseline (middle); it defaults to the button centre. */
function paintFlatButton(ctx, r, label, bg, fg, font, labelY) {
  ctx.fillStyle = bg;
  rounded(ctx, r.x, r.y, r.w, r.h, 8);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.font = font || 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, r.x + r.w / 2, labelY ?? (r.y + r.h / 2 + 1));
  ctx.textAlign = 'left';
}

function drawTopStrip(ctx, game) {
  ctx.fillStyle = '#12324f';
  ctx.fillRect(0, 0, W, TOP_H);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`💰 ${money(game.money)}`, 16, TOP_H / 2 + 1);
  // Goal progress.
  const worth = currentNetWorth(game);
  const frac = Math.min(1, worth / GOAL_NET_WORTH);
  ctx.fillStyle = '#0b2236';
  rounded(ctx, 210, 16, 200, 24, 12);
  ctx.fill();
  ctx.fillStyle = frac >= 1 ? '#7bd389' : '#f7c948';
  if (frac > 0) {
    rounded(ctx, 210, 16, Math.max(24, 200 * frac), 24, 12);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '13px sans-serif';
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.lineWidth = 3;
  ctx.strokeText(`Net ${money(worth)} / $10k`, 218, 28);
  ctx.fillText(`Net ${money(worth)} / $10k`, 218, 28);
  // Day + clock.
  const dayFrac = game.dayTime / DAY_SECONDS;
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(`Day ${game.day}/${SEASON_DAYS}`, 440, 20);
  ctx.fillStyle = '#0b2236';
  rounded(ctx, 440, 34, 150, 10, 5);
  ctx.fill();
  ctx.fillStyle = '#4cc9f0';
  rounded(ctx, 440, 34, Math.max(10, 150 * dayFrac), 10, 5);
  ctx.fill();
  // Weather + reputation + staff.
  ctx.fillStyle = '#ffffff';
  ctx.font = '16px sans-serif';
  const w = game.weather;
  ctx.fillText(`${w.emoji} ${w.name}`, 620, 28);
  ctx.fillText(`⭐ ${game.reputation.toFixed(2)}`, 760, 28);
  ctx.fillText(`👷 ${game.staff.length}/${MAX_STAFF}`, 860, 28);
  const badge = campaignBadge(game);
  if (badge) {
    ctx.fillStyle = '#f7c948';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(badge, 944, 28);
  }
  // Buttons.
  paintPill(ctx, TOP_BTNS.pause, game.paused ? '▶' : '⏸', game.paused);
  paintPill(ctx, TOP_BTNS.speed1, '1×', game.speed === 1 && !game.paused);
  paintPill(ctx, TOP_BTNS.speed2, '2×', game.speed === 2 && !game.paused);
  paintPill(ctx, TOP_BTNS.mute, game.muted ? '🔇' : '🔊', false);
}

function drawBeach(ctx, game) {
  // Sea band.
  ctx.fillStyle = '#3aa7d6';
  ctx.fillRect(0, TOP_H, SIDE_X, 40);
  ctx.fillStyle = '#7fd0ec';
  for (let i = 0; i < 12; i += 1) {
    const x = ((i * 77 + game.dayTime * 12) % 900) - 20;
    ctx.beginPath();
    ctx.ellipse(x, TOP_H + 12 + (i % 2) * 18, 34, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Sand.
  ctx.fillStyle = '#f2d8a0';
  ctx.fillRect(0, TOP_H + 40, SIDE_X, H - TOP_H - 40);
  // Promenade.
  ctx.fillStyle = '#d9b380';
  ctx.fillRect(0, 470, SIDE_X, 92);
  ctx.fillStyle = '#c9a06e';
  for (let x = 0; x < SIDE_X; x += 48) ctx.fillRect(x, 512, 28, 4);
  ctx.fillStyle = '#8a6d4b';
  ctx.font = '13px sans-serif';
  ctx.fillText('🌴  MANGO BAY PROMENADE  🌴', 24, 556);
}

function drawBuilding(ctx, plot, b, game) {
  const def = CATALOG_BY_ID[b.type];
  const selected = game.selected === b.plot;
  ctx.fillStyle = def.color;
  rounded(ctx, plot.x, plot.y, plot.w, plot.h, 14);
  ctx.fill();
  ctx.fillStyle = def.dark;
  rounded(ctx, plot.x, plot.y, plot.w, 34, 14);
  ctx.fill();
  ctx.fillRect(plot.x, plot.y + 20, plot.w, 14);
  // Icon + name.
  ctx.font = '40px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(def.emoji, plot.x + plot.w / 2, plot.y + 84);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(def.short, plot.x + plot.w / 2, plot.y + 108);
  ctx.font = '13px sans-serif';
  ctx.fillText(`${levelStars(b.level)}  $${b.price} each`, plot.x + plot.w / 2, plot.y + 126);
  // Serving progress.
  if (b.serving) {
    const defB = CATALOG_BY_ID[b.type];
    const total = defB.service / (1 + 0.2 * game.staff.length) / (1 + 0.2 * (b.level - 1));
    const frac = Math.max(0, Math.min(1, 1 - b.serveLeft / total));
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    rounded(ctx, plot.x + 14, plot.y + plot.h - 6, plot.w - 28, 6, 3);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    rounded(ctx, plot.x + 14, plot.y + plot.h - 6, (plot.w - 28) * frac, 6, 3);
    ctx.fill();
  }
  // Queue count.
  ctx.fillStyle = '#12324f';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'left';
  if (b.queue.length > 0) ctx.fillText(`queue ${b.queue.length}`, plot.x + 10, plot.y + plot.h - 12);
  if (selected) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    rounded(ctx, plot.x - 3, plot.y - 3, plot.w + 6, plot.h + 6, 16);
    ctx.stroke();
  }
  ctx.textAlign = 'left';
}

function drawPlot(ctx, plot, game) {
  if (plot.building) {
    drawBuilding(ctx, plot, plot.building, game);
    return;
  }
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.strokeStyle = '#b98a4b';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  rounded(ctx, plot.x, plot.y, plot.w, plot.h, 14);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#8a6d4b';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('+', plot.x + plot.w / 2, plot.y + 62);
  ctx.font = '15px sans-serif';
  ctx.fillText('Empty plot — click to build', plot.x + plot.w / 2, plot.y + 96);
  ctx.textAlign = 'left';
}

function drawCustomer(ctx, c) {
  const bob = Math.sin(c.bob) * 2;
  ctx.fillStyle = c.color;
  ctx.beginPath();
  ctx.arc(c.x, c.y + bob, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.skin;
  ctx.beginPath();
  ctx.arc(c.x, c.y - 12 + bob, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#12324f';
  ctx.beginPath();
  ctx.arc(c.x - 3, c.y - 13 + bob, 1.4, 0, Math.PI * 2);
  ctx.arc(c.x + 3, c.y - 13 + bob, 1.4, 0, Math.PI * 2);
  ctx.fill();
  if (c.state === 'queuing' && c.wait > c.patience * 0.6) {
    ctx.font = '14px sans-serif';
    ctx.fillText('💢', c.x - 7, c.y - 26 + bob);
  }
  if (c.vip) {
    ctx.fillStyle = '#b98a12';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('👑 VIP', c.x - 16, c.y - 40 + bob);
  }
}

// ---- sidebar tabs ----

function drawShopTab(ctx, game) {
  const sel = game.selected == null ? null : game.world.plots[game.selected];
  ctx.fillStyle = '#12324f';
  ctx.font = '14px sans-serif';
  ctx.fillText(
    sel
      ? (sel.building ? 'Pick a plot to build on it — this one is taken.' : 'Building on the selected plot:')
      : 'Click an empty plot first, then pick a building:',
    SIDE_X + 12, 100,
  );
  BUILDINGS.forEach((def, i) => {
    const r = shopCardRect(i);
    const afford = game.money >= def.cost && sel && !sel.building;
    ctx.fillStyle = afford ? '#ffffff' : '#efe9dc';
    rounded(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    ctx.strokeStyle = afford ? def.dark : '#c9bfa5';
    ctx.lineWidth = 2;
    rounded(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.stroke();
    ctx.font = '34px sans-serif';
    ctx.fillText(def.emoji, r.x + 12, r.y + 58);
    ctx.fillStyle = '#12324f';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText(def.name, r.x + 58, r.y + 28);
    ctx.font = '14px sans-serif';
    ctx.fillStyle = '#5a6b7a';
    ctx.fillText(`$${def.basePrice}/guest · ${def.service}s · upkeep $${def.upkeep}/day`, r.x + 58, r.y + 50);
    ctx.fillText(def.blurb, r.x + 58, r.y + 72);
    ctx.fillStyle = afford ? '#2a9d8f' : '#b03a2e';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`$${def.cost}`, r.x + r.w - 14, r.y + 34);
    ctx.textAlign = 'left';
  });
}

function drawStaffTab(ctx, game) {
  const canHire = game.staff.length < MAX_STAFF && game.money >= HIRE_COST;
  ctx.fillStyle = canHire ? '#2a9d8f' : '#b9b2a0';
  rounded(ctx, HIRE.x, HIRE.y, HIRE.w, HIRE.h, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Hire staff — $${HIRE_COST} + $${STAFF_WAGE}/day`, HIRE.x + HIRE.w / 2, HIRE.y + 28);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#12324f';
  ctx.font = '14px sans-serif';
  ctx.fillText('Each worker serves customers 20% faster.', SIDE_X + 12, 172);
  ctx.fillText(`Staff now: ${game.staff.length}/${MAX_STAFF}  ·  wages $${game.staff.length * STAFF_WAGE}/day`, SIDE_X + 12, 194);
  game.staff.forEach((s, i) => {
    const y = 224 + i * 44;
    ctx.fillStyle = '#ffffff';
    rounded(ctx, SIDE_X + 12, y, SIDE_W - 24, 36, 8);
    ctx.fill();
    ctx.fillStyle = '#12324f';
    ctx.font = '16px sans-serif';
    ctx.fillText(`👷 ${s.name}`, SIDE_X + 24, y + 23);
    ctx.fillStyle = '#5a6b7a';
    ctx.textAlign = 'right';
    ctx.fillText(`$${s.wage}/day · +20% speed`, SIDE_X + SIDE_W - 24, y + 23);
    ctx.textAlign = 'left';
  });
  if (game.staff.length === 0) {
    ctx.fillStyle = '#8a6d4b';
    ctx.font = '15px sans-serif';
    ctx.fillText('No staff yet. Queues grow — hire help!', SIDE_X + 12, 240);
  }
}

/** The Ads tab: buy a campaign, then the milestone list below it. */
function drawAdsTab(ctx, game) {
  ctx.fillStyle = '#12324f';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('Advertising — demand boost while it runs', SIDE_X + 12, 116);
  CAMPAIGNS.forEach((def, i) => {
    const r = adsCardRect(i);
    const left = campaignDaysLeft(game, def.id);
    const running = left > 0;
    const afford = !running && game.money >= def.cost;
    ctx.fillStyle = running ? '#fff3c4' : afford ? '#ffffff' : '#efe9dc';
    rounded(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    ctx.strokeStyle = running ? '#b98a12' : '#c9bfa5';
    ctx.lineWidth = 2;
    rounded(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.stroke();
    ctx.font = '30px sans-serif';
    ctx.fillText(def.emoji, r.x + 10, r.y + 48);
    ctx.fillStyle = '#12324f';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(def.name, r.x + 52, r.y + 26);
    ctx.font = '13px sans-serif';
    ctx.fillStyle = '#5a6b7a';
    ctx.fillText(`${def.days} days · demand ×${def.boost} — ${def.blurb}`, r.x + 52, r.y + 48);
    ctx.fillStyle = running ? '#b98a12' : afford ? '#2a9d8f' : '#b03a2e';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(running ? `ON · ${left}d left` : `$${def.cost}`, r.x + r.w - 14, r.y + 26);
    ctx.textAlign = 'left';
  });
  // Milestones.
  const my = 104 + CAMPAIGNS.length * 78 + 18;
  ctx.fillStyle = '#12324f';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(`🏆 Milestones — ${game.achievements.unlocked.length}/${ACHIEVEMENTS.length} unlocked`, SIDE_X + 12, my);
  ctx.font = '14px sans-serif';
  ctx.fillStyle = '#5a6b7a';
  ctx.fillText(`👑 VIPs: ${game.vipStats.served} served · ${game.vipStats.spawned} spotted · ${game.vipStats.lost} lost`, SIDE_X + 12, my + 22);
  let y = my + 48;
  for (const def of ACHIEVEMENTS) {
    const p = achievementProgress(game, def);
    const have = def.goal === 'reputation' ? p.have.toFixed(2) : Math.floor(p.have);
    ctx.fillStyle = p.done ? '#2a9d8f' : '#12324f';
    ctx.font = '14px sans-serif';
    ctx.fillText(`${p.done ? '✅' : '⬜'} ${def.emoji} ${def.name} — ${def.text}`, SIDE_X + 12, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = p.done ? '#2a9d8f' : '#5a6b7a';
    ctx.fillText(p.done ? `+$${def.bonus}` : `${have}/${p.want}`, SIDE_X + SIDE_W - 12, y);
    ctx.textAlign = 'left';
    y += 22;
    if (y > 770) break;
  }
}

function drawLedgerTab(ctx, game) {
  ctx.fillStyle = '#12324f';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('Today', SIDE_X + 12, 116);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = '#5a6b7a';
  ctx.fillText(`Income $${Math.round(game.dayIncome)}  ·  served ${game.dayServed}  ·  walked away ${game.dayAngry}`, SIDE_X + 12, 140);
  ctx.fillText(`Season: earned $${Math.round(game.stats.earned)} · spent $${Math.round(game.stats.spent)}`, SIDE_X + 12, 164);
  ctx.fillText(`Customers all season: ${game.stats.customers}`, SIDE_X + 12, 188);
  let y = 222;
  for (const entry of game.ledger.slice(0, 16)) {
    ctx.fillStyle = entry.amount < 0 ? '#b03a2e' : entry.amount > 0 ? '#2a9d8f' : '#12324f';
    ctx.font = '13px sans-serif';
    const text = `D${entry.day} ${entry.text}`;
    ctx.fillText(text.length > 52 ? text.slice(0, 52) + '…' : text, SIDE_X + 12, y);
    y += 22;
    if (y > 770) break;
  }
}

function drawSidebar(ctx, game) {
  ctx.fillStyle = '#f7f3ea';
  ctx.fillRect(SIDE_X, TOP_H, SIDE_W, H - TOP_H);
  // Tabs.
  for (const [tab, r] of Object.entries(SIDE_TABS)) {
    const active = game.sidebarTab === tab;
    ctx.fillStyle = active ? '#ffffff' : '#e2d9c2';
    rounded(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    ctx.fillStyle = '#12324f';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(tab === 'shop' ? '🛠️ Build' : tab === 'staff' ? '👷 Staff' : tab === 'ledger' ? '📒 Ledger' : '📣 Ads', r.x + r.w / 2, r.y + r.h / 2 + 1);
    ctx.textAlign = 'left';
  }
  if (game.sidebarTab === 'shop') drawShopTab(ctx, game);
  else if (game.sidebarTab === 'staff') drawStaffTab(ctx, game);
  else if (game.sidebarTab === 'ads') drawAdsTab(ctx, game);
  else drawLedgerTab(ctx, game);
}

// ---- bottom panel ----

function drawNoSelection(ctx, game) {
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('👆 Click an empty plot to build, or a building to manage it.', BOTTOM.x + 20, BOTTOM.y + 34);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = '#bcd6e8';
  ctx.fillText('Goal: reach $10,000 net worth by the end of Day 30. Weekends are busy, rain is slow,', BOTTOM.x + 20, BOTTOM.y + 66);
  ctx.fillText('heatwaves sell lemonade. Raise prices when queues are long — but not too far.', BOTTOM.x + 20, BOTTOM.y + 90);
  ctx.fillText('Keys: Space pause · 1 / 2 speed · Esc deselect · M mute', BOTTOM.x + 20, BOTTOM.y + 122);
  const frac = Math.min(1, currentNetWorth(game) / GOAL_NET_WORTH);
  ctx.fillStyle = '#0b2236';
  rounded(ctx, BOTTOM.x + 20, BOTTOM.y + 150, BOTTOM.w - 40, 18, 9);
  ctx.fill();
  ctx.fillStyle = '#f7c948';
  rounded(ctx, BOTTOM.x + 20, BOTTOM.y + 150, Math.max(18, (BOTTOM.w - 40) * frac), 18, 9);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '13px sans-serif';
  ctx.fillText(`Season progress: net worth ${money(currentNetWorth(game))} of ${money(GOAL_NET_WORTH)}`, BOTTOM.x + 20, BOTTOM.y + 188);
}

function drawEmptyPlot(ctx) {
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('🏗️ Empty plot', BOTTOM.x + 20, BOTTOM.y + 34);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = '#bcd6e8';
  ctx.fillText('Pick a building in the Build tab on the right — costs are shown there.', BOTTOM.x + 20, BOTTOM.y + 66);
  ctx.fillText('Cheap stands earn fast; hotels earn big but cost a fortune to keep.', BOTTOM.x + 20, BOTTOM.y + 90);
}

function drawBuildingPanel(ctx, game, b) {
  const def = CATALOG_BY_ID[b.type];
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(`${def.emoji} ${def.name}  ${levelStars(b.level)}`, BOTTOM.x + 20, BOTTOM.y + 34);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = '#bcd6e8';
  ctx.fillText(`Served today: ${b.servedToday} · earned today: $${b.earnedToday} · all time: ${b.servedTotal} guests, $${b.earnedTotal}`, BOTTOM.x + 20, BOTTOM.y + 62);
  ctx.fillText(`Upkeep $${def.upkeep}/day · queue ${b.queue.length} waiting`, BOTTOM.x + 20, BOTTOM.y + 86);
  // Price controls.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(`Price: $${b.price}`, BOTTOM.x + 20, BOTTOM.y + 116);
  const btns = panelButtons();
  paintPill(ctx, btns.priceDown, '−', false, 'bold 20px sans-serif');
  paintPill(ctx, btns.priceUp, '+', false, 'bold 20px sans-serif');
  ctx.font = '13px sans-serif';
  ctx.fillStyle = '#bcd6e8';
  ctx.fillText('(base $' + def.basePrice + ')', BOTTOM.x + 352, BOTTOM.y + 122);
  // Upgrade / sell.
  const upCost = b.level >= 3 ? null : upgradeCost(b.type, b.level);
  const upBg = upCost != null && game.money >= upCost ? '#2a9d8f' : '#5a6b7a';
  paintFlatButton(ctx, btns.upgrade, upCost == null ? 'MAX LEVEL' : `Upgrade $${upCost}`, upBg, '#ffffff', undefined, btns.upgrade.y + 26);
  paintFlatButton(ctx, btns.sell, `Sell $${Math.round(def.cost * SELLBACK_FRACTION)}`, '#b03a2e', '#ffffff', undefined, btns.sell.y + 26);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = '#bcd6e8';
  ctx.fillText('Upgrade: faster service, bigger queues, happier guests.', BOTTOM.x + 20, BOTTOM.y + 160);
  ctx.fillText('Too pricey and guests walk away — watch the queue.', BOTTOM.x + 20, BOTTOM.y + 184);
}

function drawBottomPanel(ctx, game) {
  ctx.fillStyle = '#12324f';
  rounded(ctx, BOTTOM.x, BOTTOM.y, BOTTOM.w, BOTTOM.h, 14);
  ctx.fill();
  const sel = game.selected == null ? null : game.world.plots[game.selected];
  if (!sel) {
    drawNoSelection(ctx, game);
    return;
  }
  if (!sel.building) {
    drawEmptyPlot(ctx);
    return;
  }
  drawBuildingPanel(ctx, game, sel.building);
}

// ---- screens ----

function drawPlaying(ctx, game) {
  drawBeach(ctx, game);
  for (const plot of game.world.plots) drawPlot(ctx, plot, game);
  for (const c of game.world.customers) drawCustomer(ctx, c);
  for (const coin of game.world.coins) {
    ctx.globalAlpha = 1 - coin.t * 0.4;
    ctx.fillStyle = '#f7c948';
    ctx.beginPath();
    ctx.arc(coin.x, coin.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a6d12';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('$', coin.x, coin.y + 4);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
  for (const f of game.world.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.t);
    ctx.fillStyle = f.color;
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(f.text, f.x, f.y);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
  drawTopStrip(ctx, game);
  drawSidebar(ctx, game);
  drawBottomPanel(ctx, game);
  if (game.achievements && game.achievements.toast) {
    ctx.fillStyle = 'rgba(18,50,79,0.92)';
    rounded(ctx, 290, 104, 300, 36, 10);
    ctx.fill();
    ctx.fillStyle = '#f7c948';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.achievements.toast, 440, 127);
    ctx.textAlign = 'left';
  }
  // Event banner.
  if (game.event) {
    ctx.fillStyle = 'rgba(18,50,79,0.92)';
    rounded(ctx, 240, 64, 400, 34, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${game.event.emoji} ${game.event.name}`, 440, 86);
    ctx.textAlign = 'left';
  }
  if (game.paused) {
    ctx.fillStyle = 'rgba(18,50,79,0.55)';
    ctx.fillRect(0, TOP_H, SIDE_X, H - TOP_H);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⏸ PAUSED', SIDE_X / 2, 380);
    ctx.font = '17px sans-serif';
    ctx.fillText('Press Space to resume', SIDE_X / 2, 420);
    ctx.textAlign = 'left';
  }
}

function drawDayEnd(ctx, game) {
  drawPlaying(ctx, game);
  ctx.fillStyle = 'rgba(10,25,40,0.6)';
  ctx.fillRect(0, 0, W, H);
  const s = game.daySummary;
  const box = { x: 340, y: 170, w: 600, h: 330 };
  ctx.fillStyle = '#f7f3ea';
  rounded(ctx, box.x, box.y, box.w, box.h, 16);
  ctx.fill();
  ctx.fillStyle = '#12324f';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Day ${game.day - 1} closed — ${s.profit >= 0 ? 'a good day!' : 'a tough day'}`, 640, box.y + 52);
  ctx.textAlign = 'left';
  ctx.font = '18px sans-serif';
  const rows = [
    ['Guests served', `${s.served}`],
    ['Walked away angry', `${s.angry}`],
    ['Income', `+${money(s.income)}`],
    ['Upkeep', `−${money(s.upkeep)}`],
    ['Wages', `−${money(s.wages)}`],
  ];
  let y = box.y + 100;
  for (const [label, value] of rows) {
    ctx.fillStyle = '#12324f';
    ctx.fillText(label, box.x + 40, y);
    ctx.textAlign = 'right';
    ctx.fillText(value, box.x + box.w - 40, y);
    ctx.textAlign = 'left';
    y += 34;
  }
  ctx.fillStyle = s.profit >= 0 ? '#2a9d8f' : '#b03a2e';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Day profit', box.x + 40, y + 6);
  ctx.textAlign = 'right';
  ctx.fillText(`${s.profit >= 0 ? '+' : '−'}${money(Math.abs(s.profit))}`, box.x + box.w - 40, y + 6);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#2a9d8f';
  rounded(ctx, NEXT_DAY.x, NEXT_DAY.y, NEXT_DAY.w, NEXT_DAY.h, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Start Day ${game.day} →`, 640, NEXT_DAY.y + 30);
  ctx.textAlign = 'left';
}

function drawProfit(ctx, game) {
  ctx.fillStyle = '#12324f';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#f7c948';
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(game.won ? '🏆 MANGO BAY TYCOON!' : '🌅 Season Over', 640, 120);
  ctx.fillStyle = '#ffffff';
  ctx.font = '22px sans-serif';
  ctx.fillText(
    game.won
      ? `You built a ${money(game.netWorth)} empire in 30 days. The bay is yours!`
      : `You ended at ${money(game.netWorth)} — the $${money(GOAL_NET_WORTH)} tycoon title slipped away.`,
    640, 164,
  );
  const rows = [
    ['Final cash', money(game.money)],
    ['Buildings kept', `${game.world.plots.filter((p) => p.building).length} (worth ${money(game.netWorth - game.money)})`],
    ['Net worth', money(game.netWorth)],
    ['Total earned', money(game.stats.earned)],
    ['Total spent', money(game.stats.spent)],
    ['Guests served', `${game.stats.served}`],
    ['Guests walked away', `${game.stats.angry}`],
    ['Staff hired', `${game.staff.length}`],
  ];
  ctx.textAlign = 'left';
  let y = 230;
  for (const [label, value] of rows) {
    ctx.fillStyle = '#bcd6e8';
    ctx.font = '19px sans-serif';
    ctx.fillText(label, 420, y);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(value, 860, y);
    ctx.textAlign = 'left';
    y += 40;
  }
  ctx.fillStyle = '#f7c948';
  rounded(ctx, AGAIN.x, AGAIN.y, AGAIN.w, AGAIN.h, 10);
  ctx.fill();
  ctx.fillStyle = '#12324f';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Play again ↻', 640, AGAIN.y + 30);
  ctx.textAlign = 'left';
}

function drawTitle(ctx, game) {
  // Sunset sky, sea, sand.
  const sky = ctx.createLinearGradient(0, 0, 0, 500);
  sky.addColorStop(0, '#ff9e6d');
  sky.addColorStop(0.55, '#ffc46b');
  sky.addColorStop(1, '#ffe8a3');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, 500);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(1020, 130, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3aa7d6';
  ctx.fillRect(0, 420, W, 130);
  ctx.fillStyle = '#7fd0ec';
  for (let i = 0; i < 14; i += 1) {
    ctx.beginPath();
    ctx.ellipse(((i * 97) % 1300) - 20, 450 + (i % 3) * 34, 44, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#f2d8a0';
  ctx.fillRect(0, 550, W, 250);
  // Decorative buildings on the sand.
  const deco = [
    { x: 180, color: '#f7c948', emoji: '🍋', label: 'Lemonade' },
    { x: 420, color: '#ef8354', emoji: '🌮', label: 'Tacos' },
    { x: 660, color: '#4cc9f0', emoji: '🏄', label: 'Surf' },
    { x: 900, color: '#b5179e', emoji: '🕹️', label: 'Arcade' },
  ];
  for (const d of deco) {
    ctx.fillStyle = d.color;
    rounded(ctx, d.x, 640, 150, 110, 12);
    ctx.fill();
    ctx.font = '52px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(d.emoji, d.x + 75, 708);
    ctx.fillStyle = '#12324f';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(d.label, d.x + 75, 740);
    ctx.textAlign = 'left';
  }
  ctx.fillStyle = '#12324f';
  ctx.font = 'bold 84px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MANGO BAY', 640, 200);
  ctx.font = 'bold 40px sans-serif';
  ctx.fillStyle = '#7a3b12';
  ctx.fillText('— Beachfront Tycoon —', 640, 258);
  ctx.fillStyle = '#12324f';
  ctx.font = '20px sans-serif';
  ctx.fillText('Build a strip of shops on the bay. Serve the crowds, mind the weather,', 640, 330);
  ctx.fillText('hire help, and reach $10,000 net worth in 30 days.', 640, 360);
  ctx.fillStyle = '#2a9d8f';
  rounded(ctx, START.x, START.y, START.w, START.h, 14);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('▶  Start Day 1', 640, START.y + 42);
  ctx.fillStyle = '#12324f';
  ctx.font = '16px sans-serif';
  ctx.fillText('Mouse to build · Space to pause · 1 / 2 game speed', 640, 782);
  ctx.textAlign = 'left';
  void game;
}

/** Draw the whole game for the current state. */
export function draw(ctx, game) {
  ctx.clearRect(0, 0, W, H);
  if (game.state === 'title') drawTitle(ctx, game);
  else if (game.state === 'dayend') drawDayEnd(ctx, game);
  else if (game.state === 'profit') drawProfit(ctx, game);
  else drawPlaying(ctx, game);
}
