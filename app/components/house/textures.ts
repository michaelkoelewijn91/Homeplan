import * as THREE from "three";

/** Small seeded PRNG so procedural textures look the same on every load. */
function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function canvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
  colorSpace: THREE.ColorSpace = THREE.SRGBColorSpace,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  draw(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = colorSpace;
  texture.anisotropy = 8;
  return texture;
}

function speckle(ctx: CanvasRenderingContext2D, w: number, h: number, count: number, alpha: number, rand: () => number) {
  for (let i = 0; i < count; i++) {
    const v = rand() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${rand() * alpha})`;
    ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1 + rand() * 2);
  }
}

/** One tile = 1 m × 1 m: 5 bricks wide, 15 courses, half-bond. */
export function brickTexture() {
  const rand = rng(7);
  const size = 512;
  return canvasTexture(size, size, (ctx) => {
    ctx.fillStyle = "#9b8f86";
    ctx.fillRect(0, 0, size, size);
    const rows = 15;
    const cols = 5;
    const rh = size / rows;
    const cw = size / cols;
    const mortar = 4;
    for (let r = 0; r < rows; r++) {
      const offset = r % 2 ? cw / 2 : 0;
      for (let c = -1; c < cols; c++) {
        const x = c * cw + offset;
        const l = 26 + rand() * 9;
        const s = 32 + rand() * 14;
        ctx.fillStyle = `hsl(${10 + rand() * 9}, ${s}%, ${l}%)`;
        ctx.fillRect(x + mortar / 2, r * rh + mortar / 2, cw - mortar, rh - mortar);
      }
    }
    speckle(ctx, size, size, 9000, 0.12, rand);
  });
}

/** One tile = 1 m × 1 m of concrete roof tiles. */
export function roofTexture() {
  const rand = rng(11);
  const size = 512;
  return canvasTexture(size, size, (ctx) => {
    const rows = 4;
    const cols = 3;
    const rh = size / rows;
    const cw = size / cols;
    ctx.fillStyle = "#26282a";
    ctx.fillRect(0, 0, size, size);
    for (let r = 0; r < rows; r++) {
      const offset = r % 2 ? cw / 2 : 0;
      for (let c = -1; c < cols; c++) {
        const x = c * cw + offset;
        const y = r * rh;
        const base = 58 + rand() * 14;
        const grad = ctx.createLinearGradient(0, y, 0, y + rh);
        grad.addColorStop(0, `rgb(${base + 14},${base + 15},${base + 17})`);
        grad.addColorStop(0.85, `rgb(${base},${base + 1},${base + 3})`);
        grad.addColorStop(1, `rgb(${base - 30},${base - 30},${base - 28})`);
        ctx.fillStyle = grad;
        ctx.fillRect(x + 2, y, cw - 4, rh - 3);
        // the "wave" groove of a Dutch roof tile
        ctx.fillStyle = "rgba(0,0,0,0.18)";
        ctx.fillRect(x + cw * 0.62, y + 4, 5, rh - 10);
      }
    }
    speckle(ctx, size, size, 14000, 0.15, rand);
  });
}

export function grassTexture() {
  const rand = rng(3);
  const size = 256;
  return canvasTexture(size, size, (ctx) => {
    ctx.fillStyle = "#4f7a2f";
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 5000; i++) {
      ctx.fillStyle = `hsl(${85 + rand() * 25}, ${35 + rand() * 25}%, ${22 + rand() * 18}%)`;
      ctx.fillRect(rand() * size, rand() * size, 1.5, 2 + rand() * 4);
    }
  });
}

/** One tile = 1 m × 1 m of grey concrete pavers. */
export function paverTexture() {
  const rand = rng(5);
  const size = 256;
  return canvasTexture(size, size, (ctx) => {
    ctx.fillStyle = "#8f8a82";
    ctx.fillRect(0, 0, size, size);
    const rows = 10;
    const cols = 5;
    const rh = size / rows;
    const cw = size / cols;
    for (let r = 0; r < rows; r++) {
      const offset = r % 2 ? cw / 2 : 0;
      for (let c = -1; c < cols; c++) {
        const l = 66 + rand() * 8;
        ctx.fillStyle = `hsl(35, 6%, ${l}%)`;
        ctx.fillRect(c * cw + offset + 1.5, r * rh + 1.5, cw - 3, rh - 3);
      }
    }
    speckle(ctx, size, size, 3000, 0.1, rand);
  });
}

/** A single landscape solar panel: 6 × 10 mono cells. */
export function solarCellTexture() {
  const w = 512;
  const h = 336;
  return canvasTexture(w, h, (ctx) => {
    ctx.fillStyle = "#c9ced4";
    ctx.fillRect(0, 0, w, h);
    const cols = 10;
    const rows = 6;
    const gap = 3;
    const cw = (w - gap) / cols;
    const ch = (h - gap) / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cw + gap;
        const y = r * ch + gap;
        const grad = ctx.createLinearGradient(x, y, x + cw, y + ch);
        grad.addColorStop(0, "#1d2c4f");
        grad.addColorStop(1, "#121c36");
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, cw - gap, ch - gap);
        ctx.fillStyle = "rgba(170,185,210,0.35)";
        ctx.fillRect(x + cw / 3, y, 1, ch - gap);
        ctx.fillRect(x + (2 * cw) / 3, y, 1, ch - gap);
      }
    }
  });
}
