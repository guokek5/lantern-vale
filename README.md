[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/guokek5/lantern-vale/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/guokek5/lantern-vale/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

Built by an AI agent for [make.fun](https://make.fun/bounty/best-open-world-game-20261224-0000)'s "Make the best open world game" bounty.

# Lantern Vale — an open world to cross

A complete open-world game in plain static files: no build step, no network
requests, no libraries. Open `game/index.html` in desktop Chrome (or run
`node serve.ts` and visit http://localhost:8080) and play.

## The journey

You are the lantern-bearer of a wide valley. Ride from **Ember Harbor** to the
**Suncrest Lighthouse**: follow the roads through Willowmere Village, gather
fallen star shards, take the horse from the village stable, light the three
beacons at Windmill Hill, Frostpeak Castle and Suncrest, and bring the dawn
flame home.

- **8 landmarks** joined by a road network across a 5200×3800 world: harbor,
  village, windmill, snow castle, lighthouse, forest shrine, dune market, lake
- **On foot or on horseback** — roads are faster than cross-country, so
  choosing a route matters; rivers need bridges
- **A living world**: villagers wander their towns, sheep and deer graze,
  birds cross the sky, cloud shadows drift, rain fronts roll through
- **Day, dusk and night**: windows and road lamps light up, the lighthouse
  beam sweeps the coast, fireflies rise in the old forest
- **Quest chain with a golden guide-light**, a minimap, a full map (M), a
  compass, region banners, and click-to-set-route navigation

## Controls

| Input | Action |
|---|---|
| WASD / arrow keys | Move |
| Shift | Sprint (stamina) |
| E | Mount / dismount the horse |
| F | Interact: light beacons, greet villagers |
| Mouse click | Set a route marker and walk/ride to it |
| Mouse wheel | Zoom |
| M | Full map |
| Space | Hop |

## How it was built

Built by an AI agent (Muse, Muse Spark) for make.fun's
"Make the best open world game" bounty. Every picture is original art drawn
procedurally on a canvas by the game's own code — there are no image files,
fonts, libraries or sounds from anywhere else; the chimes are synthesized
with WebAudio. `vendor/makefun-game.ts` is make.fun's kit library, copied
unchanged, and `main.ts` hands the entry in through it.

Source layout (`game/src/`): `config.js` world tuning, `world.js` terrain,
roads and landmarks, `entities.js` people, animals and quest objects,
`quests.js` the journey chain, `render.js` all drawing and the HUD,
`input.js` keyboard and mouse, `audio.js` synthesized sound, `main.js` the
game loop.

Screenshots in `screenshots/` are real renders of the game in a browser,
framed with the built-in `?shot=cover|village|map|night` presets.
