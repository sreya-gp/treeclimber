(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const hud = document.getElementById("hud");
  const scoreValue = document.getElementById("scoreValue");
  const bestValue = document.getElementById("bestValue");
  const startOverlay = document.getElementById("startOverlay");
  const gameOverOverlay = document.getElementById("gameOverOverlay");
  const finalScore = document.getElementById("finalScore");
  const finalBest = document.getElementById("finalBest");
  const startBtn = document.getElementById("startBtn");
  const restartBtn = document.getElementById("restartBtn");
  const barRetryBtn = document.getElementById("barRetryBtn");

  // Logical 960x540 playfield
  const W = canvas.width;
  const H = canvas.height;
  const TRUNK_LEFT = 330;
  const TRUNK_WIDTH = 300;
  const GRAVITY = 1350;
  const JUMP_VELOCITY = -600;
  const MOVE_SPEED = 310;

  let gameState = "start"; // "start" | "playing" | "gameover"
  let bestHeight = 0;
  let maxClimbPx = 0;
  let cameraY = 0;
  let lastTime = 0;

  const keys = {
    left: false,
    right: false,
    jump: false
  };

  const pointer = {
    active: false,
    x: W / 2,
    y: H / 2
  };

  const player = {
    x: W / 2,
    y: H - 98,
    vx: 0,
    vy: 0,
    radius: 15,
    onGround: false,
    facing: 1
  };

  let branches = [];
  let leaves = [];

  /**
   * Map client pointer coordinates through the canvas bounding rectangle
   * into logical 960x540 canvas coordinates.
   */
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

  function initLeaves() {
    leaves = Array.from({ length: 28 }, (_, i) => ({
      x: Math.random() * W,
      y: (i / 28) * H,
      size: 4 + Math.random() * 6,
      speedY: 16 + Math.random() * 24,
      swayPhase: Math.random() * Math.PI * 2,
      swayAmp: 12 + Math.random() * 18
    }));
  }

  function createBranch(y, forceSafe = false) {
    const isUnstable = !forceSafe && Math.random() < 0.34;
    const width = 104 + Math.random() * 56;
    const side = Math.random() < 0.5 ? "left" : "right";
    let x;
    if (side === "left") {
      x = 40 + Math.random() * (TRUNK_LEFT + 60 - 40);
    } else {
      x = TRUNK_LEFT + TRUNK_WIDTH - 60 + Math.random() * (W - 40 - width - (TRUNK_LEFT + TRUNK_WIDTH - 60));
    }
    x = Math.max(32, Math.min(W - width - 32, x));

    return {
      x,
      y,
      w: width,
      h: 14,
      unstable: isUnstable,
      broken: false,
      shakeTimer: 0,
      breakDelay: 0.28,
      fallVy: 0
    };
  }

  function resetGame() {
    cameraY = 0;
    maxClimbPx = 0;
    player.x = W / 2;
    player.y = H - 98;
    player.vx = 0;
    player.vy = 0;
    player.onGround = true;
    player.facing = 1;

    branches = [];
    branches.push({
      x: W / 2 - 120,
      y: H - 80,
      w: 240,
      h: 16,
      unstable: false,
      broken: false,
      shakeTimer: 0,
      breakDelay: 0.28,
      fallVy: 0
    });

    let y = H - 175;
    while (y > -180) {
      branches.push(createBranch(y, y > H - 280));
      y -= 82 + Math.random() * 24;
    }

    scoreValue.textContent = "0 m";
    bestValue.textContent = `${bestHeight} m`;
  }

  function startGame() {
    resetGame();
    gameState = "playing";
    startOverlay.classList.add("hidden");
    gameOverOverlay.classList.add("hidden");
    hud.classList.remove("hidden");
  }

  function triggerGameOver() {
    gameState = "gameover";
    const heightMeters = Math.floor(maxClimbPx / 18);
    if (heightMeters > bestHeight) {
      bestHeight = heightMeters;
    }
    finalScore.textContent = `${heightMeters} m`;
    finalBest.textContent = `${bestHeight} m`;
    bestValue.textContent = `${bestHeight} m`;
    hud.classList.add("hidden");
    gameOverOverlay.classList.remove("hidden");
  }

  function update(dt) {
    for (const leaf of leaves) {
      leaf.y += leaf.speedY * dt;
      leaf.swayPhase += dt * 1.6;
      if (leaf.y > H + 20) {
        leaf.y = -20;
        leaf.x = Math.random() * W;
      }
    }

    if (gameState !== "playing") return;

    let moveDir = 0;
    if (keys.left) moveDir -= 1;
    if (keys.right) moveDir += 1;
    if (pointer.active && moveDir === 0) {
      if (pointer.x < player.x - 16) moveDir = -1;
      else if (pointer.x > player.x + 16) moveDir = 1;
    }

    player.vx = moveDir * MOVE_SPEED;
    if (moveDir !== 0) player.facing = moveDir;

    if ((keys.jump || pointer.active) && player.onGround) {
      player.vy = JUMP_VELOCITY;
      player.onGround = false;
    }

    const prevBottom = player.y + player.radius;

    player.vy += GRAVITY * dt;
    player.x += player.vx * dt;
    player.y += player.vy * dt;

    if (player.x < player.radius) player.x = player.radius;
    if (player.x > W - player.radius) player.x = W - player.radius;

    player.onGround = false;

    if (player.vy >= 0) {
      const currBottom = player.y + player.radius;
      for (const b of branches) {
        if (b.broken) continue;
        const withinX = player.x + player.radius * 0.65 >= b.x && player.x - player.radius * 0.65 <= b.x + b.w;
        const crossedTop = prevBottom <= b.y + 6 && currBottom >= b.y;
        if (withinX && crossedTop) {
          player.y = b.y - player.radius;
          player.vy = 0;
          player.onGround = true;

          if (b.unstable && b.shakeTimer === 0) {
            b.shakeTimer = 0.001;
          }
          break;
        }
      }
    }

    for (const b of branches) {
      if (b.unstable && b.shakeTimer > 0 && !b.broken) {
        b.shakeTimer += dt;
        if (b.shakeTimer >= b.breakDelay) {
          b.broken = true;
          b.fallVy = 90;
        }
      }
      if (b.broken) {
        b.fallVy += 900 * dt;
        b.y += b.fallVy * dt;
      }
    }

    const targetCamY = player.y - H * 0.44;
    if (targetCamY < cameraY) {
      cameraY = targetCamY;
      maxClimbPx = Math.max(maxClimbPx, -cameraY);
      const meters = Math.floor(maxClimbPx / 18);
      scoreValue.textContent = `${meters} m`;
      if (meters > bestHeight) {
        bestHeight = meters;
        bestValue.textContent = `${bestHeight} m`;
      }
    }

    let highestY = branches.reduce((min, b) => Math.min(min, b.y), Infinity);
    while (highestY > cameraY - 120) {
      highestY -= 82 + Math.random() * 24;
      branches.push(createBranch(highestY));
    }

    branches = branches.filter((b) => b.y < cameraY + H + 120);

    if (player.y - player.radius > cameraY + H + 30) {
      triggerGameOver();
    }
  }

  function drawBackground() {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
    skyGrad.addColorStop(0, "#1c3b2a");
    skyGrad.addColorStop(0.55, "#264d36");
    skyGrad.addColorStop(1, "#12261a");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, H);

    // Distant forest silhouettes
    ctx.fillStyle = "rgba(13, 29, 20, 0.55)";
    ctx.fillRect(58, 0, 34, H);
    ctx.fillRect(140, 0, 22, H);
    ctx.fillRect(W - 160, 0, 26, H);
    ctx.fillRect(W - 84, 0, 40, H);

    // Main redwood trunk
    const trunkGrad = ctx.createLinearGradient(TRUNK_LEFT, 0, TRUNK_LEFT + TRUNK_WIDTH, 0);
    trunkGrad.addColorStop(0, "#4e3222");
    trunkGrad.addColorStop(0.45, "#6b4630");
    trunkGrad.addColorStop(1, "#3b2418");
    ctx.fillStyle = trunkGrad;
    ctx.fillRect(TRUNK_LEFT, 0, TRUNK_WIDTH, H);

    ctx.strokeStyle = "rgba(38, 22, 13, 0.45)";
    ctx.lineWidth = 3;
    const offset = ((cameraY % 80) + 80) % 80;
    for (let y = -offset; y < H + 80; y += 80) {
      ctx.beginPath();
      ctx.moveTo(TRUNK_LEFT + 55, y);
      ctx.lineTo(TRUNK_LEFT + 55, y + 42);
      ctx.moveTo(TRUNK_LEFT + 150, y + 22);
      ctx.lineTo(TRUNK_LEFT + 150, y + 66);
      ctx.moveTo(TRUNK_LEFT + 245, y + 8);
      ctx.lineTo(TRUNK_LEFT + 245, y + 52);
      ctx.stroke();
    }

    for (const leaf of leaves) {
      const lx = leaf.x + Math.sin(leaf.swayPhase) * leaf.swayAmp;
      ctx.fillStyle = "rgba(149, 214, 126, 0.35)";
      ctx.beginPath();
      ctx.ellipse(lx, leaf.y, leaf.size, leaf.size * 0.55, leaf.swayPhase * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBranches() {
    for (const b of branches) {
      const screenY = b.y - cameraY;
      if (screenY < -30 || screenY > H + 30) continue;

      const shakeX = b.unstable && b.shakeTimer > 0 && !b.broken ? (Math.random() - 0.5) * 6 : 0;
      const drawX = b.x + shakeX;

      ctx.save();
      if (b.broken) ctx.globalAlpha = 0.6;

      if (b.unstable) {
        ctx.fillStyle = "#9c6239";
        ctx.beginPath();
        ctx.roundRect(drawX, screenY, b.w, b.h, 6);
        ctx.fill();

        ctx.strokeStyle = "#3f2210";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(drawX + b.w * 0.35, screenY);
        ctx.lineTo(drawX + b.w * 0.42, screenY + b.h * 0.65);
        ctx.lineTo(drawX + b.w * 0.48, screenY + b.h);
        ctx.moveTo(drawX + b.w * 0.68, screenY + 2);
        ctx.lineTo(drawX + b.w * 0.62, screenY + b.h * 0.8);
        ctx.stroke();
      } else {
        ctx.fillStyle = "#5c3c27";
        ctx.beginPath();
        ctx.roundRect(drawX, screenY, b.w, b.h, 7);
        ctx.fill();

        ctx.fillStyle = "#76c462";
        ctx.beginPath();
        ctx.roundRect(drawX + 3, screenY - 2, b.w - 6, 6, 4);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawPlayer() {
    const screenY = player.y - cameraY;
    ctx.save();
    ctx.translate(player.x, screenY);

    ctx.fillStyle = "#e88848";
    ctx.beginPath();
    ctx.arc(0, 0, player.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fbe0c2";
    ctx.beginPath();
    ctx.arc(player.facing * 3, 4, player.radius * 0.52, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#d47234";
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

  function render() {
    drawBackground();
    drawBranches();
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
    if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = true;
    if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = true;
    if (e.code === "ArrowUp" || e.code === "KeyW" || e.code === "Space") {
      keys.jump = true;
      if (gameState === "playing") e.preventDefault();
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = false;
    if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = false;
    if (e.code === "ArrowUp" || e.code === "KeyW" || e.code === "Space") keys.jump = false;
  });

  canvas.addEventListener("pointerdown", (e) => {
    const pos = mapPointerToCanvas(e.clientX, e.clientY);
    pointer.active = true;
    pointer.x = pos.x;
    pointer.y = pos.y;
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!pointer.active) return;
    const pos = mapPointerToCanvas(e.clientX, e.clientY);
    pointer.x = pos.x;
    pointer.y = pos.y;
  });

  window.addEventListener("pointerup", () => {
    pointer.active = false;
  });

  startBtn.addEventListener("click", startGame);
  restartBtn.addEventListener("click", startGame);
  barRetryBtn.addEventListener("click", startGame);

  // Expose corner mapping helper for verification
  window.__canopyClimb = { mapPointerToCanvas, logicalWidth: W, logicalHeight: H };

  initLeaves();
  resetGame();
  requestAnimationFrame(gameLoop);
})();
