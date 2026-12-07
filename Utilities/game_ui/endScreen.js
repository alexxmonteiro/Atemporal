const ENDING_SPRITE_FILE = "../../assets/sprites/cutscenes/the-end.png";

const ENDING_REFERENCE = Object.freeze({ width: 852, height: 480 });

const FINAL_BOSS_NAME = "Robô";

const ENDING_CREDITS = Object.freeze(["Alex Monteiro;", "João Silva;", "Witor Lucas;"]);

const ENDING_PROMPT_TEXT = "Aperte enter para continuar";

const ENDING_YELLOW = Object.freeze([255, 204, 0]);

const ENDING_LAYOUT = Object.freeze({
  creditsX: 48 / 852,
  creditsY: [60 / 480, 89 / 480, 118 / 480],
  creditSize: 20,
  promptX: 0.5,
  promptY: 424 / 480,
  promptSize: 12,
});

const ENDING_FADE_OUT_MS = 1200;
const ENDING_FADE_IN_MS = 1200;
const ENDING_LEAVE_MS = 700;

const EndingPhase = Object.freeze({
  FADE_OUT: "FADE_OUT",
  FADE_IN: "FADE_IN",
  HOLD: "HOLD",
  LEAVING: "LEAVING",
});

const endingAssets = {
  background: null,
};

const endingRuntime = {
  phase: EndingPhase.FADE_OUT,
  phaseStartedAt: 0,
};

async function loadEndingAssets() {
  try {
    endingAssets.background = await loadImage(ENDING_SPRITE_FILE);
  } catch (error) {
    endingAssets.background = null;
    console.warn(`Sprite da tela final não carregado: ${ENDING_SPRITE_FILE}`);
  }
}

function isFinalBoss(enemy) {
  return Boolean(enemy) && enemy.name === FINAL_BOSS_NAME;
}

function setEndingPhase(phase) {
  endingRuntime.phase = phase;
  endingRuntime.phaseStartedAt = millis();
}

function startEndingSequence() {
  battle.finished = true;
  battle.isPlayerTurn = false;
  battle.log = `Você derrotou o ${battle.enemy.name}!`;
  mainCharacter.isFrozen = true;
  gameState = GameState.ENDING;
  setEndingPhase(EndingPhase.FADE_OUT);
}

function resetBattleState() {
  Object.assign(battle, {
    state: BattleMenu.MAIN,
    selectedIndex: 0,
    subIndex: 0,
    bagIndex: 0,
    enemy: null,
    log: "Um inimigo apareceu!",
    isPlayerTurn: true,
    finished: false,
    levelUpMessage: "",
  });
}

function resetMenuState() {
  menu.selectedIndex = 0;
  menu.subIndex = 0;
  menuSlide.progress = 0;
  menuSlide.eased = 0;
}

function restartFromEnding() {
  resetBattleState();
  resetMenuState();
  resetGameToStart();
  mainCharacter.isFrozen = false;
  openTitleScreen();
}

function handleEndingInput() {
  if (endingRuntime.phase !== EndingPhase.HOLD) return;
  if (!isEnterPressed()) return;
  setEndingPhase(EndingPhase.LEAVING);
}

function getEndingView() {
  const scale = Math.min(
    width / ENDING_REFERENCE.width,
    height / ENDING_REFERENCE.height
  );
  const drawWidth = ENDING_REFERENCE.width * scale;
  const drawHeight = ENDING_REFERENCE.height * scale;

  return {
    scale,
    x: (width - drawWidth) / 2,
    y: (height - drawHeight) / 2,
    w: drawWidth,
    h: drawHeight,
  };
}

function drawEndingBackdrop(showPrompt) {
  const view = getEndingView();

  noStroke();
  fill(0);
  rectMode(CORNER);
  rect(0, 0, width, height);

  drawingContext.imageSmoothingEnabled = false;
  noSmooth();

  if (endingAssets.background) {
    imageMode(CORNER);
    image(endingAssets.background, view.x, view.y, view.w, view.h);
  }

  textFont(FONT_FAMILY);
  noStroke();

  textSize(ENDING_LAYOUT.creditSize * view.scale);
  textAlign(LEFT, CENTER);
  fill(ENDING_YELLOW[0], ENDING_YELLOW[1], ENDING_YELLOW[2]);

  ENDING_CREDITS.forEach((name, i) => {
    text(
      name,
      view.x + ENDING_LAYOUT.creditsX * view.w,
      view.y + ENDING_LAYOUT.creditsY[i] * view.h
    );
  });

  if (showPrompt) {
    textSize(ENDING_LAYOUT.promptSize * view.scale);
    textAlign(CENTER, CENTER);
    fill(255);
    text(
      ENDING_PROMPT_TEXT,
      view.x + ENDING_LAYOUT.promptX * view.w,
      view.y + ENDING_LAYOUT.promptY * view.h
    );
  }
}

function drawBlackOverlay(alpha) {
  noStroke();
  fill(0, constrain(alpha, 0, 1) * 255);
  rectMode(CORNER);
  rect(0, 0, width, height);
}

function drawEndingScreen() {
  const elapsed = millis() - endingRuntime.phaseStartedAt;

  push();

  if (endingRuntime.phase === EndingPhase.FADE_OUT) {
    drawBattleArena();
    drawBlackOverlay(elapsed / ENDING_FADE_OUT_MS);

    if (elapsed >= ENDING_FADE_OUT_MS) setEndingPhase(EndingPhase.FADE_IN);
  } else if (endingRuntime.phase === EndingPhase.FADE_IN) {
    drawEndingBackdrop(false);
    drawBlackOverlay(1 - elapsed / ENDING_FADE_IN_MS);

    if (elapsed >= ENDING_FADE_IN_MS) setEndingPhase(EndingPhase.HOLD);
  } else if (endingRuntime.phase === EndingPhase.HOLD) {
    drawEndingBackdrop(true);
  } else {
    drawEndingBackdrop(true);
    drawBlackOverlay(elapsed / ENDING_LEAVE_MS);

    if (elapsed >= ENDING_LEAVE_MS) {
      pop();
      restartFromEnding();
      return;
    }
  }

  pop();
}