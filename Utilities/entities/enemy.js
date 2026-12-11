const ENEMY_SPRITE_PATH = "../../assets/sprites/enemies/";

const ENEMY_SPRITE_FILES = Object.freeze({
  DOWN: { idle: "wendigo-idle-front.png", walk: "wendigo-walk-front.png", flip: false },
  UP: { idle: "skinwalker-idle-back.png", walk: "skinwalker-walk-back.png", flip: false },
  RIGHT: { idle: "witch-idle-right.png", walk: "witch-walk-right.png", flip: false },
  LEFT: { idle: "witch-idle-right.png", walk: "witch-walk-right.png", flip: true },
});

const BOSS_SPRITE_FILE = "boss-front-sprite.png";

const ENEMY_NAME_SPRITE_FILES = Object.freeze({
  "Robô": { idle: BOSS_SPRITE_FILE, walk: BOSS_SPRITE_FILE, flip: false, drawSize: 160 },
});

const ENEMY_SPRITE_NAMES = ["Wendigo", "Skinwalker", "Bruxa", "Robô"];

const enemySprites = {};

const DIRECTION_VECTORS = Object.freeze({
  UP: { x: 0, y: -1 },
  DOWN: { x: 0, y: 1 },
  LEFT: { x: -1, y: 0 },
  RIGHT: { x: 1, y: 0 },
});

class Enemy {
  constructor(x, y, name, maxHp, direction, options = {}) {
    this.x = x;
    this.y = y;
    this.size = 35;
    this.direction = direction;
    this.speed = options.speed !== undefined ? options.speed : 1.5;
    this.attack = options.attack !== undefined ? options.attack : 5;
    this.isChasing = false;
    this.visionLength = 300;
    this.visionWidth = 60;

    this.name = name;
    this.profile = enemyProfileFor(name);
    this.maxHp = Math.max(1, Math.round(maxHp * this.profile.hpMultiplier));
    this.hp = this.maxHp;
    this.defeated = false;
    this.spared = false;

    const nameConfig = ENEMY_NAME_SPRITE_FILES[name];
    this.spriteEnabled = ENEMY_SPRITE_NAMES.includes(name);
    this.drawSize = (nameConfig && nameConfig.drawSize) || 128;
    this.frameDuration = 120;
    this.animOffset = Math.random() * 1000;
  }

  get center() {
    return { x: this.x + this.size / 2, y: this.y + this.size / 2 };
  }

  get bounds() {
    return { x: this.x, y: this.y, w: this.size, h: this.size };
  }

  get visionRect() {
    const center = this.center;

    if (this.profile.visionRadius) {
      const reach = this.profile.visionRadius;
      return { x: center.x - reach, y: center.y - reach, w: reach * 2, h: reach * 2 };
    }

    const length = this.visionLength;
    const width = this.visionWidth;

    switch (this.direction) {
      case "UP":
        return { x: center.x - width / 2, y: this.y - length, w: width, h: length };
      case "DOWN":
        return { x: center.x - width / 2, y: this.y + this.size, w: width, h: length };
      case "LEFT":
        return { x: this.x - length, y: center.y - width / 2, w: length, h: width };
      case "RIGHT":
        return { x: this.x + this.size, y: center.y - width / 2, w: length, h: width };
      default:
        return null;
    }
  }

  get spriteConfig() {
    return ENEMY_NAME_SPRITE_FILES[this.name] || ENEMY_SPRITE_FILES[this.direction] || null;
  }

  get currentSprite() {
    if (!this.spriteEnabled) return null;
    const config = this.spriteConfig;
    if (!config) return null;
    const file = this.isChasing ? config.walk : config.idle;
    return enemySprites[file] || null;
  }

  update(player) {
    if (!this.isChasing) {
      this.isChasing = this.checkVision(player);
      return;
    }

    const angle = atan2(player.posY - this.y, player.posX - this.x);
    this.x += cos(angle) * this.speed;
    this.y += sin(angle) * this.speed;
  }

  checkVision(player) {
    const area = this.visionRect;
    if (!area) return false;
    return rectsOverlap(player.bounds, area);
  }

  checkCollision(player) {
    return rectsOverlap(player.bounds, this.bounds);
  }

  draw() {
    const sprite = this.currentSprite;
    if (sprite) {
      this.drawSprite(sprite);
      return;
    }

    fill(COLORS.enemy);
    noStroke();
    rect(this.x, this.y, this.size, this.size);
  }

  drawSprite(sprite) {
    const config = this.spriteConfig;
    const frameSize = sprite.height;
    const frames = Math.max(1, Math.round(sprite.width / frameSize));
    const frame = Math.floor((millis() + this.animOffset) / this.frameDuration) % frames;
    const center = this.center;
    const half = this.drawSize / 2;

    const ctx = drawingContext;
    const previousSmoothing = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    push();
    translate(center.x, center.y);
    if (config && config.flip) scale(-1, 1);
    image(
      sprite,
      -half, -half, this.drawSize, this.drawSize,
      frame * frameSize, 0, frameSize, frameSize
    );
    pop();

    ctx.imageSmoothingEnabled = previousSmoothing;
  }
}