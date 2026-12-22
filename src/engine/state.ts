import { ACHIEVEMENT_MAP } from '../data/achievements';
import { BUSINESSES } from '../data/businesses';
import { createMissions, sanitizeMissions } from '../data/missions';
import { META_NODE_MAP } from '../data/metaTree';
import { CHAPTERS } from '../data/story';
import { CASH_UPGRADE_MAP, ANGEL_UPGRADE_MAP } from '../data/upgrades';
import { migrateAngelsClaimed } from './math';
import type { ActiveBoost, BusinessState, BuyMode, GameState } from './types';

/** 2: long-game economy (new Angel curve), RP and Frammenti di Singolarità. */
export const SAVE_VERSION = 2;

export function freshBusinesses(): BusinessState[] {
  return BUSINESSES.map((_, i) => ({
    owned: i === 0 ? 1 : 0,
    progress: 0,
    running: false,
    manager: false,
  }));
}

/** Counters that restart with every run. */
export function freshRun(now = Date.now()) {
  return { runTaps: 0, runManagersHired: 0, runStartAt: now, runRpEarned: 0, runUntracked: false };
}

export function createInitialState(now = Date.now(), rng: () => number = Math.random): GameState {
  const s: GameState = {
    version: SAVE_VERSION,
    cash: 0,
    sessionEarnings: 0,
    totalEarnings: 0,
    angels: 0,
    angelsClaimed: 0,
    prestiges: 0,
    businesses: freshBusinesses(),
    cashUpgrades: [],
    angelUpgrades: [],
    chapters: [],
    chaptersSeen: [],
    storyTabSeen: 0,
    managersHiredEver: 0,
    buyMode: 1,
    settings: { sound: true, crt: true },
    lastSaved: now,
    startedAt: now,
    playTime: 0,
    activeBoosts: [],
    research: 0,
    totalResearch: 0,
    shards: 0,
    totalShards: 0,
    metaUpgrades: [],
    autoBuyEnabled: false,
    unlockedAchievements: [],
    totalTaps: 0,
    totalEventsCompleted: 0,
    ...freshRun(now),
  };
  s.missions = createMissions(s, rng);
  return s;
}

const num = (v: unknown, fallback = 0, min = 0): number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min ? v : fallback;

const bool = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);

const uniqStrings = (v: unknown, valid: (s: string) => boolean): string[] =>
  Array.isArray(v) ? Array.from(new Set(v.filter((x): x is string => typeof x === 'string' && valid(x)))) : [];

const uniqInts = (v: unknown, max: number): number[] =>
  Array.isArray(v)
    ? Array.from(
        new Set(v.filter((x): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x < max))
      ).sort((a, b) => a - b)
    : [];

/** Longest boost a save may carry; guards against clock changes and edited saves. */
const MAX_BOOST_MS = 120_000;

function sanitizeBoosts(v: unknown, now = Date.now()): ActiveBoost[] {
  if (!Array.isArray(v)) return [];
  const byId = new Map<string, ActiveBoost>();
  for (const x of v as unknown[]) {
    if (!x || typeof x !== 'object') continue;
    const { id, label, kind, multiplier, endsAt } = x as Record<string, unknown>;
    if (typeof id !== 'string' || typeof label !== 'string') continue;
    if (kind !== 'profit' && kind !== 'speed' && kind !== 'tap') continue;
    if (typeof multiplier !== 'number' || !(multiplier >= 1 && multiplier <= 10)) continue;
    if (typeof endsAt !== 'number' || !(endsAt > now && endsAt <= now + MAX_BOOST_MS)) continue;
    byId.set(id, { id, label, kind, multiplier, endsAt });
  }
  return Array.from(byId.values());
}

/** Merge an untrusted parsed object into a valid GameState. */
export function sanitizeState(raw: unknown, rng: () => number = Math.random): GameState {
  if (!raw || typeof raw !== 'object') return createInitialState(Date.now(), rng);
  const r = raw as Record<string, unknown>;
  const rb = Array.isArray(r.businesses) ? (r.businesses as unknown[]) : [];
  // Built from the catalogue, so a save made with fewer businesses gets the new ones at level 0.
  const businesses = BUSINESSES.map((_, i) => {
    const b = (rb[i] && typeof rb[i] === 'object' ? rb[i] : {}) as Record<string, unknown>;
    const owned = Math.floor(num(b.owned, i === 0 ? 1 : 0));
    return {
      owned: i === 0 ? Math.max(1, owned) : owned,
      progress: Math.min(1, num(b.progress, 0)),
      running: bool(b.running, false),
      manager: bool(b.manager, false),
    };
  });
  const settings = (r.settings && typeof r.settings === 'object' ? r.settings : {}) as Record<string, unknown>;
  const buyModeRaw = r.buyMode;
  const buyMode: BuyMode =
    buyModeRaw === 1 || buyModeRaw === 10 || buyModeRaw === 100 || buyModeRaw === 'max' ? buyModeRaw : 1;
  const chapters = uniqInts(r.chapters, CHAPTERS.length);
  const angels = Math.floor(num(r.angels));
  // Old saves keep every active angel; only the "already claimed" counter moves to the new curve,
  // so it can be lower than the active angels.
  const claimedRaw = Math.floor(num(r.angelsClaimed, angels));
  const angelsClaimed = num(r.version, 1) < 2 ? migrateAngelsClaimed(Math.max(angels, claimedRaw)) : claimedRaw;
  const research = num(r.research);
  const shards = Math.floor(num(r.shards));
  const sessionEarnings = num(r.sessionEarnings);
  const now = Date.now();
  const s: GameState = {
    version: SAVE_VERSION,
    cash: num(r.cash),
    sessionEarnings,
    totalEarnings: num(r.totalEarnings),
    angels,
    angelsClaimed,
    prestiges: Math.floor(num(r.prestiges)),
    businesses,
    cashUpgrades: uniqStrings(r.cashUpgrades, (id) => CASH_UPGRADE_MAP.has(id)),
    angelUpgrades: uniqStrings(r.angelUpgrades, (id) => ANGEL_UPGRADE_MAP.has(id)),
    chapters,
    chaptersSeen: uniqInts(r.chaptersSeen, CHAPTERS.length),
    storyTabSeen: Math.min(chapters.length, Math.floor(num(r.storyTabSeen))),
    managersHiredEver: Math.floor(num(r.managersHiredEver)),
    buyMode,
    settings: { sound: bool(settings.sound, true), crt: bool(settings.crt, true) },
    lastSaved: num(r.lastSaved, Date.now()),
    startedAt: num(r.startedAt, Date.now()),
    playTime: num(r.playTime),
    activeBoosts: sanitizeBoosts(r.activeBoosts),
    research,
    totalResearch: Math.max(research, num(r.totalResearch)),
    shards,
    totalShards: Math.max(shards, Math.floor(num(r.totalShards))),
    metaUpgrades: uniqStrings(r.metaUpgrades, (id) => META_NODE_MAP.has(id)),
    autoBuyEnabled: bool(r.autoBuyEnabled, false),
    unlockedAchievements: uniqStrings(r.unlockedAchievements, (id) => ACHIEVEMENT_MAP.has(id)),
    totalTaps: Math.floor(num(r.totalTaps)),
    totalEventsCompleted: Math.floor(num(r.totalEventsCompleted)),
    runTaps: Math.floor(num(r.runTaps)),
    runManagersHired: Math.floor(num(r.runManagersHired)),
    runStartAt: Math.min(now, num(r.runStartAt, now)),
    runRpEarned: num(r.runRpEarned),
    runUntracked: bool(r.runUntracked, r.runStartAt === undefined && sessionEarnings > 0),
  };
  s.missions = sanitizeMissions(r.missions, s, rng);
  return s;
}
