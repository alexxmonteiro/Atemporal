const pickupSprites = {};

const PICKUP_SPRITE_CONFIG = {
  potion: { drawSize: 48 },
  faisca: { drawSize: 64 },
  miseria: { drawSize: 64 },
  key: { drawSize: 32 },
};

const PICKUP_SPRITE_DEFAULTS = {
  frameSize: 32,
  drawSize: 32,
  frameDuration: 120,
};

function normalizeSpriteKey(name) {
  return String(name)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
}

class Pickup {
  constructor(x, y, name, color, spriteKey = null) {
    this.x = x;
    this.y = y;
    this.size = 25;
    this.name = name;
    this.color = color;
    this.collected = false;

    this.spriteKey = spriteKey;
    const config = {
      ...PICKUP_SPRITE_DEFAULTS,
      ...(PICKUP_SPRITE_CONFIG[spriteKey] || {}),
    };
    this.frameSize = config.frameSize;
    this.drawSize = config.drawSize;
    this.frameDuration = config.frameDuration;
    this.animOffset = Math.random() * 1000;
  }

  get bounds() {
    return { x: this.x, y: this.y, w: this.size, h: this.size };
  }

  get sprite() {
    return (this.spriteKey && pickupSprites[this.spriteKey]) || null;
  }

  checkCollision(player) {
    return rectsOverlap(player.bounds, this.bounds);
  }

  draw() {
    if (this.collected) return;

    const sprite = this.sprite;
    if (sprite) {
      this.drawSprite(sprite);
      return;
    }

    fill(this.color);
    noStroke();
    rect(this.x, this.y, this.size, this.size);
  }

  drawSprite(sprite) {
    const frames = Math.max(1, Math.floor(sprite.width / this.frameSize));
    const frame =
      frames > 1
        ? Math.floor((millis() + this.animOffset) / this.frameDuration) % frames
        : 0;

    const dx = this.x + this.size / 2 - this.drawSize / 2;
    const dy = this.y + this.size / 2 - this.drawSize / 2;

    const ctx = drawingContext;
    const previousSmoothing = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    image(
      sprite,
      dx, dy, this.drawSize, this.drawSize,
      frame * this.frameSize, 0, this.frameSize, this.frameSize
    );

    ctx.imageSmoothingEnabled = previousSmoothing;
  }

  drawPrompt() {
    drawInteractionPrompt(this.x + this.size / 2, this.y);
  }
}