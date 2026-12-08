(function () {
  const CFG = Object.freeze({
    ambient: 0.95,
    targetY: 0.5,
    radiusFactor: 0.62,
    breathSpeed: 0.35,
    breathAmount: 0.025,
    vignette: 0.5,
    glowAlpha: 0.1,
    glowColor: [200, 212, 228],
    jitter: 0.04,
    intensityEase: 0.55,
    firstFlickerMs: [1200, 2600],
    flickerGapMs: [3500, 9000],
    flickerPulses: [2, 5],
    dipChance: 0.3,
    gradientSteps: 14,
  });

  const DUST = Object.freeze({
    areaPerParticle: 5200,
    minCount: 40,
    maxCount: 140,
    baseAlpha: 0.09,
    lightAlpha: 0.38,
    parallax: 0.6,
    color: [215, 205, 190],
  });

  const FLASH = Object.freeze({
    enemyStepMs: 70,
    enemyPattern: [1, 0.15, 1, 0.15, 0.6],
    playerDurationMs: 420,
    playerStepMs: 60,
    playerPeak: 0.85,
    playerDimBlink: 0.35,
  });

  const state = {
    enemy: null,
    intensity: 1,
    sequence: [],
    sequenceStart: 0,
    sequenceEnd: 0,
    nextFlickerAt: 0,
    buffer: null,
    bufferCtx: null,
    particles: [],
    lastFrame: -1,
    failed: false,
  };

  const flash = {
    enemy: null,
    enemyHp: 0,
    playerHp: 0,
    enemyStartedAt: -1,
    playerStartedAt: -1,
    lastFrame: -10,
    silhouette: null,
    silhouetteCtx: null,
    failed: false,
  };

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function ease(t) {
    const x = Math.min(1, Math.max(0, t));
    return x * x * (3 - 2 * x);
  }

  function resetFlicker(now) {
    state.sequence = [];
    state.intensity = 1;
    state.nextFlickerAt = now + rand(CFG.firstFlickerMs[0], CFG.firstFlickerMs[1]);
  }

  function buildSequence(now) {
    const pulses = Math.round(rand(CFG.flickerPulses[0], CFG.flickerPulses[1]));
    const sequence = [];
    let cursor = 0;

    for (let i = 0; i < pulses; i++) {
      const dim = rand(40, 110);
      sequence.push({ from: cursor, to: cursor + dim, level: rand(0.05, 0.5) });
      cursor += dim;

      const on = rand(30, 90);
      sequence.push({ from: cursor, to: cursor + on, level: 1 });
      cursor += on;
    }

    if (Math.random() < CFG.dipChance) {
      const dip = rand(150, 260);
      sequence.push({ from: cursor, to: cursor + dip, level: 0.1 });
      cursor += dip;
    }

    state.sequence = sequence;
    state.sequenceStart = now;
    state.sequenceEnd = cursor;
  }

  function flickerTarget(now) {
    if (state.sequence.length === 0) {
      if (now >= state.nextFlickerAt) buildSequence(now);
      return 1;
    }

    const local = now - state.sequenceStart;

    if (local >= state.sequenceEnd) {
      state.sequence = [];
      state.nextFlickerAt = now + rand(CFG.flickerGapMs[0], CFG.flickerGapMs[1]);
      return 1;
    }

    for (const step of state.sequence) {
      if (local >= step.from && local < step.to) return step.level;
    }

    return 1;
  }

  function updateIntensity(now, t) {
    const target = flickerTarget(now);
    state.intensity += (target - state.intensity) * CFG.intensityEase;

    const jitter = 1 - CFG.jitter + CFG.jitter * 2 * noise(t * 3.1, 7);
    return Math.min(1, Math.max(0.05, state.intensity * jitter));
  }

  function ensureBuffer(w, h) {
    const pd = pixelDensity();
    const bw = Math.max(1, Math.round(w * pd));
    const bh = Math.max(1, Math.round(h * pd));

    if (!state.buffer) {
      state.buffer = document.createElement("canvas");
      state.bufferCtx = state.buffer.getContext("2d");
    }

    if (state.buffer.width !== bw || state.buffer.height !== bh) {
      state.buffer.width = bw;
      state.buffer.height = bh;
    }

    state.bufferCtx.setTransform(pd, 0, 0, pd, 0, 0);
  }

  function lightGeometry(layout, t) {
    const w = layout.game.w;
    const h = layout.game.h;
    const spriteSize = BATTLE_REF.sprite.h * BATTLE_ENEMY_SPRITE_ANIM.size * layout.scale;
    const breath = 1 + CFG.breathAmount * Math.sin(t * CFG.breathSpeed * Math.PI * 2);

    return {
      x: w / 2,
      y: h * CFG.targetY,
      radius: spriteSize * CFG.radiusFactor * breath,
    };
  }

  function paintDarkness(layout, light, intensity) {
    const g = state.bufferCtx;
    const w = layout.game.w;
    const h = layout.game.h;

    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    g.clearRect(0, 0, w, h);
    g.fillStyle = `rgba(0, 0, 0, ${CFG.ambient})`;
    g.fillRect(0, 0, w, h);

    g.globalCompositeOperation = "destination-out";

    const gradient = g.createRadialGradient(light.x, light.y, 0, light.x, light.y, light.radius);
    for (let i = 0; i <= CFG.gradientSteps; i++) {
      const s = i / CFG.gradientSteps;
      const alpha = Math.pow(1 - ease(s), 1.3);
      gradient.addColorStop(s, `rgba(0, 0, 0, ${alpha.toFixed(4)})`);
    }

    g.globalAlpha = Math.min(1, intensity);
    g.fillStyle = gradient;
    g.fillRect(0, 0, w, h);

    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;

    const vignette = g.createRadialGradient(
      w / 2,
      h / 2,
      Math.min(w, h) * 0.35,
      w / 2,
      h / 2,
      Math.max(w, h) * 0.8
    );
    vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
    vignette.addColorStop(1, `rgba(0, 0, 0, ${CFG.vignette})`);
    g.fillStyle = vignette;
    g.fillRect(0, 0, w, h);
  }

  function paintGlow(layout, light, intensity) {
    const ctx = drawingContext;
    const view = layout.game;
    const [r, g, b] = CFG.glowColor;
    const alpha = CFG.glowAlpha * intensity;

    ctx.save();
    ctx.beginPath();
    ctx.rect(view.x, view.y, view.w, view.h);
    ctx.clip();
    ctx.translate(view.x, view.y);
    ctx.globalCompositeOperation = "lighter";

    const gradient = ctx.createRadialGradient(light.x, light.y, 0, light.x, light.y, light.radius);
    for (let i = 0; i <= CFG.gradientSteps; i++) {
      const s = i / CFG.gradientSteps;
      const a = alpha * Math.pow(1 - ease(s), 1.6);
      gradient.addColorStop(s, `rgba(${r}, ${g}, ${b}, ${a.toFixed(4)})`);
    }

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.restore();
  }

  function newParticle() {
    return {
      x: Math.random(),
      y: Math.random(),
      depth: 0.3 + Math.random() * 0.7,
      size: 1 + Math.random() * 1.2,
      seed: Math.random() * 1000,
      drift: 0.004 + Math.random() * 0.01,
    };
  }

  function syncParticles(view) {
    const target = Math.min(
      DUST.maxCount,
      Math.max(DUST.minCount, Math.round((view.w * view.h) / DUST.areaPerParticle))
    );

    while (state.particles.length < target) state.particles.push(newParticle());
    if (state.particles.length > target) state.particles.length = target;
  }

  function paintDust(layout, light, intensity, dt, t) {
    const ctx = drawingContext;
    const view = layout.game;
    const [r, g, b] = DUST.color;
    const unit = Math.max(1, layout.scale);
    const reach = light.radius * 1.15;

    ctx.save();
    ctx.beginPath();
    ctx.rect(view.x, view.y, view.w, view.h);
    ctx.clip();
    ctx.translate(view.x, view.y);

    for (const p of state.particles) {
      const vx = (noise(p.seed, t * 0.12) - 0.5) * p.drift * 2;
      const vy = (noise(p.seed + 50, t * 0.17) - 0.5) * p.drift * 0.8 + p.drift * 0.35 * p.depth;

      p.x += vx * dt * DUST.parallax * 10;
      p.y += vy * dt * DUST.parallax * 10;

      if (p.x < -0.02) p.x = 1.02;
      if (p.x > 1.02) p.x = -0.02;
      if (p.y < -0.02) p.y = 1.02;
      if (p.y > 1.02) p.y = -0.02;

      const px = p.x * view.w;
      const py = p.y * view.h;
      const distance = Math.hypot(px - light.x, py - light.y);
      const lit = Math.pow(Math.max(0, 1 - distance / reach), 1.5) * intensity;
      const twinkle = 0.6 + 0.4 * noise(p.seed + 200, t * 0.9);
      const alpha = (DUST.baseAlpha + DUST.lightAlpha * lit) * twinkle * p.depth;

      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(4)})`;
      ctx.fillRect(Math.round(px), Math.round(py), p.size * unit, p.size * unit);
    }

    ctx.restore();
  }

  function trackDamage(now) {
    const enemy = battle.enemy;
    const stale = flash.enemy !== enemy || frameCount - flash.lastFrame > 3;

    if (stale) {
      flash.enemy = enemy;
      flash.enemyHp = enemy.hp;
      flash.playerHp = mainCharacter.hp;
      flash.enemyStartedAt = -1;
      flash.playerStartedAt = -1;
    } else {
      if (enemy.hp < flash.enemyHp) flash.enemyStartedAt = now;
      if (mainCharacter.hp < flash.playerHp) flash.playerStartedAt = now;
      flash.enemyHp = enemy.hp;
      flash.playerHp = mainCharacter.hp;
    }

    flash.lastFrame = frameCount;
  }

  function silhouetteSource(image) {
    return image.canvas || image.elt || null;
  }

  function paintEnemyFlash(layout, now) {
    if (flash.enemyStartedAt < 0) return;

    const elapsed = now - flash.enemyStartedAt;
    const step = Math.floor(elapsed / FLASH.enemyStepMs);

    if (step >= FLASH.enemyPattern.length) {
      flash.enemyStartedAt = -1;
      return;
    }

    const set = battleEnemySpriteSetFor(battle.enemy);
    if (!set || !set.damage) return;

    const source = silhouetteSource(set.damage);
    if (!source) return;

    const frameSize = BATTLE_ENEMY_SPRITE_ANIM.frameSize;

    if (!flash.silhouette) {
      flash.silhouette = document.createElement("canvas");
      flash.silhouetteCtx = flash.silhouette.getContext("2d");
    }

    if (flash.silhouette.width !== frameSize) {
      flash.silhouette.width = frameSize;
      flash.silhouette.height = frameSize;
    }

    const s = flash.silhouetteCtx;
    s.globalCompositeOperation = "source-over";
    s.clearRect(0, 0, frameSize, frameSize);
    s.drawImage(source, 0, 0, frameSize, frameSize, 0, 0, frameSize, frameSize);
    s.globalCompositeOperation = "source-atop";
    s.fillStyle = "#ffffff";
    s.fillRect(0, 0, frameSize, frameSize);
    s.globalCompositeOperation = "source-over";

    const box = battleRect(layout, BATTLE_REF.sprite);
    const size = box.h * BATTLE_ENEMY_SPRITE_ANIM.size;
    const dx = layout.game.x + (layout.game.w - size) / 2;
    const dy = layout.game.y + (layout.game.h - size) / 2;

    const ctx = drawingContext;
    ctx.save();
    ctx.beginPath();
    ctx.rect(layout.game.x, layout.game.y, layout.game.w, layout.game.h);
    ctx.clip();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = FLASH.enemyPattern[step];
    ctx.drawImage(flash.silhouette, dx, dy, size, size);
    ctx.restore();
  }

  function paintPlayerFlash(layout, now) {
    if (flash.playerStartedAt < 0) return;

    const elapsed = now - flash.playerStartedAt;

    if (elapsed >= FLASH.playerDurationMs) {
      flash.playerStartedAt = -1;
      return;
    }

    const fade = 1 - elapsed / FLASH.playerDurationMs;
    const blink = Math.floor(elapsed / FLASH.playerStepMs) % 2 === 0 ? 1 : FLASH.playerDimBlink;
    const alpha = FLASH.playerPeak * fade * blink;

    const ctx = drawingContext;
    ctx.save();
    ctx.globalAlpha = Math.min(1, Math.max(0, alpha));
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(layout.game.x, layout.game.y, layout.game.w, layout.game.h);
    ctx.restore();
  }

  window.resetBattleLighting = function () {
    state.enemy = null;
    state.particles = [];
    state.sequence = [];
    state.intensity = 1;
    state.failed = false;
    flash.enemy = null;
    flash.enemyStartedAt = -1;
    flash.playerStartedAt = -1;
    flash.failed = false;
  };

  window.renderBattleLighting = function (layout) {
    if (state.failed || state.lastFrame === frameCount) return;
    state.lastFrame = frameCount;

    try {
      const view = layout.game;
      const now = millis();
      const t = now / 1000;
      const dt = Math.min(deltaTime, 50) / 1000;

      if (state.enemy !== battle.enemy) {
        state.enemy = battle.enemy;
        resetFlicker(now);
      }

      syncParticles(view);

      const intensity = updateIntensity(now, t);
      const light = lightGeometry(layout, t);

      ensureBuffer(view.w, view.h);
      paintDarkness(layout, light, intensity);

      const ctx = drawingContext;
      ctx.save();
      ctx.beginPath();
      ctx.rect(view.x, view.y, view.w, view.h);
      ctx.clip();
      ctx.drawImage(state.buffer, view.x, view.y, view.w, view.h);
      ctx.restore();

      paintGlow(layout, light, intensity);
      paintDust(layout, light, intensity, dt, t);
    } catch (error) {
      state.failed = true;
      console.warn("Iluminação de batalha desativada por erro:", error);
    }
  };

  window.renderBattleFlashes = function (layout) {
    if (flash.failed || !battle.enemy) return;

    try {
      const now = millis();
      trackDamage(now);
      paintEnemyFlash(layout, now);
      paintPlayerFlash(layout, now);
    } catch (error) {
      flash.failed = true;
      console.warn("Flash de dano desativado por erro:", error);
    }
  };

  function install() {
    if (typeof window.drawBattleSprite !== "function") return false;
    if (window.drawBattleSprite.__lit) return true;

    const original = window.drawBattleSprite;
    const wrapped = function (layout) {
      original(layout);
      window.renderBattleLighting(layout);
      window.renderBattleFlashes(layout);
    };

    wrapped.__lit = true;
    window.drawBattleSprite = wrapped;
    return true;
  }

  if (!install()) window.addEventListener("load", install);
})();