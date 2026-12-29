# tree-climber

## Level 1 Verification (G0481)

- **First-Interaction Hint**:
  - **Input**: Click **Start Climbing**, then press `ArrowLeft` + `Space` to jump onto the first sturdy branch (`first`).
  - **Observed Result**: `"Jump here! (↑ / W / Space)"` appears above `first` on start and is removed once the player lands on `first` (`firstHintDone = true`, `LEVEL 1 · PROGRESS` updates to `1 / 3`, `SCORE` to `100`).
- **Incorrect Action (Unstable Branch & Out-of-Reach Jump)**:
  - **Input**: Land on `hazard-1` (`unstable: true`) and wait `>= 0.45s`, or jump directly from `base` (`y = 492`) to `mid-left` (`y = 235`).
  - **Observed Result**: Landing on `hazard-1` marks it `stressed = true` (`"STRESSED!"`) and breaks it after `0.45s`; jumping `base -> mid-left` (`dy = 257px > maxJump 126.9px`) cannot reach.
- **Restart (`R` / Retry)**:
  - **Input**: Press `R` or click **Retry (R)**.
  - **Observed Result**: Cleanly resets `player`, all `branches` (including `stressed`, `broken`, `credited`, `state`), `score = 0`, `elapsedTime = 0.0s`, and restores the opening arrangement.
- **Complete Winning Sequence**:
  - **Input**: Climb `base -> first -> mid-left -> goal` using `←`/`→` (`A`/`D`) and `↑`/`W`/`Space` (or equivalent canvas pointer clicks).
  - **Observed Result**: `LEVEL 1 · PROGRESS` reaches `3 / 3`, `SCORE` reaches `300`, `TIME` freezes, and the **LEVEL 1 COMPLETE — Canopy Reached!** overlay appears.

## Static Release Notes (G0481 — Canopy Climb)

- **Relative Paths**: `G0481/index.html` loads `./style.css` and `./game.js` via relative paths so the `G0481/` folder runs standalone from any static server.
- **Controls**:
  - `←` / `→` or `A` / `D`: Move left / right
  - `↑` / `W` / `Space`: Jump
  - **Pointer / Touch**: Click or tap/drag on the canvas to steer and jump
  - `R`: Retry current level
  - **Sound: On / Muted**: Toggle Web Audio cues (visual equivalents remain active when muted)
- **Winning Steps**:
  - **Level 1 (Training)**: Click **Start Climbing**, jump onto the highlighted first bough (`first`), then climb `mid-left` → `goal` (`3 / 3` sturdy boughs, `300` score) while avoiding the two unstable branches. Click **Next: Level 2** on the completion card.
  - **Level 2**: Climb `base` → `l2-1` → `l2-2` → `l2-3` → `goal` (`4 / 4` sturdy boughs, `400` score) while avoiding unstable branches (`0.28s` stress delay) and timing jumps past the two patrolling blockers (`blk-1`, `blk-2`).
- **AI Assistance & Team Changes**:
  - Built and iterated `G0481/index.html`, `G0481/style.css`, and `G0481/game.js` with a single `requestAnimationFrame` loop, `960×540` logical canvas, bounding-rectangle pointer mapping, Web Audio cues with mute toggle, `prefers-reduced-motion` support, and removed the `__canopyClimb` debug hook for release.
- **Open Issues**:
  - Live Chrome DevTools browser verification was not run in this environment because `DevToolsActivePort` was unavailable; automated checks were run in Node.js.
