// All drawing: the vale in 3/4 view, its people and landmarks, weather, night and the HUD.
import { WORLD, PALETTE, REGIONS } from './config.js';
import { clamp, lerp, dist, TAU } from './random.js';
import { LANDMARKS, ROADS, RIVER, LAKE, trees, rocks, flowers, houses, lamps } from './world.js';
import { player, horse, npcs, animals, birds, shards, beacons } from './entities.js';
import { QUESTS, state, questProgress } from './quests.js';

export const PLAY_BUTTON = { x: 0, y: 0, w: 312, h: 58 };
let terrainCanvas = null;
export function setTerrain(c) { terrainCanvas = c; }

const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';
function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function panel(g, x, y, w, h, alpha = 0.82) {
  g.fillStyle = `rgba(24,36,28,${alpha})`;
  roundRect(g, x, y, w, h, 14); g.fill();
  g.strokeStyle = 'rgba(244,201,93,0.55)'; g.lineWidth = 1.5; g.stroke();
}
export function darkness(t) { // t: 0..1 day cycle, 0.3 = noon
  const sun = Math.sin((t - 0.05) * TAU);
  return clamp(0.62 - sun * 0.72, 0, 0.62);
}

function drawTree(g, t, night) {
  const s = t.s, snowy = t.y < 700, autumn = t.v > 0.86 && !snowy;
  g.fillStyle = 'rgba(30,50,30,0.28)';
  g.beginPath(); g.ellipse(t.x + 14 * s, t.y + 10 * s, 34 * s, 13 * s, 0, 0, TAU); g.fill();
  g.fillStyle = '#6b4a2e'; g.fillRect(t.x - 4 * s, t.y - 16 * s, 8 * s, 22 * s);
  if (t.v < 0.42 || snowy) { // pine
    const greens = snowy ? ['#3d6b5a', '#4d8268', '#e8f2ee'] : ['#2f6034', '#3c7a40', '#4c9450'];
    for (let i = 0; i < 3; i++) {
      const w = (52 - i * 13) * s, y = t.y - (18 + i * 30) * s;
      g.fillStyle = greens[i];
      g.beginPath(); g.moveTo(t.x - w / 2, y); g.lineTo(t.x, y - 46 * s); g.lineTo(t.x + w / 2, y); g.closePath(); g.fill();
    }
  } else { // round canopy
    const cols = autumn ? ['#c97a35', '#e09a45', '#f0b45c'] : ['#3e7d3a', '#529a48', '#6cb45c'];
    const blobs = [[0, -52, 34], [-24, -36, 25], [24, -36, 25], [0, -30, 28]];
    blobs.forEach(([dx, dy, r], i) => {
      g.fillStyle = cols[i % 3];
      g.beginPath(); g.arc(t.x + dx * s, t.y + dy * s, r * s, 0, TAU); g.fill();
    });
    g.fillStyle = 'rgba(255,255,230,0.20)';
    g.beginPath(); g.arc(t.x - 12 * s, t.y - 62 * s, 16 * s, 0, TAU); g.fill();
  }
  if (night > 0.3 && t.v > 0.93) { // fireflies in old trees
    g.fillStyle = 'rgba(255,220,120,0.9)';
    g.beginPath(); g.arc(t.x + Math.sin(t.x) * 20, t.y - 40 * s, 3, 0, TAU); g.fill();
  }
}

function drawHouse(g, h, night) {
  const { x, y, w, h: hh } = h;
  g.fillStyle = 'rgba(30,50,30,0.30)';
  g.beginPath(); g.ellipse(x + 16, y + hh * 0.52, w * 0.62, 16, 0, 0, TAU); g.fill();
  g.fillStyle = PALETTE.wall; g.fillRect(x - w / 2, y - hh * 0.32, w, hh * 0.82);
  g.fillStyle = 'rgba(160,120,80,0.35)'; g.fillRect(x - w / 2, y + hh * 0.34, w, hh * 0.16);
  // roof prism
  g.fillStyle = h.roof;
  g.beginPath();
  g.moveTo(x - w * 0.62, y - hh * 0.30); g.lineTo(x, y - hh * 0.30 - w * 0.42);
  g.lineTo(x + w * 0.62, y - hh * 0.30); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.16)';
  g.beginPath(); g.moveTo(x - w * 0.62, y - hh * 0.30); g.lineTo(x, y - hh * 0.30 - w * 0.42);
  g.lineTo(x, y - hh * 0.30); g.closePath(); g.fill();
  g.fillStyle = '#8a6844'; g.fillRect(x + w * 0.24, y - hh * 0.30 - w * 0.34, 13, 30); // chimney
  // door + windows (lit at night)
  g.fillStyle = '#6e4a2c'; roundRect(g, x - 11, y + hh * 0.08, 22, hh * 0.42, 9); g.fill();
  const win = night > 0.22 ? '#ffd97a' : '#bfe0ea';
  g.fillStyle = win;
  g.fillRect(x - w * 0.38, y - hh * 0.08, 17, 20); g.fillRect(x + w * 0.22, y - hh * 0.08, 17, 20);
  g.strokeStyle = 'rgba(110,74,44,0.8)'; g.lineWidth = 2;
  g.strokeRect(x - w * 0.38, y - hh * 0.08, 17, 20); g.strokeRect(x + w * 0.22, y - hh * 0.08, 17, 20);
}

function drawLandmark(g, l, now, night) {
  const { x, y } = l;
  g.fillStyle = 'rgba(30,50,30,0.30)';
  g.beginPath(); g.ellipse(x + 26, y + 34, 92, 24, 0, 0, TAU); g.fill();
  if (l.kind === 'windmill') {
    g.fillStyle = '#e8dcc0';
    g.beginPath(); g.moveTo(x - 52, y + 60); g.lineTo(x - 30, y - 150); g.lineTo(x + 30, y - 150); g.lineTo(x + 52, y + 60); g.closePath(); g.fill();
    g.fillStyle = PALETTE.roofRed;
    g.beginPath(); g.moveTo(x - 44, y - 148); g.lineTo(x, y - 212); g.lineTo(x + 44, y - 148); g.closePath(); g.fill();
    g.fillStyle = '#6e4a2c'; roundRect(g, x - 14, y + 8, 28, 52, 12); g.fill();
    g.fillStyle = night > 0.22 ? '#ffd97a' : '#bfe0ea'; g.fillRect(x - 10, y - 96, 20, 24);
    const a = now * 0.55;
    g.strokeStyle = '#7a5636'; g.lineWidth = 7; g.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const ang = a + i * Math.PI / 2, ex = x + Math.cos(ang) * 128, ey = y - 150 + Math.sin(ang) * 128;
      g.beginPath(); g.moveTo(x, y - 150); g.lineTo(ex, ey); g.stroke();
      g.save(); g.translate(ex, ey); g.rotate(ang + Math.PI / 2);
      g.fillStyle = 'rgba(250,244,224,0.95)'; g.fillRect(-6, -52, 34, 52); g.restore();
    }
    g.fillStyle = '#5d4028'; g.beginPath(); g.arc(x, y - 150, 13, 0, TAU); g.fill();
  } else if (l.kind === 'castle') {
    g.fillStyle = '#aab3bc'; g.fillRect(x - 120, y - 120, 240, 180);
    g.fillStyle = '#98a2ac'; g.fillRect(x - 120, y + 30, 240, 30);
    for (const dx of [-120, 120]) {
      g.fillStyle = '#b6bfc8'; g.fillRect(x + dx - 42, y - 205, 84, 265);
      g.fillStyle = '#4a6d8c';
      g.beginPath(); g.moveTo(x + dx - 54, y - 205); g.lineTo(x + dx, y - 292); g.lineTo(x + dx + 54, y - 205); g.closePath(); g.fill();
      g.fillStyle = '#d9534f';
      g.beginPath(); g.moveTo(x + dx, y - 292); g.lineTo(x + dx + 44, y - 278 + Math.sin(now * 3 + dx) * 4); g.lineTo(x + dx, y - 262); g.closePath(); g.fill();
    }
    g.fillStyle = '#c3ccd4'; g.fillRect(x - 46, y - 235, 92, 295);
    g.fillStyle = '#3f6184';
    g.beginPath(); g.moveTo(x - 58, y - 235); g.lineTo(x, y - 330); g.lineTo(x + 58, y - 235); g.closePath(); g.fill();
    g.fillStyle = '#f4c95d';
    g.beginPath(); g.moveTo(x, y - 330); g.lineTo(x + 52, y - 314 + Math.sin(now * 3) * 5); g.lineTo(x, y - 296); g.closePath(); g.fill();
    g.fillStyle = '#4a3826';
    g.beginPath(); g.arc(x, y + 60, 34, Math.PI, 0); g.rect(x - 34, y + 60, 68, 4); g.fill();
    g.fillStyle = night > 0.22 ? '#ffd97a' : '#33475c';
    for (const [dx, dy] of [[-120, -150], [120, -150], [0, -180], [-70, -70], [70, -70], [0, -90]])
      g.fillRect(x + dx - 8, y + dy, 16, 26);
  } else if (l.kind === 'lighthouse') {
    for (let i = 0; i < 5; i++) {
      const w = 74 - i * 8, yy = y + 55 - i * 58;
      g.fillStyle = i % 2 ? '#f4efe2' : '#c9503f';
      g.beginPath(); g.moveTo(x - w / 2, yy); g.lineTo(x - w / 2 + 5, yy - 58); g.lineTo(x + w / 2 - 5, yy - 58); g.lineTo(x + w / 2, yy); g.closePath(); g.fill();
    }
    g.fillStyle = '#33475c'; g.fillRect(x - 30, y - 268, 60, 38);
    g.fillStyle = '#ffd97a'; g.beginPath(); g.arc(x, y - 249, 17, 0, TAU); g.fill();
    g.fillStyle = '#22303f';
    g.beginPath(); g.moveTo(x - 38, y - 268); g.lineTo(x, y - 308); g.lineTo(x + 38, y - 268); g.closePath(); g.fill();
    if (night > 0.18) { // rotating beam
      const a = now * 0.7;
      const grad = g.createRadialGradient(x, y - 249, 10, x, y - 249, 620);
      grad.addColorStop(0, 'rgba(255,230,150,0.5)'); grad.addColorStop(1, 'rgba(255,230,150,0)');
      g.fillStyle = grad;
      g.beginPath(); g.moveTo(x, y - 249);
      g.arc(x, y - 249, 620, a - 0.16, a + 0.16); g.closePath(); g.fill();
    }
    g.fillStyle = '#6e4a2c'; roundRect(g, x - 12, y + 8, 24, 47, 10); g.fill();
  } else if (l.kind === 'shrine') {
    g.fillStyle = '#8d9299';
    for (const dx of [-95, -55, 55, 95]) { g.fillRect(x + dx - 9, y - 40, 18, 95); g.fillRect(x + dx - 15, y - 58, 30, 16); }
    g.fillStyle = '#b6503f';
    g.fillRect(x - 88, y - 150, 20, 205); g.fillRect(x + 68, y - 150, 20, 205);
    g.beginPath(); g.moveTo(x - 150, y - 168); g.quadraticCurveTo(x, y - 196, x + 150, y - 168);
    g.lineTo(x + 150, y - 140); g.quadraticCurveTo(x, y - 166, x - 150, y - 140); g.closePath(); g.fill();
    g.fillRect(x - 108, y - 112, 216, 15);
    g.fillStyle = '#f4c95d'; g.beginPath(); g.arc(x, y - 62, 21, 0, TAU); g.fill();
    g.fillStyle = '#fff3cf'; g.beginPath(); g.arc(x, y - 62, 12, 0, TAU); g.fill();
  } else if (l.kind === 'market') {
    const awnings = ['#c9503f', '#4a7d9c', '#c98f3d', '#5da85f', '#8a5fc0'];
    for (let i = 0; i < 5; i++) {
      const sx = x - 210 + i * 105, sy = y + (i % 2) * 66 - 10;
      g.fillStyle = '#8a6844'; g.fillRect(sx - 42, sy, 84, 40);
      for (let s = 0; s < 6; s++) {
        g.fillStyle = s % 2 ? '#f6ecd4' : awnings[i];
        g.beginPath();
        g.moveTo(sx - 52 + s * 17.3, sy - 6); g.lineTo(sx - 44 + s * 17.3, sy - 46);
        g.lineTo(sx - 27 + s * 17.3, sy - 46); g.lineTo(sx - 35 + s * 17.3, sy - 6); g.closePath(); g.fill();
      }
      g.fillStyle = ['#e8a13c', '#c94f6d', '#7fb069'][i % 3];
      for (let b = 0; b < 4; b++) { g.beginPath(); g.arc(sx - 28 + b * 19, sy + 14, 9, 0, TAU); g.fill(); }
    }
  } else if (l.kind === 'harbor') {
    g.fillStyle = '#8a6844'; g.fillRect(x - 40, y + 70, 330, 34);
    g.fillStyle = '#a37c52';
    for (let i = 0; i < 16; i++) g.fillRect(x - 34 + i * 21, y + 70, 15, 34);
    for (const [bx, by, hull, sail] of [[x + 120, y + 165, '#7a4a35', '#f6ecd4'], [x + 265, y + 205, '#4a6d8c', '#f0d9a8'], [x - 150, y + 190, '#5d7a4a', '#f6ecd4']]) {
      const bob = Math.sin(now * 1.4 + bx) * 4;
      g.fillStyle = hull;
      g.beginPath(); g.moveTo(bx - 62, by + bob); g.lineTo(bx + 62, by + bob); g.lineTo(bx + 40, by + 30 + bob); g.lineTo(bx - 40, by + 30 + bob); g.closePath(); g.fill();
      g.strokeStyle = '#6e5133'; g.lineWidth = 5;
      g.beginPath(); g.moveTo(bx, by + bob); g.lineTo(bx, by - 105 + bob); g.stroke();
      g.fillStyle = sail;
      g.beginPath(); g.moveTo(bx + 4, by - 102 + bob); g.quadraticCurveTo(bx + 58, by - 55 + bob, bx + 4, by - 8 + bob); g.closePath(); g.fill();
      g.fillStyle = '#d9534f';
      g.beginPath(); g.moveTo(bx, by - 105 + bob); g.lineTo(bx + 30, by - 96 + bob); g.lineTo(bx, by - 86 + bob); g.closePath(); g.fill();
    }
  } else if (l.kind === 'village') {
    // fountain plaza centrepiece
    g.fillStyle = '#9fb6c4'; g.beginPath(); g.ellipse(x, y + 20, 74, 40, 0, 0, TAU); g.fill();
    g.fillStyle = '#6fb7d6'; g.beginPath(); g.ellipse(x, y + 16, 62, 32, 0, 0, TAU); g.fill();
    g.fillStyle = '#c8d6de'; g.fillRect(x - 9, y - 52, 18, 66);
    g.beginPath(); g.ellipse(x, y - 52, 30, 13, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(220,245,255,0.9)'; g.lineWidth = 3;
    for (let i = -2; i <= 2; i++) {
      g.beginPath(); g.moveTo(x, y - 66);
      g.quadraticCurveTo(x + i * 22, y - 92 - Math.sin(now * 4 + i) * 5, x + i * 30, y + 8); g.stroke();
    }
    // bunting between poles
    for (const [px, py] of [[x - 190, y - 60], [x + 190, y - 60]]) {
      g.strokeStyle = '#6e5133'; g.lineWidth = 6;
      g.beginPath(); g.moveTo(px, py + 90); g.lineTo(px, py - 70); g.stroke();
    }
    const cols = ['#c9503f', '#f4c95d', '#5da85f', '#4a7d9c', '#d17ba8'];
    for (let i = 0; i < 14; i++) {
      const t = i / 13, bx = lerp(x - 190, x + 190, t), by = y - 130 + Math.sin(t * Math.PI) * 42;
      g.fillStyle = cols[i % 5];
      g.beginPath(); g.moveTo(bx - 11, by); g.lineTo(bx + 11, by); g.lineTo(bx, by + 26); g.closePath(); g.fill();
    }
  }
  // name sign
  g.font = `700 25px ${FONT}`; g.textAlign = 'center';
  const w = g.measureText(l.name).width + 34;
  g.fillStyle = 'rgba(24,36,28,0.78)'; roundRect(g, x - w / 2, y + 84, w, 38, 10); g.fill();
  g.strokeStyle = 'rgba(244,201,93,0.7)'; g.lineWidth = 1.5; g.stroke();
  g.fillStyle = '#ffe9b0'; g.fillText(l.name, x, y + 111);
}

function drawPerson(g, x, y, color, phase, moving, scale = 1, hood = '#3f6184') {
  const bob = moving ? Math.abs(Math.sin(phase)) * 5 : Math.sin(phase * 0.4) * 1.5;
  g.fillStyle = 'rgba(30,50,30,0.32)';
  g.beginPath(); g.ellipse(x, y + 4, 17 * scale, 7 * scale, 0, 0, TAU); g.fill();
  const yy = y - bob * scale;
  if (moving) {
    g.strokeStyle = '#4a3826'; g.lineWidth = 6 * scale; g.lineCap = 'round';
    const sw = Math.sin(phase) * 11 * scale;
    g.beginPath(); g.moveTo(x - 5 * scale, yy - 12 * scale); g.lineTo(x - 5 * scale + sw, yy + 2); g.stroke();
    g.beginPath(); g.moveTo(x + 5 * scale, yy - 12 * scale); g.lineTo(x + 5 * scale - sw, yy + 2); g.stroke();
  }
  g.fillStyle = color; // cloak / tunic
  g.beginPath();
  g.moveTo(x - 15 * scale, yy - 6 * scale);
  g.quadraticCurveTo(x - 17 * scale, yy - 38 * scale, x, yy - 42 * scale);
  g.quadraticCurveTo(x + 17 * scale, yy - 38 * scale, x + 15 * scale, yy - 6 * scale);
  g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.18)';
  g.beginPath(); g.ellipse(x - 6 * scale, yy - 30 * scale, 6 * scale, 12 * scale, 0.4, 0, TAU); g.fill();
  g.fillStyle = '#f2c79b'; g.beginPath(); g.arc(x, yy - 50 * scale, 12.5 * scale, 0, TAU); g.fill();
  g.fillStyle = hood; // hood / hat
  g.beginPath(); g.arc(x, yy - 54 * scale, 13.5 * scale, Math.PI * 0.95, Math.PI * 2.05); g.fill();
  g.beginPath(); g.moveTo(x - 13 * scale, yy - 54 * scale); g.lineTo(x, yy - 76 * scale); g.lineTo(x + 13 * scale, yy - 54 * scale); g.closePath(); g.fill();
  g.fillStyle = '#33475c';
  g.beginPath(); g.arc(x - 4.5 * scale, yy - 49 * scale, 1.8 * scale, 0, TAU); g.fill();
  g.beginPath(); g.arc(x + 4.5 * scale, yy - 49 * scale, 1.8 * scale, 0, TAU); g.fill();
}

function drawHorse(g, x, y, angle, phase, moving, rider) {
  const flip = Math.cos(angle) < 0 ? -1 : 1;
  g.save(); g.translate(x, y); g.scale(flip, 1);
  g.fillStyle = 'rgba(30,50,30,0.32)';
  g.beginPath(); g.ellipse(0, 16, 52, 14, 0, 0, TAU); g.fill();
  g.strokeStyle = '#6e4a2c'; g.lineWidth = 9; g.lineCap = 'round';
  const sw = moving ? Math.sin(phase) * 17 : 0;
  for (const [lx, ph] of [[-34, 0], [-24, Math.PI], [30, Math.PI], [40, 0]]) {
    g.beginPath(); g.moveTo(lx, -18); g.lineTo(lx + Math.sin(phase + ph) * (moving ? 15 : 0), 14); g.stroke();
  }
  void sw;
  g.fillStyle = '#96683f';
  g.beginPath(); g.ellipse(0, -34, 54, 27, 0, 0, TAU); g.fill();
  g.fillStyle = '#a97a4c';
  g.beginPath(); g.ellipse(-6, -42, 42, 19, -0.1, 0, TAU); g.fill();
  // neck + head
  g.fillStyle = '#96683f';
  g.beginPath(); g.moveTo(34, -52); g.lineTo(66, -88); g.lineTo(84, -78); g.lineTo(52, -30); g.closePath(); g.fill();
  g.beginPath(); g.ellipse(82, -80, 24, 13, 0.5, 0, TAU); g.fill();
  g.fillStyle = '#5d4028'; // mane + tail
  g.beginPath(); g.moveTo(30, -56); g.quadraticCurveTo(48, -96, 68, -96); g.quadraticCurveTo(50, -70, 44, -38); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(-52, -48); g.quadraticCurveTo(-76, -20, -66, 12); g.quadraticCurveTo(-52, -8, -44, -34); g.closePath(); g.fill();
  g.fillStyle = '#2c2118'; g.beginPath(); g.arc(76, -86, 3.4, 0, TAU); g.fill();
  g.fillStyle = '#c9503f'; roundRect(g, -24, -66, 48, 22, 7); g.fill(); // saddle blanket
  g.fillStyle = '#7a5636'; roundRect(g, -16, -72, 32, 14, 6); g.fill();
  g.restore();
  if (rider) drawPerson(g, x, y - 62, '#3f6184', phase, false, 1.05, '#c9503f');
}

function drawAnimal(g, a, now) {
  const moving = a.wait <= 0;
  const bob = moving ? Math.abs(Math.sin(a.phase)) * 3 : 0;
  g.fillStyle = 'rgba(30,50,30,0.28)';
  g.beginPath(); g.ellipse(a.x, a.y + 6, 24, 8, 0, 0, TAU); g.fill();
  if (a.kind === 'sheep') {
    g.fillStyle = '#f4efe2';
    for (const [dx, dy, r] of [[-14, -16, 15], [0, -22, 18], [14, -16, 15], [0, -12, 16]]) {
      g.beginPath(); g.arc(a.x + dx, a.y + dy - bob, r, 0, TAU); g.fill();
    }
    g.fillStyle = '#5d4a38'; g.beginPath(); g.ellipse(a.x + 26, a.y - 18 - bob, 9, 7, 0, 0, TAU); g.fill();
  } else {
    g.fillStyle = '#a97a4c';
    g.beginPath(); g.ellipse(a.x, a.y - 24 - bob, 30, 16, 0, 0, TAU); g.fill();
    g.strokeStyle = '#8a6238'; g.lineWidth = 5; g.lineCap = 'round';
    for (const dx of [-18, 16]) { g.beginPath(); g.moveTo(a.x + dx, a.y - 14); g.lineTo(a.x + dx, a.y + 6); g.stroke(); }
    g.beginPath(); g.moveTo(a.x + 24, a.y - 32 - bob); g.lineTo(a.x + 38, a.y - 52 - bob); g.stroke();
    g.fillStyle = '#b98a58'; g.beginPath(); g.ellipse(a.x + 42, a.y - 54 - bob, 12, 8, 0.4, 0, TAU); g.fill();
    g.strokeStyle = '#6e5133'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(a.x + 38, a.y - 60 - bob); g.lineTo(a.x + 30, a.y - 78 - bob);
    g.moveTo(a.x + 34, a.y - 70 - bob); g.lineTo(a.x + 22, a.y - 72 - bob); g.stroke();
  }
  void now;
}

export function drawScene(g, W, H, env) {
  const { camX, camY, zoom, now, timeOfDay, rain, waypoint, mode } = env;
  const night = darkness(timeOfDay);
  g.fillStyle = '#79a855'; g.fillRect(0, 0, W, H);
  g.save();
  g.translate(W / 2, H / 2); g.scale(zoom, zoom); g.translate(-camX, -camY);
  const view = { x0: camX - W / zoom / 2 - 220, x1: camX + W / zoom / 2 + 220, y0: camY - H / zoom / 2 - 260, y1: camY + H / zoom / 2 + 220 };
  const visible = (x, y, m = 0) => x > view.x0 - m && x < view.x1 + m && y > view.y0 - m && y < view.y1 + m;

  if (terrainCanvas) g.drawImage(terrainCanvas, 0, 0, WORLD.w, WORLD.h);
  // drifting cloud shadows
  g.fillStyle = 'rgba(40,70,50,0.13)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 977 + now * 22) % (WORLD.w + 900)) - 450, cy = (i * 613) % WORLD.h;
    if (visible(cx, cy, 420)) { g.beginPath(); g.ellipse(cx, cy, 340, 130, 0.3, 0, TAU); g.fill(); }
  }
  // flowers
  const fcols = ['#f6d860', '#ef8fb5', '#ffffff', '#b79ced'];
  for (const f of flowers) {
    if (!visible(f.x, f.y)) continue;
    g.fillStyle = fcols[(f.v * 4) | 0];
    g.beginPath(); g.arc(f.x, f.y, 4.2, 0, TAU); g.fill();
    g.fillStyle = '#e8a13c'; g.beginPath(); g.arc(f.x, f.y, 1.8, 0, TAU); g.fill();
  }
  // waypoint route
  if (waypoint && mode === 'play') {
    g.strokeStyle = 'rgba(255,236,170,0.95)'; g.lineWidth = 5; g.setLineDash([16, 14]);
    g.lineDashOffset = -now * 60;
    g.beginPath(); g.moveTo(player.x, player.y - 20); g.lineTo(waypoint.x, waypoint.y); g.stroke();
    g.setLineDash([]);
    const pulse = 1 + Math.sin(now * 5) * 0.18;
    g.strokeStyle = '#f4c95d'; g.lineWidth = 5;
    g.beginPath(); g.ellipse(waypoint.x, waypoint.y, 30 * pulse, 13 * pulse, 0, 0, TAU); g.stroke();
    g.fillStyle = '#f4c95d';
    g.beginPath(); g.moveTo(waypoint.x, waypoint.y - 58); g.lineTo(waypoint.x + 30, waypoint.y - 44); g.lineTo(waypoint.x, waypoint.y - 30); g.closePath(); g.fill();
    g.strokeStyle = '#7a5636'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(waypoint.x, waypoint.y - 60); g.lineTo(waypoint.x, waypoint.y); g.stroke();
  }
  // quest target beacon of light
  const target = questTarget();
  if (target && mode === 'play') {
    const grad = g.createLinearGradient(0, target.y - 420, 0, target.y);
    grad.addColorStop(0, 'rgba(255,220,120,0)'); grad.addColorStop(1, 'rgba(255,220,120,0.55)');
    g.fillStyle = grad;
    g.beginPath(); g.moveTo(target.x - 16, target.y); g.lineTo(target.x - 44, target.y - 420);
    g.lineTo(target.x + 44, target.y - 420); g.lineTo(target.x + 16, target.y); g.closePath(); g.fill();
  }

  // y-sorted drawables
  const items = [];
  for (const t of trees) if (visible(t.x, t.y, 80)) items.push([t.y, () => drawTree(g, t, night)]);
  for (const r of rocks) if (visible(r.x, r.y)) items.push([r.y, () => {
    g.fillStyle = 'rgba(30,50,30,0.25)';
    g.beginPath(); g.ellipse(r.x + 8, r.y + 8, 26 * r.s, 9 * r.s, 0, 0, TAU); g.fill();
    g.fillStyle = r.y < 700 ? '#cfd8dc' : PALETTE.rock;
    g.beginPath();
    g.moveTo(r.x - 26 * r.s, r.y + 8 * r.s); g.lineTo(r.x - 12 * r.s, r.y - 22 * r.s);
    g.lineTo(r.x + 10 * r.s, r.y - 28 * r.s); g.lineTo(r.x + 27 * r.s, r.y + 8 * r.s); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.beginPath(); g.moveTo(r.x - 12 * r.s, r.y - 22 * r.s); g.lineTo(r.x + 10 * r.s, r.y - 28 * r.s); g.lineTo(r.x + 4 * r.s, r.y - 4 * r.s); g.closePath(); g.fill();
  }]);
  for (const h of houses) if (visible(h.x, h.y, 140)) items.push([h.y + 30, () => drawHouse(g, h, night)]);
  for (const l of LANDMARKS) if (l.kind !== 'lake' && visible(l.x, l.y, 420)) items.push([l.y + 40, () => drawLandmark(g, l, now, night)]);
  for (const lamp of lamps) if (visible(lamp.x, lamp.y)) items.push([lamp.y, () => {
    g.strokeStyle = '#4a3826'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(lamp.x, lamp.y); g.lineTo(lamp.x, lamp.y - 62); g.stroke();
    g.fillStyle = '#33475c'; roundRect(g, lamp.x - 10, lamp.y - 84, 20, 24, 5); g.fill();
    g.fillStyle = night > 0.15 ? '#ffcf6e' : '#ffe9b0';
    g.beginPath(); g.arc(lamp.x, lamp.y - 72, 7, 0, TAU); g.fill();
  }]);
  for (const s of shards) if (!s.taken && visible(s.x, s.y)) items.push([s.y, () => {
    const bobY = Math.sin(now * 2.4 + s.phase) * 9;
    const glow = g.createRadialGradient(s.x, s.y - 44 + bobY, 2, s.x, s.y - 44 + bobY, 62);
    glow.addColorStop(0, 'rgba(255,230,150,0.85)'); glow.addColorStop(1, 'rgba(255,230,150,0)');
    g.fillStyle = glow; g.beginPath(); g.arc(s.x, s.y - 44 + bobY, 62, 0, TAU); g.fill();
    g.save(); g.translate(s.x, s.y - 44 + bobY); g.rotate(now * 1.6 + s.phase);
    g.fillStyle = '#ffd95e';
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, r = i % 2 ? 11 : 27;
      i === 0 ? g.moveTo(Math.cos(a) * r, Math.sin(a) * r) : g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath(); g.fill();
    g.fillStyle = '#fff3cf'; g.beginPath(); g.arc(0, 0, 8, 0, TAU); g.fill();
    g.restore();
  }]);
  for (const b of beacons) if (visible(b.x, b.y, 200)) items.push([b.y, () => {
    g.fillStyle = '#8d9299';
    g.beginPath(); g.moveTo(b.x - 34, b.y + 26); g.lineTo(b.x - 20, b.y - 86); g.lineTo(b.x + 20, b.y - 86); g.lineTo(b.x + 34, b.y + 26); g.closePath(); g.fill();
    g.fillStyle = '#33475c'; g.fillRect(b.x - 30, b.y - 112, 60, 28);
    if (b.lit) {
      const fl = 1 + Math.sin(now * 9 + b.x) * 0.16;
      const glow = g.createRadialGradient(b.x, b.y - 128, 4, b.x, b.y - 128, 190);
      glow.addColorStop(0, 'rgba(255,190,90,0.8)'); glow.addColorStop(1, 'rgba(255,190,90,0)');
      g.fillStyle = glow; g.beginPath(); g.arc(b.x, b.y - 128, 190, 0, TAU); g.fill();
      g.fillStyle = '#ff9a3c';
      g.beginPath(); g.ellipse(b.x, b.y - 126, 17 * fl, 34 * fl, 0, 0, TAU); g.fill();
      g.fillStyle = '#ffe08a';
      g.beginPath(); g.ellipse(b.x, b.y - 118, 9 * fl, 20 * fl, 0, 0, TAU); g.fill();
    } else {
      g.fillStyle = '#5d4028'; g.fillRect(b.x - 16, b.y - 104, 32, 14);
    }
    g.font = `700 21px ${FONT}`; g.textAlign = 'center';
    g.fillStyle = 'rgba(24,36,28,0.75)';
    const w = g.measureText(b.name).width + 26;
    roundRect(g, b.x - w / 2, b.y + 38, w, 32, 9); g.fill();
    g.fillStyle = b.lit ? '#ffd95e' : '#e8e2cf'; g.fillText(b.name + (b.lit ? ' ✓' : ''), b.x, b.y + 61);
  }]);
  for (const a of animals) if (visible(a.x, a.y, 80)) items.push([a.y, () => drawAnimal(g, a, now)]);
  for (const n of npcs) if (visible(n.x, n.y, 80)) items.push([n.y, () =>
    drawPerson(g, n.x, n.y, n.color, n.phase, n.wait <= 0, 0.92, n.color)]);
  if (!player.riding && visible(horse.x, horse.y, 120))
    items.push([horse.y, () => drawHorse(g, horse.x, horse.y, horse.angle, 0, false, false)]);
  items.push([player.y + 2, () => {
    if (player.riding) drawHorse(g, player.x, player.y, player.angle, player.walkPhase, player.speed > 10, true);
    else drawPerson(g, player.x, player.y - player.jump, '#3f6184', player.walkPhase, player.speed > 10, 1.12, '#c9503f');
    // traveller's lantern
    const lx = player.x + 26, ly = player.y - 34 - player.jump - (player.riding ? 62 : 0);
    g.fillStyle = '#33475c'; roundRect(g, lx - 8, ly - 12, 16, 20, 4); g.fill();
    g.fillStyle = '#ffcf6e'; g.beginPath(); g.arc(lx, ly - 2, 5.5, 0, TAU); g.fill();
  }]);
  items.sort((a, b) => a[0] - b[0]);
  for (const [, fn] of items) fn();

  // birds
  g.strokeStyle = 'rgba(40,55,70,0.75)'; g.lineWidth = 3; g.lineCap = 'round';
  for (const b of birds) {
    if (!visible(b.x, b.y)) continue;
    const flap = Math.sin(now * 9 + b.phase) * 7;
    g.beginPath();
    g.moveTo(b.x - 14, b.y - flap); g.quadraticCurveTo(b.x - 5, b.y + 3, b.x, b.y);
    g.quadraticCurveTo(b.x + 5, b.y + 3, b.x + 14, b.y - flap); g.stroke();
  }
  g.restore();

  // night tint + lights
  if (night > 0.02) {
    g.fillStyle = `rgba(16,24,58,${night})`; g.fillRect(0, 0, W, H);
    g.save(); g.globalCompositeOperation = 'lighter';
    const sx = W / 2 + (player.x - camX) * zoom, sy = H / 2 + (player.y - 40 - camY) * zoom;
    const glow = g.createRadialGradient(sx, sy, 10, sx, sy, 300 * zoom);
    glow.addColorStop(0, `rgba(255,190,100,${night * 0.55})`); glow.addColorStop(1, 'rgba(255,190,100,0)');
    g.fillStyle = glow; g.beginPath(); g.arc(sx, sy, 300 * zoom, 0, TAU); g.fill();
    g.restore();
    // stars
    if (night > 0.3) {
      g.fillStyle = `rgba(255,255,240,${(night - 0.3) * 1.8})`;
      for (let i = 0; i < 90; i++) {
        const x = (i * 733) % W, y = (i * 389) % (H * 0.5);
        g.fillRect(x, y, 2.4, 2.4);
      }
    }
  }
  // dawn / dusk warmth
  const sun = Math.sin((timeOfDay - 0.05) * TAU);
  if (Math.abs(sun) < 0.35) {
    g.fillStyle = `rgba(255,150,80,${(0.35 - Math.abs(sun)) * 0.35})`;
    g.fillRect(0, 0, W, H);
  }
  // rain
  if (rain > 0) {
    g.strokeStyle = `rgba(190,220,240,${0.5 * rain})`; g.lineWidth = 2;
    g.beginPath();
    for (let i = 0; i < 130 * rain; i++) {
      const x = (i * 613 + now * 420) % (W + 120) - 60;
      const y = (i * 397 + now * 980) % (H + 60) - 30;
      g.moveTo(x, y); g.lineTo(x - 9, y + 26);
    }
    g.stroke();
    g.fillStyle = `rgba(70,90,110,${0.16 * rain})`; g.fillRect(0, 0, W, H);
  }
  // vignette
  const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.78);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,20,14,0.34)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
}

export function questTarget() {
  const q = QUESTS[state.quest];
  if (!q) return null;
  if (q.target) return LANDMARKS.find(l => l.id === q.target);
  if (state.quest === 1) {
    let best = null, bd = 1e18;
    for (const s of shards) if (!s.taken) { const d = dist(player.x, player.y, s.x, s.y); if (d < bd) { bd = d; best = s; } }
    return best;
  }
  if (state.quest === 3) return beacons.find(b => !b.lit) || null;
  return null;
}

function drawMinimap(g, x, y, w, h, now, labels) {
  const sx = w / WORLD.w, sy = h / WORLD.h;
  g.save();
  roundRect(g, x, y, w, h, 14); g.clip();
  g.fillStyle = '#7fae58'; g.fillRect(x, y, w, h);
  g.fillStyle = '#e9dcb4'; g.fillRect(x + 3900 * sx, y, w - 3900 * sx, h * 0.42);
  g.fillStyle = '#eef3f2'; g.fillRect(x, y, w * 0.62, h * 0.2);
  g.fillStyle = '#3f8fae';
  g.beginPath(); g.ellipse(x + LAKE.x * sx, y + LAKE.y * sy, LAKE.rx * sx, LAKE.ry * sy, 0, 0, TAU); g.fill();
  g.fillRect(x + 4720 * sx, y, w, h);
  g.strokeStyle = '#55a7c4'; g.lineWidth = Math.max(3, w / 90); g.lineJoin = 'round';
  g.beginPath(); RIVER.forEach(([px, py], i) => i === 0 ? g.moveTo(x + px * sx, y + py * sy) : g.lineTo(x + px * sx, y + py * sy)); g.stroke();
  g.strokeStyle = '#e6cf9e'; g.lineWidth = Math.max(2.5, w / 130);
  for (const road of ROADS) {
    g.beginPath(); road.forEach(([px, py], i) => i === 0 ? g.moveTo(x + px * sx, y + py * sy) : g.lineTo(x + px * sx, y + py * sy)); g.stroke();
  }
  for (const s of shards) if (!s.taken) {
    g.fillStyle = '#ffd95e';
    g.beginPath(); g.arc(x + s.x * sx, y + s.y * sy, Math.max(2.5, w / 110), 0, TAU); g.fill();
  }
  for (const l of LANDMARKS) {
    g.fillStyle = '#fff6da'; g.strokeStyle = '#7a5636'; g.lineWidth = 1.6;
    g.beginPath(); g.arc(x + l.x * sx, y + l.y * sy, Math.max(4, w / 62), 0, TAU); g.fill(); g.stroke();
    if (labels) {
      g.font = `700 ${Math.max(13, w / 34)}px ${FONT}`; g.textAlign = 'center';
      g.fillStyle = 'rgba(24,36,28,0.85)';
      const tw = g.measureText(l.name).width + 14;
      const lx = clamp(x + l.x * sx, x + tw / 2 + 4, x + w - tw / 2 - 4);
      roundRect(g, lx - tw / 2, y + l.y * sy + 8, tw, 24, 7); g.fill();
      g.fillStyle = '#ffe9b0'; g.fillText(l.name, lx, y + l.y * sy + 25);
    }
  }
  const target = questTarget();
  if (target) {
    const pulse = 1 + Math.sin(now * 5) * 0.35;
    g.strokeStyle = '#ffdf6e'; g.lineWidth = 3;
    g.beginPath(); g.arc(x + target.x * sx, y + target.y * sy, 11 * pulse * (w / 260), 0, TAU); g.stroke();
  }
  // player arrow
  g.save();
  g.translate(x + player.x * sx, y + player.y * sy); g.rotate(player.angle);
  g.fillStyle = '#ff5a47'; g.strokeStyle = '#ffffff'; g.lineWidth = 2;
  const s = Math.max(8, w / 30);
  g.beginPath(); g.moveTo(s, 0); g.lineTo(-s * 0.7, -s * 0.55); g.lineTo(-s * 0.35, 0); g.lineTo(-s * 0.7, s * 0.55); g.closePath();
  g.fill(); g.stroke(); g.restore();
  g.restore();
  g.strokeStyle = 'rgba(244,201,93,0.75)'; g.lineWidth = 2;
  roundRect(g, x, y, w, h, 14); g.stroke();
}

export function drawHud(g, W, H, env) {
  const { now, timeOfDay, banner, toast, showMap, prompt } = env;
  // quest card
  const q = QUESTS[state.quest];
  panel(g, 22, 22, 372, q ? 142 : 92);
  g.textAlign = 'left';
  g.fillStyle = '#f4c95d'; g.font = `800 15px ${FONT}`;
  g.fillText(state.finished ? '✦ JOURNEY COMPLETE' : `✦ QUEST ${state.quest + 1} / ${QUESTS.length}`, 42, 52);
  g.fillStyle = '#fff6da'; g.font = `800 25px ${FONT}`;
  g.fillText(state.finished ? 'Dawn over Lantern Vale' : q.title, 42, 84);
  g.fillStyle = '#d8e6cf'; g.font = `500 17px ${FONT}`;
  const line = state.finished ? 'Every beacon burns. The vale is yours to roam.' : q.text;
  wrapText(g, line, 42, 110, 336, 21);
  const prog = questProgress();
  if (prog) { g.fillStyle = '#ffd95e'; g.font = `800 18px ${FONT}`; g.fillText(prog, 42, 152); }

  // compass
  const cw = 340, cx = W / 2 - cw / 2;
  panel(g, cx, 22, cw, 44, 0.62);
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  g.font = `800 18px ${FONT}`; g.textAlign = 'center';
  const heading = ((player.angle + Math.PI / 2) / TAU * 8 % 8 + 8) % 8;
  for (let i = -3; i <= 3; i++) {
    const idx = ((Math.round(heading) + i) % 8 + 8) % 8;
    const off = (i - (heading - Math.round(heading))) * 52;
    g.fillStyle = i === 0 ? '#ffd95e' : 'rgba(255,246,218,0.75)';
    g.fillText(dirs[idx], W / 2 + off, 52);
  }
  g.fillStyle = '#ff5a47';
  g.beginPath(); g.moveTo(W / 2 - 7, 24); g.lineTo(W / 2 + 7, 24); g.lineTo(W / 2, 34); g.closePath(); g.fill();

  // minimap + clock
  drawMinimap(g, W - 282, 22, 260, 190, now, false);
  panel(g, W - 282, 222, 260, 46, 0.72);
  const hours = Math.floor(((timeOfDay + 0.25) % 1) * 24), mins = Math.floor((((timeOfDay + 0.25) % 1) * 24 % 1) * 60);
  const phase = darkness(timeOfDay) > 0.35 ? '🌙 Night' : darkness(timeOfDay) > 0.1 ? '🌇 Dusk' : '☀ Day';
  g.fillStyle = '#fff6da'; g.font = `700 19px ${FONT}`; g.textAlign = 'center';
  g.fillText(`${phase}  ${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`, W - 152, 252);

  // vitals
  panel(g, 22, H - 126, 300, 104, 0.72);
  g.textAlign = 'left'; g.font = `800 16px ${FONT}`; g.fillStyle = '#fff6da';
  g.fillText(player.riding ? '🐎 Riding — E to dismount' : '🧭 Traveller of the Vale', 42, H - 96);
  bar(g, 42, H - 84, 260, 13, player.hp, '#e85d4f', '♥');
  bar(g, 42, H - 60, 260, 13, player.stamina, '#7fc95e', '⚡');
  g.fillStyle = '#ffd95e'; g.font = `800 17px ${FONT}`;
  g.fillText(`★ ${state.shards} shards    🔥 ${state.beaconsLit} beacons`, 42, H - 34);

  // controls hint
  panel(g, W - 442, H - 76, 420, 54, 0.62);
  g.fillStyle = '#e8f0dc'; g.font = `600 15.5px ${FONT}`; g.textAlign = 'center';
  g.fillText('WASD move · Shift sprint · E horse · F interact', W - 232, H - 52);
  g.fillText('Click: set route · M map · Wheel zoom · Space hop', W - 232, H - 30);

  if (prompt) {
    g.font = `800 21px ${FONT}`;
    const w = g.measureText(prompt).width + 52;
    panel(g, W / 2 - w / 2, H - 168, w, 50, 0.88);
    g.fillStyle = '#ffe9b0'; g.textAlign = 'center';
    g.fillText(prompt, W / 2, H - 136);
  }
  if (banner && banner.until > now) {
    const a = clamp((banner.until - now) / 0.8, 0, 1) * clamp((now - banner.since) / 0.5, 0, 1);
    g.globalAlpha = a; g.textAlign = 'center';
    g.font = `800 54px ${FONT}`;
    g.fillStyle = 'rgba(20,32,24,0.55)';
    const w = g.measureText(banner.text).width + 90;
    roundRect(g, W / 2 - w / 2, 108, w, 86, 18); g.fill();
    g.strokeStyle = 'rgba(244,201,93,0.8)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#fff3cf'; g.fillText(banner.text, W / 2, 166);
    g.globalAlpha = 1;
  }
  if (toast && toast.until > now) {
    g.font = `800 22px ${FONT}`;
    const w = g.measureText(toast.text).width + 56;
    panel(g, W / 2 - w / 2, 212, w, 54, 0.9);
    g.fillStyle = '#ffd95e'; g.textAlign = 'center';
    g.fillText(toast.text, W / 2, 247);
  }
  if (showMap) {
    g.fillStyle = 'rgba(12,22,16,0.72)'; g.fillRect(0, 0, W, H);
    const mw = Math.min(W - 160, 1020, (H - 190) * WORLD.w / WORLD.h), mh = mw * WORLD.h / WORLD.w;
    panel(g, W / 2 - mw / 2 - 24, H / 2 - mh / 2 - 74, mw + 48, mh + 118, 0.94);
    g.fillStyle = '#fff3cf'; g.font = `800 34px ${FONT}`; g.textAlign = 'center';
    g.fillText('✦  Map of Lantern Vale', W / 2, H / 2 - mh / 2 - 26);
    drawMinimap(g, W / 2 - mw / 2, H / 2 - mh / 2, mw, mh, now, true);
    g.fillStyle = '#d8e6cf'; g.font = `600 18px ${FONT}`;
    g.fillText('Golden ring: your quest · ★ star shards · red arrow: you · M to close', W / 2, H / 2 + mh / 2 + 34);
  }
}
function bar(g, x, y, w, h, frac, color, icon) {
  g.fillStyle = 'rgba(255,255,255,0.16)'; roundRect(g, x + 26, y, w - 26, h, h / 2); g.fill();
  g.fillStyle = color; roundRect(g, x + 26, y, (w - 26) * clamp(frac, 0, 1), h, h / 2); g.fill();
  g.font = `15px ${FONT}`; g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(icon, x, y + h - 1);
}
function wrapText(g, text, x, y, maxW, lh) {
  const words = text.split(' '); let line = '', yy = y;
  for (const word of words) {
    if (g.measureText(line + word).width > maxW && line) { g.fillText(line, x, yy); line = ''; yy += lh; }
    line += word + ' ';
  }
  if (line) g.fillText(line, x, yy);
}

export function drawTitle(g, W, H, now) {
  const grad = g.createLinearGradient(0, 0, W * 0.72, 0);
  grad.addColorStop(0, 'rgba(14,28,20,0.88)'); grad.addColorStop(0.72, 'rgba(14,28,20,0.55)');
  grad.addColorStop(1, 'rgba(14,28,20,0)');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  const x = Math.max(56, W * 0.055);
  g.textAlign = 'left';
  g.fillStyle = '#f4c95d'; g.font = `800 20px ${FONT}`;
  const top = Math.max(64, H * 0.13);
  g.fillText('🏮  A N   O P E N   W O R L D   T O   C R O S S', x, top);
  g.fillStyle = '#fff6da'; g.font = `900 ${Math.min(96, W * 0.075)}px ${FONT}`;
  g.fillText('Lantern Vale', x - 4, top + 84);
  g.fillStyle = '#e4efdb'; g.font = `500 23px ${FONT}`;
  wrapText(g, 'Ride from Ember Harbor to the Suncrest Lighthouse. Gather fallen stars, light the three beacons, and bring the dawn flame home — on foot or on horseback, by day or by lantern-light.', x, top + 128, 560, 32);
  const feats = ['✦  8 landmarks, one living map', '🐎  A horse to ride, roads to follow', '🌙  Day, dusk, night and rain', '★  12 star shards hidden in the wild'];
  g.font = `700 20px ${FONT}`; g.fillStyle = '#ffe9b0';
  feats.forEach((f, i) => g.fillText(f, x, top + 248 + i * 34));
  PLAY_BUTTON.x = x; PLAY_BUTTON.y = Math.min(top + 396, H - 150);
  const hoverPulse = 1 + Math.sin(now * 3.2) * 0.02;
  g.save(); g.translate(x + PLAY_BUTTON.w / 2, PLAY_BUTTON.y + PLAY_BUTTON.h / 2); g.scale(hoverPulse, hoverPulse);
  g.fillStyle = '#e8a13c'; roundRect(g, -PLAY_BUTTON.w / 2, -PLAY_BUTTON.h / 2, PLAY_BUTTON.w, PLAY_BUTTON.h, 16); g.fill();
  g.strokeStyle = '#ffe9b0'; g.lineWidth = 2.5; g.stroke();
  g.fillStyle = '#2c1e0c'; g.font = `900 26px ${FONT}`; g.textAlign = 'center';
  g.fillText('▶  Begin the journey', 0, 9);
  g.restore();
  g.fillStyle = 'rgba(255,246,218,0.85)'; g.font = `600 17px ${FONT}`; g.textAlign = 'left';
  g.fillText('WASD / arrows to move · mouse sets your route · M for the map', x, PLAY_BUTTON.y + 96);
}

export function drawWin(g, W, H, seconds) {
  g.fillStyle = 'rgba(14,28,20,0.62)'; g.fillRect(0, 0, W, H);
  const w = 620, h = 380, x = W / 2 - w / 2, y = H / 2 - h / 2;
  panel(g, x, y, w, h, 0.95);
  g.textAlign = 'center';
  g.font = `64px ${FONT}`; g.fillText('🌅', W / 2, y + 96);
  g.fillStyle = '#fff3cf'; g.font = `900 44px ${FONT}`;
  g.fillText('Dawn over Lantern Vale', W / 2, y + 162);
  g.fillStyle = '#e4efdb'; g.font = `500 21px ${FONT}`;
  wrapText(g, 'The beacons burn from Frostpeak to Suncrest, and the lighthouse answers. You crossed the whole vale.', x + 70, y + 204, w - 140, 30);
  const mm = Math.floor(seconds / 60), ss = Math.floor(seconds % 60);
  g.fillStyle = '#ffd95e'; g.font = `800 23px ${FONT}`;
  g.fillText(`Journey time ${mm}:${String(ss).padStart(2, '0')}   ·   ★ ${state.shards} shards   ·   🔥 ${state.beaconsLit} beacons`, W / 2, y + 292);
  g.fillStyle = '#d8e6cf'; g.font = `600 18px ${FONT}`;
  g.fillText('Keep roaming freely, or press R to journey again', W / 2, y + 336);
}

export { REGIONS };
