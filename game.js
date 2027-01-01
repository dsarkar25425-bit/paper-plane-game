const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const WIDTH = 270;
const HEIGHT = 480;
canvas.width = WIDTH;
canvas.height = HEIGHT;
ctx.imageSmoothingEnabled = false;

const GROUND_HEIGHT = 48;
const PLAY_HEIGHT = HEIGHT - GROUND_HEIGHT;

const SCROLL_SPEED = 1.65;
const GRAVITY = 0.088;
const LIFT_ACCEL = -0.22;
const MAX_FALL_SPEED = 2.35;
const MAX_CLIMB_SPEED = -2.75;

const OBSTACLE_WIDTH = 44;
const GAP_HEIGHT = 126;
const OBSTACLE_SPACING = 185;

// Load external PNG assets from /assets folder
const assets = {};
const assetNames = [
  'desert_background',
  'ground_tile',
  'cloud',
  'paper_plane',
  'cactus_obstacle',
  'best_medal',
  'tap_hand'
];

let loadedCount = 0;
assetNames.forEach((name) => {
  const img = new Image();
  img.src = `assets/${name}.png`;
  img.onload = () => {
    loadedCount++;
  };
  assets[name] = img;
});

let state = 'START';
let isHolding = false;
let score = 0;
let bestScore = parseInt(localStorage.getItem('paperPlanePixelBest') || '0', 10);
let groundOffset = 0;
let frameCount = 0;

const plane = {
  x: 68,
  y: PLAY_HEIGHT * 0.45,
  vy: 0,
  radius: 9,
  angle: 0
};

let obstacles = [];
let trailParticles = [];
let windParticles = [];

const clouds = [
  { x: 35, y: 165, w: 68, speed: 0.18 },
  { x: 185, y: 195, w: 54, speed: 0.14 },
  { x: 240, y: 125, w: 62, speed: 0.22 }
];

const FONT_5X7 = {
  '0': ['01110','10001','10011','10101','11001','10001','01110'],
  '1': ['00100','01100','00100','00100','00100','00100','01110'],
  '2': ['01110','10001','00001','00110','01000','10000','11111'],
  '3': ['11110','00001','00001','01110','00001','00001','11110'],
  '4': ['00010','00110','01010','10010','11111','00010','00010'],
  '5': ['11111','10000','11110','00001','00001','10001','01110'],
  '6': ['01110','10000','11110','10001','10001','10001','01110'],
  '7': ['11111','00001','00010','00100','01000','01000','01000'],
  '8': ['01110','10001','10001','01110','10001','10001','01110'],
  '9': ['01110','10001','10001','01111','00001','00001','01110'],
  'B': ['11110','10001','10001','11110','10001','10001','11110'],
  'E': ['11111','10000','10000','11110','10000','10000','11111'],
  'S': ['01111','10000','10000','11110','00001','00001','11110'],
  'T': ['11111','00100','00100','00100','00100','00100','00100'],
  'A': ['01110','10001','10001','11111','10001','10001','10001'],
  'P': ['11110','10001','10001','11110','10000','10000','10000'],
  '!': ['00100','00100','00100','00100','00100','00000','00100'],
  'R': ['11110','10001','10001','11110','10100','10010','10001'],
  'Y': ['10001','10001','01010','00100','00100','00100','00100'],
  'G': ['01110','10001','10000','10111','10001','10001','01110'],
  'I': ['01110','00100','00100','00100','00100','00100','01110'],
  'N': ['10001','11001','10101','10011','10001','10001','10001'],
  'O': ['01110','10001','10001','10001','10001','10001','01110'],
  'V': ['10001','10001','10001','10001','10001','01010','00100'],
  'C': ['01110','10001','10000','10000','10000','10001','01110'],
  'H': ['10001','10001','10001','11111','10001','10001','10001'],
  'D': ['11100','10010','10001','10001','10001','10010','11100'],
  ' ': ['00000','00000','00000','00000','00000','00000','00000']
};

function drawPixelText(text, x, y, scale, fillColor, outlineColor, align = 'center') {
  const str = String(text).toUpperCase();
  const charW = 5 * scale;
  const gap = scale;
  const totalW = str.length * (charW + gap) - gap;

  let startX = Math.round(x);
  if (align === 'center') startX = Math.round(x - totalW / 2);
  else if (align === 'right') startX = Math.round(x - totalW);
  const startY = Math.round(y);

  if (outlineColor) {
    ctx.fillStyle = outlineColor;
    for (let i = 0; i < str.length; i++) {
      const glyph = FONT_5X7[str[i]];
      if (!glyph) continue;
      const cx = startX + i * (charW + gap);
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 5; c++) {
          if (glyph[r][c] === '1') {
            const px = cx + c * scale;
            const py = startY + r * scale;
            ctx.fillRect(px - scale, py - scale, scale * 3, scale * 3);
          }
        }
      }
    }
  }

  ctx.fillStyle = fillColor;
  for (let i = 0; i < str.length; i++) {
    const glyph = FONT_5X7[str[i]];
    if (!glyph) continue;
    const cx = startX + i * (charW + gap);
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 5; c++) {
        if (glyph[r][c] === '1') {
          ctx.fillRect(cx + c * scale, startY + r * scale, scale, scale);
        }
      }
    }
  }
}

function resetGame() {
  plane.y = PLAY_HEIGHT * 0.45;
  plane.vy = 0;
  plane.angle = 0;
  score = 0;
  obstacles = [];
  trailParticles = [];
  windParticles = [];
  isHolding = false;

  spawnObstacle(WIDTH + 75);
  spawnObstacle(WIDTH + 75 + OBSTACLE_SPACING);
  spawnObstacle(WIDTH + 75 + OBSTACLE_SPACING * 2);
}

function spawnObstacle(spawnX) {
  const minGapY = 82;
  const maxGapY = PLAY_HEIGHT - 82;
  let nextGapY;

  if (obstacles.length === 0) {
    nextGapY = PLAY_HEIGHT * 0.45;
  } else {
    const prev = obstacles[obstacles.length - 1];
    const dx = spawnX - prev.x;
    const travelFrames = dx / SCROLL_SPEED;

    const safeClimbRate = Math.abs(MAX_CLIMB_SPEED) * 0.62;
    const safeFallRate = MAX_FALL_SPEED * 0.62;

    const allowedMinY = Math.max(minGapY, prev.gapY - safeClimbRate * travelFrames);
    const allowedMaxY = Math.min(maxGapY, prev.gapY + safeFallRate * travelFrames);

    const shiftDir = prev.gapY > PLAY_HEIGHT * 0.5 ? -1 : 1;
    const halfRange = (allowedMaxY - allowedMinY) / 2;
    const factor = 0.48 + Math.random() * 0.48;

    nextGapY = prev.gapY + shiftDir * halfRange * factor;
    nextGapY = Math.max(allowedMinY, Math.min(allowedMaxY, nextGapY));
  }

  obstacles.push({
    x: spawnX,
    gapY: Math.round(nextGapY),
    passed: false
  });
}

function startHold(e) {
  if (e) e.preventDefault();
  if (state === 'START' || state === 'GAMEOVER') {
    state = 'PLAYING';
    resetGame();
    isHolding = true;
  } else if (state === 'PLAYING') {
    isHolding = true;
  }
}

function endHold(e) {
  if (e) e.preventDefault();
  isHolding = false;
}

window.addEventListener('mousedown', startHold);
window.addEventListener('mouseup', endHold);
window.addEventListener('touchstart', startHold, { passive: false });
window.addEventListener('touchend', endHold, { passive: false });
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'ArrowUp') startHold(e);
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space' || e.code === 'ArrowUp') endHold(e);
});

function update() {
  frameCount++;

  clouds.forEach((c) => {
    c.x -= c.speed;
    if (c.x + c.w < -10) c.x = WIDTH + 10;
  });

  if (frameCount % 4 === 0) {
    trailParticles.push({
      x: plane.x - 13,
      y: plane.y + 3,
      life: 28,
      sparkle: frameCount % 12 === 0
    });
  }
  for (let i = trailParticles.length - 1; i >= 0; i--) {
    trailParticles[i].x -= SCROLL_SPEED * 0.85;
    trailParticles[i].life--;
    if (trailParticles[i].life <= 0) trailParticles.splice(i, 1);
  }

  if (state === 'START') {
    plane.y = PLAY_HEIGHT * 0.45 + Math.sin(frameCount * 0.06) * 6;
    plane.angle = Math.cos(frameCount * 0.06) * 0.06;
    groundOffset = (groundOffset + SCROLL_SPEED * 0.5) % 64;
    return;
  }

  if (state === 'GAMEOVER') return;

  groundOffset = (groundOffset + SCROLL_SPEED) % 64;

  if (isHolding) {
    plane.vy += LIFT_ACCEL;
    if (plane.vy < MAX_CLIMB_SPEED) plane.vy = MAX_CLIMB_SPEED;

    if (frameCount % 4 === 0) {
      windParticles.push({
        x: plane.x - 6 + (Math.random() * 16 - 8),
        y: plane.y + 12,
        life: 16
      });
    }
  } else {
    plane.vy += GRAVITY;
    if (plane.vy > MAX_FALL_SPEED) plane.vy = MAX_FALL_SPEED;
  }

  plane.y += plane.vy;

  const targetAngle = Math.max(-0.42, Math.min(0.45, plane.vy * 0.15));
  plane.angle += (targetAngle - plane.angle) * 0.18;

  if (plane.y < plane.radius + 4) {
    plane.y = plane.radius + 4;
    plane.vy = 0;
  }
  if (plane.y + plane.radius >= PLAY_HEIGHT) {
    plane.y = PLAY_HEIGHT - plane.radius;
    state = 'GAMEOVER';
    isHolding = false;
  }

  for (let i = windParticles.length - 1; i >= 0; i--) {
    windParticles[i].y -= 1.4;
    windParticles[i].x -= SCROLL_SPEED * 0.5;
    windParticles[i].life--;
    if (windParticles[i].life <= 0) windParticles.splice(i, 1);
  }

  for (let i = obstacles.length - 1; i >= 0; i--) {
    const obs = obstacles[i];
    obs.x -= SCROLL_SPEED;

    if (!obs.passed && obs.x + OBSTACLE_WIDTH / 2 < plane.x) {
      obs.passed = true;
      score++;
      if (score > bestScore) {
        bestScore = score;
        localStorage.setItem('paperPlanePixelBest', bestScore);
      }
    }

    const topBottomY = obs.gapY - GAP_HEIGHT / 2;
    const bottomTopY = obs.gapY + GAP_HEIGHT / 2;
    const trunkX = obs.x + 11;
    const trunkW = 22;

    if (plane.x + 7 > trunkX && plane.x - 7 < trunkX + trunkW) {
      if (plane.y - 6 < topBottomY || plane.y + 6 > bottomTopY) {
        state = 'GAMEOVER';
        isHolding = false;
      }
    }

    if (obs.x + OBSTACLE_WIDTH < -20) {
      obstacles.splice(i, 1);
      const lastObs = obstacles[obstacles.length - 1];
      spawnObstacle(lastObs.x + OBSTACLE_SPACING);
    }
  }
}

function draw() {
  ctx.clearRect(0, 0, WIDTH, HEIGHT);

  if (assets.desert_background.complete) {
    ctx.drawImage(assets.desert_background, 0, 0);
  }

  clouds.forEach((c) => {
    if (assets.cloud.complete) {
      ctx.drawImage(assets.cloud, Math.round(c.x), Math.round(c.y));
    }
  });

  obstacles.forEach((obs) => {
    const topHeight = obs.gapY - GAP_HEIGHT / 2;
    const bottomY = obs.gapY + GAP_HEIGHT / 2;
    const bottomHeight = PLAY_HEIGHT - bottomY;

    if (assets.cactus_obstacle.complete) {
      // Top inverted cactus
      ctx.save();
      ctx.translate(Math.round(obs.x + OBSTACLE_WIDTH / 2), Math.round(topHeight));
      ctx.scale(1, -1);
      ctx.drawImage(assets.cactus_obstacle, -OBSTACLE_WIDTH / 2, 0, OBSTACLE_WIDTH, Math.max(1, topHeight), -OBSTACLE_WIDTH / 2, 0, OBSTACLE_WIDTH, Math.max(1, topHeight));
      ctx.restore();

      // Bottom cactus
      ctx.drawImage(assets.cactus_obstacle, 0, 0, OBSTACLE_WIDTH, Math.max(1, bottomHeight), Math.round(obs.x), Math.round(bottomY), OBSTACLE_WIDTH, Math.max(1, bottomHeight));
    }
  });

  if (assets.ground_tile.complete) {
    for (let i = -1; i < 6; i++) {
      ctx.drawImage(assets.ground_tile, Math.round(i * 64 - groundOffset), PLAY_HEIGHT);
    }
  }

  trailParticles.forEach((p) => {
    const px = Math.round(p.x);
    const py = Math.round(p.y);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(px, py, 2, 2);
    if (p.sparkle) {
      ctx.fillRect(px - 2, py - 5, 1, 5);
      ctx.fillRect(px - 4, py - 3, 5, 1);
    }
  });

  windParticles.forEach((w) => {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(Math.round(w.x), Math.round(w.y), 1, 5);
  });

  ctx.save();
  ctx.translate(Math.round(plane.x), Math.round(plane.y));
  ctx.rotate(plane.angle);
  if (assets.paper_plane.complete) {
    ctx.drawImage(assets.paper_plane, -18, -12);
  }
  ctx.restore();

  if (assets.best_medal.complete) {
    ctx.drawImage(assets.best_medal, 12, 12);
  }
  drawPixelText('BEST', 24, 17, 1, '#5c3409', null, 'center');
  drawPixelText(bestScore, 24, 25, 1, '#5c3409', null, 'center');

  drawPixelText(score, WIDTH / 2, 18, 4, '#ffffff', '#1e293b', 'center');

  if (state === 'START') {
    const hx = WIDTH * 0.72;
    const hy = PLAY_HEIGHT - 24 + Math.sin(frameCount * 0.12) * 2;
    drawPixelText('TAP!', hx + 12, hy - 8, 2, '#4a3219', '#f0c486', 'center');
    if (assets.tap_hand.complete) {
      ctx.drawImage(assets.tap_hand, Math.round(hx - 6), Math.round(hy));
    }
  }

  if (state === 'GAMEOVER') {
    const boxW = 196;
    const boxH = 104;
    const bx = (WIDTH - boxW) / 2;
    const by = PLAY_HEIGHT * 0.34;

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bx - 2, by - 2, boxW + 4, boxH + 4);
    ctx.fillStyle = '#f0c486';
    ctx.fillRect(bx, by, boxW, boxH);
    ctx.fillStyle = '#d49a55';
    ctx.fillRect(bx + 3, by + 3, boxW - 6, boxH - 6);

    drawPixelText('GAME OVER', WIDTH / 2, by + 14, 2, '#d93829', '#1b1b1b', 'center');
    drawPixelText(`SCORE ${score}`, WIDTH / 2, by + 42, 2, '#ffffff', '#1b1b1b', 'center');
    drawPixelText(`BEST ${bestScore}`, WIDTH / 2, by + 62, 2, '#ffe169', '#1b1b1b', 'center');
    drawPixelText('TAP TO FLY AGAIN', WIDTH / 2, by + 84, 1, '#1b1b1b', null, 'center');
  }
}

function gameLoop() {
  update();
  draw();
  requestAnimationFrame(gameLoop);
}

resetGame();
gameLoop();
