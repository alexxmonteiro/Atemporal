const AUDIO_PATH = "../../assets/soundfx/";

const AUDIO_FILES = Object.freeze({
  music: "Serenity-Kota_Suzuki_and_Capcom_Sound_Team.mp3",
  wind: "wind.mp3",
  footsteps: "footsteps.mp3",
  enemyFootsteps: "footsteps.mp3",
  heartBeatMap: "heart-beat-map.mp3",
  heartBeatBattle: "heart-beat-battle.mp3",
  doorOpening: "door-opening.mp3",
  doorClosing: "door-closing.mp3",
  hit: "hit.wav",
});

const AUDIO_VOLUMES = Object.freeze({
  music: 0.5,
  wind: 0.18,
  footsteps: 0.5,
  cutsceneFootsteps: 0.15,
  door: 0.5,
  hit: 0.95,
});

const HEARTBEAT_MAP = Object.freeze({
  maxDistance: 420,
  fullVolumeDistance: 70,
  minVolume: 0.03,
  maxVolume: 0.75,
});

const HEARTBEAT_BATTLE = Object.freeze({
  minVolume: 0,
  maxVolume: 0.85,
});

const ENEMY_FOOTSTEPS = Object.freeze({
  maxDistance: 500,
  fullVolumeDistance: 80,
  minVolume: 0.02,
  maxVolume: 0.4,
  playbackRate: 0.85,
  excludedNames: new Set(["Bruxa"]),
});

const AUDIO_FADE_RATES = Object.freeze({
  music: 0.04,
  wind: 0.05,
  footsteps: 0.25,
  enemyFootsteps: 0.15,
  heartBeatMap: 0.12,
  heartBeatBattle: 0.15,
});

const FOOTSTEP_MIN_SPEED = 0.5;
const DOOR_CLOSE_SOUND_RATIO = 0.35;

const AMBIENT_STATES = new Set([
  GameState.PLAYING,
  GameState.MENU_MAIN,
  GameState.INVENTORY,
  GameState.COMPANIONS,
  GameState.BATTLE_TRANSITION,
  GameState.BATTLE,
  GameState.DOOR_CUTSCENE,
]);

const audioState = {
  ready: false,
  unlocked: false,
  channels: {},
  oneShots: {},
};

function createAudioElement(file, loop) {
  const element = new Audio(encodeURI(AUDIO_PATH + file));
  element.addEventListener("error", () => {
    console.warn(`Áudio não carregado: ${AUDIO_PATH + file}`);
  });
  element.preload = "auto";
  element.loop = loop;
  element.volume = 0;
  return element;
}

function createAudioChannel(file, rate, resetOnStop = false) {
  return {
    element: createAudioElement(file, true),
    target: 0,
    current: 0,
    rate,
    resetOnStop,
    pending: false,
  };
}

function unlockAudio() {
  if (audioState.unlocked) return;

  audioState.unlocked = true;
  if (!audioState.ready) return;

  if (gameState === GameState.TITLE) titleRuntime.startedAt = millis();

  for (const name of Object.keys(audioState.channels)) {
    const channel = audioState.channels[name];
    if (channel.target > 0 && channel.element.paused) startAudioChannel(channel);
  }
}

function initAudio() {
  if (audioState.ready) return;

  for (const name of ["music", "wind", "footsteps", "enemyFootsteps", "heartBeatMap", "heartBeatBattle"]) {
    audioState.channels[name] = createAudioChannel(
      AUDIO_FILES[name],
      AUDIO_FADE_RATES[name],
      name === "music"
    );
  }

  for (const name of ["doorOpening", "doorClosing", "hit"]) {
    audioState.oneShots[name] = createAudioElement(AUDIO_FILES[name], false);
  }

  audioState.channels.enemyFootsteps.element.playbackRate = ENEMY_FOOTSTEPS.playbackRate;

  for (const eventName of ["keydown", "pointerdown", "mousedown", "touchstart"]) {
    window.addEventListener(eventName, unlockAudio, { passive: true });
  }

  audioState.ready = true;
}

function playSound(name, volume) {
  if (!audioState.ready || !audioState.unlocked) return;

  const base = audioState.oneShots[name];
  if (!base) return;

  const instance = base.cloneNode();
  instance.volume = Math.min(1, Math.max(0, volume));
  const promise = instance.play();
  if (promise) promise.catch(() => {});
}

function playHitSound() {
  playSound("hit", AUDIO_VOLUMES.hit);
}

function startAudioChannel(channel) {
  if (channel.pending) return;

  channel.pending = true;
  const promise = channel.element.play();

  if (promise) {
    promise.then(() => { channel.pending = false; }).catch(() => { channel.pending = false; });
  } else {
    channel.pending = false;
  }
}

function stepAudioChannel(channel) {
  const element = channel.element;
  const diff = channel.target - channel.current;

  if (Math.abs(diff) < 0.002) channel.current = channel.target;
  else channel.current += diff * channel.rate;

  element.volume = Math.min(1, Math.max(0, channel.current));

  if (channel.target > 0 && element.paused && audioState.unlocked) {
    startAudioChannel(channel);
  }

  if (channel.current === 0 && channel.target === 0 && !element.paused) {
    element.pause();
    if (channel.resetOnStop) element.currentTime = 0;
  }
}

function computeMusicTarget() {
  if (gameState === GameState.TITLE) {
    return titleRuntime.quit || titleRuntime.leaving ? 0 : AUDIO_VOLUMES.music;
  }

  if (gameState === GameState.ENDING) {
    return endingRuntime.phase === EndingPhase.FADE_OUT ? 0 : AUDIO_VOLUMES.music;
  }

  return 0;
}

function isPlayerWalking() {
  if (gameState !== GameState.PLAYING || mainCharacter.isFrozen) return false;
  if (mainCharacter.inputX === 0 && mainCharacter.inputY === 0) return false;
  return Math.hypot(mainCharacter.vx, mainCharacter.vy) > FOOTSTEP_MIN_SPEED;
}

function isDoorCutsceneWalking() {
  if (gameState !== GameState.DOOR_CUTSCENE || !doorCutsceneRuntime.door) return false;

  const stage = doorCutsceneRuntime.stage;

  if (doorCutsceneRuntime.orientation === "vent") return stage === 1;
  return stage === 0 || stage === 2;
}

function computeFootstepsTarget() {
  if (isDoorCutsceneWalking()) return AUDIO_VOLUMES.cutsceneFootsteps;
  if (isPlayerWalking()) return AUDIO_VOLUMES.footsteps;
  return 0;
}

function nearestChasingEnemyDistance() {
  const center = mainCharacter.center;
  let nearest = Infinity;

  for (const enemy of enemies) {
    if (enemy.defeated || !enemy.isChasing) continue;
    if (ENEMY_FOOTSTEPS.excludedNames.has(enemy.name)) continue;
    const enemyCenter = boxCenter(enemy);
    nearest = Math.min(nearest, dist(center.x, center.y, enemyCenter.x, enemyCenter.y));
  }

  return nearest;
}

function computeEnemyFootstepsTarget() {
  if (gameState !== GameState.PLAYING) return 0;

  const distance = nearestChasingEnemyDistance();
  const { maxDistance, fullVolumeDistance, minVolume, maxVolume } = ENEMY_FOOTSTEPS;

  if (distance >= maxDistance) return 0;

  const t = Math.min(
    1,
    Math.max(0, (maxDistance - distance) / (maxDistance - fullVolumeDistance))
  );

  return minVolume + (maxVolume - minVolume) * t * t;
}

function nearestEnemyDistance() {
  const center = mainCharacter.center;
  let nearest = Infinity;

  for (const enemy of enemies) {
    if (enemy.defeated) continue;
    const enemyCenter = boxCenter(enemy);
    nearest = Math.min(nearest, dist(center.x, center.y, enemyCenter.x, enemyCenter.y));
  }

  return nearest;
}

function computeHeartbeatMapTarget() {
  if (gameState !== GameState.PLAYING) return 0;

  const distance = nearestEnemyDistance();
  const { maxDistance, fullVolumeDistance, minVolume, maxVolume } = HEARTBEAT_MAP;

  if (distance >= maxDistance) return 0;

  const t = Math.min(
    1,
    Math.max(0, (maxDistance - distance) / (maxDistance - fullVolumeDistance))
  );

  return minVolume + (maxVolume - minVolume) * t * t;
}

function computeHeartbeatBattleTarget() {
  if (gameState !== GameState.BATTLE) return 0;

  const maxHp = mainCharacter.getStats().maxHp;
  const healthRatio = maxHp > 0 ? Math.min(1, Math.max(0, mainCharacter.displayHp / maxHp)) : 0;
  const danger = 1 - healthRatio;

  return HEARTBEAT_BATTLE.minVolume + (HEARTBEAT_BATTLE.maxVolume - HEARTBEAT_BATTLE.minVolume) * danger;
}

function handleDoorCutsceneAudio(runtime, stage, local) {
  runtime.stage = stage;

  if (runtime.orientation === "vent") return;

  if (stage !== runtime.lastStage) {
    runtime.lastStage = stage;
    if (stage === 1) playSound("doorOpening", AUDIO_VOLUMES.door);
  }

  if (
    stage === 2 &&
    !runtime.closingPlayed &&
    local >= runtime.durations[2] * DOOR_CLOSE_SOUND_RATIO
  ) {
    runtime.closingPlayed = true;
    playSound("doorClosing", AUDIO_VOLUMES.door);
  }
}

function drawAudioGate() {
  if (audioState.unlocked) return false;

  push();
  background(0);
  noStroke();
  fill(255);
  textFont(FONT_FAMILY);
  textSize(Math.max(14, Math.min(width, height) * 0.035));
  textAlign(CENTER, CENTER);
  text("Clique ou pressione qualquer tecla para começar", width / 2, height / 2);
  pop();

  return true;
}

function updateAudio() {
  if (!audioState.ready || !mainCharacter) return;

  const channels = audioState.channels;

  channels.music.target = computeMusicTarget();
  channels.wind.target = AMBIENT_STATES.has(gameState) ? AUDIO_VOLUMES.wind : 0;
  channels.footsteps.target = computeFootstepsTarget();
  channels.enemyFootsteps.target = computeEnemyFootstepsTarget();
  channels.heartBeatMap.target = computeHeartbeatMapTarget();
  channels.heartBeatBattle.target = computeHeartbeatBattleTarget();

  for (const name of Object.keys(channels)) stepAudioChannel(channels[name]);
}