const DOOR_DUST = Object.freeze({
  count: 46,
  fadeMs: 650,
});

class Door {
  constructor(x, y, w, h, type = DoorType.INTERACT, direction = DoorDirection.NEXT, options = {}) {
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    this.type = type;
    this.direction = direction;
    this.interactionRadius = type === DoorType.INTERACT ? 24 : 10;
    this.link = options.link || null;
    this.lockId = options.lockId || null;
    this.locked = type === DoorType.LOCKED;
    this.vanishStartedAt = -1;
    this.dust = [];
  }

  get isTrigger() {
    return this.type === DoorType.TRIGGER;
  }

  get isVent() {
    return this.type === DoorType.VENT;
  }

  get isSectionLink() {
    return this.isTrigger && this.link !== null;
  }

  get isLocked() {
    return this.type === DoorType.LOCKED && this.locked;
  }

  get isHidden() {
    return this.isTrigger || (this.type === DoorType.LOCKED && !this.locked);
  }

  get isSolid() {
    return !this.isHidden;
  }

  get isBackView() {
    return this.direction === DoorDirection.PREVIOUS;
  }

  get cutsceneOrientation() {
    if (this.isVent) return "vent";
    return this.isBackView ? "l" : "r";
  }

  get bounds() {
    return { x: this.x, y: this.y, w: this.w, h: this.h };
  }

  unlock(withEffect = false) {
    this.locked = false;
    if (withEffect && this.type === DoorType.LOCKED) this.startVanish();
  }

  startVanish() {
    this.vanishStartedAt = millis();
    this.dust = [];

    for (let i = 0; i < DOOR_DUST.count; i++) {
      this.dust.push({
        x: this.x + random(this.w),
        y: this.y + random(this.h),
        vx: random(-22, 22),
        vy: random(-26, -4),
        size: random(10, 22),
        growth: random(14, 30),
        age: -random(0, 160),
        life: random(700, 1300),
        shade: random(225, 255),
      });
    }
  }

  checkTrigger(player) {
    return this.isTrigger && rectsOverlap(player.bounds, this.bounds);
  }

  checkInteraction(player) {
    if (this.isHidden) return false;

    const playerCenter = player.center;
    const doorCenterX = this.x + this.w / 2;
    const doorCenterY = this.y + this.h / 2;

    const distance = dist(playerCenter.x, playerCenter.y, doorCenterX, doorCenterY);
    const maxDistance = Math.max(this.w, this.h) / 2 + this.interactionRadius + player.size / 2;

    return distance <= maxDistance;
  }

  drawSprite(alpha = 255) {
    const sprite = getDoorSprite(this);
    if (!sprite) return false;

    push();
    imageMode(CORNER);
    noSmooth();
    drawingContext.imageSmoothingEnabled = false;
    if (alpha < 255) tint(255, alpha);
    image(sprite, this.x, this.y, this.w, this.h);
    pop();

    return true;
  }

  drawFallback(alpha = 255) {
    const base = color(this.isLocked || this.type === DoorType.LOCKED ? COLORS.lockedDoor : COLORS.door);
    base.setAlpha(alpha);
    fill(base);
    noStroke();
    rect(this.x, this.y, this.w, this.h);
  }

  drawVanish() {
    if (this.vanishStartedAt < 0) return;

    const elapsed = millis() - this.vanishStartedAt;
    const dtMs = Math.min(deltaTime, 50);
    const fade = 1 - constrain(elapsed / DOOR_DUST.fadeMs, 0, 1);

    if (fade > 0) {
      const alpha = fade * 255;
      if (!this.drawSprite(alpha)) this.drawFallback(alpha);
    }

    noStroke();
    let alive = 0;

    for (const p of this.dust) {
      p.age += dtMs;

      if (p.age < 0) {
        alive++;
        continue;
      }

      if (p.age >= p.life) continue;

      alive++;

      const t = p.age / p.life;
      p.x += (p.vx * dtMs) / 1000;
      p.y += (p.vy * dtMs) / 1000;
      p.vx *= 0.99;

      const radius = p.size + p.growth * (p.age / 1000);
      const alpha = 210 * (1 - t) * Math.min(1, p.age / 120);

      fill(p.shade, p.shade, p.shade, alpha);
      circle(p.x, p.y, radius);
    }

    if (elapsed >= DOOR_DUST.fadeMs && alive === 0) {
      this.vanishStartedAt = -1;
      this.dust = [];
    }
  }

  draw() {
    if (this.type === DoorType.LOCKED && !this.locked) {
      this.drawVanish();
      return;
    }

    if (this.isHidden) return;
    if (this.drawSprite()) return;

    this.drawFallback();
  }

  drawPrompt() {
    if (this.isHidden) return;
    const label = this.isLocked ? "Porta trancada - pressione E" : undefined;
    drawInteractionPrompt(this.x + this.w / 2, this.y, label);
  }
}