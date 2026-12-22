import type { GameState } from '../engine/types';
import { TAU, bands, blink, box, clamp, disc, glow, hash, line, makeCanvas, px, rect, rng32, sprite, vnoise } from './pixels';
import type { Ctx } from './pixels';

/**
 * The nine Era environments of the Empire diorama. Each one owns its whole frame (background, floor, props and
 * Marco): nothing is shared between eras except the pixel primitives.
 * Owned businesses only enrich the props of the scene being drawn.
 */

interface Star { x: number; y: number; ph: number; sp: number; b: number; c: string }

/** Everything that depends only on the canvas size. Static artwork is painted once per size, on first use. */
export interface SceneCache {
  W: number;
  H: number;
  /** Floor line. */
  gy: number;
  /** Floor depth (H - gy). */
  fl: number;
  /** Baseline where furniture and Marco stand. */
  by: number;
  /** First row not covered by the HUD. */
  top: number;
  stars: Star[];
  layers: Map<string, HTMLCanvasElement>;
}

export function buildSceneCache(W: number, H: number, top: number): SceneCache {
  const fl = clamp(Math.round(H * 0.17), 10, 48);
  const gy = H - fl;
  const rnd = rng32(1337 + W * 7919 + H * 31);
  const tints = ['#ffffff', '#bcd2ff', '#ffe9c4', '#d9c4ff'];
  const stars: Star[] = [];
  const n = Math.min(700, Math.floor((W * H) / 32));
  for (let i = 0; i < n; i++)
    stars.push({
      x: Math.floor(rnd() * W),
      y: Math.floor(rnd() * H),
      ph: rnd() * TAU,
      sp: 0.6 + rnd() * 2.4,
      b: 0.35 + rnd() * 0.65,
      c: tints[Math.floor(rnd() * tints.length)],
    });
  return { W, H, gy, fl, by: gy + Math.round(fl * 0.35), top: Math.min(top, Math.round(gy * 0.4)), stars, layers: new Map() };
}

function layer(ctx: Ctx, c: SceneCache, key: string, paint: (g: Ctx) => void): void {
  let cv = c.layers.get(key);
  if (!cv) {
    cv = makeCanvas(c.W, c.H);
    const g = cv.getContext('2d');
    if (g) paint(g);
    c.layers.set(key, cv);
  }
  ctx.drawImage(cv, 0, 0);
}

const owned = (s: GameState, ...ids: number[]): number => ids.reduce((sum, i) => sum + (s.businesses[i]?.owned ?? 0), 0);
/** 1 + log-scaled count of owned units, clamped. */
const scaled = (n: number, k: number, max: number): number => clamp(1 + Math.floor(Math.log10(1 + n) * k), 1, Math.max(1, max));

function drawStars(ctx: Ctx, c: SceneCache, t: number, maxY: number): void {
  for (const st of c.stars) {
    if (st.y >= maxY) continue;
    ctx.globalAlpha = Math.max(0.08, (0.55 + 0.45 * Math.sin(t * st.sp + st.ph)) * st.b);
    px(ctx, st.x, st.y, st.c);
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- Marco

const HAIR = '#2a1a10';
const SKIN = '#e0a77a';

/** Marco standing in profile, facing right, hands on a console (12 x 22). */
const MARCO_SIDE = [
  '...HHHHH....',
  '..HHHHHHH...',
  '..HHHHHHH...',
  '..HHHSSSS...',
  '..HHVVVVV...',
  '..HHSSSSSS..',
  '...SSSSSS...',
  '....SSSS....',
  '...OOTTO....',
  '..OOOOTOO...',
  '..OOOOTOO...',
  '..oOOOTOOoSS',
  '..oOOOoooo..',
  '..ooOOTOO...',
  '..NNNNNNN...',
  '...PPPPP....',
  '...PPPPP....',
  '...PPpPP....',
  '...PP.PP....',
  '...PP.PP....',
  '...PP.PP....',
  '..BBB.BBB...',
];

/** Sleek space suit with a gold-tinted visor (14 x 22). */
const MARCO_SUIT = [
  '....WWWWWW....',
  '...WWWWWWWW...',
  '..WWVVVVVVWW..',
  '..WVGGVVVVVW..',
  '..WVGSSSSVVW..',
  '..WVSESSESVW..',
  '..WVSSSSSSVW..',
  '..WWVSSSSVWW..',
  '...wWWWWWWw...',
  '..CWWWWWWWWC..',
  '.WWWWWWWWWWWW.',
  '.WWwWDDDDWwWW.',
  '.WWwWDRGDWwWW.',
  '.WW.WDDDDW.WW.',
  '.CC.WWWWWW.CC.',
  '.ww.wwwwww.ww.',
  '....WWWWWW....',
  '....WWwwWW....',
  '....WW..WW....',
  '....CC..CC....',
  '....WW..WW....',
  '...www..www...',
];

/** Transcendent Marco, arms open, robe dissolving into light (15 x 21). */
const MARCO_HOLO = [
  '......HHH......',
  '.....HHHHH.....',
  '.....HSSSH.....',
  '.....SESES.....',
  '.....SSSSS.....',
  '......SSS......',
  'S....OOOOO....S',
  'SO..OOOOOOO..OS',
  '.OOOOOOTOOOOOO.',
  '..OOOOTTTOOOO..',
  '....OOOTOOO....',
  '....OOOOOOO....',
  '.....OOOOO.....',
  '.....TTTTT.....',
  '.....OOOOO.....',
  '....OOOOOOO....',
  '....OOOoOOO....',
  '....OOo.oOO....',
  '.....O...O.....',
  '.....o...o.....',
  '......o.o......',
];

/** Seated from behind at the garage desk: hoodie and headphones. `x` is the center, `by` the floor. */
function marcoHoodie(ctx: Ctx, x: number, by: number, t: number): void {
  const typ = Math.floor(t * 8) % 2;
  const nod = Math.floor(t * 1.5) % 4 === 0 ? 1 : 0;
  rect(ctx, x - 6, by - 12 + typ, 2, 3, '#4a2c5e');
  rect(ctx, x + 5, by - 11 - typ, 2, 3, '#4a2c5e');
  rect(ctx, x - 5, by - 13, 11, 6, '#6b4088');
  rect(ctx, x - 3, by - 13, 7, 2, '#4a2c5e'); // lowered hood
  px(ctx, x - 2, by - 11, '#8a5cab');
  px(ctx, x + 2, by - 11, '#8a5cab');
  const hy = by - 19 + nod;
  rect(ctx, x - 3, hy, 7, 6, HAIR);
  rect(ctx, x - 2, hy - 1, 5, 1, HAIR);
  px(ctx, x - 4, hy + 3, SKIN);
  px(ctx, x + 4, hy + 3, SKIN);
  rect(ctx, x - 3, hy - 2, 7, 1, '#ff2a85');
  rect(ctx, x - 5, hy + 2, 2, 3, '#ff2a85');
  rect(ctx, x + 4, hy + 2, 2, 3, '#ff2a85');
  // chair
  rect(ctx, x - 5, by - 9, 11, 5, '#241a1c');
  rect(ctx, x - 5, by - 9, 11, 1, '#4a3638');
  rect(ctx, x - 1, by - 4, 2, 3, '#5a4a48');
  rect(ctx, x - 4, by - 1, 9, 1, '#5a4a48');
}

// ---------------------------------------------------------------- Era I: garage in Turin

function garageLayout(c: SceneCache) {
  const { W, gy, by, top } = c;
  const deskX = Math.round(W * 0.05);
  const shW = clamp(Math.round(W * 0.26), 28, 78);
  const shX = W - shW - 3;
  const shY = Math.max(top + 4, gy - clamp(Math.round(shW * 1.1), 34, 76));
  const ww = clamp(shX - deskX - 48, 18, 64);
  const wh = clamp(Math.round(gy * 0.38), 16, Math.round(ww * 1.35));
  const wx = Math.round((deskX + 36 + shX) / 2 - ww / 2);
  const wy = Math.max(top, gy - 34 - wh);
  return { deskX, shX, shW, shY, wx, wy, ww, wh, lampX: deskX + 19, lampY: Math.max(4, by - 46) };
}

/** Turin at night: Alps, rooftops and the Mole Antonelliana. */
function paintTurin(g: Ctx, x: number, y: number, w: number, h: number): void {
  bands(g, x, y, w, h, ['#0a1035', '#111a4c', '#1c2a6b', '#33408c', '#5a4a8f']);
  for (let i = 0; i < w; i++) {
    const alps = h * (0.2 + 0.16 * vnoise(i * 0.16, 3, 5));
    rect(g, x + i, y + h - alps, 1, alps, '#27306b');
    if (hash(i, 8) < 0.35) px(g, x + i, y + h - alps, '#aab8e8');
  }
  for (let i = 0; i < w; ) {
    const bw = 3 + Math.floor(hash(i, 21) * 4);
    const bh = Math.max(2, Math.round(h * (0.08 + hash(i, 22) * 0.12)));
    rect(g, x + i, y + h - bh, Math.min(bw, w - i), bh, '#0a0d24');
    if (bh > 2 && i + 1 < w) px(g, x + i + 1, y + h - bh + 1, '#ffcf6a');
    i += bw;
  }
  // Mole: long needle spire, lantern, tall square dome, colonnaded base
  const mh = Math.round(h * 0.86);
  const cx = x + Math.round(w * 0.36);
  const k = mh / 18;
  for (let i = 0; i < mh; i++) {
    const f = i / mh;
    const hw =
      f < 0.36 ? 0 : f < 0.46 ? Math.max(1, Math.round(k * 0.8)) : f < 0.76 ? Math.round(k * (1.4 + 3.1 * Math.sqrt((f - 0.46) / 0.3))) : Math.round(k * 5);
    const yy = y + h - mh + i;
    rect(g, cx - hw, yy, hw * 2 + 1, 1, '#080a1c');
    if (hw > 1) px(g, cx + hw, yy, '#7f6bb0'); // moonlit edge
  }
  rect(g, cx - Math.round(k * 5), y + h - Math.round(mh * 0.25), Math.round(k * 5) * 2 + 1, 1, '#b98a4a');
  for (let i = -Math.round(k * 4); i <= k * 4; i += 2) px(g, cx + i, y + h - Math.max(2, Math.round(mh * 0.13)), '#ffcf6a');
}

function paintGarage(g: Ctx, c: SceneCache): void {
  const { W, H, gy, fl } = c;
  const L = garageLayout(c);
  // brick wall over a concrete base
  rect(g, 0, 0, W, gy, '#24130f');
  const conc = gy - clamp(Math.round(gy * 0.3), 14, 46);
  for (let y = 0, r = 0; y < conc; y += 4, r++)
    for (let x = r % 2 ? -4 : 0; x < W; x += 8) {
      const v = hash(x, y, 4);
      rect(g, x, y, 7, 3, v < 0.16 ? '#6b3626' : v < 0.5 ? '#54291e' : v < 0.85 ? '#482219' : '#3a1b15');
    }
  rect(g, 0, conc, W, gy - conc, '#3b3431');
  rect(g, 0, conc, W, 1, '#5a4f49');
  for (let i = 0; i < W * 0.7; i++)
    px(g, Math.floor(hash(i, 31) * W), conc + 2 + Math.floor(hash(i, 32) * (gy - conc - 2)), hash(i, 33) < 0.5 ? '#332d2a' : '#463d39');
  rect(g, 0, 0, W, 3, '#1a0f0a');
  rect(g, 0, 3, W, 1, '#4a2f1c');
  for (let x = 8; x < W; x += 26) rect(g, x, 0, 4, 6, '#2e1c10');

  // tall screens: pegboard with tools and a poster fill the upper wall
  if (gy > 130) {
    const py = c.top + 6;
    const pw = Math.min(44, W - 20);
    box(g, 8, py, pw, 26, '#2e1c10', '#8a5a2b');
    for (let y = py + 3; y < py + 24; y += 3) for (let x = 11; x < 6 + pw; x += 3) px(g, x, y, '#6b4526');
    rect(g, 14, py + 5, 2, 12, '#9aa2b8');
    rect(g, 12, py + 4, 6, 3, '#c7cfe8');
    line(g, 24, py + 5, 31, py + 17, '#c7cfe8', 2);
    disc(g, 41, py + 11, 4, '#ff7a1a');
    disc(g, 41, py + 11, 2, '#8a5a2b');
    box(g, W - 34, py + 2, 24, 32, '#120a08', '#1f2a4a');
    rect(g, W - 24, py + 8, 4, 12, '#e8ecff');
    rect(g, W - 26, py + 16, 8, 4, '#ff2a85');
    rect(g, W - 23, py + 21, 2, 6, '#ffb000');
  }

  // window
  rect(g, L.wx - 2, L.wy - 2, L.ww + 4, L.wh + 4, '#2e1c10');
  rect(g, L.wx - 2, L.wy - 2, L.ww + 4, 1, '#7a5230');
  paintTurin(g, L.wx, L.wy, L.ww, L.wh);
  rect(g, L.wx + Math.round(L.ww * 0.66), L.wy, 1, L.wh, '#4a2f1c');
  rect(g, L.wx, L.wy + Math.round(L.wh * 0.34), L.ww, 1, '#4a2f1c');
  rect(g, L.wx - 3, L.wy + L.wh + 2, L.ww + 6, 2, '#7a5230');

  // roll-up shutter
  rect(g, L.shX - 3, L.shY - 5, L.shW + 6, gy - L.shY + 5, '#17100e');
  rect(g, L.shX - 3, L.shY - 5, L.shW + 6, 5, '#6b5f58');
  rect(g, L.shX - 3, L.shY - 5, L.shW + 6, 1, '#94857b');
  for (let y = L.shY; y < gy; y += 4) {
    rect(g, L.shX, y, L.shW, 4, '#7d7168');
    rect(g, L.shX, y, L.shW, 1, '#a39588');
    rect(g, L.shX, y + 3, L.shW, 1, '#4a413b');
  }
  rect(g, L.shX + Math.floor(L.shW / 2) - 4, gy - 6, 8, 2, '#2a2320');

  // concrete floor with a worn rug
  rect(g, 0, gy, W, H - gy, '#4a4340');
  rect(g, 0, gy, W, 1, '#1c1512');
  for (let i = 0; i < (W * fl) / 26; i++) px(g, Math.floor(hash(i, 41) * W), gy + 1 + Math.floor(hash(i, 42) * (fl - 1)), hash(i, 43) < 0.5 ? '#3d3734' : '#5a524e');
  const rugY = gy + Math.round(fl * 0.3);
  const rugH = Math.max(4, Math.round(fl * 0.45));
  for (let i = 0; i < rugH; i++) rect(g, L.deskX - 2 - Math.floor(i / 2), rugY + i, 42 + i, 1, i === 1 || i === rugH - 2 ? '#d98a2b' : '#7a2a2a');
  disc(g, W * 0.62, gy + fl * 0.6, 3, '#36302e');
}

function drawGarage(ctx: Ctx, c: SceneCache, t: number, s: GameState): void {
  const { gy, by } = c;
  const L = garageLayout(c);
  layer(ctx, c, 'garage', (g) => paintGarage(g, c));

  // stars and the Mole beacon outside
  for (let i = 0; i < L.ww * 0.6; i++)
    if (Math.sin(t * 2 + i * 1.7) > -0.2)
      px(ctx, L.wx + Math.floor(hash(i, 1) * L.ww), L.wy + Math.floor(hash(i, 2) * L.wh * 0.42), i % 3 ? '#bcd2ff' : '#ffffff');
  disc(ctx, L.wx + L.ww * 0.84, L.wy + L.wh * 0.18, 1.6, '#fff4c2');
  const tipY = L.wy + L.wh - Math.round(L.wh * 0.86);
  px(ctx, L.wx + Math.round(L.ww * 0.36), tipY - 1, blink(t, 1) ? '#ffffff' : '#ffd24a');

  // light leaking under the shutter
  ctx.globalAlpha = 0.5 + 0.15 * Math.sin(t * 1.3);
  rect(ctx, L.shX, gy - 1, L.shW, 1, '#ffb45a');
  ctx.globalAlpha = 1;

  // old PCs and cardboard boxes pile up with the first scripts
  const boxes = scaled(owned(s, 0), 2, 7);
  const bx = L.shX - 2;
  for (let i = 0; i < boxes; i++) {
    const row = i < 3 ? 0 : i < 5 ? 1 : 2;
    const col = i < 3 ? i : i < 5 ? i - 2.5 : 1;
    const x = Math.round(bx + col * 9);
    const y = by - 7 - row * 7;
    if (i % 3 === 2) {
      box(ctx, x, y, 8, 7, '#8f8871', '#c9c1a6');
      rect(ctx, x + 2, y + 2, 4, 1, '#4a4436');
      px(ctx, x + 2, y + 5, blink(t, 1.4, i) ? '#39ff14' : '#1a4a10');
      px(ctx, x + 5, y + 5, hash(i, Math.floor(t * 9)) < 0.5 ? '#ffb000' : '#5a3a00');
    } else {
      rect(ctx, x, y, 8, 7, '#9a6a35');
      rect(ctx, x, y, 8, 1, '#c08a4a');
      rect(ctx, x + 3, y, 2, 7, '#c8a070');
    }
  }

  // desk, tower and CRT
  const dx = L.deskX;
  rect(ctx, dx, by - 10, 38, 2, '#9a6433');
  rect(ctx, dx, by - 10, 38, 1, '#c08a4a');
  rect(ctx, dx, by - 8, 38, 1, '#4a2f1c');
  rect(ctx, dx + 35, by - 8, 2, 8, '#6b4526');
  box(ctx, dx + 1, by - 8, 7, 8, '#8f8871', '#b5ac91');
  rect(ctx, dx + 3, by - 6, 3, 1, '#4a4436');
  px(ctx, dx + 3, by - 3, blink(t, 1.2) ? '#39ff14' : '#1a4a10');
  px(ctx, dx + 5, by - 3, hash(7, Math.floor(t * 12)) < 0.4 ? '#ff4d4d' : '#4a1a10');
  const mx = dx + 11;
  const my = by - 25;
  glow(ctx, mx + 8, my + 6, 21, '57,255,20', 0.2 + 0.05 * Math.sin(t * 7));
  rect(ctx, mx - 1, my - 1, 18, 15, '#6f6853');
  rect(ctx, mx, my, 16, 13, '#d6ceb2');
  rect(ctx, mx + 2, my + 2, 12, 8, '#02140a');
  const scroll = Math.floor(t * 2.5);
  for (let r = 0; r < 4; r++) {
    const seed = r + scroll;
    const indent = Math.floor(hash(seed, 5) * 3);
    rect(ctx, mx + 3 + indent, my + 2 + r * 2, Math.min(10 - indent, 2 + Math.floor(hash(seed, 3) * 9)), 1, hash(seed, 9) < 0.25 ? '#c8ffb8' : '#39ff14');
  }
  rect(ctx, mx + 6, by - 11, 4, 1, '#8f8871');

  // coffee and steam
  rect(ctx, dx + 31, by - 13, 3, 3, '#f0e6d0');
  rect(ctx, dx + 31, by - 13, 3, 1, '#3d2716');
  px(ctx, dx + 34, by - 12, '#f0e6d0');
  for (let k = 0; k < 5; k++) {
    const f = (t * 0.55 + k / 5) % 1;
    ctx.globalAlpha = (1 - f) * 0.8;
    px(ctx, dx + 32 + Math.round(Math.sin(f * 7 + k * 2) * 1.4), by - 14 - f * 13, '#f0e6d8');
  }
  ctx.globalAlpha = 1;
  marcoHoodie(ctx, mx + 8, by, t);

  // hanging tungsten lamp: the cone lights everything drawn so far
  const lx = L.lampX + Math.round(Math.sin(t * 0.8));
  const flick = hash(3, Math.floor(t * 15)) < 0.03 ? 0.4 : 1;
  rect(ctx, L.lampX, 0, 1, L.lampY, '#120a08');
  const coneH = by - L.lampY - 4;
  for (let i = 0; i < coneH; i++) {
    const hw = 3 + i * 0.5;
    ctx.globalAlpha = 0.17 * flick * (1 - (i / coneH) * 0.65);
    rect(ctx, lx - hw, L.lampY + 4 + i, hw * 2 + 1, 1, '#ffb45a');
  }
  ctx.globalAlpha = 1;
  glow(ctx, lx, L.lampY + 4, 30, '255,180,90', 0.42 * flick);
  rect(ctx, lx - 1, L.lampY, 3, 1, '#3a5a3a');
  rect(ctx, lx - 3, L.lampY + 1, 7, 1, '#4a7a4a');
  rect(ctx, lx - 5, L.lampY + 2, 11, 2, '#5a9058');
  rect(ctx, lx - 2, L.lampY + 4, 5, 2, flick < 1 ? '#d98a2b' : '#fff0c0');
  // dust in the light
  for (let k = 0; k < 8; k++) {
    const f = (t * 0.05 + hash(k, 61)) % 1;
    ctx.globalAlpha = 0.55 * Math.sin(f * Math.PI);
    px(ctx, lx + (hash(k, 62) - 0.5) * 26 + Math.sin(t * 0.7 + k) * 2, L.lampY + 8 + f * coneH * 0.8, '#ffe0a8');
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- Era II: startup loft

function paintLoft(g: Ctx, c: SceneCache): void {
  const { W, H, gy, fl } = c;
  const rnd = rng32(77 + W);
  // panoramic night city
  bands(g, 0, 0, W, gy, ['#071026', '#0a1833', '#0d2244', '#123057', '#1a406b']);
  for (const [lo, hi, col, lit] of [
    [0.4, 0.72, '#0e1d3a', 0.12],
    [0.22, 0.52, '#081226', 0.34],
  ] as const) {
    for (let x = -2; x < W; ) {
      const w = 6 + Math.floor(rnd() * 10);
      const h = Math.round(gy * (lo + rnd() * (hi - lo)));
      rect(g, x, gy - h, w, h, col);
      for (let y = gy - h + 2; y < gy - 8; y += 3)
        for (let i = x + 1; i < x + w - 1; i += 2) if (rnd() < lit) px(g, i, y, rnd() < 0.6 ? '#ffd98a' : '#7fd8ff');
      x += w + (rnd() < 0.4 ? 1 : 0);
    }
  }
  // window frames
  const sill = gy - 9;
  const pane = clamp(Math.round(W / 5), 24, 48);
  for (let x = Math.round(pane / 2); x < W; x += pane) {
    rect(g, x, 0, 2, sill, '#26365c');
    rect(g, x, 0, 1, sill, '#3f588c');
  }
  if (gy > 110) for (let y = Math.round(gy * 0.36); y < sill - 30; y += Math.round(gy * 0.34)) rect(g, 0, y, W, 1, '#26365c');
  rect(g, 0, sill, W, gy - sill, '#e4e8f2');
  rect(g, 0, sill, W, 1, '#ffffff');
  rect(g, 0, gy - 2, W, 2, '#9aa6c4');
  // ceiling with exposed duct
  rect(g, 0, 0, W, 3, '#1a2440');
  // wooden floor boards in perspective
  rect(g, 0, gy, W, H - gy, '#a8683a');
  let y = gy;
  for (let step = 2, r = 0; y < H; step += Math.max(1, Math.round(fl / 14)), r++) {
    rect(g, 0, y, W, 1, '#7a4524');
    for (let x = Math.floor(hash(r, 51) * 20); x < W; x += 18 + Math.floor(hash(r, x, 52) * 16)) {
      rect(g, x, y, 1, Math.min(step, H - y), '#7a4524');
      if (hash(r, x, 53) < 0.4) rect(g, x + 1, y + 1, 14, Math.min(step, H - y) - 1, '#b87846');
    }
    y += step;
  }
}

function dualDesk(ctx: Ctx, x: number, by: number, t: number, seed: number): void {
  rect(ctx, x, by - 14, 27, 2, '#f0f3fa');
  rect(ctx, x, by - 12, 27, 1, '#8d9abc');
  rect(ctx, x + 4, by - 11, 2, 11, '#6b7899');
  rect(ctx, x + 21, by - 11, 2, 11, '#6b7899');
  rect(ctx, x + 2, by - 1, 6, 1, '#4a5676');
  rect(ctx, x + 19, by - 1, 6, 1, '#4a5676');
  glow(ctx, x + 13, by - 21, 19, '0,240,255', 0.2);
  for (let m = 0; m < 2; m++) {
    const mx = x + 1 + m * 13;
    box(ctx, mx, by - 25, 12, 9, '#1b2036', m ? '#06222b' : '#0d1030');
    rect(ctx, mx + 5, by - 16, 2, 2, '#4a5676');
    if (m === 0)
      for (let r = 0; r < 3; r++) rect(ctx, mx + 2, by - 23 + r * 2, 2 + Math.floor(hash(r + seed, Math.floor(t * 2)) * 7), 1, r % 2 ? '#ff2a85' : '#00f0ff');
    else for (let i = 0; i < 4; i++) rect(ctx, mx + 2 + i * 2, by - 18 - Math.round(1 + 3 * Math.abs(Math.sin(t * 1.5 + i + seed))), 1, 4, '#39ff14');
  }
}

function drawLoft(ctx: Ctx, c: SceneCache, t: number, s: GameState): void {
  const { W, gy, fl, by } = c;
  layer(ctx, c, 'loft', (g) => paintLoft(g, c));

  // neon strips along the ceiling, reflected on the floor
  const buzz = hash(5, Math.floor(t * 12)) < 0.04 ? 0.4 : 1;
  for (const [x0, w, col] of [
    [0.03, 0.42, '#00f0ff'],
    [0.53, 0.44, '#ff2a85'],
  ] as const) {
    ctx.globalAlpha = 0.22 * buzz;
    rect(ctx, W * x0 - 1, 2, W * w + 2, 5, col);
    ctx.globalAlpha = buzz;
    rect(ctx, W * x0, 3, W * w, 2, col);
    ctx.globalAlpha = 0.17 * buzz;
    rect(ctx, W * x0, gy + 1, W * w, fl, col);
  }
  ctx.globalAlpha = 1;

  const deskX = Math.round(W * 0.04) + 11;
  const rackMaxW = Math.max(24, W * 0.36);
  const rackN = Math.min(Math.floor(rackMaxW / 12), scaled(owned(s, 1, 2), 1.8, 12));
  const rackX = W - 3 - rackN * 12;
  const rackH = clamp(Math.round(gy * 0.6), 30, 58);
  const boardX = deskX + 32;
  const free = W - 3 - Math.floor(rackMaxW / 12) * 12 - boardX;

  // whiteboard with an ever-growing pixel chart
  const bw = clamp(free - 4, 20, 42);
  const bh = clamp(Math.round(bw * 0.68), 17, 28);
  const bY = by - 13 - bh;
  rect(ctx, boardX + 3, bY + bh, 1, 13, '#8d9abc');
  rect(ctx, boardX + bw - 4, bY + bh, 1, 13, '#8d9abc');
  rect(ctx, boardX - 1, bY - 1, bw + 2, bh + 2, '#6b7899');
  rect(ctx, boardX, bY, bw, bh, '#f7f9ff');
  rect(ctx, boardX + 2, bY + 2, 1, bh - 4, '#4a5676');
  rect(ctx, boardX + 2, bY + bh - 3, bw - 4, 1, '#4a5676');
  const grow = Math.min(1, 0.4 + (t % 6) / 5);
  const pts = bw - 7;
  let lastX = 0;
  let lastY = 0;
  for (let i = 0; i <= pts * grow; i++) {
    const f = i / pts;
    lastX = boardX + 4 + i;
    lastY = bY + bh - 5 - Math.round((bh - 9) * f * f + Math.sin(i * 1.1) * 1.2 * (1 - f));
    if (i % 4 === 0) rect(ctx, lastX, lastY + 2, 2, bY + bh - 3 - lastY - 2, '#a8e8f0');
    rect(ctx, lastX, lastY, 1, 2, '#ff2a85');
  }
  if (grow === 1) {
    line(ctx, lastX - 2, lastY, lastX, lastY, '#ff2a85');
    line(ctx, lastX, lastY, lastX, lastY + 3, '#ff2a85');
  }

  // on wide screens: a second standing desk and a plant
  if (free > bw + 40) {
    dualDesk(ctx, boardX + bw + 10, by, t, 9);
    if (free > bw + 58) {
      const plx = boardX + bw + 46;
      rect(ctx, plx, by - 6, 7, 6, '#f0f3fa');
      for (let k = 0; k < 7; k++) line(ctx, plx + 3, by - 6, plx + 3 + (k - 3) * 2, by - 14 - (3 - Math.abs(k - 3)) * 2, k % 2 ? '#2fae5a' : '#1f8a45');
    }
  }

  // server racks: more businesses, more racks
  for (let i = 0; i < rackN; i++) {
    const x = rackX + i * 12;
    const y0 = by - rackH;
    rect(ctx, x, y0, 11, rackH, '#41507a');
    rect(ctx, x + 1, y0 + 1, 9, rackH - 2, '#0b1020');
    for (let y = y0 + 2, u = 0; y + 3 < by; y += 4, u++) {
      rect(ctx, x + 2, y, 7, 3, '#1b2440');
      for (let l = 0; l < 3; l++) {
        const h = hash(i * 31 + u, l, Math.floor(t * (3 + (u % 3))));
        px(ctx, x + 3 + l * 2, y + 1, h < 0.45 ? '#39ff14' : h < 0.85 ? '#00f0ff' : '#0b2a24');
      }
    }
  }
  glow(ctx, rackX + rackN * 6, by - rackH / 2, 26, '0,240,160', 0.16);

  // data packets float from the racks to the desk
  const packets = 5 + rackN * 2;
  for (let k = 0; k < packets; k++) {
    const f = (t * 0.16 + k / packets) % 1;
    const x = rackX + 6 - f * (rackX - deskX - 14);
    const y = by - rackH - 2 - Math.sin(f * Math.PI) * 10 + Math.sin(t * 2 + k) * 2 + f * (rackH - 28);
    ctx.globalAlpha = Math.min(1, Math.sin(f * Math.PI) * 2.5);
    rect(ctx, x, y, 3, 3, k % 2 ? '#00f0ff' : '#39ff14');
    px(ctx, x + 1, y + 1, '#ffffff');
    ctx.globalAlpha *= 0.4;
    rect(ctx, x + 3, y + 1, 4, 1, k % 2 ? '#00f0ff' : '#39ff14');
  }
  ctx.globalAlpha = 1;

  dualDesk(ctx, deskX, by, t, 0);
  sprite(
    ctx,
    MARCO_SIDE,
    { H: HAIR, S: SKIN, V: SKIN, O: '#2f6fb5', o: '#1f4d85', T: '#ffffff', N: '#5a3a20', P: '#d2b48c', p: '#a88a62', B: '#ffffff' },
    deskX - 11,
    by - 22 + (blink(t, 1) ? 0 : 1)
  );
  rect(ctx, deskX - 8, by - 1, 7, 1, '#ffffff');
}

// ---------------------------------------------------------------- Era III: AI cleanroom

function drawAiLab(ctx: Ctx, c: SceneCache, t: number, s: GameState): void {
  const { W, H, top } = c;
  const hz = Math.round(H * 0.6);
  const cx = Math.round(W / 2);
  layer(ctx, c, 'lab', (g) => {
    bands(g, 0, 0, W, hz, ['#02100f', '#03181a', '#052326', '#083134', '#0c4446']);
    // clean wall panels vanish toward the center
    for (let i = 1; i <= 7; i++) {
      const d = Math.round((W / 2) * (i / 7) ** 1.5);
      rect(g, cx - d, 0, 1, hz, '#0e5552');
      rect(g, cx + d, 0, 1, hz, '#0e5552');
    }
    rect(g, 0, hz - 3, W, 3, '#0f6a62');
    rect(g, 0, hz - 1, W, 1, '#7dffe0');
    rect(g, 0, hz, W, H - hz, '#021312');
  });

  // perspective grid floor flowing toward the viewer
  const depth = H - hz;
  for (let i = 0; i < 9; i++) {
    const f = ((i + t * 0.7) % 9) / 9;
    ctx.globalAlpha = 0.25 + 0.65 * f;
    rect(ctx, 0, hz + f * f * depth, W, 1, '#00e0b8');
  }
  for (let i = -9; i <= 9; i++) {
    ctx.globalAlpha = 0.5;
    line(ctx, cx + i * (W / 40), hz, cx + i * (W / 7), H, i % 3 ? '#0a8f7c' : '#39ffb0');
  }
  ctx.globalAlpha = 1;

  // monolithic mainframes, far to near
  const pillars = scaled(owned(s, 2, 3, 4), 1.1, 4);
  for (let k = pillars - 1; k >= 0; k--) {
    const near = 1 - k / 4.5;
    const w = Math.max(5, Math.round(clamp(W * 0.13, 13, 30) * near));
    const base = hz + Math.round(depth * (0.12 + 0.5 * near * near));
    const y0 = Math.round(base - Math.min(base - 2, (hz - 2) * (0.5 + 0.5 * near)));
    const off = Math.round(W * (0.01 + 0.085 * k));
    for (const left of [true, false]) {
      const x = left ? off : W - off - w;
      rect(ctx, x, y0, w, base - y0, k % 2 ? '#0b2b33' : '#0f3840');
      rect(ctx, left ? x + w - 2 : x, y0, 2, base - y0, '#1f6f74');
      rect(ctx, x, y0, w, 1, '#8affea');
      const slit = left ? x + w - 4 : x + 3;
      rect(ctx, slit, y0 + 3, 1, base - y0 - 6, blink(t, 0.7, k) ? '#39ff14' : '#00c8a0');
      for (let y = y0 + 4; y < base - 3; y += 4)
        for (let i = 0; i < w - 7; i += 2) {
          const h = hash(k * 91 + i + (left ? 0 : 500), y, Math.floor(t * 4 + hash(y, i) * 4));
          px(ctx, x + (left ? 1 : 6) + i, y, h < 0.4 ? '#39ff14' : h < 0.62 ? '#00f0ff' : '#0a4a48');
        }
      ctx.globalAlpha = 0.18;
      rect(ctx, x, base, w, Math.min(H - base, 5), '#39ffb0');
      ctx.globalAlpha = 1;
    }
  }

  // the levitating Neural Network Core
  const R = clamp(Math.round(Math.min(W * 0.1, H * 0.15)), 7, 22);
  const cy = Math.round(clamp(hz * 0.52, top + R * 0.8, hz - R) + Math.sin(t * 1.4) * 1.5);
  const pulse = 0.5 + 0.5 * Math.sin(t * 3);
  ctx.globalAlpha = 0.12 + 0.08 * pulse;
  for (let i = 0; i < H * 0.82 - cy; i++) rect(ctx, cx - 2 - i * 0.16, cy + i, 5 + i * 0.32, 1, '#7dffe0');
  ctx.globalAlpha = 1;
  glow(ctx, cx, cy, R * 2.7, '0,255,190', 0.38 + 0.22 * pulse);

  // data arcs from the pillars into the core
  const inner = Math.round(W * (0.01 + 0.085 * (pillars - 1)) + 6);
  for (const dir of [-1, 1])
    for (let k = 0; k < 5; k++) {
      const f = (t * 0.5 + k / 5) % 1;
      const x0 = dir < 0 ? inner : W - inner;
      rect(ctx, x0 + (cx - x0) * f, cy + (1 - f) * 10 - Math.sin(f * Math.PI) * 9, 2, 1, k % 2 ? '#39ff14' : '#00f0ff');
    }

  const count = 8 + pillars * 2;
  const nodes = Array.from({ length: count }, (_, k) => {
    const shell = k % 2;
    const a = (k / count) * TAU + t * (shell ? -0.45 : 0.6);
    const rr = R * (shell ? 2.05 : 1.5);
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * (shell ? 0.62 : 0.85), Math.sin(a)] as const;
  });
  nodes.forEach(([x, y], k) => {
    const [x2, y2] = nodes[(k + 2) % count];
    ctx.globalAlpha = 0.45;
    line(ctx, x, y, x2, y2, '#12a08c');
    ctx.globalAlpha = 0.3;
    line(ctx, x, y, cx, cy, '#00f0ff');
  });
  ctx.globalAlpha = 1;
  disc(ctx, cx, cy, R, '#04352f');
  disc(ctx, cx, cy, R - 1, '#087a66');
  disc(ctx, cx, cy, R * (0.62 + 0.1 * pulse), '#12d6a4');
  disc(ctx, cx, cy, R * (0.36 + 0.1 * pulse), '#b8fff0');
  disc(ctx, cx, cy, R * 0.18, '#ffffff');
  // cortex folds crawling over the sphere
  for (let k = 0; k < R * 5; k++) {
    const a = hash(k, 71) * TAU + t * 0.25;
    const d = Math.sqrt(hash(k, 72)) * (R - 1);
    if (Math.sin(t * 4 + k) > 0.2) px(ctx, cx + Math.cos(a) * d, cy + Math.sin(a) * d, k % 3 ? '#39ff14' : '#eafffa');
  }
  // synapse arcs: jagged lightning, re-rolled several times per second
  const zap = Math.floor(t * 9);
  for (let k = 0; k < 3; k++) {
    const [nx, ny] = nodes[Math.floor(hash(zap, k) * count)];
    let ax = cx;
    let ay = cy;
    for (let j = 1; j <= 4; j++) {
      const wob = j < 4 ? 5 : 0;
      const bx = cx + ((nx - cx) * j) / 4 + (hash(zap, k, j) - 0.5) * wob;
      const by2 = cy + ((ny - cy) * j) / 4 + (hash(zap, k, j + 9) - 0.5) * wob;
      line(ctx, ax, ay, bx, by2, '#eafffa');
      ax = bx;
      ay = by2;
    }
  }
  nodes.forEach(([x, y, z], k) => {
    const sz = z > 0 ? 3 : 2;
    rect(ctx, x - 1, y - 1, sz, sz, blink(t, 1.5, k) ? '#39ff14' : '#00f0ff');
    if (z > 0) px(ctx, x, y, '#ffffff');
  });

  // Marco in a lab coat at a floating holographic console
  const my = Math.round(hz + depth * 0.68);
  const mx = Math.round(cx - Math.max(32, R * 2.4));
  ctx.globalAlpha = 0.4;
  rect(ctx, mx, my, 11, 1, '#39ffb0');
  ctx.globalAlpha = 1;
  sprite(
    ctx,
    MARCO_SIDE,
    { H: HAIR, S: SKIN, V: SKIN, O: '#f2fbff', o: '#b9d6dc', T: '#0f8a78', N: '#d7ecf0', P: '#23404a', p: '#1a3038', B: '#0d1c20' },
    mx,
    my - 22
  );
  const hx = mx + 14;
  const hy = my - 21 + Math.round(Math.sin(t * 2));
  ctx.globalAlpha = 0.3;
  rect(ctx, hx, hy, 17, 12, '#00f0ff');
  ctx.globalAlpha = 0.95;
  rect(ctx, hx, hy, 17, 1, '#8affff');
  rect(ctx, hx, hy + 11, 17, 1, '#8affff');
  for (let i = 0; i < 13; i++) px(ctx, hx + 2 + i, hy + 5 + Math.sin(t * 5 + i * 0.8) * 2.5, '#eaffff');
  rect(ctx, hx + 2, hy + 9, 3 + Math.floor(t * 3) % 11, 1, '#39ff14');
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < 6; i++) rect(ctx, hx + 8 - i / 2, my - 3 - i, 1 + i, 1, '#00f0ff');
  ctx.globalAlpha = 1;
  rect(ctx, hx + 5, my - 2, 7, 2, '#1f6f74');
}

// ---------------------------------------------------------------- Era IV: cyberpunk megafactory

function paintSkyline(g: Ctx, c: SceneCache): void {
  const { W, H, gy, fl } = c;
  const rnd = rng32(4242 + W * 13);
  bands(g, 0, 0, W, gy, ['#14052e', '#2a0845', '#4c0c5c', '#7d1466', '#b8265f', '#e8553f', '#ffa23a']);
  // low sun sliced by scanlines
  const sr = clamp(Math.round(Math.min(W * 0.15, gy * 0.26)), 9, 30);
  const sx = Math.round(W * 0.6);
  const sy = Math.round(gy * 0.66);
  disc(g, sx, sy, sr, '#ffd24a');
  for (let i = 0; i < sr; i += 3) rect(g, sx - sr, sy + i, sr * 2 + 1, 1, '#e8553f');
  for (const [lo, hi, col, lit] of [
    [0.34, 0.66, '#4a1050', 0.08],
    [0.16, 0.42, '#1c0730', 0.26],
  ] as const) {
    for (let x = -3; x < W; ) {
      const w = 6 + Math.floor(rnd() * 11);
      const h = Math.round(gy * (lo + rnd() * (hi - lo)));
      if (rnd() < 0.84) {
        rect(g, x, gy - h, w, h, col);
        rect(g, x, gy - h, 1, h, '#8a1f6a');
        if (rnd() < 0.35) rect(g, x + (w >> 1), gy - h - 5, 1, 5, col);
        for (let y = gy - h + 2; y < gy - 2; y += 3)
          for (let i = x + 2; i < x + w - 1; i += 2) if (rnd() < lit) px(g, i, y, rnd() < 0.6 ? '#ffb000' : '#ff5ab0');
      }
      x += w + 1;
    }
  }
  // steel terrace
  rect(g, 0, gy, W, H - gy, '#231326');
  rect(g, 0, gy, W, 1, '#ff2a85');
  rect(g, 0, gy + 1, W, 2, '#4a2a4a');
  for (let x = 0; x < W; x += 16) {
    rect(g, x, gy + 3, 1, fl, '#160a1a');
    px(g, x + 3, gy + 5, '#6b4a6b');
  }
  for (let y = 0; y < 3; y++) for (let x = -4; x < W; x++) if ((x + y + 400) % 8 < 4) px(g, x, H - 3 + y, '#ffb000');
}

const ROBOT = ['...A....', '..MMMM..', '.MEMEMM.', '.MMMMMM.', '..mmmm..', 'MMMCMMMM', 'M.MMMM.M', 'm.MMMM.m', '..M..M..', '.mm..mm.'];
const ROBOT_COLORS = [
  ['#cfd5e6', '#8892b0'],
  ['#ff8a3a', '#b04a10'],
  ['#ff5ab0', '#a01a60'],
  ['#5ff6ff', '#1a8a9a'],
];

function drawDrone(ctx: Ctx, x: number, y: number, t: number, k: number, dir: number): void {
  if (Math.sin(t * 0.9 + k * 2) > 0.2) {
    ctx.globalAlpha = 0.2;
    for (let i = 1; i < 12; i++) rect(ctx, x - i / 2, y + 2 + i, i + 1, 1, k % 2 ? '#ffb000' : '#00f0ff');
    ctx.globalAlpha = 1;
  }
  glow(ctx, x, y, 7, k % 2 ? '255,176,0' : '0,240,255', 0.45);
  rect(ctx, x - 4, y, 9, 1, '#0c0618');
  rect(ctx, x - 2, y, 5, 2, '#d8dcf0');
  rect(ctx, x - 1, y - 1, 3, 1, '#ffffff');
  const spin = Math.floor(t * 24 + k) % 2 === 0;
  rect(ctx, spin ? x - 6 : x - 5, y - 1, spin ? 4 : 2, 1, '#ffffff');
  rect(ctx, spin ? x + 3 : x + 4, y - 1, spin ? 4 : 2, 1, '#ffffff');
  px(ctx, x + 2 * dir, y + 1, blink(t, 1.5, k) ? '#ff2a2a' : '#39ff14');
}

function drawMegafactory(ctx: Ctx, c: SceneCache, t: number, s: GameState): void {
  const { W, gy, by, top } = c;
  layer(ctx, c, 'skyline', (g) => paintSkyline(g, c));

  // holographic skyscrapers: translucent, scanned, flickering
  const towers = W > 200 ? 4 : 3;
  for (let k = 0; k < towers; k++) {
    const col = k % 2 ? '#ff2a85' : '#00f0ff';
    const w = clamp(Math.round(W * 0.09), 11, 22);
    const h = Math.round(gy * (0.6 + 0.14 * ((k * 2) % 3)));
    const x = Math.round(W * (0.12 + (0.78 * k) / (towers - 1)) - w / 2);
    const y0 = gy - h;
    const on = hash(k, Math.floor(t * 8)) < 0.05 ? 0.4 : 1;
    ctx.globalAlpha = 0.16 * on;
    rect(ctx, x, y0, w, h, col);
    ctx.globalAlpha = 0.75 * on;
    rect(ctx, x, y0, 1, h, col);
    rect(ctx, x + w - 1, y0, 1, h, col);
    rect(ctx, x, y0, w, 1, col);
    ctx.globalAlpha = 0.3 * on;
    for (let y = y0 + 4; y < gy; y += 5) rect(ctx, x, y, w, 1, col);
    ctx.globalAlpha = 0.9 * on;
    rect(ctx, x, y0 + ((t * 14 + k * 20) % h), w, 1, '#ffffff');
    // rotating billboard glyph
    for (let i = 0; i < 4; i++) rect(ctx, x + 3, y0 + 6 + i * 2, 2 + Math.floor(hash(i, k, Math.floor(t * 1.5)) * (w - 7)), 1, '#ffffff');
  }
  ctx.globalAlpha = 1;

  // drone patrols
  const drones = scaled(owned(s, 5, 6, 7), 1.7, 9) + 1;
  const lanes = Math.max(8, gy - top - 34);
  for (let k = 0; k < drones; k++) {
    const dir = k % 2 ? -1 : 1;
    let x = ((t * (9 + k * 2.4) + k * 53) % (W + 24)) - 12;
    if (dir < 0) x = W - x;
    drawDrone(ctx, Math.round(x), Math.round(top + 2 + ((k * 7) % lanes) + Math.sin(t * 2.3 + k) * 1.5), t, k, dir);
  }

  // conveyor in the foreground
  const beltX = Math.round(W * 0.06) + 28;
  const beltY = by + 1;
  const bw = W - beltX;
  rect(ctx, beltX, beltY, bw, 5, '#120a18');
  rect(ctx, beltX, beltY, bw, 1, '#ffb000');
  rect(ctx, beltX, beltY + 4, bw, 1, '#6b4a6b');
  for (let x = beltX + (Math.floor(t * 12) % 6); x < W; x += 6) rect(ctx, x, beltY + 2, 2, 1, '#a06a8a');
  for (let x = beltX + 4; x < W; x += 18) rect(ctx, x, beltY + 5, 2, 3, '#4a2a4a');

  const span = bw + 12;
  const bots = Math.max(3, Math.floor(bw / 19));
  ctx.save();
  ctx.beginPath();
  ctx.rect(beltX, 0, bw, c.H);
  ctx.clip();
  for (let k = 0; k < bots; k++) {
    const x = beltX - 10 + ((t * 12 + (k * span) / bots) % span);
    const [m, d] = ROBOT_COLORS[k % ROBOT_COLORS.length];
    sprite(ctx, ROBOT, { M: m, m: d, E: blink(t, 0.8, k) ? '#00f0ff' : '#ffffff', C: '#ff2a2a', A: '#ffd24a' }, x, beltY - 10);
  }
  ctx.restore();

  // articulated welding arms
  const arms = Math.min(Math.max(2, Math.floor(bw / 34)), scaled(owned(s, 5, 6), 1.2, 6) + 1);
  const seg = clamp(Math.round(gy * 0.17), 11, 18);
  for (let k = 0; k < arms; k++) {
    const ax = Math.round(beltX + (bw * (k + 0.5)) / arms);
    const cyc = t * 1.5 + k * 1.9;
    const sy = gy - 7;
    rect(ctx, ax - 4, gy - 5, 9, 6, '#3a2140');
    rect(ctx, ax - 4, gy - 5, 9, 1, '#8a5a8a');
    const a1 = -Math.PI / 2 - 0.35 + 0.35 * Math.sin(cyc);
    const ex = ax + Math.cos(a1) * seg;
    const ey = sy + Math.sin(a1) * seg;
    const a2 = 0.75 + 0.45 * Math.sin(cyc + 1.2);
    const hx = ex + Math.cos(a2) * seg;
    const hy = Math.min(beltY - 5, ey + Math.sin(a2) * seg);
    line(ctx, ax - 1, sy, ex - 1, ey, '#b05a00', 3);
    line(ctx, ax - 1, sy, ex - 1, ey, '#ffb000', 2);
    line(ctx, ex, ey, hx, hy, '#ffc640', 2);
    disc(ctx, ax, sy, 2, '#ffffff');
    disc(ctx, ex, ey, 2, '#ffffff');
    rect(ctx, hx, hy + 1, 2, 3, '#e8ecff');
    if (Math.sin(cyc + 1.2) > -0.35) {
      const f = Math.floor(t * 22);
      glow(ctx, hx + 1, hy + 4, 10, '255,140,30', 0.75);
      for (let i = 0; i < 12; i++) {
        const a = hash(k, f, i) * TAU;
        const d = 1 + hash(k, f, i + 20) * 8;
        px(ctx, hx + 1 + Math.cos(a) * d, hy + 4 + Math.sin(a) * d * 0.7, i % 3 ? '#ff9a1a' : '#fff6d0');
      }
      rect(ctx, hx, hy + 3, 2, 2, '#ffffff');
    }
  }

  // Marco on the control platform: magenta tech jacket, glowing trims and visor
  const mx = Math.round(W * 0.06);
  rect(ctx, mx - 3, by - 2, 28, 4, '#4a2a4a');
  rect(ctx, mx - 3, by - 2, 28, 1, '#ff5ab0');
  sprite(
    ctx,
    MARCO_SIDE,
    {
      H: HAIR,
      S: SKIN,
      V: blink(t, 0.8) ? '#00f0ff' : '#aaffff',
      O: '#3b1a5a',
      o: '#ff2a85',
      T: '#00f0ff',
      N: '#ffb000',
      P: '#1a1024',
      p: '#0f0816',
      B: '#ff2a85',
    },
    mx,
    by - 24
  );
  rect(ctx, mx + 16, by - 9, 3, 7, '#6b4a6b');
  rect(ctx, mx + 12, by - 12, 11, 3, '#8a5a8a');
  for (let i = 0; i < 4; i++) px(ctx, mx + 13 + i * 2, by - 11, hash(i, Math.floor(t * 5)) < 0.5 ? '#39ff14' : '#ffb000');
}

// ---------------------------------------------------------------- Era V: orbital station

function earthGeometry(c: SceneCache) {
  const r = c.W * 0.95;
  const topY = Math.round(c.gy * 0.6);
  return { cx: c.W * 0.56, cy: topY + r, r, topY };
}

function paintEarth(g: Ctx, c: SceneCache): void {
  const { W, gy } = c;
  rect(g, 0, 0, W, c.H, '#02030b');
  const E = earthGeometry(c);
  for (let y = Math.max(0, E.topY - 9); y < gy; y++)
    for (let x = 0; x < W; x++) {
      const dist = Math.hypot(x + 0.5 - E.cx, y + 0.5 - E.cy);
      const depth = E.r - dist;
      if (depth < -8) continue;
      if (depth < 0) {
        g.globalAlpha = (1 + depth / 8) ** 2 * 0.75;
        px(g, x, y, '#4ab8ff');
        g.globalAlpha = 1;
        continue;
      }
      const night = x < W * 0.4 - (y - E.topY) * 0.5 + (hash(x, y) - 0.5) * 9;
      const land = 0.65 * vnoise(x * 0.075, y * 0.2, 11) + 0.35 * vnoise(x * 0.19, y * 0.5, 23);
      const cities = land > 0.5 && vnoise(x * 0.2, y * 0.3, 77) > 0.42 && hash(x, y, 9) < 0.3;
      let col: string;
      if (depth < 1.5) col = night ? '#5ab4ea' : '#d8f6ff';
      else if (depth < 3.5) col = night ? '#2468b0' : '#7fd4ff';
      else if (night) col = cities ? '#ffcf6a' : land > 0.52 ? '#0c2440' : '#071a3c';
      else if (land > 0.55) col = land > 0.68 ? '#b8a468' : land > 0.61 ? '#58b45e' : '#36944e';
      else col = land > 0.48 ? '#2f9ae0' : '#1668c0';
      px(g, x, y, col);
    }
}

function drawSat(ctx: Ctx, x: number, y: number, t: number, k: number): void {
  rect(ctx, x - 7, y - 1, 5, 3, '#2a6cff');
  rect(ctx, x + 3, y - 1, 5, 3, '#2a6cff');
  rect(ctx, x - 5, y - 1, 1, 3, '#9ac0ff');
  rect(ctx, x + 5, y - 1, 1, 3, '#9ac0ff');
  rect(ctx, x - 2, y, 5, 1, '#cfd5e6');
  rect(ctx, x - 1, y - 2, 3, 4, '#ffffff');
  px(ctx, x, y - 3, blink(t, 1, k) ? '#ff4d4d' : '#5a1a1a');
}

function solarWing(ctx: Ctx, x: number, y: number, w: number, h: number, t: number): void {
  for (let i = 0; i + 8 <= w; i += 9) {
    rect(ctx, x + i, y, 8, h, '#c9a24a');
    rect(ctx, x + i + 1, y + 1, 6, h - 2, '#163a8f');
    for (let j = 3; j < h - 1; j += 3) rect(ctx, x + i + 1, y + j, 6, 1, '#3a6ae0');
    rect(ctx, x + i + 4, y + 1, 1, h - 2, '#3a6ae0');
  }
  const glint = Math.floor((t * 16) % (w * 3));
  if (glint < w - 2) {
    ctx.globalAlpha = 0.7;
    rect(ctx, x + glint, y + 1, 2, h - 2, '#dff0ff');
    ctx.globalAlpha = 1;
  }
}

function drawOrbital(ctx: Ctx, c: SceneCache, t: number, s: GameState): void {
  const { W, H, gy, fl, top } = c;
  layer(ctx, c, 'earth', (g) => paintEarth(g, c));
  const E = earthGeometry(c);
  drawStars(ctx, c, t, E.topY - 4);

  // pixel clouds drift with the planet's curvature
  for (let k = 0; k < 16; k++) {
    const x = Math.round(((t * (1 + (k % 4) * 0.25) + hash(k, 81) * W * 1.2) % (W + 24)) - 12);
    const dx = x - E.cx;
    const y = Math.round(E.cy - Math.sqrt(Math.max(0, E.r * E.r - dx * dx)) + 4 + hash(k, 82) * (gy - E.topY));
    if (y >= gy) continue;
    const w = 5 + Math.floor(hash(k, 83) * 9);
    ctx.globalAlpha = x < W * 0.35 ? 0.22 : 0.8;
    rect(ctx, x, y, w, 1, '#ffffff');
    rect(ctx, x + 2, y - 1, w - 4, 1, '#eaf6ff');
  }
  ctx.globalAlpha = 1;

  // cyan data ring with satellites, passing behind and in front of the station's view axis
  const rcx = Math.round(W * 0.56);
  const rcy = Math.round(top + (E.topY - top) * 0.55);
  const rx = W * 0.4;
  const ry = Math.max(6, Math.round((E.topY - top) * 0.3));
  const n = Math.round(rx * 4);
  const sats = scaled(owned(s, 8), 1.6, 7) + 1;
  const tilt = -0.16;
  const at = (th: number, k = 1): [number, number] => {
    const x = Math.cos(th) * rx * k;
    const y = Math.sin(th) * ry * k;
    return [rcx + x, rcy + y + x * tilt];
  };
  for (const front of [false, true]) {
    for (let j = 0; j < n; j++) {
      const th = (j / n) * TAU;
      if (Math.sin(th) >= 0 !== front) continue;
      const [x, y] = at(th);
      const pkt = (((j / n) * 14 - t * 0.8) % 1 + 1) % 1 < 0.22;
      ctx.globalAlpha = front ? 0.3 : 0.12;
      rect(ctx, x, y - 1, 1, 3, '#00f0ff');
      ctx.globalAlpha = front ? 1 : 0.45;
      px(ctx, x, y, pkt ? '#ffffff' : '#00f0ff');
    }
    for (let k = 0; k < sats; k++) {
      const th = t * (0.16 + (k % 3) * 0.05) + (k / sats) * TAU;
      if (Math.sin(th) >= 0 !== front) continue;
      const [x, y] = at(th, 1 - (k % 3) * 0.17);
      ctx.globalAlpha = front ? 1 : 0.65;
      drawSat(ctx, Math.round(x), Math.round(y), t, k);
    }
  }
  ctx.globalAlpha = 1;

  // the station's own solar wings, outside the glass
  const ww = clamp(Math.round(W * 0.15), 17, 45);
  const wh = clamp(Math.round(gy * 0.17), 9, 22);
  const wyy = Math.round(gy * 0.58);
  rect(ctx, 0, wyy + (wh >> 1), ww + 6, 2, '#8d9abc');
  solarWing(ctx, 6, wyy, ww, wh, t);
  rect(ctx, W - ww - 6, wyy + (wh >> 1), ww + 6, 2, '#8d9abc');
  solarWing(ctx, W - ww - 5, wyy, ww, wh, t + 1.3);

  // viewport frame: rounded corners, struts and rivets
  layer(ctx, c, 'deck', (g) => {
    rect(g, 0, 0, W, 3, '#39456a');
    rect(g, 0, 3, W, 1, '#8d9abc');
    for (const left of [true, false]) {
      rect(g, left ? 0 : W - 4, 0, 4, gy, '#39456a');
      rect(g, left ? 4 : W - 5, 4, 1, gy - 4, '#8d9abc');
      for (let i = 0; i < 9; i++) rect(g, left ? 4 : W - 13 + i, 3 + i, 9 - i, 1, '#39456a');
      for (let y = 8; y < gy; y += 9) px(g, left ? 1 : W - 2, y, '#aab8d8');
    }
    for (const f of [0.34, 0.8]) line(g, W * f, 3, W * (f + (f < 0.5 ? -0.03 : 0.03)), gy, '#39456a', 2);
    // command deck
    rect(g, 0, gy - 2, W, 2, '#aab8d8');
    rect(g, 0, gy, W, H - gy, '#1d2740');
    rect(g, 0, gy, W, 1, '#55648c');
    for (let x = 6; x < W - 12; x += 22) {
      box(g, x, gy + 3, 18, Math.max(5, Math.min(12, fl - 5)), '#55648c', '#0a1226');
      if (fl > 22) box(g, x + 4, gy + 18, 10, fl - 21, '#2f3c60', '#141c32');
    }
  });
  for (let x = 6, i = 0; x < W - 12; x += 22, i++) {
    const h = Math.max(5, Math.min(12, fl - 5));
    for (let k = 0; k < 14; k++) {
      const v = i % 2 ? hash(k, i, Math.floor(t * 3)) : 0.5 + 0.5 * Math.sin(t * 3 + k * 0.7 + i);
      px(ctx, x + 2 + k, gy + 3 + h - 2 - Math.round(v * (h - 4)), i % 3 === 0 ? '#39ff14' : i % 3 === 1 ? '#00f0ff' : '#ffb000');
    }
  }

  // zero gravity: Marco and his coffee drift
  const mx = Math.round(W * 0.2 + Math.sin(t * 0.5) * 3);
  const my = Math.round(gy - 29 + Math.sin(t * 0.9) * 3);
  let px0 = 5;
  let py0 = gy - 4;
  for (let i = 1; i <= 8; i++) {
    const f = i / 8;
    const nx = 5 + (mx + 2 - 5) * f;
    const ny = gy - 4 + (my + 14 - gy + 4) * f + Math.sin(f * Math.PI) * 5 + Math.sin(t * 1.2 + f * 5) * 1.5 * (1 - f);
    line(ctx, px0, py0, nx, ny, '#ffb000');
    px0 = nx;
    py0 = ny;
  }
  sprite(
    ctx,
    MARCO_SUIT,
    { W: '#f4f7ff', w: '#a9b4d0', V: '#1c4a78', G: '#bff0ff', S: SKIN, E: '#1a1010', C: '#00d8f0', D: '#2a3658', R: blink(t, 1) ? '#ff4d4d' : '#6a2020' },
    mx,
    my
  );
  const kx = mx + 22 + Math.sin(t * 0.7) * 2;
  const ky = my + 4 + Math.cos(t * 0.6) * 3;
  rect(ctx, kx, ky, 4, 4, '#ff5a5a');
  px(ctx, kx + 4, ky + 1, '#ff5a5a');
  for (let k = 0; k < 4; k++) rect(ctx, kx + 1 + Math.sin(t + k * 1.7) * (2 + k), ky - 3 - k * 2 + Math.cos(t * 0.8 + k) * 1.5, k % 2 ? 1 : 2, k % 2 ? 1 : 2, '#6b4226');
}

// ---------------------------------------------------------------- Era VI: Dyson sphere

function paintNebula(g: Ctx, c: SceneCache): void {
  const { W, H } = c;
  rect(g, 0, 0, W, H, '#07010f');
  const cx = W / 2;
  const cy = H * 0.42;
  const sc = 5 / Math.max(60, Math.min(W, H * 1.6));
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const dx = (x - cx) * sc;
      const dy = (y - cy) * sc * 1.3;
      const d = Math.hypot(dx, dy);
      // swirl: rotate the noise domain by distance from the star
      const a = 2.2 / (0.6 + d);
      const u = dx * Math.cos(a) - dy * Math.sin(a) + 40;
      const v = dx * Math.sin(a) + dy * Math.cos(a) + 40;
      const m = 0.6 * vnoise(u * 1.3, v * 1.3, 5) + 0.4 * vnoise(u * 3.1, v * 3.1, 6);
      const n = 0.6 * vnoise(u * 1.4, v * 1.4, 15) + 0.4 * vnoise(u * 3.3, v * 3.3, 16);
      const dith = (((x & 1) ^ (y & 1)) - 0.5) * 0.05;
      const mm = m + dith;
      const nn = n + dith;
      if (mm > 0.5) px(g, x, y, mm > 0.72 ? '#e03aa8' : mm > 0.61 ? '#8f1f7f' : '#4a1058');
      else if (nn > 0.52) px(g, x, y, nn > 0.72 ? '#28b8c8' : nn > 0.62 ? '#12607f' : '#0c2c52');
      else if (mm > 0.42) px(g, x, y, '#1d0730');
    }
}

function plasmaBeam(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, t: number, seed: number): void {
  const steps = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  const a = 0.75 + 0.2 * Math.sin(t * 7 + seed);
  const shift = t * 30;
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const x = x0 + (x1 - x0) * f + Math.sin(i * 0.5 - t * 12 + seed) * 0.8;
    const y = y0 + (y1 - y0) * f;
    ctx.globalAlpha = 0.22 * a;
    rect(ctx, x - 2, y - 1, 5, 2, '#ff8a2a');
    ctx.globalAlpha = a;
    const v = (((i - shift) % 9) + 9) % 9;
    rect(ctx, x, y, 2, 1, v < 3 ? '#ffffff' : v < 6 ? '#ffe27a' : '#ff9a1a');
  }
  ctx.globalAlpha = 1;
}

function drawDyson(ctx: Ctx, c: SceneCache, t: number, s: GameState): void {
  const { W, H, gy, fl, by, top } = c;
  layer(ctx, c, 'nebula', (g) => paintNebula(g, c));
  drawStars(ctx, c, t, gy);

  const sx = Math.round(W / 2);
  const R = clamp(Math.round(Math.min(W * 0.1, gy * 0.18)), 8, 26);
  const sy = Math.round(Math.max(gy * 0.44, top + R * 0.7));
  const ringN = scaled(owned(s, 9), 1.4, 5) + 1;
  const gap = clamp(Math.round((W * 0.36 - R) / 6), 4, 11);

  glow(ctx, sx, sy, R * 5, '255,150,40', 0.55 + 0.08 * Math.sin(t * 2));
  glow(ctx, sx, sy, R * 2.4, '255,240,190', 0.75);

  const rings = (front: boolean) => {
    for (let k = 0; k < ringN; k++) {
      const rr = R + 5 + k * gap;
      const tilt = 1.15 + 0.12 * Math.sin(t * 0.25 + k * 1.3);
      const rot = -0.32 + k * 0.3 + t * 0.03 * (k % 2 ? -1 : 1);
      const n = Math.round(rr * 6);
      const cr = Math.cos(rot);
      const sr = Math.sin(rot);
      const ct = Math.cos(tilt);
      const spin = t * (0.7 - k * 0.09) * (k % 2 ? -1 : 1);
      ctx.globalAlpha = front ? 1 : 0.5;
      for (let j = 0; j < n; j++) {
        if (j % 6 === 5) continue; // gaps between compute panels
        const th = (j / n) * TAU + spin;
        const sn = Math.sin(th);
        if (sn >= 0 !== front) continue;
        const x0 = Math.cos(th) * rr;
        const y0 = sn * rr * ct;
        const hot = Math.sin((j / n) * TAU * 5 - t * 5 + k) > 0.72;
        const x = sx + x0 * cr - y0 * sr;
        const y = sy + x0 * sr + y0 * cr;
        rect(ctx, x, y, 1, front ? 2 : 1, hot ? '#ffffff' : k % 2 ? '#00f0ff' : '#ffb000');
        if (front && j % 6 === 2) px(ctx, x, y + 2, k % 2 ? '#0a7a9a' : '#a05a00');
      }
    }
    ctx.globalAlpha = 1;
  };
  rings(false);

  // corona and star
  for (let k = 0; k < 22; k++) {
    const a = (k / 22) * TAU + t * 0.2;
    const len = R + 2 + (3 + R * 0.35) * hash(k, Math.floor(t * 8));
    ctx.globalAlpha = 0.7;
    line(ctx, sx + Math.cos(a) * R, sy + Math.sin(a) * R, sx + Math.cos(a) * len, sy + Math.sin(a) * len, k % 2 ? '#ffd24a' : '#ff8a2a');
  }
  ctx.globalAlpha = 1;
  disc(ctx, sx, sy, R + 1, '#ff7a1a');
  disc(ctx, sx, sy, R, '#ffb000');
  disc(ctx, sx, sy, R * 0.82, '#ffd95a');
  disc(ctx, sx, sy, R * 0.62, '#fff4c2');
  disc(ctx, sx, sy, R * 0.4, '#ffffff');
  const frame = Math.floor(t * 10);
  for (let i = 0; i < R * 2; i++) {
    const a = hash(i, frame) * TAU;
    const d = Math.sqrt(hash(i, frame, 1)) * (R - 1);
    px(ctx, sx + Math.cos(a) * d, sy + Math.sin(a) * d, i % 2 ? '#ffffff' : '#ff9a1a');
  }

  // obsidian observatory floor
  layer(ctx, c, 'dyson-floor', (g) => {
    for (let x = 0; x < W; x++) {
      const y = gy + Math.round(((x - W / 2) / (W / 2)) ** 2 * -3) + 2;
      rect(g, x, y, 1, H - y, '#120822');
      rect(g, x, y, 1, 1, '#ffd24a');
      px(g, x, y + 1, '#7a4a10');
    }
    for (let i = -8; i <= 8; i++) line(g, W / 2 + i * (W / 26), gy + 4, W / 2 + i * (W / 9), H, '#3a1a5a');
    for (let i = 1; i < 4; i++) rect(g, 0, gy + 3 + (fl - 3) * (i / 4) ** 1.4, W, 1, '#3a1a5a');
  });
  ctx.globalAlpha = 0.25 + 0.1 * Math.sin(t * 2);
  for (let i = 0; i < fl - 3; i++) rect(ctx, sx - R - i, gy + 3 + i, (R + i) * 2, 1, '#ff9a2a');
  ctx.globalAlpha = 1;

  // collector pylons drink the plasma beams
  const pairs = clamp(Math.min(1 + Math.floor(ringN / 2), Math.floor(W / 85)), 1, 2);
  for (let k = pairs - 1; k >= 0; k--)
    for (const dir of [-1, 1]) {
      const x = Math.round(sx + dir * W * (0.43 - k * 0.11));
      const h = clamp(Math.round(gy * (0.4 - k * 0.07)), 17, 56);
      const base = by - k * 2;
      const tipY = base - h;
      plasmaBeam(ctx, sx + dir * R * 0.8, sy, x, tipY - 2, t, k * 2 + dir);
      for (let i = 0; i < h; i++) {
        const hw = 1 + Math.floor((i / h) * 4);
        rect(ctx, x - hw, tipY + i, hw * 2 + 1, 1, '#2a1448');
        px(ctx, x - dir * hw, tipY + i, '#ffb84a');
      }
      for (let i = 4; i < h - 2; i += 5) rect(ctx, x - 1, tipY + i, 3, 1, Math.floor(t * 8 - i / 5) % 4 === 0 ? '#ffffff' : '#ff9a1a');
      glow(ctx, x, tipY - 2, 11, '255,210,90', 0.8);
      disc(ctx, x, tipY - 2, 2, '#fff4c2');
      rect(ctx, x - 5, tipY + 1, 11, 1, '#ffd24a');
      px(ctx, x - 5, tipY, '#ffd24a');
      px(ctx, x + 5, tipY, '#ffd24a');
    }
  rings(true);

  // transcendent Marco: golden aura, orbiting glyphs, holographic scanlines
  const mx = Math.round(sx - W * 0.21);
  const my = Math.round(by - 25 + Math.sin(t * 1.3) * 2);
  const mcy = my + 9;
  glow(ctx, mx, mcy, 21, '0,240,255', 0.42 + 0.1 * Math.sin(t * 3));
  for (let k = 0; k < 28; k++) {
    const a = (k / 28) * TAU + t * 0.9;
    const wob = 12 + Math.sin(t * 4 + k) * 1.2;
    px(ctx, mx + Math.cos(a) * wob, mcy + Math.sin(a) * (wob + 2), k % 4 === 0 ? '#ffffff' : k % 2 ? '#ffd24a' : '#00f0ff');
  }
  const flick = hash(9, Math.floor(t * 14)) < 0.06 ? 0.55 : 0.95;
  ctx.globalAlpha = flick;
  sprite(ctx, MARCO_HOLO, { H: '#ffe27a', S: '#e8ffff', E: '#ff9a1a', O: '#4ae0f0', o: '#2a90b8', T: '#ffd24a' }, mx - 7, my);
  ctx.globalAlpha = 0.6;
  rect(ctx, mx - 7, my + ((t * 14) % 21), 15, 1, '#ffffff');
  ctx.globalAlpha = 1;
  for (let k = -1; k <= 1; k++) rect(ctx, mx + k * 3, my - 3 - (k === 0 ? 1 : 0), 1, 2, '#ffd24a');
  ctx.globalAlpha = 0.6;
  rect(ctx, mx - 5, by - 1, 11, 1, '#00f0ff');
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- Era VII: interstellar network

function oval(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, c: string): void {
  for (let dy = -Math.floor(ry); dy <= ry; dy++) {
    const half = rx * Math.sqrt(Math.max(0, 1 - (dy / ry) ** 2));
    rect(ctx, cx - half, cy + dy, half * 2 + 1, 1, c);
  }
}

/** Point at `f` (0..1) of the bent segment a -> b; `bend` is the sideways offset as a share of its length. */
function bent(ax: number, ay: number, bx: number, by: number, bend: number, f: number): [number, number] {
  const k = 4 * f * (1 - f) * bend;
  return [ax + (bx - ax) * f - (by - ay) * k, ay + (by - ay) * f + (bx - ax) * k];
}

function paintDeepSpace(g: Ctx, c: SceneCache): void {
  const { W, H, gy, fl } = c;
  rect(g, 0, 0, W, H, '#01030d');
  for (let y = 0; y < gy; y++)
    for (let x = 0; x < W; x++) {
      const n = 0.65 * vnoise(x * 0.028 + y * 0.012, y * 0.05, 41) + 0.35 * vnoise(x * 0.09, y * 0.13, 42) + (((x ^ y) & 1) - 0.5) * 0.04;
      if (n > 0.52) px(g, x, y, n > 0.7 ? '#153a86' : n > 0.61 ? '#0c2358' : '#061234');
    }
  // far galaxies, seen edge-on
  for (let k = 0; k < 7; k++) {
    const x = hash(k, 301) * W;
    const y = c.top + hash(k, 302) * (gy - c.top) * 0.8;
    const l = 2 + Math.floor(hash(k, 303) * 4);
    line(g, x - l, y + l * 0.4, x + l, y - l * 0.4, '#3f63b8');
    rect(g, x - 1, y, 2, 1, '#ffe9b0');
  }
  // launch deck with runway panels
  rect(g, 0, gy, W, H - gy, '#0b1536');
  rect(g, 0, gy, W, 1, '#ffc94d');
  rect(g, 0, gy + 1, W, 2, '#24408a');
  for (let i = -9; i <= 9; i++) line(g, W * 0.55 + i * (W / 22), gy + 3, W * 0.55 + i * (W / 8), H, '#1a2f6b');
  for (let i = 1; i < 4; i++) rect(g, 0, gy + 2 + (fl - 2) * (i / 4) ** 1.4, W, 1, '#1a2f6b');
}

/** Warp ship seen from the side, nose pointing to `dir`, with its light trail. */
function warpShip(ctx: Ctx, x: number, y: number, dir: number, t: number, k: number): void {
  for (let i = 0; i < 9; i++) {
    ctx.globalAlpha = 0.75 * (1 - i / 9);
    rect(ctx, x - dir * (4 + i), y, 1, 1, i % 2 ? '#2ee6ff' : '#c6f7ff');
  }
  ctx.globalAlpha = 1;
  rect(ctx, x - 3, y - 1, 6, 3, '#dfe8ff');
  rect(ctx, x - dir * 3 - (dir > 0 ? 0 : 1), y - 2, 2, 5, '#6f86c9');
  rect(ctx, x + dir * 3, y, 2, 1, '#ffffff');
  px(ctx, x + dir, y - 1, '#1b4fd6');
  px(ctx, x - dir * 4, y, blink(t, 5, k) ? '#ffffff' : '#ffc94d');
}

function drawInterstellar(ctx: Ctx, c: SceneCache, t: number, s: GameState): void {
  const { W, H, gy, by, top } = c;
  layer(ctx, c, 'deep-space', (g) => paintDeepSpace(g, c));
  drawStars(ctx, c, t, gy);

  const cx = Math.round(W * 0.54);
  const cy = Math.round(top + (gy - top) * 0.48);
  const R = clamp(Math.round(Math.min(W * 0.23, (gy - top) * 0.62)), 14, 64);
  const sq = 0.62;
  const level = scaled(owned(s, 10), 1.3, 4);

  // relay nodes, each one lighting up its own star system
  const spots = [
    [0.09, 0.26, 0.16],
    [0.92, 0.2, -0.18],
    [0.9, 0.74, 0.2],
    [0.3, 0.06, -0.12],
    [0.74, 0.03, 0.14],
    [0.2, 0.66, -0.16],
  ].slice(0, 2 + level);
  const relays = spots.map(([fx, fy, bend]) => {
    const x = Math.round(W * fx);
    const y = Math.round(top + (gy - top) * fy);
    const a = Math.atan2((y - cy) / sq, x - cx);
    return { x, y, bend, ex: cx + Math.cos(a) * R * 0.92, ey: cy + Math.sin(a) * R * 0.92 * sq };
  });

  // light bridges: twin rails with packets running into the vortex
  relays.forEach((r, k) => {
    const n = Math.max(8, Math.round(Math.hypot(r.ex - r.x, r.ey - r.y)));
    const col = k % 2 ? '#ffc94d' : '#2ee6ff';
    for (let j = 0; j <= n; j++) {
      const [x, y] = bent(r.x, r.y, r.ex, r.ey, r.bend, j / n);
      const v = (((j - t * 22) % 11) + 11) % 11;
      ctx.globalAlpha = v < 3 ? 1 : 0.5;
      px(ctx, x, y, v < 2 ? '#ffffff' : col);
      ctx.globalAlpha = 0.22;
      rect(ctx, x - 1, y - 1, 3, 3, col);
    }
  });
  ctx.globalAlpha = 1;

  // wormhole: glow, accretion spiral and a throat that opens on another sky
  glow(ctx, cx, cy, R * 1.75, '70,120,255', 0.5 + 0.08 * Math.sin(t * 1.7));
  ctx.globalAlpha = 0.6;
  oval(ctx, cx, cy, R, R * sq, '#0a1c5c');
  ctx.globalAlpha = 0.75;
  oval(ctx, cx, cy, R * 0.72, R * 0.72 * sq, '#10309a');
  ctx.globalAlpha = 1;
  const arms = 9;
  const steps = Math.round(R * 1.7);
  for (let a = 0; a < arms; a++)
    for (let j = 0; j < steps; j++) {
      const f = j / steps;
      const r = R * (0.24 + 0.82 * f);
      const ang = (a / arms) * TAU + (1 - f) ** 1.5 * 5 + t * 0.8;
      const hot = (((f * 2.4 + t * 0.7 + a * 0.37) % 1) + 1) % 1 < 0.16;
      ctx.globalAlpha = hot ? 1 : 0.35 + 0.6 * (1 - f);
      const col = hot ? '#ffffff' : a % 3 === 0 ? '#ffc94d' : a % 3 === 1 ? '#2ee6ff' : '#5b8cff';
      rect(ctx, cx + Math.cos(ang) * r, cy + Math.sin(ang) * r * sq, f > 0.45 ? 2 : 1, 1, col);
    }
  ctx.globalAlpha = 1;
  const throat = R * 0.27;
  oval(ctx, cx, cy, throat + 1.5, (throat + 1.5) * sq, '#e9fbff');
  oval(ctx, cx, cy, throat, throat * sq, '#1a0b3a');
  for (let k = 0; k < throat * 2; k++) {
    const a = hash(k, 311) * TAU + t * 0.4;
    const d = Math.sqrt(hash(k, 312)) * (throat - 1);
    px(ctx, cx + Math.cos(a) * d, cy + Math.sin(a) * d * sq, k % 3 ? '#ffb7e6' : '#ffffff');
  }
  glow(ctx, cx, cy, throat * 1.6, '210,240,255', 0.45 + 0.15 * Math.sin(t * 3));

  relays.forEach((r, k) => {
    const gold = k % 2 === 1;
    glow(ctx, r.x, r.y, 12, gold ? '255,201,77' : '46,230,255', 0.6);
    // planets around the relay star
    for (let p = 0; p < 2; p++) {
      const a = t * (0.9 - p * 0.35) + k * 2 + p * 2.6;
      px(ctx, r.x + Math.cos(a) * (7 + p * 3), r.y + Math.sin(a) * (3 + p), p ? '#ff9a6b' : '#8fd0a8');
    }
    // diamond-shaped quantum relay with a blinking core
    for (let i = -4; i <= 4; i++) {
      const w = 4 - Math.abs(i);
      rect(ctx, r.x - w, r.y + i, w * 2 + 1, 1, gold ? '#a8741a' : '#0f7f9c');
      px(ctx, r.x - w, r.y + i, gold ? '#ffe39a' : '#a6f6ff');
      px(ctx, r.x + w, r.y + i, gold ? '#ffc94d' : '#2ee6ff');
    }
    rect(ctx, r.x - 1, r.y - 1, 3, 3, blink(t, 1.6, k) ? '#ffffff' : gold ? '#ffc94d' : '#2ee6ff');
  });

  // warp ships glide along the bridges, both ways
  const ships = Math.min(relays.length + 2, 3 + level);
  for (let k = 0; k < ships; k++) {
    const r = relays[k % relays.length];
    const out = k % 2 === 1;
    const run = (t * (0.13 + (k % 3) * 0.03) + k * 0.39) % 1;
    const f = 0.06 + 0.86 * (out ? 1 - run : run);
    const [x, y] = bent(r.x, r.y, r.ex, r.ey, r.bend, f);
    const heading = (r.ex > r.x ? 1 : -1) * (out ? -1 : 1);
    warpShip(ctx, Math.round(x), Math.round(y) - 2, heading, t, k);
  }

  // runway lights chase each other toward the vortex
  for (let i = 0, x = 5; x < W; x += 9, i++) rect(ctx, x, gy + 1, 2, 1, Math.floor(t * 6) % 5 === i % 5 ? '#ffffff' : '#2a57c4');

  // ground relay antenna on the right
  const ax = Math.round(W * 0.86);
  const ah = clamp(Math.round(gy * 0.2), 11, 30);
  for (let i = 0; i < ah; i++) rect(ctx, ax - 1 - (i >> 3), by - ah + i, 3 + (i >> 3) * 2, 1, i % 4 ? '#35539e' : '#8aa6ee');
  line(ctx, ax - 6, by - ah - 5, ax, by - ah, '#dfe8ff', 2);
  line(ctx, ax, by - ah, ax + 6, by - ah - 5, '#dfe8ff', 2);
  for (let k = 0; k < 3; k++) {
    const f = (t * 0.8 + k / 3) % 1;
    ctx.globalAlpha = 1 - f;
    rect(ctx, ax - 2 - f * 5, by - ah - 6 - f * 11, 5 + f * 10, 1, '#ffc94d');
  }
  ctx.globalAlpha = 1;

  // Marco, admiral's suit in midnight blue and gold, plotting routes on a star map
  const mx = Math.round(W * 0.07);
  ctx.globalAlpha = 0.45;
  rect(ctx, mx + 1, by, 12, 1, '#000208');
  ctx.globalAlpha = 1;
  // cape in the solar wind
  for (let i = 0; i < 12; i++) rect(ctx, mx + 1 - Math.round(i * 0.35 + Math.sin(t * 3 - i * 0.5) * 1.2), by - 13 + i, 5, 1, i % 4 === 3 ? '#8e1f4c' : '#c92f6b');
  sprite(
    ctx,
    MARCO_SUIT,
    { W: '#2c49a8', w: '#1a2f78', V: '#071030', G: '#8ff0ff', S: SKIN, E: '#120a08', C: '#ffc94d', D: '#0d1a48', R: blink(t, 1) ? '#2ee6ff' : '#0f5f7a' },
    mx,
    by - 22
  );
  const hx = mx + 17;
  const hy = by - 19 + Math.round(Math.sin(t * 1.8));
  ctx.globalAlpha = 0.28;
  rect(ctx, hx, hy, 16, 11, '#2ee6ff');
  ctx.globalAlpha = 1;
  rect(ctx, hx, hy, 16, 1, '#a6f6ff');
  rect(ctx, hx, hy + 10, 16, 1, '#a6f6ff');
  const route = [0, 1, 2, 3].map((i) => [hx + 2 + i * 4, hy + 3 + Math.floor(hash(i, 321) * 5)] as const);
  route.forEach(([x, y], i) => {
    if (i) line(ctx, route[i - 1][0], route[i - 1][1], x, y, '#5b8cff');
  });
  route.forEach(([x, y], i) => rect(ctx, x, y, 1, 1, Math.floor(t * 3) % 4 === i ? '#ffffff' : '#ffc94d'));
  rect(ctx, hx + 6, by - 6, 4, 6, '#24408a');
  rect(ctx, hx + 4, by - 7, 8, 1, '#8aa6ee');
  if (H - by > 6) rect(ctx, hx + 5, by, 6, 1, '#060d26');
}

// ---------------------------------------------------------------- Era VIII: Matrioshka brain

/** Nonna Ines' matryoshka, guarding the balcony (9 x 13). */
const DOLL = [
  '...KKK...',
  '..KRRRK..',
  '.KRFFFRK.',
  '.KFEFEFK.',
  '.KRFMFRK.',
  '..KRRRK..',
  '.KPPPPPK.',
  'KPPYYYPPK',
  'KPYYWYYPK',
  'KPYWYWYPK',
  'KPPYYYPPK',
  '.KPPPPPK.',
  '..KKKKK..',
];
const DOLL_SMALL = ['.KKK.', 'KRFRK', 'KFFFK', '.KRK.', 'KPYPK', 'KPYPK', '.KKK.'];

const SHELL_COLORS = ['#ffd6ff', '#e59bff', '#b77bff', '#8a5cff', '#5f7bff'];

function drawMatrioshka(ctx: Ctx, c: SceneCache, t: number, s: GameState): void {
  const { W, H, gy, fl, by, top } = c;
  const cx = Math.round(W / 2);
  const cy = Math.round(top + (gy - top) * 0.5);
  const maxR = clamp(Math.round(Math.min(W * 0.4, (gy - top) * 0.66)), 20, 88);
  const R = clamp(Math.round(maxR * 0.17), 4, 13);

  layer(ctx, c, 'shell-sky', (g) => {
    const tones = ['#3a1a72', '#2a1259', '#1c0b42', '#12072e', '#0a041d'];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const d = Math.hypot(x - cx, (y - cy) * 1.15) / (maxR * 2.1);
        const v = d + (vnoise(x * 0.06, y * 0.09, 51) - 0.5) * 0.35 + (((x & 1) ^ (y & 1)) - 0.5) * 0.06;
        px(g, x, y, tones[clamp(Math.floor(v * 5), 0, 4)]);
      }
  });
  drawStars(ctx, c, t, gy);
  glow(ctx, cx, cy, maxR * 1.35, '150,110,255', 0.45);

  // nested shells: panels on the parallels of a tilted, spinning sphere
  const shells = scaled(owned(s, 11), 1.2, 3) + 2;
  const tilt = 0.5;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  const shellR = (k: number) => R * 1.9 + (maxR - R * 1.9) * ((k + 1) / shells) ** 1.12;
  const wave = (t * 0.45) % 1.25;
  const drawShells = (front: boolean) => {
    for (let k = 0; k < shells; k++) {
      const rr = shellR(k);
      const col = SHELL_COLORS[k % SHELL_COLORS.length];
      const lats = clamp(Math.round(rr / 4.5), 4, 14);
      const spin = t * (0.5 - k * 0.07) * (k % 2 ? -1 : 1);
      const lit = Math.abs(rr / maxR - wave) < 0.09; // the shell the quantum wave is crossing
      for (let i = 1; i < lats; i++) {
        const phi = (i / lats) * Math.PI;
        const ring = Math.sin(phi) * rr;
        const y0 = Math.cos(phi) * rr;
        const m = Math.max(6, Math.round((ring * TAU) / 3.2));
        for (let j = 0; j < m; j++) {
          if (hash(i, j >> 1, k + 60) < 0.34) continue; // open panels let the star shine through
          const th = (j / m) * TAU + spin;
          const z0 = Math.sin(th) * ring;
          const z = y0 * st + z0 * ct;
          if (z >= 0 !== front) continue;
          const x = cx + Math.cos(th) * ring;
          const y = cy + y0 * ct - z0 * st;
          if (y >= gy) continue;
          const ripple = Math.sin(phi * 5 - t * 4 + k * 1.4 + th) > 0.86;
          ctx.globalAlpha = front ? (lit || ripple ? 1 : 0.62) : lit ? 0.6 : 0.26;
          px(ctx, x, y, ripple ? '#ffffff' : lit ? '#a8f4ff' : col);
        }
      }
      // rim: keeps every shell readable as a clean circle
      const n = Math.round(rr * 5);
      ctx.globalAlpha = front ? 0.85 : 0;
      if (front)
        for (let j = 0; j < n; j++) {
          if ((j + Math.floor(t * 9 * (k % 2 ? -1 : 1)) + 9000) % 14 > 10) continue;
          const a = (j / n) * TAU;
          const y = cy + Math.sin(a) * rr;
          if (y < gy) px(ctx, cx + Math.cos(a) * rr, y, lit ? '#e6fdff' : col);
        }
    }
    ctx.globalAlpha = 1;
  };
  drawShells(false);

  // the blinding star
  glow(ctx, cx, cy, R * 4.6, '190,245,255', 0.85);
  const flare = R * (2.6 + 0.4 * Math.sin(t * 5));
  ctx.globalAlpha = 0.8;
  rect(ctx, cx - flare, cy, flare * 2 + 1, 1, '#d2fbff');
  rect(ctx, cx, cy - flare, 1, flare * 2 + 1, '#d2fbff');
  ctx.globalAlpha = 1;
  disc(ctx, cx, cy, R + 1, '#6fe9ff');
  disc(ctx, cx, cy, R, '#c9f9ff');
  disc(ctx, cx, cy, R * 0.72, '#ffffff');
  drawShells(true);

  // thoughts: lightning that jumps from the star to a shell, re-rolled a few times per second
  const zap = Math.floor(t * 7);
  for (let k = 0; k < 3; k++) {
    const a = hash(zap, k, 71) * TAU;
    const reach = shellR(Math.floor(hash(zap, k, 72) * shells));
    let ax = cx + Math.cos(a) * R;
    let ay = cy + Math.sin(a) * R;
    for (let j = 1; j <= 5; j++) {
      const r = R + ((reach - R) * j) / 5;
      const b = a + (hash(zap, k, j + 73) - 0.5) * 0.5;
      const nx = cx + Math.cos(b) * r;
      const ny = Math.min(gy - 1, cy + Math.sin(b) * r);
      line(ctx, ax, ay, nx, ny, j < 4 ? '#f3e3ff' : '#ff9df0');
      ax = nx;
      ay = ny;
    }
  }

  // neural light rings around the outer shell
  for (let k = 0; k < 2; k++) {
    const rx = maxR * (1.12 + k * 0.1);
    const n = Math.round(rx * 5);
    const rot = k ? 0.42 : -0.3;
    for (let j = 0; j < n; j++) {
      const a = (j / n) * TAU;
      if (Math.sin(a) < 0 && Math.abs(Math.cos(a)) < 0.86) continue; // passes behind the brain
      const x0 = Math.cos(a) * rx;
      const y0 = Math.sin(a) * rx * 0.2;
      const y = cy + x0 * Math.sin(rot) + y0 * Math.cos(rot);
      if (y >= gy) continue;
      const pulse = (((j / n) * 6 - t * (k ? -0.7 : 0.9)) % 1 + 1) % 1;
      ctx.globalAlpha = pulse < 0.2 ? 1 : 0.4;
      rect(ctx, cx + x0 * Math.cos(rot) - y0 * Math.sin(rot), y, 1, pulse < 0.2 ? 2 : 1, pulse < 0.08 ? '#ffffff' : k ? '#ff9df0' : '#6fe9ff');
    }
  }
  ctx.globalAlpha = 1;

  // crystal balcony
  layer(ctx, c, 'balcony', (g) => {
    rect(g, 0, gy, W, H - gy, '#1a0c3a');
    rect(g, 0, gy, W, 1, '#f0c8ff');
    rect(g, 0, gy + 1, W, 1, '#6a3bb0');
    for (let y = gy + 3, r = 0; y < H; y += 5, r++)
      for (let x = r % 2 ? -5 : 0; x < W; x += 10) {
        rect(g, x + 1, y, 8, 4, '#261250');
        rect(g, x + 1, y, 8, 1, '#3d2078');
      }
  });
  ctx.globalAlpha = 0.2 + 0.06 * Math.sin(t * 3);
  for (let i = 0; i < fl - 2; i++) rect(ctx, cx - R - i * 1.4, gy + 2 + i, (R + i * 1.4) * 2, 1, '#b8f3ff');
  ctx.globalAlpha = 1;

  // three generations of dolls, rocking gently
  const dolls = { K: '#2a0f1c', R: '#ff4f8b', F: '#ffe0c8', E: '#2a0f1c', M: '#e0245e', P: '#7a3fe0', Y: '#ffd76b', W: '#ffffff' };
  const dx = Math.round(W * 0.86);
  const rock = (k: number) => Math.round(Math.sin(t * 1.6 + k));
  sprite(ctx, DOLL, dolls, dx - 5 + rock(0) * 0.6, by - 13);
  sprite(ctx, DOLL_SMALL, { ...dolls, P: '#1fa3c4' }, dx + 6, by - 7 - Math.max(0, rock(2)));

  // Marco, wired to the brain: thoughts travel along a thread of light
  const mx = Math.round(W * 0.08);
  const headX = mx + 5;
  const headY = by - 19;
  const threads = 26;
  for (let k = 0; k < threads; k++) {
    const f = (k / threads + t * 0.12) % 1;
    const [x, y] = bent(headX, headY - 4, cx - shellR(shells - 1) * 0.72, cy, 0.16, f);
    ctx.globalAlpha = 0.35 + 0.65 * Math.sin(f * Math.PI);
    rect(ctx, x, y, k % 5 === 0 ? 2 : 1, k % 5 === 0 ? 2 : 1, k % 5 === 0 ? '#ffffff' : k % 2 ? '#ff9df0' : '#6fe9ff');
  }
  ctx.globalAlpha = 1;
  glow(ctx, headX, headY, 13, '255,157,240', 0.4 + 0.12 * Math.sin(t * 3));
  for (let k = 0; k < 3; k++)
    for (let j = 0; j < 14; j++) {
      const a = Math.PI + (j / 13) * Math.PI;
      const r = 6 + k * 2.5;
      ctx.globalAlpha = Math.floor(t * 5) % 3 === k ? 1 : 0.4;
      px(ctx, headX + Math.cos(a) * r, headY + Math.sin(a) * r * 0.9, SHELL_COLORS[k]);
    }
  ctx.globalAlpha = 1;
  sprite(
    ctx,
    MARCO_SIDE,
    { H: '#ffffff', S: '#d6c4ff', V: '#12b6e6', O: '#7a45e0', o: '#4f2aa8', T: '#6fe9ff', N: '#ffd76b', P: '#a58bff', p: '#7d5fe0', B: '#ff9df0' },
    mx,
    by - 22
  );
}

// ---------------------------------------------------------------- Era IX: universal simulation

const UNIVERSES = [
  ['#ff8ad8', '#ffe3f6'],
  ['#ffd166', '#fff6d6'],
  ['#74c7ff', '#e2f5ff'],
  ['#ff9166', '#ffe9df'],
  ['#c59bff', '#f1e6ff'],
];

const CUBE_EDGES = [[0, 1], [1, 3], [3, 2], [2, 0], [4, 5], [5, 7], [7, 6], [6, 4], [0, 4], [1, 5], [2, 6], [3, 7]];

/** Holographic cube of half-size `r` with a pixel galaxy spinning inside. */
function universeCube(ctx: Ctx, x: number, y: number, r: number, t: number, k: number): void {
  const [tint, core] = UNIVERSES[k % UNIVERSES.length];
  const yaw = t * 0.35 * (k % 2 ? -1 : 1) + k;
  const pitch = 0.5 + 0.12 * Math.sin(t * 0.6 + k);
  const pts = Array.from({ length: 8 }, (_, i) => {
    const vx = i & 1 ? r : -r;
    const vy = i & 2 ? r : -r;
    const vz = i & 4 ? r : -r;
    const rx = vx * Math.cos(yaw) + vz * Math.sin(yaw);
    const rz = vz * Math.cos(yaw) - vx * Math.sin(yaw);
    return [x + rx, y + vy * Math.cos(pitch) - rz * Math.sin(pitch), vy * Math.sin(pitch) + rz * Math.cos(pitch)] as const;
  });
  glow(ctx, x, y, r * 2, '93,255,176', 0.26);
  ctx.globalAlpha = 0.72;
  disc(ctx, x, y, r * 1.15, '#020d0a');
  const edges = (front: boolean) => {
    for (const [a, b] of CUBE_EDGES) {
      if (pts[a][2] + pts[b][2] >= 0 !== front) continue;
      ctx.globalAlpha = front ? 0.95 : 0.4;
      line(ctx, pts[a][0], pts[a][1], pts[b][0], pts[b][1], front ? '#5dffb0' : '#1f8f63');
    }
  };
  edges(false);
  // spiral galaxy
  const n = Math.max(8, Math.round(r * 2));
  for (let arm = 0; arm < 2; arm++)
    for (let j = 1; j < n; j++) {
      const f = j / n;
      const a = arm * Math.PI + f * 4.4 - t * 1.4 - k;
      ctx.globalAlpha = 1 - f * 0.55;
      rect(ctx, x + Math.cos(a) * f * r, y + Math.sin(a) * f * r * 0.55, r > 8 && f < 0.75 ? 2 : 1, 1, j % 4 === 0 ? core : tint);
    }
  ctx.globalAlpha = 1;
  rect(ctx, x - 1, y, r > 8 ? 3 : 2, 1, core);
  px(ctx, x, y, '#ffffff');
  edges(true);
  ctx.globalAlpha = 1;
  for (const [vx, vy, vz] of pts) if (vz > 0) px(ctx, vx, vy, '#eafff4');
}

/** sprite() at `k` logical pixels per cell. */
function bigSprite(ctx: Ctx, rows: readonly string[], pal: Record<string, string>, x: number, y: number, k: number): void {
  rows.forEach((row, sy) => {
    for (let sx = 0; sx < row.length; sx++) if (pal[row[sx]]) rect(ctx, x + sx * k, y + sy * k, k, k, pal[row[sx]]);
  });
}

function drawMultiverse(ctx: Ctx, c: SceneCache, t: number, s: GameState): void {
  const { W, H, gy, fl, by, top } = c;
  const cx = Math.round(W / 2);
  const span = gy - top;
  const hy = Math.round(top + span * 0.42);
  layer(ctx, c, 'lattice', (g) => {
    bands(g, 0, 0, W, gy, ['#010604', '#020b08', '#03120d', '#041a13', '#06241a']);
    // the lattice: nested frames that recede toward the vanishing point
    for (let i = 1; i <= 7; i++) {
      const f = (i / 7) ** 1.7;
      const w = W * 0.62 * f;
      const h = gy * 0.62 * f;
      for (let x = -w; x <= w; x += 3) for (const y of [-h, h]) if (hy + y < gy) px(g, cx + x, hy + y, '#0d4a35');
      for (let y = -h; y <= h; y += 3) for (const x of [-w, w]) if (hy + y < gy) px(g, cx + x, hy + y, '#0d4a35');
    }
    for (const [x, y] of [[0, 0], [W, 0], [0, gy], [W, gy], [cx, 0], [0, hy], [W, hy]] as const) line(g, cx, hy, x, Math.min(gy - 1, y), '#093325');
    rect(g, 0, gy, W, H - gy, '#03110c');
  });

  // cosmic data streams
  for (let k = 0, x = 1; x < W; x += 5, k++) {
    const speed = 9 + hash(k, 401) * 20;
    const len = 5 + Math.floor(hash(k, 402) * 6);
    const head = ((t * speed + hash(k, 403) * 400) % (gy + len * 4 + 20)) - 4;
    const row = Math.floor(head / 4);
    for (let j = 0; j < len; j++) {
      const y = (row - j) * 4;
      if (y < 0 || y + 3 > gy) continue;
      ctx.globalAlpha = j === 0 ? 0.95 : 0.55 * (1 - j / len);
      const bits = Math.floor(hash(k, row - j, Math.floor(t * 2 + hash(k, j) * 2)) * 63) + 1;
      for (let b = 0; b < 6; b++) if (bits & (1 << b)) px(ctx, x + (b & 1), y + (b >> 1), j === 0 ? '#d9ffec' : k % 7 === 0 ? '#ffd166' : '#21c27c');
    }
  }
  ctx.globalAlpha = 1;

  // universes: the big ones stay at the sides so Marco keeps the center
  const tall = span > 80;
  const count = 2 + scaled(owned(s, 12), 1.5, tall ? 5 : W > 200 ? 3 : 2);
  const base = clamp(Math.min(W * 0.075, span * 0.19), 6, 17);
  const cubes = [
    [0.16, 0.5, 1],
    [0.84, 0.46, 1],
    [0.32, 0.16, 0.66],
    [0.68, 0.14, 0.66],
    [0.08, 0.14, 0.55],
    [0.92, 0.86, 0.6],
    [0.09, 0.9, 0.6],
  ]
    .slice(0, count)
    .map(([fx, fy, k], i) => ({ x: W * fx, y: top + span * fy + Math.sin(t * 0.8 + i * 1.7) * 2, r: base * k }));

  // Marco's place: hovering at the center, twice as big when there is room
  const k = tall && W > 110 ? 2 : 1;
  const mw = 15 * k;
  const mh = 21 * k;
  const my = Math.round(by - mh - 2 + Math.sin(t * 1.1) * 1.5 * k);
  const mcy = my + 9 * k;

  // threads of the lattice link every universe to him
  cubes.forEach((q, i) => {
    ctx.globalAlpha = 0.55;
    line(ctx, q.x, q.y, cx, mcy, '#17694a');
    for (let p = 0; p < 3; p++) {
      const f = (t * 0.3 + p / 3 + i * 0.13) % 1;
      ctx.globalAlpha = Math.sin(f * Math.PI);
      rect(ctx, q.x + (cx - q.x) * f, q.y + (mcy - q.y) * f, 2, 1, p ? '#9dffd0' : UNIVERSES[i % UNIVERSES.length][0]);
    }
  });
  ctx.globalAlpha = 1;
  cubes.forEach((q, i) => universeCube(ctx, q.x, q.y, q.r, t, i));

  // floor of pure information, flowing toward the viewer
  for (let i = 0; i < 6; i++) {
    const f = ((i + t * 0.6) % 6) / 6;
    ctx.globalAlpha = 0.2 + 0.6 * f;
    rect(ctx, 0, gy + f * f * fl, W, 1, '#2fe39a');
  }
  ctx.globalAlpha = 0.5;
  for (let i = -8; i <= 8; i++) line(ctx, cx + i * (W / 30), gy, cx + i * (W / 8), H, '#14784f');
  ctx.globalAlpha = 1;
  rect(ctx, 0, gy, W, 1, '#b8ffdf');

  // halo: light, rays and an orbit of code around the transcendent Marco
  glow(ctx, cx, mcy, 26 * k, '180,255,220', 0.55 + 0.1 * Math.sin(t * 2.4));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + t * 0.12;
    const r0 = 13 * k;
    const r1 = r0 + (4 + 3 * Math.sin(t * 3 + i * 1.9)) * k;
    ctx.globalAlpha = 0.5;
    line(ctx, cx + Math.cos(a) * r0, mcy + Math.sin(a) * r0, cx + Math.cos(a) * r1, mcy + Math.sin(a) * r1, i % 2 ? '#fff6d6' : '#9dffd0');
  }
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * TAU - t * 0.7;
    const on = hash(i, Math.floor(t * 4), 411) < 0.7;
    ctx.globalAlpha = on ? 1 : 0.3;
    rect(ctx, cx + Math.cos(a) * 12 * k, mcy + Math.sin(a) * 12.5 * k, 1, i % 3 === 0 ? 3 : 1, i % 5 === 0 ? '#ffffff' : i % 2 ? '#ffd166' : '#5dffb0');
  }
  ctx.globalAlpha = hash(4, Math.floor(t * 12)) < 0.05 ? 0.65 : 1;
  const pal = { H: '#ffffff', S: '#d9ffec', E: '#0b7a4f', O: '#38d996', o: '#1a8f60', T: '#fff1a8' };
  bigSprite(ctx, MARCO_HOLO, pal, cx - (mw >> 1), my, k);
  // an endless dawn climbs his robe
  ctx.globalAlpha = 0.5;
  rect(ctx, cx - 4 * k, my + mh - 1 - ((t * 9 * k) % (14 * k)), 9 * k, 1, '#ffffff');
  ctx.globalAlpha = 1;
  // crown of light and the shadow of the hidden garage beneath
  for (let i = -2; i <= 2; i++) rect(ctx, cx + i * 2 * k, my - (4 - Math.abs(i)) * k, k, (3 - Math.abs(i) * 0.5) * k, i % 2 ? '#ffd166' : '#fff6d6');
  ctx.globalAlpha = 0.6 + 0.2 * Math.sin(t * 2);
  oval(ctx, cx, by + 1, 8 * k, Math.max(1, k), '#b8ffdf');
  ctx.globalAlpha = 1;
}

const SCENES = [
  drawGarage,
  drawLoft,
  drawAiLab,
  drawMegafactory,
  drawOrbital,
  drawDyson,
  drawInterstellar,
  drawMatrioshka,
  drawMultiverse,
];

/** Draw the environment of `era` (1..9). Leaves globalAlpha at 1. */
export function drawScene(ctx: Ctx, c: SceneCache, era: number, t: number, s: GameState): void {
  ctx.globalAlpha = 1;
  SCENES[clamp(Math.floor(era) || 1, 1, SCENES.length) - 1](ctx, c, t, s);
  ctx.globalAlpha = 1;
}
