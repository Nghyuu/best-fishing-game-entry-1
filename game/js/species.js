// Embermere species: who lives where, when they bite, and how each fish is drawn.
// Zones: 0 reed shallows, 1 lily pads, 2 fallen log, 3 deep channel.
// Phases: dawn, morning, noon, afternoon, dusk, night.
'use strict';

const SPECIES = [
  { id: 'minnow', name: 'Reed Minnow', tier: 'common', zones: [0, 1], phases: ['dawn', 'morning', 'noon', 'afternoon'],
    kg: [0.08, 0.3], coinsPerKg: 26, strength: 0.45, depth: 0.30, tail: 0.32, pattern: 'plain',
    body: '#b8c98a', belly: '#eef3d8', fin: '#8aa860', stripe: '#7d9a55' },
  { id: 'perch', name: 'Ember Perch', tier: 'common', zones: [0, 1, 2], phases: ['dawn', 'morning', 'afternoon', 'dusk'],
    kg: [0.25, 0.9], coinsPerKg: 34, strength: 0.7, depth: 0.42, tail: 0.34, pattern: 'bars',
    body: '#e08a3c', belly: '#f7ddae', fin: '#b85c26', stripe: '#7a3d1c' },
  { id: 'dace', name: 'Silver Dace', tier: 'common', zones: [1, 2], phases: ['morning', 'noon', 'afternoon'],
    kg: [0.2, 0.7], coinsPerKg: 38, strength: 0.65, depth: 0.34, tail: 0.38, pattern: 'plain',
    body: '#c9d6dd', belly: '#f4f8fa', fin: '#93aab6', stripe: '#7e97a5' },
  { id: 'bream', name: 'Gilded Bream', tier: 'uncommon', zones: [1, 2], phases: ['noon', 'afternoon', 'dusk'],
    kg: [0.6, 1.8], coinsPerKg: 46, strength: 0.85, depth: 0.55, tail: 0.3, pattern: 'scales',
    body: '#d9b45c', belly: '#f6e3ac', fin: '#b08a34', stripe: '#97762c' },
  { id: 'carp', name: 'Mossback Carp', tier: 'uncommon', zones: [0, 2], phases: ['dawn', 'noon', 'dusk', 'night'],
    kg: [0.9, 3.2], coinsPerKg: 42, strength: 1.05, depth: 0.46, tail: 0.36, pattern: 'scales',
    body: '#7d8f57', belly: '#d8dcb4', fin: '#5c6e3e', stripe: '#4c5c33' },
  { id: 'trout', name: 'Dusk Trout', tier: 'uncommon', zones: [2, 3], phases: ['dawn', 'dusk'],
    kg: [0.5, 1.6], coinsPerKg: 72, strength: 1.15, depth: 0.36, tail: 0.4, pattern: 'spots',
    body: '#8a6f9e', belly: '#e8d9ec', fin: '#6b5280', stripe: '#e58bb0' },
  { id: 'catfish', name: 'Stone Catfish', tier: 'rare', zones: [2, 3], phases: ['dusk', 'night'],
    kg: [1.4, 4.5], coinsPerKg: 58, strength: 1.3, depth: 0.4, tail: 0.34, pattern: 'barbels',
    body: '#5d6a72', belly: '#c3ccd0', fin: '#424e55', stripe: '#39444b' },
  { id: 'eel', name: 'Mist Eel', tier: 'rare', zones: [0, 3], phases: ['night', 'dawn'],
    kg: [0.7, 2.4], coinsPerKg: 84, strength: 1.25, depth: 0.2, tail: 0.5, pattern: 'eel',
    body: '#9fb8a8', belly: '#e2eee4', fin: '#74917f', stripe: '#5f7d6b' },
  { id: 'pike', name: 'Lantern Pike', tier: 'rare', zones: [1, 2, 3], phases: ['morning', 'dusk', 'night'],
    kg: [1.2, 4.2], coinsPerKg: 88, strength: 1.45, depth: 0.3, tail: 0.42, pattern: 'spots',
    body: '#4e7d5a', belly: '#dcebc8', fin: '#38603f', stripe: '#f2d06b' },
  { id: 'oldember', name: 'Old Ember', tier: 'legendary', zones: [3], phases: ['dusk', 'night'],
    kg: [3.5, 6.5], coinsPerKg: 160, strength: 1.8, depth: 0.48, tail: 0.55, pattern: 'koi',
    body: '#f2f0e6', belly: '#ffffff', fin: '#e8b04b', stripe: '#d95f2e' },
];

const TIER_WEIGHT = { common: 100, uncommon: 46, rare: 16, legendary: 2.2 };
const TIER_LABEL = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', legendary: 'LEGENDARY' };
const TIER_COLOR = { common: '#cfe3d8', uncommon: '#9fd8ff', rare: '#ffc46b', legendary: '#ff9d5c' };

// Pick who bites: spot and hour gate the roster, lure tier bends the odds to the rare end.
function rollSpecies(zone, phase, lureTier, rand) {
  const pool = [];
  let total = 0;
  for (const sp of SPECIES) {
    if (!sp.zones.includes(zone) || !sp.phases.includes(phase)) continue;
    let w = TIER_WEIGHT[sp.tier];
    if (sp.tier === 'rare') w *= 1 + lureTier * 0.9;
    if (sp.tier === 'uncommon') w *= 1 + lureTier * 0.35;
    if (sp.tier === 'legendary') w *= 0.25 + lureTier * 1.15;
    if (sp.tier === 'common') w *= 1 - lureTier * 0.12;
    pool.push([sp, w]);
    total += w;
  }
  if (!pool.length) return SPECIES[0];
  let r = rand() * total;
  for (const [sp, w] of pool) { r -= w; if (r <= 0) return sp; }
  return pool[pool.length - 1][0];
}

// Weight rolls skew small; the top of the range is the one you brag about.
function rollWeight(sp, rand) {
  const t = Math.pow(rand(), 1.6);
  return sp.kg[0] + (sp.kg[1] - sp.kg[0]) * t;
}

function fishValue(sp, kg) {
  return Math.max(2, Math.round(sp.coinsPerKg * kg));
}

// Draw one fish centred at (x, y), `len` pixels nose to tail, facing `dir` (+1 right, -1 left).
// `wiggle` bends the body as it swims; `alpha` lets underwater silhouettes fade into the tarn.
function drawFish(ctx, sp, x, y, len, dir, wiggle, alpha) {
  const h = len * sp.depth * 0.68; // half-height; depth is the species' plumpness
  const bend = Math.sin(wiggle) * len * 0.06;
  ctx.save();
  ctx.globalAlpha = alpha == null ? 1 : alpha;
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.rotate(Math.sin(wiggle * 0.5) * 0.05);

  // Tail fin, forked, sweeping with the wiggle.
  const tailX = -len * 0.42;
  const tailLen = len * sp.tail;
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.moveTo(tailX, bend * 0.4);
  ctx.quadraticCurveTo(tailX - tailLen * 0.7, -h * 0.85 + bend, tailX - tailLen, -h * 0.95 + bend * 1.4);
  ctx.quadraticCurveTo(tailX - tailLen * 0.55, bend, tailX - tailLen, h * 0.95 + bend * 1.4);
  ctx.quadraticCurveTo(tailX - tailLen * 0.7, h * 0.85 + bend, tailX, bend * 0.4);
  ctx.fill();

  // Body: a plump teardrop, nose to the right.
  const grad = ctx.createLinearGradient(0, -h, 0, h);
  grad.addColorStop(0, sp.body);
  grad.addColorStop(0.55, sp.body);
  grad.addColorStop(1, sp.belly);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(len * 0.5, 0);
  ctx.quadraticCurveTo(len * 0.28, -h, -len * 0.1, -h * 0.82 + bend * 0.3);
  ctx.quadraticCurveTo(-len * 0.42, -h * 0.45 + bend * 0.5, tailX, bend * 0.4);
  ctx.quadraticCurveTo(-len * 0.42, h * 0.45 + bend * 0.5, -len * 0.1, h * 0.82 + bend * 0.3);
  ctx.quadraticCurveTo(len * 0.28, h, len * 0.5, 0);
  ctx.fill();

  // Dorsal fin along the back.
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.moveTo(len * 0.16, -h * 0.86);
  ctx.quadraticCurveTo(-len * 0.08, -h * 1.3, -len * 0.3, -h * 0.72 + bend * 0.3);
  ctx.quadraticCurveTo(-len * 0.05, -h * 0.95, len * 0.16, -h * 0.86);
  ctx.fill();

  // Pattern, clipped to the body so stripes never spill into the water.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(len * 0.5, 0);
  ctx.quadraticCurveTo(len * 0.28, -h, -len * 0.1, -h * 0.82 + bend * 0.3);
  ctx.quadraticCurveTo(-len * 0.42, -h * 0.45 + bend * 0.5, tailX, bend * 0.4);
  ctx.quadraticCurveTo(-len * 0.42, h * 0.45 + bend * 0.5, -len * 0.1, h * 0.82 + bend * 0.3);
  ctx.quadraticCurveTo(len * 0.28, h, len * 0.5, 0);
  ctx.clip();
  if (sp.pattern === 'bars') {
    ctx.fillStyle = sp.stripe;
    for (let i = 0; i < 5; i++) {
      const bx = len * 0.3 - i * len * 0.17;
      ctx.beginPath();
      ctx.ellipse(bx, bend * 0.3, len * 0.045, h * 1.05, 0.18, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (sp.pattern === 'spots') {
    ctx.fillStyle = sp.stripe;
    const spots = [[0.32, -0.3], [0.14, 0.25], [-0.02, -0.45], [-0.18, 0.1], [0.24, 0.45], [-0.3, -0.25], [0.02, 0.55]];
    for (const [sx, sy] of spots) {
      ctx.beginPath();
      ctx.ellipse(len * sx, h * sy, len * 0.035, len * 0.035, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (sp.pattern === 'scales') {
    ctx.strokeStyle = sp.stripe;
    ctx.globalAlpha *= 0.55;
    ctx.lineWidth = Math.max(1, len * 0.012);
    for (let row = -2; row <= 2; row++) {
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(len * 0.32 - i * len * 0.14 + (row % 2) * len * 0.06, row * h * 0.42, len * 0.075, 0.2, Math.PI - 0.2);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = alpha == null ? 1 : alpha;
  } else if (sp.pattern === 'koi') {
    ctx.fillStyle = sp.stripe;
    const patches = [[0.3, -0.35, 0.16], [0.02, 0.3, 0.2], [-0.26, -0.2, 0.15], [0.42, 0.25, 0.1]];
    for (const [px, py, pr] of patches) {
      ctx.beginPath();
      ctx.ellipse(len * px, h * py, len * pr, len * pr * 0.72, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#e8b04b';
    ctx.beginPath();
    ctx.ellipse(len * 0.14, -h * 0.55, len * 0.09, len * 0.05, 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (sp.pattern === 'eel') {
    ctx.strokeStyle = sp.stripe;
    ctx.lineWidth = Math.max(1.5, len * 0.02);
    ctx.beginPath();
    ctx.moveTo(len * 0.46, -h * 0.3);
    ctx.quadraticCurveTo(0, -h * 0.7, tailX, bend * 0.4);
    ctx.stroke();
  }
  // Belly sheen.
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.beginPath();
  ctx.ellipse(len * 0.12, -h * 0.42, len * 0.3, h * 0.3, -0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Pectoral fin, fluttering.
  ctx.fillStyle = sp.fin;
  ctx.save();
  ctx.translate(len * 0.18, h * 0.3);
  ctx.rotate(0.5 + Math.sin(wiggle * 1.7) * 0.35);
  ctx.beginPath();
  ctx.ellipse(-len * 0.09, 0, len * 0.11, len * 0.045, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Catfish whiskers.
  if (sp.pattern === 'barbels') {
    ctx.strokeStyle = sp.stripe;
    ctx.lineWidth = Math.max(1.2, len * 0.014);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(len * 0.48, s * h * 0.18);
      ctx.quadraticCurveTo(len * 0.72, s * h * 0.55, len * 0.62, s * h * 1.05);
      ctx.stroke();
    }
  }

  // Gill curve and eye.
  ctx.strokeStyle = 'rgba(20,40,40,0.35)';
  ctx.lineWidth = Math.max(1, len * 0.014);
  ctx.beginPath();
  ctx.arc(len * 0.3, 0, h * 0.72, -1.1, 1.1);
  ctx.stroke();
  ctx.fillStyle = '#10222a';
  ctx.beginPath();
  ctx.arc(len * 0.36, -h * 0.28, Math.max(2, len * 0.045), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(len * 0.375, -h * 0.34, Math.max(0.8, len * 0.016), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
