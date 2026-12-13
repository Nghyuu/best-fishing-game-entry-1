// Embermere scenery: sky palettes for every hour, layered hills, animated water,
// the four fishing spots, the dock, the angler and a rod that bends under load.
'use strict';

const VIEW_W = 1280;
const VIEW_H = 720;
const HORIZON = 302;

// The four spots a cast can land in, left (near the dock) to right (far water).
const SPOTS = [
  { name: 'Reed Shallows', x0: 372, x1: 558, hint: 'minnow · perch · carp' },
  { name: 'Lily Pads', x0: 558, x1: 742, hint: 'perch · bream · pike' },
  { name: 'Fallen Log', x0: 742, x1: 932, hint: 'trout · catfish · carp' },
  { name: 'Deep Channel', x0: 932, x1: 1252, hint: 'pike · eel · Old Ember' },
];

function spotAt(x) {
  for (let i = 0; i < SPOTS.length; i++) if (x >= SPOTS[i].x0 && x < SPOTS[i].x1) return i;
  return x < SPOTS[0].x0 ? 0 : SPOTS.length - 1;
}

// One palette keyframe per stretch of the day; the sky is lerped between neighbours.
const DAY_KEYS = [
  { t: 0.00, phase: 'dawn',      skyTop: '#3d4a7a', skyMid: '#c96f5a', skyLow: '#f6b26b', waterTop: '#7a5a63', waterLow: '#2c3e55', hillFar: '#5a5f86', hillNear: '#37486b', sun: '#ffd9a0', glow: 0.95 },
  { t: 0.16, phase: 'morning',   skyTop: '#5d94c4', skyMid: '#a8cbe0', skyLow: '#f2e3ba', waterTop: '#5d8aa3', waterLow: '#274b63', hillFar: '#6f8f7d', hillNear: '#3d5c4a', sun: '#fff3c4', glow: 0.55 },
  { t: 0.42, phase: 'noon',      skyTop: '#4a90d9', skyMid: '#9fd0ee', skyLow: '#e8f4f2', waterTop: '#4f93ad', waterLow: '#1f4c66', hillFar: '#7ba583', hillNear: '#41684c', sun: '#ffffff', glow: 0.35 },
  { t: 0.64, phase: 'afternoon', skyTop: '#5d8fc0', skyMid: '#b5c9d4', skyLow: '#f4dcb0', waterTop: '#57879b', waterLow: '#24495e', hillFar: '#71896f', hillNear: '#3c5a45', sun: '#ffe9b0', glow: 0.5 },
  { t: 0.82, phase: 'dusk',      skyTop: '#43386e', skyMid: '#b6546b', skyLow: '#f59a56', waterTop: '#6e4f66', waterLow: '#26324e', hillFar: '#55496e', hillNear: '#2f3a55', sun: '#ffb26b', glow: 1.0 },
  { t: 0.94, phase: 'night',     skyTop: '#101c38', skyMid: '#1d2f52', skyLow: '#39506e', waterTop: '#27405c', waterLow: '#122539', hillFar: '#233453', hillNear: '#16263e', sun: '#e8eef7', glow: 0.25 },
  { t: 1.00, phase: 'night',     skyTop: '#101c38', skyMid: '#1d2f52', skyLow: '#39506e', waterTop: '#27405c', waterLow: '#122539', hillFar: '#233453', hillNear: '#16263e', sun: '#e8eef7', glow: 0.25 },
];

function phaseAt(dayT) {
  if (dayT < 0.16) return 'dawn';
  if (dayT < 0.42) return 'morning';
  if (dayT < 0.64) return 'noon';
  if (dayT < 0.82) return 'afternoon';
  if (dayT < 0.94) return 'dusk';
  return 'night';
}

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function mixColor(a, b, t) {
  const ca = hexRgb(a), cb = hexRgb(b);
  const r = Math.round(ca[0] + (cb[0] - ca[0]) * t);
  const g = Math.round(ca[1] + (cb[1] - ca[1]) * t);
  const bl = Math.round(ca[2] + (cb[2] - ca[2]) * t);
  return 'rgb(' + r + ',' + g + ',' + bl + ')';
}

function paletteAt(dayT) {
  let a = DAY_KEYS[0], b = DAY_KEYS[DAY_KEYS.length - 1];
  for (let i = 0; i < DAY_KEYS.length - 1; i++) {
    if (dayT >= DAY_KEYS[i].t && dayT <= DAY_KEYS[i + 1].t) { a = DAY_KEYS[i]; b = DAY_KEYS[i + 1]; break; }
  }
  const span = Math.max(0.0001, b.t - a.t);
  const t = Math.min(1, Math.max(0, (dayT - a.t) / span));
  const pal = { phase: phaseAt(dayT), glow: a.glow + (b.glow - a.glow) * t };
  for (const k of ['skyTop', 'skyMid', 'skyLow', 'waterTop', 'waterLow', 'hillFar', 'hillNear', 'sun']) {
    pal[k] = mixColor(a[k], b[k], t);
  }
  return pal;
}

// Deterministic scatter for pines, stars and shimmer, so every frame agrees with itself.
function seeded(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const PINES = (() => {
  const rand = seeded(20261213);
  const trees = [];
  for (let i = 0; i < 90; i++) trees.push({ x: rand() * VIEW_W, s: 0.5 + rand() * 1.1, layer: rand() < 0.55 ? 0 : 1 });
  return trees;
})();
const STARS = (() => {
  const rand = seeded(777);
  const stars = [];
  for (let i = 0; i < 130; i++) stars.push({ x: rand() * VIEW_W, y: rand() * 250, r: 0.6 + rand() * 1.5, tw: rand() * 6.28 });
  return stars;
})();

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSky(ctx, G, pal) {
  const grad = ctx.createLinearGradient(0, 0, 0, HORIZON + 30);
  grad.addColorStop(0, pal.skyTop);
  grad.addColorStop(0.55, pal.skyMid);
  grad.addColorStop(1, pal.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, HORIZON + 30);

  const nightness = G.dayT > 0.9 ? Math.min(1, (G.dayT - 0.9) / 0.06) : 0;
  if (nightness > 0) {
    for (const st of STARS) {
      ctx.globalAlpha = nightness * (0.45 + 0.55 * Math.abs(Math.sin(G.t * 0.8 + st.tw)));
      ctx.fillStyle = '#eaf0ff';
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Sun arcs across the day; after dusk the moon takes its place.
  const sunT = Math.min(1, G.dayT / 0.94);
  const sunX = 170 + sunT * 940;
  const sunY = HORIZON - 26 - Math.sin(sunT * Math.PI) * 205;
  if (G.dayT < 0.96) {
    const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 150);
    halo.addColorStop(0, pal.sun);
    halo.addColorStop(0.18, 'rgba(255,205,130,' + (0.55 * pal.glow) + ')');
    halo.addColorStop(1, 'rgba(255,205,130,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
    ctx.fillStyle = pal.sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 30, 0, Math.PI * 2);
    ctx.fill();
  }
  if (nightness > 0) {
    ctx.globalAlpha = nightness;
    ctx.fillStyle = '#eef2f8';
    ctx.beginPath();
    ctx.arc(1085, 84, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.skyTop;
    ctx.beginPath();
    ctx.arc(1097, 76, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  G.sunX = sunX;

  // Slow clouds, tinted by the hour.
  ctx.fillStyle = 'rgba(255,246,230,0.5)';
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 263 + G.t * (4 + i)) % (VIEW_W + 320)) - 160;
    const cy = 52 + (i % 3) * 44 + Math.sin(i * 2.4) * 8;
    const s = 0.75 + (i % 3) * 0.3;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 74 * s, 17 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 44 * s, cy + 5 * s, 52 * s, 13 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 48 * s, cy + 6 * s, 46 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Two birds crossing now and then, wings beating.
  if (G.phase !== 'night') {
    ctx.strokeStyle = 'rgba(30,45,60,0.75)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 3; i++) {
      const bx = ((G.t * 26 + i * 430) % (VIEW_W + 200)) - 100;
      const by = 92 + i * 30 + Math.sin(G.t * 1.3 + i * 2) * 7;
      const flap = Math.sin(G.t * 9 + i * 1.7) * 6;
      ctx.beginPath();
      ctx.moveTo(bx - 13, by - flap);
      ctx.quadraticCurveTo(bx - 4, by + 3, bx, by);
      ctx.quadraticCurveTo(bx + 4, by + 3, bx + 13, by - flap);
      ctx.stroke();
    }
  }
}

function hillPath(ctx, baseY, amp, seedOff) {
  ctx.beginPath();
  ctx.moveTo(0, HORIZON + 4);
  for (let x = 0; x <= VIEW_W; x += 32) {
    const y = baseY - Math.abs(Math.sin(x * 0.004 + seedOff)) * amp - Math.sin(x * 0.011 + seedOff * 2) * amp * 0.35;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(VIEW_W, HORIZON + 4);
  ctx.closePath();
}

function drawHills(ctx, G, pal) {
  ctx.fillStyle = pal.hillFar;
  hillPath(ctx, HORIZON - 38, 92, 1.7);
  ctx.fill();
  ctx.fillStyle = pal.hillNear;
  hillPath(ctx, HORIZON - 6, 58, 4.2);
  ctx.fill();
  // Pine silhouettes standing on the near ridge.
  ctx.fillStyle = pal.hillNear;
  for (const tree of PINES) {
    if (tree.layer !== 1) continue;
    const ridgeY = HORIZON - 6 - Math.abs(Math.sin(tree.x * 0.004 + 4.2)) * 58 - Math.sin(tree.x * 0.011 + 8.4) * 20;
    const h = 30 * tree.s;
    ctx.beginPath();
    ctx.moveTo(tree.x, ridgeY - h);
    ctx.lineTo(tree.x - h * 0.34, ridgeY + 4);
    ctx.lineTo(tree.x + h * 0.34, ridgeY + 4);
    ctx.closePath();
    ctx.fill();
  }
  // Mist lying on the water at dawn and dusk.
  const mist = G.phase === 'dawn' || G.phase === 'dusk' ? 0.34 : G.phase === 'night' ? 0.16 : 0.07;
  const grad = ctx.createLinearGradient(0, HORIZON - 26, 0, HORIZON + 42);
  grad.addColorStop(0, 'rgba(255,240,220,0)');
  grad.addColorStop(0.55, 'rgba(255,240,220,' + mist + ')');
  grad.addColorStop(1, 'rgba(255,240,220,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, HORIZON - 26, VIEW_W, 68);
}

function drawWater(ctx, G, pal) {
  const grad = ctx.createLinearGradient(0, HORIZON, 0, VIEW_H);
  grad.addColorStop(0, pal.waterTop);
  grad.addColorStop(0.35, mixColor('#2e5d72', '#1c3a52', G.dayT));
  grad.addColorStop(1, pal.waterLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, HORIZON, VIEW_W, VIEW_H - HORIZON);

  // The deep channel reads darker than the shallows.
  const deep = ctx.createRadialGradient(1090, 520, 40, 1090, 520, 330);
  deep.addColorStop(0, 'rgba(6,26,44,0.5)');
  deep.addColorStop(1, 'rgba(6,26,44,0)');
  ctx.fillStyle = deep;
  ctx.fillRect(760, HORIZON, 520, VIEW_H - HORIZON);

  // Sun glitter: a shimmering column under the sun.
  if (G.dayT < 0.96) {
    for (let i = 0; i < 46; i++) {
      const row = i / 46;
      const y = HORIZON + 8 + row * 330;
      const spread = 26 + row * 150;
      const wob = Math.sin(G.t * 2.2 + i * 12.9898) * spread;
      const w = 14 + row * 66 * (0.5 + 0.5 * Math.sin(i * 7.3 + G.t * 3));
      ctx.globalAlpha = (0.2 - row * 0.11) * pal.glow;
      ctx.fillStyle = '#ffd9a0';
      ctx.beginPath();
      ctx.ellipse(G.sunX + wob * 0.55, y, Math.max(4, w), 2.2 + row * 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Gentle wave strokes drifting across the whole tarn.
  ctx.lineWidth = 2;
  for (let i = 0; i < 34; i++) {
    const y = HORIZON + 16 + i * 12;
    const speed = 6 + (i % 5) * 3;
    const x = ((i * 379 + G.t * speed) % (VIEW_W + 240)) - 120;
    const len = 42 + (i % 4) * 26;
    ctx.strokeStyle = 'rgba(230,245,245,' + (0.10 + (i % 3) * 0.045) + ')';
    ctx.beginPath();
    ctx.moveTo(x, y + Math.sin(G.t * 1.6 + i) * 1.6);
    ctx.quadraticCurveTo(x + len / 2, y - 3.4, x + len, y + Math.sin(G.t * 1.6 + i + 1) * 1.6);
    ctx.stroke();
  }
}

function drawSpotProps(ctx, G) {
  const t = G.t;
  // Reed shallows: cattail clumps swaying at the water's edge.
  for (const baseX of [408, 452, 505]) {
    for (let i = 0; i < 7; i++) {
      const x = baseX + (i - 3) * 9;
      const h = 74 + ((i * 37) % 40);
      const sway = Math.sin(t * 1.4 + x * 0.05) * 5;
      ctx.strokeStyle = i % 2 ? '#4d7a4a' : '#5d8a52';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(x, 512);
      ctx.quadraticCurveTo(x + sway * 0.4, 512 - h * 0.6, x + sway, 512 - h);
      ctx.stroke();
      if (i % 3 === 0) {
        ctx.fillStyle = '#7a4a28';
        rr(ctx, x + sway - 4, 512 - h - 4, 8, 26, 4);
        ctx.fill();
      }
    }
  }
  // Lily pads with one pink bloom.
  const pads = [[600, 512, 34], [656, 548, 42], [706, 508, 30], [632, 592, 38], [716, 576, 34]];
  for (const [px, py, pr] of pads) {
    const bob = Math.sin(t * 1.5 + px * 0.04) * 2;
    ctx.fillStyle = '#3f7d4e';
    ctx.beginPath();
    ctx.ellipse(px, py + bob, pr, pr * 0.34, 0, 0.35, Math.PI * 2 - 0.35);
    ctx.lineTo(px, py + bob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.ellipse(px - pr * 0.3, py + bob - pr * 0.1, pr * 0.45, pr * 0.14, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#f2a7c3';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.ellipse(656 + Math.cos(a) * 9, 540 + Math.sin(t * 1.5) * 2 + Math.sin(a) * 4, 9, 5.5, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffd76b';
  ctx.beginPath();
  ctx.arc(656, 540 + Math.sin(t * 1.5) * 2, 5, 0, Math.PI * 2);
  ctx.fill();

  // Fallen log, half sunk, with a pale broken branch.
  ctx.save();
  ctx.translate(838, 500);
  ctx.rotate(-0.045 + Math.sin(t * 1.1) * 0.006);
  ctx.fillStyle = '#6b4a2f';
  rr(ctx, -104, -17, 208, 34, 16);
  ctx.fill();
  ctx.fillStyle = '#7d5836';
  rr(ctx, -104, -17, 208, 13, 7);
  ctx.fill();
  ctx.fillStyle = '#c9a877';
  ctx.beginPath();
  ctx.ellipse(102, 0, 10, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#a5825a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(102, 0, 5.5, 9, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#5d4028';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-38, -14);
  ctx.quadraticCurveTo(-52, -44, -76, -58);
  ctx.stroke();
  ctx.restore();

  // Deep channel marker buoy, lantern-red, bobbing.
  const buoyY = 468 + Math.sin(t * 1.8) * 4;
  ctx.fillStyle = 'rgba(10,30,45,0.35)';
  ctx.beginPath();
  ctx.ellipse(1092, buoyY + 26, 34, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c94f38';
  ctx.beginPath();
  ctx.moveTo(1072, buoyY + 22);
  ctx.lineTo(1082, buoyY - 16);
  ctx.lineTo(1102, buoyY - 16);
  ctx.lineTo(1112, buoyY + 22);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f4ead2';
  ctx.fillRect(1078, buoyY - 2, 28, 9);
  ctx.fillStyle = '#8a3524';
  ctx.fillRect(1088, buoyY - 30, 8, 15);
  if (G.phase === 'dusk' || G.phase === 'night' || G.phase === 'dawn') {
    const blink = 0.55 + 0.45 * Math.sin(t * 2.6);
    const halo = ctx.createRadialGradient(1092, buoyY - 34, 2, 1092, buoyY - 34, 44);
    halo.addColorStop(0, 'rgba(255,190,90,' + 0.8 * blink + ')');
    halo.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(1048, buoyY - 78, 88, 88);
    ctx.fillStyle = '#ffd76b';
    ctx.beginPath();
    ctx.arc(1092, buoyY - 34, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Spot name plates along the bottom edge, clear of the fishing water.
function drawSpotLabels(ctx, G) {
  ctx.textAlign = 'center';
  for (let i = 0; i < SPOTS.length; i++) {
    const spot = SPOTS[i];
    const cx = (spot.x0 + spot.x1) / 2;
    const active = G.activeSpot === i;
    const w = 176;
    ctx.fillStyle = active ? 'rgba(146,96,28,0.92)' : 'rgba(10,34,46,0.72)';
    rr(ctx, cx - w / 2, 664, w, 44, 10);
    ctx.fill();
    if (active) {
      ctx.strokeStyle = '#ffd76b';
      ctx.lineWidth = 2.5;
      rr(ctx, cx - w / 2, 664, w, 44, 10);
      ctx.stroke();
    }
    ctx.fillStyle = active ? '#fff3d6' : '#e8f0ec';
    ctx.font = 'bold 19px Georgia, serif';
    ctx.fillText(spot.name, cx, 686);
    ctx.font = '13px Georgia, serif';
    ctx.fillStyle = active ? '#ffe1a8' : 'rgba(210,228,222,0.85)';
    ctx.fillText(spot.hint, cx, 702);
  }
}

function drawDock(ctx, G) {
  // Posts going down into the water.
  ctx.fillStyle = '#4e3823';
  for (const px of [36, 150, 264, 352]) ctx.fillRect(px, 478, 17, 150);
  ctx.fillStyle = 'rgba(8,28,40,0.4)';
  for (const px of [36, 150, 264, 352]) ctx.fillRect(px, 596, 17, 32);
  // Planks.
  for (let i = 0; i < 9; i++) {
    const x = -10 + i * 46;
    ctx.fillStyle = i % 2 ? '#7d5836' : '#8a633c';
    ctx.fillRect(x, 462, 43, 20);
    ctx.fillStyle = 'rgba(255,230,190,0.16)';
    ctx.fillRect(x, 462, 43, 4);
  }
  ctx.fillStyle = '#5d4028';
  ctx.fillRect(-10, 482, 404, 9);
  // Creel basket beside the angler, fish tails poking out as it fills.
  ctx.fillStyle = '#a5825a';
  ctx.beginPath();
  ctx.moveTo(118, 462);
  ctx.lineTo(128, 416);
  ctx.lineTo(182, 416);
  ctx.lineTo(192, 462);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#7d5f3a';
  ctx.lineWidth = 3;
  for (const yy of [430, 444, 456]) {
    ctx.beginPath();
    ctx.moveTo(122, yy);
    ctx.lineTo(188, yy);
    ctx.stroke();
  }
  const tails = Math.min(4, G.creel.length);
  for (let i = 0; i < tails; i++) {
    const sp = G.creel[i].sp;
    ctx.fillStyle = sp.fin;
    const tx = 138 + i * 12;
    ctx.beginPath();
    ctx.moveTo(tx, 420);
    ctx.lineTo(tx - 7, 398 - (i % 2) * 6);
    ctx.lineTo(tx + 8, 402 - (i % 2) * 5);
    ctx.closePath();
    ctx.fill();
  }
  // Lantern post at the dock's end; it earns its keep from dusk on.
  ctx.fillStyle = '#3d2c1c';
  ctx.fillRect(366, 330, 9, 134);
  ctx.fillRect(352, 322, 38, 8);
  const lit = G.phase === 'dusk' || G.phase === 'night' || G.phase === 'dawn';
  if (lit) {
    const flicker = 0.85 + 0.15 * Math.sin(G.t * 11) * Math.sin(G.t * 5.3);
    const halo = ctx.createRadialGradient(371, 352, 3, 371, 352, 118);
    halo.addColorStop(0, 'rgba(255,196,96,' + 0.75 * flicker + ')');
    halo.addColorStop(1, 'rgba(255,196,96,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(253, 234, 236, 236);
  }
  ctx.fillStyle = '#2c2118';
  rr(ctx, 358, 330, 26, 40, 5);
  ctx.fill();
  ctx.fillStyle = lit ? '#ffcf7d' : '#9db4b8';
  rr(ctx, 363, 336, 16, 28, 3);
  ctx.fill();
}

// Where the rod tip sits: bend drags it down and toward the fish.
function rodTip(G) {
  const b = G.rodBend;
  return { x: 548 + b * 66, y: 228 + b * 118 };
}
const ROD_HANDLE = { x: 302, y: 398 };

function drawAngler(ctx, G) {
  const lean = G.rodBend * 10 + (G.state === 'charging' ? -G.power * 0.05 : 0);
  const bob = Math.sin(G.t * 1.7) * 1.6;
  ctx.save();
  ctx.translate(248 + lean, 462 + bob);
  // Shadow on the planks.
  ctx.fillStyle = 'rgba(20,14,8,0.35)';
  ctx.beginPath();
  ctx.ellipse(2, 2, 44, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Boots and waders.
  ctx.fillStyle = '#3a4a42';
  ctx.fillRect(-17, -58, 15, 56);
  ctx.fillRect(4, -58, 15, 56);
  ctx.fillStyle = '#2c2118';
  ctx.fillRect(-21, -8, 24, 9);
  ctx.fillRect(2, -8, 26, 9);
  // Coat, rust-red against the teal water.
  const coat = ctx.createLinearGradient(0, -150, 0, -50);
  coat.addColorStop(0, '#b5533c');
  coat.addColorStop(1, '#8f3d2b');
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-24, -52);
  ctx.quadraticCurveTo(-30, -118, -16, -142);
  ctx.lineTo(20, -142);
  ctx.quadraticCurveTo(32, -110, 26, -52);
  ctx.quadraticCurveTo(0, -42, -24, -52);
  ctx.fill();
  ctx.fillStyle = '#f2d492';
  ctx.fillRect(-3, -140, 6, 86);
  // Scarf tails fluttering.
  ctx.fillStyle = '#e8b04b';
  const flutter = Math.sin(G.t * 3.4) * 5;
  ctx.beginPath();
  ctx.moveTo(-12, -140);
  ctx.quadraticCurveTo(-34, -128 + flutter, -40, -104 + flutter);
  ctx.lineTo(-24, -100 + flutter);
  ctx.quadraticCurveTo(-20, -122, -4, -134);
  ctx.closePath();
  ctx.fill();
  // Head, beard and wide hat.
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath();
  ctx.arc(3, -158, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6e5138';
  ctx.beginPath();
  ctx.ellipse(9, -146, 12, 10, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#10222a';
  ctx.beginPath();
  ctx.arc(13, -162, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#476b5a';
  ctx.beginPath();
  ctx.ellipse(2, -172, 30, 8, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -180, 17, 12, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8b04b';
  ctx.fillRect(-17, -176, 34, 5);
  // Arms reaching to the rod handle.
  const hx = ROD_HANDLE.x - 248 - lean;
  const hy = ROD_HANDLE.y - 462 - bob;
  ctx.strokeStyle = '#9c4630';
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(14, -128);
  ctx.quadraticCurveTo(38, -104, hx, hy);
  ctx.stroke();
  ctx.strokeStyle = '#8f3d2b';
  ctx.beginPath();
  ctx.moveTo(8, -118);
  ctx.quadraticCurveTo(30, -92, hx - 14, hy + 10);
  ctx.stroke();
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath();
  ctx.arc(hx, hy, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(hx - 14, hy + 10, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRodAndLine(ctx, G, lineEnd, lineSag) {
  const tip = rodTip(G);
  // Reel under the handle.
  ctx.fillStyle = '#2c3e46';
  ctx.beginPath();
  ctx.arc(ROD_HANDLE.x - 6, ROD_HANDLE.y + 16, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c9a877';
  ctx.beginPath();
  ctx.arc(ROD_HANDLE.x - 6, ROD_HANDLE.y + 16, 5, 0, Math.PI * 2);
  ctx.fill();
  // The rod itself, bowing toward the load.
  const ctrlX = (ROD_HANDLE.x + tip.x) / 2 + G.rodBend * 30;
  const ctrlY = (ROD_HANDLE.y + tip.y) / 2 - 26 + G.rodBend * 66;
  ctx.strokeStyle = '#5d4028';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ROD_HANDLE.x - 26, ROD_HANDLE.y + 14);
  ctx.quadraticCurveTo(ctrlX, ctrlY, tip.x, tip.y);
  ctx.stroke();
  ctx.strokeStyle = '#8a633c';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(ROD_HANDLE.x - 26, ROD_HANDLE.y + 14);
  ctx.quadraticCurveTo(ctrlX, ctrlY, tip.x, tip.y);
  ctx.stroke();
  // Guides along the blank.
  ctx.fillStyle = '#d8c9a3';
  for (const f of [0.35, 0.55, 0.75, 0.92]) {
    const gx = (1 - f) * (1 - f) * (ROD_HANDLE.x - 26) + 2 * (1 - f) * f * ctrlX + f * f * tip.x;
    const gy = (1 - f) * (1 - f) * (ROD_HANDLE.y + 14) + 2 * (1 - f) * f * ctrlY + f * f * tip.y;
    ctx.beginPath();
    ctx.arc(gx, gy + 4, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  if (lineEnd) {
    const sag = lineSag == null ? 26 : lineSag;
    ctx.strokeStyle = 'rgba(245,248,240,0.9)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + lineEnd.x) / 2, (tip.y + lineEnd.y) / 2 + sag, lineEnd.x, lineEnd.y);
    ctx.stroke();
  }
  return tip;
}

function drawBobber(ctx, x, y, dip) {
  ctx.fillStyle = 'rgba(8,28,40,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + 7, 17, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y + dip);
  ctx.rotate(Math.sin(x * 0.1) * 0.08);
  ctx.fillStyle = '#f4ead2';
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#d94f38';
  ctx.beginPath();
  ctx.arc(0, 0, 11, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2c2118';
  ctx.fillRect(-1.6, -24, 3.2, 15);
  ctx.fillStyle = '#ffd76b';
  ctx.beginPath();
  ctx.arc(0, -26, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Splash droplets and expanding rings share one small particle pool.
function spawnSplash(G, x, y, count, power) {
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.7;
    const sp = (60 + Math.random() * 190) * (power || 1);
    G.particles.push({
      kind: 'drop', x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0.55 + Math.random() * 0.4, age: 0,
      r: 1.8 + Math.random() * 3.2,
    });
  }
  G.particles.push({ kind: 'ring', x, y: y + 4, age: 0, life: 1.15, r: 8 });
}

function spawnRipple(G, x, y, big) {
  G.particles.push({ kind: 'ring', x, y, age: 0, life: big ? 1.6 : 1.1, r: big ? 14 : 7 });
}

function updateParticles(G, dt) {
  for (const p of G.particles) {
    p.age += dt;
    if (p.kind === 'drop') {
      p.vy += 620 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }
  G.particles = G.particles.filter((p) => p.age < p.life);
}

function drawParticles(ctx, G) {
  for (const p of G.particles) {
    const f = p.age / p.life;
    if (p.kind === 'drop') {
      ctx.globalAlpha = 0.9 * (1 - f);
      ctx.fillStyle = '#eaf6f8';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.globalAlpha = 0.55 * (1 - f);
      ctx.strokeStyle = '#eaf6f8';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.r + f * 74, (p.r + f * 74) * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}
