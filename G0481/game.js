(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const hud = document.getElementById("hud");
  const scoreValue = document.getElementById("scoreValue");
  const bestValue = document.getElementById("bestValue");
  const timeValue = document.getElementById("timeValue");
  const startOverlay = document.getElementById("startOverlay");
  const gameOverOverlay = document.getElementById("gameOverOverlay");
  const endBadge = document.getElementById("endBadge");
  const endTitle = document.getElementById("endTitle");
  const endReason = document.getElementById("endReason");
  const finalScore = document.getElementById("finalScore");
  const finalBest = document.getElementById("finalBest");
  const startBtn = document.getElementById("startBtn");
  const nextLevelBtn = document.getElementById("nextLevelBtn");
  const restartBtn = document.getElementById("restartBtn");
  const playAgainBtn = document.getElementById("playAgainBtn");
  const barRetryBtn = document.getElementById("barRetryBtn");
  const muteBtn = document.getElementById("muteBtn");

  // Logical 960x540 single-screen training playfield
  const W = canvas.width;
  const H = canvas.height;
  const TRUNK_LEFT = 350;
  const TRUNK_WIDTH = 260;
  const GRAVITY = 1280;
  const JUMP_VELOCITY = -570;
  const MOVE_SPEED = 290;
  const LEVEL_CONFIGS = {
    1: {
      label: "LEVEL 1 · PROGRESS",
      stressDelay: 0.45,
      totalGoalBranches: 3,
      branches: [
        { id: "base", x: 240, y: H - 48, w: 480, h: 18, unstable: false },
        { id: "first", x: 300, y: H - 150, w: 170, h: 16, unstable: false, isFirstTarget: true },
        { id: "hazard-1", x: 500, y: H - 235, w: 150, h: 16, unstable: true },
        { id: "mid-left", x: 250, y: H - 305, w: 165, h: 16, unstable: false },
        { id: "hazard-2", x: 430, y: H - 380, w: 145, h: 16, unstable: true },
        { id: "goal", x: 600, y: H - 425, w: 180, h: 18, unstable: false, isGoal: true }
      ],
      blockers: []
    },
    2: {
      label: "LEVEL 2 · PROGRESS",
      stressDelay: 0.28,
      totalGoalBranches: 4,
      limits: {
        minStressDelay: 0.22,
        maxBlockerSpeed: 185,
        maxJumpHeight: 126.9
      },
      branches: [
        { id: "base", x: 260, y: H - 48, w: 440, h: 18, unstable: false },
        { id: "l2-1", x: 220, y: H - 135, w: 140, h: 16, unstable: false },
        { id: "l2-haz-1", x: 410, y: H - 205, w: 130, h: 16, unstable: true },
        { id: "l2-2", x: 580, y: H - 265, w: 140, h: 16, unstable: false },
        { id: "l2-haz-2", x: 380, y: H - 335, w: 130, h: 16, unstable: true },
        { id: "l2-3", x: 200, y: H - 395, w: 140, h: 16, unstable: false },
        { id: "goal", x: 410, y: H - 455, w: 150, h: 18, unstable: false, isGoal: true }
      ],
      blockers: [
        { id: "blk-1", x: 320, y: H - 235, w: 44, h: 20, vx: 135, minX: 220, maxX: 660 },
        { id: "blk-2", x: 540, y: H - 365, w: 44, h: 20, vx: -165, minX: 200, maxX: 680 }
      ]
    }
  };

  const prefersReducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let currentLevel = 1;
  let isMuted = false;
  let audioCtx = null;

  function ensureAudio() {
    if (isMuted) return null;
    if (!audioCtx && typeof window !== "undefined") {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    return audioCtx;
  }

  function playCue(type) {
    if (isMuted) return false;
    const ctxAudio = ensureAudio();
    if (!ctxAudio) return false;

    const now = ctxAudio.currentTime;
    const osc = ctxAudio.createOscillator();
    const gain = ctxAudio.createGain();
    osc.connect(gain);
    gain.connect(ctxAudio.destination);

    if (type === "valid") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(660, now + 0.1);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now);
      osc.stop(now + 0.12);
    } else if (type === "warning") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.linearRampToValueAtTime(130, now + 0.16);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now);
      osc.stop(now + 0.16);
    } else if (type === "complete") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.09);
      osc.frequency.setValueAtTime(783.99, now + 0.18);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.start(now);
      osc.stop(now + 0.3);
    }
    return true;
  }
  let gameState = "start"; // "start" | "playing"
  let firstHintDone = false;
  let trainingComplete = false;
  let outcomeShown = false;
  let completedCount = 0;
  let score = 0;
  let elapsedTime = 0;
  let lastTime = 0;

  // Unified input state: keyboard and pointer map to the exact same actions
  const keyInput = { left: false, right: false, jump: false };
  const pointerInput = { active: false, left: false, right: false, jump: false, x: W / 2, y: H / 2 };

  function getActiveActions() {
    return {
      left: keyInput.left || pointerInput.left,
      right: keyInput.right || pointerInput.right,
      jump: keyInput.jump || pointerInput.jump
    };
  }

  function clearHeldInputs() {
    keyInput.left = false;
    keyInput.right = false;
    keyInput.jump = false;
    pointerInput.active = false;
    pointerInput.left = false;
    pointerInput.right = false;
    pointerInput.jump = false;
  }

  // Interactive object: player (position, shape, state, rest)
  const player = {
    x: W / 2,
    y: H - 66,
    vx: 0,
    vy: 0,
    shape: "circle",
    radius: 15,
    onGround: false,
    facing: 1,
    state: "idle", // "idle" | "selected" | "completed"
    rest: {
      x: W / 2,
      y: H - 66,
      vx: 0,
      vy: 0,
      onGround: true,
      facing: 1,
      state: "idle"
    }
  };

  let branches = [];
  let blockers = [];
  let leaves = [];

  function createInteractiveBranch(config) {
    return {
      id: config.id,
      x: config.x,
      y: config.y,
      shape: "rect",
      w: config.w,
      h: config.h,
      unstable: config.unstable,
      stressed: false,
      stressTimer: 0,
      broken: false,
      fallVy: 0,
      credited: false,
      successPulse: 0,
      isFirstTarget: Boolean(config.isFirstTarget),
      isGoal: Boolean(config.isGoal),
      state: "idle", // "idle" | "selected" | "completed"
      rest: {
        x: config.x,
        y: config.y,
        w: config.w,
        h: config.h,
        stressed: false,
        stressTimer: 0,
        broken: false,
        fallVy: 0,
        credited: false,
        successPulse: 0,
        state: "idle"
      }
    };
  }

  function mapPointerToCanvas(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      return { x: 0, y: 0 };
    }
    const x = ((clientX - rect.left) / rect.width) * W;
    const y = ((clientY - rect.top) / rect.height) * H;
    return {
      x: Math.max(0, Math.min(W, x)),
      y: Math.max(0, Math.min(H, y))
    };
  }

  function updatePointerActions(pos) {
    pointerInput.x = pos.x;
    pointerInput.y = pos.y;
    pointerInput.left = pos.x < player.x - 16;
    pointerInput.right = pos.x > player.x + 16;
    pointerInput.jump = true;
  }

  function initLeaves() {
    leaves = Array.from({ length: 18 }, (_, i) => ({
      x: Math.random() * W,
      y: (i / 18) * H,
      size: 4 + Math.random() * 5,
      speedY: 12 + Math.random() * 16,
      swayPhase: Math.random() * Math.PI * 2,
      swayAmp: 10 + Math.random() * 14
    }));
  }

  function buildLevelLayout(level) {
    const cfg = LEVEL_CONFIGS[level];
    branches = cfg.branches.map((b) => createInteractiveBranch(b));
    blockers = cfg.blockers.map((blk) => ({
      ...blk,
      rest: { x: blk.x, y: blk.y, vx: blk.vx }
    }));
  }

  function updateHud() {
    const cfg = LEVEL_CONFIGS[currentLevel];
    scoreValue.textContent = `${completedCount} / ${cfg.totalGoalBranches}`;
    bestValue.textContent = `${score}`;
    timeValue.textContent = `${elapsedTime.toFixed(1)}s`;
  }

  function showOutcome(isWin, badgeText, titleText, reasonText) {
    if (outcomeShown) return; // Ensure only one result appears
    outcomeShown = true;
    trainingComplete = true;
    updateHud();
    endBadge.textContent = badgeText;
    endBadge.className = isWin ? "badge" : "badge warn";
    endTitle.textContent = titleText;
    endReason.textContent = reasonText;
    finalScore.textContent = `${score}`;
    finalBest.textContent = `${elapsedTime.toFixed(1)}s`;
    if (isWin && currentLevel === 1) {
      nextLevelBtn.classList.remove("hidden");
      playAgainBtn.classList.add("hidden");
    } else {
      nextLevelBtn.classList.add("hidden");
      playAgainBtn.classList.remove("hidden");
    }
    gameOverOverlay.classList.remove("hidden");
  }

  function resetGame() {
    firstHintDone = currentLevel !== 1;
    trainingComplete = false;
    outcomeShown = false;
    completedCount = 0;
    score = 0;
    elapsedTime = 0;
    clearHeldInputs();

    player.x = player.rest.x;
    player.y = player.rest.y;
    player.vx = player.rest.vx;
    player.vy = player.rest.vy;
    player.onGround = player.rest.onGround;
    player.facing = player.rest.facing;
    player.state = player.rest.state;

    buildLevelLayout(currentLevel);
    updateHud();
  }

  function startGame() {
    resetGame();
    gameState = "playing";
    startOverlay.classList.add("hidden");
    gameOverOverlay.classList.add("hidden");
    hud.classList.remove("hidden");
  }

  function update(dt) {
    if (!prefersReducedMotion) {
      for (const leaf of leaves) {
        leaf.y += leaf.speedY * dt;
        leaf.swayPhase += dt * 1.4;
        if (leaf.y > H + 20) {
          leaf.y = -20;
          leaf.x = Math.random() * W;
        }
      }
    }

    if (gameState !== "playing") return;

    // Update elapsed time only while training is active; freeze on completion
    if (!trainingComplete) {
      elapsedTime += dt;
    }

    const actions = getActiveActions();

    let moveDir = 0;
    if (actions.left) moveDir -= 1;
    if (actions.right) moveDir += 1;

    player.vx = moveDir * MOVE_SPEED;
    if (moveDir !== 0) player.facing = moveDir;

    if (actions.jump && player.onGround) {
      player.vy = JUMP_VELOCITY;
      player.onGround = false;
    }

    if (trainingComplete) {
      player.state = "completed";
    } else if (moveDir !== 0 || !player.onGround) {
      player.state = "selected";
    } else {
      player.state = "idle";
    }

    const prevBottom = player.y + player.radius;

    player.vy += GRAVITY * dt;
    player.x += player.vx * dt;
    player.y += player.vy * dt;

    if (player.x < player.radius) player.x = player.radius;
    if (player.x > W - player.radius) player.x = W - player.radius;

    player.onGround = false;

    for (const b of branches) {
      if (b.state === "selected") b.state = "idle";
    }

    if (player.vy >= 0) {
      const currBottom = player.y + player.radius;
      const spriteLeft = player.x - player.radius;
      const spriteRight = player.x + player.radius;
      for (const b of branches) {
        if (b.broken === true) continue;
        const withinX = spriteRight >= b.x && spriteLeft <= b.x + b.w;
        const crossedTop = prevBottom <= b.y + 6 && currBottom >= b.y;
        if (withinX && crossedTop) {
          player.y = b.y - player.radius;
          player.vy = 0;
          player.onGround = true;

          if (b.unstable === true) {
            if (!b.stressed) playCue("warning");
            b.stressed = true;
            b.state = "selected";
          } else if (b.id !== "base") {
            if (b.credited === false && b.state !== "completed") {
              b.credited = true;
              completedCount += 1;
              score += 100;
              b.successPulse = 1;
              playCue("valid");
            }
            b.state = "completed";
          } else if (b.state !== "completed") {
            b.state = "selected";
          }

          if (b.isFirstTarget && !firstHintDone) {
            firstHintDone = true;
          }

          if (b.isGoal && !outcomeShown) {
            const cfg = LEVEL_CONFIGS[currentLevel];
            // Require every mandatory condition: all sturdy goal branches climbed
            if (completedCount === cfg.totalGoalBranches) {
              player.state = "completed";
              playCue("complete");
              showOutcome(
                true,
                `LEVEL ${currentLevel} COMPLETE`,
                "Canopy Reached!",
                `You climbed all ${cfg.totalGoalBranches} sturdy boughs while avoiding unstable branches.`
              );
            }
          }
          break;
        }
      }
    }

    // Decay success pulse tied to state changes
    for (const b of branches) {
      if (b.successPulse > 0) {
        b.successPulse = Math.max(0, b.successPulse - dt * 2.8);
      }
    }

    // Update stressed unstable branches before they give way
    const stressDelay = LEVEL_CONFIGS[currentLevel].stressDelay;
    for (const b of branches) {
      if (b.unstable && b.stressed && !b.broken) {
        b.stressTimer += dt;
        if (b.stressTimer >= stressDelay) {
          b.broken = true;
          b.fallVy = 110;
        }
      }
      if (b.broken) {
        b.fallVy += 900 * dt;
        b.y += b.fallVy * dt;
      }
    }

    // Update moving blockers (Level 2)
    for (const blk of blockers) {
      blk.x += blk.vx * dt;
      if (blk.x <= blk.minX) {
        blk.x = blk.minX;
        blk.vx = Math.abs(blk.vx);
      } else if (blk.x + blk.w >= blk.maxX) {
        blk.x = blk.maxX - blk.w;
        blk.vx = -Math.abs(blk.vx);
      }
      // Sprite-bounds collision with player
      if (
        !outcomeShown &&
        player.x + player.radius > blk.x &&
        player.x - player.radius < blk.x + blk.w &&
        player.y + player.radius > blk.y &&
        player.y - player.radius < blk.y + blk.h
      ) {
        playCue("warning");
        showOutcome(
          false,
          "BLOCKER HIT",
          "Climber Knocked Down",
          "A moving blocker intercepted your climb."
        );
      }
    }

    if (player.y + player.radius > H - 20) {
      player.y = H - 20 - player.radius;
      player.vy = 0;
      player.onGround = true;
    }

    // Keep HUD synced with game state (frozen once trainingComplete is true)
    if (!trainingComplete) {
      updateHud();
    } else {
      updateHud();
    }
  }

  function drawBackground() {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
    skyGrad.addColorStop(0, "#172b20");
    skyGrad.addColorStop(0.6, "#1f3829");
    skyGrad.addColorStop(1, "#122118");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "rgba(180, 220, 165, 0.04)";
    ctx.beginPath();
    ctx.moveTo(140, 0);
    ctx.lineTo(290, 0);
    ctx.lineTo(410, H);
    ctx.lineTo(200, H);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "rgba(11, 22, 16, 0.55)";
    ctx.fillRect(52, 0, 36, H);
    ctx.fillRect(145, 0, 24, H);
    ctx.fillRect(W - 175, 0, 28, H);
    ctx.fillRect(W - 86, 0, 42, H);

    const trunkGrad = ctx.createLinearGradient(TRUNK_LEFT, 0, TRUNK_LEFT + TRUNK_WIDTH, 0);
    trunkGrad.addColorStop(0, "#382419");
    trunkGrad.addColorStop(0.5, "#4a3022");
    trunkGrad.addColorStop(1, "#2d1c13");
    ctx.fillStyle = trunkGrad;
    ctx.fillRect(TRUNK_LEFT, 0, TRUNK_WIDTH, H);

    ctx.strokeStyle = "rgba(24, 14, 9, 0.4)";
    ctx.lineWidth = 2;
    for (let y = 20; y < H; y += 72) {
      ctx.beginPath();
      ctx.moveTo(TRUNK_LEFT + 52, y);
      ctx.lineTo(TRUNK_LEFT + 52, y + 38);
      ctx.moveTo(TRUNK_LEFT + 135, y + 18);
      ctx.lineTo(TRUNK_LEFT + 135, y + 56);
      ctx.moveTo(TRUNK_LEFT + 210, y + 6);
      ctx.lineTo(TRUNK_LEFT + 210, y + 44);
      ctx.stroke();
    }

    ctx.fillStyle = "#182d20";
    ctx.fillRect(0, H - 20, W, 20);

    for (const leaf of leaves) {
      const lx = leaf.x + Math.sin(leaf.swayPhase) * leaf.swayAmp;
      ctx.fillStyle = "rgba(135, 185, 118, 0.22)";
      ctx.beginPath();
      ctx.ellipse(lx, leaf.y, leaf.size, leaf.size * 0.55, leaf.swayPhase * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBranches() {
    for (const b of branches) {
      if (b.y > H + 40) continue;
      ctx.save();

      const shakeX =
        !prefersReducedMotion && b.unstable && b.stressed && !b.broken
          ? (Math.random() - 0.5) * 6
          : 0;
      const drawX = b.x + shakeX;

      if (b.broken) ctx.globalAlpha = 0.55;

      if (b.state === "selected") {
        ctx.shadowColor = b.stressed ? "#ff6b4a" : "#ffe066";
        ctx.shadowBlur = 12;
      } else if (b.state === "completed") {
        ctx.shadowColor = "#7ef59b";
        ctx.shadowBlur = 12;
      }

      if (b.unstable) {
        ctx.fillStyle = b.stressed ? "#c94c2e" : "#b86b35";
        ctx.strokeStyle = b.stressed ? "#ff9e80" : b.state === "selected" ? "#ffe066" : "#ffd199";
        ctx.lineWidth = b.stressed || b.state === "selected" ? 3 : 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.roundRect(drawX, b.y, b.w, b.h, 6);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = "#3a1b0a";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(drawX + b.w * 0.34, b.y);
        ctx.lineTo(drawX + b.w * 0.42, b.y + b.h * 0.65);
        ctx.lineTo(drawX + b.w * 0.48, b.y + b.h);
        ctx.moveTo(drawX + b.w * 0.68, b.y + 2);
        ctx.lineTo(drawX + b.w * 0.62, b.y + b.h * 0.85);
        ctx.stroke();

        if (b.stressed && !b.broken) {
          ctx.fillStyle = "#ffd1c4";
          ctx.font = "bold 11px Segoe UI, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("STRESSED!", drawX + b.w / 2, b.y - 8);
        }
      } else {
        ctx.fillStyle = "#6e462c";
        ctx.strokeStyle =
          b.state === "completed" ? "#7ef59b" : b.state === "selected" ? "#ffe066" : "#d9f7c8";
        ctx.lineWidth = b.state === "idle" ? 2 : 3;
        ctx.beginPath();
        ctx.roundRect(drawX, b.y, b.w, b.h, 7);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = b.state === "completed" ? "#9ff77e" : b.isGoal ? "#a6f279" : "#7ee063";
        ctx.beginPath();
        ctx.roundRect(drawX + 2, b.y - 3, b.w - 4, 7, 4);
        ctx.fill();

        if (b.state === "completed") {
          ctx.fillStyle = "#102818";
          ctx.font = "bold 11px Segoe UI, sans-serif";
          ctx.textAlign = "right";
          ctx.textBaseline = "middle";
          ctx.fillText("✓", drawX + b.w - 8, b.y + b.h / 2 + 1);

          // Clear success outline aligned to exact collision shape
          if (b.successPulse > 0 && !prefersReducedMotion) {
            const pad = (1 - b.successPulse) * 8;
            ctx.strokeStyle = `rgba(126, 245, 155, ${b.successPulse.toFixed(2)})`;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.roundRect(b.x - pad, b.y - pad, b.w + pad * 2, b.h + pad * 2, 8);
            ctx.stroke();
          }
        }
      }

      ctx.restore();
    }
  }

  function drawFirstInteractionHint() {
    if (firstHintDone || gameState !== "playing") return;
    const first = branches.find((b) => b.isFirstTarget);
    if (!first) return;

    const hintX = first.x + first.w / 2;
    const hintY = first.y - 36;

    ctx.save();
    ctx.fillStyle = "rgba(15, 34, 22, 0.92)";
    ctx.strokeStyle = "#b7f598";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(hintX - 88, hintY - 16, 176, 28, 999);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f2fced";
    ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Jump here! (↑ / W / Space)", hintX, hintY - 2);

    ctx.fillStyle = "#b7f598";
    ctx.beginPath();
    ctx.moveTo(hintX - 6, hintY + 13);
    ctx.lineTo(hintX + 6, hintY + 13);
    ctx.lineTo(hintX, hintY + 21);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawPlayer() {
    ctx.save();
    ctx.translate(player.x, player.y);

    if (player.state === "selected") {
      ctx.shadowColor = "#ffe066";
      ctx.shadowBlur = 12;
      ctx.strokeStyle = "#ffe066";
    } else if (player.state === "completed") {
      ctx.shadowColor = "#7ef59b";
      ctx.shadowBlur = 14;
      ctx.strokeStyle = "#7ef59b";
    } else {
      ctx.strokeStyle = "#fff5e6";
    }

    ctx.fillStyle = "#ff8c42";
    ctx.lineWidth = player.state === "idle" ? 2 : 3;
    ctx.beginPath();
    ctx.arc(0, 0, player.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fff0d9";
    ctx.beginPath();
    ctx.arc(player.facing * 3, 4, player.radius * 0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#e06d28";
    ctx.beginPath();
    ctx.moveTo(-8, -10);
    ctx.lineTo(-4, -20);
    ctx.lineTo(0, -12);
    ctx.moveTo(8, -10);
    ctx.lineTo(4, -20);
    ctx.lineTo(0, -12);
    ctx.fill();

    ctx.fillStyle = "#191512";
    ctx.beginPath();
    ctx.arc(player.facing * 5 - 3, -3, 2.3, 0, Math.PI * 2);
    ctx.arc(player.facing * 5 + 4, -3, 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawBlockers() {
    for (const blk of blockers) {
      ctx.save();

      // Mark the blocker's patrol lane before/behind it
      ctx.fillStyle = "rgba(180, 48, 48, 0.14)";
      ctx.strokeStyle = "rgba(255, 160, 160, 0.45)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.roundRect(blk.minX, blk.y + 3, blk.maxX - blk.minX, blk.h - 6, 4);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw the moving blocker
      ctx.fillStyle = "#8f2424";
      ctx.strokeStyle = "#ffb3b3";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(blk.x, blk.y, blk.w, blk.h, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#ffe6e6";
      ctx.beginPath();
      ctx.arc(blk.x + blk.w * 0.3, blk.y + blk.h * 0.5, 2.5, 0, Math.PI * 2);
      ctx.arc(blk.x + blk.w * 0.7, blk.y + blk.h * 0.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function render() {
    drawBackground();
    drawBranches();
    drawBlockers();
    drawFirstInteractionHint();
    drawPlayer();
  }

  function gameLoop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
    lastTime = timestamp;

    update(dt);
    render();
    requestAnimationFrame(gameLoop);
  }

  window.addEventListener("keydown", (e) => {
    if (e.code === "KeyR") {
      startGame();
      return;
    }
    if (e.code === "ArrowLeft" || e.code === "KeyA") keyInput.left = true;
    if (e.code === "ArrowRight" || e.code === "KeyD") keyInput.right = true;
    if (e.code === "ArrowUp" || e.code === "KeyW" || e.code === "Space") {
      keyInput.jump = true;
      if (gameState === "playing") e.preventDefault();
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") keyInput.left = false;
    if (e.code === "ArrowRight" || e.code === "KeyD") keyInput.right = false;
    if (e.code === "ArrowUp" || e.code === "KeyW" || e.code === "Space") keyInput.jump = false;
  });

  canvas.addEventListener("pointerdown", (e) => {
    const pos = mapPointerToCanvas(e.clientX, e.clientY);
    pointerInput.active = true;
    updatePointerActions(pos);
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!pointerInput.active) return;
    const pos = mapPointerToCanvas(e.clientX, e.clientY);
    updatePointerActions(pos);
  });

  window.addEventListener("pointerup", () => {
    pointerInput.active = false;
    pointerInput.left = false;
    pointerInput.right = false;
    pointerInput.jump = false;
  });

  // Clear all held inputs when window loses focus
  window.addEventListener("blur", clearHeldInputs);

  muteBtn.addEventListener("click", () => {
    isMuted = !isMuted;
    muteBtn.textContent = isMuted ? "Sound: Muted" : "Sound: On";
  });

  startBtn.addEventListener("click", () => {
    ensureAudio();
    startGame();
  });
  nextLevelBtn.addEventListener("click", () => {
    currentLevel = 2;
    startGame();
  });
  restartBtn.addEventListener("click", startGame);
  playAgainBtn.addEventListener("click", () => {
    currentLevel = 1;
    startGame();
  });
  barRetryBtn.addEventListener("click", startGame);

  window.__canopyClimb = {
    mapPointerToCanvas,
    resetGame,
    clearHeldInputs,
    getActiveActions,
    getState: () => ({
      player: { x: player.x, y: player.y, shape: player.shape, state: player.state, rest: player.rest },
      branches: branches.map((b) => ({
        id: b.id,
        x: b.x,
        y: b.y,
        shape: b.shape,
        stressed: b.stressed,
        broken: b.broken,
        state: b.state,
        rest: b.rest
      }))
    }),
    logicalWidth: W,
    logicalHeight: H
  };

  initLeaves();
  resetGame();
  requestAnimationFrame(gameLoop);
})();
