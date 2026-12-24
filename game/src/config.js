// Lantern Vale: world size, palette and tuning in one place.
export const WORLD = { w: 5200, h: 3800 };
export const TILE = 130;
export const DAY_LENGTH = 300; // seconds for a full day-night cycle
export const PLAYER = { walk: 235, sprint: 360, ride: 560, radius: 16 };
export const PALETTE = {
  grass: '#79a855', grassDark: '#5d8f43', meadow: '#93bd63', forest: '#47763c',
  sand: '#e4cf9a', snow: '#eef3f2', rock: '#8d9299', water: '#3f8fae',
  waterDeep: '#2c6d8c', road: '#d9bd8a', roadEdge: '#b99a68',
  roofRed: '#b6503f', roofBlue: '#4a6d8c', roofGold: '#c98f3d', wall: '#f2e3c2',
  wood: '#7a5636', ink: '#22301f', gold: '#f4c95d', lantern: '#ffb84d',
};
export const REGIONS = [
  { name: 'Ember Harbor', x: 1150, y: 3150, r: 620 },
  { name: 'Willowmere Village', x: 1750, y: 2050, r: 680 },
  { name: 'Windmill Hill', x: 2850, y: 1450, r: 560 },
  { name: 'Frostpeak Castle', x: 1500, y: 620, r: 700 },
  { name: 'Suncrest Lighthouse', x: 4500, y: 2750, r: 620 },
  { name: 'Gloamwood Shrine', x: 700, y: 1500, r: 620 },
  { name: 'Dune Market', x: 3900, y: 1050, r: 640 },
  { name: 'Mirror Lake', x: 3300, y: 2350, r: 620 },
];
