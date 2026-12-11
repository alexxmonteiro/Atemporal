const TITLE_SPRITE_FILE = "assets/sprites/title-screen.png";

const TITLE_REFERENCE = Object.freeze({ width: 852, height: 480 });

const TITLE_OPTIONS = Object.freeze(["Iniciar", "Sair"]);

const TITLE_TEXT = "4TEMP<>RAL;";

const TITLE_YELLOW = Object.freeze([255, 204, 0]);

const TITLE_LAYOUT = Object.freeze({
  textX: 48 / 852,
  titleY: 80 / 480,
  titleSize: 46,
  optionsY: [217 / 480, 263 / 480],
  optionSize: 28,
  lampX: 672,
  lampY: 190,
  lampRadius: 520,
});

const TITLE_DUST_COUNT = 120;
const TITLE_FADE_IN_MS = 900;
const TITLE_FADE_OUT_MS = 500;
const GAME_START_FADE_MS = 1500;

const titleAssets = {
  background: null,
};

const titleRuntime = {
  selectedIndex: 0,
  particles: [],
  startedAt: 0,
  leaving: false,
  leaveStartedAt: 0,
  quit: false,
  gameStartFadeAt: -1,
};

async function loadTitleAssets() {
  try {
    titleAssets.background = await loadImage(TITLE_SPRITE_FILE);
  } catch (error) {
    titleAssets.background = null;
    console.warn(`Sprite da tela de título não carregado: ${TITLE_SPRITE_FILE}`);
  }
}

function createDustParticle(randomizeY) {
  return {
    x: random(width),
    y: randomizeY ? random(height) : -10,
    depth: random(0.3, 1),
    size: random() < 0.2 ? 3 : 2,
    seed: random(1000),
    drift: random(6, 18),
  };
}

function openTitleScreen() {
  gameState = GameState.TITLE;
  titleRuntime.selectedIndex = 0;
  titleRuntime.leaving = false;
  titleRuntime.quit = false;
  titleRuntime.gameStartFadeAt = -1;
  titleRuntime.startedAt = millis();
  titleRuntime.particles = [];

  for (let i = 0; i < TITLE_DUST_COUNT; i++) {
    titleRuntime.particles.push(createDustParticle(true));
  }
}

function confirmTitleOption() {
  titleRuntime.leaving = true;
  titleRuntime.leaveStartedAt = millis();
}

function finishTitleLeaving() {
  titleRuntime.leaving = false;

  if (titleRuntime.selectedIndex === 0) {
    gameState = GameState.PLAYING;
    mainCharacter.isFrozen = false;
    titleRuntime.gameStartFadeAt = millis();
    return;
  }

  titleRuntime.quit = true;
  window.open("", "_self");
  window.close();
}

function drawGameStartFade() {
  if (titleRuntime.gameStartFadeAt < 0) return;

  const progress = (millis() - titleRuntime.gameStartFadeAt) / GAME_START_FADE_MS;

  if (progress >= 1) {
    titleRuntime.gameStartFadeAt = -1;
    return;
  }

  push();
  noStroke();
  rectMode(CORNER);
  fill(0, (1 - progress) * 255);
  rect(0, 0, width, height);
  pop();
}

function handleTitleInput() {
  if (titleRuntime.leaving || titleRuntime.quit) return;

  const delta = getNavigationDelta();

  if (delta !== 0) {
    titleRuntime.selectedIndex = wrapIndex(
      titleRuntime.selectedIndex,
      delta,
      TITLE_OPTIONS.length
    );
    return;
  }

  if (isEnterPressed()) confirmTitleOption();
}

function getTitleView() {
  const scale = Math.min(
    width / TITLE_REFERENCE.width,
    height / TITLE_REFERENCE.height
  );
  const drawWidth = TITLE_REFERENCE.width * scale;
  const drawHeight = TITLE_REFERENCE.height * scale;

  return {
    scale,
    x: width - drawWidth,
    y: (height - drawHeight) / 2,
    w: drawWidth,
    h: drawHeight,
  };
}

function titleLightFlicker(t) {
  let level = 0.78 + 0.18 * noise(t * 1.6);
  const surge = noise(t * 9 + 100);

  if (surge > 0.78) level *= map(surge, 0.78, 1, 1, 0.35);

  return constrain(level, 0.15, 1);
}

function updateAndDrawDust(lampX, lampY, lampRadius, flicker, t) {
  const dt = Math.min(deltaTime, 50) / 1000;
  const gust = Math.sin(t * 0.3) * 4;

  noStroke();
  rectMode(CORNER);

  for (let i = 0; i < titleRuntime.particles.length; i++) {
    const p = titleRuntime.particles[i];

    const dx = p.x - lampX;
    const dy = p.y - lampY;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const light = Math.pow(Math.max(0, 1 - distance / lampRadius), 2);

    const vx = (noise(p.seed, t * 0.15) - 0.5) * p.drift * 2 + gust * p.depth;
    const vy =
      4 * p.depth +
      (noise(p.seed + 50, t * 0.2) - 0.5) * 8 -
      light * 10 * p.depth;

    p.x += vx * dt;
    p.y += vy * dt;

    if (p.x < -10) p.x = width + 10;
    if (p.x > width + 10) p.x = -10;
    if (p.y > height + 10) {
      titleRuntime.particles[i] = createDustParticle(false);
      continue;
    }
    if (p.y < -20) p.y = height + 10;

    const twinkle = 0.6 + 0.4 * noise(p.seed + 200, t * 1.2);
    const alpha = (28 + 200 * light * flicker) * twinkle * p.depth;
    const warm = light * flicker;

    fill(
      200 + 55 * warm,
      190 + 30 * warm,
      170 + 0 * warm,
      constrain(alpha, 0, 255)
    );
    rect(Math.round(p.x), Math.round(p.y), p.size, p.size);
  }
}

function drawLightingMask(lampX, lampY, lampRadius, flicker) {
  const ctx = drawingContext;
  const darkness = 1 - flicker;

  ctx.save();

  const lampGradient = ctx.createRadialGradient(
    lampX,
    lampY,
    lampRadius * 0.06,
    lampX,
    lampY,
    lampRadius
  );
  lampGradient.addColorStop(0, `rgba(0, 0, 0, ${0.04 + 0.35 * darkness})`);
  lampGradient.addColorStop(0.45, `rgba(0, 0, 0, ${0.5 + 0.2 * darkness})`);
  lampGradient.addColorStop(1, "rgba(0, 0, 0, 0.92)");
  ctx.fillStyle = lampGradient;
  ctx.fillRect(0, 0, width, height);

  const vignette = ctx.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.25,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.75
  );
  vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
  vignette.addColorStop(1, "rgba(0, 0, 0, 0.7)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);

  ctx.globalCompositeOperation = "lighter";

  const glow = ctx.createRadialGradient(
    lampX,
    lampY,
    0,
    lampX,
    lampY,
    lampRadius * 0.55
  );
  glow.addColorStop(0, `rgba(255, 205, 120, ${0.22 * flicker})`);
  glow.addColorStop(0.5, `rgba(180, 130, 60, ${0.08 * flicker})`);
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  ctx.restore();
}

function drawTitleLogo(x, y, size) {
  textSize(size);
  textAlign(LEFT, CENTER);
  noStroke();
  fill(TITLE_YELLOW[0], TITLE_YELLOW[1], TITLE_YELLOW[2]);
  text(TITLE_TEXT, x, y);
}

function drawTitleOptions(x, view) {
  const size = TITLE_LAYOUT.optionSize * view.scale;

  textSize(size);
  textAlign(LEFT, CENTER);
  noStroke();

  TITLE_OPTIONS.forEach((name, i) => {
    const selected = i === titleRuntime.selectedIndex;
    const label = selected ? `> ${name} <` : name;
    const y = view.y + TITLE_LAYOUT.optionsY[i] * view.h;

    if (selected) fill(TITLE_YELLOW[0], TITLE_YELLOW[1], TITLE_YELLOW[2]);
    else fill(255);

    text(label, x, y);
  });
}

function drawQuitScreen() {
  background(0);
  noStroke();
  fill(255);
  textFont(FONT_FAMILY);
  textSize(Math.max(16, Math.min(width, height) * 0.04));
  textAlign(CENTER, CENTER);
  text("Obrigado por jogar. Você já pode fechar esta aba.", width / 2, height / 2);
}

function drawTitleScreen() {
  if (titleRuntime.quit) {
    drawQuitScreen();
    return;
  }

  const t = millis() / 1000;
  const view = getTitleView();
  const lampX = view.x + TITLE_LAYOUT.lampX * view.scale;
  const lampY = view.y + TITLE_LAYOUT.lampY * view.scale;
  const lampRadius = TITLE_LAYOUT.lampRadius * view.scale;
  const flicker = titleLightFlicker(t);

  push();

  noStroke();
  fill(0);
  rectMode(CORNER);
  rect(0, 0, width, height);

  drawingContext.imageSmoothingEnabled = false;
  noSmooth();

  if (titleAssets.background) {
    imageMode(CORNER);
    image(titleAssets.background, view.x, view.y, view.w, view.h);
  }

  drawLightingMask(lampX, lampY, lampRadius, flicker);
  updateAndDrawDust(lampX, lampY, lampRadius, flicker, t);

  textFont(FONT_FAMILY);

  const textX = width * TITLE_LAYOUT.textX;
  drawTitleLogo(
    textX,
    view.y + TITLE_LAYOUT.titleY * view.h,
    TITLE_LAYOUT.titleSize * view.scale
  );
  drawTitleOptions(textX, view);

  const fadeIn = constrain((millis() - titleRuntime.startedAt) / TITLE_FADE_IN_MS, 0, 1);
  if (fadeIn < 1) {
    noStroke();
    fill(0, (1 - fadeIn) * 255);
    rect(0, 0, width, height);
  }

  if (titleRuntime.leaving) {
    const fadeOut = constrain(
      (millis() - titleRuntime.leaveStartedAt) / TITLE_FADE_OUT_MS,
      0,
      1
    );
    noStroke();
    fill(0, fadeOut * 255);
    rect(0, 0, width, height);

    if (fadeOut >= 1) {
      pop();
      finishTitleLeaving();
      return;
    }
  }

  pop();
}