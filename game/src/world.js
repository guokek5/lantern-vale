// The vale itself: terrain painting, roads, landmarks and collision shapes.
import { WORLD, PALETTE } from './config.js';
import { makeRng, clamp, dist } from './random.js';

export const LANDMARKS = [
  { id: 'harbor', name: 'Ember Harbor', x: 1150, y: 3150, kind: 'harbor' },
  { id: 'village', name: 'Willowmere Village', x: 1750, y: 2050, kind: 'village' },
  { id: 'windmill', name: 'Windmill Hill', x: 2850, y: 1450, kind: 'windmill' },
  { id: 'castle', name: 'Frostpeak Castle', x: 1500, y: 620, kind: 'castle' },
  { id: 'lighthouse', name: 'Suncrest Lighthouse', x: 4500, y: 2750, kind: 'lighthouse' },
  { id: 'shrine', name: 'Gloamwood Shrine', x: 700, y: 1500, kind: 'shrine' },
  { id: 'market', name: 'Dune Market', x: 3900, y: 1050, kind: 'market' },
  { id: 'lake', name: 'Mirror Lake', x: 3300, y: 2350, kind: 'lake' },
];

// Roads as waypoint chains joining the landmarks: the route across the world.
export const ROADS = [
  [[1150, 3150], [1400, 2700], [1750, 2050], [2250, 1750], [2850, 1450], [3400, 1200], [3900, 1050]],
  [[1750, 2050], [1650, 1400], [1500, 620]],
  [[2850, 1450], [3150, 1900], [3300, 2350], [3950, 2600], [4500, 2750]],
  [[1750, 2050], [1200, 1800], [700, 1500]],
  [[3900, 1050], [4300, 1700], [4500, 2750]],
  [[1150, 3150], [2200, 3300], [3300, 3200], [4500, 2750]],
];

// The river: a chain of points; water is "near the chain", bridges exempt.
export const RIVER = [[2350, -80], [2500, 700], [2250, 1300], [2650, 1950], [3000, 2400], [3300, 2350], [3750, 2850], [4100, 3400], [4300, 3900]];
export const LAKE = { x: 3300, y: 2350, rx: 430, ry: 300 };
export const BRIDGES = [
  { x: 2480, y: 1780, angle: 0.5 }, { x: 3120, y: 2620, angle: 0.9 }, { x: 2350, y: 980, angle: -0.4 },
];

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return dist(px, py, ax + dx * t, ay + dy * t);
}
export function riverDistance(x, y) {
  let m = 1e9;
  for (let i = 0; i < RIVER.length - 1; i++)
    m = Math.min(m, distToSegment(x, y, ...RIVER[i], ...RIVER[i + 1]));
  return m;
}
export function isWater(x, y) {
  const inLake = ((x - LAKE.x) / LAKE.rx) ** 2 + ((y - LAKE.y) / LAKE.ry) ** 2 < 1;
  const inRiver = riverDistance(x, y) < 95;
  const inSea = x > 4780 - Math.sin(y / 420) * 130;
  if (!inLake && !inRiver && !inSea) return false;
  return !BRIDGES.some(b => dist(x, y, b.x, b.y) < 150);
}
export function onRoad(x, y) {
  for (const road of ROADS)
    for (let i = 0; i < road.length - 1; i++)
      if (distToSegment(x, y, ...road[i], ...road[i + 1]) < 46) return true;
  return false;
}

// ---- static scenery, generated once ----
const rng = makeRng();
export const trees = [], rocks = [], flowers = [], houses = [], lamps = [], colliders = [];

function scatter(count, accept) {
  const out = [];
  let guard = count * 30;
  while (out.length < count && guard-- > 0) {
    const x = 80 + rng() * (WORLD.w - 160), y = 80 + rng() * (WORLD.h - 160);
    if (accept(x, y)) out.push({ x, y, s: 0.7 + rng() * 0.7, v: rng() });
  }
  return out;
}
const clearOf = (x, y, d) => !isWater(x, y) && !onRoad(x, y) &&
  LANDMARKS.every(l => dist(x, y, l.x, l.y) > d);

trees.push(...scatter(520, (x, y) => clearOf(x, y, 260) && (x < 1500 || y > 900) && y > 260));
trees.push(...scatter(90, (x, y) => clearOf(x, y, 300) && y < 700)); // snowy pines
rocks.push(...scatter(150, (x, y) => clearOf(x, y, 200)));
flowers.push(...scatter(700, (x, y) => !isWater(x, y) && y > 500 && x < 4400));

const roofColors = [PALETTE.roofRed, PALETTE.roofBlue, PALETTE.roofGold, '#7d5ba6', '#4f8577'];
function village(cx, cy, n, spread) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, r = 90 + rng() * spread;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.72;
    if (isWater(x, y) || onRoad(x, y)) continue;
    const w = 92 + rng() * 60, h = 74 + rng() * 44;
    houses.push({ x, y, w, h, roof: roofColors[(rng() * roofColors.length) | 0], v: rng() });
    colliders.push({ x, y: y + 8, r: Math.max(w, h) * 0.52 });
  }
}
village(1750, 2050, 16, 330);   // Willowmere
village(1150, 3150, 11, 300);   // Ember Harbor
village(3900, 1050, 10, 280);   // Dune Market tents/houses
village(4500, 2750, 5, 220);    // lighthouse cottages
for (const l of LANDMARKS) if (l.kind !== 'lake') colliders.push({ x: l.x, y: l.y, r: 66 });
for (const t of trees) if (t.s > 1.05) colliders.push({ x: t.x, y: t.y + 6, r: 15 });

// lamps along the roads
for (const road of ROADS) for (let i = 0; i < road.length - 1; i++) {
  const [ax, ay] = road[i], [bx, by] = road[i + 1];
  const steps = Math.floor(dist(ax, ay, bx, by) / 330);
  for (let s = 1; s < steps; s++) {
    const t = s / steps;
    lamps.push({ x: ax + (bx - ax) * t + 52, y: ay + (by - ay) * t - 30 });
  }
}

// ---- terrain, painted once to an offscreen canvas at half scale ----
export function paintTerrain() {
  const S = 0.5;
  const c = document.createElement('canvas');
  c.width = WORLD.w * S; c.height = WORLD.h * S;
  const g = c.getContext('2d');
  g.scale(S, S);
  const r = makeRng(777);
  const grad = g.createLinearGradient(0, 0, WORLD.w, WORLD.h);
  grad.addColorStop(0, '#86b25c'); grad.addColorStop(0.55, PALETTE.grass); grad.addColorStop(1, '#6f9c4e');
  g.fillStyle = grad; g.fillRect(0, 0, WORLD.w, WORLD.h);

  // biome washes
  const wash = (x, y, rad, color, alpha) => {
    const rg = g.createRadialGradient(x, y, 0, x, y, rad);
    rg.addColorStop(0, color); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = alpha; g.fillStyle = rg;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2); g.globalAlpha = 1;
  };
  wash(700, 1500, 1050, PALETTE.forest, 0.75);          // Gloamwood
  wash(1500, 420, 1150, PALETTE.snow, 0.95);            // Frostpeak snow
  wash(2600, 500, 900, '#cfe0da', 0.7);
  wash(4100, 1000, 1050, PALETTE.sand, 0.9);            // dunes
  wash(4650, 2750, 800, PALETTE.sand, 0.85);            // coast
  wash(2200, 2600, 1100, PALETTE.meadow, 0.55);
  wash(1150, 3300, 800, '#a8bf6a', 0.6);

  // mottled ground patches
  for (let i = 0; i < 2600; i++) {
    const x = r() * WORLD.w, y = r() * WORLD.h, rad = 26 + r() * 90;
    g.globalAlpha = 0.05 + r() * 0.08;
    g.fillStyle = r() > 0.5 ? '#ffffff' : '#2e5226';
    g.beginPath(); g.ellipse(x, y, rad, rad * 0.6, r() * 3, 0, 7); g.fill();
  }
  g.globalAlpha = 1;

  // mountains along the north
  for (let i = 0; i < 46; i++) {
    const x = 120 + i * 112 + r() * 60, y = 130 + r() * 300, s = 130 + r() * 170;
    g.fillStyle = 'rgba(90,105,120,0.85)';
    g.beginPath(); g.moveTo(x - s, y + s * 0.7); g.lineTo(x, y - s); g.lineTo(x + s, y + s * 0.7); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.92)';
    g.beginPath(); g.moveTo(x - s * 0.34, y - s * 0.42); g.lineTo(x, y - s); g.lineTo(x + s * 0.34, y - s * 0.42);
    g.lineTo(x + s * 0.12, y - s * 0.55); g.lineTo(x, y - s * 0.4); g.lineTo(x - s * 0.14, y - s * 0.58);
    g.closePath(); g.fill();
  }

  // sea on the east edge
  g.fillStyle = PALETTE.waterDeep;
  g.beginPath(); g.moveTo(WORLD.w, 0);
  for (let y = 0; y <= WORLD.h; y += 90) g.lineTo(4780 - Math.sin(y / 420) * 130, y);
  g.lineTo(WORLD.w, WORLD.h); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.65)'; g.lineWidth = 7;
  g.beginPath();
  for (let y = 0; y <= WORLD.h; y += 90) { const x = 4780 - Math.sin(y / 420) * 130; y === 0 ? g.moveTo(x, y) : g.lineTo(x, y); }
  g.stroke();

  // river + lake
  const strokePath = (pts, width, color) => {
    g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
      g.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
    }
    g.lineTo(pts.at(-1)[0], pts.at(-1)[1]); g.stroke();
  };
  strokePath(RIVER, 215, '#c9b183'); // sandy banks
  strokePath(RIVER, 180, PALETTE.water);
  strokePath(RIVER, 110, '#55a7c4');
  g.fillStyle = PALETTE.water;
  g.beginPath(); g.ellipse(LAKE.x, LAKE.y, LAKE.rx + 26, LAKE.ry + 26, 0, 0, 7); g.fillStyle = '#c9b183'; g.fill();
  g.beginPath(); g.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, 0, 0, 7); g.fillStyle = PALETTE.water; g.fill();
  g.beginPath(); g.ellipse(LAKE.x - 60, LAKE.y - 40, LAKE.rx * 0.62, LAKE.ry * 0.55, -0.3, 0, 7);
  g.fillStyle = 'rgba(140,210,235,0.5)'; g.fill();

  // roads
  for (const road of ROADS) { strokePath(road, 92, PALETTE.roadEdge); }
  for (const road of ROADS) { strokePath(road, 76, PALETTE.road); }
  for (const road of ROADS) { strokePath(road, 10, 'rgba(255,244,214,0.55)'); }

  // bridges over the river
  for (const b of BRIDGES) {
    g.save(); g.translate(b.x, b.y); g.rotate(b.angle);
    g.fillStyle = '#8a6844'; g.fillRect(-150, -44, 300, 88);
    g.fillStyle = '#a37c52';
    for (let i = -7; i <= 7; i++) g.fillRect(i * 20 - 8, -44, 15, 88);
    g.fillStyle = '#6e5133'; g.fillRect(-150, -52, 300, 10); g.fillRect(-150, 42, 300, 10);
    g.restore();
  }

  // plaza discs at landmarks
  for (const l of LANDMARKS) {
    if (l.kind === 'lake') continue;
    g.fillStyle = 'rgba(222,200,152,0.9)';
    g.beginPath(); g.ellipse(l.x, l.y + 30, 190, 130, 0, 0, 7); g.fill();
    g.strokeStyle = 'rgba(160,128,82,0.8)'; g.lineWidth = 5; g.stroke();
  }
  return c;
}
