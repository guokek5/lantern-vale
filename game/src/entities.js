// Living things and quest objects: the traveller, villagers, animals, shards, beacons, the horse.
import { makeRng } from './random.js';
import { LANDMARKS } from './world.js';

const rng = makeRng(4242);

export const player = {
  x: 1280, y: 2980, vx: 0, vy: 0, angle: -0.6, speed: 0,
  stamina: 1, hp: 1, riding: false, walkPhase: 0, jump: 0,
};

export const horse = { x: 1560, y: 2220, angle: 0.4, graze: 0 }; // waits by Willowmere stable

const npcColors = ['#c95d4f', '#4f7dc9', '#5da85f', '#c9a44f', '#8a5fc0', '#4fb8b0', '#d17ba8'];
export const npcs = [];
for (const l of LANDMARKS) {
  if (l.kind === 'lake') continue;
  const n = l.kind === 'village' ? 7 : 3;
  for (let i = 0; i < n; i++) {
    npcs.push({
      homeX: l.x + (rng() - 0.5) * 420, homeY: l.y + 60 + (rng() - 0.5) * 300,
      x: 0, y: 0, tx: 0, ty: 0, wait: rng() * 3, phase: rng() * 7,
      color: npcColors[(rng() * npcColors.length) | 0], speed: 42 + rng() * 30,
    });
  }
}
for (const n of npcs) { n.x = n.homeX; n.y = n.homeY; n.tx = n.x; n.ty = n.y; }

export const animals = [];
for (let i = 0; i < 26; i++) {
  const deer = i > 17;
  animals.push({
    kind: deer ? 'deer' : 'sheep',
    x: 900 + rng() * 3000, y: 900 + rng() * 2200,
    tx: 0, ty: 0, wait: rng() * 4, phase: rng() * 7, angle: rng() * 7,
  });
}
for (const a of animals) { a.tx = a.x; a.ty = a.y; }

export const birds = Array.from({ length: 22 }, () => ({
  x: rng() * 5200, y: rng() * 3800, vx: 26 + rng() * 30, phase: rng() * 7,
}));

// Star shards scattered at scenic spots: the collecting thread of the quest.
export const shards = [
  [900, 2750], [2050, 2350], [1500, 1650], [2550, 1050], [3350, 1550],
  [4200, 650], [4650, 1900], [3600, 2950], [2450, 3350], [650, 1050],
  [1050, 420], [2950, 2750],
].map(([x, y], i) => ({ x, y, taken: false, phase: i * 0.9 }));

// Beacons to light on the final leg of the journey.
export const beacons = [
  { x: 2850, y: 1280, name: 'Windmill Beacon', lit: false },
  { x: 1500, y: 430, name: 'Frostpeak Beacon', lit: false },
  { x: 4310, y: 2530, name: 'Suncrest Beacon', lit: false },
];
