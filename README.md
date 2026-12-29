# Wave Rider

A fast-paced 2D arcade surfing game built with **HTML5 Canvas**, **CSS3**, and **modular Vanilla JavaScript**—no external frameworks or build tools required.

## Features
- **3 Progressive Ocean Levels** with `localStorage` unlock & high-score persistence:
  - **Level 1 — Coastal Training**: Gentle, predictable waves, basic obstacles (`rock`, `debris`), 10 markers, and a generous 95s timer.
  - **Level 2 — Cloudy Reef**: Faster swells, moving drones, barriers, dangerous wave zones, 15 markers, and 2 required environmental switches.
  - **Level 3 — Stormy Sunset Finale**: Giant unpredictable waves, intense final-stretch surge, 20 markers, 3 required switches, and a Victory screen.
- **Dynamic Wave Physics**: Three layered ocean waves with independent speeds/heights, wave momentum (downslope acceleration & upslope deceleration), crest launches, whitecap foam, and water splashes.
- **0–100 Balance & Energy Systems**: Real-time balance meter with surfer leaning, wipeout/recovery animations, and energy management with safe-zone regeneration.
- **Interactive Environmental Switches**: **Calm Wave**, **Speed Boost**, and **Marker Spawn** beacons with cooldowns and active HUD timers.
- **Power-ups & Combos**: Balance Protection (`balanceShield`), Energy Refill (`energyCell`), Boost Rings, Near-Miss bonuses, Balanced Streaks, High-Wave bonuses, and 360° air flips.
- **Procedural Web Audio Engine**: Ocean surf ambience, arcade synthwave music, and dynamic SFX with mute and master volume controls.
- **Responsive Desktop & Mobile**: DPR-aware `1280×720` logical canvas scaling, keyboard/mouse controls, and on-screen touch controls.

## Controls
| Input | Action |
| --- | --- |
| `↑` / `W` or Left Click | Jump & Launch off wave crests |
| `↓` / `S` or Right Click | Dive & Downslope Slam Boost |
| `←` `→` or `A` `D` | Surf Forward/Back, Counter-Lean & Air Flip |
| `Space` | Balance Recovery (`-12` Energy) |
| `Shift` / `E` | Spend Energy for Speed Boost |
| `P` / `Esc` | Pause / Resume |
| `R` | Quick Restart Level |
| `M` | Mute / Unmute Audio |

## Technologies
- **HTML5 Canvas** (2D rendering, DPR scaling, `requestAnimationFrame` loop)
- **CSS3** (responsive layout, glassmorphic HUD, keyframe animations)
- **Modular JavaScript** (`js/constants.js`, `js/audio.js`, `js/wave.js`, `js/particles.js`, `js/entities.js`, `js/player.js`, `js/renderer.js`, `game.js`)
- **Web Audio API** (procedural ambience, music, and SFX)
- **Web Storage API** (`localStorage` for high scores, level unlocks, and settings)

## Setup & Running Locally
1. Clone or download the repository.
2. Open `index.html` directly in any modern web browser (Chrome, Edge, Firefox, Safari)—or serve the folder with any static server (e.g., `npx serve .`).
3. Click **PLAY GAME** or **LEVEL SELECTION** to start riding!
