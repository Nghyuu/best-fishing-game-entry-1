// Embermere — one day's fishing on a mountain tarn.
// Hold to charge a cast, let the power choose your spot, strike when the bobber
// plunges, then read the fish: reel while it rests, ease off while it runs.
// Sell the creel, better your tackle, and chase 300 coins before lantern-light.
'use strict';

const canvas = document.getElementById('lake');
const ctx = canvas.getContext('2d');
document.getElementById('fallback').style.display = 'none';

const ROD_REACH = [812, 986, 1146, 1236]; // farthest landing x per rod tier
const DAY_LENGTH = 360; // seconds of real time from dawn to night

const G = {
  ctx, t: 0, dayT: 0.03, day: 1, phase: 'dawn',
  state: 'title', prevState: 'ready', paused: false, help: false, sceneMode: false,
  coins: 40, earnedToday: 0, caughtToday: 0, bestToday: null, legendaryCaught: false,
  creel: [], log: [], records: {}, gear: { rod: 0, line: 0, lure: 0, creel: 0 },
  power: 0, powerDir: 1, holding: false,
  bobber: { x: 0, y: 0, dip: 0 }, castFrom: null, castTo: null, castT: 0,
  waitTimer: 0, nibbleTimer: 0, nibbleDip: 0, biteTimer: 0, pendingFish: null,
  fish: null, rodBend: 0.06, activeSpot: -1, sunX: 300,
  banner: '', bannerColor: '#fff6e0', bannerUntil: 0,
  particles: [], buttons: [], caughtCard: null, ambientTimer: 2, clickTimer: 0,
};

function rand(a, b) { return a + Math.random() * (b - a); }
function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

function setBanner(text, seconds, color) {
  G.banner = text;
  G.bannerColor = color || '#fff6e0';
  G.bannerUntil = G.t + (seconds || 2.4);
}

function clockText() {
  const mins = Math.round(330 + G.dayT * 1050);
  const h = Math.floor(mins / 60), m = mins % 60;
  return h + ':' + (m < 10 ? '0' : '') + m;
}

// ---------- casting ----------

function castTargetX(power) {
  const reach = ROD_REACH[G.gear.rod];
  return 402 + (power / 100) * (reach - 402);
}

function beginCharge() {
  G.state = 'charging';
  G.power = 0;
  G.powerDir = 1;
  G.activeSpot = -1;
}

function looseCast() {
  const targetX = castTargetX(G.power);
  const tip = rodTip(G);
  G.castFrom = { x: tip.x, y: tip.y };
  G.castTo = { x: targetX, y: 492 + spotAt(targetX) * 14 };
  G.castT = 0;
  G.state = 'casting';
  Sfx.castWhoosh();
}

function landBobber() {
  G.bobber.x = G.castTo.x;
  G.bobber.y = G.castTo.y;
  G.bobber.dip = 0;
  G.activeSpot = spotAt(G.bobber.x);
  G.state = 'waiting';
  G.waitTimer = rand(2.4, 6.4) / (1 + G.gear.lure * 0.16);
  G.nibbleTimer = rand(0.9, 1.8);
  spawnSplash(G, G.bobber.x, G.bobber.y, 14, 0.7);
  Sfx.plop();
  setBanner(SPOTS[G.activeSpot].name + ' — watch the bobber…', 2.2);
}

// ---------- the bite and the fight ----------

function startBite() {
  const sp = rollSpecies(G.activeSpot, G.phase, G.gear.lure, Math.random);
  const kg = rollWeight(sp, Math.random);
  G.pendingFish = { sp, kg, value: fishValue(sp, kg) };
  G.state = 'bite';
  G.biteTimer = 1.05;
  spawnSplash(G, G.bobber.x, G.bobber.y, 10, 0.8);
  Sfx.bite();
}

function strikeHook() {
  const p = G.pendingFish;
  G.fish = {
    sp: p.sp, kg: p.kg, value: p.value,
    x: G.bobber.x, y: 556, startX: G.bobber.x,
    progress: 16, tension: 24, snapTimer: 0,
    mode: 'rest', modeTimer: rand(1.3, 2.0),
    wiggle: 0, leapT: -1, leaptAt: [],
  };
  G.state = 'fight';
  G.rodBend = 0.55;
  spawnSplash(G, G.bobber.x, G.bobber.y, 26, 1.15);
  Sfx.hookSet();
  Sfx.splash(true);
  setBanner('Hooked! Something ' + (p.sp.tier === 'legendary' ? 'enormous' : p.kg > 1.5 ? 'heavy' : 'lively') + '…', 1.8, '#ffd76b');
}

function fishLength(fish) {
  return clamp(96 + fish.kg * 46, 110, 310);
}

function updateFight(dt) {
  const f = G.fish;
  f.modeTimer -= dt;
  f.wiggle += dt * (f.mode === 'run' ? 15 : 8);
  if (f.modeTimer <= 0) {
    if (f.mode === 'rest') { f.mode = 'warn'; f.modeTimer = 0.5; }
    else if (f.mode === 'warn') {
      f.mode = 'run';
      f.modeTimer = rand(1.0, 1.5) + f.sp.strength * 0.55;
      spawnSplash(G, f.x, 512, 16, 1);
      Sfx.splash(false);
    } else {
      f.mode = 'rest';
      f.modeTimer = rand(1.6, 2.7) / (0.7 + f.sp.strength * 0.35);
    }
  }

  const lineForgiveness = 1 + G.gear.line * 0.5;
  if (G.holding) {
    const gain = (f.mode === 'run' ? 3.4 : 12.5) * (1.18 - f.sp.strength * 0.2);
    f.progress += gain * dt;
    f.tension += (f.mode === 'run' ? 36 : 10.5) / lineForgiveness * dt * (0.75 + f.sp.strength * 0.3);
    G.clickTimer -= dt;
    if (G.clickTimer <= 0) { Sfx.reelClick(); G.clickTimer = 0.09; }
    if (f.tension > 78 && Math.random() < dt * 2.4) Sfx.creak();
  } else {
    f.tension -= 30 * dt;
    if (f.mode === 'run') f.progress -= 4.6 * dt;
  }
  f.tension = clamp(f.tension, 0, 112);
  f.progress = clamp(f.progress, 0, 100);

  // A strong fish leaps as it nears the dock; the line sings but holds.
  for (const mark of [52, 78]) {
    if (f.progress > mark && !f.leaptAt.includes(mark) && f.kg > 0.8) {
      f.leaptAt.push(mark);
      f.leapT = 0;
      Sfx.splash(true);
    }
  }
  if (f.leapT >= 0) {
    f.leapT += dt / 0.85;
    if (f.leapT >= 1) { f.leapT = -1; spawnSplash(G, f.x, 514, 30, 1.25); Sfx.splash(true); }
  }

  const homeX = 452;
  f.x = f.startX - (f.progress / 100) * (f.startX - homeX) + (f.mode === 'run' ? Math.sin(G.t * 7) * 9 : 0);
  f.y = 552 + Math.sin(G.t * 2.1) * 16 + (f.mode === 'run' ? 22 : 0);
  if (f.mode === 'run' && Math.random() < dt * 7) spawnRipple(G, f.x, 514, true);
  G.rodBend = clamp(0.18 + (f.tension / 100) * 0.78 + (f.mode === 'run' ? 0.1 : 0), 0, 1);

  if (f.tension >= 100) {
    f.snapTimer += dt;
    if (f.snapTimer > 0.65) return snapLine();
  } else {
    f.snapTimer = Math.max(0, f.snapTimer - dt * 2);
  }
  if (f.progress >= 100) return landFish();
  if (f.progress <= 0 && f.mode === 'run') {
    G.fish = null;
    G.state = 'ready';
    G.activeSpot = -1;
    setBanner('It shook free and took the deep water.', 2.6, '#ffb59d');
    Sfx.splash(false);
  }
}

function snapLine() {
  const name = G.fish.sp.name;
  G.fish = null;
  G.state = 'ready';
  G.activeSpot = -1;
  G.rodBend = 0.05;
  Sfx.snap();
  setBanner('SNAP! The ' + name + ' is gone — ease off during its runs.', 3.2, '#ff9d7d');
}

function landFish() {
  const f = G.fish;
  const record = !G.records[f.sp.id] || f.kg > G.records[f.sp.id];
  if (record) G.records[f.sp.id] = f.kg;
  const entry = { sp: f.sp, kg: f.kg, value: f.value, phase: G.phase, record };
  G.log.unshift(entry);
  G.caughtToday += 1;
  if (!G.bestToday || f.value > G.bestToday.value) G.bestToday = entry;
  if (f.sp.tier === 'legendary') G.legendaryCaught = true;
  let kept = true;
  if (G.creel.length < creelCapacity(G)) G.creel.push(entry);
  else kept = false;
  G.caughtCard = { entry, kept };
  G.fish = null;
  G.state = 'caught';
  G.activeSpot = -1;
  G.rodBend = 0.12;
  spawnSplash(G, 452, 512, 34, 1.3);
  Sfx.splash(true);
  Sfx.catchChime(f.sp.tier === 'legendary');
  setBanner('', 0);
}

// ---------- day flow ----------

function startNextDay() {
  G.day += 1;
  G.dayT = 0.015;
  G.earnedToday = 0;
  G.caughtToday = 0;
  G.bestToday = null;
  G.state = 'ready';
  setBanner('Day ' + G.day + ' — dawn on Embermere. Goal: ' + DAY_GOAL_COINS + ' coins.', 3.4, '#ffd76b');
}

function openLedger() {
  if (['fight', 'bite', 'charging', 'casting', 'title', 'dayend'].includes(G.state)) return;
  G.prevState = G.state;
  G.state = 'ledger';
  Sfx.uiClick();
}
function closeLedger() {
  G.state = G.prevState === 'ledger' ? 'ready' : G.prevState;
  Sfx.uiClick();
}

function handleButton(action) {
  if (action === 'sell') {
    const paid = sellCreel(G);
    if (paid > 0) { Sfx.coin(); setBanner('Sold the creel for ' + paid + ' coins.', 2.6, '#ffd76b'); }
  } else if (action === 'close') closeLedger();
  else if (action === 'ledger') openLedger();
  else if (action === 'help') G.help = !G.help;
  else if (action.startsWith('buy:')) {
    const result = buyGear(G, action.slice(4));
    if (result.ok) Sfx.coin(); else Sfx.deny();
    setBanner(result.text, 2.8, result.ok ? '#ffd76b' : '#ffb59d');
  }
}

// ---------- input ----------

function pressAction(x, y) {
  Sfx.wake();
  for (const b of G.buttons) {
    if (b.enabled && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      handleButton(b.action);
      return;
    }
  }
  if (G.help) { G.help = false; return; }
  G.holding = true;
  if (G.state === 'title') {
    G.state = 'ready';
    setBanner('Hold to charge a cast — power chooses your spot.', 3.2, '#ffd76b');
  } else if (G.state === 'ready') beginCharge();
  else if (G.state === 'bite') strikeHook();
  else if (G.state === 'waiting') {
    G.state = 'ready';
    G.activeSpot = -1;
    setBanner('Line lifted. Cast again when ready.', 1.8);
  } else if (G.state === 'caught') {
    G.state = 'ready';
    G.caughtCard = null;
  } else if (G.state === 'dayend') startNextDay();
}

function releaseAction() {
  if (G.state === 'charging' && G.holding) looseCast();
  G.holding = false;
}

function canvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (VIEW_W / rect.width),
    y: (e.clientY - rect.top) * (VIEW_H / rect.height),
  };
}
canvas.addEventListener('pointerdown', (e) => { const p = canvasPoint(e); pressAction(p.x, p.y); });
window.addEventListener('pointerup', releaseAction);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  Sfx.wake();
  if (e.code === 'Space' || e.code === 'Enter') {
    e.preventDefault();
    pressAction(-10, -10);
  } else if (e.code === 'KeyB' || e.code === 'KeyL') {
    if (G.state === 'ledger') closeLedger(); else openLedger();
  } else if (e.code === 'Escape') {
    if (G.help) G.help = false;
    else if (G.state === 'ledger') closeLedger();
  } else if (e.code === 'KeyH') G.help = !G.help;
  else if (e.code === 'KeyP') G.paused = !G.paused;
  else if (e.code === 'KeyM') setBanner(Sfx.toggleMute() ? 'Sound off.' : 'Sound on.', 1.4);
  else if (G.state === 'ledger' && e.code === 'KeyS') handleButton('sell');
  else if (G.state === 'ledger' && ['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(e.code)) {
    handleButton('buy:' + GEAR[Number(e.code.slice(5)) - 1].key);
  }
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space' || e.code === 'Enter') releaseAction();
});

// ---------- update ----------

function update(dt) {
  G.t += dt;
  G.phase = phaseAt(G.dayT);
  updateParticles(G, dt);
  if (['title', 'ledger', 'dayend'].includes(G.state) || G.paused) return;

  G.dayT += dt / DAY_LENGTH;
  if (G.dayT >= 1) {
    G.dayT = 1;
    G.state = 'dayend';
    G.fish = null;
    Sfx.catchChime(G.earnedToday >= DAY_GOAL_COINS);
    return;
  }

  // Ambient life: rising fish rings, dawn birdsong.
  G.ambientTimer -= dt;
  if (G.ambientTimer <= 0) {
    G.ambientTimer = rand(1.6, 4.2);
    spawnRipple(G, rand(430, 1200), rand(470, 620), Math.random() < 0.3);
    if ((G.phase === 'dawn' || G.phase === 'morning') && Math.random() < 0.55) Sfx.bird();
  }

  if (G.state === 'charging') {
    const speed = 105 - G.gear.rod * 9;
    G.power += G.powerDir * speed * dt;
    if (G.power >= 100) { G.power = 100; G.powerDir = -1; }
    if (G.power <= 0) { G.power = 0; G.powerDir = 1; }
    G.rodBend = 0.1 + (G.power / 100) * 0.3;
    G.activeSpot = spotAt(castTargetX(G.power));
  } else if (G.state === 'casting') {
    G.castT += dt / 0.78;
    G.rodBend = Math.max(0.06, G.rodBend - dt * 1.4);
    if (G.castT >= 1) landBobber();
  } else if (G.state === 'waiting') {
    G.rodBend += (0.08 - G.rodBend) * dt * 3;
    G.nibbleTimer -= dt;
    G.waitTimer -= dt;
    if (G.nibbleTimer <= 0 && G.waitTimer > 0.7) {
      G.nibbleTimer = rand(1.1, 2.4);
      G.nibbleDip = 7;
      spawnRipple(G, G.bobber.x, G.bobber.y + 6, false);
      Sfx.nibble();
    }
    G.nibbleDip = Math.max(0, G.nibbleDip - dt * 16);
    if (G.waitTimer <= 0) startBite();
  } else if (G.state === 'bite') {
    G.biteTimer -= dt;
    G.rodBend = 0.34 + Math.sin(G.t * 30) * 0.05;
    if (Math.random() < dt * 9) spawnRipple(G, G.bobber.x, G.bobber.y + 8, true);
    if (G.biteTimer <= 0) {
      G.state = 'ready';
      G.activeSpot = -1;
      G.pendingFish = null;
      setBanner('Too slow — it felt the hook and left.', 2.6, '#ffb59d');
      Sfx.splash(false);
    }
  } else if (G.state === 'fight') {
    updateFight(dt);
  } else {
    G.rodBend += (0.06 - G.rodBend) * dt * 3;
  }
}

// ---------- drawing the interface ----------

function drawHud() {
  ctx.fillStyle = 'rgba(9,30,42,0.78)';
  ctx.fillRect(0, 0, VIEW_W, 58);
  ctx.fillStyle = 'rgba(255,215,107,0.85)';
  ctx.fillRect(0, 58, VIEW_W, 3);

  ctx.textAlign = 'left';
  ctx.font = 'bold 27px Georgia, serif';
  ctx.fillStyle = '#ffd76b';
  ctx.fillText('🪙 ' + G.coins, 22, 40);
  ctx.fillStyle = '#eaf3ec';
  ctx.fillText('🧺 ' + G.creel.length + '/' + creelCapacity(G), 168, 40);
  ctx.font = '19px Georgia, serif';
  ctx.fillStyle = '#bcd4cc';
  ctx.fillText('worth ' + creelValue(G) + ' c', 262, 39);

  ctx.textAlign = 'center';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillStyle = '#fff6e0';
  const phaseIcon = { dawn: '🌅', morning: '🌤️', noon: '☀️', afternoon: '🌤️', dusk: '🌇', night: '🌙' }[G.phase];
  ctx.fillText('Day ' + G.day + ' · ' + phaseIcon + ' ' + G.phase + ' ' + clockText(), 640, 40);

  // Goal bar: coins earned toward the day's 300.
  ctx.textAlign = 'right';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillStyle = '#fff6e0';
  ctx.fillText('Goal ' + G.earnedToday + '/' + DAY_GOAL_COINS + (G.legendaryCaught ? '  ★' : ''), 1256, 30);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  rr(ctx, 1006, 38, 250, 12, 6);
  ctx.fill();
  ctx.fillStyle = G.earnedToday >= DAY_GOAL_COINS ? '#8fe388' : '#ffd76b';
  const gw = 250 * clamp(G.earnedToday / DAY_GOAL_COINS, 0, 1);
  if (gw > 4) { rr(ctx, 1006, 38, gw, 12, 6); ctx.fill(); }

  // Ledger and help pills, clear of the water.
  panelButton(G, 1116, 70, 140, 42, '📖 Log · Shop', 'ledger', true, false);
  panelButton(G, 1028, 70, 76, 42, '？ Help', 'help', true, false);

  // Current tackle, bottom-left above the instruction pill.
  ctx.textAlign = 'left';
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = 'rgba(234,243,236,0.92)';
  ctx.fillText('🎣 ' + gearName(G, 'rod') + '   🪝 ' + gearName(G, 'lure'), 22, 640);
}

function instructionText() {
  switch (G.state) {
    case 'ready': return 'HOLD to charge · release to cast';
    case 'charging': return 'Release to cast!';
    case 'casting': return 'Away it goes…';
    case 'waiting': return 'Wait for the plunge…';
    case 'bite': return 'STRIKE! Click or SPACE — now!';
    case 'fight': return G.holding ? 'Reeling… watch the tension!' : 'HOLD to reel · ease off on runs';
    case 'caught': return 'Click to cast again · B shop';
    default: return '';
  }
}

function drawInstruction() {
  const text = instructionText();
  if (!text) return;
  ctx.font = 'bold 21px Georgia, serif';
  const w = ctx.measureText(text).width + 44;
  ctx.fillStyle = 'rgba(9,30,42,0.8)';
  rr(ctx, 22, 652, w, 44, 12);
  ctx.fill();
  ctx.fillStyle = G.state === 'bite' ? '#ffd76b' : '#f2ead2';
  ctx.textAlign = 'left';
  ctx.fillText(text, 44, 681);
}

function drawBanner() {
  if (!G.banner || G.t > G.bannerUntil) return;
  ctx.textAlign = 'center';
  ctx.font = 'bold 40px Georgia, serif';
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(8,26,38,0.85)';
  const bannerY = G.state === 'fight' ? 226 : 128; // clear of the tension meter
  ctx.strokeText(G.banner, 640, bannerY);
  ctx.fillStyle = G.bannerColor;
  ctx.fillText(G.banner, 640, bannerY);
}

function drawPowerMeter() {
  const x = 1196, y = 196, h = 400, w = 40;
  ctx.fillStyle = 'rgba(9,30,42,0.82)';
  rr(ctx, x - 12, y - 52, w + 24, h + 92, 14);
  ctx.fill();
  ctx.fillStyle = '#fff6e0';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('CAST', x + w / 2, y - 26);
  ctx.fillText('POWER', x + w / 2, y - 4);
  // Spot bands behind the fill, so power reads as place.
  const bandColors = ['#7fae6b', '#4e9e7d', '#3d7fa8', '#2c4f8f'];
  for (let i = 0; i < 4; i++) {
    const spot = SPOTS[i];
    const reach = ROD_REACH[G.gear.rod];
    const p0 = clamp((spot.x0 - 402) / (reach - 402), 0, 1);
    const p1 = clamp((spot.x1 - 402) / (reach - 402), 0, 1);
    if (p1 <= p0) continue;
    ctx.fillStyle = bandColors[i];
    ctx.globalAlpha = 0.55;
    ctx.fillRect(x, y + h - p1 * h, w, (p1 - p0) * h);
    ctx.globalAlpha = 1;
  }
  const fillH = (G.power / 100) * h;
  const grad = ctx.createLinearGradient(0, y + h, 0, y);
  grad.addColorStop(0, '#8fe388');
  grad.addColorStop(0.6, '#ffd76b');
  grad.addColorStop(1, '#ff8a5c');
  ctx.fillStyle = grad;
  ctx.fillRect(x + 5, y + h - fillH, w - 10, fillH);
  ctx.strokeStyle = '#f4ead2';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#fff6e0';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText(Math.round(G.power) + '%', x + w / 2, y + h + 32);
  // Predicted landing ring on the water.
  const tx = castTargetX(G.power);
  const ty = 492 + spotAt(tx) * 14;
  ctx.strokeStyle = '#ffd76b';
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 7]);
  ctx.beginPath();
  ctx.ellipse(tx, ty + 6, 34 + Math.sin(G.t * 6) * 4, 11, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillStyle = '#ffd76b';
  ctx.fillText(SPOTS[spotAt(tx)].name, tx, ty - 26);
}

function drawTensionMeter() {
  const f = G.fish;
  if (!f) return;
  const x = 390, y = 76, w = 500;
  ctx.fillStyle = 'rgba(9,30,42,0.82)';
  rr(ctx, x - 16, y - 12, w + 32, 104, 14);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillStyle = f.tension > 80 ? '#ff9d7d' : '#fff6e0';
  ctx.fillText('LINE TENSION', x, y + 16);
  ctx.textAlign = 'right';
  ctx.fillText(f.mode === 'run' ? 'IT RUNS — EASE OFF!' : f.mode === 'warn' ? 'It gathers itself…' : 'It tires — REEL!',
    x + w, y + 16);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#8fe388');
  grad.addColorStop(0.55, '#ffd76b');
  grad.addColorStop(0.82, '#ff8a5c');
  grad.addColorStop(1, '#e83a2e');
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  rr(ctx, x, y + 26, w, 22, 8);
  ctx.fill();
  ctx.fillStyle = grad;
  const tw = w * clamp(f.tension / 100, 0, 1);
  if (tw > 6) { rr(ctx, x, y + 26, tw, 22, 8); ctx.fill(); }
  ctx.strokeStyle = '#f4ead2';
  ctx.lineWidth = 2;
  rr(ctx, x, y + 26, w, 22, 8);
  ctx.stroke();
  // Landing progress under the tension.
  ctx.textAlign = 'left';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillStyle = '#bcd4cc';
  ctx.fillText('FISH TO DOCK', x, y + 72);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  rr(ctx, x + 132, y + 58, w - 132, 14, 7);
  ctx.fill();
  ctx.fillStyle = '#7fd4e8';
  const pw = (w - 132) * clamp(f.progress / 100, 0, 1);
  if (pw > 5) { rr(ctx, x + 132, y + 58, pw, 14, 7); ctx.fill(); }
}

function drawCaughtCard() {
  const card = G.caughtCard;
  if (!card) return;
  const { entry, kept } = card;
  const x = 700, y = 196, w = 470, h = 300;
  ctx.fillStyle = 'rgba(9,30,42,0.88)';
  rr(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = entry.sp.tier === 'legendary' ? '#ff9d5c' : '#ffd76b';
  ctx.lineWidth = 3.5;
  rr(ctx, x, y, w, h, 18);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillStyle = TIER_COLOR[entry.sp.tier];
  ctx.fillText((entry.record ? '★ NEW RECORD · ' : '') + TIER_LABEL[entry.sp.tier], x + w / 2, y + 44);
  drawFish(ctx, entry.sp, x + w / 2, y + 118, clamp(150 + entry.kg * 34, 170, 330), 1, G.t * 6, 1);
  ctx.font = 'bold 42px Georgia, serif';
  ctx.fillStyle = '#fff6e0';
  ctx.fillText(entry.sp.name, x + w / 2, y + 208);
  ctx.font = 'bold 27px Georgia, serif';
  ctx.fillStyle = '#ffd76b';
  ctx.fillText(entry.kg.toFixed(2) + ' kg · worth ' + entry.value + ' coins', x + w / 2, y + 246);
  ctx.font = '20px Georgia, serif';
  ctx.fillStyle = '#bcd4cc';
  ctx.fillText(kept
    ? 'Into the creel (' + G.creel.length + '/' + creelCapacity(G) + ') · creel worth ' + creelValue(G) + ' c'
    : 'Creel full — released with thanks. Sell at the shop (B).', x + w / 2, y + 278);
}

function drawTitle() {
  ctx.fillStyle = 'rgba(8,24,36,0.42)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 96px Georgia, serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(8,26,38,0.8)';
  ctx.strokeText('EMBERMERE', 640, 238);
  ctx.fillStyle = '#ffe9b8';
  ctx.fillText('EMBERMERE', 640, 238);
  ctx.font = 'italic 32px Georgia, serif';
  ctx.fillStyle = '#f4ead2';
  ctx.fillText('one day’s fishing on the mountain tarn', 640, 288);
  ctx.font = '24px Georgia, serif';
  const lines = [
    'Hold to charge a cast — power chooses your spot, from reed shallows to the deep channel.',
    'Strike when the bobber plunges. Reel while the fish rests; ease off when it runs,',
    'or the line will snap. Spots and hours decide who bites: trout at dusk, eels by lantern-light,',
    'and Old Ember, the golden legend, only in deep water after dark.',
    'Sell your creel, better your tackle, and earn ' + DAY_GOAL_COINS + ' coins before night.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 640, 356 + i * 36));
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillStyle = '#ffd76b';
  ctx.fillText('Click or press SPACE to fish', 640, 588);
  ctx.font = '20px Georgia, serif';
  ctx.fillStyle = '#bcd4cc';
  ctx.fillText('Mouse or SPACE casts & reels · B shop · L log · H help · M sound · P pause', 640, 626);
}

function drawDayEnd() {
  ctx.fillStyle = 'rgba(8,22,34,0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const x = 340, y = 150, w = 600, h = 400;
  ctx.fillStyle = '#f4ead2';
  rr(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = '#a5825a';
  ctx.lineWidth = 4;
  rr(ctx, x, y, w, h, 18);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#4a3520';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText('🌙 Day ' + G.day + ' is done', 640, y + 72);
  ctx.font = '26px Georgia, serif';
  const goalMet = G.earnedToday >= DAY_GOAL_COINS;
  ctx.fillText('Earned ' + G.earnedToday + ' / ' + DAY_GOAL_COINS + ' coins ' + (goalMet ? '— goal met! ★' : ''), 640, y + 128);
  ctx.fillText('Fish landed: ' + G.caughtToday + ' · purse: ' + G.coins + ' coins', 640, y + 172);
  if (G.bestToday) {
    drawFish(ctx, G.bestToday.sp, 640, y + 238, 210, 1, 1.4, 1);
    ctx.font = 'bold 25px Georgia, serif';
    ctx.fillText('Best of the day: ' + G.bestToday.sp.name + ' · ' + G.bestToday.kg.toFixed(2) + ' kg · ' + G.bestToday.value + ' c', 640, y + 306);
  }
  if (G.legendaryCaught) {
    ctx.fillStyle = '#b5531f';
    ctx.font = 'bold 24px Georgia, serif';
    ctx.fillText('★ Old Ember has been caught — the tarn remembers. ★', 640, y + 344);
  }
  ctx.fillStyle = '#7a5c38';
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillText('The lantern dims. Click or SPACE for a new dawn.', 640, y + 380);
}

function drawHelp() {
  ctx.fillStyle = 'rgba(8,22,34,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const x = 290, y = 110, w = 700, h = 500;
  ctx.fillStyle = '#f4ead2';
  rr(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = '#a5825a';
  ctx.lineWidth = 4;
  rr(ctx, x, y, w, h, 18);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#4a3520';
  ctx.font = 'bold 38px Georgia, serif';
  ctx.fillText('How to fish Embermere', x + 44, y + 62);
  ctx.font = '23px Georgia, serif';
  const lines = [
    '🎣  HOLD mouse / SPACE to charge, release to cast.',
    '      Power chooses the spot — each holds different fish.',
    '🪝  Wait for the bobber to PLUNGE, then strike fast.',
    '🐟  In the fight, HOLD to reel while the fish rests.',
    '      When it RUNS, let go — full tension snaps the line.',
    '🌅  Hours matter: dawn perch, noon bream, dusk trout,',
    '      night eels and catfish, Old Ember in the deep dark.',
    '🧺  Sell the creel (B), upgrade rod, line, lure, creel.',
    '🎯  Earn ' + DAY_GOAL_COINS + ' coins before lantern-light ends the day.',
    '',
    'B shop · L log · S sell · 1–4 buy · M sound · P pause',
  ];
  lines.forEach((line, i) => ctx.fillText(line, x + 44, y + 116 + i * 37));
}

// ---------- frame ----------

function lineEndPoint() {
  const tip = rodTip(G);
  if (G.state === 'casting') {
    const f = clamp(G.castT, 0, 1);
    return {
      x: G.castFrom.x + (G.castTo.x - G.castFrom.x) * f,
      y: G.castFrom.y + (G.castTo.y - G.castFrom.y) * f - Math.sin(f * Math.PI) * 150,
      sag: 8,
    };
  }
  if (G.state === 'waiting' || G.state === 'bite') {
    const dip = G.state === 'bite' ? 22 : G.nibbleDip;
    return { x: G.bobber.x, y: G.bobber.y + dip - 24, sag: 34 };
  }
  if (G.state === 'fight' && G.fish) {
    const f = G.fish;
    const len = fishLength(f);
    let fy = f.y;
    if (f.leapT >= 0) fy = 500 - Math.sin(f.leapT * Math.PI) * 185;
    return { x: f.x - len * 0.46, y: fy - 6, sag: clamp(30 - f.tension * 0.3, 2, 30) };
  }
  // Idle: the lure dangles and sways from the tip.
  return { x: tip.x + Math.sin(G.t * 1.9) * 9, y: tip.y + 58, sag: 4 };
}

function draw() {
  G.buttons = [];
  G.phase = phaseAt(G.dayT);
  const pal = paletteAt(G.dayT);
  drawSky(ctx, G, pal);
  drawHills(ctx, G, pal);
  drawWater(ctx, G, pal);
  drawSpotProps(ctx, G);

  // The fighting fish, under the surface or leaping clear of it.
  if (G.state === 'fight' && G.fish) {
    const f = G.fish;
    const len = fishLength(f);
    if (f.leapT >= 0) {
      const ly = 500 - Math.sin(f.leapT * Math.PI) * 185;
      ctx.save();
      ctx.translate(f.x, ly);
      ctx.rotate(-0.5 + f.leapT * 1.0);
      ctx.translate(-f.x, -ly);
      drawFish(ctx, f.sp, f.x, ly, len, -1, f.wiggle, 1);
      ctx.restore();
    } else {
      drawFish(ctx, f.sp, f.x, f.y, len, -1, f.wiggle, 0.88);
      ctx.fillStyle = 'rgba(24,74,96,0.28)';
      ctx.beginPath();
      ctx.ellipse(f.x, f.y, len * 0.62, len * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // A landed fish arcs over the dock on the caught card's behalf.
  if (G.state === 'caught' && G.caughtCard) {
    drawFish(ctx, G.caughtCard.entry.sp, 452, 428 + Math.sin(G.t * 3) * 5,
      clamp(120 + G.caughtCard.entry.kg * 30, 130, 260), 1, G.t * 7, 1);
  }

  drawDock(ctx, G);
  drawAngler(ctx, G);
  const end = lineEndPoint();
  drawRodAndLine(ctx, G, end, end.sag);
  if (G.state === 'waiting' || G.state === 'bite') {
    const dip = G.state === 'bite' ? 22 : G.nibbleDip + Math.sin(G.t * 2.6) * 2.4;
    drawBobber(ctx, G.bobber.x, G.bobber.y + Math.sin(G.t * 2.6) * 2.4, dip);
  }
  if (G.state === 'casting') drawBobber(ctx, end.x, end.y + 24, 0);
  drawParticles(ctx, G);
  drawSpotLabels(ctx, G);

  if (G.state !== 'title') drawHud();
  if (G.state === 'charging') drawPowerMeter();
  if (G.state === 'fight') drawTensionMeter();
  if (G.state === 'caught') drawCaughtCard();
  drawInstruction();
  drawBanner();
  if (G.state === 'ledger') drawLedger(ctx, G);
  if (G.state === 'title') drawTitle();
  if (G.state === 'dayend') drawDayEnd();
  if (G.help) drawHelp();
  if (G.paused && G.state !== 'title') {
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px Georgia, serif';
    ctx.fillStyle = '#fff6e0';
    ctx.fillText('Paused — P to resume', 640, 380);
  }
}

let lastStamp = 0;
function frame(stamp) {
  const dt = lastStamp ? clamp((stamp - lastStamp) / 1000, 0, 0.05) : 0.016;
  lastStamp = stamp;
  if (!G.sceneMode) update(dt);
  draw();
  requestAnimationFrame(frame);
}

// ---------- posed scenes for screenshots (?scene=cover|cast|fight|shop) ----------
// Harmless in normal play: without the parameter the game starts at the title.

function seedCreelAndLog(entries) {
  G.creel = entries.slice();
  G.log = entries.slice().reverse();
  for (const e of entries) G.records[e.sp.id] = Math.max(G.records[e.sp.id] || 0, e.kg);
}
function logEntry(id, kg, phase, record) {
  const sp = SPECIES.find((s) => s.id === id);
  return { sp, kg, value: fishValue(sp, kg), phase, record: !!record };
}
function stillDrops(x, y, count, spread) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    G.particles.push({
      kind: 'drop', x: x + Math.cos(a) * spread * (0.4 + (i % 5) / 6),
      y: y - Math.abs(Math.sin(a)) * spread * 0.8 - (i % 4) * 9,
      vx: 0, vy: 0, age: 0.1, life: 1, r: 2.4 + (i % 3),
    });
  }
  G.particles.push({ kind: 'ring', x, y: y + 6, age: 0.35, life: 1.2, r: 12 });
  G.particles.push({ kind: 'ring', x, y: y + 6, age: 0.7, life: 1.2, r: 12 });
}

function setupScene(name) {
  G.sceneMode = true;
  G.t = 14.25;
  G.bannerUntil = 999;
  if (name === 'cover') {
    G.dayT = 0.07; G.coins = 184; G.earnedToday = 212;
    G.gear = { rod: 1, line: 1, lure: 1, creel: 1 };
    seedCreelAndLog([
      logEntry('perch', 0.72, 'dawn'), logEntry('minnow', 0.24, 'dawn'),
      logEntry('dace', 0.55, 'morning'), logEntry('bream', 1.34, 'morning'),
      logEntry('perch', 0.88, 'morning', true), logEntry('carp', 2.1, 'morning'),
      logEntry('trout', 1.12, 'dawn'),
    ]);
    const sp = SPECIES.find((s) => s.id === 'pike');
    G.state = 'fight';
    G.activeSpot = 2;
    G.fish = { sp, kg: 2.4, value: fishValue(sp, 2.4), x: 742, y: 556, startX: 838,
      progress: 72, tension: 66, snapTimer: 0, mode: 'rest', modeTimer: 2,
      wiggle: 2.2, leapT: 0.42, leaptAt: [52] };
    G.rodBend = 0.8;
    G.holding = true;
    setBanner('Lantern Pike on the line!', 999, '#ffd76b');
    stillDrops(742, 512, 26, 66);
  } else if (name === 'cast') {
    G.dayT = 0.3; G.coins = 96; G.earnedToday = 58;
    G.gear = { rod: 1, line: 0, lure: 1, creel: 0 };
    seedCreelAndLog([logEntry('perch', 0.61, 'morning'), logEntry('dace', 0.44, 'morning'), logEntry('bream', 1.05, 'morning')]);
    G.state = 'waiting';
    G.activeSpot = 3;
    G.bobber = { x: 1064, y: 534, dip: 0 };
    G.nibbleDip = 6;
    G.rodBend = 0.1;
    setBanner('Deep Channel — something is nosing the lure…', 999);
    stillDrops(1064, 540, 4, 18);
    G.particles.push({ kind: 'ring', x: 1064, y: 542, age: 0.2, life: 1.2, r: 8 });
    G.particles.push({ kind: 'ring', x: 640, y: 586, age: 0.5, life: 1.2, r: 10 });
  } else if (name === 'fight') {
    G.dayT = 0.855; G.coins = 231; G.earnedToday = 186;
    G.gear = { rod: 2, line: 1, lure: 2, creel: 1 };
    seedCreelAndLog([
      logEntry('carp', 2.6, 'afternoon'), logEntry('bream', 1.5, 'afternoon'),
      logEntry('trout', 1.3, 'dusk'), logEntry('perch', 0.8, 'dusk'),
      logEntry('catfish', 3.1, 'dusk', true), logEntry('dace', 0.6, 'afternoon'),
      logEntry('perch', 0.66, 'dusk'), logEntry('eel', 1.4, 'dusk'),
    ]);
    const sp = SPECIES.find((s) => s.id === 'pike');
    G.state = 'fight';
    G.activeSpot = 3;
    G.fish = { sp, kg: 3.4, value: fishValue(sp, 3.4), x: 884, y: 572, startX: 1064,
      progress: 38, tension: 87, snapTimer: 0, mode: 'run', modeTimer: 1.4,
      wiggle: 4.1, leapT: -1, leaptAt: [] };
    G.rodBend = 0.94;
    G.holding = false;
    setBanner('', 0);
    stillDrops(884, 516, 18, 52);
  } else if (name === 'shop') {
    G.dayT = 0.88; G.coins = 268; G.earnedToday = 244;
    G.gear = { rod: 2, line: 1, lure: 2, creel: 1 };
    seedCreelAndLog([
      logEntry('trout', 1.42, 'dusk', true), logEntry('pike', 2.4, 'dusk'),
      logEntry('carp', 2.85, 'afternoon'), logEntry('bream', 1.62, 'afternoon'),
      logEntry('catfish', 3.4, 'dusk'), logEntry('perch', 0.84, 'morning'),
      logEntry('dace', 0.58, 'morning'), logEntry('eel', 1.15, 'dawn'),
    ]);
    G.creel = G.log.slice(0, 5).reverse();
    G.state = 'ledger';
    G.prevState = 'ready';
    G.rodBend = 0.06;
    setBanner('', 0);
  }
}

const sceneParam = new URLSearchParams(window.location.search).get('scene');
if (sceneParam) setupScene(sceneParam);
requestAnimationFrame(frame);
