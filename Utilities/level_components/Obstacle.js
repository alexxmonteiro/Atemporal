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
    const cols = Math.ceil(this.w / size);
    const rows = Math.ceil(this.h / size);

    drawingContext.imageSmoothingEnabled = false;

    for (let c = 0; c < cols; c++) {
      const dw = Math.min(size, this.w - c * size);
      let sprite = wallSprites.middle;
      let sx = 0;

      if (cols > 1) {
        if (c === 0) {
          sprite = wallSprites.left;
        } else if (c === cols - 1) {
          sprite = wallSprites.right;
          sx = size - dw;
        }
      }

      for (let r = 0; r < rows; r++) {
        const dh = Math.min(size, this.h - r * size);
        image(sprite, this.x + c * size, this.y + r * size, dw, dh, sx, 0, dw, dh);
      }
    }
  }
}