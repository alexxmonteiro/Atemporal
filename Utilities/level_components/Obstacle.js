const WALL_TILE_SIZE = 32;

class Obstacle {
  constructor(x, y, w, h) {
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
  }

  draw() {
    if (!wallSprites) {
      fill(COLORS.obstacle);
      rect(this.x, this.y, this.w, this.h);
      return;
    }

    const size = WALL_TILE_SIZE;
    const horizontal = this.w >= this.h;
    const cols = Math.max(1, Math.round(this.w / size));
    const rows = Math.max(1, Math.round(this.h / size));

    drawingContext.imageSmoothingEnabled = false;

    for (let c = 0; c < cols; c++) {
      const x0 = Math.round(this.x + (c * this.w) / cols);
      const x1 = Math.round(this.x + ((c + 1) * this.w) / cols);

      let sprite = wallSprites.middle;
      if (horizontal && cols > 1) {
        if (c === 0) sprite = wallSprites.left;
        else if (c === cols - 1) sprite = wallSprites.right;
      }

      for (let r = 0; r < rows; r++) {
        const y0 = Math.round(this.y + (r * this.h) / rows);
        const y1 = Math.round(this.y + ((r + 1) * this.h) / rows);
        image(sprite, x0, y0, x1 - x0, y1 - y0);
      }
    }
  }
}