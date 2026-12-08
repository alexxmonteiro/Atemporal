(function () {
  const CFG = Object.freeze({
    baseRadius: 235,
    ambientDarkness: 1,
    breathSpeed: 0.45,
    breathAmount: 0.035,
    flickerAmount: 0.02,
    radiusEase: 4,
    tensionRange: 340,
    tensionShrink: 0.24,
    tensionEase: 2.5,
    gradientSteps: 18,
    vignetteStrength: 0.38,
  });

  const PARTICLES = Object.freeze({
    areaPerParticle: 8500,
    minCount: 60,
    maxCount: 260,
    baseAlpha: 0.035,
    lightAlpha: 0.26,
    lightRadiusFactor: 1.25,
    parallax: 0.3,
    color: [210, 200, 185],
  });

  const state = {
    radius: CFG.baseRadius,
    tension: 0,
    lastPlayer: null,
    particles: [],
    viewW: 0,
    viewH: 0,
    failed: false,
  };

  function ease(t) {
    const x = Math.min(1, Math.max(0, t));
    return x * x * (3 - 2 * x);
  }

  function lightScreenPoint(view) {
    if (!mainCharacter) return null;

    const m = drawingContext.getTransform();
    const pd = pixelDensity();
    const c = mainCharacter.center;

    const sx = (m.a * c.x + m.c * c.y + m.e) / pd;
    const sy = (m.b * c.x + m.d * c.y + m.f) / pd;

    return { x: sx - view.x, y: sy - view.y };
  }

  function enemyTension() {
    if (!mainCharacter || !enemies || enemies.length === 0) return 0;

    const c = mainCharacter.center;
    let nearest = Infinity;

    for (const enemy of enemies) {
      const e = boxCenter(enemy);
      if (!isFinite(e.x) || !isFinite(e.y)) continue;
      nearest = Math.min(nearest, Math.hypot(c.x - e.x, c.y - e.y));
    }

    if (!isFinite(nearest)) return 0;

    return Math.min(1, Math.max(0, 1 - nearest / CFG.tensionRange));
  }

  function updateLight(dt, t) {
    const target = enemyTension();
    state.tension += (target - state.tension) * Math.min(1, dt * CFG.tensionEase);

    const tension = state.tension;
    const breathRate = CFG.breathSpeed * (1 + tension * 1.8);
    const breath = 1 + CFG.breathAmount * Math.sin(t * breathRate * Math.PI * 2);
    const flicker = 1 - CFG.flickerAmount + CFG.flickerAmount * 2 * noise(t * 2.2, 40);
    const shrink = 1 - CFG.tensionShrink * tension;

    const desired = CFG.baseRadius * shrink * breath * flicker;
    state.radius += (desired - state.radius) * Math.min(1, dt * CFG.radiusEase);
  }

  function paintDarkness(view, point) {
    const ctx = drawingContext;

    ctx.save();

    const gradient = ctx.createRadialGradient(point.x, point.y, 0, point.x, point.y, state.radius);
    for (let i = 0; i <= CFG.gradientSteps; i++) {
      const s = i / CFG.gradientSteps;
      const alpha = CFG.ambientDarkness * Math.pow(ease(s), 1.6);
      gradient.addColorStop(s, `rgba(0, 0, 0, ${alpha.toFixed(4)})`);
    }

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, view.w, view.h);

    const cx = view.w / 2;
    const cy = view.h / 2;
    const vignette = ctx.createRadialGradient(
      cx,
      cy,
      Math.min(view.w, view.h) * 0.3,
      cx,
      cy,
      Math.max(view.w, view.h) * 0.75
    );
    vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
    vignette.addColorStop(1, `rgba(0, 0, 0, ${CFG.vignetteStrength})`);
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, view.w, view.h);

    ctx.restore();
  }

  function newParticle(view) {
    return {
      x: Math.random() * view.w,
      y: Math.random() * view.h,
      depth: 0.25 + Math.random() * 0.75,
      size: 1 + Math.random() * 1.2,
      seed: Math.random() * 1000,
      drift: 4 + Math.random() * 10,
    };
  }

  function syncPools(view) {
    const particleTarget = Math.min(
      PARTICLES.maxCount,
      Math.max(PARTICLES.minCount, Math.round((view.w * view.h) / PARTICLES.areaPerParticle))
    );

    if (state.viewW > 0 && state.viewH > 0) {
      if (state.viewW !== view.w || state.viewH !== view.h) {
        const sx = view.w / state.viewW;
        const sy = view.h / state.viewH;
        for (const p of state.particles) {
          p.x *= sx;
          p.y *= sy;
        }
      }
    }

    state.viewW = view.w;
    state.viewH = view.h;

    while (state.particles.length < particleTarget) state.particles.push(newParticle(view));
    if (state.particles.length > particleTarget) state.particles.length = particleTarget;
  }

  function playerDelta() {
    const c = mainCharacter.center;
    let dx = 0;
    let dy = 0;

    if (state.lastPlayer) {
      dx = c.x - state.lastPlayer.x;
      dy = c.y - state.lastPlayer.y;
      if (Math.abs(dx) > 200 || Math.abs(dy) > 200) {
        dx = 0;
        dy = 0;
      }
    }

    state.lastPlayer = { x: c.x, y: c.y };

    return { dx, dy };
  }

  function paintParticles(view, point, dt, t, dx, dy) {
    const ctx = drawingContext;
    const gust = Math.sin(t * 0.25) * 3;
    const lightRadius = state.radius * PARTICLES.lightRadiusFactor;
    const margin = 6;
    const [r, g, b] = PARTICLES.color;

    ctx.save();

    for (const p of state.particles) {
      const vx = (noise(p.seed, t * 0.12) - 0.5) * p.drift * 2 + gust * p.depth;
      const vy = (noise(p.seed + 50, t * 0.17) - 0.5) * p.drift * 0.8 + 2.5 * p.depth;

      p.x += vx * dt - dx * p.depth * PARTICLES.parallax;
      p.y += vy * dt - dy * p.depth * PARTICLES.parallax;

      if (p.x < -margin) p.x = view.w + margin;
      if (p.x > view.w + margin) p.x = -margin;
      if (p.y < -margin) p.y = view.h + margin;
      if (p.y > view.h + margin) p.y = -margin;

      const distance = Math.hypot(p.x - point.x, p.y - point.y);
      const light = Math.pow(Math.max(0, 1 - distance / lightRadius), 1.6);
      const twinkle = 0.6 + 0.4 * noise(p.seed + 200, t * 0.9);
      const alpha = (PARTICLES.baseAlpha + PARTICLES.lightAlpha * light) * twinkle * p.depth;

      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(4)})`;
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }

    ctx.restore();
  }

  window.getLightScreenPoint = function (view) {
    try {
      return lightScreenPoint(view);
    } catch (error) {
      console.warn("Iluminação: falha ao calcular o ponto de luz", error);
      return null;
    }
  };

  window.renderAtmosphere = function (view, point) {
    if (!point || state.failed) return;

    try {
      const t = millis() / 1000;
      const dt = Math.min(deltaTime, 50) / 1000;

      syncPools(view);
      updateLight(dt, t);

      const { dx, dy } = playerDelta();

      push();
      drawingContext.beginPath();
      drawingContext.rect(view.x, view.y, view.w, view.h);
      drawingContext.clip();
      translate(view.x, view.y);

      paintDarkness(view, point);
      paintParticles(view, point, dt, t, dx, dy);

      pop();
    } catch (error) {
      state.failed = true;
      console.warn("Iluminação desativada por erro:", error);
    }
  };

  window.resetLighting = function () {
    state.radius = CFG.baseRadius;
    state.tension = 0;
    state.lastPlayer = null;
    state.particles = [];
    state.viewW = 0;
    state.viewH = 0;
    state.failed = false;
  };
})();