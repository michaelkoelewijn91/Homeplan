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

/** Vertical sky gradient used as the scene background; pale blue at the top fading into haze. */
export function skyTexture() {
  const texture = canvasTexture(2, 512, (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, "#cfe3f2");
    grad.addColorStop(0.55, "#eaf2f5");
    grad.addColorStop(1, "#f6f6f2");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 2, 512);
  });
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/** One tile = 1 m × 1 m of pale pavers with faint joints. */
export function paverTexture() {
  const rand = rng(5);
  const size = 256;
  return canvasTexture(size, size, (ctx) => {
    ctx.fillStyle = "#dedcd6";
    ctx.fillRect(0, 0, size, size);
    const rows = 10;
    const cols = 5;
    const rh = size / rows;
    const cw = size / cols;
    for (let r = 0; r < rows; r++) {
      const offset = r % 2 ? cw / 2 : 0;
      for (let c = -1; c < cols; c++) {
        const l = 93 + rand() * 3;
        ctx.fillStyle = `hsl(40, 12%, ${l}%)`;
        ctx.fillRect(c * cw + offset + 1.5, r * rh + 1.5, cw - 3, rh - 3);
      }
    }
    speckle(ctx, size, size, 1500, 0.04, rand);
  });
}

/** A single landscape solar panel: 6 × 10 mono cells. */
export function solarCellTexture() {
  const w = 512;
  const h = 336;
  return canvasTexture(w, h, (ctx) => {
    ctx.fillStyle = "#dfe7f0";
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
        grad.addColorStop(0, "#4f86c9");
        grad.addColorStop(1, "#2f5c9c");
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, cw - gap, ch - gap);
        ctx.fillStyle = "rgba(220,232,246,0.45)";
        ctx.fillRect(x + cw / 3, y, 1, ch - gap);
        ctx.fillRect(x + (2 * cw) / 3, y, 1, ch - gap);
      }
    }
  });
}
