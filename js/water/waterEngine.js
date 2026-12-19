import { prefersReducedMotion } from '../animations/uiMotion.js';

const SPRING_COUNT = 54;
const SPRING_TENSION = 0.024;
const SPRING_DAMPING = 0.036;
const WAVE_SPREAD = 0.19;
const MAX_WAVE_OFFSET = 26;
const MAX_BUBBLES = 22;

const EMPTY_Y_NORM = 0.955;
const MIN_FILL_Y_NORM = 0.928;
const FULL_FILL_Y_NORM = 0.088;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function traceInnerGlassPath(ctx, w, h) {
  ctx.beginPath();
  ctx.moveTo(0.075 * w, 0.052 * h);
  ctx.quadraticCurveTo(0.075 * w, 0.036 * h, 0.095 * w, 0.036 * h);
  ctx.lineTo(0.905 * w, 0.036 * h);
  ctx.quadraticCurveTo(0.925 * w, 0.036 * h, 0.925 * w, 0.052 * h);
  ctx.lineTo(0.845 * w, 0.862 * h);
  ctx.quadraticCurveTo(0.836 * w, 0.945 * h, 0.72 * w, 0.945 * h);
  ctx.lineTo(0.28 * w, 0.945 * h);
  ctx.quadraticCurveTo(0.164 * w, 0.945 * h, 0.155 * w, 0.862 * h);
  ctx.closePath();
}

function getInnerWallBounds(y, w, h) {
  const normY = h > 0 ? y / h : 0.5;
  const t = clamp((normY - 0.052) / (0.862 - 0.052), 0, 1);
  const left = (0.075 + (0.155 - 0.075) * t) * w;
  const right = (0.925 - (0.925 - 0.845) * t) * w;
  return { left, right };
}

export function createWaterEngine(canvas, { initialPercentage = 0 } = {}) {
  if (!canvas) {
    return {
      setLevel: () => {},
      splash: () => {},
      destroy: () => {},
    };
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      setLevel: () => {},
      splash: () => {},
      destroy: () => {},
    };
  }

  let width = 0;
  let height = 0;
  let dpr = 1;

  const initialRatio = clamp((Number(initialPercentage) || 0) / 100, 0, 1);
  let targetLevel = initialRatio;
  let currentLevel = initialRatio;
  let waitingForDropletImpact = false;
  let dropletReleaseTimer = 0;

  let elapsedTime = 0;
  let lastFrameTime = 0;
  let rafId = 0;
  let destroyed = false;
  let ambientBubbleTimer = 0;

  const springs = Array.from({ length: SPRING_COUNT }, () => ({
    offset: 0,
    velocity: 0,
  }));
  const leftDeltas = new Float32Array(SPRING_COUNT);
  const rightDeltas = new Float32Array(SPRING_COUNT);

  const droplets = [];

  const bubbles = [];

  const pointer = {
    inside: false,
    lastX: 0,
    lastY: 0,
    lastWaveTime: 0,
  };

  function getSurfaceY(ratio) {
    if (height <= 0) {
      return 0;
    }
    if (ratio <= 0.001) {
      return EMPTY_Y_NORM * height;
    }
    const usableSpan = MIN_FILL_Y_NORM - FULL_FILL_Y_NORM;
    return (MIN_FILL_Y_NORM - usableSpan * ratio) * height;
  }

  function splash(normalizedX = 0.5, strength = 6) {
    if (prefersReducedMotion()) {
      return;
    }

    const index = clamp(
      Math.round(normalizedX * (SPRING_COUNT - 1)),
      1,
      SPRING_COUNT - 2
    );
    const clampedStrength = clamp(strength, -14, 14);

    springs[index].velocity += clampedStrength;
    if (index > 1) {
      springs[index - 1].velocity += clampedStrength * 0.55;
    }
    if (index < SPRING_COUNT - 2) {
      springs[index + 1].velocity += clampedStrength * 0.55;
    }
  }

  function triggerCalmSway(amplitude = 2.6) {
    if (prefersReducedMotion()) {
      return;
    }

    const dir = Math.random() > 0.5 ? 1 : -1;
    for (let i = 0; i < SPRING_COUNT; i += 1) {
      const t = i / (SPRING_COUNT - 1);
      const wave = Math.sin(t * Math.PI * 2) * amplitude * dir;
      springs[i].velocity += wave * 0.45;
    }
  }

  function spawnBubbles(count, origin = {}) {
    if (width <= 0 || height <= 0 || currentLevel < 0.025) {
      return;
    }

    const surfaceY = getSurfaceY(currentLevel);
    const bottomY = 0.92 * height;
    if (bottomY - surfaceY < 16) {
      return;
    }

    for (let i = 0; i < count; i += 1) {
      if (bubbles.length >= MAX_BUBBLES) {
        bubbles.shift();
      }

      const spawnY =
        origin.y !== undefined
          ? clamp(origin.y + (Math.random() - 0.5) * 18, surfaceY + 10, bottomY)
          : surfaceY + 14 + Math.random() * Math.max(8, bottomY - surfaceY - 14);

      const bounds = getInnerWallBounds(spawnY, width, height);
      const safeLeft = bounds.left + 10;
      const safeRight = bounds.right - 10;
      if (safeRight <= safeLeft) {
        continue;
      }

      const spread = origin.spreadX ?? 26;
      const spawnX =
        origin.x !== undefined
          ? clamp(origin.x + (Math.random() - 0.5) * spread, safeLeft, safeRight)
          : safeLeft + Math.random() * (safeRight - safeLeft);

      bubbles.push({
        x: spawnX,
        y: spawnY,
        radius: 1.6 + Math.random() * 2.8,
        vy: 18 + Math.random() * 28,
        swayPhase: Math.random() * Math.PI * 2,
        swayAmp: 3 + Math.random() * 6,
        alpha: 0.32 + Math.random() * 0.34,
      });
    }
  }

  function spawnCompletionDroplet() {
    if (height <= 0 || prefersReducedMotion()) {
      waitingForDropletImpact = false;
      return;
    }

    const nx = 0.42 + Math.random() * 0.16;
    droplets.push({
      nx,
      y: 0.048 * height,
      vy: 140,
      radius: 4.2 + Math.random() * 1.4,
      alpha: 0.9,
    });

    waitingForDropletImpact = true;
    dropletReleaseTimer = 0.38;
  }

  function setLevel(percentage, { reason = 'none' } = {}) {
    const nextRatio = clamp((Number(percentage) || 0) / 100, 0, 1);
    const delta = nextRatio - targetLevel;
    targetLevel = nextRatio;

    if (reason === 'init') {
      currentLevel = nextRatio;
      if (nextRatio > 0.01) {
        triggerCalmSway(1.6);
      }
      return;
    }

    if (reason === 'complete') {
      spawnCompletionDroplet();
      return;
    }

    if (reason === 'uncomplete') {
      waitingForDropletImpact = false;
      triggerCalmSway(2.8);
      return;
    }

    if (reason === 'add' || reason === 'delete') {
      waitingForDropletImpact = false;
      if (Math.abs(delta) > 0.005) {
        const impulse = clamp(Math.abs(delta) * 14, 2.2, 6.5) * (delta > 0 ? 1 : -0.75);
        splash(0.35 + Math.random() * 0.3, impulse);
        if (delta > 0) {
          spawnBubbles(3);
        }
      }
    }
  }

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }

    width = rect.width;
    height = rect.height;
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function updatePhysics(dt) {
    elapsedTime += dt;
    const reduced = prefersReducedMotion();

    if (waitingForDropletImpact) {
      dropletReleaseTimer -= dt;
      if (dropletReleaseTimer <= 0) {
        waitingForDropletImpact = false;
      }
    }

    const currentSurfaceY = getSurfaceY(currentLevel);
    const impactLimitY = Math.min(currentSurfaceY, 0.915 * height);

    for (let i = droplets.length - 1; i >= 0; i -= 1) {
      const drop = droplets[i];
      drop.vy += 1250 * dt;
      drop.y += drop.vy * dt;

      if (drop.y >= impactLimitY) {
        waitingForDropletImpact = false;
        splash(drop.nx, 7.2);
        const bounds = getInnerWallBounds(impactLimitY, width, height);
        const dropX = bounds.left + (bounds.right - bounds.left) * drop.nx;
        spawnBubbles(4, { x: dropX, y: impactLimitY + 12, spreadX: 28 });
        droplets.splice(i, 1);
      }
    }

    if (!waitingForDropletImpact) {
      const diff = targetLevel - currentLevel;
      if (Math.abs(diff) < 0.0005) {
        currentLevel = targetLevel;
      } else {
        const speed = diff > 0 ? 4.2 : 3.2;
        currentLevel += diff * (1 - Math.exp(-speed * dt));
      }
    }

    if (!reduced) {
      const stepScale = clamp(dt * 60, 0.25, 1.8);

      for (let i = 0; i < SPRING_COUNT; i += 1) {
        const spring = springs[i];
        const acceleration = -SPRING_TENSION * spring.offset - SPRING_DAMPING * spring.velocity;
        spring.velocity += acceleration * stepScale;
        spring.offset += spring.velocity * stepScale;
        spring.offset = clamp(spring.offset, -MAX_WAVE_OFFSET, MAX_WAVE_OFFSET);
      }

      for (let pass = 0; pass < 2; pass += 1) {
        for (let i = 0; i < SPRING_COUNT; i += 1) {
          if (i > 0) {
            leftDeltas[i] = WAVE_SPREAD * (springs[i].offset - springs[i - 1].offset);
            springs[i - 1].velocity += leftDeltas[i] * stepScale;
          }
          if (i < SPRING_COUNT - 1) {
            rightDeltas[i] = WAVE_SPREAD * (springs[i].offset - springs[i + 1].offset);
            springs[i + 1].velocity += rightDeltas[i] * stepScale;
          }
        }

        for (let i = 0; i < SPRING_COUNT; i += 1) {
          if (i > 0) {
            springs[i - 1].offset += leftDeltas[i] * stepScale * 0.45;
          }
          if (i < SPRING_COUNT - 1) {
            springs[i + 1].offset += rightDeltas[i] * stepScale * 0.45;
          }
        }
      }
    } else {
      for (let i = 0; i < SPRING_COUNT; i += 1) {
        springs[i].offset *= 0.85;
        springs[i].velocity = 0;
      }
    }

    if (!reduced && currentLevel > 0.08) {
      ambientBubbleTimer -= dt;
      if (ambientBubbleTimer <= 0) {
        ambientBubbleTimer = 1.4 + Math.random() * 1.9;
        if (bubbles.length < 7) {
          spawnBubbles(1, { y: 0.9 * height });
        }
      }
    }

    const updatedSurfaceY = getSurfaceY(currentLevel);
    for (let i = bubbles.length - 1; i >= 0; i -= 1) {
      const bubble = bubbles[i];
      bubble.y -= bubble.vy * dt;
      bubble.swayPhase += dt * 2.4;

      const drawX = bubble.x + Math.sin(bubble.swayPhase) * bubble.swayAmp * dt * 6;
      const bounds = getInnerWallBounds(bubble.y, width, height);
      bubble.x = clamp(drawX, bounds.left + bubble.radius + 4, bounds.right - bubble.radius - 4);

      if (bubble.y <= updatedSurfaceY + bubble.radius + 3 || currentLevel <= 0.015) {
        bubbles.splice(i, 1);
      }
    }
  }

  function computeWavePoints(baseY, isBackLayer) {
    const reduced = prefersReducedMotion();
    const levelFade = clamp(currentLevel / 0.08, 0, 1);
    const points = new Array(SPRING_COUNT);

    for (let i = 0; i < SPRING_COUNT; i += 1) {
      const t = i / (SPRING_COUNT - 1);
      const x = t * width;

      let displacement = 0;
      if (!reduced) {
        if (isBackLayer) {
          const mirrored = springs[SPRING_COUNT - 1 - i].offset;
          const ambientBack =
            (Math.sin(elapsedTime * 1.15 - t * Math.PI * 2.4 + 1.2) * 2.2 +
              Math.cos(elapsedTime * 0.8 + t * Math.PI * 1.6) * 1.1) *
            levelFade;
          displacement = mirrored * 0.42 * levelFade + ambientBack - 2.2 * levelFade;
        } else {
          const ambientFront =
            (Math.sin(elapsedTime * 1.45 + t * Math.PI * 2.2) * 1.45 +
              Math.cos(elapsedTime * 0.92 - t * Math.PI * 1.5) * 0.75) *
            levelFade;
          displacement = springs[i].offset * levelFade + ambientFront;
        }
      }

      points[i] = {
        x,
        y: clamp(baseY + displacement, 0.042 * height, 0.96 * height),
      };
    }

    return points;
  }

  function traceSmoothWaveSurface(points) {
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length - 1; i += 1) {
      const midX = (points[i].x + points[i + 1].x) * 0.5;
      const midY = (points[i].y + points[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(points[i].x, points[i].y, midX, midY);
    }
    const last = points[points.length - 1];
    ctx.lineTo(last.x, last.y);
  }

  function renderFrame() {
    if (width <= 0 || height <= 0) {
      return;
    }

    ctx.clearRect(0, 0, width, height);

    ctx.save();

    traceInnerGlassPath(ctx, width, height);
    ctx.clip();

    const baseY = getSurfaceY(currentLevel);

    for (let i = 0; i < droplets.length; i += 1) {
      const drop = droplets[i];
      const bounds = getInnerWallBounds(drop.y, width, height);
      const dropX = bounds.left + (bounds.right - bounds.left) * drop.nx;
      const r = drop.radius;

      ctx.save();
      const dropGrad = ctx.createRadialGradient(
        dropX - r * 0.3,
        drop.y - r * 0.25,
        r * 0.2,
        dropX,
        drop.y,
        r * 1.4
      );
      dropGrad.addColorStop(0, 'rgba(191, 219, 254, 0.95)');
      dropGrad.addColorStop(0.55, 'rgba(96, 165, 250, 0.88)');
      dropGrad.addColorStop(1, 'rgba(37, 99, 235, 0.85)');

      ctx.beginPath();
      ctx.moveTo(dropX, drop.y - r * 1.75);
      ctx.quadraticCurveTo(dropX + r * 1.15, drop.y - r * 0.15, dropX, drop.y + r * 1.1);
      ctx.quadraticCurveTo(dropX - r * 1.15, drop.y - r * 0.15, dropX, drop.y - r * 1.75);
      ctx.closePath();
      ctx.fillStyle = dropGrad;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(dropX - r * 0.28, drop.y + r * 0.05, r * 0.24, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.fill();
      ctx.restore();
    }

    if (currentLevel > 0.002) {
      const backPoints = computeWavePoints(baseY, true);
      const frontPoints = computeWavePoints(baseY, false);

      const backGrad = ctx.createLinearGradient(0, baseY - 12, 0, height);
      backGrad.addColorStop(0, 'rgba(147, 197, 253, 0.48)');
      backGrad.addColorStop(0.55, 'rgba(96, 165, 250, 0.56)');
      backGrad.addColorStop(1, 'rgba(59, 130, 246, 0.64)');

      ctx.beginPath();
      traceSmoothWaveSurface(backPoints);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fillStyle = backGrad;
      ctx.fill();

      const frontGrad = ctx.createLinearGradient(0, baseY - 8, 0, height);
      frontGrad.addColorStop(0, 'rgba(110, 178, 252, 0.80)');
      frontGrad.addColorStop(0.42, 'rgba(65, 138, 246, 0.86)');
      frontGrad.addColorStop(1, 'rgba(37, 99, 235, 0.92)');

      ctx.beginPath();
      traceSmoothWaveSurface(frontPoints);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fillStyle = frontGrad;
      ctx.fill();

      ctx.beginPath();
      traceSmoothWaveSurface(frontPoints);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (currentLevel >= 0.985) {
        const fullFactor = clamp((currentLevel - 0.985) / 0.015, 0, 1);
        const shimmerX = (0.5 + Math.sin(elapsedTime * 1.35) * 0.32) * width;
        const shimmerGrad = ctx.createRadialGradient(
          shimmerX,
          baseY + 4,
          4,
          shimmerX,
          baseY + 4,
          width * 0.42
        );
        shimmerGrad.addColorStop(0, `rgba(255, 255, 255, ${0.52 * fullFactor})`);
        shimmerGrad.addColorStop(0.5, `rgba(191, 219, 254, ${0.24 * fullFactor})`);
        shimmerGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

        ctx.beginPath();
        traceSmoothWaveSurface(frontPoints);
        ctx.lineTo(width, baseY + 34);
        ctx.lineTo(0, baseY + 34);
        ctx.closePath();
        ctx.fillStyle = shimmerGrad;
        ctx.fill();
      }

      for (let i = 0; i < bubbles.length; i += 1) {
        const bubble = bubbles[i];
        ctx.beginPath();
        ctx.arc(bubble.x, bubble.y, bubble.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${bubble.alpha * 0.34})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 255, 255, ${bubble.alpha * 0.78})`;
        ctx.lineWidth = 0.95;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(
          bubble.x - bubble.radius * 0.32,
          bubble.y - bubble.radius * 0.32,
          Math.max(0.55, bubble.radius * 0.25),
          0,
          Math.PI * 2
        );
        ctx.fillStyle = `rgba(255, 255, 255, ${bubble.alpha * 0.95})`;
        ctx.fill();
      }

      const topBounds = getInnerWallBounds(baseY + 4, width, height);
      const bottomBounds = getInnerWallBounds(0.86 * height, width, height);

      const leftWallGrad = ctx.createLinearGradient(0, baseY, 0, 0.9 * height);
      leftWallGrad.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
      leftWallGrad.addColorStop(1, 'rgba(255, 255, 255, 0.08)');

      ctx.beginPath();
      ctx.moveTo(topBounds.left + 6, baseY + 4);
      ctx.lineTo(bottomBounds.left + 6, 0.87 * height);
      ctx.strokeStyle = leftWallGrad;
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(topBounds.right - 5, baseY + 8);
      ctx.lineTo(bottomBounds.right - 5, 0.86 * height);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    ctx.restore();
  }

  function tick(timestamp) {
    if (destroyed) {
      return;
    }

    if (!lastFrameTime) {
      lastFrameTime = timestamp;
    }

    const dt = Math.min((timestamp - lastFrameTime) / 1000, 0.033);
    lastFrameTime = timestamp;

    updatePhysics(dt);
    renderFrame();

    rafId = window.requestAnimationFrame(tick);
  }

  function startLoop() {
    if (destroyed || rafId) {
      return;
    }
    lastFrameTime = 0;
    rafId = window.requestAnimationFrame(tick);
  }

  function stopLoop() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function getLocalCoords(event) {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const nx = rect.width > 0 ? clamp(x / rect.width, 0, 1) : 0.5;
    return { x, y, nx };
  }

  function handlePointerMove(event) {
    if (currentLevel <= 0.015 || width <= 0 || height <= 0) {
      return;
    }

    const { x, y, nx } = getLocalCoords(event);
    const now = performance.now();

    if (!pointer.inside) {
      pointer.inside = true;
      pointer.lastX = x;
      pointer.lastY = y;
      pointer.lastWaveTime = now;
      return;
    }

    const dx = x - pointer.lastX;
    const dy = y - pointer.lastY;
    pointer.lastX = x;
    pointer.lastY = y;

    if (now - pointer.lastWaveTime < 16) {
      return;
    }
    pointer.lastWaveTime = now;

    const surfaceY = getSurfaceY(currentLevel);

    if (y < surfaceY - 36) {
      return;
    }

    const speed = Math.hypot(dx, dy);
    if (speed < 1.2) {
      return;
    }

    const impulse = clamp((dy * 0.22 + (dx > 0 ? 1 : -1) * Math.min(speed, 22) * 0.14), -6.5, 6.5);
    splash(nx, impulse);
  }

  function handlePointerDown(event) {
    if (currentLevel <= 0.01 || width <= 0 || height <= 0) {
      return;
    }

    const { x, y, nx } = getLocalCoords(event);
    const surfaceY = getSurfaceY(currentLevel);

    if (y >= surfaceY - 24) {
      splash(nx, 8.2);
      const bubbleY = clamp(y, surfaceY + 12, 0.91 * height);
      spawnBubbles(5, { x, y: bubbleY, spreadX: 30 });
    } else {

      splash(nx, 3.6);
    }

    pointer.inside = true;
    pointer.lastX = x;
    pointer.lastY = y;
  }

  function handlePointerLeave() {
    pointer.inside = false;
  }

  function handleVisibilityChange() {
    if (document.visibilityState === 'hidden') {
      stopLoop();
    } else {
      startLoop();
    }
  }

  let resizeObserver = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      resizeCanvas();
      renderFrame();
    });
    resizeObserver.observe(canvas);
  } else {
    window.addEventListener('resize', resizeCanvas);
  }

  canvas.addEventListener('pointermove', handlePointerMove);
  canvas.addEventListener('pointerdown', handlePointerDown);
  canvas.addEventListener('pointerleave', handlePointerLeave);
  canvas.addEventListener('pointercancel', handlePointerLeave);
  document.addEventListener('visibilitychange', handleVisibilityChange);

  resizeCanvas();
  startLoop();

  return {
    setLevel,
    splash,
    destroy() {
      destroyed = true;
      stopLoop();

      if (resizeObserver) {
        resizeObserver.disconnect();
      } else {
        window.removeEventListener('resize', resizeCanvas);
      }

      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointerleave', handlePointerLeave);
      canvas.removeEventListener('pointercancel', handlePointerLeave);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    },
  };
}
