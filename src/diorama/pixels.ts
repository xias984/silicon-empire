/** Pixel-art primitives shared by the diorama scenes. All coordinates are logical pixels. */
export type Ctx = CanvasRenderingContext2D;

export const TAU = Math.PI * 2;

/** Deterministic hash -> [0, 1). */
export function hash(a: number, b: number, c = 0): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function rng32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth value noise in [0, 1). */
export function vnoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, seed);
  const b = hash(xi + 1, yi, seed);
  const c = hash(xi, yi + 1, seed);
  const d = hash(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const blink = (t: number, hz: number, phase = 0): boolean => Math.floor(t * hz * 2 + phase) % 2 === 0;

export function rect(ctx: Ctx, x: number, y: number, w: number, h: number, c: string): void {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function px(ctx: Ctx, x: number, y: number, c: string): void {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
}

/** Filled box with a 1px border. */
export function box(ctx: Ctx, x: number, y: number, w: number, h: number, border: string, fill: string): void {
  rect(ctx, x, y, w, h, border);
  rect(ctx, x + 1, y + 1, w - 2, h - 2, fill);
}

export function disc(ctx: Ctx, cx: number, cy: number, r: number, c: string): void {
  ctx.fillStyle = c;
  const ri = Math.ceil(r);
  const x0 = Math.round(cx);
  const y0 = Math.round(cy);
  for (let dy = -ri; dy <= ri; dy++) {
    const sq = r * r - dy * dy;
    if (sq < 0) continue;
    const half = Math.floor(Math.sqrt(sq) + 0.35);
    ctx.fillRect(x0 - half, y0 + dy, half * 2 + 1, 1);
  }
}

export function line(ctx: Ctx, ax: number, ay: number, bx: number, by: number, c: string, size = 1): void {
  ctx.fillStyle = c;
  let x0 = Math.round(ax);
  let y0 = Math.round(ay);
  const x1 = Math.round(bx);
  const y1 = Math.round(by);
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (let guard = 0; guard < 4000; guard++) {
    ctx.fillRect(x0, y0, size, size);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }
}

/** Soft radial light. `rgb` is "r,g,b". */
export function glow(ctx: Ctx, cx: number, cy: number, r: number, rgb: string, alpha: number): void {
  const x = Math.round(cx);
  const y = Math.round(cy);
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${clamp(alpha, 0, 1).toFixed(3)})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(Math.floor(x - r), Math.floor(y - r), Math.ceil(r * 2), Math.ceil(r * 2));
}

/** Vertical gradient in hard pixel bands (retro sky). */
export function bands(ctx: Ctx, x: number, y: number, w: number, h: number, colors: string[]): void {
  const n = colors.length;
  for (let i = 0; i < n; i++) {
    const y0 = y + Math.round((h * i) / n);
    const y1 = y + Math.round((h * (i + 1)) / n);
    rect(ctx, x, y0, w, y1 - y0, colors[i]);
    // one dithered row softens the step
    if (i > 0) for (let dx = i % 2; dx < w; dx += 2) px(ctx, x + dx, y0 - 1, colors[i]);
  }
}

/** Draw a string-map sprite; characters missing from the palette are transparent. */
export function sprite(ctx: Ctx, rows: readonly string[], pal: Record<string, string>, x: number, y: number): void {
  const x0 = Math.round(x);
  const y0 = Math.round(y);
  for (let sy = 0; sy < rows.length; sy++) {
    const row = rows[sy];
    for (let sx = 0; sx < row.length; sx++) {
      const c = pal[row[sx]];
      if (!c) continue;
      ctx.fillStyle = c;
      ctx.fillRect(x0 + sx, y0 + sy, 1, 1);
    }
  }
}

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, w);
  c.height = Math.max(1, h);
  return c;
}
