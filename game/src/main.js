// Lantern Vale: the game loop — movement, quests, weather, day and night.
import { WORLD, DAY_LENGTH, PLAYER, REGIONS } from './config.js';
import { clamp, lerp, dist } from './random.js';
import { paintTerrain, LANDMARKS, colliders, isWater, onRoad } from './world.js';
import { player, horse, npcs, animals, birds, shards, beacons } from './entities.js';
import { QUESTS, state } from './quests.js';
import { installInput, keys, pressed, mouse, moveVector } from './input.js';
import { drawScene, drawHud, drawTitle, drawWin, setTerrain, PLAY_BUTTON, questTarget } from './render.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
let W = 0, H = 0, DPR = 1;
function resize() {
  DPR = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  canvas.width = W * DPR; canvas.height = H * DPR;
}
addEventListener('resize', resize); resize();
installInput(canvas);
setTerrain(paintTerrain());

const env = {
  camX: player.x, camY: player.y, zoom: 0.92, now: 0,
  timeOfDay: 0.30, rain: 0, rainTarget: 0, weatherTimer: 50,
  mode: 'title', waypoint: null, banner: null, toast: null,
  showMap: false, prompt: null, region: null, stepTimer: 0,
};

function toast(text, secs = 3.4) { env.toast = { text, until: env.now + secs }; }
function banner(text) { env.banner = { text, since: env.now, until: env.now + 3.6 }; }

function advanceQuest() {
  const done = QUESTS[state.quest];
  state.quest++;
  sfx.quest();
  if (state.quest >= QUESTS.length) {
    state.finished = true; state.finishedAt = env.now;
    env.mode = 'win'; sfx.win();
  } else {
    toast(`✓ ${done.title} — ${done.reward}!  Next: ${QUESTS[state.quest].title}`, 4.5);
  }
}

function checkQuests() {
  const q = QUESTS[state.quest];
  if (!q || env.mode !== 'play') return;
  if (q.target) {
    const l = LANDMARKS.find(x => x.id === q.target);
    if (dist(player.x, player.y, l.x, l.y) < 240) advanceQuest();
  } else if (state.quest === 1 && state.shards >= 5) advanceQuest();
  else if (state.quest === 3 && state.beaconsLit >= 3) advanceQuest();
  if (state.quest === 2 && state.rode) advanceQuest();
}

function tryMove(dt) {
  const mv = moveVector();
  let tx = mv.x, ty = mv.y;
  if ((tx || ty) && env.waypoint) env.waypoint = null;
  if (!tx && !ty && env.waypoint) {
    const dx = env.waypoint.x - player.x, dy = env.waypoint.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d < 36) { env.waypoint = null; toast('📍 Arrived at your route marker', 2.2); }
    else { tx = dx / d; ty = dy / d; }
  }
  const sprinting = (keys.has('shift')) && player.stamina > 0.02 && !player.riding;
  let speed = player.riding ? PLAYER.ride : sprinting ? PLAYER.sprint : PLAYER.walk;
  if (onRoad(player.x, player.y)) speed *= 1.18; // roads are faster: choosing a route pays
  const accel = player.riding ? 2.2 : 9;
  player.vx = lerp(player.vx, tx * speed, clamp(accel * dt, 0, 1));
  player.vy = lerp(player.vy, ty * speed, clamp(accel * dt, 0, 1));
  player.speed = Math.hypot(player.vx, player.vy);
  if (player.speed > 12) {
    const targetAngle = Math.atan2(player.vy, player.vx);
    let diff = targetAngle - player.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    player.angle += diff * clamp(dt * (player.riding ? 4 : 12), 0, 1);
    player.walkPhase += dt * (player.riding ? 11 : player.speed / 26);
    env.stepTimer -= dt * player.speed / 90;
    if (env.stepTimer <= 0) { env.stepTimer = 1; sfx.step(player.riding); }
  }
  if (sprinting && player.speed > 200) player.stamina = clamp(player.stamina - dt * 0.22, 0, 1);
  else player.stamina = clamp(player.stamina + dt * 0.16, 0, 1);

  // integrate with collision: try x then y so the traveller slides along walls and banks
  const tryPos = (nx, ny) => {
    if (nx < 60 || ny < 60 || nx > WORLD.w - 60 || ny > WORLD.h - 60) return false;
    if (isWater(nx, ny)) return false;
    for (const c of colliders) if (dist(nx, ny, c.x, c.y) < c.r + PLAYER.radius - 6) return false;
    return true;
  };
  const nx = player.x + player.vx * dt, ny = player.y + player.vy * dt;
  if (tryPos(nx, player.y)) player.x = nx; else player.vx *= 0.4;
  if (tryPos(player.x, ny)) player.y = ny; else player.vy *= 0.4;
  if (player.riding) { horse.x = player.x; horse.y = player.y; horse.angle = player.angle; }
  player.jump = Math.max(0, player.jump - dt * 260);
}

function interact() {
  env.prompt = null;
  if (env.mode !== 'play') return;
  // horse
  if (!player.riding && dist(player.x, player.y, horse.x, horse.y) < 110) {
    env.prompt = 'Press E to ride the horse 🐎';
    if (pressed.has('e')) {
      player.riding = true; state.rode = true; sfx.mount();
      toast('🐎 Riding! Roads are fastest. E to dismount.', 3);
    }
  } else if (player.riding && pressed.has('e')) {
    player.riding = false;
    horse.x = player.x + 46; horse.y = player.y + 26;
    toast('Dismounted. Your horse will wait here.', 2.4);
  }
  // beacons
  for (const b of beacons) {
    if (!b.lit && dist(player.x, player.y, b.x, b.y) < 130) {
      env.prompt = `Press F to light the ${b.name} 🔥`;
      if (pressed.has('f')) {
        b.lit = true; state.beaconsLit++; sfx.beacon();
        toast(`🔥 ${b.name} lit! (${state.beaconsLit} / 3)`, 3.6);
      }
    }
  }
  // villagers greet you
  for (const n of npcs) {
    if (dist(player.x, player.y, n.x, n.y) < 74 && !env.prompt) {
      env.prompt = 'Press F to say hello 👋';
      if (pressed.has('f')) {
        const lines = ['“Safe roads, traveller!”', '“The beacons have been dark too long…”',
          '“Star shards fell all over the vale!”', '“Mind the river — use the bridges.”',
          '“Your lantern suits you.”'];
        toast(lines[(Math.random() * lines.length) | 0], 2.8);
      }
      break;
    }
  }
  // shards
  for (const s of shards) {
    if (!s.taken && dist(player.x, player.y, s.x, s.y) < 58) {
      s.taken = true; state.shards++; sfx.shard();
      toast(`★ Star shard gathered (${state.shards} / 12)`, 2.6);
    }
  }
}

function updateWorld(dt) {
  for (const n of npcs) {
    if (n.wait > 0) { n.wait -= dt; continue; }
    const dx = n.tx - n.x, dy = n.ty - n.y, d = Math.hypot(dx, dy);
    if (d < 12) {
      n.wait = 1 + Math.random() * 4;
      n.tx = n.homeX + (Math.random() - 0.5) * 460;
      n.ty = n.homeY + (Math.random() - 0.5) * 320;
    } else {
      n.x += dx / d * n.speed * dt; n.y += dy / d * n.speed * dt;
      n.phase += dt * 7;
    }
  }
  for (const a of animals) {
    if (a.wait > 0) { a.wait -= dt; continue; }
    const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy);
    if (d < 16 || isWater(a.tx, a.ty)) {
      a.wait = 2 + Math.random() * 5;
      a.tx = clamp(a.x + (Math.random() - 0.5) * 700, 150, WORLD.w - 300);
      a.ty = clamp(a.y + (Math.random() - 0.5) * 520, 350, WORLD.h - 200);
    } else {
      const sp = a.kind === 'deer' ? 95 : 46;
      a.x += dx / d * sp * dt; a.y += dy / d * sp * dt; a.phase += dt * 8;
    }
  }
  for (const b of birds) {
    b.x += b.vx * dt; b.y += Math.sin(env.now * 0.7 + b.phase) * 14 * dt;
    if (b.x > WORLD.w + 80) { b.x = -80; b.y = Math.random() * WORLD.h; }
  }
  // region banners
  for (const r of REGIONS) {
    if (dist(player.x, player.y, r.x, r.y) < r.r) {
      if (env.region !== r.name) {
        env.region = r.name;
        if (env.mode === 'play' && !state.visited.has(r.name)) banner(r.name);
        state.visited.add(r.name);
      }
      break;
    }
  }
  // weather fronts roll through
  env.weatherTimer -= dt;
  if (env.weatherTimer <= 0) {
    env.weatherTimer = 45 + Math.random() * 60;
    env.rainTarget = env.rainTarget > 0 ? 0 : (Math.random() < 0.4 ? 0.85 : 0);
    if (env.rainTarget > 0 && env.mode === 'play') toast('🌧 Rain is coming over the vale…', 2.6);
  }
  env.rain = lerp(env.rain, env.rainTarget, clamp(dt * 0.25, 0, 1));
}

function handleClick() {
  if (!mouse.clicked) return;
  const { x, y } = mouse.clicked; mouse.clicked = null;
  if (env.mode === 'title') {
    if (x >= PLAY_BUTTON.x && x <= PLAY_BUTTON.x + PLAY_BUTTON.w &&
        y >= PLAY_BUTTON.y && y <= PLAY_BUTTON.y + PLAY_BUTTON.h) startGame();
    return;
  }
  if (env.mode === 'play' && !env.showMap) {
    env.waypoint = {
      x: clamp(env.camX + (x - W / 2) / env.zoom, 60, WORLD.w - 60),
      y: clamp(env.camY + (y - H / 2) / env.zoom, 60, WORLD.h - 60),
    };
  }
}
function startGame() {
  env.mode = 'play'; state.startedAt = env.now; sfx.start();
  banner('Ember Harbor');
  toast('🧭 Follow the golden light north to Willowmere Village', 4.5);
}

// ---- screenshot presets: ?shot=cover|village|map|night frames the world for the dossier ----
function applyShotPreset() {
  const shot = new URLSearchParams(location.search).get('shot');
  if (!shot) return;
  const put = (x, y, opts = {}) => {
    player.x = x; player.y = y; env.camX = x; env.camY = y;
    Object.assign(env, opts);
  };
  if (shot === 'cover') { // title over the harbor at golden hour
    put(2620, 1620, { mode: 'title', timeOfDay: 0.38, zoom: 0.86, frozenCam: true, frozenPlayer: true });
    player.angle = -0.7;
  } else if (shot === 'village') { // riding into Willowmere, quest + route on show
    put(1560, 2320, { mode: 'play', timeOfDay: 0.30, zoom: 0.95, frozenPlayer: true, frozenCam: true });
    player.riding = true; player.angle = -1.1; player.speed = 300; player.walkPhase = 2.2;
    horse.x = player.x; horse.y = player.y;
    state.quest = 1; state.shards = 3; state.rode = true;
    env.waypoint = { x: 2050, y: 2350 };
    banner('Willowmere Village'); env.banner.since = env.now - 1;
  } else if (shot === 'map') { // the whole vale on the map
    put(2850, 1450, { mode: 'play', timeOfDay: 0.34, zoom: 0.95, showMap: true, frozenPlayer: true, frozenCam: true });
    state.quest = 3; state.shards = 7; state.beaconsLit = 1; beacons[0].lit = true;
  } else if (shot === 'night') { // lighting the Suncrest beacon under stars
    put(4240, 2620, { mode: 'play', timeOfDay: 0.86, zoom: 0.95, frozenPlayer: true, frozenCam: true });
    env.camX = 4470; env.camY = 2580;
    player.angle = -0.9;
    state.quest = 3; state.shards = 9; state.beaconsLit = 2;
    beacons[0].lit = true; beacons[1].lit = true;
    env.prompt = 'Press F to light the Suncrest Beacon 🔥';
    banner('Suncrest Lighthouse'); env.banner.since = env.now - 1;
  }
}
applyShotPreset();

let last = performance.now();
function frame(tms) {
  const dt = clamp((tms - last) / 1000, 0, 0.05); last = tms;
  env.now += dt;
  if (env.mode !== 'title') env.timeOfDay = (env.timeOfDay + dt / DAY_LENGTH) % 1;
  handleClick();
  if (pressed.has('enter') && env.mode === 'title') startGame();
  if (pressed.has('m') && env.mode === 'play') env.showMap = !env.showMap;
  if (pressed.has('r') && env.mode === 'win') location.reload();
  if (pressed.has(' ') && env.mode === 'play' && player.jump === 0) player.jump = 46;
  if (mouse.wheel) { env.zoom = clamp(env.zoom * (mouse.wheel > 0 ? 0.9 : 1.11), 0.45, 1.6); mouse.wheel = 0; }

  if (env.mode === 'play' && !env.showMap && !env.frozenPlayer) { tryMove(dt); interact(); checkQuests(); }
  updateWorld(dt);

  // camera: look ahead of travel, ease toward the traveller (title: slow drift over the harbor)
  const lookX = player.x + player.vx * 0.55, lookY = player.y + player.vy * 0.55 - 40;
  const ease = env.mode === 'title' ? 0.4 : 3.2;
  env.camX = env.frozenCam ? env.camX : lerp(env.camX, env.mode === 'title' ? 1500 + Math.sin(env.now * 0.07) * 260 : lookX, clamp(dt * ease, 0, 1));
  env.camY = env.frozenCam ? env.camY : lerp(env.camY, env.mode === 'title' ? 2900 : lookY, clamp(dt * ease, 0, 1));
  env.camX = clamp(env.camX, W / env.zoom / 2 - 300, WORLD.w - W / env.zoom / 2 + 300);
  env.camY = clamp(env.camY, H / env.zoom / 2 - 300, WORLD.h - H / env.zoom / 2 + 300);

  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawScene(g, W, H, env);
  if (env.mode === 'title') drawTitle(g, W, H, env.now);
  else {
    drawHud(g, W, H, env);
    if (env.mode === 'win') drawWin(g, W, H, state.finishedAt - state.startedAt);
  }
  pressed.clear();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
export { questTarget };
