import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { BOOST_META } from '../data/dioramaEvents';
import type { DilemmaEvent } from '../data/dioramaEvents';
import { ERAS, FINAL_ERA_TAGLINE, getEraFromStory, getNextEraInfo } from '../data/eras';
import { EVENT_LIFETIME, eventScheduler } from '../engine/eventScheduler';
import type { PendingEvent } from '../engine/eventScheduler';
import { formatMoney } from '../engine/format';
import { liveBoosts } from '../engine/stats';
import type { GameStore } from '../engine/store';
import type { GameState } from '../engine/types';
import { EVENT_SPRITE_SIZE, EVENT_SPRITES } from '../sprites/eventSprites';
import { DilemmaModal } from './DilemmaModal';

/** CSS pixels per logical diorama pixel. */
const SCALE = 3;
/** Taps needed before the "TAP PER GUADAGNARE" hint disappears. */
const HINT_TAPS = 3;
const LS_COLLAPSED = 'silicon-empire:diorama-collapsed';
const LS_TAPS = 'silicon-empire:diorama-taps';
const MAX_PARTICLES = 320;
const MAX_POPUPS = 14;
/** Tap radius around a random event (CSS px): generous, for thumbs. */
const EVENT_HIT_RADIUS = 46;
const EVENT_TICK_MS = 200;

/** How long the "NUOVA ERA SBLOCCATA" banner stays on screen (ms). */
const ERA_BANNER_MS = 2800;
const OUTFITS = ['#3a3f55', '#00a8b5', '#2b3a67', '#5a1f7a', '#cfd5e6', '#e0a800'];
const OUTFITS_DARK = ['#262a3a', '#00727b', '#1c2747', '#3c1452', '#9aa2b8', '#9c7400'];
const BURST_COLORS = ['#39ff14', '#ffb000', '#00f0ff', '#e8ecff', '#ff2a85'];

type Ctx = CanvasRenderingContext2D;

interface Star { x: number; y: number; ph: number; sp: number; b: number; c: string }
interface Neon { x: number; y: number; h: number; c: string; ph: number }
interface Cache {
  W: number;
  H: number;
  gy: number;
  stars: Star[];
  skyline: HTMLCanvasElement;
  neon: Neon[];
  earth: HTMLCanvasElement;
  earthCx: number;
  earthCy: number;
  earthR: number;
}
interface Layout {
  gy: number;
  deskX: number;
  rackX: number;
  rackN: number;
  rackH: number;
  coreX: number;
  coreY: number;
  beltX: number;
  armXs: number[];
}
interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; c: string; s: number }
/** A negative `t` delays the ring. */
interface Ring { x: number; y: number; t: number; c?: string }
interface Fx { particles: Particle[]; rings: Ring[]; flash: number; W: number; H: number }

// ---------------------------------------------------------------- helpers

function readLS(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeLS(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable: ignore */
  }
}

/** Deterministic hash -> [0, 1). */
function hash(a: number, b: number, c = 0): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function rng32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function vnoise(x: number, y: number, seed: number): number {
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

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const blink = (t: number, hz: number, phase = 0): boolean => Math.floor(t * hz * 2 + phase) % 2 === 0;
const owned = (s: GameState, i: number): number => s.businesses[i]?.owned ?? 0;
/** 1 + log-scaled count of owned units, clamped. */
const scaled = (n: number, k: number, max: number): number => clamp(1 + Math.floor(Math.log10(1 + n) * k), 1, max);

function rect(ctx: Ctx, x: number, y: number, w: number, h: number, c: string): void {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function px(ctx: Ctx, x: number, y: number, c: string): void {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
}

function disc(ctx: Ctx, cx: number, cy: number, r: number, c: string): void {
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

function line(ctx: Ctx, ax: number, ay: number, bx: number, by: number, c: string, size = 1): void {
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

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, w);
  c.height = Math.max(1, h);
  return c;
}

// ---------------------------------------------------------------- era logic

/**
 * Current diorama era (1..6), driven strictly by Marco's story chapters.
 * Owned businesses only enrich the props (racks, drones, satellites, Dyson rings) of unlocked eras.
 */
function dioramaEra(s: GameState): number {
  return clamp(getEraFromStory(s.chapters ?? []), 1, 6);
}

function layout(c: Cache, s: GameState, era: number): Layout {
  const { W, gy } = c;
  const deskX = Math.max(2, Math.round(W * 0.04));
  const coreX = Math.round(W * 0.6);
  const coreY = gy - 16;
  const beltX = Math.round(Math.max(W * 0.74, coreX + 14));
  const doorX = Math.round(W * 0.8);
  const rackX = Math.max(deskX + 37, Math.round(W * 0.32));
  const limit = era >= 3 ? coreX - 13 : doorX - 4;
  const maxFit = Math.max(1, Math.floor((limit - rackX + 2) / 11));
  const rackN = Math.min(maxFit, scaled(owned(s, 1) + owned(s, 2), 1.6, 99));
  const rackH = clamp(gy - 12, 12, 30);
  const span = W - 1 - beltX;
  const armXs =
    W >= 200 ? [beltX + Math.round(span * 0.3), beltX + Math.round(span * 0.72)] : [beltX + Math.round(span * 0.5)];
  return { gy, deskX, rackX, rackN, rackH, coreX, coreY, beltX, armXs };
}

// ---------------------------------------------------------------- cache

function buildCache(W: number, H: number): Cache {
  const gy = H - 9;
  const rnd = rng32(1337 + W * 7919 + H * 31);

  const stars: Star[] = [];
  const tints = ['#ffffff', '#bcd2ff', '#ffe9c4', '#d9c4ff'];
  const n = Math.floor((W * gy) / 30);
  for (let i = 0; i < n; i++) {
    stars.push({
      x: Math.floor(rnd() * W),
      y: Math.floor(rnd() * gy),
      ph: rnd() * Math.PI * 2,
      sp: 0.6 + rnd() * 2.4,
      b: 0.35 + rnd() * 0.65,
      c: tints[Math.floor(rnd() * tints.length)],
    });
  }

  // Neon skyline (era IV), pre-rendered.
  const skyline = makeCanvas(W, gy);
  const neon: Neon[] = [];
  const sk = skyline.getContext('2d');
  if (sk) {
    let x = -2;
    while (x < W) {
      const w = 5 + Math.floor(rnd() * 9);
      const h = Math.floor(gy * (0.38 + rnd() * 0.4));
      sk.fillStyle = '#170e35';
      sk.fillRect(x, gy - h, w, h);
      if (rnd() < 0.3) sk.fillRect(x + (w >> 1), gy - h - 3, 1, 3);
      for (let wy = gy - h + 2; wy < gy - 1; wy += 4)
        for (let wx = x + 1; wx < x + w - 1; wx += 3) {
          if (rnd() < 0.12) {
            sk.fillStyle = 'rgba(255,207,106,0.35)';
            sk.fillRect(wx, wy, 1, 1);
          }
        }
      x += w + (rnd() < 0.3 ? 1 : 0);
    }
    x = -3;
    while (x < W) {
      const w = 6 + Math.floor(rnd() * 12);
      const h = Math.floor(gy * (0.18 + rnd() * 0.36));
      sk.fillStyle = '#0c0822';
      sk.fillRect(x, gy - h, w, h);
      sk.fillStyle = '#1d1440';
      sk.fillRect(x, gy - h, w, 1);
      for (let wy = gy - h + 2; wy < gy - 1; wy += 3)
        for (let wx = x + 1; wx < x + w - 1; wx += 2) {
          if (rnd() < 0.3) {
            sk.fillStyle = rnd() < 0.72 ? '#ffcf6a' : '#5ff6ff';
            sk.globalAlpha = 0.55 + rnd() * 0.4;
            sk.fillRect(wx, wy, 1, 1);
            sk.globalAlpha = 1;
          }
        }
      if (rnd() < 0.45 && h > 8) {
        neon.push({
          x: x + (rnd() < 0.5 ? 0 : w - 1),
          y: gy - h + 2,
          h: Math.min(8, h - 4),
          c: rnd() < 0.5 ? '#ff2a85' : '#00f0ff',
          ph: rnd() * 6,
        });
      }
      x += w + 1;
    }
  }

  // Earth curved horizon (era V), pre-rendered pixel by pixel.
  const earth = makeCanvas(W, gy);
  const earthR = W * 1.2;
  const earthTopY = gy - Math.round(gy * 0.32);
  const earthCx = W / 2;
  const earthCy = earthTopY + earthR;
  const ec = earth.getContext('2d');
  if (ec) {
    const img = ec.createImageData(W, gy);
    const d = img.data;
    for (let y = 0; y < gy; y++) {
      for (let x = 0; x < W; x++) {
        const dist = Math.hypot(x + 0.5 - earthCx, y + 0.5 - earthCy);
        const o = (y * W + x) * 4;
        let r = 0;
        let g = 0;
        let b = 0;
        let a = 0;
        if (dist <= earthR) {
          const depth = earthR - dist;
          const land = 0.65 * vnoise(x * 0.09, y * 0.32, 11) + 0.35 * vnoise(x * 0.2, y * 0.7, 23);
          if (depth < 1) [r, g, b] = [130, 225, 255];
          else if (land > 0.58) [r, g, b] = land > 0.66 ? [74, 160, 84] : [47, 132, 72];
          else if (depth < 3) [r, g, b] = [34, 104, 196];
          else [r, g, b] = [12, 58, 122];
          const shade = x < W * 0.18 ? 0.55 : x < W * 0.3 ? 0.78 : 1;
          r *= shade;
          g *= shade;
          b *= shade;
          a = 255;
        } else if (dist <= earthR + 2.5) {
          [r, g, b] = [95, 216, 255];
          a = dist <= earthR + 1.2 ? 120 : 45;
        }
        d[o] = r;
        d[o + 1] = g;
        d[o + 2] = b;
        d[o + 3] = a;
      }
    }
    ec.putImageData(img, 0, 0);
  }

  return { W, H, gy, stars, skyline, neon, earth, earthCx, earthCy, earthR };
}

// ---------------------------------------------------------------- scene layers

function drawStars(ctx: Ctx, c: Cache, t: number, maxY: number): void {
  for (const st of c.stars) {
    if (st.y >= maxY) continue;
    const b = 0.55 + 0.45 * Math.sin(t * st.sp + st.ph);
    ctx.globalAlpha = Math.max(0.08, b * st.b);
    px(ctx, st.x, st.y, st.c);
  }
  ctx.globalAlpha = 1;
}

function drawGarage(ctx: Ctx, c: Cache, lay: Layout, t: number, era: number): void {
  const { W, gy } = c;
  rect(ctx, 0, 0, W, gy, '#141a2e');
  ctx.fillStyle = '#0f1426';
  for (let y = 4, row = 0; y < gy; y += 4, row++) {
    ctx.fillRect(0, y, W, 1);
    for (let x = row % 2 ? 4 : 0; x < W; x += 8) ctx.fillRect(x, y - 3, 1, 3);
  }
  rect(ctx, 0, 0, W, 2, '#0a0e1c');

  // night window
  const wx = Math.round(W * 0.45);
  const wy = 5;
  const ww = 14;
  const wh = 10;
  rect(ctx, wx - 1, wy - 1, ww + 2, wh + 2, '#3a4466');
  rect(ctx, wx, wy, ww, wh, '#070b1f');
  for (let i = 0; i < 6; i++) {
    if (Math.sin(t * 2 + i * 1.7) > -0.3)
      px(ctx, wx + 1 + Math.floor(hash(i, 1) * (ww - 2)), wy + 1 + Math.floor(hash(i, 2) * (wh - 2)), '#bcd2ff');
  }
  disc(ctx, wx + 11, wy + 3, 1.5, '#fff4c2');
  rect(ctx, wx + 7, wy, 1, wh, '#3a4466');
  rect(ctx, wx, wy + 5, ww, 1, '#3a4466');

  // roll-up garage door
  const dx = Math.round(W * 0.8);
  const dw = W - 3 - dx;
  const top = 5;
  rect(ctx, dx - 2, top - 2, dw + 4, gy - top + 2, '#0a0e1c');
  rect(ctx, dx, top, dw, gy - top, '#2b3354');
  for (let y = top + 2; y < gy; y += 3) rect(ctx, dx, y, dw, 1, '#1d2440');
  rect(ctx, dx + Math.floor(dw / 2) - 2, gy - 5, 4, 1, '#8b95b0');
  ctx.globalAlpha = 0.35 + 0.1 * Math.sin(t * 1.3);
  rect(ctx, dx, gy - 1, dw, 1, '#ffb000');
  ctx.globalAlpha = 1;

  if (era === 1) {
    // shelf, boxes and a cardboard box: the humble beginnings
    const sx = lay.rackX;
    rect(ctx, sx, gy - 24, 16, 1, '#6b4526');
    rect(ctx, sx + 1, gy - 23, 1, 2, '#3d2716');
    rect(ctx, sx + 14, gy - 23, 1, 2, '#3d2716');
    rect(ctx, sx + 1, gy - 29, 6, 5, '#8a5a2b');
    rect(ctx, sx + 1, gy - 29, 6, 1, '#a06a33');
    rect(ctx, sx + 8, gy - 27, 5, 3, '#a06a33');
    px(ctx, sx + 10, gy - 26, '#ffb000');
    rect(ctx, sx + 3, gy - 6, 8, 6, '#8a5a2b');
    rect(ctx, sx + 3, gy - 6, 8, 1, '#a06a33');
    rect(ctx, sx + 6, gy - 6, 2, 6, '#c8a070');
    if (W > 180) {
      // startup poster
      const pxx = Math.round(W * 0.62);
      rect(ctx, pxx - 1, 7, 12, 15, '#0a0e1c');
      rect(ctx, pxx, 8, 10, 13, '#1f2a4a');
      rect(ctx, pxx + 4, 10, 2, 6, '#e8ecff');
      rect(ctx, pxx + 3, 14, 4, 2, '#ff2a85');
      px(ctx, pxx + 4, 17 + (blink(t, 4) ? 0 : 1), '#ffb000');
      px(ctx, pxx + 5, 17 + (blink(t, 4) ? 1 : 0), '#ffb000');
    }
  }

  // hanging bulb above the desk
  const bx = lay.deskX + 30;
  rect(ctx, bx, 2, 1, 6, '#0a0e1c');
  rect(ctx, bx - 1, 8, 3, 2, '#ffd27a');
  const a = 0.2 + 0.03 * Math.sin(t * 9) - (hash(3, Math.floor(t * 15)) < 0.03 ? 0.1 : 0);
  const g = ctx.createRadialGradient(bx, 9, 0, bx, 9, 34);
  g.addColorStop(0, `rgba(255,190,100,${a.toFixed(3)})`);
  g.addColorStop(1, 'rgba(255,190,100,0)');
  ctx.fillStyle = g;
  ctx.fillRect(bx - 34, 0, 68, gy);
}

function drawDrone(ctx: Ctx, x: number, y: number, t: number, k: number, dir: number): void {
  if (Math.sin(t * 0.9 + k * 2) > 0.55) {
    ctx.globalAlpha = 0.14;
    for (let i = 1; i < 8; i++) rect(ctx, x - i / 2, y + 2 + i, i + 1, 1, '#00f0ff');
    ctx.globalAlpha = 1;
  }
  rect(ctx, x - 4, y, 9, 1, '#5a6488');
  rect(ctx, x - 2, y, 5, 2, '#8892b0');
  rect(ctx, x - 1, y - 1, 3, 1, '#c7cfe8');
  const spin = Math.floor(t * 24 + k) % 2 === 0;
  rect(ctx, spin ? x - 6 : x - 5, y - 1, spin ? 4 : 2, 1, '#e8ecff');
  rect(ctx, spin ? x + 3 : x + 4, y - 1, spin ? 4 : 2, 1, '#e8ecff');
  px(ctx, x + 2 * dir, y + 1, blink(t, 1.5, k) ? '#ff4d4d' : '#39ff14');
}

function drawSkyline(ctx: Ctx, c: Cache, t: number, s: GameState): void {
  const { W, gy } = c;
  const g = ctx.createLinearGradient(0, 0, 0, gy);
  g.addColorStop(0, '#07041a');
  g.addColorStop(1, '#3d1150');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, gy);
  drawStars(ctx, c, t, gy * 0.5);
  disc(ctx, W * 0.86, 8, 3, '#ffe9c4');
  disc(ctx, W * 0.86 + 1.5, 7, 2.2, '#2a0f3d');
  ctx.drawImage(c.skyline, 0, 0);
  for (const n of c.neon) {
    const on = Math.sin(t * 3 + n.ph) > -0.7 || hash(n.x, Math.floor(t * 10)) < 0.5;
    ctx.globalAlpha = on ? 0.25 : 0.08;
    rect(ctx, n.x - 1, n.y - 1, 3, n.h + 2, n.c);
    ctx.globalAlpha = on ? 1 : 0.3;
    rect(ctx, n.x, n.y, 1, n.h, n.c);
  }
  ctx.globalAlpha = 1;

  const drones = scaled(owned(s, 5) + owned(s, 6) + owned(s, 7), 1.5, 7);
  const lanes = Math.max(6, gy - 30);
  for (let k = 0; k < drones; k++) {
    const dir = k % 2 ? -1 : 1;
    const span = W + 24;
    let x = ((t * (9 + k * 3) + k * 53) % span) - 12;
    if (dir < 0) x = W - x;
    const y = 6 + ((k * 7) % lanes) + Math.sin(t * 2.3 + k) * 1.5;
    drawDrone(ctx, Math.round(x), Math.round(y), t, k, dir);
  }
}

function drawSat(ctx: Ctx, x: number, y: number, t: number, k: number): void {
  rect(ctx, x - 5, y, 4, 1, '#2a6cff');
  rect(ctx, x + 2, y, 4, 1, '#2a6cff');
  rect(ctx, x - 1, y - 1, 3, 3, '#d8dce8');
  px(ctx, x, y - 2, blink(t, 1, k) ? '#ff4d4d' : '#5a1a1a');
}

function drawOrbit(ctx: Ctx, c: Cache, t: number, s: GameState): void {
  const { W, gy } = c;
  rect(ctx, 0, 0, W, gy, '#03040c');
  drawStars(ctx, c, t, gy);
  ctx.drawImage(c.earth, 0, 0);

  // drifting clouds over the planet
  ctx.globalAlpha = 0.65;
  for (let k = 0; k < 7; k++) {
    const span = W + 12;
    const x = Math.round(((t * (1.2 + k * 0.15) + (k * span) / 7) % span) - 6);
    const dx = x - c.earthCx;
    if (Math.abs(dx) >= c.earthR) continue;
    const top = c.earthCy - Math.sqrt(c.earthR * c.earthR - dx * dx);
    const y = Math.round(top + 3 + (k % 3) * 2);
    if (y < gy) rect(ctx, x, y, 3 + (k % 3), 1, '#ffffff');
  }
  ctx.globalAlpha = 1;

  const rcx = W / 2;
  const rcy = Math.round(gy * 0.42);
  const rx = W * 0.46;
  const ry = Math.max(3, Math.round(gy * 0.09));
  const N = Math.max(24, Math.round(rx * 1.4));
  const sats = scaled(owned(s, 8), 1.4, 6);

  for (const front of [false, true]) {
    for (let j = 0; j < N; j += 2) {
      const th = (j / N) * Math.PI * 2;
      const sn = Math.sin(th);
      if (sn >= 0 !== front) continue;
      px(ctx, rcx + Math.cos(th) * rx, rcy + sn * ry, front ? '#00c8d6' : '#1d4a66');
    }
    for (let k = 0; k < 6; k++) {
      const th = t * 0.45 + (k / 6) * Math.PI * 2;
      const sn = Math.sin(th);
      if (sn >= 0 !== front) continue;
      rect(ctx, rcx + Math.cos(th) * rx, rcy + sn * ry, 2, 1, front ? '#e8fdff' : '#4d8fb0');
    }
    for (let k = 0; k < sats; k++) {
      const th = t * (0.3 + k * 0.11) + k * 2.1;
      const sn = Math.sin(th);
      if (sn >= 0 !== front) continue;
      ctx.globalAlpha = front ? 1 : 0.5;
      drawSat(ctx, Math.round(rcx + Math.cos(th) * W * (0.28 + 0.05 * k)), Math.round(rcy - 4 + k * 3 + sn * (3 + k * 2)), t, k);
    }
    ctx.globalAlpha = 1;
  }
}

function beam(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, t: number, seed: number): void {
  const steps = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  const a = 0.55 + 0.25 * Math.sin(t * 7 + seed);
  const shift = Math.floor(t * 30);
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const x = Math.round(x0 + (x1 - x0) * f);
    const y = Math.round(y0 + (y1 - y0) * f);
    ctx.globalAlpha = 0.18 * a;
    rect(ctx, x - 1, y, 3, 1, '#ffd24a');
    const v = (((i - shift) % 6) + 6) % 6;
    ctx.globalAlpha = a;
    px(ctx, x, y, v < 2 ? '#fffbe0' : v < 4 ? '#ffd24a' : '#ff9a1a');
  }
  ctx.globalAlpha = 1;
}

function drawDyson(ctx: Ctx, c: Cache, lay: Layout, t: number, s: GameState): void {
  const { W, gy } = c;
  rect(ctx, 0, 0, W, gy, '#05020f');
  drawStars(ctx, c, t, gy);
  const sx = Math.round(W * 0.5);
  const sy = Math.round(gy * 0.4);
  const R = clamp(Math.round(gy * 0.15), 5, 9);

  const glowA = 0.32 + 0.08 * Math.sin(t * 2);
  const g = ctx.createRadialGradient(sx, sy, R * 0.5, sx, sy, R * 4.5);
  g.addColorStop(0, `rgba(255,190,60,${glowA.toFixed(3)})`);
  g.addColorStop(1, 'rgba(255,120,20,0)');
  ctx.fillStyle = g;
  ctx.fillRect(sx - R * 5, sy - R * 5, R * 10, R * 10);

  const ringN = scaled(owned(s, 9), 1.2, 4);
  const rings = (front: boolean) => {
    for (let k = 0; k < ringN; k++) {
      const rr = R + 4 + k * 4;
      const tilt = 1.1 + k * 0.18;
      const rot = -0.35 + k * 0.45;
      const speed = (0.6 - k * 0.1) * (k % 2 ? -1 : 1);
      const n = Math.round(rr * 5);
      const cr = Math.cos(rot);
      const sr = Math.sin(rot);
      ctx.globalAlpha = front ? 1 : 0.5;
      for (let j = 0; j < n; j++) {
        if (j % 4 === 3) continue; // gaps between panels
        const th = (j / n) * Math.PI * 2 + t * speed;
        const x0 = Math.cos(th) * rr;
        const yz = Math.sin(th) * rr;
        const y0 = yz * Math.cos(tilt);
        const z = yz * Math.sin(tilt);
        if (z >= 0 !== front) continue;
        const shimmer = Math.sin(th * 6 - t * 5 + k) > 0.6;
        px(ctx, sx + x0 * cr - y0 * sr, sy + x0 * sr + y0 * cr, shimmer ? '#fff6c8' : k % 2 ? '#00f0ff' : '#ffb000');
      }
    }
    ctx.globalAlpha = 1;
  };

  rings(false);
  // energy beams down to the compute infrastructure
  beam(ctx, sx, sy + R, lay.coreX, lay.coreY - 7, t, 0);
  beam(ctx, sx - 2, sy + R, lay.rackX + 4, lay.gy - lay.rackH - 1, t, 2);
  if (lay.armXs.length) beam(ctx, sx + 2, sy + R, lay.armXs[0], lay.gy - 20, t, 4);

  disc(ctx, sx, sy, R + 1, '#ff7a1a');
  disc(ctx, sx, sy, R, '#ffb000');
  disc(ctx, sx, sy, R - 2, '#ffd24a');
  disc(ctx, sx, sy, Math.max(1, R - 4), '#fff4c2');
  const frame = Math.floor(t * 12);
  for (let i = 0; i < 7; i++) {
    const a = hash(i, frame) * Math.PI * 2;
    const d = hash(i, frame, 1) * (R - 1);
    px(ctx, sx + Math.cos(a) * d, sy + Math.sin(a) * d, i % 2 ? '#ffffff' : '#ff9a1a');
  }
  ctx.globalAlpha = 0.7;
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + t * 0.3;
    const len = R + 2 + 3 * hash(k, Math.floor(t * 8));
    line(ctx, sx + Math.cos(a) * (R + 2), sy + Math.sin(a) * (R + 2), sx + Math.cos(a) * len, sy + Math.sin(a) * len, '#ffd24a');
  }
  ctx.globalAlpha = 1;
  rings(true);
}

function drawFloor(ctx: Ctx, c: Cache, era: number, t: number): void {
  const { W, H, gy } = c;
  if (era <= 3) {
    rect(ctx, 0, gy, W, H - gy, '#262b40');
    rect(ctx, 0, gy, W, 1, '#3a4160');
    rect(ctx, W * 0.52, gy + 4, 7, 1, '#1d2133');
    rect(ctx, W * 0.53, gy + 5, 4, 1, '#1d2133');
    rect(ctx, W * 0.2, gy + 6, 5, 1, '#1d2133');
  } else if (era === 4) {
    rect(ctx, 0, gy, W, H - gy, '#150f2a');
    rect(ctx, 0, gy, W, 1, '#ff2a85');
    const off = Math.floor(t * 6) % 12;
    for (let x = -12 + off; x < W; x += 12) {
      ctx.globalAlpha = 0.35;
      rect(ctx, x, gy + 3, 5, 1, '#ff2a85');
      rect(ctx, x + 6, gy + 6, 4, 1, '#00f0ff');
    }
    ctx.globalAlpha = 1;
  } else {
    rect(ctx, 0, gy, W, H - gy, '#232a3f');
    for (let x = 0; x < W; x += 4) rect(ctx, x, gy, 2, 1, Math.floor(x / 4) % 2 ? '#ffb000' : '#1a1a1a');
    for (let x = 6; x < W; x += 12) {
      rect(ctx, x, gy + 1, 1, H - gy - 1, '#1a2033');
      px(ctx, x + 2, gy + 3, '#4a5a8f');
      px(ctx, x + 2, H - 2, '#4a5a8f');
    }
  }
}

function drawRacks(ctx: Ctx, lay: Layout, t: number): void {
  const { gy, rackX, rackN, rackH, deskX } = lay;
  const top = gy - rackH;
  // floor cable from the garage PC to the racks, with travelling packets
  const cx0 = deskX + 7;
  const len = rackX - cx0;
  rect(ctx, cx0, gy + 1, len, 1, '#0e1222');
  for (let k = 0; k < 3; k++) rect(ctx, cx0 + (((t * 0.6 + k / 3) % 1) * len), gy + 1, 2, 1, '#00f0ff');

  for (let i = 0; i < rackN; i++) {
    const x = rackX + i * 11;
    rect(ctx, x - 1, top - 1, 11, rackH + 1, '#3a4466');
    rect(ctx, x, top, 9, rackH, '#151a2e');
    for (let y = top + 1, u = 0; y + 2 < gy; y += 3, u++) {
      rect(ctx, x + 1, y, 7, 2, '#1f2640');
      for (let l = 0; l < 2; l++) {
        const h = hash(i * 31 + u, l, Math.floor(t * (3 + (u % 3))));
        px(ctx, x + 2 + l * 2, y, h < 0.45 ? '#39ff14' : h < 0.75 ? '#00f0ff' : h < 0.8 ? '#ffb000' : '#0b2a14');
      }
      rect(ctx, x + 6, y + 1, 2, 1, '#2e3a62');
    }
    // floating data packets
    for (let j = 0; j < 3; j++) {
      const ph = (t / 2.4 + i * 0.37 + j * 0.33) % 1;
      ctx.globalAlpha = 1 - ph;
      rect(
        ctx,
        x + 1 + ((i * 3 + j * 5) % 6) + Math.round(Math.sin(ph * 6 + j)),
        top - 2 - ph * 16,
        2,
        2,
        j % 2 ? '#00f0ff' : '#39ff14'
      );
    }
    ctx.globalAlpha = 1;
  }
}

function drawCore(ctx: Ctx, lay: Layout, t: number, era: number): void {
  const { coreX: cx, coreY: cy, gy } = lay;
  const pulse = 0.5 + 0.5 * Math.sin(t * 3);

  // pixel buses: racks -> core (-> factory)
  const busY = gy - 3;
  const bx0 = lay.rackX + lay.rackN * 11 - 2;
  const bx1 = cx - 9;
  if (bx1 > bx0) {
    rect(ctx, bx0, busY, bx1 - bx0, 1, '#2a3d66');
    for (let k = 0; k < 3; k++) rect(ctx, bx0 + ((t * 0.8 + k / 3) % 1) * (bx1 - bx0 - 3), busY, 3, 1, '#00f0ff');
  }
  if (era >= 4) {
    const fx0 = cx + 9;
    const fx1 = lay.beltX;
    if (fx1 > fx0) {
      rect(ctx, fx0, busY, fx1 - fx0, 1, '#2a3d66');
      for (let k = 0; k < 2; k++) rect(ctx, fx0 + ((t * 0.9 + k / 2) % 1) * (fx1 - fx0 - 3), busY, 3, 1, '#ff2a85');
    }
  }

  const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, 17);
  g.addColorStop(0, `rgba(255,42,133,${(0.18 + 0.2 * pulse).toFixed(3)})`);
  g.addColorStop(1, 'rgba(0,240,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(cx - 17, cy - 17, 34, 34);

  // neural nodes + synapse pulses
  const nodes: [number, number][] = [];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + t * 0.4;
    nodes.push([Math.round(cx + Math.cos(a) * 11), Math.round(cy + Math.sin(a) * 7)]);
  }
  for (let k = 0; k < 6; k++) {
    const [nx, ny] = nodes[k];
    const [mx, my] = nodes[(k + 1) % 6];
    ctx.globalAlpha = 0.5;
    line(ctx, nx, ny, mx, my, '#2e3a62');
    line(ctx, nx, ny, cx, cy, '#3a2a62');
    ctx.globalAlpha = 1;
  }
  for (let k = 0; k < 6; k++) {
    const [nx, ny] = nodes[k];
    const f = (t * 1.2 + k / 6) % 1;
    px(ctx, nx + (cx - nx) * f, ny + (cy - ny) * f, k % 2 ? '#ff2a85' : '#00f0ff');
    rect(ctx, nx, ny, 2, 2, blink(t, 1.5, k) ? '#00f0ff' : '#5ff6ff');
  }

  // core sphere
  rect(ctx, cx - 1, gy - 9, 3, 3, '#3a4466');
  disc(ctx, cx, cy, 6, '#3b0f4a');
  disc(ctx, cx, cy, 5, '#7a1f8f');
  disc(ctx, cx, cy, 3 + pulse, '#ff2a85');
  disc(ctx, cx, cy, 1.5, '#ffd6ea');
  px(ctx, cx - 2, cy - 3, '#ffffff');
  if (blink(t, 3)) rect(ctx, cx - 5, cy, 11, 1, 'rgba(0,240,255,0.55)');

  // pedestal
  for (let r = 0; r < 6; r++) rect(ctx, cx - 4 - r, gy - 6 + r, 9 + 2 * r, 1, r === 0 ? '#4a5a8f' : '#2a3152');
  px(ctx, cx, gy - 4, blink(t, 2) ? '#ff2a85' : '#5a1f3a');
}

function drawDesk(ctx: Ctx, lay: Layout, t: number, era: number): void {
  const ox = lay.deskX;
  const gy = lay.gy;

  // desk + PC tower with blinking LEDs
  rect(ctx, ox, gy - 10, 34, 2, '#6b4526');
  rect(ctx, ox, gy - 8, 34, 1, '#3d2716');
  rect(ctx, ox + 31, gy - 8, 2, 8, '#3d2716');
  rect(ctx, ox + 1, gy - 7, 6, 7, '#2a3152');
  rect(ctx, ox + 2, gy - 6, 4, 1, '#1b2036');
  px(ctx, ox + 2, gy - 4, blink(t, 1.2) ? '#39ff14' : '#0b2a14');
  px(ctx, ox + 4, gy - 4, hash(7, Math.floor(t * 12)) < 0.4 ? '#ffb000' : '#3a2a00');

  // CRT glow halo
  const mx = ox + 9;
  const my = gy - 24;
  ctx.globalAlpha = 0.1 + 0.04 * Math.sin(t * 7);
  rect(ctx, mx - 4, my - 4, 24, 21, '#39ff14');
  ctx.globalAlpha = 0.06;
  rect(ctx, mx - 8, my - 7, 32, 28, '#39ff14');
  ctx.globalAlpha = 1;

  // CRT monitor
  rect(ctx, mx - 1, my - 1, 18, 15, '#5d5747');
  rect(ctx, mx, my, 16, 13, '#c9c1a6');
  rect(ctx, mx + 2, my + 2, 12, 8, '#02140a');
  const scroll = Math.floor(t * 2.5);
  for (let r = 0; r < 4; r++) {
    const seed = r + scroll;
    const indent = Math.floor(hash(seed, 5) * 3);
    const len = Math.min(10 - indent, 2 + Math.floor(hash(seed, 3) * 9));
    rect(ctx, mx + 3 + indent, my + 3 + r * 2, len, 1, hash(seed, 9) < 0.25 ? '#00f0ff' : '#39ff14');
  }
  if (blink(t, 2)) rect(ctx, mx + 12, my + 9, 1, 1, '#e8ecff');
  px(ctx, mx + 13, my + 11, '#39ff14');
  rect(ctx, mx + 6, gy - 11, 4, 1, '#7d7560');

  // coffee mug + steam
  rect(ctx, ox + 27, gy - 13, 3, 3, '#e8ecff');
  rect(ctx, ox + 27, gy - 13, 3, 1, '#3d2716');
  px(ctx, ox + 30, gy - 12, '#e8ecff');
  for (let k = 0; k < 3; k++) {
    const f = (t * 0.7 + k / 3) % 1;
    ctx.globalAlpha = (1 - f) * 0.7;
    px(ctx, ox + 28 + Math.round(Math.sin(f * 6 + k * 2) * 1.2), gy - 14 - f * 9, '#c8d0e8');
  }
  ctx.globalAlpha = 1;

  // Marco, seen from behind, typing away
  const e = clamp(era, 1, 6) - 1;
  const mcx = mx + 8;
  const typ = Math.floor(t * 8) % 2;
  const nod = Math.floor(t * 1.5) % 4 === 0 ? 1 : 0;
  rect(ctx, mcx - 6, gy - 12 + typ, 2, 3, OUTFITS_DARK[e]);
  rect(ctx, mcx + 5, gy - 11 - typ, 2, 3, OUTFITS_DARK[e]);
  rect(ctx, mcx - 5, gy - 13, 11, 6, OUTFITS[e]);
  rect(ctx, mcx - 3, gy - 13, 7, 1, OUTFITS_DARK[e]);
  const hy = gy - 19 + nod;
  rect(ctx, mcx - 3, hy, 7, 6, '#2a1a10');
  rect(ctx, mcx - 2, hy - 1, 5, 1, '#2a1a10');
  px(ctx, mcx - 4, hy + 3, '#e0a77a');
  px(ctx, mcx + 4, hy + 3, '#e0a77a');
  if (era === 1) {
    rect(ctx, mcx - 3, hy - 2, 7, 1, '#ff2a85');
    rect(ctx, mcx - 5, hy + 2, 2, 3, '#ff2a85');
    rect(ctx, mcx + 4, hy + 2, 2, 3, '#ff2a85');
  } else if (era === 2) {
    rect(ctx, mcx - 3, hy, 7, 1, '#ff2a85'); // backwards cap
    rect(ctx, mcx - 1, hy + 1, 3, 1, '#ff2a85');
  } else if (era === 3) {
    rect(ctx, mcx - 3, gy - 13, 7, 1, '#e8ecff');
  } else if (era === 4) {
    rect(ctx, mcx - 4, hy + 2, 9, 1, blink(t, 1.2) ? '#00f0ff' : '#0aa6b0');
  } else if (era === 5) {
    ctx.globalAlpha = 0.3;
    rect(ctx, mcx - 5, hy - 2, 11, 9, '#96dcff');
    ctx.globalAlpha = 1;
    rect(ctx, mcx - 5, hy - 2, 11, 1, '#d8dce8');
    rect(ctx, mcx - 5, hy - 2, 1, 9, '#d8dce8');
    rect(ctx, mcx + 5, hy - 2, 1, 9, '#d8dce8');
  } else {
    rect(ctx, mcx - 3, hy - 3, 7, 1, '#ffd24a');
    px(ctx, mcx - 3, hy - 4, '#ffd24a');
    px(ctx, mcx, hy - 4, '#ffd24a');
    px(ctx, mcx + 3, hy - 4, '#ffd24a');
    if (blink(t, 3)) px(ctx, mcx + (Math.floor(t * 3) % 3) * 3 - 3, hy - 5, '#fffbe0');
  }

  // office chair
  rect(ctx, mcx - 5, gy - 9, 11, 5, '#1b2036');
  rect(ctx, mcx - 5, gy - 9, 11, 1, '#2e3a62');
  rect(ctx, mcx - 1, gy - 4, 2, 3, '#3a4466');
  rect(ctx, mcx - 4, gy - 1, 9, 1, '#3a4466');
  px(ctx, mcx - 4, gy - 1, '#0a0e1c');
  px(ctx, mcx + 4, gy - 1, '#0a0e1c');
}

function drawFactory(ctx: Ctx, c: Cache, lay: Layout, t: number): void {
  const { gy, beltX } = lay;
  const bw = c.W - 1 - beltX;
  if (bw < 8) return;

  lay.armXs.forEach((ax, k) => {
    const cyc = t * 1.4 + k * 1.7;
    rect(ctx, ax - 3, gy - 8, 7, 5, '#3a4466');
    rect(ctx, ax - 2, gy - 9, 5, 1, '#4a5a8f');
    const sx = ax;
    const sy = gy - 10;
    const a1 = -Math.PI / 2 + 0.55 * Math.sin(cyc);
    const ex = sx + Math.cos(a1) * 9;
    const ey = sy + Math.sin(a1) * 9;
    const a2 = a1 + 1.9 + 0.5 * Math.sin(cyc + 1.2);
    const hx = ex + Math.cos(a2) * 8;
    const hy = ey + Math.sin(a2) * 8;
    line(ctx, sx, sy, ex, ey, '#ffb000', 2);
    line(ctx, ex, ey, hx, hy, '#e09a00', 2);
    rect(ctx, sx - 1, sy - 1, 3, 3, '#e8ecff');
    rect(ctx, ex - 1, ey - 1, 3, 3, '#e8ecff');
    const open = Math.sin(cyc * 2) > 0 ? 1 : 2;
    rect(ctx, hx - open, hy + 1, 1, 2, '#8b95b0');
    rect(ctx, hx + 1 + open, hy + 1, 1, 2, '#8b95b0');
    if (hy > gy - 10) {
      const f = Math.floor(t * 20);
      for (let i = 0; i < 3; i++) {
        if (hash(k, f, i) < 0.6)
          px(ctx, hx + (hash(k, f, i + 5) - 0.5) * 6, hy + 2 - hash(k, f, i + 9) * 4, i % 2 ? '#ffffff' : '#ffb000');
      }
    }
  });

  // conveyor belt with boxes
  ctx.save();
  ctx.beginPath();
  ctx.rect(beltX, 0, bw, gy);
  ctx.clip();
  const span = bw + 8;
  const boxes = Math.max(2, Math.floor(bw / 14));
  for (let k = 0; k < boxes; k++) {
    const x = beltX - 4 + ((t * 10 + (k * span) / boxes) % span);
    rect(ctx, x, gy - 7, 4, 4, '#a06a33');
    rect(ctx, x, gy - 7, 4, 1, '#c88a4a');
    px(ctx, x + 1, gy - 5, '#00f0ff');
  }
  ctx.restore();
  rect(ctx, beltX, gy - 3, bw, 3, '#1b2036');
  rect(ctx, beltX, gy - 3, bw, 1, '#4a5a8f');
  const off = Math.floor(t * 10) % 4;
  for (let x = beltX + off; x < beltX + bw; x += 4) px(ctx, x, gy - 2, '#2e3a62');
  px(ctx, beltX, gy - 2, '#8b95b0');
  px(ctx, beltX + bw - 1, gy - 2, '#8b95b0');
}

function drawFx(ctx: Ctx, fx: Fx, dt: number, W: number, H: number): void {
  for (let i = fx.particles.length - 1; i >= 0; i--) {
    const p = fx.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      fx.particles.splice(i, 1);
      continue;
    }
    p.vy += 70 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    ctx.globalAlpha = Math.min(1, (p.life / p.max) * 1.6);
    rect(ctx, p.x, p.y, p.s, p.s, p.c);
  }
  for (let i = fx.rings.length - 1; i >= 0; i--) {
    const r = fx.rings[i];
    r.t += dt;
    if (r.t < 0) continue;
    if (r.t > 0.35) {
      fx.rings.splice(i, 1);
      continue;
    }
    const rad = 2 + r.t * 45;
    const n = Math.max(10, Math.round(rad * 5));
    ctx.globalAlpha = 1 - r.t / 0.35;
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2;
      px(ctx, r.x + Math.cos(a) * rad, r.y + Math.sin(a) * rad, r.c ?? '#e8ecff');
    }
  }
  if (fx.flash > 0) {
    ctx.globalAlpha = Math.min(0.35, fx.flash * 0.18);
    rect(ctx, 0, 0, W, H, '#ffffff');
    fx.flash = Math.max(0, fx.flash - dt * 5);
  }
  ctx.globalAlpha = 1;
}

/** Resting position of a waiting event, in logical pixels (bobbing excluded). */
function eventPos(ev: PendingEvent, W: number, H: number): { x: number; y: number } {
  return { x: Math.round(ev.fx * W), y: Math.round(ev.fy * H) };
}

function drawEvent(ctx: Ctx, c: Cache, ev: PendingEvent, t: number): void {
  const sprite = EVENT_SPRITES[ev.def.id];
  if (!sprite) return;
  const color = ev.def.color;
  const pos = eventPos(ev, c.W, c.H);
  const x = pos.x;
  const y = pos.y + Math.round(Math.sin(t * 2.6) * 2);
  const pulse = 0.5 + 0.5 * Math.sin(t * 5);

  // pulsing halo, with a dark backing so the sprite reads on every era background
  const r = 15 + pulse * 5;
  const g = ctx.createRadialGradient(x, y, 2, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.45 + 0.3 * pulse;
  ctx.fillStyle = g;
  ctx.fillRect(x - 20, y - 20, 40, 40);
  ctx.globalAlpha = 0.6;
  disc(ctx, x, y, 8.5, '#05070f');
  ctx.globalAlpha = 1;
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 + t * 1.2;
    const rr = 10 + pulse * 1.5;
    px(ctx, x + Math.cos(a) * rr, y + Math.sin(a) * rr, k % 4 === 0 ? '#ffffff' : color);
  }

  const half = (EVENT_SPRITE_SIZE - 1) / 2;
  sprite.rows.forEach((row, sy) => {
    for (let sx = 0; sx < row.length; sx++) {
      const col = sprite.palette[row[sx]];
      if (col) px(ctx, x - half + sx, y - half + sy, col);
    }
  });

  // countdown bar
  const f = clamp(ev.left / EVENT_LIFETIME, 0, 1);
  rect(ctx, x - 9, y + 13, 19, 4, '#05070f');
  rect(ctx, x - 8, y + 14, Math.ceil(17 * f), 2, f < 0.3 && blink(t, 3) ? '#ff4d4d' : color);
}

function render(ctx: Ctx, c: Cache, t: number, dt: number, s: GameState, era: number, fx: Fx): void {
  const lay = layout(c, s, era);
  ctx.globalAlpha = 1;
  if (era <= 3) drawGarage(ctx, c, lay, t, era);
  else if (era === 4) drawSkyline(ctx, c, t, s);
  else if (era === 5) drawOrbit(ctx, c, t, s);
  else drawDyson(ctx, c, lay, t, s);
  drawFloor(ctx, c, era, t);
  if (era >= 3) drawCore(ctx, lay, t, era);
  if (era >= 2) drawRacks(ctx, lay, t);
  drawDesk(ctx, lay, t, era);
  if (era >= 4) drawFactory(ctx, c, lay, t);
  if (eventScheduler.pending) drawEvent(ctx, c, eventScheduler.pending, t);
  drawFx(ctx, fx, dt, c.W, c.H);
}

function spawnBurst(fx: Fx, x: number, y: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 18 + Math.random() * 45;
    const life = 0.45 + Math.random() * 0.45;
    fx.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 25,
      life,
      max: life,
      c: BURST_COLORS[Math.floor(Math.random() * BURST_COLORS.length)],
      s: Math.random() < 0.3 ? 2 : 1,
    });
  }
  if (fx.particles.length > MAX_PARTICLES) fx.particles.splice(0, fx.particles.length - MAX_PARTICLES);
}

/** Event pickup: a big starburst in the event color with three staggered shockwaves. */
function spawnEventBurst(fx: Fx, x: number, y: number, color: string): void {
  const n = 72;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const sp = (i % 3 === 0 ? 95 : i % 3 === 1 ? 65 : 38) * (0.85 + Math.random() * 0.3);
    const life = 0.7 + Math.random() * 0.6;
    fx.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 20,
      life,
      max: life,
      c: i % 4 === 0 ? '#ffffff' : i % 7 === 0 ? '#ffd24a' : color,
      s: i % 3 === 0 ? 2 : 1,
    });
  }
  if (fx.particles.length > MAX_PARTICLES) fx.particles.splice(0, fx.particles.length - MAX_PARTICLES);
  for (let k = 0; k < 3; k++) fx.rings.push({ x, y, t: -0.1 * k, c: color });
  fx.flash = 1.4;
}

function spawnPopup(host: HTMLDivElement | null, x: number, y: number, text: string): void {
  if (!host) return;
  while (host.childElementCount >= MAX_POPUPS) host.firstElementChild?.remove();
  const el = document.createElement('span');
  el.className = 'dio-pop';
  el.textContent = text;
  const w = host.clientWidth;
  el.style.left = `${clamp(x, 40, Math.max(40, w - 40))}px`;
  el.style.top = `${y}px`;
  host.appendChild(el);
  const done = () => el.remove();
  el.addEventListener('animationend', done, { once: true });
  window.setTimeout(done, 1200);
}

// ---------------------------------------------------------------- component

export function EmpireDiorama({ game, onOpenStory }: { game: GameStore; onOpenStory?: () => void }) {
  const [collapsed, setCollapsed] = useState(() => readLS(LS_COLLAPSED) === '1');
  const tapsRef = useRef(Number(readLS(LS_TAPS)) || 0);
  const [showHint, setShowHint] = useState(() => tapsRef.current < HINT_TAPS);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const fxRef = useRef<Fx>({ particles: [], rings: [], flash: 0, W: 0, H: 0 });

  const era = dioramaEra(game.state);
  const perTap = game.tapValue();
  const next = getNextEraInfo(game.state.chapters ?? []);

  // Era advance (story-driven): show the "NUOVA ERA SBLOCCATA" banner. The canvas loop adds the flash.
  const prevEraRef = useRef(era);
  const [banner, setBanner] = useState<number | null>(null);
  useEffect(() => {
    const prev = prevEraRef.current;
    prevEraRef.current = era;
    if (era <= prev) {
      if (era < prev) setBanner(null); // hard reset / import: drop any pending banner
      return;
    }
    setBanner(era);
    const id = window.setTimeout(() => setBanner(null), ERA_BANNER_MS);
    return () => window.clearTimeout(id);
  }, [era]);

  useEffect(() => {
    if (collapsed) return;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!stage || !canvas || !ctx) return;
    const fx = fxRef.current;
    let cache: Cache | null = null;
    let visible = true;

    const resize = () => {
      const W = Math.max(40, Math.ceil(stage.clientWidth / SCALE));
      const H = Math.max(30, Math.ceil(stage.clientHeight / SCALE));
      if (cache && cache.W === W && cache.H === H) return;
      canvas.width = W;
      canvas.height = H;
      canvas.style.width = `${W * SCALE}px`;
      canvas.style.height = `${H * SCALE}px`;
      ctx.imageSmoothingEnabled = false;
      cache = buildCache(W, H);
      fx.W = W;
      fx.H = H;
    };
    resize();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(stage);
    if (!ro) window.addEventListener('resize', resize);
    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver((entries) => {
            visible = entries.some((e) => e.isIntersecting);
          })
        : null;
    io?.observe(stage);

    let raf = 0;
    let last = performance.now();
    let lastEra = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const s = game.state;
      const e = dioramaEra(s);
      if (lastEra && e > lastEra && cache) {
        fx.flash = 2.4;
        spawnBurst(fx, cache.W / 2, cache.H / 2, 90);
        fx.rings.push({ x: cache.W / 2, y: cache.H / 2, t: 0 });
      }
      lastEra = e;
      if (visible && cache) render(ctx, cache, now / 1000, dt, s, e, fx);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      io?.disconnect();
      if (!ro) window.removeEventListener('resize', resize);
    };
  }, [collapsed, game]);

  // Random events: the timer runs only while the browser tab is visible and no dialog is in the way.
  const [dilemma, setDilemma] = useState<DilemmaEvent | null>(null);
  useEffect(() => {
    if (dilemma) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(1, (now - last) / 1000);
      last = now;
      if (document.visibilityState !== 'visible' || game.offline || game.pendingDialogue() !== null) return;
      eventScheduler.tick(dt);
    }, EVENT_TICK_MS);
    return () => window.clearInterval(id);
  }, [game, dilemma]);

  /** Pick up the waiting event: apply it now, or open Marco's dilemma. */
  const collectEvent = useCallback(() => {
    const ev = eventScheduler.take();
    if (!ev) return;
    const fx = fxRef.current;
    const pos = eventPos(ev, fx.W, fx.H);
    if (canvasRef.current) spawnEventBurst(fx, pos.x, pos.y, ev.def.color);
    if (ev.def.type === 'dilemma') {
      game.sfx('event');
      setDilemma(ev.def);
      return;
    }
    const res = game.resolveInstantEvent(ev.def.id);
    spawnPopup(popRef.current, pos.x * SCALE, pos.y * SCALE, res?.cash ? `+${formatMoney(res.cash)}` : ev.def.name);
  }, [game]);

  const chooseDilemma = (choice: 'safe' | 'risk') => {
    if (dilemma) game.resolveDilemma(dilemma.id, choice);
    setDilemma(null);
  };

  const tapAt = useCallback(
    (cssX: number, cssY: number) => {
      const fx = fxRef.current;
      const waiting = eventScheduler.pending;
      if (waiting) {
        const p = eventPos(waiting, fx.W, fx.H);
        if (Math.hypot(cssX - p.x * SCALE, cssY - p.y * SCALE) <= EVENT_HIT_RADIUS) {
          collectEvent();
          return;
        }
      }
      const amount = game.tapDiorama();
      const lx = cssX / SCALE;
      const ly = cssY / SCALE;
      spawnBurst(fx, lx, ly, 16);
      fx.rings.push({ x: lx, y: ly, t: 0 });
      fx.flash = Math.min(1, fx.flash + 0.5);
      stageRef.current?.animate?.(
        [{ filter: 'brightness(1.45) saturate(1.3)' }, { filter: 'brightness(1) saturate(1)' }],
        { duration: 180, easing: 'ease-out' }
      );
      spawnPopup(popRef.current, cssX, cssY, `+${formatMoney(amount)}`);
      if (tapsRef.current < HINT_TAPS) {
        tapsRef.current += 1;
        writeLS(LS_TAPS, String(tapsRef.current));
        if (tapsRef.current >= HINT_TAPS) setShowHint(false);
      }
    },
    [game, collectEvent]
  );

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button > 0) return;
    const r = e.currentTarget.getBoundingClientRect();
    tapAt(e.clientX - r.left, e.clientY - r.top);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (e.repeat) return;
    if (eventScheduler.pending) {
      collectEvent();
      return;
    }
    const el = e.currentTarget;
    tapAt(el.clientWidth / 2, el.clientHeight / 2);
  };

  const setCollapsedPersist = (v: boolean) => {
    setCollapsed(v);
    writeLS(LS_COLLAPSED, v ? '1' : '0');
    game.sfx('click');
  };

  const eraDef = ERAS[era - 1];
  const eraLabel = `ERA ${eraDef.roman} · ${eraDef.short}`;
  const nextCue = next
    ? `Prossima Era ${next.era.roman}: ${next.chapter.title} · ${next.condition}`
    : FINAL_ERA_TAGLINE;
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();

  // The store re-renders this component about 10 times per second, which keeps the countdowns live.
  const now = Date.now();
  const boosts = liveBoosts(game.state.activeBoosts, now);
  const waiting = eventScheduler.pending;
  const extras = (
    <>
      {boosts.length > 0 && (
        <div className="dio-boosts" aria-label="Boost attivi">
          {boosts.map((b) => (
            <span key={b.id} className={`dio-boost ${b.kind}`} title={b.label}>
              {BOOST_META[b.kind].icon} ×{b.multiplier} {BOOST_META[b.kind].name.toUpperCase()} ·{' '}
              {Math.ceil((b.endsAt - now) / 1000)}s
            </span>
          ))}
        </div>
      )}
      {dilemma && <DilemmaModal game={game} event={dilemma} onChoose={chooseDilemma} />}
    </>
  );

  if (collapsed) {
    return (
      <>
        <div className="dio-collapsed">
          <button type="button" className="arcade-btn ghost dio-show" onClick={() => setCollapsedPersist(false)}>
            ▼ MOSTRA DIORAMA · {eraLabel}
          </button>
          {waiting && (
            <button
              type="button"
              className="dio-event-pill"
              style={{ ['--ev' as string]: waiting.def.color }}
              onClick={collectEvent}
              aria-label={`Evento pronto: ${waiting.def.name}. Raccoglilo`}
            >
              ★ EVENTO · {Math.ceil(waiting.left)}s
            </button>
          )}
        </div>
        {extras}
      </>
    );
  }

  const diorama = (
    <div className="diorama pixel-box">
      <div
        ref={stageRef}
        className="dio-stage"
        role="button"
        tabIndex={0}
        aria-label={
          waiting
            ? `Evento pronto: ${waiting.def.name}. Premi Invio per raccoglierlo`
            : `Diorama dell'impero, ${eraLabel}. Tocca per guadagnare ${formatMoney(perTap)}`
        }
        onPointerDown={onPointerDown}
        onKeyDown={onKeyDown}
      >
        <canvas ref={canvasRef} className="dio-canvas" aria-hidden="true" />
        {onOpenStory ? (
          <button
            type="button"
            className="dio-badge dio-era dio-era-btn"
            style={{ color: eraDef.color }}
            onPointerDown={stop}
            onKeyDown={stop}
            onClick={onOpenStory}
            aria-label={`${eraLabel}. Apri la Storia di Marco`}
            title="Apri la Storia"
          >
            {eraLabel} ▸
          </button>
        ) : (
          <div className="dio-badge dio-era" style={{ color: eraDef.color }}>
            {eraLabel}
          </div>
        )}
        <div className={`dio-badge dio-next ${next ? '' : 'final'}`}>{nextCue}</div>
        <div className="dio-badge dio-tap">+{formatMoney(perTap)}/tap</div>
        {banner !== null && (
          <div key={banner} className="dio-era-banner" role="status">
            <span className="dio-era-banner-kicker">NUOVA ERA SBLOCCATA · ERA {ERAS[banner - 1].roman}</span>
            <span className="dio-era-banner-name">{ERAS[banner - 1].name}</span>
          </div>
        )}
        {showHint && <div className="dio-hint">▶ TAP PER GUADAGNARE ◀</div>}
        <div ref={popRef} className="dio-pops" aria-hidden="true" />
        <button
          type="button"
          className="dio-toggle"
          onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          onClick={() => setCollapsedPersist(true)}
        >
          ▲ NASCONDI
        </button>
      </div>
    </div>
  );

  return (
    <>
      {diorama}
      {extras}
    </>
  );
}
