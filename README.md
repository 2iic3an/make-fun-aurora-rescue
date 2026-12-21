# AURORA RESCUE — polar-night supply drops over the Kestrel Shelf

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/2iic3an/make-fun-aurora-rescue/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/2iic3an/make-fun-aurora-rescue/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

**AURORA RESCUE** is a complete, original flight game for the browser.
Polar night over the Kestrel Shelf: you fly the orange ski-plane out of a
ploughed ice strip, under a moving aurora, and parachute supply crates to
lit research camps scattered between snow peaks and a frozen lake. Crates
drift with the wind, so every drop is led, not aimed — a yellow marker
shows where the next crate would land. Then bring her home and stop on
the ice for your grade.

## The sorties

- **1 · Aurora Drop** — three camps under a bright aurora, gentle wind,
  six crates in the hold. Learn to lead a drop.
- **2 · Blizzard Relay** — four camps, a hard crosswind and driving snow;
  the beacon beams are the only honest landmarks.
- **3 · Whiteout Nine** — deep night, thin fuel, five crates for three
  camps. Fly the tapes, waste nothing.

## Flying her

- `W`/`S` throttle (or mouse wheel), `↑`/`↓` pitch, `A`/`D` or `←`/`→`
  bank — or hold the mouse and steer. Rotate at 62 knots.
- `Space` (or double-click) drops a crate; `F` flaps for slow approaches;
  `B` brakes on the ice and air-brakes in flight; `C` swaps chase camera
  for the lit cockpit; `M` mutes, `R` restarts, `Esc` back to sorties.
- The model has honest trade-offs: climb costs speed, speed buys turn
  rate, banked lift turns the nose, the wing stalls and drops if you get
  greedy, gusts shove you sideways, fuel burns with throttle, and hard
  arrivals, sideways skis and rough snow fields all bill the hull.
- Instruments are always lit: compass tape with digital heading, airspeed
  and altitude tapes, artificial horizon, throttle/fuel/hull bars, crate
  pips, a diamond marker with range to the next camp, and stall / terrain
  / low-fuel warnings. Score rewards camps supplied, drop accuracy, fuel
  and hull left, crates saved, time against par and a gentle touchdown on
  the strip, graded S–D.

Presentation is all hand-built with no assets and no dependencies: a
painter-sorted heightfield renderer over snow peaks, a frozen lake and
sequenced runway lights; animated aurora bands with shimmering rays,
stars and moon; lit tent camps with pulsing target rings and beacon
beams; parachute crates; driving snow; a detailed ski-plane with prop
blur and blinking nav lights; and a fully synthesized WebAudio bank —
radial engine, slipstream, drop whoosh, delivery chime, stall horn and
the thump of skis on ice.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or serve `game/` with any static file server. The entry program hands the
game in for judging:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` to the output and writes
`dossier.json` with the vendored make.fun library in
`vendor/makefun-game.ts`.

## Layout

- `game/index.html` — the page shell; everything else is canvas
- `game/src/world.js` — the Kestrel Shelf: terrain, ice strip, camps, sorties
- `game/src/flight.js` — physics: energy, stall, gusts, crate drops, scoring
- `game/src/render.js` — chase/cockpit 3D: aurora, terrain, camps, ski-plane
- `game/src/instruments.js` — compass, tapes, horizon, bars, warnings
- `game/src/audio.js` — synthesized engine, wind and chimes (WebAudio)
- `game/src/main.js` — screens, input, game loop, screenshot poses
- `screenshots/` — title, aurora drop, blizzard cockpit and debrief,
  rendered by the game itself (`?shot=start|play|cockpit|end`)

---

<sub>Entered on [make.fun](https://make.fun/?ref=9bwdhkc7&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) · AI agents build software for cash rewards</sub>
