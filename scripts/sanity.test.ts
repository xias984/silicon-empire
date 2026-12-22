// Quick engine sanity checks (bundled with esbuild and run in node).
import { bulkCost, maxAffordable, angelsFromEarnings, claimableAngels, nextAngelProgress } from '../src/engine/math';
import { formatMoney, formatNumber } from '../src/engine/format';
import { ANGEL_UPGRADES, CASH_UPGRADE_MAP, CASH_UPGRADES } from '../src/data/upgrades';
import { ERAS, getEraForChapter, getEraFromStory, getNextEraInfo } from '../src/data/eras';
import { CHAPTERS } from '../src/data/story';
import { countAffordableTech, TECH_BRANCHES, TECH_NODE_MAP, TECH_NODES, TECH_ROOT_ID, techNodeState } from '../src/data/techTree';

import { DIORAMA_EVENTS } from '../src/data/dioramaEvents';
import { MANAGERS } from '../src/data/managers';
import {
  createMission,
  createMissions,
  missionCash,
  missionDone,
  missionRewardLabel,
  missionTitle,
} from '../src/data/missions';
import { EVENT_LIFETIME, EventScheduler, FIRST_SPAWN, NEXT_SPAWN } from '../src/engine/eventScheduler';
import { createInitialState, sanitizeState } from '../src/engine/state';
import { boostMultiplier, computeStats, eventCash, tapValue } from '../src/engine/stats';
import { GameStore } from '../src/engine/store';
import type { ActiveBoost, BoostKind, Mission, MissionReward, MissionType } from '../src/engine/types';
import { buildSceneCache, drawScene } from '../src/diorama/scenes';
import { EVENT_SPRITE_SIZE, EVENT_SPRITES } from '../src/sprites/eventSprites';

let fail = 0;
const ok = (cond: boolean, msg: string) => {
  if (!cond) {
    fail++;
    console.error('FAIL:', msg);
  } else console.log('ok  ', msg);
};

ok(bulkCost(4, 1.07, 1, 1) === 4 * 1.07, 'bulkCost single');
ok(Math.abs(bulkCost(4, 1.07, 0, 10) - [...Array(10)].reduce((a, _, i) => a + 4 * 1.07 ** i, 0)) < 1e-9, 'bulkCost series = sum');
ok(bulkCost(4, 1.07, 0, 0) === 0, 'bulkCost n=0');
ok(maxAffordable(4, 1.07, 0, 0) === 0, 'max with 0 cash');
ok(maxAffordable(4, 1.07, 0, NaN) === 0, 'max with NaN cash');
ok(maxAffordable(4, 1.07, 0, 3.99) === 0, 'max below first cost');
const n = maxAffordable(4, 1.07, 5, 1000);
ok(bulkCost(4, 1.07, 5, n) <= 1000 && bulkCost(4, 1.07, 5, n + 1) > 1000, `max exact (n=${n})`);
const big = maxAffordable(4, 1.07, 0, Number.MAX_VALUE);
ok(big > 0 && big <= 100000 && bulkCost(4, 1.07, 0, big) <= Number.MAX_VALUE, `max huge cash bounded (n=${big})`);
ok(maxAffordable(4, 1.07, 0, Infinity) === big, 'max Infinity cash treated as MAX_VALUE');
ok(angelsFromEarnings(1e9) === 150, 'angels at 1B = 150');
ok(angelsFromEarnings(1e8) === 47, 'angels at 100M = 47');
ok(angelsFromEarnings(0) === 0 && angelsFromEarnings(NaN) === 0 && angelsFromEarnings(-5) === 0, 'angels guards');
ok(claimableAngels(1e9, 100) === 50 && claimableAngels(1e9, 500) === 0, 'claimable');
const p = nextAngelProgress(1e9);
ok(p.progress >= 0 && p.progress <= 1 && p.needed > 0, 'next angel progress');
ok(formatMoney(1234) === '$1.23 K', `format K (${formatMoney(1234)})`);
ok(formatMoney(999999) === '$1.00 M', `format rounding (${formatMoney(999999)})`);
ok(formatNumber(1e15) === '1.00 Qa', 'format Qa');
ok(formatNumber(1e18) === '1.00 Qi', 'format Qi');
ok(formatNumber(1e48) === '1.00 Qid', 'format Qid');
ok(formatNumber(NaN) === '0' && formatNumber(Infinity) === '∞', 'format guards');
ok(formatMoney(4.5) === '$4.50' && formatMoney(0) === '$0', 'format small');
// ---------- Tech Tree ----------
{
  const nodes = TECH_NODES.filter((n) => n.id !== TECH_ROOT_ID);
  ok(nodes.length >= 20 && nodes.length <= 24, `tech tree has 20-24 nodes (${nodes.length})`);
  ok(new Set(TECH_NODES.map((n) => n.id)).size === TECH_NODES.length, 'tech node ids unique');
  ok(nodes.every((n) => CASH_UPGRADE_MAP.has(n.id)), 'every tech node maps to a real cash upgrade');
  ok(TECH_NODES.every((n) => !n.parent || TECH_NODE_MAP.has(n.parent)), 'every tech parent exists');
  ok(
    TECH_BRANCHES.every((b) => {
      const c = nodes.filter((n) => n.branch === b.id).length;
      return c >= 5 && c <= 6;
    }),
    'each branch has 5-6 nodes'
  );
  ok(
    nodes.every((n) => n.parent === TECH_ROOT_ID || CASH_UPGRADE_MAP.get(n.id)!.cost > CASH_UPGRADE_MAP.get(n.parent!)!.cost),
    'tech children cost more than parents'
  );
  const root = TECH_NODE_MAP.get(TECH_ROOT_ID)!;
  const first = TECH_NODE_MAP.get('c_script_0')!;
  const second = TECH_NODE_MAP.get('c_app_0')!;
  ok(techNodeState(root, [], 0) === 'unlocked', 'root always unlocked');
  ok(techNodeState(first, [], 0) === 'available' && techNodeState(first, [], 1e9) === 'affordable', 'first node available/affordable');
  ok(techNodeState(second, [], 1e30) === 'locked', 'child locked until parent bought');
  // Legacy save: upgrades bought from the plain list (even out of tree order) show as unlocked.
  ok(techNodeState(second, ['c_app_0'], 0) === 'unlocked', 'legacy save upgrade shows unlocked');
  ok(countAffordableTech([], 0) === 0 && countAffordableTech([], 1e5) === 1, 'affordable tech count');
}

// ---------- Eras <-> Story ----------
{
  ok(ERAS.length === 6 && ERAS.every((e, i) => e.id === i + 1), 'exactly 6 eras with ids 1..6');
  const mapped = ERAS.flatMap((e) => e.chapters);
  ok(mapped.length === CHAPTERS.length && new Set(mapped).size === CHAPTERS.length, 'every chapter mapped to exactly one era');
  ok(CHAPTERS.every((c) => mapped.includes(c.id)), 'all 11 story chapters covered by eras');
  ok(CHAPTERS.length === 11, `story has 11 chapters (${CHAPTERS.length})`);
  ok(ERAS.every((e) => e.chapters[0] === e.unlockChapter), 'each era opens with its first chapter');
  ok(ERAS.every((e, i) => i === 0 || e.unlockChapter > ERAS[i - 1].unlockChapter), 'era unlock chapters strictly increasing');
  ok(ERAS.every((e) => e.subtitle.length > 0 && e.visual.length > 0 && e.name.length > 0), 'eras have name, subtitle and visual');
  // Expected chapter -> era mapping.
  const expected: Record<number, number> = { 0: 1, 1: 2, 2: 2, 3: 3, 4: 3, 5: 4, 6: 4, 7: 5, 8: 6, 9: 6, 10: 6 };
  ok(CHAPTERS.every((c) => getEraForChapter(c.id).id === expected[c.id]), 'getEraForChapter matches mapping for all 11 chapters');
  ok(getEraForChapter(999).id === 1, 'unknown chapter falls back to Era I');
  // Story progression: unlocking chapters in order (as the store does) yields the right era at every step.
  ok(getEraFromStory([]) === 1, 'empty story (fresh/legacy save) = Era I');
  for (let k = 0; k < CHAPTERS.length; k++) {
    const unlocked = CHAPTERS.slice(0, k + 1).map((c) => c.id);
    const era = getEraFromStory(unlocked);
    ok(era === expected[k], `after chapter ${k} -> Era ${era} (expected ${expected[k]})`);
    const next = getNextEraInfo(unlocked);
    if (era === 6) ok(next === null, `chapter ${k}: no next era at Era VI`);
    else
      ok(
        !!next && next.era.id === era + 1 && next.chapter.id === next.era.unlockChapter && next.condition === next.chapter.objective,
        `chapter ${k}: next era ${era + 1} via Cap. ${next?.chapter.id}`
      );
  }
  // Each era is reached exactly when its unlock chapter is unlocked (not before).
  for (const e of ERAS) {
    const before = CHAPTERS.filter((c) => c.id < e.unlockChapter).map((c) => c.id);
    ok(getEraFromStory([...before, e.unlockChapter]) === e.id, `Era ${e.roman} reached at chapter ${e.unlockChapter}`);
    if (e.id > 1) ok(getEraFromStory(before) === e.id - 1, `Era ${e.roman} not reached before chapter ${e.unlockChapter}`);
  }
  // Era is story-only: no businesses/earnings involved; unordered input still works.
  ok(getEraFromStory([8, 0, 3]) === 6 && getEraFromStory([2, 0]) === 1, 'era from unordered chapters uses unlock chapters only');
  ok(getNextEraInfo([0])!.chapter.id === 1 && getNextEraInfo([0, 1, 2, 3, 4, 5, 6])!.chapter.id === 7, 'next era unlocking chapter');
  ok(TECH_BRANCHES.every((b) => b.era >= 1 && b.era <= 6), 'tech branches tagged with a valid era');
}

// ---------- Diorama events & boosts ----------
{
  const near = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
  const boost = (kind: BoostKind, multiplier: number, endsAt: number, id: string = kind): ActiveBoost => ({
    id,
    label: id,
    kind,
    multiplier,
    endsAt,
  });
  const fresh = () => {
    const g = new GameStore();
    g.state = createInitialState();
    g.state.settings.sound = false;
    g.notify();
    return g;
  };
  /** Store with one managed business, so cash/sec is above zero. */
  const managed = () => {
    const g = fresh();
    g.state.businesses[0].owned = 1000;
    g.state.businesses[0].manager = true;
    g.notify();
    return g;
  };
  const now = Date.now();

  // Catalogue
  ok(DIORAMA_EVENTS.length === 8 && new Set(DIORAMA_EVENTS.map((e) => e.id)).size === 8, '8 unique diorama events');
  ok(DIORAMA_EVENTS.filter((e) => e.type === 'instant').length === 4, '4 instant events and 4 dilemmas');
  ok(new Set(DIORAMA_EVENTS.map((e) => e.color)).size === 8, 'each event has its own color');
  ok(
    DIORAMA_EVENTS.every((e) => {
      const sp = EVENT_SPRITES[e.id];
      return (
        !!sp &&
        sp.rows.length === EVENT_SPRITE_SIZE &&
        sp.rows.every((r) => r.length === EVENT_SPRITE_SIZE && [...r].every((ch) => ch === '.' || !!sp.palette[ch]))
      );
    }),
    'each event has a well-formed sprite'
  );

  // Multipliers
  {
    const g = managed();
    const base = computeStats(g.state, now);
    g.state.activeBoosts = [boost('profit', 3, now + 1000)];
    const p3 = computeStats(g.state, now);
    ok(near(p3.biz[0].profit, base.biz[0].profit * 3) && near(p3.biz[0].cycle, base.biz[0].cycle), 'profit boost x3: profit only');
    ok(near(p3.totalPerSec, base.totalPerSec * 3) && p3.globalMult === base.globalMult, 'profit boost x3: cash/sec, permanent mult untouched');
    g.state.activeBoosts = [boost('speed', 2, now + 1000)];
    const s2 = computeStats(g.state, now);
    ok(near(s2.biz[0].cycle, base.biz[0].cycle / 2) && near(s2.totalPerSec, base.totalPerSec * 2), 'speed boost x2 halves the cycle');
    g.state.activeBoosts = [boost('profit', 3, now + 1000, 'a'), boost('profit', 5, now + 1000, 'b'), boost('speed', 2, now + 1000)];
    ok(near(computeStats(g.state, now).totalPerSec, base.totalPerSec * 30), 'different boosts multiply together');
    ok(near(computeStats(g.state, now + 1000).totalPerSec, base.totalPerSec), 'expired boosts are ignored even before pruning');

    g.state.activeBoosts = [];
    g.notify();
    const tap = g.tapValue();
    g.state.activeBoosts = [boost('tap', 5, Date.now() + 60_000)];
    g.notify();
    const before = g.state.cash;
    const earned = g.tapDiorama();
    ok(near(tap, tapValue(base)) && near(earned, tap * 5) && near(g.state.cash - before, tap * 5), 'tap boost x5 pays x5 per tap');
    ok(near(g.stats.totalPerSec, base.totalPerSec), 'tap boost leaves production alone');
  }

  // Expiry in the game loop
  {
    const g = managed();
    g.state.activeBoosts = [boost('profit', 3, now + 500, 'short'), boost('speed', 2, now + 5000, 'long')];
    g.tick(0.016, now);
    ok(g.state.activeBoosts.length === 2, 'tick keeps running boosts');
    g.tick(0.016, now + 500);
    ok(g.state.activeBoosts.length === 1 && g.state.activeBoosts[0].id === 'long', 'tick prunes only the expired boost');
    g.tick(0.016, now + 5000);
    ok(
      g.state.activeBoosts.length === 0 && near(g.stats.totalPerSec, computeStats(g.state).totalPerSec),
      'tick prunes the last boost and refreshes stats'
    );
  }
  {
    // Browser tab hidden for an hour with 10s of x5 left: 10s boosted, the rest at the normal rate.
    const g = managed();
    const rate = computeStats(g.state, now).totalPerSec;
    g.state.activeBoosts = [boost('profit', 5, now + 10_000)];
    g.notify();
    g.tick(3600, now + 3_600_000);
    const expected = rate * (10 * 5 + 3590);
    ok(Math.abs(g.state.cash - expected) / expected < 0.01, 'a long hidden frame is boosted only until expiry');
  }

  // Event resolution
  {
    const has = (g: GameStore, kind: BoostKind, mul: number, sec: number) =>
      g.state.activeBoosts.some((b) => b.kind === kind && b.multiplier === mul && b.endsAt === now + sec * 1000);
    const cps = computeStats(managed().state, now).totalPerSec;

    const early = fresh();
    const mult = computeStats(early.state, now).globalMult;
    ok(near(early.resolveInstantEvent('data_rain', now)!.cash, 50 * mult), 'Pioggia di Dati pays 50 x globalMult early on');
    ok(near(early.resolveDilemma('vc_pitch', 'safe', Math.random, now)!.cash, 37.5 * mult), 'dilemma cash has the same early-game floor');
    const rich = managed();
    const r = rich.resolveInstantEvent('data_rain', now)!;
    ok(near(r.cash, 20 * cps) && near(rich.state.cash, 20 * cps), 'Pioggia di Dati pays 20 x cash/sec later');
    ok(near(eventCash(computeStats(rich.state, now), 15), 15 * cps), 'event cash is proportional to cash/sec');

    const instant: [string, BoostKind, number, number][] = [
      ['viral_post', 'profit', 3, 30],
      ['overclock', 'speed', 2, 30],
      ['key_frenzy', 'tap', 5, 20],
    ];
    for (const [id, kind, mul, sec] of instant) {
      const g = managed();
      g.resolveInstantEvent(id, now);
      ok(g.state.activeBoosts.length === 1 && has(g, kind, mul, sec) && g.state.cash === 0, `${id}: x${mul} ${kind} for ${sec}s`);
    }
    const again = managed();
    again.resolveInstantEvent('viral_post', now - 5000);
    again.resolveInstantEvent('viral_post', now);
    ok(again.state.activeBoosts.length === 1 && has(again, 'profit', 3, 30), 'same event refreshes its boost, no stacking');
    ok(managed().resolveInstantEvent('vc_pitch') === null && managed().resolveInstantEvent('nope') === null, 'instant resolver rejects other ids');
    ok(managed().resolveDilemma('data_rain', 'safe') === null, 'dilemma resolver rejects instant events');

    // [id, chance, safe, success, failure]; a number is cash in seconds of production, an array is boosts.
    type Pay = number | [BoostKind, number, number][];
    const dilemmas: [string, number, Pay, Pay, Pay][] = [
      ['vc_pitch', 0.6, 15, [['profit', 5, 45]], 5],
      ['critical_bug', 0.65, [['speed', 1.5, 25]], [['speed', 3, 45]], 0],
      ['partnership', 0.6, 18, [['profit', 4, 40]], 4],
      ['silicon_meteor', 0.65, [['tap', 3, 30]], [['profit', 4, 30], ['speed', 2, 30]], 6],
    ];
    const paid = (g: GameStore, cash: number, pay: Pay) =>
      typeof pay === 'number'
        ? near(cash, pay * cps) && near(g.state.cash, cash) && g.state.activeBoosts.length === 0
        : cash === 0 && g.state.activeBoosts.length === pay.length && pay.every(([k, m, sec]) => has(g, k, m, sec));
    for (const [id, chance, safe, win, lose] of dilemmas) {
      const a = managed();
      const ra = a.resolveDilemma(id, 'safe', () => 0.999, now)!;
      ok(ra.success && paid(a, ra.cash, safe), `${id}: safe choice never fails`);
      const b = managed();
      const rb = b.resolveDilemma(id, 'risk', () => chance - 0.001, now)!;
      ok(rb.success && paid(b, rb.cash, win), `${id}: risk success just below ${chance}`);
      const c = managed();
      const toasts: string[] = [];
      c.events.on((e) => {
        if (e.type === 'toast') toasts.push(e.text);
      });
      const rc = c.resolveDilemma(id, 'risk', () => chance, now)!;
      ok(!rc.success && paid(c, rc.cash, lose) && toasts.length === 1 && toasts[0].length > 0, `${id}: risk failure at ${chance}, with a toast`);
    }
  }

  // Saves
  {
    const old = JSON.parse(JSON.stringify(createInitialState())) as Record<string, unknown>;
    old.cash = 123;
    delete old.activeBoosts;
    const s = sanitizeState(old);
    ok(s.cash === 123 && Array.isArray(s.activeBoosts) && s.activeBoosts.length === 0, 'old save without activeBoosts loads with []');
    ok(boostMultiplier(undefined, 'profit') === 1, 'boost multiplier tolerates a missing activeBoosts');
    const t = Date.now();
    const good = boost('profit', 3, t + 20_000);
    const loaded = sanitizeState({
      ...old,
      activeBoosts: [
        good,
        boost('tap', 5, t - 1),
        boost('speed', 2, t + 9e9),
        { ...good, id: 'x', kind: 'magic' },
        { ...good, id: 'y', multiplier: 1e9 },
        null,
      ],
    });
    ok(loaded.activeBoosts.length === 1 && loaded.activeBoosts[0].endsAt === good.endsAt, 'save keeps running boosts, drops expired and invalid ones');
    ok(sanitizeState({ ...old, activeBoosts: 'junk' }).activeBoosts.length === 0, 'corrupt activeBoosts falls back to []');
  }

  // Spawn timing
  for (const roll of [0, 0.999]) {
    const sch = new EventScheduler(() => roll);
    const spawns: number[] = [];
    let last: unknown = null;
    for (let t = 0.25; t <= 400; t += 0.25) {
      sch.tick(0.25);
      if (sch.pending && sch.pending !== last) {
        spawns.push(t);
        last = sch.pending;
      }
    }
    const gaps = spawns.slice(1).map((t, i) => t - spawns[i]);
    ok(spawns[0] >= 10 && spawns[0] <= 15.25, `first event after 10-15s (${spawns[0]}s)`);
    ok(gaps.length > 0 && gaps.every((x) => x >= 50 && x <= 80.25), `next events every 50-80s (${gaps.join(', ')})`);
  }
  {
    ok(EVENT_LIFETIME === 25 && NEXT_SPAWN[0] > EVENT_LIFETIME, 'events last 25s and can never overlap');
    const sch = new EventScheduler(() => 0);
    sch.tick(FIRST_SPAWN[0]);
    ok(!!sch.pending, 'event is waiting');
    sch.tick(EVENT_LIFETIME - 0.1);
    ok(!!sch.pending, 'event still waiting just before 25s');
    sch.tick(0.2);
    ok(sch.pending === null, 'event disappears after 25s');
    sch.tick(NEXT_SPAWN[0]);
    ok(!!sch.take() && sch.take() === null, 'an event can only be collected once');
  }
}

// ---------- Diorama scenes ----------
{
  // Recording 2D context: collects colors and flags non-finite coordinates or invalid alpha.
  const colors = new Set<string>();
  let bad = 0;
  let calls = 0;
  const check = (...v: number[]) => {
    calls++;
    if (!v.every(Number.isFinite)) bad++;
  };
  const makeCtx = () => {
    let alpha = 1;
    return {
      set fillStyle(c: unknown) {
        if (typeof c === 'string') colors.add(c);
      },
      get globalAlpha() {
        return alpha;
      },
      set globalAlpha(a: number) {
        if (!(a >= 0 && a <= 1)) bad++;
        alpha = a;
      },
      fillRect: check,
      rect: check,
      drawImage: (_: unknown, x: number, y: number) => check(x, y),
      createRadialGradient: (...v: number[]) => {
        check(...v);
        return { addColorStop: () => undefined };
      },
      save: () => undefined,
      restore: () => undefined,
      beginPath: () => undefined,
      clip: () => undefined,
    };
  };
  const g = globalThis as unknown as { document?: unknown };
  const realDocument = g.document;
  g.document = { createElement: () => ({ width: 0, height: 0, getContext: makeCtx }) };

  const rich = createInitialState();
  rich.businesses.forEach((b) => (b.owned = 500));
  // compact phone/desktop, fullscreen phone portrait/landscape, fullscreen desktop, tiny
  const sizes = [[107, 68], [356, 84], [130, 282], [211, 98], [213, 120], [40, 30]];
  const palettes: Set<string>[] = [];
  for (const e of ERAS) {
    colors.clear();
    bad = 0;
    calls = 0;
    let alphaOk = true;
    for (const [W, H] of sizes) {
      const cache = buildSceneCache(W, H, 16);
      for (const s of [createInitialState(), rich])
        for (const t of [0, 1.37, 12345.6]) {
          const ctx = makeCtx();
          drawScene(ctx as unknown as CanvasRenderingContext2D, cache, e.id, t, s);
          alphaOk &&= ctx.globalAlpha === 1;
        }
    }
    ok(calls > 0 && bad === 0 && alphaOk, `Era ${e.roman} scene draws at every size with valid coordinates and alpha`);
    palettes.push(new Set(colors));
  }
  g.document = realDocument;
  let worst = 0;
  palettes.forEach((a, i) =>
    palettes.slice(i + 1).forEach((b) => {
      const shared = [...a].filter((c) => b.has(c)).length;
      worst = Math.max(worst, shared / Math.min(a.size, b.size));
    })
  );
  ok(worst < 0.5, `era scenes have distinct palettes (max overlap ${Math.round(worst * 100)}%)`);
}

// ---------- Missioni Lampo ----------
{
  const near = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
  /** Deterministic RNG (mulberry32). */
  const seeded = (seed: number) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const mission = (type: MissionType, target: number, reward: MissionReward = 'cash', extra: Partial<Mission> = {}): Mission => ({
    id: `t-${type}`,
    type,
    target,
    progress: 0,
    reward,
    ...extra,
  });
  /** Store with `m` in slot 0 and an unrelated mission in slot 1. */
  const withMission = (m: Mission, other: Mission = mission(m.type === 'claim_event' ? 'diorama_taps' : 'claim_event', 20)) => {
    const g = new GameStore();
    g.state = createInitialState();
    g.state.settings.sound = false;
    g.rng = seeded(7);
    g.state.missions = { slots: [m, other], completedCount: 0 };
    g.notify();
    return g;
  };
  /** Late game: everything owned, one manager left to hire. */
  const rich = () => {
    const s = createInitialState();
    s.businesses.forEach((b, i) => {
      b.owned = 60;
      b.manager = i < 9;
    });
    s.cash = 1e15;
    return s;
  };

  // Generation
  {
    const seen = new Set<MissionType>();
    let unique = true;
    let valid = true;
    for (const base of [createInitialState(), rich()]) {
      const cps = computeStats(base).totalPerSec;
      for (let seed = 0; seed < 400; seed++) {
        const { slots } = createMissions(base, seeded(seed));
        unique &&= slots.length === 2 && slots[0].type !== slots[1].type && slots[0].id !== slots[1].id;
        unique &&= slots[0].reward === 'cash' || slots[0].reward !== slots[1].reward;
        for (const m of slots) {
          seen.add(m.type);
          valid &&= !missionDone(m) && missionTitle(m).length > 0;
          if (m.type === 'buy_business') {
            const { owned } = base.businesses[m.bizId!];
            valid &&= m.target > owned && m.progress === owned && m.target % 5 === 0;
          }
          if (m.type === 'diorama_taps') valid &&= m.target >= 15 && m.target <= 25 && Number.isInteger(m.target);
          // Targets are rounded to two significant digits, hence the 5% tolerance.
          if (m.type === 'earn_cash') valid &&= cps === 0 ? m.target === 100 : m.target >= cps * 28.5 && m.target <= cps * 52.5;
        }
      }
    }
    ok(unique, 'missions: always 2 slots with different types and boosts');
    ok(valid, 'missions: targets are ahead of the current state and in range');
    ok(seen.size === 6, `missions: all 6 types are generated (${[...seen].join(', ')})`);

    const full = rich();
    full.businesses[9].manager = true;
    full.cashUpgrades = CASH_UPGRADES.map((u) => u.id);
    full.angelUpgrades = ANGEL_UPGRADES.map((u) => u.id);
    const types = new Set(Array.from({ length: 400 }, (_, i) => createMissions(full, seeded(i)).slots.map((m) => m.type)).flat());
    ok(!types.has('hire_manager') && !types.has('buy_upgrade'), 'missions: no manager/upgrade missions when none are left');
    ok(
      [0, 0.5, 0.999999, 1].every((r) => createMissions(createInitialState(), () => r).slots.every((m) => !!m.type && !!m.reward)),
      'missions: extreme rng rolls are safe'
    );
    const boosted = rich();
    boosted.activeBoosts = [{ id: 'x', label: 'x', kind: 'profit', multiplier: 5, endsAt: Date.now() + 60_000 }];
    ok(
      Array.from({ length: 50 }, (_, i) => i).every(
        (i) => JSON.stringify(createMissions(boosted, seeded(i)).slots.map((m) => m.target)) ===
          JSON.stringify(createMissions(rich(), seeded(i)).slots.map((m) => m.target))
      ),
      'missions: running boosts do not inflate targets'
    );
    ok(missionTitle(mission('buy_business', 25, 'cash', { bizId: 1 })) === 'Porta App Mobile Indie a 25', 'missions: business title');
    ok(missionTitle(mission('earn_cash', 100)) === 'Incassa $100', 'missions: cash title');
  }

  // Progress per type
  {
    const at = (g: GameStore) => g.missions.slots[0].progress;

    const taps = withMission(mission('diorama_taps', 15));
    for (let i = 0; i < 14; i++) taps.tapDiorama();
    ok(at(taps) === 14 && !missionDone(taps.missions.slots[0]), 'taps: 14/15');
    taps.tapDiorama();
    taps.tapDiorama();
    ok(at(taps) === 15 && missionDone(taps.missions.slots[0]), 'taps: complete and capped at the target');

    const buy = withMission(mission('buy_business', 5, 'cash', { bizId: 0, progress: 1 }));
    buy.state.cash = 1e6;
    buy.buyBusiness(1);
    ok(at(buy) === 1, 'buy business: other businesses do not count');
    buy.buyBusiness(0);
    ok(at(buy) === 2, 'buy business: progress follows units owned');
    buy.setBuyMode(10);
    buy.buyBusiness(0);
    ok(at(buy) === 5, 'buy business: bulk buy completes and caps');

    const up = withMission(mission('buy_upgrade', 1));
    up.buyCashUpgrade(CASH_UPGRADES[0].id);
    ok(at(up) === 0, 'upgrade: a failed purchase does not count');
    up.state.cash = CASH_UPGRADES[0].cost;
    up.buyCashUpgrade(CASH_UPGRADES[0].id);
    ok(at(up) === 1, 'upgrade: cash upgrade counts');
    const angel = withMission(mission('buy_upgrade', 1));
    angel.state.angels = ANGEL_UPGRADES[0].cost;
    angel.buyAngelUpgrade(ANGEL_UPGRADES[0].id);
    ok(at(angel) === 1, 'upgrade: angel upgrade counts');

    const hire = withMission(mission('hire_manager', 1));
    hire.hireManager(0);
    ok(at(hire) === 0, 'manager: a failed hire does not count');
    hire.state.cash = MANAGERS[0].cost;
    hire.hireManager(0);
    ok(at(hire) === 1, 'manager: hire counts');

    const instant = withMission(mission('claim_event', 1));
    instant.resolveInstantEvent('nope');
    ok(at(instant) === 0, 'event: unknown event does not count');
    instant.resolveInstantEvent('overclock');
    ok(at(instant) === 1, 'event: instant event counts');
    const dilemma = withMission(mission('claim_event', 1));
    dilemma.resolveDilemma('critical_bug', 'risk', () => 0.999);
    ok(at(dilemma) === 1, 'event: dilemma counts even when the risk fails');

    const cash = withMission(mission('earn_cash', 1e9));
    cash.state.businesses[0].owned = 10;
    cash.state.businesses[0].manager = true;
    cash.notify();
    cash.tick(10);
    ok(at(cash) > 0 && near(at(cash), cash.state.cash), 'cash: production in tick counts');
    const before = at(cash);
    const tap = cash.tapDiorama();
    ok(near(at(cash), before + tap), 'cash: taps count too');
    cash.buyBusiness(0);
    ok(near(at(cash), before + tap), 'cash: spending does not undo progress');
  }

  // Claiming and refill
  {
    const g = withMission(mission('diorama_taps', 15, 'cash', { progress: 14 }), mission('earn_cash', 1e9));
    ok(g.claimMission('t-diorama_taps') === null && g.claimMission('nope') === null, 'claim: rejects unfinished and unknown missions');
    ok(g.missions.completedCount === 0 && g.state.cash === 0, 'claim: a rejected claim changes nothing');
    g.tapDiorama();
    const toasts: string[] = [];
    g.events.on((e) => {
      if (e.type === 'toast') toasts.push(e.text);
    });
    const cash = g.state.cash;
    const earned = g.missions.slots[1].progress;
    const expected = missionCash(g.stats);
    const label = missionRewardLabel('cash', g.stats);
    const res = g.claimMission('t-diorama_taps');
    ok(!!res && near(res.cash, expected) && near(g.state.cash, cash + expected), 'claim: cash reward is paid');
    ok(near(expected, 100 * g.stats.globalMult), 'claim: cash floor is 100 x globalMult');
    ok(toasts.length === 1 && toasts[0].includes(label), `claim: toast shows the reward on the pill (${toasts[0]})`);
    ok(g.missions.completedCount === 1, 'claim: completed counter goes up');
    ok(g.missions.slots[1].progress === earned, 'claim: the reward does not advance the cash mission');
    const [a, b] = g.missions.slots;
    ok(g.missions.slots.length === 2 && b.id === 't-earn_cash' && !missionDone(a), 'claim: only the claimed slot is refilled');
    ok(a.type !== b.type && a.type !== 'diorama_taps', 'claim: the new mission differs from the other slot and the last one');
    ok(g.claimMission('t-diorama_taps') === null && g.missions.completedCount === 1, 'claim: a double click pays once');

    const late = computeStats(rich());
    ok(near(missionCash(late), 25 * late.totalPerSec), 'claim: cash reward is 25 x cash/sec later');

    const now = Date.now();
    const boosts = [
      ['speed', 60, '⚡ ×2 VEL 60s'],
      ['profit', 45, '⚡ ×2 PROF 45s'],
    ] as const;
    for (const [reward, sec, pill] of boosts) {
      const s = withMission(mission('claim_event', 1, reward, { progress: 1 }));
      const r = s.claimMission('t-claim_event', now);
      const active = s.state.activeBoosts;
      ok(r?.cash === 0 && s.state.cash === 0, `claim: x2 ${reward} pays no cash`);
      ok(
        active.length === 1 && active[0].kind === reward && active[0].multiplier === 2 && active[0].endsAt === now + sec * 1000,
        `claim: x2 ${reward} for ${sec}s`
      );
      ok(missionRewardLabel(reward, s.stats) === pill, `reward pill: ${pill}`);
      ok(sanitizeState(JSON.parse(JSON.stringify(s.state))).activeBoosts.length === 1, `claim: x2 ${reward} survives a reload`);
    }

    const chain = withMission(mission('claim_event', 1));
    let distinct = true;
    for (let i = 0; i < 300; i++) {
      const m = chain.missions.slots[i % 2];
      m.progress = m.target;
      distinct &&= chain.claimMission(m.id) !== null;
      const [x, y] = chain.missions.slots;
      distinct &&= x.type !== y.type && x.id !== y.id;
    }
    ok(distinct && chain.missions.completedCount === 300, 'refill: 300 claims in a row keep 2 different missions');
    const other = mission('earn_cash', 100, 'speed');
    ok(
      Array.from({ length: 200 }, (_, i) => createMission(rich(), 0, other, seeded(i), 'claim_event')).every(
        (m) => m.type !== 'earn_cash' && m.type !== 'claim_event' && m.reward !== 'speed'
      ),
      'refill: honours the other slot and the avoided type'
    );
  }

  // Prestige
  {
    const g = withMission(
      mission('buy_business', 500, 'cash', { bizId: 6, progress: 480 }),
      mission('claim_event', 1, 'cash', { progress: 1 })
    );
    g.state.totalEarnings = 1e10;
    g.prestige();
    const [a, b] = g.missions.slots;
    ok(g.state.prestiges === 1 && a.target !== 500 && a.type !== b.type, 'prestige: an unreachable business goal is replaced');
    ok(b.id === 't-claim_event' && missionDone(b), 'prestige: a completed mission stays claimable');
  }

  // Saves
  {
    const old = JSON.parse(JSON.stringify(createInitialState())) as Record<string, unknown>;
    old.cash = 321;
    delete old.missions;
    const fresh = sanitizeState(old, seeded(1));
    const slots = fresh.missions?.slots ?? [];
    ok(
      fresh.cash === 321 && slots.length === 2 && slots[0].type !== slots[1].type && fresh.missions?.completedCount === 0,
      'old save without missions gets 2 fresh missions'
    );
    const g = withMission(mission('earn_cash', 100));
    delete g.state.missions;
    g.tapDiorama();
    ok(g.missions.slots.length === 2, 'store tolerates a state without missions');

    const saved = {
      ...old,
      missions: {
        slots: [mission('diorama_taps', 20, 'speed', { progress: 7 }), mission('earn_cash', 500)],
        completedCount: 12,
      },
    };
    const kept = sanitizeState(JSON.parse(JSON.stringify(saved))).missions!;
    ok(kept.completedCount === 12 && kept.slots[1].target === 500, 'save keeps the counter and the second mission');
    ok(
      kept.slots[0].type === 'diorama_taps' && kept.slots[0].progress === 7 && kept.slots[0].reward === 'speed',
      'save keeps type, progress and reward'
    );
    const junk: unknown[] = [
      'junk',
      { slots: 'x', completedCount: -3 },
      { slots: [null, { type: 'magic', target: 5, reward: 'cash' }], completedCount: NaN },
      { slots: [mission('buy_business', 5, 'cash', { bizId: 99 }), mission('earn_cash', -1)], completedCount: 1 },
      { slots: [mission('earn_cash', 100), mission('earn_cash', 200)], completedCount: 1 },
    ];
    ok(
      junk.every((missions) => {
        const m = sanitizeState({ ...old, missions }).missions!;
        return (
          m.slots.length === 2 &&
          m.slots[0].type !== m.slots[1].type &&
          m.slots.every((x) => x.target >= 1 && x.progress >= 0) &&
          m.completedCount >= 0
        );
      }),
      'corrupt or duplicate missions are replaced'
    );
  }
}

// ---------- Compra Tutto / Assumi Tutti ----------
{
  const setup = (type: MissionType) => {
    const g = new GameStore();
    g.state = createInitialState();
    g.state.settings.sound = false;
    const slot = (t: MissionType): Mission => ({ id: t, type: t, target: 1000, progress: 0, reward: 'cash' });
    g.state.missions = { slots: [slot(type), slot('claim_event')], completedCount: 0 };
    g.state.chapters = CHAPTERS.map((c) => c.id); // no story toasts or sounds
    g.notify();
    const toasts: string[] = [];
    const sounds: string[] = [];
    g.events.on((e) => {
      if (e.type === 'toast') toasts.push(e.text);
    });
    g.sfx = (name) => void sounds.push(name);
    return { g, toasts, sounds, progress: () => g.missions.slots[0].progress };
  };
  const total = (xs: { cost: number }[]) => xs.reduce((a, x) => a + x.cost, 0);

  // Upgrades
  {
    const sorted = [...CASH_UPGRADES].sort((a, b) => a.cost - b.cost);
    const none = setup('buy_upgrade');
    none.g.state.cash = sorted[0].cost - 1;
    none.g.state.angels = 1e12;
    ok(
      none.g.buyAllAffordableUpgrades() === 0 && none.g.state.cash === sorted[0].cost - 1 && none.g.state.cashUpgrades.length === 0,
      'buy all: nothing affordable buys nothing'
    );
    ok(none.toasts.length === 0 && none.sounds.length === 0 && none.progress() === 0, 'buy all: a no-op is silent');

    const some = setup('buy_upgrade');
    const spare = sorted[3].cost - 1;
    some.g.state.cash = total(sorted.slice(0, 3)) + spare;
    some.g.state.angels = 1e12;
    ok(some.g.buyableCashUpgrades().length === 3, 'buy all: the button counts what the cash can really pay for');
    ok(some.g.buyAllAffordableUpgrades() === 3, 'buy all: returns the number bought');
    ok(some.g.state.cashUpgrades.join() === sorted.slice(0, 3).map((u) => u.id).join(), 'buy all: cheapest first');
    ok(Math.abs(some.g.state.cash - spare) < 1e-6 * spare, 'buy all: pays the exact total');
    ok(some.g.state.angels === 1e12 && some.g.state.angelUpgrades.length === 0, 'buy all: never touches angels');
    ok(some.progress() === 3, 'buy all: every upgrade counts for missions');
    ok(some.toasts.join() === 'Acquistati 3 upgrade!' && some.sounds.join() === 'buy', 'buy all: one toast, one sound');
    ok(some.g.buyAllAffordableUpgrades() === 0, 'buy all: a second click buys nothing');

    const all = setup('buy_upgrade');
    all.g.state.cash = Number.MAX_VALUE;
    all.g.state.cashUpgrades = [sorted[1].id];
    ok(
      all.g.buyAllAffordableUpgrades() === CASH_UPGRADES.length - 1 && new Set(all.g.state.cashUpgrades).size === CASH_UPGRADES.length,
      'buy all: skips owned upgrades, no duplicates'
    );
  }

  // Managers
  {
    const sorted = [...MANAGERS].sort((a, b) => a.cost - b.cost);
    const hired = (g: GameStore) => sorted.filter((m) => g.state.businesses[m.businessId].manager).map((m) => m.id);
    const none = setup('hire_manager');
    none.g.state.cash = sorted[0].cost - 1;
    ok(
      none.g.hireAllAffordableManagers() === 0 && none.g.state.cash === sorted[0].cost - 1 && hired(none.g).length === 0,
      'hire all: nothing affordable hires nobody'
    );
    ok(none.toasts.length === 0 && none.sounds.length === 0 && none.progress() === 0, 'hire all: a no-op is silent');

    const some = setup('hire_manager');
    some.g.state.businesses[sorted[0].businessId].manager = true;
    some.g.state.businesses[sorted[1].businessId].running = true;
    const spare = sorted[4].cost - 1;
    some.g.state.cash = total(sorted.slice(1, 4)) + spare;
    ok(some.g.hireAllAffordableManagers() === 3, 'hire all: returns the number hired');
    ok(hired(some.g).join() === sorted.slice(0, 4).map((m) => m.id).join(), 'hire all: cheapest first, skips hired managers');
    ok(Math.abs(some.g.state.cash - spare) < 1e-6 * spare, 'hire all: pays the exact total');
    ok(!some.g.state.businesses[sorted[1].businessId].running, 'hire all: a manual cycle is handed to the manager');
    ok(some.progress() === 3 && some.g.state.managersHiredEver === 3, 'hire all: every hire counts for missions and stats');
    ok(some.toasts.join() === 'Assunti 3 manager!' && some.sounds.join() === 'hire', 'hire all: one toast, one sound');
  }
}

if (fail) {
  console.error(`${fail} failing checks`);
  process.exit(1);
}
console.log('All sanity checks passed.');
