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
