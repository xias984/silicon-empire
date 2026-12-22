import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import { BOOST_META } from '../data/dioramaEvents';
import type { DilemmaEvent } from '../data/dioramaEvents';
import { ERA_COUNT, ERAS, FINAL_ERA_TAGLINE, getEraFromStory, getNextEraInfo } from '../data/eras';
import { prestigeGateLabel } from '../data/story';
import { TAU, blink, clamp, disc, glow, hash, px, rect, sprite } from '../diorama/pixels';
import type { Ctx } from '../diorama/pixels';
import { buildSceneCache, drawScene } from '../diorama/scenes';
import type { SceneCache } from '../diorama/scenes';
import { EVENT_LIFETIME, eventScheduler } from '../engine/eventScheduler';
import type { PendingEvent } from '../engine/eventScheduler';
import { formatMoney, formatNumber } from '../engine/format';
import { liveBoosts } from '../engine/stats';
import type { GameStore } from '../engine/store';
import type { GameState } from '../engine/types';
import { EVENT_SPRITE_SIZE, EVENT_SPRITES } from '../sprites/eventSprites';
import { DilemmaModal } from './DilemmaModal';

/** CSS pixels per logical diorama pixel in the compact view. Fullscreen picks its own integer scale. */
const COMPACT_SCALE = 3;
/** CSS pixels covered by the HUD at the top of the stage. */
const COMPACT_HUD = 48;
/** Taps needed before the "TAP PER GUADAGNARE" hint disappears. */
const HINT_TAPS = 3;
const LS_COLLAPSED = 'silicon-empire:diorama-collapsed';
const LS_TAPS = 'silicon-empire:diorama-taps';
const MAX_PARTICLES = 320;
const MAX_POPUPS = 14;
/** Event target: radius of the solid plate (logical px) and minimum tap radius (CSS px), generous for thumbs. */
const EVENT_PLATE = 8.5;
const EVENT_HIT_RADIUS = 48;
const EVENT_TICK_MS = 200;
/** Below this visible fraction the diorama counts as scrolled away. */
const IN_VIEW_RATIO = 0.4;

/** How long the "NUOVA ERA SBLOCCATA" banner stays on screen (ms). */
const ERA_BANNER_MS = 2800;
const BURST_COLORS = ['#39ff14', '#ffb000', '#00f0ff', '#e8ecff', '#ff2a85'];
const SCROLL_KEYS = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'];

interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; c: string; s: number }
/** A negative `t` delays the ring. */
interface Ring { x: number; y: number; t: number; c?: string }
/** Effects plus the current canvas geometry: W x H logical pixels at `scale` CSS pixels each. */
interface Fx { particles: Particle[]; rings: Ring[]; flash: number; W: number; H: number; scale: number }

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

/** Current diorama era (1..9), driven strictly by Marco's story chapters. */
function dioramaEra(s: GameState): number {
  return clamp(getEraFromStory(s.chapters ?? []), 1, ERA_COUNT);
}

/** Largest integer scale that still shows about 130 x 100 logical pixels, so pixels stay square and crisp. */
function fullscreenScale(w: number, h: number): number {
  return clamp(Math.floor(Math.min(w / 124, h / 100)), 2, 12);
}

// ---------------------------------------------------------------- effects and events

function drawFx(ctx: Ctx, fx: Fx, dt: number): void {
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
      const a = (j / n) * TAU;
      px(ctx, r.x + Math.cos(a) * rad, r.y + Math.sin(a) * rad, r.c ?? '#e8ecff');
    }
  }
  if (fx.flash > 0) {
    ctx.globalAlpha = Math.min(0.35, fx.flash * 0.18);
    rect(ctx, 0, 0, fx.W, fx.H, '#ffffff');
    fx.flash = Math.max(0, fx.flash - dt * 5);
  }
  ctx.globalAlpha = 1;
}

/** Resting position of a waiting event, in logical pixels (bobbing excluded). */
function eventPos(ev: PendingEvent, W: number, H: number): { x: number; y: number } {
  return { x: Math.round(ev.fx * W), y: Math.round(ev.fy * H) };
}

function drawEvent(ctx: Ctx, W: number, H: number, ev: PendingEvent, t: number): void {
  const art = EVENT_SPRITES[ev.def.id];
  if (!art) return;
  const color = ev.def.color;
  const pos = eventPos(ev, W, H);
  const x = pos.x + Math.round(Math.sin(t * 1.3) * 2);
  const y = pos.y + Math.round(Math.sin(t * 2.6) * 2);
  const pulse = 0.5 + 0.5 * Math.sin(t * 6);
  const flash = blink(t, 1.5);

  // dim the scenery around the target, then light it up
  ctx.globalAlpha = 0.35;
  disc(ctx, x, y, EVENT_PLATE + 9, '#05070f');
  ctx.globalAlpha = 0.5 + 0.4 * pulse;
  glow(ctx, x, y, 24, '255,255,255', 0.35);
  ctx.globalAlpha = 1;

  // sparkles spiral outward and leave a tail
  for (let k = 0; k < 10; k++) {
    const f = (t * 0.55 + k / 10) % 1;
    for (let tail = 0; tail < 3; tail++) {
      const g = Math.max(0, f - tail * 0.035);
      const a = k * 2.4 + g * 4;
      const d = EVENT_PLATE + 2 + g * 14;
      ctx.globalAlpha = (1 - f) * (1 - tail * 0.3);
      const size = tail === 0 && k % 2 === 0 ? 2 : 1;
      rect(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d, size, size, tail === 0 ? '#ffffff' : color);
    }
  }
  ctx.globalAlpha = 1;

  // flashing double neon ring around a solid dark plate
  const ringR = EVENT_PLATE + 3 + pulse * 1.5;
  disc(ctx, x, y, ringR, flash ? '#ffffff' : color);
  disc(ctx, x, y, ringR - 1, flash ? color : '#ffffff');
  disc(ctx, x, y, EVENT_PLATE, '#05070f');
  const half = (EVENT_SPRITE_SIZE - 1) / 2;
  sprite(ctx, art.rows, art.palette, x - half, y - half);

  // bouncing "!" beacon with an arrow pointing at the target
  const by = y - 25 - Math.round(Math.abs(Math.sin(t * 5)) * 4);
  rect(ctx, x - 4, by, 9, 10, '#05070f');
  rect(ctx, x - 3, by + 1, 7, 8, flash ? '#ffe600' : '#ffffff');
  rect(ctx, x - 1, by + 2, 3, 3, '#d1002f');
  rect(ctx, x, by + 5, 1, 1, '#d1002f');
  rect(ctx, x - 1, by + 7, 3, 1, '#d1002f');
  rect(ctx, x - 2, by + 10, 5, 1, '#ffe600');
  rect(ctx, x - 1, by + 11, 3, 1, '#ffe600');
  px(ctx, x, by + 12, '#ffe600');

  // countdown bar
  const f = clamp(ev.left / EVENT_LIFETIME, 0, 1);
  rect(ctx, x - 13, y + 14, 27, 5, '#ffffff');
  rect(ctx, x - 12, y + 15, 25, 3, '#05070f');
  rect(ctx, x - 12, y + 15, Math.ceil(25 * f), 3, f < 0.3 ? (blink(t, 2) ? '#ff4d4d' : '#ffffff') : color);
}

function trimParticles(fx: Fx): void {
  if (fx.particles.length > MAX_PARTICLES) fx.particles.splice(0, fx.particles.length - MAX_PARTICLES);
}

function spawnBurst(fx: Fx, x: number, y: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU;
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
  trimParticles(fx);
}

/** Event pickup: a big starburst in the event color with three staggered shockwaves. */
function spawnEventBurst(fx: Fx, x: number, y: number, color: string): void {
  const n = 72;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const sp = (i % 3 === 0 ? 95 : i % 3 === 1 ? 65 : 38) * (0.85 + hash(i, 3) * 0.3);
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
  trimParticles(fx);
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
  const [fullscreen, setFullscreen] = useState(false);
  /** Unlocked era being previewed in fullscreen; null = the current story era. */
  const [preview, setPreview] = useState<number | null>(null);
  const tapsRef = useRef(Number(readLS(LS_TAPS)) || 0);
  const [showHint, setShowHint] = useState(() => tapsRef.current < HINT_TAPS);
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const expandRef = useRef<HTMLButtonElement>(null);
  const resizeRef = useRef<(() => void) | null>(null);
  const fxRef = useRef<Fx>({ particles: [], rings: [], flash: 0, W: 0, H: 0, scale: COMPACT_SCALE });

  const era = dioramaEra(game.state);
  const viewEra = fullscreen && preview !== null ? Math.min(preview, era) : era;
  const perTap = game.tapValue();
  const next = getNextEraInfo(game.state.chapters ?? []);

  // The canvas loop outlives renders, so it reads the current mode from refs.
  const viewEraRef = useRef(viewEra);
  viewEraRef.current = viewEra;
  const fullscreenRef = useRef(fullscreen);
  fullscreenRef.current = fullscreen;

  // Era advance (story-driven): show the "NUOVA ERA SBLOCCATA" banner. The canvas loop adds the flash.
  const prevEraRef = useRef(era);
  const [banner, setBanner] = useState<number | null>(null);
  useEffect(() => {
    const prev = prevEraRef.current;
    prevEraRef.current = era;
    if (era !== prev) setPreview(null);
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
    let cache: SceneCache | null = null;
    let visible = true;

    const resize = () => {
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      if (!w || !h) return;
      const full = fullscreenRef.current;
      const scale = full ? fullscreenScale(w, h) : COMPACT_SCALE;
      const W = Math.max(40, Math.ceil(w / scale));
      const H = Math.max(30, Math.ceil(h / scale));
      if (cache && cache.W === W && cache.H === H && fx.scale === scale) return;
      canvas.width = W;
      canvas.height = H;
      canvas.style.width = `${W * scale}px`;
      canvas.style.height = `${H * scale}px`;
      ctx.imageSmoothingEnabled = false;
      const hud = full ? (w < 700 ? 84 : 56) : COMPACT_HUD;
      cache = buildSceneCache(W, H, Math.ceil(hud / scale));
      Object.assign(fx, { W, H, scale, particles: [], rings: [] });
    };
    resize();
    resizeRef.current = resize;

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(stage);
    if (!ro) window.addEventListener('resize', resize);
    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver((entries) => {
            visible = entries[entries.length - 1].isIntersecting;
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
      if (cache && (visible || fullscreenRef.current)) {
        const t = now / 1000;
        drawScene(ctx, cache, viewEraRef.current, t, s);
        if (eventScheduler.pending) drawEvent(ctx, cache.W, cache.H, eventScheduler.pending, t);
        drawFx(ctx, fx, dt);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      resizeRef.current = null;
      cancelAnimationFrame(raf);
      ro?.disconnect();
      io?.disconnect();
      if (!ro) window.removeEventListener('resize', resize);
    };
  }, [collapsed, game]);

  // Refit the canvas in the same frame the overlay opens or closes.
  useLayoutEffect(() => resizeRef.current?.(), [fullscreen]);

  // Is the compact diorama actually visible between the fixed TopBar and the bottom nav?
  const [inView, setInView] = useState(true);
  useEffect(() => {
    const stage = stageRef.current;
    if (collapsed || fullscreen || !stage || typeof IntersectionObserver === 'undefined') return;
    const topbar = document.querySelector<HTMLElement>('.topbar');
    const nav = document.querySelector<HTMLElement>('.bottom-nav');
    let io: IntersectionObserver | null = null;
    const observe = () => {
      io?.disconnect();
      io = new IntersectionObserver(
        (entries) => setInView(entries[entries.length - 1].intersectionRatio >= IN_VIEW_RATIO),
        {
          rootMargin: `-${topbar?.offsetHeight ?? 0}px 0px -${nav?.offsetHeight ?? 0}px 0px`,
          threshold: [0, IN_VIEW_RATIO, 1],
        }
      );
      io.observe(stage);
    };
    observe();
    const ro = topbar && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(observe) : null;
    if (topbar) ro?.observe(topbar);
    return () => {
      ro?.disconnect();
      io?.disconnect();
    };
  }, [collapsed, fullscreen]);

  const toggleFullscreen = useCallback(
    (open: boolean) => {
      setFullscreen(open);
      setPreview(null);
      game.sfx('click');
    },
    [game]
  );

  // Fullscreen: ESC closes, focus stays inside, and the page behind does not scroll.
  useEffect(() => {
    const root = rootRef.current;
    if (!fullscreen || !root) return;
    stageRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      // A dialog on top (dilemma, story) owns the keyboard. Capture phase: we run before it can close itself.
      if (document.querySelector('.modal-backdrop')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        toggleFullscreen(false);
      } else if (SCROLL_KEYS.includes(e.key)) {
        e.preventDefault();
      } else if (e.key === 'Tab') {
        const items = Array.from(root.querySelectorAll<HTMLElement>('[tabindex="0"], button:not(:disabled)'));
        const i = items.indexOf(document.activeElement as HTMLElement);
        const edge = e.shiftKey ? 0 : items.length - 1;
        if (i >= 0 && i !== edge) return;
        e.preventDefault();
        items[e.shiftKey ? items.length - 1 : 0]?.focus();
      }
    };
    const onWheel = (e: WheelEvent) => e.preventDefault();
    window.addEventListener('keydown', onKey, true);
    root.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      window.removeEventListener('keydown', onKey, true);
      root.removeEventListener('wheel', onWheel);
      expandRef.current?.focus({ preventScroll: true });
    };
  }, [fullscreen, toggleFullscreen]);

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
    spawnPopup(popRef.current, pos.x * fx.scale, pos.y * fx.scale, res?.cash ? `+${formatMoney(res.cash)}` : ev.def.name);
  }, [game]);

  const chooseDilemma = (choice: 'safe' | 'risk') => {
    if (dilemma) game.resolveDilemma(dilemma.id, choice);
    setDilemma(null);
  };

  const tapAt = useCallback(
    (cssX: number, cssY: number) => {
      const fx = fxRef.current;
      const pending = eventScheduler.pending;
      if (pending) {
        const p = eventPos(pending, fx.W, fx.H);
        const reach = Math.max(EVENT_HIT_RADIUS, (EVENT_PLATE + 6) * fx.scale);
        if (Math.hypot(cssX - p.x * fx.scale, cssY - p.y * fx.scale) <= reach) {
          collectEvent();
          return;
        }
      }
      const amount = game.tapDiorama();
      const lx = cssX / fx.scale;
      const ly = cssY / fx.scale;
      spawnBurst(fx, lx, ly, 16);
      fx.rings.push({ x: lx, y: ly, t: 0 });
      fx.flash = Math.min(1, fx.flash + 0.5);
      canvasRef.current?.animate?.(
        [{ filter: 'brightness(1.45) saturate(1.3)' }, { filter: 'brightness(1) saturate(1)' }],
        { duration: 180, easing: 'ease-out' }
      );
      spawnPopup(popRef.current, cssX, cssY, `+${formatMoney(amount)} +${formatNumber(game.tapResearch(), 0)} RP`);
      if (tapsRef.current < HINT_TAPS) {
        tapsRef.current += 1;
        writeLS(LS_TAPS, String(tapsRef.current));
        if (tapsRef.current >= HINT_TAPS) setShowHint(false);
      }
    },
    [game, collectEvent]
  );

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button > 0) return;
    const r = e.currentTarget.getBoundingClientRect();
    tapAt(e.clientX - r.left, e.clientY - r.top);
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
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

  const eraDef = ERAS[viewEra - 1];
  const eraLabel = `ERA ${eraDef.roman} · ${eraDef.short}`;
  // The Prestige gate comes first: the badge is cut with an ellipsis on narrow screens.
  const nextCue = !next
    ? FINAL_ERA_TAGLINE
    : next.minPrestiges > 0
      ? `Prossima Era ${next.era.roman}: ${prestigeGateLabel(next.minPrestiges, game.state.prestiges)} · ${next.chapter.objective} · ${next.chapter.title}`
      : `Prossima Era ${next.era.roman}: ${next.chapter.title} · ${next.condition}`;
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();
  /** Controls inside the stage must not count as taps. */
  const isolate = { onPointerDown: stop, onKeyDown: stop };

  // The store re-renders this component about 10 times per second, which keeps the countdowns live.
  const now = Date.now();
  const boosts = liveBoosts(game.state.activeBoosts, now);
  const waiting = eventScheduler.pending;
  const eventStyle = waiting ? ({ '--ev': waiting.def.color } as CSSProperties) : undefined;
  const eventAria = waiting ? `Evento pronto: ${waiting.def.name}. Tocca per raccoglierlo` : undefined;
  const eventCountdown = waiting ? `TOCCA! (${Math.max(1, Math.ceil(waiting.left))}s)` : '';

  const boostPills = boosts.length > 0 && (
    <div className="dio-boosts" aria-label="Boost attivi">
      {boosts.map((b) => (
        <span key={b.id} className={`dio-boost ${b.kind}`} title={b.label}>
          {BOOST_META[b.kind].icon} ×{b.multiplier} {BOOST_META[b.kind].name.toUpperCase()} ·{' '}
          {Math.ceil((b.endsAt - now) / 1000)}s
        </span>
      ))}
    </div>
  );

  const extras = (
    <>
      {!fullscreen && boostPills}
      {waiting && !fullscreen && (collapsed || !inView) && (
        <button type="button" className="dio-event-pill" style={eventStyle} onClick={collectEvent} aria-label={eventAria}>
          <span>☄️ EVENTO ATTIVO:</span>
          <span className="dio-event-name">{waiting.def.name.toUpperCase()}</span>
          <span>· {eventCountdown}</span>
        </button>
      )}
      {dilemma && <DilemmaModal game={game} event={dilemma} onChoose={chooseDilemma} />}
    </>
  );

  if (collapsed) {
    return (
      <>
        <button type="button" className="arcade-btn ghost dio-show" onClick={() => setCollapsedPersist(false)}>
          ▼ MOSTRA DIORAMA · {eraLabel}
        </button>
        {extras}
      </>
    );
  }

  const eventBanner = waiting && (
    <button
      type="button"
      className="dio-event-banner"
      style={eventStyle}
      {...isolate}
      onClick={collectEvent}
      aria-label={eventAria}
    >
      <span>⚡ EVENTO:</span>
      <span className="dio-event-name">{waiting.def.name.toUpperCase()}</span>
      <span>· {eventCountdown}</span>
    </button>
  );

  const compactHud = (
    <>
      {onOpenStory ? (
        <button
          type="button"
          className="dio-badge dio-era dio-era-btn"
          style={{ color: eraDef.color }}
          {...isolate}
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
      <div className={`dio-badge dio-next ${next ? '' : 'final'}`} title={nextCue}>
        {nextCue}
      </div>
      <div className="dio-controls">
        <button
          ref={expandRef}
          type="button"
          className="dio-ctl expand"
          {...isolate}
          onClick={() => toggleFullscreen(true)}
          aria-label="Espandi il diorama a schermo intero"
        >
          ⛶ ESPANDI
        </button>
        <button type="button" className="dio-ctl" {...isolate} onClick={() => setCollapsedPersist(true)}>
          ▲ NASCONDI
        </button>
      </div>
      {eventBanner || <div className="dio-badge dio-tap">+{formatMoney(perTap)}/tap</div>}
    </>
  );

  const fullscreenHud = (
    <>
      <div className="dio-fs-bar top">
        <div className="dio-fs-chip dio-fs-era" style={{ color: eraDef.color }}>
          {eraLabel}
          {viewEra !== era && <span className="dio-fs-preview"> · ANTEPRIMA</span>}
        </div>
        <div className="dio-fs-chip dio-fs-cash">
          <span className="amber">{formatMoney(game.state.cash)}</span>
          <span className="green">{formatMoney(game.stats.totalPerSec)}/sec</span>
        </div>
        <button type="button" className="dio-ctl close" {...isolate} onClick={() => toggleFullscreen(false)}>
          ✕ CHIUDI
        </button>
      </div>
      <div className="dio-fs-bottom">
        {eventBanner}
        <div className="dio-fs-bar">
          <div className="dio-fs-chip green">+{formatMoney(perTap)}/tap</div>
          {boostPills}
          {era >= 2 && (
            <div className="dio-fs-eras" role="group" aria-label="Anteprima delle Ere sbloccate">
              <button
                type="button"
                className="dio-ctl"
                {...isolate}
                disabled={viewEra <= 1}
                onClick={() => setPreview(viewEra - 1)}
                aria-label="Era precedente"
              >
                ◀
              </button>
              <span className="dio-fs-chip" style={{ color: eraDef.color }}>
                Era {eraDef.roman}
              </span>
              <button
                type="button"
                className="dio-ctl"
                {...isolate}
                disabled={viewEra >= era}
                onClick={() => setPreview(viewEra + 1 >= era ? null : viewEra + 1)}
                aria-label="Era successiva"
              >
                ▶
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );

  return (
    <>
      {/* The slot keeps its height while the diorama is fixed, so the page behind does not jump. */}
      <div className="dio-slot">
        <div
          ref={rootRef}
          className={`diorama ${fullscreen ? 'fullscreen' : 'pixel-box'}`}
          {...(fullscreen ? { role: 'dialog', 'aria-modal': true, 'aria-label': 'Diorama a schermo intero' } : {})}
        >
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
            {fullscreen ? fullscreenHud : compactHud}
            {banner !== null && (
              <div key={banner} className="dio-era-banner" role="status">
                <span className="dio-era-banner-kicker">NUOVA ERA SBLOCCATA · ERA {ERAS[banner - 1].roman}</span>
                <span className="dio-era-banner-name">{ERAS[banner - 1].name}</span>
              </div>
            )}
            {showHint && !waiting && <div className="dio-hint">▶ TAP PER GUADAGNARE ◀</div>}
            <div ref={popRef} className="dio-pops" aria-hidden="true" />
          </div>
        </div>
      </div>
      {extras}
    </>
  );
}
