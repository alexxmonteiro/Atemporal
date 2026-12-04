const DOOR_SPRITE_PATH = "../../assets/sprites/";
const DOOR_CUTSCENE_PATH = "../../assets/sprites/cutscenes/";

const DOOR_SPRITE_FILES = Object.freeze({
  front: "door-front.png",
  back: "door-back.png",
});

const DOOR_CUTSCENE_FILES = Object.freeze({
  r: [
    "door-cutscene-r.png",
    "door-cutscene-opening-r.png",
    "door-cutscene-walking-r.png",
  ],
  l: [
    "door-cutscene-l.png",
    "door-opening-cutscene-l.png",
    "door-walking-cutscene-l.png",
  ],
});

const DOOR_CUTSCENE_TIMING = Object.freeze({
  frameWidth: 426,
  fps: [6, 10, 8],
  fadeInMs: 400,
  fadeOutMs: 600,
  revealMs: 400,
});

const doorSprites = { front: null, back: null };

const doorCutsceneSheets = { r: [], l: [] };

const doorCutsceneRuntime = {
  door: null,
  orientation: "r",
  startedAt: 0,
  durations: [],
  totalMs: 0,
};

let doorRevealStartedAt = -1;

async function loadDoorAssets() {
  for (const [key, file] of Object.entries(DOOR_SPRITE_FILES)) {
    try {
      doorSprites[key] = await loadImage(DOOR_SPRITE_PATH + file);
    } catch (error) {
      doorSprites[key] = null;
      console.warn(`Sprite de porta não carregado: ${file}`);
    }
  }

  for (const [orientation, files] of Object.entries(DOOR_CUTSCENE_FILES)) {
    doorCutsceneSheets[orientation] = [];

    for (const file of files) {
      try {
        doorCutsceneSheets[orientation].push(await loadImage(DOOR_CUTSCENE_PATH + file));
      } catch (error) {
        doorCutsceneSheets[orientation].push(null);
        console.warn(`Animação de porta não carregada: ${file}`);
      }
    }
  }
}

function getDoorSprite(door) {
  return door.isBackView ? doorSprites.back : doorSprites.front;
}

function doorSheetFrameCount(sheet) {
  return Math.max(1, Math.round(sheet.width / DOOR_CUTSCENE_TIMING.frameWidth));
}

function startDoorCutscene(door) {
  const orientation = door.cutsceneOrientation;
  const sheets = doorCutsceneSheets[orientation];

  if (sheets.length === 0 || sheets.some(sheet => !sheet)) {
    changeLevel(door.direction);
    return;
  }

  const durations = sheets.map(
    (sheet, i) => (doorSheetFrameCount(sheet) / DOOR_CUTSCENE_TIMING.fps[i]) * 1000
  );

  doorCutsceneRuntime.door = door;
  doorCutsceneRuntime.orientation = orientation;
  doorCutsceneRuntime.startedAt = millis();
  doorCutsceneRuntime.durations = durations;
  doorCutsceneRuntime.totalMs = durations.reduce((sum, d) => sum + d, 0);

  mainCharacter.isFrozen = true;
  gameState = GameState.DOOR_CUTSCENE;
}

function finishDoorCutscene() {
  const door = doorCutsceneRuntime.door;
  doorCutsceneRuntime.door = null;

  if (door) changeLevel(door.direction);

  if (gameState === GameState.DOOR_CUTSCENE) gameState = GameState.PLAYING;
  mainCharacter.isFrozen = false;
  doorRevealStartedAt = millis();
}

function drawDoorCutscene() {
  const runtime = doorCutsceneRuntime;
  const elapsed = millis() - runtime.startedAt;

  if (!runtime.door || elapsed >= runtime.totalMs) {
    finishDoorCutscene();
    return;
  }

  const sheets = doorCutsceneSheets[runtime.orientation];
  let stage = 0;
  let local = elapsed;

  while (stage < runtime.durations.length - 1 && local >= runtime.durations[stage]) {
    local -= runtime.durations[stage];
    stage++;
  }

  const sheet = sheets[stage];
  const frames = doorSheetFrameCount(sheet);
  const frame = Math.min(
    frames - 1,
    Math.floor((local / 1000) * DOOR_CUTSCENE_TIMING.fps[stage])
  );
  const frameWidth = sheet.width / frames;
  const frameHeight = sheet.height;
  const scale = Math.min(width / frameWidth, height / frameHeight);

  const fadeIn = constrain(elapsed / DOOR_CUTSCENE_TIMING.fadeInMs, 0, 1);
  const fadeOut = constrain(
    (elapsed - (runtime.totalMs - DOOR_CUTSCENE_TIMING.fadeOutMs)) /
      DOOR_CUTSCENE_TIMING.fadeOutMs,
    0,
    1
  );
  const blackAlpha = Math.max(1 - fadeIn, fadeOut) * 255;

  push();
  noStroke();
  fill(0);
  rectMode(CORNER);
  rect(0, 0, width, height);

  noSmooth();
  drawingContext.imageSmoothingEnabled = false;
  imageMode(CENTER);
  image(
    sheet,
    width / 2,
    height / 2,
    frameWidth * scale,
    frameHeight * scale,
    frame * frameWidth,
    0,
    frameWidth,
    frameHeight
  );

  noStroke();
  fill(0, blackAlpha);
  rectMode(CORNER);
  rect(0, 0, width, height);
  pop();
}

function drawDoorReveal() {
  if (doorRevealStartedAt < 0) return;

  const progress = (millis() - doorRevealStartedAt) / DOOR_CUTSCENE_TIMING.revealMs;

  if (progress >= 1) {
    doorRevealStartedAt = -1;
    return;
  }

  push();
  noStroke();
  fill(0, (1 - progress) * 255);
  rectMode(CORNER);
  rect(0, 0, width, height);
  pop();
}