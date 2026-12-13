// Embermere ledger: the catch log, the day's takings, and the tackle shop.
// One panel, two pages — B opens the shop, L opens the log, both show the creel's worth.
'use strict';

// Four lines of gear, three upgrades each. Prices are in coins earned from the tarn.
const GEAR = [
  { key: 'rod', name: 'Rod', icon: '🎣',
    tiers: [
      { name: 'Hazel Wand', note: 'casts to the lily pads' },
      { name: 'Split-Cane Rod', note: 'reaches the fallen log' },
      { name: 'Carbon Long Rod', note: 'commands the deep channel' },
      { name: 'Emberglass Rod', note: 'casts anywhere, feather-light' },
    ],
    prices: [60, 150, 320] },
  { key: 'line', name: 'Line', icon: '🧵',
    tiers: [
      { name: 'Twine', note: 'snaps if you bully it' },
      { name: 'Braided Silk', note: 'forgives a hard run' },
      { name: 'Riversteel Line', note: 'holds a pike at full song' },
      { name: 'Dragonhair Line', note: 'nearly unbreakable' },
    ],
    prices: [50, 130, 280] },
  { key: 'lure', name: 'Lure', icon: '🪝',
    tiers: [
      { name: 'Bread Crust', note: 'minnows approve' },
      { name: 'Brass Spinner', note: 'perch and bream take notice' },
      { name: 'Moonmoth Fly', note: 'rare fish rise to it' },
      { name: 'Golden Ember Lure', note: 'Old Ember has seen it…' },
    ],
    prices: [45, 120, 260] },
  { key: 'creel', name: 'Creel', icon: '🧺',
    tiers: [
      { name: 'Wicker Creel', note: 'holds 6 fish' },
      { name: 'Deep Creel', note: 'holds 10 fish' },
      { name: 'Market Hamper', note: 'holds 16 fish' },
      { name: 'Fishmonger’s Barrow', note: 'holds 24 fish' },
    ],
    prices: [40, 100, 200] },
];
const CREEL_SIZES = [6, 10, 16, 24];
const DAY_GOAL_COINS = 300;

function creelCapacity(G) { return CREEL_SIZES[G.gear.creel]; }
function creelValue(G) { return G.creel.reduce((sum, c) => sum + c.value, 0); }
function gearName(G, key) {
  const def = GEAR.find((g) => g.key === key);
  return def.tiers[G.gear[key]].name;
}

// Sell the whole creel at the dockside stall; returns the coins paid.
function sellCreel(G) {
  const paid = creelValue(G);
  if (paid > 0) {
    G.coins += paid;
    G.earnedToday += paid;
    G.creel = [];
  }
  return paid;
}

// Buy the next tier of one gear line if the purse allows. Returns a message for the banner.
function buyGear(G, key) {
  const def = GEAR.find((g) => g.key === key);
  const tier = G.gear[key];
  if (tier >= def.prices.length) return { ok: false, text: def.name + ' is already the finest on the tarn.' };
  const price = def.prices[tier];
  if (G.coins < price) return { ok: false, text: 'Not enough coins — ' + def.tiers[tier + 1].name + ' costs ' + price + '.' };
  G.coins -= price;
  G.gear[key] = tier + 1;
  return { ok: true, text: 'Bought the ' + def.tiers[tier + 1].name + ' for ' + price + ' coins.' };
}

function panelButton(G, x, y, w, h, label, action, enabled, gold) {
  G.buttons.push({ x, y, w, h, action, enabled: enabled !== false });
  const ctx = G.ctx;
  ctx.fillStyle = enabled === false ? 'rgba(90,100,100,0.55)' : gold ? '#b5771f' : '#2e5d4f';
  rr(ctx, x, y, w, h, 9);
  ctx.fill();
  if (gold && enabled !== false) {
    ctx.strokeStyle = '#ffd76b';
    ctx.lineWidth = 2;
    rr(ctx, x, y, w, h, 9);
    ctx.stroke();
  }
  ctx.fillStyle = enabled === false ? 'rgba(240,240,230,0.6)' : '#fff6e0';
  ctx.font = 'bold 18px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 6);
}

// The ledger panel: parchment over a dimmed tarn, log on the left page, shop on the right.
function drawLedger(ctx, G) {
  ctx.fillStyle = 'rgba(8,22,32,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const px = 150, py = 74, pw = 980, ph = 566;
  ctx.fillStyle = '#f4ead2';
  rr(ctx, px, py, pw, ph, 16);
  ctx.fill();
  ctx.strokeStyle = '#a5825a';
  ctx.lineWidth = 4;
  rr(ctx, px, py, pw, ph, 16);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(165,130,90,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px + pw / 2, py + 18);
  ctx.lineTo(px + pw / 2, py + ph - 18);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#4a3520';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText('📖 Catch Log', px + 36, py + 52);
  ctx.fillText('🛒 Tackle Shop', px + pw / 2 + 36, py + 52);
  ctx.font = '19px Georgia, serif';
  ctx.fillStyle = '#7a5c38';
  ctx.fillText('Day ' + G.day + ' · earned ' + G.earnedToday + ' / ' + DAY_GOAL_COINS + ' coins', px + 36, py + 82);
  ctx.fillText('Purse: ' + G.coins + ' coins', px + pw / 2 + 36, py + 82);

  // Left page: the most recent catches, newest first, with the creel's running worth.
  let ly = py + 122;
  if (!G.log.length) {
    ctx.fillStyle = '#8a6f4a';
    ctx.font = 'italic 20px Georgia, serif';
    ctx.fillText('Nothing yet — the tarn is waiting.', px + 36, ly);
    ly += 34;
  }
  for (const entry of G.log.slice(0, 7)) {
    drawFish(ctx, entry.sp, px + 84, ly - 8, 58, 1, 1.2, 1);
    ctx.fillStyle = '#3d2c1c';
    ctx.font = 'bold 21px Georgia, serif';
    ctx.fillText(entry.sp.name, px + 122, ly);
    ctx.font = '18px Georgia, serif';
    ctx.fillStyle = '#7a5c38';
    ctx.fillText(entry.kg.toFixed(2) + ' kg · ' + entry.phase + (entry.record ? ' · ★ record' : ''), px + 122, ly + 23);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#96601c';
    ctx.font = 'bold 21px Georgia, serif';
    ctx.fillText(entry.value + ' c', px + pw / 2 - 34, ly + 4);
    ctx.textAlign = 'left';
    ly += 44;
  }
  const creelLineY = py + ph - 104;
  ctx.fillStyle = '#4a3520';
  ctx.font = 'bold 21px Georgia, serif';
  ctx.fillText('Creel: ' + G.creel.length + ' / ' + creelCapacity(G) + ' fish · worth ' + creelValue(G) + ' coins', px + 36, creelLineY);
  panelButton(G, px + 36, creelLineY + 16, 252, 46, 'Sell creel  (S)', 'sell', G.creel.length > 0, true);
  panelButton(G, px + 304, creelLineY + 16, 150, 46, 'Back  (Esc)', 'close', true, false);

  // Right page: four gear lines with the next upgrade priced.
  ctx.textAlign = 'left';
  let gy = py + 116;
  GEAR.forEach((def, i) => {
    const tier = G.gear[def.key];
    const gx = px + pw / 2 + 36;
    ctx.textAlign = 'left'; // panelButton centres its label; rows are left-aligned
    ctx.fillStyle = '#3d2c1c';
    ctx.font = 'bold 23px Georgia, serif';
    ctx.fillText(def.icon + ' ' + def.name + ': ' + def.tiers[tier].name, gx, gy);
    ctx.font = '17px Georgia, serif';
    ctx.fillStyle = '#7a5c38';
    const pips = '●'.repeat(tier + 1) + '○'.repeat(3 - tier);
    ctx.fillText(pips + '  ' + def.tiers[tier].note, gx, gy + 25);
    if (tier < def.prices.length) {
      const price = def.prices[tier];
      panelButton(G, gx + 268, gy - 22, 168, 46,
        'Upgrade ' + price + ' c  (' + (i + 1) + ')', 'buy:' + def.key, G.coins >= price, false);
      ctx.font = '16px Georgia, serif';
      ctx.fillStyle = '#8a6f4a';
      ctx.textAlign = 'left';
      ctx.fillText('→ ' + def.tiers[tier + 1].name, gx, gy + 47);
    } else {
      ctx.font = 'bold 17px Georgia, serif';
      ctx.fillStyle = '#96601c';
      ctx.fillText('Finest on the tarn ★', gx + 268, gy + 6);
    }
    gy += 92;
  });
  ctx.fillStyle = '#7a5c38';
  ctx.font = 'italic 17px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('Better rods reach farther water; stronger line', px + pw / 2 + 36, gy + 6);
  ctx.fillText('forgives a run; finer lures wake rarer fish.', px + pw / 2 + 36, gy + 30);
}
