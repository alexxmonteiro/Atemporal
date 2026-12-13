const GameState = Object.freeze({
  TITLE: "TITLE",
  PLAYING: "PLAYING",
  MENU_MAIN: "MENU_MAIN",
  INVENTORY: "INVENTORY",
  COMPANIONS: "COMPANIONS",
  BATTLE_TRANSITION: "BATTLE_TRANSITION",
  BATTLE: "BATTLE",
  DOOR_CUTSCENE: "DOOR_CUTSCENE",
  GAME_OVER: "GAME_OVER",
  ENDING: "ENDING",
});

const BattleMenu = Object.freeze({
  MAIN: "BATTLE_MAIN",
  FIGHT: "BATTLE_FIGHT",
  BAG: "BATTLE_BAG",
});

const DoorType = Object.freeze({
  INTERACT: "INTERACT",
  TRIGGER: "TRIGGER",
  LOCKED: "LOCKED",
  VENT: "VENT",
});

const DoorDirection = Object.freeze({
  NEXT: "NEXT",
  PREVIOUS: "PREVIOUS",
});

const ItemEffect = Object.freeze({
  HEAL: "heal",
  KEY: "key",
});

const COLORS = Object.freeze({
  player: "#ff0000",
  enemy: "#800080",
  door: "#f39200",
  lockedDoor: "#8b4513",
  companionPickup: "#00ff66",
  itemPickup: "#ff0000",
  keyPickup: "#d4a017",
  obstacle: "#ffffff",
  worldBackground: "#000000",
  highlight: "#ffcc00",
});

const FONT_FAMILY = "AtemporalPixel";

const PLAYER_START = Object.freeze({ x: 100, y: 100 });
const ENEMY_TURN_DELAY_MS = 800;
const LUCK_HIT_BONUS = 0.01;
const ENEMY_LUCK_DODGE_BONUS = 0.005;
const MIN_HIT_CHANCE = 1 / 9;
const SECTION_COLLISION_MARGIN = 30;
const TERMINAL_LOG_LIMIT = 50;

const SECTION_SHADOW = Object.freeze({
  minAlpha: 0.45,
  maxAlpha: 0.88,
  nearDistance: 120,
  farDistance: 520,
});

const MENU_SLIDE = Object.freeze({
  durationMs: 250,
  offsetRatio: 0.30,
});

const BATTLE_BALANCE = Object.freeze({
  playerStrongAttack: { minHitChance: 1 / 9, maxHitChance: 0.3, attackMultiplier: 2.5, flatDamage: 10 },
  playerWeakAttack: { hitChance: 0.85, attackMultiplier: 1.2 },
  enemyStrongAttack: { label: "ATAQUE FORTE", hitChance: 0.6, damage: 18 },
  enemyWeakAttack: { label: "ATAQUE FRACO", hitChance: 0.9, damage: 8 },
});

const DEFAULT_ENEMY_PROFILE = Object.freeze({
  hpMultiplier: 1,
  strongChance: 0.5,
  weakAttack: BATTLE_BALANCE.enemyWeakAttack,
  strongAttack: BATTLE_BALANCE.enemyStrongAttack,
});

const ENEMY_PROFILES = Object.freeze({
  Wendigo: {
    hpMultiplier: 3,
    strongChance: 0.5,
    weakAttack: { label: "GARRADA PESADA", hitChance: 0.75, damage: 20 },
    strongAttack: { label: "INVESTIDA BRUTAL", hitChance: 0.65, damage: 36 },
  },
  Skinwalker: {
    hpMultiplier: 2,
    strongChance: 0.45,
    weakAttack: { label: "GOLPE RAPIDO", hitChance: 0.98, damage: 7 },
    strongAttack: { label: "BOTE PRECISO", hitChance: 0.92, damage: 13 },
  },
  Bruxa: {
    hpMultiplier: 2.2,
    strongChance: 0.45,
    weakAttack: { label: "MALDICAO FRACA", hitChance: 0.8, damage: 8 },
    strongAttack: { label: "MALDICAO SOMBRIA", hitChance: 0.6, damage: 16 },
  },
  "Robô": {
    hpMultiplier: 2,
    strongChance: 0.4,
    visionRadius: 400,
    weakAttack: { label: "DESCARGA", hitChance: 0.85, damage: 12 },
    strongAttack: { label: "RAJADA DEVASTADORA", hitChance: 0.68, damage: 24 },
  },
});

const ENEMY_BUFF = Object.freeze({ hp: 1.5, damage: 1.5, hitChance: 0.85 });

const UNBUFFED_ENEMIES = Object.freeze(["Robô"]);

function buffAttack(attack) {
  return {
    ...attack,
    damage: Math.round(attack.damage * ENEMY_BUFF.damage),
    hitChance: ENEMY_BUFF.hitChance,
  };
}

function enemyProfileFor(name) {
  const profile = ENEMY_PROFILES[name] || DEFAULT_ENEMY_PROFILE;
  if (UNBUFFED_ENEMIES.includes(name)) return profile;

  return {
    ...profile,
    hpMultiplier: profile.hpMultiplier * ENEMY_BUFF.hp,
    weakAttack: buffAttack(profile.weakAttack),
    strongAttack: buffAttack(profile.strongAttack),
  };
}

const PROGRESSION = Object.freeze({
  baseExp: 10,
  expGrowth: 1.5,
  attackPerLevel: 2,
  hpPerLevel: 15,
  healOnLevelUp: true,
  expPerEnemyHp: 0.2,
  minEnemyExp: 1,
});

function expRequiredForLevel(level) {
  return Math.round(PROGRESSION.baseExp * Math.pow(PROGRESSION.expGrowth, level - 1));
}

const MENU_OPTIONS = ["Suprimentos", "Companheiros", "Sair"];

let gameState = GameState.PLAYING;

const menu = {
  selectedIndex: 0,
  subIndex: 0,
};

const menuSlide = {
  progress: 0,
  eased: 0,
};

const battle = {
  state: BattleMenu.MAIN,
  selectedIndex: 0,
  subIndex: 0,
  bagIndex: 0,
  enemy: null,
  log: "Um inimigo apareceu!",
  isPlayerTurn: true,
  finished: false,
  levelUpMessage: "",
};

const terminalLog = [];

const unlockedLocks = new Set();

let mainCharacter;
let currentLevel = 1;
let currentSection = 0;
let levelSections = [];
let inventory = [];
let companions = [];
let obstacles = [];
let companionPickups = [];
let itemPickups = [];
let doors = [];
let collisionBodies = [];
let enemies = [];