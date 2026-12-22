// Quick engine sanity checks (bundled with esbuild and run in node):
//   npx esbuild scripts/sanity.test.ts --bundle --platform=node --format=esm --outfile=node_modules/.tmp/sanity.mjs
//   node node_modules/.tmp/sanity.mjs
import {
  bulkCost,
  maxAffordable,
  angelsFromEarnings,
  claimableAngels,
  claimableShards,
  earningsForAngels,
  nextAngelProgress,
  PRESTIGE_THRESHOLD,
  shardsFromProgress,
} from '../src/engine/math';
import { formatMoney, formatNumber } from '../src/engine/format';
import { BUSINESSES, businessIdsFrom, CORE_BUSINESS_COUNT } from '../src/data/businesses';
import { businessBaseCost, META_COLUMNS, META_NODE_MAP, META_NODES, metaBonuses, metaNodeState } from '../src/data/metaTree';
import { ANGEL_UPGRADES, CASH_UPGRADE_MAP, CASH_UPGRADES } from '../src/data/upgrades';
import { ERAS, getEraForChapter, getEraFromStory, getNextEraInfo } from '../src/data/eras';
import { chapterProgress, chapterReady, chapterRequirement, CHAPTERS } from '../src/data/story';
import {
  countAffordableTech,
  TECH_BRANCHES,
  TECH_COLS,
  TECH_NODE_MAP,
  TECH_NODES,
  TECH_ROOT_ID,
  TECH_ROWS,
  techEffectLabel,
  techNodeEra,
  techNodeState,
} from '../src/data/techTree';
import { PROTAGONIST_STAGES, stageForEarnings } from '../src/data/protagonist';
import { BUSINESS_SPRITES } from '../src/sprites/businessSprites';
import { MANAGER_PORTRAITS, PROTAGONIST_PORTRAITS } from '../src/sprites/characters';
import { PALETTE } from '../src/sprites/palette';

import {
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENT_MAP,
  ACHIEVEMENT_RARITIES,
  ACHIEVEMENTS,
  getAchievementBonusPct,
  getAchievementMultiplier,
} from '../src/data/achievements';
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
import { boostMultiplier, computeStats, eventCash, minOwned, tapValue } from '../src/engine/stats';
import { AUTO_BUY_CASH_SHARE, GameStore } from '../src/engine/store';
import type { ActiveBoost, BoostKind, Mission, MissionReward, MissionType } from '../src/engine/types';
import { buildSceneCache, drawScene } from '../src/diorama/scenes';
import { EVENT_SPRITE_SIZE, EVENT_SPRITES } from '../src/sprites/eventSprites';

/** Cheapest upgrade that needs no RP. */
const CASH_ONLY = CASH_UPGRADES.find((u) => !u.researchCost)!;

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
ok(PRESTIGE_THRESHOLD === 1e10 && angelsFromEarnings(1e10) === 40, 'angels at the 10B threshold = 40');
ok(angelsFromEarnings(9.99e9) === 0, 'no angels below 10B');
ok(angelsFromEarnings(1e14) === 400 && angelsFromEarnings(1e18) === 4000, 'angels grow x10 every four orders of magnitude');
ok(angelsFromEarnings(1e60) < 1e15, 'angels stay finite and exact at 1e60');
ok([40, 41, 500, 1e6].every((a) => Math.abs(angelsFromEarnings(earningsForAngels(a) * (1 + 1e-9)) - a) < 1), 'earningsForAngels inverts the curve');
ok(angelsFromEarnings(0) === 0 && angelsFromEarnings(NaN) === 0 && angelsFromEarnings(-5) === 0, 'angels guards');
ok(claimableAngels(1e14, 100) === 300 && claimableAngels(1e14, 500) === 0, 'claimable');
ok(
  [0, 1e9, 1e10, 1.05e10, 1e20].every((e) => {
    const p = nextAngelProgress(e);
    return p.progress >= 0 && p.progress <= 1 && p.needed >= 0;
  }) && nextAngelProgress(1e9).progress === 0.1,
  'next angel progress'
);
ok(formatMoney(1234) === '$1.23 K', `format K (${formatMoney(1234)})`);
ok(formatMoney(999999) === '$1.00 M', `format rounding (${formatMoney(999999)})`);
ok(formatNumber(1e15) === '1.00 Qa', 'format Qa');
ok(formatNumber(1e18) === '1.00 Qi', 'format Qi');
ok(formatNumber(1e48) === '1.00 Qid', 'format Qid');
{
  const names = 'K M B T Qa Qi Sx Sp Oc No Dc Ud Dd Td Qad Qid Sxd Spd Ocd Nod Vg Uvg Dvg'.split(' ');
  ok(
    names.every((x, i) => formatNumber(Number(`1e${3 * (i + 1)}`)) === `1.00 ${x}` && formatNumber(Number(`2.5e${3 * (i + 1) + 2}`)) === `250.00 ${x}`),
    'format: every suffix from K to Dvg (1e69) is clean'
  );
  ok(formatNumber(9.99999e59) === '1.00 Nod', 'format rounding carries over at 1e60');
}
ok(formatNumber(NaN) === '0' && formatNumber(Infinity) === '∞', 'format guards');
ok(formatMoney(4.5) === '$4.50' && formatMoney(0) === '$0', 'format small');
// ---------- Tech Tree ----------
{
  const nodes = TECH_NODES.filter((n) => n.id !== TECH_ROOT_ID);
  ok(nodes.length === 48, `tech tree has 48 nodes plus the root (${nodes.length})`);
  ok(new Set(TECH_NODES.map((n) => n.id)).size === TECH_NODES.length, 'tech node ids unique');
  ok(nodes.every((n) => CASH_UPGRADE_MAP.has(n.id)), 'every tech node maps to a real cash upgrade');
  ok(TECH_NODES.every((n) => !n.parent || TECH_NODE_MAP.has(n.parent)), 'every tech parent exists');
  ok(
    TECH_BRANCHES.every((b) => {
      const c = nodes.filter((n) => n.branch === b.id).length;
      return c === 12;
    }),
    'each branch has 12 nodes'
  );
  ok(
    nodes.every((n) => {
      if (n.parent === TECH_ROOT_ID) return true;
      const child = CASH_UPGRADE_MAP.get(n.id)!;
      const parent = CASH_UPGRADE_MAP.get(n.parent!)!;
      // Pure-research nodes have no cash cost: they must still ask for more RP than their parent.
      const cashOk = child.cost > parent.cost || child.cost === 0;
      return cashOk && (!parent.researchCost || (child.researchCost ?? 0) > parent.researchCost || child.cost > 0);
    }),
    'tech children cost more than parents'
  );
  ok(new Set(TECH_NODES.map((n) => `${n.col}:${n.row}`)).size === TECH_NODES.length, 'tech nodes never overlap');
  ok(TECH_NODES.every((n) => !n.parent || TECH_NODE_MAP.get(n.parent)!.row === n.row - 1), 'tech children sit right below their parent');
  const gated = nodes.filter((n) => CASH_UPGRADE_MAP.get(n.id)!.researchCost);
  const pure = gated.filter((n) => CASH_UPGRADE_MAP.get(n.id)!.cost === 0);
  ok(gated.length >= 20 && pure.length >= 4, `tech tree: ${gated.length} RP-gated nodes, ${pure.length} of them pure RP`);
  ok(TECH_BRANCHES.every((b) => pure.some((n) => n.branch === b.id)), 'every branch has a pure-research node');
  ok(CASH_UPGRADES.every((u) => u.cost > 0 || (u.researchCost ?? 0) > 0), 'no upgrade is free');
  const cosmic = nodes.filter((n) => techNodeEra(n) >= 7);
  ok(
    cosmic.length === 12 && TECH_BRANCHES.every((b) => [7, 8, 9].every((e) => cosmic.some((n) => n.branch === b.id && techNodeEra(n) === e))),
    'every branch has one cosmic node per Era VII, VIII and IX'
  );
  ok(
    cosmic.every((n) => {
      const u = CASH_UPGRADE_MAP.get(n.id)!;
      return u.cost >= 1e36 && (u.researchCost ?? 0) >= 5e11;
    }),
    'cosmic nodes always cost Cash and RP'
  );
  ok(
    [10, 11, 12].every((id) =>
      cosmic.some((n) => {
        const e = CASH_UPGRADE_MAP.get(n.id)!.effect;
        return e.kind === 'biz' && e.ids.includes(id);
      })
    ),
    'every cosmic business is boosted by the tech tree'
  );
  ok(nodes.every((n) => !techEffectLabel(n).includes('?') && n.lore.length > 0), 'every tech node has an effect label and lore');
  ok(TECH_NODES.every((n) => n.col >= 0 && n.col <= TECH_COLS - 1 && n.row < TECH_ROWS) && TECH_ROWS === 9, 'the canvas covers every tech node');
  {
    // Unlocking parents first, every node can be bought: nothing is orphaned.
    const got: string[] = [];
    for (let i = 0; i < 10; i++) for (const n of nodes) if (techNodeState(n, got, Infinity, Infinity) === 'affordable') got.push(n.id);
    ok(got.length === nodes.length, 'all 48 nodes are reachable from the root');
  }
  const root = TECH_NODE_MAP.get(TECH_ROOT_ID)!;
  const first = TECH_NODE_MAP.get('c_script_0')!;
  const second = TECH_NODE_MAP.get('c_app_0')!;
  ok(techNodeState(root, [], 0, 0) === 'unlocked', 'root always unlocked');
  ok(techNodeState(first, [], 0, 0) === 'available' && techNodeState(first, [], 1e9, 0) === 'affordable', 'first node available/affordable');
  ok(techNodeState(second, [], 1e30, 0) === 'locked', 'child locked until parent bought');
  // Legacy save: upgrades bought from the plain list (even out of tree order) show as unlocked.
  ok(techNodeState(second, ['c_app_0'], 0, 0) === 'unlocked', 'legacy save upgrade shows unlocked');
  ok(countAffordableTech([], 0, 0) === 0 && countAffordableTech([], 1e5, 0) === 1, 'affordable tech count');
  const lab = TECH_NODE_MAP.get('r_soft_0')!;
  const path = ['c_script_0', 'c_app_0'];
  ok(
    techNodeState(lab, path, 1e30, 299) === 'available' && techNodeState(lab, path, 0, 300) === 'affordable',
    'a pure-research node looks at RP only'
  );
}

// ---------- Eras <-> Story ----------
{
  ok(ERAS.length === 9 && ERAS.every((e, i) => e.id === i + 1), 'exactly 9 eras with ids 1..9');
  ok(ERAS.map((e) => e.roman).join() === 'I,II,III,IV,V,VI,VII,VIII,IX' && new Set(ERAS.map((e) => e.color)).size === 9, 'eras: roman numerals and unique colors');
  const mapped = ERAS.flatMap((e) => e.chapters);
  ok(mapped.length === CHAPTERS.length && new Set(mapped).size === CHAPTERS.length, 'every chapter mapped to exactly one era');
  ok(CHAPTERS.every((c) => mapped.includes(c.id)), 'all story chapters covered by eras');
  ok(CHAPTERS.length === 16 && CHAPTERS.every((c, i) => c.id === i), `story has 16 chapters with sequential ids (${CHAPTERS.length})`);
  ok(ERAS.every((e) => e.chapters[0] === e.unlockChapter), 'each era opens with its first chapter');
  ok(ERAS.every((e, i) => i === 0 || e.unlockChapter > ERAS[i - 1].unlockChapter), 'era unlock chapters strictly increasing');
  ok(ERAS.every((e) => e.subtitle.length > 0 && e.visual.length > 0 && e.name.length > 0), 'eras have name, subtitle and visual');
  // Expected chapter -> era mapping.
  const expected: Record<number, number> = { 0: 1, 1: 2, 2: 2, 3: 3, 4: 3, 5: 4, 6: 4, 7: 5, 8: 6, 9: 6, 10: 6, 11: 7, 12: 7, 13: 8, 14: 8, 15: 9 };
  ok(CHAPTERS.every((c) => getEraForChapter(c.id).id === expected[c.id]), 'getEraForChapter matches mapping for all chapters');
  ok(getEraForChapter(999).id === 1, 'unknown chapter falls back to Era I');
  // Story progression: unlocking chapters in order (as the store does) yields the right era at every step.
  ok(getEraFromStory([]) === 1, 'empty story (fresh/legacy save) = Era I');
  for (let k = 0; k < CHAPTERS.length; k++) {
    const unlocked = CHAPTERS.slice(0, k + 1).map((c) => c.id);
    const era = getEraFromStory(unlocked);
    ok(era === expected[k], `after chapter ${k} -> Era ${era} (expected ${expected[k]})`);
    const next = getNextEraInfo(unlocked);
    if (era === 9) ok(next === null, `chapter ${k}: no next era at Era IX`);
    else
      ok(
        !!next && next.era.id === era + 1 && next.chapter.id === next.era.unlockChapter && next.condition === chapterRequirement(next.chapter),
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
  ok(TECH_NODES.every((n) => techNodeEra(n) >= 1 && techNodeEra(n) <= 9), 'tech nodes tagged with a valid era');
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
      b.manager = i < 9; // the cosmic managers are out of reach at this income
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
    full.businesses.forEach((b) => (b.manager = true));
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
    up.buyCashUpgrade(CASH_ONLY.id);
    ok(at(up) === 0, 'upgrade: a failed purchase does not count');
    up.state.cash = CASH_ONLY.cost;
    up.buyCashUpgrade(CASH_ONLY.id);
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
    const sorted = CASH_UPGRADES.filter((u) => !u.researchCost);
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
    all.g.state.research = 1e20;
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

// ---------- Long-game overhaul: curve, RP, shards, Meta-Albero, auto-buyer, old saves ----------
{
  const near = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
  const fresh = () => {
    const g = new GameStore();
    g.state = createInitialState();
    g.state.settings.sound = false;
    g.notify();
    return g;
  };
  /** Store with the given permanent nodes already unlocked. */
  const withMeta = (...ids: string[]) => {
    const g = fresh();
    g.state.metaUpgrades = ids;
    g.notify();
    return g;
  };

  // Economy curve
  {
    ok(BUSINESSES[0].baseCost === 4 && BUSINESSES[9].baseCost >= 1e24, 'curve: unlock costs go from $4 to Sp');
    ok(BUSINESSES[0].coef === 1.09 && BUSINESSES.slice(6).every((b) => b.coef >= 1.18 && b.coef <= 1.27), 'curve: growth from 1.09 to 1.18-1.27');
    ok(
      BUSINESSES.every((b, i) => {
        const p = BUSINESSES[i - 1];
        return !p || (b.coef > p.coef && b.baseCost / p.baseCost >= 20 && b.revenue > p.revenue && b.baseResearch / b.time > p.baseResearch / p.time);
      }),
      'curve: cost, growth, revenue and RP/sec strictly increase per tier'
    );
    ok(MANAGERS.every((m) => m.cost > BUSINESSES[m.businessId].baseCost), 'curve: a manager costs more than the first unit');
    const first = CHAPTERS[1];
    const last = CHAPTERS[10];
    const at = (totalEarnings: number) => ({ ...createInitialState(), totalEarnings });
    ok(first.check(at(150)) && !first.check(at(149)), 'story: chapter 1 at $150');
    ok(last.check(at(1e33)) && !last.check(at(9.9e32)), 'story: epilogue at $1 Dc');

    // A tireless player: taps twice per second and always buys what pays back fastest.
    const play = (g: GameStore, seconds: number, prestigeAt = Infinity) => {
      const s = () => g.state;
      for (let sec = 0; sec < seconds; sec++) {
        g.tapDiorama();
        g.tapDiorama();
        s().businesses.forEach((b, i) => b.manager || g.clickBusiness(i));
        g.tick(1);
        g.hireAllAffordableManagers();
        g.buyAllAffordableUpgrades();
        // Borrow the auto-buyer as the shopping strategy, without keeping the meta-node.
        const { metaUpgrades } = s();
        s().metaUpgrades = [...metaUpgrades, 'm_auto'];
        s().autoBuyEnabled = true;
        g.autoBuy();
        s().metaUpgrades = metaUpgrades;
        if (g.claimable() >= Math.max(prestigeAt, s().angelsClaimed)) g.prestige();
      }
    };
    const g = fresh();
    play(g, 15 * 60);
    const own = (i: number) => g.state.businesses[i].owned;
    ok(own(3) > 0, 'pace: the Cloud is reached within 15 minutes');
    ok([5, 6, 7, 8, 9].every((i) => own(i) === 0) && g.claimable() === 0, 'pace: 15 minutes reach neither drones nor a prestige, let alone Dyson');
    play(g, 165 * 60, 40);
    ok(g.state.prestiges >= 1 && g.state.shards >= 1, `pace: first prestige within 3 hours (${g.state.prestiges} so far)`);
    ok(own(8) === 0 && own(9) === 0 && g.state.totalEarnings < 1e20, `pace: 3 hours do not reach orbit (total ${formatMoney(g.state.totalEarnings)})`);
  }

  // RP generation
  {
    const g = fresh();
    g.state.businesses[4].owned = 10;
    g.state.businesses[4].manager = true;
    g.notify();
    const perCycle = BUSINESSES[4].baseResearch * 10;
    ok(near(g.stats.biz[4].research, perCycle) && near(g.stats.researchPerSec, perCycle / g.stats.biz[4].cycle), 'RP: rate from managed businesses');
    g.tick(g.stats.biz[4].cycle * 3 + 0.001);
    ok(near(g.state.research, perCycle * 3) && near(g.state.totalResearch, perCycle * 3), 'RP: every completed cycle pays RP');
    const manual = fresh();
    manual.clickBusiness(0);
    manual.tick(1.001);
    ok(near(manual.state.research, BUSINESSES[0].baseResearch), 'RP: manual cycles pay RP too');
    const before = g.state.research;
    g.tapDiorama();
    ok(near(g.state.research - before, 1), 'RP: a tap pays +1');
    g.state.cashUpgrades = ['r_soft_0', 'r_ai_2'];
    g.state.metaUpgrades = ['m_research_1', 'm_research_2', 'm_tap'];
    g.notify();
    ok(near(g.stats.researchMult, 2 * 3 * 2 * 4) && near(g.stats.biz[4].research, perCycle * 48), 'RP: tech and meta multipliers stack');
    const boosted = g.state.research;
    g.tapDiorama();
    ok(near(g.state.research - boosted, 48 * 3) && near(g.tapResearch(), 144), 'RP: taps scale with every RP multiplier');
    ok(g.stats.globalMult === computeStats({ ...g.state, cashUpgrades: [] }).globalMult, 'RP: research upgrades do not touch profits');
  }

  // RP spending
  {
    const u = CASH_UPGRADE_MAP.get('r_soft_1')!;
    const g = fresh();
    g.state.cash = u.cost * 2;
    g.state.research = u.researchCost! - 1;
    g.buyCashUpgrade(u.id);
    ok(g.state.cashUpgrades.length === 0 && g.state.cash === u.cost * 2, 'RP: missing RP blocks the purchase and costs nothing');
    g.state.research = u.researchCost! + 5;
    g.buyCashUpgrade(u.id);
    ok(g.state.cashUpgrades.join() === u.id && g.state.cash === u.cost && g.state.research === 5, 'RP: cash and RP are both deducted');

    const bulk = fresh();
    bulk.state.cash = 1e12;
    bulk.state.research = 350;
    const picks = bulk.buyableCashUpgrades();
    const spent = picks.reduce((a, x) => ({ cash: a.cash + x.cost, rp: a.rp + (x.researchCost ?? 0) }), { cash: 0, rp: 0 });
    ok(picks.some((x) => x.id === 'r_soft_0') && !picks.some((x) => x.id === 'r_ai_0'), 'RP: buy all takes only the research it can pay for');
    ok(picks.some((x) => x.cost > u.cost / 1000), 'RP: buy all skips RP-locked upgrades instead of stopping there');
    ok(bulk.buyAllAffordableUpgrades() === picks.length && bulk.state.research === 350 - spent.rp, 'RP: buy all deducts RP');
    ok(near(bulk.state.cash, 1e12 - spent.cash) && bulk.state.cash >= 0, 'RP: buy all deducts cash');
    const poor = createInitialState();
    ok(
      Array.from({ length: 200 }, (_, i) => createMission(poor, 0, null, () => i / 200)).every((m) => m.type !== 'buy_upgrade'),
      'RP: missions never ask for research out of reach'
    );
  }

  // Shards
  {
    ok(shardsFromProgress(9.9e9, 6) === 0 && claimableShards(9.9e9, 6, 0) === 0, 'shards: none below the first prestige threshold');
    ok(claimableShards(1e10, 4, 0) === 4, 'shards: first prestige at $10B in Era IV pays 4');
    ok(claimableShards(1e10, 4, 1000) === 1, 'shards: at least +1 per prestige');
    ok(
      [11, 14, 20, 27, 33, 60].every((e, i, a) => i === 0 || shardsFromProgress(10 ** e, 4) > shardsFromProgress(10 ** a[i - 1], 4)) &&
        shardsFromProgress(1e20, 5) === shardsFromProgress(1e20, 4) + 1,
      'shards: grow with earnings and era'
    );
    const g = fresh();
    ok(g.claimableShards() === 0, 'shards: nothing to preview on a new game');
    g.state.totalEarnings = 1e12;
    const preview = g.claimableShards();
    g.prestige();
    ok(preview > 0 && g.state.shards === preview && g.state.totalShards === preview, `shards: the preview is what a prestige pays (${preview})`);
    g.state.totalEarnings = 1e14;
    const second = g.claimableShards();
    g.prestige();
    ok(g.state.shards === preview + second && second < shardsFromProgress(1e14, 6), 'shards: progress already rewarded is not paid twice');
    const none = g.state.shards;
    g.prestige();
    ok(g.state.shards === none && g.state.prestiges === 2, 'shards: no angels to claim, no prestige, no shards');
  }

  // Meta-Albero data
  {
    ok(META_NODES.length >= 14 && META_NODES.length <= 16 && new Set(META_NODES.map((n) => n.id)).size === META_NODES.length, `meta: ${META_NODES.length} unique nodes`);
    ok(META_COLUMNS.length === 4 && META_COLUMNS.every((c) => META_NODES.filter((n) => n.column === c.id).length === 4), 'meta: 4 categories of 4 nodes');
    ok(
      META_NODES.every((n) => {
        const parent = n.requires ? META_NODE_MAP.get(n.requires) : null;
        return parent === null || (!!parent && parent.column === n.column && parent.cost < n.cost && META_NODES.indexOf(parent) < META_NODES.indexOf(n));
      }),
      'meta: prerequisites exist, sit above and cost less'
    );
    const neutral = metaBonuses([]);
    ok(META_NODES.every((n) => JSON.stringify(metaBonuses([n.id])) !== JSON.stringify(neutral)), 'meta: every node changes something');
    ok(JSON.stringify(metaBonuses(undefined)) === JSON.stringify(neutral) && JSON.stringify(metaBonuses(['nope'])) === JSON.stringify(neutral), 'meta: missing and unknown ids are neutral');
  }

  // Meta-Albero purchases and survival
  {
    const g = fresh();
    g.state.shards = 7;
    ok(!g.buyMetaUpgrade('m_archive') && !g.buyMetaUpgrade('nope') && g.state.shards === 7, 'meta: locked and unknown nodes are refused');
    ok(g.buyMetaUpgrade('m_research_1') && g.state.shards === 5 && g.stats.researchMult === 2, 'meta: unlock spends shards and works at once');
    ok(!g.buyMetaUpgrade('m_research_1') && g.state.shards === 5, 'meta: a node is bought once');
    ok(g.buyMetaUpgrade('m_archive') && g.state.shards === 1 && g.buyMetaUpgrade('m_seed_1') && g.state.shards === 0, 'meta: the prerequisite opens the next node');
    ok(metaNodeState(META_NODE_MAP.get('m_tap')!, g.state.metaUpgrades, 0) === 'available', 'meta: not enough shards');

    const owned = [...g.state.metaUpgrades];
    g.state.totalEarnings = 1e12;
    g.state.cash = 1e9;
    g.state.research = 5_000;
    g.state.totalResearch = 6_000;
    g.state.cashUpgrades = ['c_script_0', 'r_soft_0'];
    g.state.autoBuyEnabled = true;
    g.prestige();
    const s = g.state;
    ok(s.metaUpgrades.join() === owned.join() && s.shards > 0 && s.autoBuyEnabled, 'prestige: meta-nodes, shards and the auto-buyer switch survive');
    ok(s.cashUpgrades.length === 0 && s.totalResearch === 6_000, 'prestige: tech is wiped, total RP is kept');
    ok(s.cash === 25_000 && s.research === 10_000, 'prestige: the new run starts with seed cash and seed RP');
    ok(s.sessionEarnings === 0 && s.totalEarnings === 1e12, 'prestige: the seed cash is not an earning');
    const reloaded = sanitizeState(JSON.parse(JSON.stringify(s)));
    ok(
      reloaded.metaUpgrades.join() === owned.join() && reloaded.shards === s.shards && reloaded.totalShards === s.totalShards &&
        reloaded.research === 10_000 && reloaded.autoBuyEnabled && reloaded.angelsClaimed === s.angelsClaimed,
      'prestige: the whole meta state survives a reload'
    );

    const plain = fresh();
    plain.state.totalEarnings = 1e12;
    plain.state.cash = 77;
    plain.state.research = 5_000;
    plain.prestige();
    ok(plain.state.cash === 0 && plain.state.research === 0, 'prestige: cash and RP reset without meta-nodes');
    const keep = withMeta('m_memory');
    keep.state.totalEarnings = 1e12;
    keep.state.research = 1_001;
    keep.prestige();
    ok(keep.state.research === 250, 'meta: Memoria Eidetica keeps 25% of the RP');
  }

  // Meta-Albero effects
  {
    const angels = (...ids: string[]) => {
      const g = withMeta(...ids);
      g.state.angels = 100;
      g.notify();
      return g.stats;
    };
    ok(near(angels().angelEff, 0.02) && near(angels('m_angel_1').angelEff, 0.03) && near(angels('m_angel_1', 'm_angel_2').angelEff, 0.05), 'meta: angel resonance +50% and +100%');
    ok(near(angels('m_angel_1').angelMult, 4), 'meta: resonance reaches the profit multiplier');

    const rate = (i: number, ...ids: string[]) => {
      const g = withMeta(...ids);
      g.state.businesses[i].owned = 1;
      g.notify();
      return g.stats.biz[i].perSec;
    };
    ok(near(rate(7, 'm_ramp_1', 'm_ramp_2'), rate(7) * 15) && near(rate(5, 'm_ramp_1', 'm_ramp_2'), rate(5)), 'meta: cosmic ramp boosts high tiers only');
    ok(near(rate(0, 'm_singularity'), rate(0) * 5), 'meta: permanent singularity x5');

    const key = withMeta('m_key');
    ok(near(key.buyInfo(9, 1).cost, BUSINESSES[9].baseCost / 2) && key.buyInfo(7, 1).cost === BUSINESSES[7].baseCost, 'meta: interstellar key halves Orbitale and Dyson');
    ok(businessBaseCost(8, ['m_key']) === BUSINESSES[8].baseCost / 2, 'meta: the discount applies to the base cost');

    const tap = withMeta('m_tap');
    ok(near(tap.tapValue(), fresh().tapValue() * 3) && tap.tapResearch() === 3, 'meta: singular tap x3 cash and RP');

    const now = Date.now();
    const ev = withMeta('m_events');
    ev.resolveInstantEvent('viral_post', now);
    ok(ev.state.activeBoosts[0].endsAt === now + 45_000, 'meta: event boosts last 50% longer');
    ev.resolveDilemma('vc_pitch', 'risk', () => 0, now);
    const long = ev.state.activeBoosts.find((b) => b.id.startsWith('vc_pitch'))!;
    ok(long.endsAt === now + 67_500 && sanitizeState(JSON.parse(JSON.stringify(ev.state))).activeBoosts.length === 2, 'meta: extended boosts survive a reload');
  }

  // Offline progress
  {
    const store = new Map<string, string>();
    const g = globalThis as unknown as { localStorage?: unknown };
    const real = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) },
    });
    const away = (metaUpgrades: string[]) => {
      const s = createInitialState();
      s.chapters = [0];
      s.settings.sound = false;
      s.businesses[4].owned = 10;
      s.businesses[4].manager = true;
      s.metaUpgrades = metaUpgrades;
      s.lastSaved = Date.now() - 3_600_000;
      store.set('silicon-empire-save-v1', JSON.stringify(s));
      const loaded = new GameStore();
      return { loaded, stats: loaded.stats };
    };
    const base = away([]).loaded;
    const twice = away(['m_offline']).loaded;
    const perHour = (BUSINESSES[4].baseResearch * 10 * 3600) / BUSINESSES[4].time;
    const close = (a: number, b: number) => Math.abs(a - b) / b < 0.01;
    ok(!!base.offline && close(base.offline.research, perHour) && close(base.state.research, perHour), 'offline: an hour away produces RP');
    ok(close(twice.offline!.research, perHour * 2) && close(twice.offline!.earned, base.offline!.earned * 2), 'meta: offline memory doubles cash and RP');
    if (real) Object.defineProperty(globalThis, 'localStorage', real);
    else delete g.localStorage;
  }

  // Auto-buyer
  {
    const setup = (unlocked: boolean, enabled: boolean, cash: number) => {
      const g = withMeta(...(unlocked ? ['m_auto'] : []));
      g.state.autoBuyEnabled = enabled;
      g.state.cash = cash;
      return g;
    };
    const levels = (g: GameStore) => g.state.businesses.reduce((a, b) => a + b.owned, 0);
    const locked = setup(false, true, 1e6);
    locked.tick(1);
    ok(levels(locked) === 1 && locked.autoBuy() === 0, 'auto-buyer: does nothing until the meta-node is unlocked');
    locked.state.autoBuyEnabled = false;
    locked.toggleAutoBuy();
    ok(!locked.state.autoBuyEnabled, 'auto-buyer: the switch is locked too');
    const off = setup(true, false, 1e6);
    off.tick(1);
    ok(levels(off) === 1, 'auto-buyer: off means off');

    off.toggleAutoBuy();
    off.tick(0.1);
    ok(off.state.autoBuyEnabled && levels(off) === 1, 'auto-buyer: waits for its next pass');
    off.tick(0.5);
    const s = off.state;
    ok(levels(off) > 10 && s.businesses[1].owned > 0 && s.cash >= 0 && s.cash < 1e6, 'auto-buyer: on, it buys levels in the game loop');
    ok(s.businesses[3].owned > 0 || s.cash < BUSINESSES[3].baseCost, 'auto-buyer: unlocks the next business when it can');
    ok(
      s.businesses.every((b, i) => b.owned === 0 || off.buyInfo(i, 1).cost > s.cash * AUTO_BUY_CASH_SHARE),
      'auto-buyer: stops when a level costs more than half of the cash'
    );
    ok(off.stats.biz[0].profit === computeStats(s).biz[0].profit, 'auto-buyer: stats are refreshed');
    const m = setup(true, true, 1e6);
    m.state.missions = {
      slots: [
        { id: 'a', type: 'buy_business', bizId: 0, target: 5, progress: 1, reward: 'cash' },
        { id: 'b', type: 'claim_event', target: 1, progress: 0, reward: 'cash' },
      ],
      completedCount: 0,
    };
    m.autoBuy();
    ok(missionDone(m.missions.slots[0]), 'auto-buyer: levels count for missions');
    const buyer = fresh();
    buyer.state.shards = 7;
    ok(buyer.buyMetaUpgrade('m_tap') && buyer.buyMetaUpgrade('m_auto') && buyer.state.autoBuyEnabled, 'auto-buyer: unlocking it turns it on');
  }

  // Old saves
  {
    const old = JSON.parse(JSON.stringify(createInitialState())) as Record<string, unknown>;
    for (const k of ['research', 'totalResearch', 'shards', 'totalShards', 'metaUpgrades', 'autoBuyEnabled']) delete old[k];
    Object.assign(old, {
      version: 1,
      cash: 5e12,
      totalEarnings: 4e15,
      angels: 100_000,
      angelsClaimed: 300_000, // old formula: 150 * sqrt(4e15 / 1e9)
      prestiges: 3,
      cashUpgrades: ['c_script_0', 'c_neuro_0', 'c_g_2'],
      angelUpgrades: ['a_seed'],
      chapters: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    });
    const s = sanitizeState(old);
    ok(
      s.research === 0 && s.totalResearch === 0 && s.shards === 0 && s.totalShards === 0 && s.metaUpgrades.length === 0 && s.autoBuyEnabled === false,
      'old save: new fields default to 0 / [] / false'
    );
    ok(s.cash === 5e12 && s.angels === 100_000 && s.prestiges === 3 && s.chapters.length === 10, 'old save: cash, angels and story are untouched');
    ok(s.cashUpgrades.length === 3 && s.angelUpgrades.length === 1, 'old save: owned upgrades stay owned, even if they need RP now');
    ok(claimableAngels(s.totalEarnings, s.angelsClaimed) <= 1 && claimableAngels(s.totalEarnings * 3, s.angelsClaimed) > 100, 'old save: the next prestige stays within reach on the new curve');
    ok(sanitizeState(JSON.parse(JSON.stringify(s))).angelsClaimed === s.angelsClaimed, 'old save: angels are converted only once');
    const g = fresh();
    g.state = sanitizeState({ ...old, version: undefined });
    g.notify();
    g.tick(1);
    g.tapDiorama();
    ok(Number.isFinite(g.state.cash) && g.state.research >= 1, 'old save: plays on, and starts earning RP');
    const junk = sanitizeState({ ...old, version: 2, research: 'x', shards: -5, totalShards: NaN, metaUpgrades: ['m_tap', 'm_tap', 'hack', 7], autoBuyEnabled: 'yes' });
    ok(junk.research === 0 && junk.shards === 0 && junk.totalShards === 0 && junk.metaUpgrades.join() === 'm_tap' && !junk.autoBuyEnabled, 'corrupt meta fields are sanitized');
  }
}

// ---------- Oltre la Singolarità: cosmic businesses, prestige gates, Marco's stages, save migration ----------
{
  const near = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
  const COSMIC = [10, 11, 12];
  const make = (edit: (s: ReturnType<typeof createInitialState>) => void = () => undefined) => {
    const g = new GameStore();
    g.state = createInitialState();
    g.state.settings.sound = false;
    edit(g.state);
    g.notify();
    return g;
  };
  /** One frame of the story loop. */
  const story = (g: GameStore) => (g as unknown as { checkStory(silent: boolean): void }).checkStory(true);

  // Catalogue
  ok(BUSINESSES.length === 13 && BUSINESSES.every((b, i) => b.id === i) && new Set(BUSINESSES.map((b) => b.key)).size === 13, 'cosmic: 13 businesses with sequential ids');
  ok(
    COSMIC.map((i) => BUSINESSES[i].name).join('|') === 'Rete Quantica Interstellare|Cervello Matrioshka|Motore di Simulazione Universale',
    'cosmic: the three businesses are in order'
  );
  ok(MANAGERS.length === 13 && MANAGERS.every((m, i) => m.id === i && m.businessId === i && m.bio.length > 0 && m.title.length > 0), 'cosmic: one manager per business');
  ok(
    BUSINESS_SPRITES.length === 13 &&
      BUSINESS_SPRITES.every((grid) => grid.length === 16 && grid.every((r) => r.length === 16 && [...r].every((ch) => ch === '.' || !!PALETTE[ch]))),
    'cosmic: 13 well-formed 16x16 business icons'
  );
  const portraitOk = (p: { grid: string[]; palette: Record<string, string> }) =>
    p.grid.length === 16 && p.grid.every((r) => r.length === 16 && [...r].every((ch) => ch === '.' || !!(p.palette[ch] ?? PALETTE[ch])));
  ok(MANAGER_PORTRAITS.length === 13 && MANAGER_PORTRAITS.every(portraitOk), 'cosmic: 13 well-formed manager portraits');
  ok(new Set(MANAGER_PORTRAITS.map((p) => p.grid.join() + JSON.stringify(p.palette))).size === 13, 'cosmic: every manager looks different');

  // Marco
  ok(PROTAGONIST_STAGES.length === 9 && PROTAGONIST_PORTRAITS.length === 9 && PROTAGONIST_PORTRAITS.every(portraitOk), 'marco: 9 stages with 9 portraits');
  ok(PROTAGONIST_STAGES.every((st, i) => st.id === i && (i === 0 || st.threshold > PROTAGONIST_STAGES[i - 1].threshold)), 'marco: thresholds strictly increase');
  ok(
    [1e33, 1e36, 1e45, 1e57, Number.MAX_VALUE].map((e) => stageForEarnings(e).id).join() === '5,6,7,8,8',
    'marco: cosmic stages at $1 Ud, $1 Qad and $1 Ocd'
  );
  ok(new Set(PROTAGONIST_PORTRAITS.map((p) => p.grid.join())).size === 9, 'marco: every stage has its own artwork');

  // Production and permanent upgrades
  {
    const run = (id: number, ...meta: string[]) =>
      make((s) => {
        s.metaUpgrades = meta;
        s.businesses[id].owned = 1;
        s.businesses[id].manager = true;
      });
    for (const id of COSMIC) {
      const base = run(id);
      const { biz, totalPerSec, researchPerSec } = base.stats;
      const below = run(id - 1).stats;
      ok(totalPerSec > below.totalPerSec * 100 && researchPerSec > below.researchPerSec * 5, `cosmic: ${BUSINESSES[id].short} dwarfs the previous tier in cash and RP`);
      ok(near(run(id, 'm_ramp_1').stats.totalPerSec, totalPerSec * 3) && near(run(id, 'm_ramp_1', 'm_ramp_2').stats.totalPerSec, totalPerSec * 15), `meta: Rampa Cosmica boosts ${BUSINESSES[id].short}`);
      ok(near(run(id, 'm_key').buyInfo(id, 1).cost, base.buyInfo(id, 1).cost / 2), `meta: Chiave Interstellare halves ${BUSINESSES[id].short}`);
      base.tick(biz[id].cycle + 0.001);
      ok(near(base.state.cash, biz[id].profit) && near(base.state.research, BUSINESSES[id].baseResearch), `cosmic: a ${BUSINESSES[id].short} cycle pays cash and RP`);
    }
    ok(businessIdsFrom('robots').join() === '6,7,8,9,10,11,12' && businessIdsFrom('orbital').join() === '8,9,10,11,12' && businessIdsFrom('nope').length === 0, 'meta: ranges follow the catalogue');
    ok(near(run(6, 'm_key').buyInfo(6, 1).cost, BUSINESSES[6].baseCost * 1.18), 'meta: the key leaves the Gigafactory alone');

    const buyer = make((s) => (s.cash = 1e60));
    for (const id of COSMIC) {
      buyer.buyBusiness(id);
      buyer.hireManager(id);
    }
    ok(COSMIC.every((id) => buyer.state.businesses[id].owned === 1 && buyer.state.businesses[id].manager), 'cosmic: businesses can be bought and managers hired');
    const top = make((s) => {
      s.businesses.forEach((b) => ((b.owned = 500), (b.manager = true)));
      s.cashUpgrades = CASH_UPGRADES.map((u) => u.id);
      s.angelUpgrades = ANGEL_UPGRADES.map((u) => u.id);
      s.metaUpgrades = META_NODES.map((n) => n.id);
      s.angels = 1e15;
    });
    top.tick(1e6);
    ok(Number.isFinite(top.stats.totalPerSec) && Number.isFinite(top.state.cash) && Number.isFinite(top.state.research), 'cosmic: a maxed empire stays finite');
    ok(!formatMoney(top.stats.totalPerSec).includes('e'), `cosmic: a maxed empire is still readable (${formatMoney(top.stats.totalPerSec)}/sec)`);
  }

  // Prestige gates
  {
    const gates = CHAPTERS.filter((c) => c.minPrestiges).map((c) => `${c.id}:${c.minPrestiges}`);
    ok(gates.join() === '11:2,12:2,13:4,14:4,15:6', `gates: Cap. 10-14 ask for 2, 2, 4, 4 and 6 prestiges (${gates.join(' ')})`);
    ok(CHAPTERS.slice(0, 11).every((c) => !c.minPrestiges && chapterRequirement(c) === c.objective), 'gates: the original story has none');
    ok(ERAS.slice(6).map((e) => CHAPTERS[e.unlockChapter].minPrestiges).join() === '2,4,6', 'gates: Eras VII, VIII and IX open at 2, 4 and 6 prestiges');

    const upTo = (n: number) => CHAPTERS.slice(0, n).map((c) => c.id);
    // [chapter, prestiges, earnings, business that must be owned]
    const steps: [number, number, number, number | null][] = [
      [11, 2, 1e36, null],
      [12, 2, 2e37, 10],
      [13, 4, 1e45, null],
      [14, 4, 2e46, 11],
      [15, 6, 1e57, null],
    ];
    for (const [id, prestiges, earnings, biz] of steps) {
      const at = (p: number, met: boolean) => {
        const g = make((s) => {
          s.chapters = upTo(id);
          s.prestiges = p;
          s.totalEarnings = met || biz !== null ? earnings : earnings * 0.99;
          if (biz !== null && met) s.businesses[biz].owned = 1;
        });
        story(g);
        return g.state.chapters.includes(id);
      };
      ok(at(prestiges, true) && at(prestiges + 5, true), `gates: "${CHAPTERS[id].title}" opens at ${prestiges} prestiges`);
      ok(!at(prestiges - 1, true), `gates: ...stays locked at ${prestiges - 1}, even with the objective met`);
      ok(!at(prestiges, false), 'gates: ...and prestiges alone are not enough');
    }

    // The gate holds back the era, and the prestige that satisfies it opens it.
    const g = make((s) => {
      s.chapters = upTo(11);
      s.prestiges = 1;
      s.totalEarnings = 1e40;
    });
    story(g);
    ok(getEraFromStory(g.state.chapters) === 6, 'gates: a rich player with 1 prestige stays in Era VI');
    const wait = chapterProgress(CHAPTERS[11], g.state);
    ok(!chapterReady(CHAPTERS[11], g.state) && wait.value === 0.5 && wait.label === 'Prestigi 1/2', 'gates: progress shows the missing prestiges');
    const next = getNextEraInfo(g.state.chapters)!;
    ok(next.era.id === 7 && next.minPrestiges === 2 && next.condition.includes('2 Prestigi'), `gates: next era hint names the requirement (${next.condition})`);
    g.prestige();
    ok(g.state.prestiges === 2 && getEraFromStory(g.state.chapters) === 7, 'gates: the second prestige opens Era VII at once');
    const poor = make((s) => ((s.prestiges = 2), (s.totalEarnings = 1e35)));
    ok(near(chapterProgress(CHAPTERS[11], poor.state).value, 0.1) && chapterProgress(CHAPTERS[11], poor.state).label !== 'Prestigi 2/2', 'gates: progress shows the objective once the gate is met');
    ok(getNextEraInfo([0])!.minPrestiges === 0, 'gates: earlier eras report no gate');
  }

  // A save made when the game had 10 businesses, 6 eras and 11 chapters
  {
    const old = JSON.parse(JSON.stringify(createInitialState())) as Record<string, unknown>;
    const levels = [600, 500, 420, 350, 290, 220, 150, 100, 60, 30];
    Object.assign(old, {
      cash: 4e33,
      totalEarnings: 2e34,
      sessionEarnings: 1e34,
      angels: 9_000_000,
      angelsClaimed: 9_000_000,
      prestiges: 1,
      research: 7e9,
      totalResearch: 9e10,
      shards: 12,
      totalShards: 150,
      businesses: levels.map((owned, i) => ({ owned, progress: 0.25, running: false, manager: i < 9 })),
      cashUpgrades: ['c_script_0', 'c_dyson_0', 'r_space_1'],
      angelUpgrades: ['a_seed', 'a_orbit'],
      metaUpgrades: ['m_ramp_1', 'm_key'],
      chapters: upToEpilogue(),
      chaptersSeen: upToEpilogue(),
      storyTabSeen: 11,
      managersHiredEver: 40,
    });
    const s = sanitizeState(JSON.parse(JSON.stringify(old)));
    ok(s.businesses.length === 13 && COSMIC.every((i) => s.businesses[i].owned === 0 && !s.businesses[i].manager && s.businesses[i].progress === 0), 'migration: the 3 new businesses start at level 0');
    ok(levels.every((owned, i) => s.businesses[i].owned === owned && s.businesses[i].manager === i < 9 && s.businesses[i].progress === 0.25), 'migration: the 10 old businesses are untouched');
    ok(
      s.cash === 4e33 && s.totalEarnings === 2e34 && s.angels === 9_000_000 && s.angelsClaimed === 9_000_000 && s.prestiges === 1 && s.research === 7e9 && s.shards === 12 && s.totalShards === 150,
      'migration: currencies and prestiges are untouched'
    );
    ok(s.cashUpgrades.length === 3 && s.angelUpgrades.length === 2 && s.metaUpgrades.length === 2 && s.chapters.length === 11 && s.storyTabSeen === 11, 'migration: upgrades, meta-nodes and story are untouched');
    ok(minOwned(s) === 30 && CORE_BUSINESS_COUNT === 10, 'migration: new businesses do not cancel the "Tutti i Business" milestones');
    const g = make();
    g.state = s;
    g.notify();
    const cycle = g.stats.biz[0].cycle;
    g.state.businesses[10].owned = 1;
    g.notify();
    ok(g.stats.biz[0].cycle === cycle, 'migration: buying a cosmic business does not cancel them either');
    g.state.businesses[10].owned = 0;
    g.notify();
    story(g);
    ok(getEraFromStory(g.state.chapters) === 6 && g.pendingDialogue() === null, 'migration: the player resumes in Era VI, epilogue already seen');
    g.tick(60);
    ok(Number.isFinite(g.state.cash) && g.state.cash > 4e33, 'migration: the empire keeps producing');
    ok(sanitizeState(JSON.parse(JSON.stringify(g.state))).businesses.length === 13, 'migration: saving again keeps 13 businesses');
    ok(sanitizeState({ ...old, businesses: undefined }).businesses.length === 13 && sanitizeState({ ...old, businesses: [null, 'x'] }).businesses[0].owned === 1, 'migration: broken business lists are repaired');
  }
  function upToEpilogue(): number[] {
    return CHAPTERS.slice(0, 11).map((c) => c.id);
  }
}

// ---------- Sala dei Traguardi ----------
{
  type State = ReturnType<typeof createInitialState>;
  type Edit = (s: State) => void;
  const near = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
  const now = Date.now();
  const make = (edit: Edit = () => undefined) => {
    const g = new GameStore();
    g.state = createInitialState();
    g.state.settings.sound = false;
    edit(g.state);
    g.notify();
    const toasts: string[] = [];
    g.events.on((e) => {
      if (e.type === 'toast') toasts.push(e.text);
    });
    return { g, toasts };
  };
  const stateOf = (edit: Edit) => make(edit).g.state;
  const ach = (id: string) => ACHIEVEMENT_MAP.get(id)!;
  const allLevels = (owned: number): Edit => (s) => s.businesses.forEach((b) => (b.owned = owned));
  const reload = (s: State) => sanitizeState(JSON.parse(JSON.stringify(s)));
  const eraChapters = (era: number) => CHAPTERS.filter((c) => c.id <= ERAS[era - 1].unlockChapter).map((c) => c.id);
  const others = ACHIEVEMENTS.map((a) => a.id).filter((id) => id !== 'absolute_collector');

  // Catalogue
  ok(ACHIEVEMENTS.length === 26 && new Set(ACHIEVEMENTS.map((a) => a.id)).size === 26 && ACHIEVEMENT_MAP.size === 26, 'achievements: 26 with unique ids');
  ok(
    ['impero:6', 'cosmici:6', 'sfide:7', 'mitici:7'].join() ===
      ACHIEVEMENT_CATEGORIES.map((c) => `${c.id}:${ACHIEVEMENTS.filter((a) => a.category === c.id).length}`).join(),
    'achievements: 4 categories of 6, 6, 7 and 7'
  );
  ok(
    ['bronzo:0.02:1', 'argento:0.04:3', 'oro:0.07:8', 'singolarita:0.12:7', 'mitico:0.2:7'].join() ===
      Object.entries(ACHIEVEMENT_RARITIES).map(([id, r]) => `${id}:${r.bonus}:${ACHIEVEMENTS.filter((a) => a.rarity === id).length}`).join(),
    'achievements: 5 rarities with their bonus'
  );
  ok(ACHIEVEMENTS.every((a) => a.title && a.desc && a.icon), 'achievements: title, description and icon are always there');
  ok(ACHIEVEMENTS[25].id === 'absolute_collector', 'achievements: the collector is evaluated last');

  // Thresholds: [id, state that earns it, state that just misses it]
  const run = (minutesAgo: number, era: number, edit: Edit): Edit => (s) => {
    s.prestiges = 2;
    s.chapters = eraChapters(era);
    s.runStartAt = now - minutesAgo * 60_000;
    edit(s);
  };
  const table: [string, Edit, Edit][] = [
    ['first_prestige', (s) => (s.prestiges = 1), () => undefined],
    ['all_managers', (s) => s.businesses.forEach((b) => (b.manager = true)), (s) => s.businesses.forEach((b, i) => (b.manager = i !== 12))],
    ['missions_100', (s) => (s.missions!.completedCount = 100), (s) => (s.missions!.completedCount = 99)],
    ['events_100', (s) => (s.totalEventsCompleted = 100), (s) => (s.totalEventsCompleted = 99)],
    ['taps_5000', (s) => (s.totalTaps = 5000), (s) => (s.totalTaps = 4999)],
    ['taps_25000', (s) => (s.totalTaps = 25000), (s) => (s.totalTaps = 24999)],
    ['era_7', (s) => (s.chapters = eraChapters(7)), (s) => (s.chapters = eraChapters(6))],
    ['era_8', (s) => (s.chapters = eraChapters(8)), (s) => (s.chapters = eraChapters(7))],
    ['era_9', (s) => (s.chapters = eraChapters(9)), (s) => (s.chapters = eraChapters(8))],
    ['prestige_10', (s) => (s.prestiges = 10), (s) => (s.prestiges = 9)],
    ['prestige_25', (s) => (s.prestiges = 25), (s) => (s.prestiges = 24)],
    ['angels_1b', (s) => (s.angelsClaimed = 1e9), (s) => (s.angelsClaimed = 1e9 - 1)],
    ['purist_1t', (s) => (s.sessionEarnings = 1e12), (s) => ((s.sessionEarnings = 1e12), (s.runTaps = 1))],
    ['old_school_100m', (s) => (s.sessionEarnings = 1e8), (s) => ((s.sessionEarnings = 1e8), (s.runManagersHired = 1))],
    ['speedrun_era6', run(14.9, 6, (s) => (s.businesses[9].owned = 1)), run(15, 6, (s) => (s.businesses[9].owned = 1))],
    ['speedrun_era7', run(9.9, 7, (s) => (s.sessionEarnings = 1e36)), run(10, 7, (s) => (s.sessionEarnings = 1e36))],
    ['balanced_50', allLevels(50), (s) => (allLevels(50)(s), (s.businesses[12].owned = 49))],
    ['balanced_100', allLevels(100), (s) => (allLevels(100)(s), (s.businesses[12].owned = 99))],
    ['mad_scientist', (s) => (s.runRpEarned = 1e9), (s) => ((s.runRpEarned = 9.9e8), (s.totalResearch = 1e12))],
    ['multiverse_1vg', (s) => (s.totalEarnings = 1e63), (s) => (s.totalEarnings = 9.9e62)],
    ['eternity_50', (s) => (s.prestiges = 50), (s) => (s.prestiges = 49)],
    ['supreme_simulator', (s) => (s.businesses[12].owned = 100), (s) => (allLevels(500)(s), (s.businesses[12].owned = 99))],
    ['beyond_infinity', allLevels(250), (s) => (allLevels(250)(s), (s.businesses[0].owned = 249))],
    ['omniscient', (s) => (s.cashUpgrades = CASH_UPGRADES.map((u) => u.id)), (s) => (s.cashUpgrades = CASH_UPGRADES.slice(1).map((u) => u.id))],
    ['perfect_singularity', (s) => (s.metaUpgrades = META_NODES.map((n) => n.id)), (s) => (s.metaUpgrades = META_NODES.slice(1).map((n) => n.id))],
    ['absolute_collector', (s) => (s.unlockedAchievements = others), (s) => (s.unlockedAchievements = others.slice(1))],
  ];
  ok(table.length === 26 && new Set(table.map(([id]) => id)).size === 26, 'achievements: every threshold is tested');
  for (const [id, met, missed] of table) {
    ok(ach(id).check(stateOf(met), now) && !ach(id).check(stateOf(missed), now), `achievements: ${id} unlocks exactly at its threshold`);
  }
  ok(
    [createInitialState(), stateOf((s) => (allLevels(500)(s), (s.totalEarnings = 1e80), (s.prestiges = 99)))].every((s) =>
      ACHIEVEMENTS.every((a) => {
        const p = a.getProgress(s, now);
        return p.target > 0 && p.current >= 0 && p.current <= p.target && p.label.length > 0;
      })
    ),
    'achievements: progress is always within 0 and the target'
  );
  ok(ach('omniscient').getProgress(createInitialState()).target === 49 && ach('perfect_singularity').getProgress(createInitialState()).target === 16, 'achievements: 49 tech nodes and 16 meta-nodes');

  // Eras survive a prestige, so a speedrun has to reach the era again in the current run.
  ok(
    !ach('speedrun_era6').check(stateOf(run(0.1, 9, () => undefined)), now) &&
      !ach('speedrun_era7').check(stateOf(run(0.1, 9, (s) => (s.totalEarnings = 1e60))), now),
    'speedrun: an era unlocked in an earlier run does not count'
  );
  ok(!ach('speedrun_era6').check(stateOf((s) => ((s.chapters = eraChapters(6)), (s.businesses[9].owned = 1))), now), 'speedrun: needs at least one prestige');

  // Challenge status
  {
    const at = (id: string, edit: Edit) => ach(id).getProgress(stateOf(edit), now);
    const failed = 'Fallita in questa run — riprova al prossimo Prestigio';
    const purist = at('purist_1t', () => undefined);
    ok(purist.challengeStatus === 'active' && purist.label.startsWith('Attiva: 0 tap'), `challenge: purist is live (${purist.label})`);
    ok(at('old_school_100m', () => undefined).challengeStatus === 'active', 'challenge: old school is live');
    const live = at('speedrun_era6', run(2 + 26 / 60, 6, () => undefined));
    ok(live.challengeStatus === 'active' && live.label === 'Attiva: 12:34 rimasti', `challenge: speedrun shows the time left (${live.label})`);
    const broken: [string, Edit][] = [
      ['purist_1t', (s) => (s.runTaps = 1)],
      ['old_school_100m', (s) => (s.runManagersHired = 1)],
      ['speedrun_era6', run(15, 6, () => undefined)],
      ['speedrun_era7', run(10, 7, () => undefined)],
    ];
    for (const [id, edit] of broken) {
      const p = at(id, edit);
      ok(p.challengeStatus === 'failed' && p.label === failed, `challenge: ${id} is reported as failed`);
    }
    for (const id of ['speedrun_era6', 'speedrun_era7']) {
      const p = at(id, (s) => (s.runStartAt = now - 9e6));
      ok(p.challengeStatus === undefined && p.label === 'Richiede almeno 1 Prestigio', `challenge: ${id} asks for a prestige first`);
    }
    ok(ACHIEVEMENTS.filter((a) => a.getProgress(stateOf((s) => (s.prestiges = 1)), now).challengeStatus).length === 4, 'challenge: only the 4 run challenges have a status');
  }

  // Bonus
  {
    ok(getAchievementMultiplier([]) === 1 && getAchievementBonusPct([]) === 0, 'bonus: none without achievements');
    const some = ['first_prestige', 'all_managers', 'eternity_50'];
    ok(getAchievementBonusPct(some) === 26 && near(getAchievementMultiplier(some), 1.26), 'bonus: 2% + 4% + 20% add up');
    ok(getAchievementMultiplier([...some, ...some, 'nope']) === getAchievementMultiplier(some), 'bonus: duplicates and unknown ids are ignored');
    ok(getAchievementBonusPct(ACHIEVEMENTS.map((a) => a.id)) === 294, 'bonus: all 26 are worth +294%');

    const empire: Edit = (s) => ((s.businesses[4].owned = 10), (s.businesses[4].manager = true));
    const plain = make(empire).g;
    const boosted = make((s) => (empire(s), (s.unlockedAchievements = [...some]))).g;
    ok(near(boosted.stats.achievementBonus, 1.26) && plain.stats.achievementBonus === 1, 'bonus: exposed by the stats');
    ok(near(boosted.stats.totalPerSec, plain.stats.totalPerSec * 1.26) && near(boosted.stats.researchPerSec, plain.stats.researchPerSec * 1.26), 'bonus: applies to cash/sec and RP/sec');
    ok(near(boosted.stats.biz[4].profit, plain.stats.biz[4].profit * 1.26) && near(boosted.stats.biz[4].research, plain.stats.biz[4].research * 1.26), 'bonus: applies to every cycle');
    ok(near(boosted.tapValue(), plain.tapValue() * 1.26) && near(boosted.tapResearch(), 1.26), 'bonus: applies to tap cash and tap RP');
    ok(boosted.stats.biz[4].cycle === plain.stats.biz[4].cycle && boosted.stats.angelEff === plain.stats.angelEff, 'bonus: leaves speed and angels alone');

    const saves = new Map<string, string>();
    const real = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: { getItem: (k: string) => saves.get(k) ?? null, setItem: (k: string, v: string) => saves.set(k, v), removeItem: (k: string) => saves.delete(k) },
    });
    const away = (g: GameStore) => {
      g.state.chapters = [0];
      saves.set('silicon-empire-save-v1', JSON.stringify({ ...g.state, lastSaved: Date.now() - 3_600_000 }));
      return new GameStore().offline!;
    };
    const [a, b] = [away(plain), away(boosted)];
    ok(Math.abs(b.earned / a.earned - 1.26) < 0.001 && Math.abs(b.research / a.research - 1.26) < 0.001, 'bonus: applies to offline cash and RP');
    if (real) Object.defineProperty(globalThis, 'localStorage', real);
    else delete (globalThis as unknown as { localStorage?: unknown }).localStorage;
  }

  // Unlocking in the store
  {
    const { g, toasts } = make((s) => (s.totalTaps = 5000));
    g.tick(0.4);
    ok(g.state.unlockedAchievements.length === 0, 'unlock: the game loop checks about once a second');
    g.tick(0.7);
    ok(g.state.unlockedAchievements.join() === 'taps_5000' && toasts.join() === '🏆 Traguardo sbloccato: Polpastrelli Caldi (+4% Cash & RP)', `unlock: toast (${toasts.join()})`);
    ok(near(g.stats.achievementBonus, 1.04), 'unlock: the bonus works at once');
    g.tick(5);
    ok(g.evaluateAchievements().length === 0 && g.state.unlockedAchievements.length === 1 && toasts.length === 1, 'unlock: happens only once');

    const sweep = make((s) => {
      s.unlockedAchievements = others.filter((id) => id !== 'eternity_50' && id !== 'taps_5000');
      s.prestiges = 50;
      s.totalTaps = 5000;
    });
    ok(
      sweep.g.evaluateAchievements().join() === 'taps_5000,eternity_50,absolute_collector' && sweep.toasts.length === 3,
      'unlock: the collector follows in the same pass'
    );
    ok(new Set(sweep.g.state.unlockedAchievements).size === 26 && near(sweep.g.stats.achievementBonus, 3.94), 'unlock: all 26, no duplicates');

    const tech = make((s) => ((s.cash = Number.MAX_VALUE), (s.research = 1e20))).g;
    tech.buyAllAffordableUpgrades();
    ok(tech.evaluateAchievements().includes('omniscient'), 'unlock: buying the whole tech tree');
    const meta = make((s) => (s.shards = 1e6)).g;
    META_NODES.forEach((n) => meta.buyMetaUpgrade(n.id));
    ok(meta.evaluateAchievements().includes('perfect_singularity'), 'unlock: buying the whole Meta-Albero');
  }

  // Counters
  {
    const { g } = make((s) => (s.cash = 1e30));
    g.tapDiorama();
    g.tapDiorama();
    ok(g.state.totalTaps === 2 && g.state.runTaps === 2, 'counters: taps');
    g.resolveInstantEvent('overclock');
    g.resolveDilemma('critical_bug', 'risk', () => 0.999);
    g.resolveInstantEvent('nope');
    ok(g.state.totalEventsCompleted === 2, 'counters: events, failed risks included');
    g.hireManager(0);
    g.hireManager(0);
    ok(g.state.runManagersHired === 1, 'counters: a hire counts once');
    const hired = g.hireAllAffordableManagers();
    ok(hired > 1 && g.state.runManagersHired === 1 + hired, 'counters: bulk hires count too');
    ok(near(g.state.runRpEarned, 2) && near(g.state.totalResearch, 2), 'counters: RP of the run');
  }

  // Prestige
  {
    const { g } = make((s) => {
      s.totalEarnings = 1e12;
      s.sessionEarnings = 1e12;
      s.unlockedAchievements = ['taps_5000'];
      s.totalTaps = 6000;
      s.totalEventsCompleted = 40;
      s.missions!.completedCount = 30;
      s.runTaps = 5;
      s.runManagersHired = 4;
      s.runRpEarned = 500;
      s.runStartAt = now - 9e6;
      s.runUntracked = true;
      s.metaUpgrades = ['m_archive'];
      allLevels(50)(s);
    });
    g.prestige();
    const s = g.state;
    ok(s.prestiges === 1 && ['taps_5000', 'first_prestige'].every((id) => s.unlockedAchievements.includes(id)), 'prestige: achievements survive, and the first one is awarded');
    ok(s.unlockedAchievements.includes('balanced_50'), 'prestige: goals met right before the reset are not lost');
    ok(s.totalTaps === 6000 && s.totalEventsCompleted === 40 && g.missions.completedCount === 30, 'prestige: lifetime counters survive');
    ok(s.runTaps === 0 && s.runManagersHired === 0 && s.runRpEarned === 0 && s.runStartAt >= now && !s.runUntracked, 'prestige: run counters restart');
    ok(s.research === 10_000, 'prestige: seed RP does not count as earned in the run');
    const r = reload(s);
    ok(
      r.unlockedAchievements.join() === s.unlockedAchievements.join() && r.totalTaps === 6000 && r.totalEventsCompleted === 40 && r.missions!.completedCount === 30 && r.runStartAt === s.runStartAt,
      'prestige: everything survives a reload'
    );
  }

  // Saves
  {
    const fields = ['unlockedAchievements', 'runTaps', 'runManagersHired', 'runStartAt', 'runRpEarned', 'runUntracked', 'totalTaps', 'totalEventsCompleted'];
    const old = JSON.parse(JSON.stringify(createInitialState())) as Record<string, unknown>;
    for (const k of fields) delete old[k];
    Object.assign(old, { cash: 5e20, sessionEarnings: 1e37, totalEarnings: 2e37, prestiges: 3, angels: 7, angelsClaimed: 7, chapters: eraChapters(7) });
    (old.missions as { completedCount: number }).completedCount = 120;
    (old.businesses as { owned: number }[])[9].owned = 3;
    const s = sanitizeState(JSON.parse(JSON.stringify(old)));
    ok(
      s.unlockedAchievements.length === 0 && s.runTaps === 0 && s.runManagersHired === 0 && s.runRpEarned === 0 && s.totalTaps === 0 && s.totalEventsCompleted === 0 && s.runStartAt >= now,
      'old save: new fields get safe defaults'
    );
    ok(s.cash === 5e20 && s.totalEarnings === 2e37 && s.prestiges === 3 && s.angels === 7 && s.missions!.completedCount === 120, 'old save: nothing is lost');
    const { g } = make();
    g.state = s;
    g.notify();
    const got = g.evaluateAchievements();
    ok(['first_prestige', 'missions_100', 'era_7'].every((id) => got.includes(id)), 'old save: past feats are recognised');
    ok(!got.some((id) => ach(id).category === 'sfide'), 'old save: a run whose taps, hires and start are unknown wins no challenge');
    ok(ach('purist_1t').getProgress(reload(g.state)).challengeStatus === 'failed', 'old save: ...and says so, even after a reload');
    g.prestige();
    ok(ach('purist_1t').getProgress(g.state).challengeStatus === 'active', 'old save: challenges open at the next prestige');
    ok(!sanitizeState({ ...old, sessionEarnings: 0 }).runUntracked, 'old save: a run not started yet can be judged');

    const junk = sanitizeState({ ...old, unlockedAchievements: ['era_7', 'era_7', 'hack', 3], runTaps: -4, runManagersHired: 'x', runStartAt: Date.now() + 9e9, runRpEarned: NaN, totalTaps: 1.5, totalEventsCompleted: null });
    ok(
      junk.unlockedAchievements.join() === 'era_7' && junk.runTaps === 0 && junk.runManagersHired === 0 && junk.runStartAt <= Date.now() && junk.runRpEarned === 0 && junk.totalTaps === 1 && junk.totalEventsCompleted === 0,
      'corrupt achievement fields are sanitized'
    );
  }
}

if (fail) {
  console.error(`${fail} failing checks`);
  process.exit(1);
}
console.log('All sanity checks passed.');
