const PICKUP_SPRITE_PATH = "assets/sprites/pickups/";
const KEY_SPRITE_PATH = "../../assets/sprites/pickups/";
const AMP_SPRITE_PATH = "../../assets/sprites/amp/";
const ENEMY_NAME_SPRITE_PATH = "assets/sprites/enemies/";
const WALL_SPRITE_FILE = "assets/sprites/walls_sprite.png";
const WALL_TILE_INDEX = { left: 0, middle: 2, right: 4 };

const PICKUP_SPRITE_FILES = {
  potion: PICKUP_SPRITE_PATH + "potion.png",
  faisca: PICKUP_SPRITE_PATH + "companion_pickup_faisca.png",
  miseria: PICKUP_SPRITE_PATH + "companion_pickup_miseria.png",
  key: KEY_SPRITE_PATH + "key.png",
};

const AMP_SPRITE_FILES = {
  potion: AMP_SPRITE_PATH + "amp-potion.png",
  key: AMP_SPRITE_PATH + "amp-key.png",
  faisca: AMP_SPRITE_PATH + "amp_companion_faisca.png",
  miseria: AMP_SPRITE_PATH + "amp_companion_miseria.png",
};

let wallSprites = null;

async function loadPickupSprites() {
  for (const [key, path] of Object.entries(PICKUP_SPRITE_FILES)) {
    try {
      pickupSprites[key] = await loadImage(path);
    } catch (error) {
      console.warn(`Sprite de pickup não carregado: ${path}`);
    }
  }
}

async function loadAmpSprites() {
  for (const [key, path] of Object.entries(AMP_SPRITE_FILES)) {
    try {
      ampSprites[key] = await loadImage(path);
    } catch (error) {
      console.warn(`Sprite amplificado não carregado: ${path}`);
    }
  }
}

async function loadEnemySpriteGroup(configs, basePath) {
  const files = new Set();
  for (const config of configs) {
    files.add(config.idle);
    files.add(config.walk);
  }

  for (const file of files) {
    try {
      enemySprites[file] = await loadImage(basePath + file);
    } catch (error) {
      console.warn(`Sprite de inimigo não carregado: ${basePath + file}`);
    }
  }
}

async function loadEnemySprites() {
  await loadEnemySpriteGroup(Object.values(ENEMY_SPRITE_FILES), ENEMY_SPRITE_PATH);
  await loadEnemySpriteGroup(Object.values(ENEMY_NAME_SPRITE_FILES), ENEMY_NAME_SPRITE_PATH);
}

async function loadWallSprites() {
  try {
    const sheet = await loadImage(WALL_SPRITE_FILE);
    const size = WALL_TILE_SIZE;
    wallSprites = {
      left: sheet.get(WALL_TILE_INDEX.left * size, 0, size, size),
      middle: sheet.get(WALL_TILE_INDEX.middle * size, 0, size, size),
      right: sheet.get(WALL_TILE_INDEX.right * size, 0, size, size),
    };
  } catch (error) {
    wallSprites = null;
    console.warn("Sprite de parede não carregada");
  }
}

async function setup() {
  const canvas = createCanvas(windowWidth, windowHeight);
  canvas.style("display", "block");
  document.body.style.margin = "0";
  document.body.style.overflow = "hidden";
  document.body.style.backgroundColor = HUD_COLORS.background;

  await document.fonts.load(`16px ${FONT_FAMILY}`);
  textFont(FONT_FAMILY);

  initAudio();
  canvas.elt.tabIndex = 0;
  canvas.elt.focus();
  window.focus();

  try {
    hudOverlaySprite = await loadImage("../assets/sprites/Terminal.png");
  } catch (error) {
    hudOverlaySprite = null;
  }

  try {
    battleOverlaySprite = await loadImage("../assets/sprites/battle-fase.png");
  } catch (error) {
    battleOverlaySprite = null;
  }

  await loadGameOverAssets();

  await loadPlayerSprites();
  await loadPickupSprites();
  await loadAmpSprites();
  await loadEnemySprites();
  await loadBattleEnemySprites();
  await loadBattleIcons();
  await loadWallSprites();
  await loadTitleAssets();
  await loadEndingAssets();
  await loadDoorAssets();

  mainCharacter = new MainCharacter(PLAYER_START.x, PLAYER_START.y);
  gameCamera = new Camera(CAMERA_SMOOTHING);
  setupLevel(1);
  openTitleScreen();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  if (mainCharacter && gameCamera) gameCamera.snapTo(mainCharacter);
}

function createSection(zone, obstacleRects) {
  return {
    zone,
    visibleObstacles: clipRectsToZone(obstacleRects, zone).map(
      r => new Obstacle(r.x, r.y, r.w, r.h)
    ),
    solidRects: clipRectsToZone(obstacleRects, zone, SECTION_COLLISION_MARGIN),
    companionPickups: [],
    itemPickups: [],
    doors: [],
    enemies: [],
  };
}

function findSectionIndex(x, y) {
  return levelSections.findIndex(section => zoneContainsPoint(section.zone, x, y));
}

function sectionIndexOf(point) {
  return Math.max(0, findSectionIndex(point.x, point.y));
}

function placeDoor(door) {
  if (door.link) {
    for (const index of door.link) levelSections[index].doors.push(door);
    return;
  }

  levelSections[sectionIndexOf(boxCenter(door))].doors.push(door);
}

function rebuildCollisionBodies() {
  collisionBodies = [
    ...levelSections[currentSection].solidRects,
    ...doors.filter(door => door.isSolid),
  ];
}

function activateSection(index) {
  const section = levelSections[index];

  currentSection = index;
  obstacles = section.visibleObstacles;
  companionPickups = section.companionPickups.filter(pickup => !pickup.collected);
  itemPickups = section.itemPickups.filter(pickup => !pickup.collected);
  enemies = section.enemies.filter(enemy => !enemy.defeated);
  doors = section.doors;

  rebuildCollisionBodies();
}

function setupLevel(level) {
  const data = LEVELS[level - 1] || scaleLevel({});

  levelSections = data.sections.map(zone => createSection(zone, data.obstacles));

  for (const c of data.companions) {
    const pickup = new CompanionPickup(c.x, c.y, c.name, c.attackBonus, c.hpBonus, c.luckBonus);
    levelSections[sectionIndexOf(boxCenter(pickup))].companionPickups.push(pickup);
  }

  for (const i of data.items) {
    if (i.effectType === ItemEffect.KEY && unlockedLocks.has(i.lockId)) continue;
    const pickup = new ItemPickup(i.x, i.y, i.name, i.effectType, i.effectValue, i.lockId);
    levelSections[sectionIndexOf(boxCenter(pickup))].itemPickups.push(pickup);
  }

  for (const d of data.doors) {
    const door = new Door(d.x, d.y, d.w, d.h, d.type, d.direction, {
      link: d.link,
      lockId: d.lockId,
    });
    if (door.type === DoorType.LOCKED && unlockedLocks.has(door.lockId)) door.unlock();
    placeDoor(door);
  }

  for (const e of data.enemies) {
    const enemy = new Enemy(e.x, e.y, e.name, e.maxHp, e.direction, {
      speed: e.speed,
      attack: e.attack,
    });
    levelSections[sectionIndexOf(boxCenter(enemy))].enemies.push(enemy);
  }

  mainCharacter.isFrozen = false;
  activateSection(sectionIndexOf(mainCharacter.center));
  gameCamera.snapTo(mainCharacter);
  gameState = GameState.PLAYING;
}

function resetGameToStart() {
  currentLevel = 1;
  mainCharacter.resetPosition(PLAYER_START.x, PLAYER_START.y);
  mainCharacter.resetProgress();
  inventory = [];
  companions = [];
  unlockedLocks.clear();
  clearTerminalLog();
  if (typeof resetLighting === "function") resetLighting();
  setupLevel(currentLevel);
}

function findReturnSpawn(levelIndex) {
  const exit = (LEVELS[levelIndex].doors || []).find(
    door => door.returnSpawn && door.direction !== DoorDirection.PREVIOUS
  );
  return exit ? exit.returnSpawn : PLAYER_START;
}

function changeLevel(direction) {
  const isGoingBack = direction === DoorDirection.PREVIOUS;
  let targetLevel = isGoingBack ? currentLevel - 1 : currentLevel + 1;

  if (targetLevel < 1) return;
  if (targetLevel > LEVELS.length) targetLevel = 1;

  const spawn = isGoingBack ? findReturnSpawn(targetLevel - 1) : PLAYER_START;

  currentLevel = targetLevel;
  mainCharacter.resetPosition(spawn.x, spawn.y);
  setupLevel(currentLevel);
}

function updateEnemy(enemy) {
  enemy.update(mainCharacter);

  if (enemy.checkVision(mainCharacter)) {
    mainCharacter.isFrozen = true;
  }

  if (enemy.checkCollision(mainCharacter)) {
    mainCharacter.isFrozen = true;
    enemy.defeated = true;
    startBattle(enemy);
  }
}

function updateAndDrawEnemies() {
  for (const enemy of enemies) {
    if (gameState === GameState.PLAYING) updateEnemy(enemy);
    enemy.draw();
  }
}

function checkTriggerDoors() {
  const door = doors.find(d => !d.isSectionLink && d.checkTrigger(mainCharacter));
  if (door) changeLevel(door.direction);
}

function checkSectionTransitions() {
  const door = doors.find(d => d.isSectionLink && d.checkTrigger(mainCharacter));
  if (!door) return;

  const center = mainCharacter.center;
  const target = door.link.find(index =>
    zoneContainsPoint(levelSections[index].zone, center.x, center.y)
  );

  if (target !== undefined && target !== currentSection) activateSection(target);
}

function adjacentSectionLinks() {
  const links = new Map();

  for (const door of doors) {
    if (!door.isSectionLink) continue;
    if (!door.link.includes(currentSection)) continue;

    for (const index of door.link) {
      if (index === currentSection) continue;
      if (!links.has(index)) links.set(index, []);
      links.get(index).push(door);
    }
  }

  return links;
}

function sectionShadowAlpha(linkDoors) {
  const center = mainCharacter.center;
  let nearest = Infinity;

  for (const door of linkDoors) {
    const doorCenter = boxCenter(door);
    nearest = Math.min(nearest, dist(center.x, center.y, doorCenter.x, doorCenter.y));
  }

  const t = constrain(
    (nearest - SECTION_SHADOW.nearDistance) /
      (SECTION_SHADOW.farDistance - SECTION_SHADOW.nearDistance),
    0,
    1
  );

  return lerp(SECTION_SHADOW.minAlpha, SECTION_SHADOW.maxAlpha, t);
}

function drawSectionShadows() {
  const links = adjacentSectionLinks();

  for (const [index, linkDoors] of links) {
    const section = levelSections[index];

    for (const obstacle of section.visibleObstacles) {
      obstacle.draw();
    }

    const alpha = sectionShadowAlpha(linkDoors) * 255;
    noStroke();
    fill(0, 0, 0, alpha);
    for (const zoneRect of section.zone) {
      rect(zoneRect.x, zoneRect.y, zoneRect.w, zoneRect.h);
    }
  }
}

function drawDoors() {
  for (const door of doors) {
    door.draw();
    if (gameState === GameState.PLAYING && door.checkInteraction(mainCharacter)) {
      door.drawPrompt();
    }
  }
}

function drawPickups(pickups) {
  for (const pickup of pickups) {
    if (pickup.collected) continue;
    pickup.draw();
    if (gameState === GameState.PLAYING && pickup.checkCollision(mainCharacter)) {
      pickup.drawPrompt();
    }
  }
}

function drawStateOverlay() {
  if (gameState === GameState.PLAYING || gameState === GameState.BATTLE) return;

  if (gameState === GameState.BATTLE_TRANSITION) {
    fill(0);
    rect(0, 0, width, height);
  } else if (gameState === GameState.GAME_OVER) {
    drawGameOverScreen();
  } else {
    drawMenuOverlay();
  }
}

function drawWorld() {
  const view = getGameViewport();
  let lightPoint = null;

  push();
  drawingContext.beginPath();
  drawingContext.rect(view.x, view.y, view.w, view.h);
  drawingContext.clip();
  translate(view.x, view.y);
  noStroke();
  fill(COLORS.worldBackground);
  rect(0, 0, view.w, view.h);
  gameCamera.apply();
  lightPoint = typeof getLightScreenPoint === "function" ? getLightScreenPoint(view) : null;
  noStroke();
  for (const obstacle of obstacles) {
    obstacle.draw();
  }
  drawSectionShadows();
  updateAndDrawEnemies();
  drawDoors();
  drawPickups(companionPickups);
  drawPickups(itemPickups);
  mainCharacter.draw();
  pop();

  if (typeof renderAtmosphere === "function") renderAtmosphere(view, lightPoint);
}

function draw() {
  background(HUD_COLORS.background);
  updateAudio();

  if (drawAudioGate()) return;

  if (!gameCamera || levelSections.length === 0) return;

  if (gameState === GameState.TITLE) {
    drawTitleScreen();
    return;
  }

  if (gameState === GameState.ENDING) {
    drawEndingScreen();
    return;
  }

  if (gameState === GameState.DOOR_CUTSCENE) {
    drawDoorCutscene();
    return;
  }

  if (gameState === GameState.PLAYING) {
    mainCharacter.move(collisionBodies);
    checkTriggerDoors();
    checkSectionTransitions();
  }

  gameCamera.follow(mainCharacter);
  updateMenuSlide();

  push();
  translate(menuWorldOffset(), 0);

  if (isBattleActive()) {
    drawBattleArena();
  } else {
    drawHudBackdrop();
    drawWorld();
  }

  drawHudFrame();
  pop();

  drawMenuDim();
  drawStateOverlay();
  drawDoorReveal();
  drawGameStartFade();
}