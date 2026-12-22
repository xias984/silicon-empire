import { formatMoney } from '../engine/format';
import { bulkCost } from '../engine/math';
import { computeStats, nextMilestone } from '../engine/stats';
import type { DerivedStats, GameState, Mission, MissionReward, MissionsState, MissionType } from '../engine/types';
import { BUSINESSES } from './businesses';
import type { BoostSpec } from './dioramaEvents';
import { MANAGERS } from './managers';
import { businessBaseCost } from './metaTree';
import { ANGEL_UPGRADES, canAffordUpgrade, CASH_UPGRADES } from './upgrades';

type Rng = () => number;

const MISSION_SLOTS = 2;

/** Purchases are only proposed when payable from current cash plus this many seconds of production. */
const REACH_SECONDS = 300;
/** Purchases up to this cost are always proposable, so a brand new game gets them before any production. */
const REACH_FLOOR = 1_000;
const MIN_EARN_TARGET = 100;

const TYPES: MissionType[] = ['buy_business', 'diorama_taps', 'buy_upgrade', 'hire_manager', 'claim_event', 'earn_cash'];
const REWARDS: MissionReward[] = ['cash', 'speed', 'profit'];

export const MISSION_BOOSTS: Record<'speed' | 'profit', BoostSpec & { short: string }> = {
  speed: { kind: 'speed', multiplier: 2, seconds: 60, short: 'VEL' },
  profit: { kind: 'profit', multiplier: 2, seconds: 45, short: 'PROF' },
};

const pick = <T>(list: T[], rng: Rng): T => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
const between = (min: number, max: number, rng: Rng): number => Math.min(max, min + Math.floor(rng() * (max - min + 1)));

/** Changes at every claim, so a stale id (double click) can never claim the mission that replaced it. */
const missionId = (completedCount: number, slot: number): string => `m${completedCount}-${slot}`;

/** 1234 -> 1200: keeps two significant digits. */
function roundNice(v: number): number {
  const unit = Math.pow(10, Math.max(0, Math.floor(Math.log10(v)) - 1));
  return Math.round(v / unit) * unit;
}

/** Cash reward: max(100 * globalMult, 25 * cash/sec). */
export function missionCash(stats: DerivedStats): number {
  const v = Math.max(100 * stats.globalMult, 25 * stats.totalPerSec);
  return Number.isFinite(v) ? v : Number.MAX_VALUE;
}

/** Affordable goals (next two multiples of 5, next milestone) for every owned business plus the next locked one. */
function businessGoals(s: GameState, budget: number): { bizId: number; target: number }[] {
  const lastOwned = s.businesses.reduce((last, b, i) => (b.owned > 0 ? i : last), 0);
  return BUSINESSES.slice(0, lastOwned + 2).flatMap((def, bizId) => {
    const { owned } = s.businesses[bizId];
    const next = (Math.floor(owned / 5) + 1) * 5;
    const base = businessBaseCost(bizId, s.metaUpgrades);
    const targets = new Set([next, next + 5, nextMilestone(owned).milestone?.threshold ?? next]);
    return Array.from(targets)
      .filter((target) => bulkCost(base, def.coef, owned, target - owned) <= budget)
      .map((target) => ({ bizId, target }));
  });
}

/**
 * One new mission for `slot`. Never repeats the type (hence the target) or the boost reward of `other`,
 * nor the type in `avoid`. Taps, events and cash are always possible, so there is always a candidate.
 */
export function createMission(s: GameState, slot: number, other: Mission | null, rng: Rng, avoid?: MissionType): Mission {
  // Timed boosts would inflate targets that outlive them.
  const { totalPerSec, researchPerSec } = computeStats({ ...s, activeBoosts: [] });
  const budget = Math.max(REACH_FLOOR, s.cash + totalPerSec * REACH_SECONDS);
  const researchBudget = s.research + researchPerSec * REACH_SECONDS;
  const goals = businessGoals(s, budget);

  const types: MissionType[] = ['diorama_taps', 'claim_event', 'earn_cash'];
  if (goals.length > 0) types.push('buy_business');
  if (
    CASH_UPGRADES.some((u) => !s.cashUpgrades.includes(u.id) && canAffordUpgrade(u, budget, researchBudget)) ||
    ANGEL_UPGRADES.some((u) => !s.angelUpgrades.includes(u.id) && u.cost <= s.angels)
  ) {
    types.push('buy_upgrade');
  }
  if (MANAGERS.some((m) => !s.businesses[m.businessId].manager && m.cost <= budget)) types.push('hire_manager');

  const m: Mission = {
    id: missionId(s.missions?.completedCount ?? 0, slot),
    type: pick(types.filter((t) => t !== other?.type && t !== avoid), rng),
    target: 1,
    progress: 0,
    reward: pick(REWARDS.filter((r) => r === 'cash' || r !== other?.reward), rng),
  };
  if (m.type === 'buy_business') {
    const goal = pick(goals, rng);
    m.bizId = goal.bizId;
    m.target = goal.target;
    m.progress = s.businesses[goal.bizId].owned;
  } else if (m.type === 'diorama_taps') {
    m.target = between(15, 25, rng);
  } else if (m.type === 'earn_cash') {
    m.target = roundNice(Math.min(1e300, Math.max(MIN_EARN_TARGET, totalPerSec * (30 + rng() * 20))));
  }
  return m;
}

export function createMissions(s: GameState, rng: Rng = Math.random): MissionsState {
  const first = createMission(s, 0, null, rng);
  return { slots: [first, createMission(s, 1, first, rng)], completedCount: s.missions?.completedCount ?? 0 };
}

export const missionDone = (m: Mission): boolean => m.progress >= m.target;

export function missionTitle(m: Mission): string {
  switch (m.type) {
    case 'buy_business':
      return `Porta ${BUSINESSES[m.bizId ?? 0].name} a ${m.target}`;
    case 'diorama_taps':
      return `Fai ${m.target} tap sul diorama`;
    case 'buy_upgrade':
      return 'Sblocca 1 upgrade o nodo Tech';
    case 'hire_manager':
      return 'Assumi 1 Manager';
    case 'claim_event':
      return 'Cattura 1 evento nel diorama';
    case 'earn_cash':
      return `Incassa ${formatMoney(m.target)}`;
  }
}

export function missionProgressLabel(m: Mission): string {
  const fmt = m.type === 'earn_cash' ? formatMoney : String;
  return `${fmt(m.progress)}/${fmt(m.target)}`;
}

/** "⚡ ×2 VEL 60s", "⚡ ×2 PROF 45s" or "+$...". */
export function missionRewardLabel(reward: MissionReward, stats: DerivedStats): string {
  if (reward === 'cash') return `+${formatMoney(missionCash(stats))}`;
  const b = MISSION_BOOSTS[reward];
  return `⚡ ×${b.multiplier} ${b.short} ${b.seconds}s`;
}

function sanitizeMission(raw: unknown, s: GameState, id: string): Mission | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const type = TYPES.find((t) => t === r.type);
  const reward = REWARDS.find((x) => x === r.reward);
  const { target, progress, bizId } = r;
  if (!type || !reward) return null;
  if (typeof target !== 'number' || !Number.isFinite(target) || target < 1) return null;
  const m: Mission = {
    id,
    type,
    target,
    progress: typeof progress === 'number' && progress > 0 ? Math.min(target, progress) : 0,
    reward,
  };
  if (type === 'buy_business') {
    if (typeof bizId !== 'number' || !s.businesses[bizId]) return null;
    m.bizId = bizId;
    m.progress = Math.min(target, Math.max(m.progress, s.businesses[bizId].owned));
  }
  return m;
}

/** Restore missions from an untrusted save; missing, broken or duplicate slots get a fresh mission. */
export function sanitizeMissions(raw: unknown, s: GameState, rng: Rng = Math.random): MissionsState {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const count = r.completedCount;
  const completedCount = typeof count === 'number' && Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  const saved = Array.isArray(r.slots) ? (r.slots as unknown[]) : [];
  const state: GameState = { ...s, missions: { slots: [], completedCount } };

  const kept = Array.from({ length: MISSION_SLOTS }, (_, i) => sanitizeMission(saved[i], s, missionId(completedCount, i)));
  if (kept[0] && kept[0].type === kept[1]?.type) kept[1] = null;
  const first = kept[0] ?? createMission(state, 0, kept[1], rng);
  const second = kept[1] ?? createMission(state, 1, first, rng);
  return { slots: [first, second], completedCount };
}
