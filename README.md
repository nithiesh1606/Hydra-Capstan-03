# Confluent-Canal Capstan

A responsive 2D HTML5 Canvas main screen for a dark aquatic stealth game.

The canvas renders a braided-delta aqueduct environment with visible water lanes,
stone banks, canal gates, a game title, and subtle animated water effects.

The main menu includes Level 1 play, level selection, instructions, and a sound
on/off control. Level 1 includes a canvas-drawn canal operator with smooth
WASD/arrow-key movement, screen-boundary handling, and bank/gate collision.

The Level 1 environment contains four connected aqueduct channels, animated
water, canal posts and boundaries, wooden crossings, stone structures, reeds,
and lily pads. Platforms and stone structures add physical collision obstacles.

Level 1 also includes a heavy cargo barge with a defined starting point and
destination. The barge remains stationary until the operator reaches the
capstan and presses E or Enter.

The capstan has six ratchet stages. Move near it and press E, Enter, or click
the mechanism to rotate it, tighten the anchor chains, and advance the barge
one stage toward its destination.

The anchor system uses individual visible chain links that remain attached to
both capstan and barge anchor points. Chain sag and tension feedback update
with every ratchet stage.

Level 1 includes calm horizontal and gentle diagonal current zones. Animated
direction arrows show current flow, and predicted barge drift is capped to keep
movement realistic and controllable.

Level 1 includes multiple angled bumper walls for indirect barge navigation.
Barge impacts use wall-angle reflection, collision sparks, and position
correction to prevent the barge from passing through barriers.

The Level 1 route intentionally bends away from the gate and uses staged
ratchet targets. Rebounds are counted as successful direction changes and show
a clear on-screen confirmation.

Silted floodgate locks mark dangerous lock zones in Level 1. Animated amber
warnings identify each hazard. Barge contact triggers an immediate losing
state with retry and main-menu controls.

Controls support smooth WASD/arrow movement, E, Space, or Enter for
non-repeatable capstan interaction, mouse clicks on the capstan and menus,
and ESC to pause/resume. Pausing stops movement and freezes the level timer.

Level 1 includes a clean aquatic-style gameplay HUD showing level, player
state, barge position and progress, capstan state, chain tension, current
direction, elapsed timer, and objective completion.

## Level 1: Calm Aqueduct Training

Haul one heavy barge through weak shifting currents to the marked destination.
Begin with an on-screen capstan tutorial, then use E, Space, mouse, or Enter
while near the mechanism. Use the marked angled bumpers to turn the barge
without excessive difficulty.

Level 1 completion is reached at the sixth ratchet stage. The destination
shows a success animation and the completion panel provides Next Level,
Restart Level, and Main Menu controls.

## Level 2: Split Canal Challenge

Level 2 uses a visually distinct split-lane aqueduct with two barge targets,
five angled bumper walls, stronger horizontal and crossflow currents, and
three silted floodgate hazards. Eight ratchet stages guide the barge through
the upper and lower lanes to both targets.

Level 2 also provides two independent barges, each with its own chain,
destination, ratchet progress, and completion state. Press 1 or 2, or click
a barge, to select it. Completing one barge leaves it secured while the other
can continue toward its target.

Level 2 now includes eight angled bumper walls across two planned rebound
routes. Strong upper and lower crosscurrents require staged planning, and
numbered checkpoints show the multi-collision path. A short rebound-chain
indicator gives visual timing feedback without extra movement penalties.

Level 2 now tracks each barge independently from 0% to 100%. The Level 2
completion screen appears only after both targets are secured, and includes
total completion time, Restart Level, and Main Menu actions.

Victory and failure states are centralized. Level 1 wins when its barge reaches
the destination; Level 2 wins when both barges are secured. Floodgate collisions
and Level 2 countdown expiry open a game-over screen. End-state panels provide
Restart, Level Select, Next Level when available, and Main Menu navigation.

Level 2 also includes moving floodgate locks with timed safe passages and
closing warnings. A 90-second countdown and stronger current pulses require
careful capstan timing. Closed-lock impacts add a five-second penalty instead
of immediately ending the level.

Repeated dangerous Level 2 lock impacts are treated as critical lock
failures after the initial penalty collision. Victory, timer expiry, lock
collision, restart, level selection, and main menu transitions are included
and tested in-browser.

The game includes synthesized sound effects for capstan ratchets, chain
movement, ambient water, bumper impacts, barge arrivals, victory, and failure.
A menu sound toggle controls both cues and ambient water. Canvas splash,
bumper sparks, chain motion, floodgate pulses, and victory particle effects
provide matching visual feedback.

## Run locally

Open `index.html` in a browser, or serve the project with a local static server:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

This is the initial project scaffold. Gameplay is not implemented yet.
