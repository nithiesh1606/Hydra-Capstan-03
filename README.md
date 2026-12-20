# Confluent-Canal Capstan

A complete responsive 2D HTML5 Canvas stealth and puzzle game set in a braided
delta aqueduct. The project has no runtime dependencies and launches directly
from `index.html`.

## Play

Open `index.html` in a modern browser. The game can also be served locally:

```bash
python -m http.server 8000
```

Visit `http://localhost:8000`.

## Controls

| Control | Action |
| --- | --- |
| `WASD` or arrow keys | Move the canal operator |
| `Shift` | Move cautiously |
| `E`, `Space`, or `Enter` | Activate the nearby capstan |
| Mouse click on capstan | Activate the nearby capstan |
| Mouse click on barge | Select a barge in Level 2 |
| `1` or `2` | Select a Level 2 barge |
| `Escape` | Pause or resume |
| Menu buttons | Navigate, restart, select levels, and toggle sound |

## Level 1: Calm Aqueduct Training

Move the operator to the capstan, activate it repeatedly, and use the angled
bumper walls to rebound the heavy barge toward the marked destination. Avoid
silted floodgate locks. Completing the level unlocks Level 2.

## Level 2: Split Canal Challenge

Secure both barges by selecting Barge A or Barge B and guiding each one through
the split-lane rebound routes. Strong currents, moving floodgates, a 90-second
countdown, and dangerous lock penalties increase the difficulty.

The HUD tracks player state, barge position, target progress, tension, current,
timer, and objective completion.

## Features

- Responsive HTML5 Canvas presentation
- Braided aqueducts, lanes, platforms, gates, and animated water
- Smooth player movement and collision boundaries
- Ratchet capstan mechanism with anchor chains
- Angled bumper reflection, weak/strong currents, and floodgate timing
- Two distinct playable levels
- Victory, game-over, pause, retry, level-selection, and menu states
- Synthesized sound effects and a sound on/off toggle

The project uses only `index.html`, `style.css`, and `script.js`.

## Run locally

Open `index.html` in a browser, or serve the project with a local static server:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

This is the initial project scaffold. Gameplay is not implemented yet.
