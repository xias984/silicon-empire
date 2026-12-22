import { getAchievementMultiplier } from '../data/achievements';
import { BUSINESSES, CORE_BUSINESS_COUNT } from '../data/businesses';
import { ALL_MILESTONES, BUSINESS_MILESTONES, MilestoneDef } from '../data/milestones';
import { metaBonuses } from '../data/metaTree';
import { ANGEL_UPGRADE_MAP, CASH_UPGRADE_MAP, UpgradeDef } from '../data/upgrades';
import { STORY_BONUS_PER_CHAPTER } from '../data/story';
import { ANGEL_BASE_EFF } from './math';
import type { ActiveBoost, BoostKind, BusinessStats, DerivedStats, GameState } from './types';

/** Lowest level among the ten businesses the global milestones look at. */
export function minOwned(s: GameState): number {
  let m = Infinity;
  for (const b of s.businesses.slice(0, CORE_BUSINESS_COUNT)) m = Math.min(m, b.owned);
  return Number.isFinite(m) ? m : 0;
}

export function nextMilestone(owned: number, list: MilestoneDef[] = BUSINESS_MILESTONES) {
  let prev = 0;
  for (const m of list) {
    if (owned < m.threshold) return { milestone: m, prev };
    prev = m.threshold;
  }
  return { milestone: null, prev };
}

function collectUpgrades(s: GameState): UpgradeDef[] {
  const out: UpgradeDef[] = [];
  for (const id of s.cashUpgrades) {
    const u = CASH_UPGRADE_MAP.get(id);
    if (u) out.push(u);
  }
  for (const id of s.angelUpgrades) {
    const u = ANGEL_UPGRADE_MAP.get(id);
    if (u) out.push(u);
  }
  return out;
}

/** Base cash per diorama tap, before global multipliers. */
export const TAP_BASE = 2;
/** Fraction of current cash/sec awarded per tap once production outgrows the base tap. */
export const TAP_CPS_FRACTION = 0.08;

/**
 * Cash awarded by one diorama tap: max(base, 8% of cash/sec).
 * The base scales with every global multiplier (story, angels, upgrades, global milestones).
 */
export function tapValue(stats: DerivedStats): number {
  const base = TAP_BASE * stats.globalMult;
  const v = Math.max(base, TAP_CPS_FRACTION * stats.totalPerSec);
  return Number.isFinite(v) ? v : Number.MAX_VALUE;
}

/** RP per diorama tap, before research multipliers. */
export const TAP_RESEARCH = 1;

/** Boosts still running at `now`. Tolerates states without the field. */
export function liveBoosts(boosts: ActiveBoost[] | undefined, now = Date.now()): ActiveBoost[] {
  return (boosts ?? []).filter((b) => b.endsAt > now);
}

/** Product of every running boost of one kind (1 when there are none). */
export function boostMultiplier(boosts: ActiveBoost[] | undefined, kind: BoostKind, now = Date.now()): number {
  return liveBoosts(boosts, now).reduce((m, b) => (b.kind === kind ? m * b.multiplier : m), 1);
}

/** Minimum event payout per "second of production", so events pay out before the first manager is hired. */
export const EVENT_CASH_FLOOR = 2.5;

/** Event cash worth `seconds` of production. 20 seconds = max(50 * globalMult, 20 * cash/sec). */
export function eventCash(stats: DerivedStats, seconds: number): number {
  const v = seconds * Math.max(EVENT_CASH_FLOOR * stats.globalMult, stats.totalPerSec);
  return Number.isFinite(v) ? v : Number.MAX_VALUE;
}

/** `globalMult` in the result holds permanent multipliers only; timed boosts apply to profit and cycle time. */
export function computeStats(s: GameState, now = Date.now()): DerivedStats {
  const ups = collectUpgrades(s);
  const meta = metaBonuses(s.metaUpgrades);
  let globalUp = meta.global;
  const achievementBonus = getAchievementMultiplier(s.unlockedAchievements);
  let researchMult = meta.research * achievementBonus;
  let angelEff = ANGEL_BASE_EFF;
  const bizUp = [...meta.bizProfit];
  for (const u of ups) {
    const e = u.effect;
    if (e.kind === 'global') globalUp *= e.mult;
    else if (e.kind === 'angelEff') angelEff += e.add;
    else if (e.kind === 'research') researchMult *= e.mult;
    else for (const id of e.ids) if (bizUp[id] !== undefined) bizUp[id] *= e.mult;
  }

  angelEff *= meta.angelEff;

  const lowest = minOwned(s);
  let allProfit = 1;
  let allSpeed = 1;
  for (const m of ALL_MILESTONES) {
    if (lowest >= m.threshold) {
      if (m.kind === 'profit') allProfit *= m.mult;
      else allSpeed *= m.mult;
    }
  }

  const angelMult = 1 + Math.max(0, s.angels) * angelEff;
  const storyMult = 1 + s.chapters.length * STORY_BONUS_PER_CHAPTER;
  const globalMult = globalUp * allProfit * angelMult * storyMult * achievementBonus;

  const profitBoost = boostMultiplier(s.activeBoosts, 'profit', now);
  allSpeed *= boostMultiplier(s.activeBoosts, 'speed', now);

  let totalPerSec = 0;
  let researchPerSec = 0;
  const biz: BusinessStats[] = BUSINESSES.map((def, i) => {
    const st = s.businesses[i];
    let profitMult = bizUp[i];
    let speedMult = allSpeed;
    for (const m of BUSINESS_MILESTONES) {
      if (st.owned >= m.threshold) {
        if (m.kind === 'profit') profitMult *= m.mult;
        else speedMult *= m.mult;
      }
    }
    const profit = def.revenue * st.owned * profitMult * globalMult * profitBoost;
    const cycle = def.time / speedMult;
    const perSec = cycle > 0 ? profit / cycle : 0;
    const research = def.baseResearch * st.owned * researchMult;
    if (st.manager && st.owned > 0) {
      totalPerSec += perSec;
      if (cycle > 0) researchPerSec += research / cycle;
    }
    return {
      profit: Number.isFinite(profit) ? profit : Number.MAX_VALUE,
      cycle,
      perSec: Number.isFinite(perSec) ? perSec : Number.MAX_VALUE,
      profitMult,
      speedMult,
      research,
    };
  });

  return {
    biz,
    globalMult,
    angelEff,
    angelMult,
    storyMult,
    achievementBonus,
    totalPerSec: Number.isFinite(totalPerSec) ? totalPerSec : Number.MAX_VALUE,
    researchMult,
    researchPerSec,
  };
}
