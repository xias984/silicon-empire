import { useSyncExternalStore } from 'react';
import { ACHIEVEMENT_RARITIES, ACHIEVEMENTS } from '../data/achievements';
import { BUSINESSES } from '../data/businesses';
import { ManagerDef, MANAGERS } from '../data/managers';
import { ALL_MILESTONES, BUSINESS_MILESTONES, milestoneLabel } from '../data/milestones';
import {
  ANGEL_UPGRADES,
  ANGEL_UPGRADE_MAP,
  byUpgradeCost,
  canAffordUpgrade,
  CASH_UPGRADES,
  CASH_UPGRADE_MAP,
  UpgradeDef,
} from '../data/upgrades';
import { getEraFromStory } from '../data/eras';
import { businessBaseCost, META_NODE_MAP, metaBonuses, metaNodeState } from '../data/metaTree';
import { CHAPTERS, chapterReady } from '../data/story';
import { describeOutcome, DIORAMA_EVENT_MAP, extendBoosts } from '../data/dioramaEvents';
import type { BoostSpec, DioramaEvent, EventOutcome } from '../data/dioramaEvents';
import {
  createMission,
  createMissions,
  MISSION_BOOSTS,
  missionCash,
  missionDone,
  missionRewardLabel,
} from '../data/missions';
import { playAchievement, playSfx, setSoundEnabled, Sfx } from './audio';
import { EventBus, ToastTone } from './events';
import { formatMoney, formatNumber } from './format';
import { bulkCost, claimableAngels, claimableShards, maxAffordable, safeNum } from './math';
import { clearStorage, exportSave, importSave, loadFromStorage, saveToStorage } from './save';
import { createInitialState, freshBusinesses, freshRun } from './state';
import { boostMultiplier, computeStats, eventCash, liveBoosts, minOwned, TAP_RESEARCH, tapValue } from './stats';
import type {
  BuyMode,
  DerivedStats,
  GameState,
  MissionReward,
  MissionsState,
  MissionType,
  OfflineReport,
} from './types';

const AUTOSAVE_MS = 5000;
const NOTIFY_MS = 100;
const STORY_CHECK_MS = 250;
const MAX_OFFLINE_SECONDS = 7 * 24 * 3600;
/** Seconds between two auto-buyer passes. */
const AUTO_BUY_SECONDS = 0.5;
/** A level may cost at most this share of the cash, so the auto-buyer never blocks saving for bigger goals. */
export const AUTO_BUY_CASH_SHARE = 0.5;
const AUTO_BUY_MAX_LEVELS = 200;
/** Seconds between two checks of the achievements. */
const ACHIEVEMENT_SECONDS = 1;

export interface BuyInfo {
  qty: number;
  cost: number;
  affordable: boolean;
}

export interface EventResult {
  cash: number;
  /** False only when a risky choice went wrong. */
  success: boolean;
}

export interface MissionResult {
  reward: MissionReward;
  /** 0 for boost rewards. */
  cash: number;
}

/** What one "buy all" click can pay for: cheapest first, until the cash runs out. */
function cheapestWithin<T extends { cost: number }>(items: T[], cash: number): T[] {
  const picked: T[] = [];
  for (const item of [...items].sort((a, b) => a.cost - b.cost)) {
    if (cash < item.cost) break;
    cash -= item.cost;
    picked.push(item);
  }
  return picked;
}

/** Same rule for Cash upgrades, which may need RP too. One that only lacks RP is skipped, not a stop. */
function upgradesWithin(items: UpgradeDef[], cash: number, research: number): UpgradeDef[] {
  const picked: UpgradeDef[] = [];
  for (const u of [...items].sort(byUpgradeCost)) {
    if (cash < u.cost) break;
    if (!canAffordUpgrade(u, cash, research)) continue;
    cash -= u.cost;
    research -= u.researchCost ?? 0;
    picked.push(u);
  }
  return picked;
}

export class GameStore {
  state: GameState;
  stats: DerivedStats;
  offline: OfflineReport | null = null;
  readonly events = new EventBus();
  /** Rolls new missions; replaceable in tests. */
  rng: () => number = Math.random;

  private version = 0;
  private listeners = new Set<() => void>();
  private lastNotify = 0;
  private lastSave = 0;
  private lastStoryCheck = 0;
  private rafId = 0;
  private lastFrame = 0;
  private autoBuyClock = 0;
  private achievementClock = 0;

  constructor() {
    const loaded = loadFromStorage();
    this.state = loaded ?? createInitialState();
    this.stats = computeStats(this.state);
    setSoundEnabled(this.state.settings.sound);
    if (loaded) this.applyOffline();
    this.checkStory(true);
  }

  // ---------------- subscription ----------------
  subscribe = (l: () => void): (() => void) => {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  };

  getVersion = (): number => this.version;

  notify(): void {
    this.stats = computeStats(this.state);
    this.version++;
    this.lastNotify = performance.now();
    this.listeners.forEach((l) => l());
  }

  sfx(name: Sfx): void {
    if (this.state.settings.sound) playSfx(name);
  }

  toast(text: string, tone: ToastTone = 'info'): void {
    this.events.emit({ type: 'toast', text, tone });
  }

  // ---------------- loop ----------------
  start(): void {
    if (this.rafId) return;
    this.lastFrame = performance.now();
    this.lastSave = this.lastFrame;
    const frame = (now: number) => {
      const dt = Math.min(Math.max(0, (now - this.lastFrame) / 1000), MAX_OFFLINE_SECONDS);
      this.lastFrame = now;
      this.tick(dt);
      if (now - this.lastStoryCheck > STORY_CHECK_MS) {
        this.lastStoryCheck = now;
        this.checkStory(false);
      }
      if (now - this.lastSave > AUTOSAVE_MS) {
        this.lastSave = now;
        this.save();
      }
      if (now - this.lastNotify > NOTIFY_MS) this.notify();
      this.rafId = requestAnimationFrame(frame);
    };
    this.rafId = requestAnimationFrame(frame);
  }

  stop(): void {
    cancelAnimationFrame(this.rafId);
    this.rafId = 0;
  }

  /** `countsForMissions` is false for offline earnings and mission rewards. */
  private earn(amount: number, countsForMissions = true): void {
    const a = safeNum(amount);
    if (a <= 0) return;
    const s = this.state;
    s.cash = safeNum(s.cash + a);
    s.sessionEarnings = safeNum(s.sessionEarnings + a);
    s.totalEarnings = safeNum(s.totalEarnings + a);
    if (countsForMissions) this.trackMission('earn_cash', a);
  }

  private gainResearch(amount: number): void {
    const a = safeNum(amount);
    const s = this.state;
    s.research = safeNum(s.research + a);
    s.totalResearch = safeNum(s.totalResearch + a);
    s.runRpEarned = safeNum(s.runRpEarned + a);
  }

  tick(dt: number, now = Date.now()): void {
    if (!(dt > 0)) return;
    this.advance(dt, now);
    this.autoBuyClock += dt;
    if (this.autoBuyClock >= AUTO_BUY_SECONDS) {
      this.autoBuyClock = 0;
      this.autoBuy();
    }
    this.achievementClock += dt;
    if (this.achievementClock >= ACHIEVEMENT_SECONDS) {
      this.achievementClock = 0;
      this.evaluateAchievements();
    }
  }

  private advance(dt: number, now: number): void {
    const s = this.state;
    s.playTime += dt;
    const expired = s.activeBoosts.filter((b) => b.endsAt <= now);
    if (expired.length === 0) {
      this.produce(dt, this.stats);
      return;
    }
    // A frame can span minutes after the browser tab was hidden: only pay each boost up to its expiry.
    let from = now - dt * 1000;
    for (const end of expired.map((b) => b.endsAt).sort((a, b) => a - b)) {
      if (end <= from) continue;
      this.produce((end - from) / 1000, computeStats(s, from));
      from = end;
    }
    s.activeBoosts = liveBoosts(s.activeBoosts, now);
    this.stats = computeStats(s, now);
    this.produce((now - from) / 1000, this.stats);
  }

  private produce(dt: number, stats: DerivedStats): void {
    if (!(dt > 0)) return;
    const s = this.state;
    for (let i = 0; i < s.businesses.length; i++) {
      const b = s.businesses[i];
      if (b.owned <= 0) continue;
      const { cycle, profit, research } = stats.biz[i];
      if (!(cycle > 0)) continue;
      if (b.manager) {
        b.progress += dt / cycle;
        if (b.progress >= 1) {
          const cycles = Math.floor(b.progress);
          b.progress -= cycles;
          if (!Number.isFinite(b.progress) || b.progress < 0) b.progress = 0;
          const amount = profit * cycles;
          this.earn(amount);
          this.gainResearch(research * cycles);
          this.events.emit({ type: 'earn', biz: i, amount, cycles });
        }
      } else if (b.running) {
        b.progress += dt / cycle;
        if (b.progress >= 1) {
          b.progress = 0;
          b.running = false;
          this.earn(profit);
          this.gainResearch(research);
          this.events.emit({ type: 'earn', biz: i, amount: profit, cycles: 1 });
        }
      }
    }
  }

  private applyOffline(): void {
    const s = this.state;
    const elapsed = Math.min(MAX_OFFLINE_SECONDS, Math.max(0, (Date.now() - s.lastSaved) / 1000));
    if (elapsed < 5) return;
    const stats = computeStats(s);
    let earned = stats.totalPerSec * elapsed;
    let research = stats.researchPerSec * elapsed;
    // Finish manual cycles that were in progress when the game was closed.
    s.businesses.forEach((b, i) => {
      if (!b.manager && b.running && b.owned > 0) {
        const remaining = (1 - b.progress) * stats.biz[i].cycle;
        if (elapsed >= remaining) {
          earned += stats.biz[i].profit;
          research += stats.biz[i].research;
          b.running = false;
          b.progress = 0;
        } else {
          b.progress += elapsed / stats.biz[i].cycle;
        }
      }
    });
    const { offline } = metaBonuses(s.metaUpgrades);
    earned = safeNum(earned * offline);
    research = safeNum(research * offline);
    this.gainResearch(research);
    if (earned > 0) {
      this.earn(earned, false);
      if (elapsed >= 30) this.offline = { seconds: elapsed, earned, research };
    }
    s.lastSaved = Date.now();
  }

  dismissOffline(): void {
    this.offline = null;
    this.notify();
  }

  // ---------------- story ----------------
  private checkStory(silent: boolean): void {
    const s = this.state;
    let changed = false;
    for (const ch of CHAPTERS) {
      if (s.chapters.includes(ch.id)) continue;
      if (!chapterReady(ch, s)) break; // chapters unlock in order
      s.chapters.push(ch.id);
      changed = true;
      this.events.emit({ type: 'chapter', id: ch.id });
      if (!silent || ch.id > 0) {
        this.toast(`Nuovo capitolo: ${ch.title}`, 'story');
        this.sfx('story');
      }
    }
    if (changed) {
      this.save();
      this.notify();
    }
  }

  pendingDialogue(): number | null {
    const s = this.state;
    for (const id of s.chapters) if (!s.chaptersSeen.includes(id)) return id;
    return null;
  }

  markChapterSeen(id: number): void {
    if (!this.state.chaptersSeen.includes(id)) this.state.chaptersSeen.push(id);
    this.save();
    this.notify();
  }

  markStoryTabSeen(): void {
    if (this.state.storyTabSeen !== this.state.chapters.length) {
      this.state.storyTabSeen = this.state.chapters.length;
      this.notify();
    }
  }

  // ---------------- achievements ----------------
  /**
   * Unlock every achievement whose goal is met; returns the new ids. The game loop calls it once a second, which
   * covers every action: only a Prestige wipes a run, so prestige() checks right before the reset too.
   */
  evaluateAchievements(): string[] {
    const s = this.state;
    const unlocked: string[] = [];
    // In catalogue order: "Collezionista Assoluto" comes last and sees the ones unlocked in this very pass.
    for (const a of ACHIEVEMENTS) {
      if (s.unlockedAchievements.includes(a.id) || !a.check(s)) continue;
      s.unlockedAchievements.push(a.id);
      unlocked.push(a.id);
      const pct = Math.round(ACHIEVEMENT_RARITIES[a.rarity].bonus * 100);
      this.toast(`🏆 Traguardo sbloccato: ${a.title} (+${pct}% Cash & RP)`, 'milestone');
    }
    if (unlocked.length > 0) {
      if (s.settings.sound) playAchievement();
      this.notify();
      this.save();
    }
    return unlocked;
  }

  // ---------------- businesses ----------------
  clickBusiness(i: number): void {
    const b = this.state.businesses[i];
    if (!b || b.owned <= 0) return;
    if (b.manager) return;
    if (!b.running) {
      b.running = true;
      b.progress = 0;
      this.sfx('click');
      this.notify();
    }
  }

  /** Cash one diorama tap would award right now. */
  tapValue(): number {
    const s = this.state;
    return safeNum(tapValue(this.stats) * boostMultiplier(s.activeBoosts, 'tap') * metaBonuses(s.metaUpgrades).tap);
  }

  /** RP one diorama tap would award right now. */
  tapResearch(): number {
    return safeNum(TAP_RESEARCH * this.stats.researchMult * metaBonuses(this.state.metaUpgrades).tap);
  }

  /** Active income: tap the empire diorama. Returns the amount earned. */
  tapDiorama(): number {
    const amount = this.tapValue();
    this.earn(amount);
    this.gainResearch(this.tapResearch());
    this.state.totalTaps += 1;
    this.state.runTaps += 1;
    this.trackMission('diorama_taps');
    this.sfx('click');
    this.notify();
    return amount;
  }

  // ---------------- missions ----------------
  get missions(): MissionsState {
    return (this.state.missions ??= createMissions(this.state, this.rng));
  }

  private trackMission(type: MissionType, amount = 1): void {
    for (const m of this.missions.slots) {
      if (m.type === type) m.progress = Math.min(m.target, m.progress + amount);
    }
  }

  /** Award a completed mission and refill its slot. Returns null when the id is unknown or not completed yet. */
  claimMission(missionId: string, now = Date.now()): MissionResult | null {
    const s = this.state;
    const missions = this.missions;
    const slot = missions.slots.findIndex((m) => m.id === missionId);
    if (slot < 0 || !missionDone(missions.slots[slot])) return null;

    const { reward, type } = missions.slots[slot];
    const stats = computeStats(s, now);
    const label = missionRewardLabel(reward, stats);
    let cash = 0;
    if (reward === 'cash') {
      cash = missionCash(stats);
      this.earn(cash, false);
    } else {
      this.addBoost('mission', 'Missione Lampo', MISSION_BOOSTS[reward], now);
    }
    missions.completedCount += 1;
    missions.slots[slot] = createMission(s, slot, missions.slots[1 - slot], this.rng, type);
    this.toast(`Missione completata! ${label}`, 'good');
    this.sfx('jackpot');
    this.notify();
    this.save();
    return { reward, cash };
  }

  // ---------------- diorama events ----------------
  /** Start a timed boost; the same source refreshes its boost instead of stacking. */
  private addBoost(source: string, label: string, b: BoostSpec, now: number): void {
    const id = `${source}:${b.kind}`;
    this.state.activeBoosts = [
      ...liveBoosts(this.state.activeBoosts, now).filter((x) => x.id !== id),
      { id, label, kind: b.kind, multiplier: b.multiplier, endsAt: now + b.seconds * 1000 },
    ];
  }

  /** An event outcome with the permanent boost duration bonus applied. */
  private withMeta(outcome: EventOutcome): EventOutcome {
    return extendBoosts(outcome, metaBonuses(this.state.metaUpgrades).eventDuration);
  }

  /** Pay out an outcome: cash now, plus timed boosts. */
  private applyOutcome(ev: DioramaEvent, outcome: EventOutcome, now: number): number {
    const cash = outcome.cashSeconds ? eventCash(computeStats(this.state, now), outcome.cashSeconds) : 0;
    this.earn(cash);
    this.trackMission('claim_event');
    this.state.totalEventsCompleted += 1;
    for (const b of outcome.boosts ?? []) this.addBoost(ev.id, ev.name, b, now);
    return cash;
  }

  private outcomeText(ev: DioramaEvent, outcome: EventOutcome, cash: number): string {
    const pays = outcome.cashSeconds || outcome.boosts?.length;
    return pays ? `${ev.name}: ${describeOutcome(outcome, () => formatMoney(cash))}! ${outcome.line}` : outcome.line;
  }

  /** Collect an instant event. Returns null if the id is not an instant event. */
  resolveInstantEvent(id: string, now = Date.now()): EventResult | null {
    const ev = DIORAMA_EVENT_MAP.get(id);
    if (!ev || ev.type !== 'instant') return null;
    const outcome = this.withMeta(ev.outcome);
    const cash = this.applyOutcome(ev, outcome, now);
    this.toast(this.outcomeText(ev, outcome, cash), 'good');
    this.sfx('event');
    this.notify();
    this.save();
    return { cash, success: true };
  }

  /** Answer a dilemma. `rng` is only rolled for the risky choice, which succeeds when it is below the event chance. */
  resolveDilemma(
    id: string,
    choice: 'safe' | 'risk',
    rng: () => number = Math.random,
    now = Date.now()
  ): EventResult | null {
    const ev = DIORAMA_EVENT_MAP.get(id);
    if (!ev || ev.type !== 'dilemma') return null;
    const success = choice === 'safe' || rng() < ev.risk.chance;
    const outcome = this.withMeta(choice === 'safe' ? ev.safe.outcome : success ? ev.risk.success : ev.risk.failure);
    const cash = this.applyOutcome(ev, outcome, now);
    this.toast(this.outcomeText(ev, outcome, cash), !success ? 'error' : choice === 'risk' ? 'milestone' : 'good');
    this.sfx(!success ? 'fail' : choice === 'risk' ? 'jackpot' : 'event');
    this.notify();
    this.save();
    return { cash, success };
  }

  buyInfo(i: number, mode: BuyMode = this.state.buyMode): BuyInfo {
    const { coef } = BUSINESSES[i];
    const base = businessBaseCost(i, this.state.metaUpgrades);
    const owned = this.state.businesses[i].owned;
    const cash = this.state.cash;
    if (mode === 'max') {
      const qty = maxAffordable(base, coef, owned, cash);
      if (qty <= 0) return { qty: 1, cost: bulkCost(base, coef, owned, 1), affordable: false };
      return { qty, cost: bulkCost(base, coef, owned, qty), affordable: true };
    }
    const cost = bulkCost(base, coef, owned, mode);
    return { qty: mode, cost, affordable: Number.isFinite(cost) && cost <= cash };
  }

  buyBusiness(i: number): void {
    const info = this.buyInfo(i);
    if (!info.affordable || info.qty <= 0) {
      this.sfx('error');
      return;
    }
    this.sfx('buy');
    this.addLevels(i, info.qty, info.cost);
    this.notify();
    this.checkStory(false);
  }

  /** Pay for `qty` levels and celebrate the milestones they reach. */
  private addLevels(i: number, qty: number, cost: number): void {
    const s = this.state;
    const b = s.businesses[i];
    const before = b.owned;
    const minBefore = minOwned(s);
    s.cash = Math.max(0, s.cash - cost);
    b.owned += qty;
    for (const m of this.missions.slots) {
      if (m.type === 'buy_business' && m.bizId === i) m.progress = Math.min(m.target, Math.max(m.progress, b.owned));
    }
    if (before === 0) this.toast(`${BUSINESSES[i].name} sbloccato!`, 'good');

    for (const m of BUSINESS_MILESTONES) {
      if (before < m.threshold && b.owned >= m.threshold) {
        const text = `${BUSINESSES[i].short} ${m.threshold}: ${milestoneLabel(m)}!`;
        this.events.emit({ type: 'milestone', biz: i, text });
        this.toast(text, 'milestone');
        this.sfx('milestone');
      }
    }
    const minAfter = minOwned(s);
    for (const m of ALL_MILESTONES) {
      if (minBefore < m.threshold && minAfter >= m.threshold) {
        const text = `Tutti i Business I–VI a ${m.threshold}: ${milestoneLabel(m)} globale!`;
        this.events.emit({ type: 'milestone', biz: null, text });
        this.toast(text, 'milestone');
        this.sfx('milestone');
      }
    }
  }

  // ---------------- auto-buyer ----------------
  get autoBuyUnlocked(): boolean {
    return metaBonuses(this.state.metaUpgrades).autoBuy;
  }

  toggleAutoBuy(): void {
    if (!this.autoBuyUnlocked) return;
    this.state.autoBuyEnabled = !this.state.autoBuyEnabled;
    this.sfx('click');
    this.notify();
    this.save();
  }

  /**
   * One auto-buyer pass: buy single levels, best payback first, while a level costs at most half of the cash.
   * A business not owned yet is unlocked as soon as the cash covers it. Returns the levels bought.
   */
  autoBuy(): number {
    const s = this.state;
    if (!s.autoBuyEnabled || !this.autoBuyUnlocked) return 0;
    const lastOwned = s.businesses.reduce((last, b, i) => (b.owned > 0 ? i : last), 0);
    const reach = BUSINESSES.slice(0, lastOwned + 2).map((def) => ({ def, base: businessBaseCost(def.id, s.metaUpgrades) }));
    let bought = 0;
    while (bought < AUTO_BUY_MAX_LEVELS) {
      let best = -1;
      let bestCost = 0;
      let bestScore = 0;
      for (const { def, base } of reach) {
        const { owned } = s.businesses[def.id];
        const cost = bulkCost(base, def.coef, owned, 1);
        if (cost > s.cash * (owned > 0 ? AUTO_BUY_CASH_SHARE : 1)) continue;
        const { profitMult, cycle } = this.stats.biz[def.id];
        const score = owned > 0 ? (def.revenue * profitMult) / (cycle * cost) : Infinity;
        if (score > bestScore) {
          best = def.id;
          bestCost = cost;
          bestScore = score;
        }
      }
      if (best < 0) break;
      this.addLevels(best, 1, bestCost);
      bought++;
    }
    if (bought > 0) this.notify();
    return bought;
  }

  // ---------------- managers ----------------
  canHire(id: number): boolean {
    const m = MANAGERS[id];
    return !this.state.businesses[m.businessId].manager && this.state.cash >= m.cost;
  }

  hireManager(id: number): void {
    const m = MANAGERS[id];
    const b = this.state.businesses[m.businessId];
    if (b.manager) return;
    if (this.state.cash < m.cost) {
      this.sfx('error');
      return;
    }
    this.state.cash -= m.cost;
    b.manager = true;
    b.running = false;
    this.state.managersHiredEver += 1;
    this.state.runManagersHired += 1;
    this.trackMission('hire_manager');
    this.sfx('hire');
    this.toast(`${m.name} assunto!`, 'good');
    this.notify();
    this.checkStory(false);
    this.save();
  }

  /** Managers that hireAllAffordableManagers() would hire right now. */
  hireableManagers(): ManagerDef[] {
    const s = this.state;
    return cheapestWithin(MANAGERS.filter((m) => !s.businesses[m.businessId].manager), s.cash);
  }

  /** Hire every manager the cash can pay for, cheapest first. Returns how many were hired. */
  hireAllAffordableManagers(): number {
    const s = this.state;
    const hires = this.hireableManagers();
    const n = hires.length;
    if (n === 0) return 0;
    for (const m of hires) {
      const b = s.businesses[m.businessId];
      s.cash -= m.cost;
      b.manager = true;
      b.running = false;
      s.managersHiredEver += 1;
      s.runManagersHired += 1;
      this.trackMission('hire_manager');
    }
    this.sfx('hire');
    this.toast(n === 1 ? `${hires[0].name} assunto!` : `Assunti ${n} manager!`, 'good');
    this.notify();
    this.checkStory(false);
    this.save();
    return n;
  }

  affordableManagers(): number {
    return MANAGERS.filter((m) => this.canHire(m.id)).length;
  }

  // ---------------- upgrades ----------------
  buyCashUpgrade(id: string): void {
    const u = CASH_UPGRADE_MAP.get(id);
    const s = this.state;
    if (!u || s.cashUpgrades.includes(id)) return;
    if (!canAffordUpgrade(u, s.cash, s.research)) {
      this.sfx('error');
      return;
    }
    s.cash -= u.cost;
    s.research -= u.researchCost ?? 0;
    s.cashUpgrades.push(id);
    this.trackMission('buy_upgrade');
    this.sfx('buy');
    this.toast(`Upgrade: ${u.name} (${u.desc})`, 'good');
    this.notify();
    this.save();
  }

  /** Cash upgrades that buyAllAffordableUpgrades() would buy right now. */
  buyableCashUpgrades(): UpgradeDef[] {
    const s = this.state;
    return upgradesWithin(CASH_UPGRADES.filter((u) => !s.cashUpgrades.includes(u.id)), s.cash, s.research);
  }

  /** Buy every Cash upgrade that cash and RP can pay for, cheapest first. Never spends Angels. Returns how many were bought. */
  buyAllAffordableUpgrades(): number {
    const s = this.state;
    const buys = this.buyableCashUpgrades();
    const n = buys.length;
    if (n === 0) return 0;
    for (const u of buys) {
      s.cash -= u.cost;
      s.research -= u.researchCost ?? 0;
      s.cashUpgrades.push(u.id);
      this.trackMission('buy_upgrade');
    }
    this.sfx('buy');
    this.toast(n === 1 ? `Upgrade: ${buys[0].name} (${buys[0].desc})` : `Acquistati ${n} upgrade!`, 'good');
    this.notify();
    this.save();
    return n;
  }

  buyAngelUpgrade(id: string): void {
    const u = ANGEL_UPGRADE_MAP.get(id);
    const s = this.state;
    if (!u || s.angelUpgrades.includes(id)) return;
    if (s.angels < u.cost) {
      this.sfx('error');
      return;
    }
    s.angels -= u.cost;
    s.angelUpgrades.push(id);
    this.trackMission('buy_upgrade');
    this.sfx('prestige');
    this.toast(`Upgrade Angeli: ${u.name}`, 'angel');
    this.notify();
    this.save();
  }

  affordableUpgrades(): number {
    const s = this.state;
    const cash = CASH_UPGRADES.filter((u) => !s.cashUpgrades.includes(u.id) && canAffordUpgrade(u, s.cash, s.research)).length;
    const angel = ANGEL_UPGRADES.filter((u) => !s.angelUpgrades.includes(u.id) && s.angels >= u.cost).length;
    return cash + angel;
  }

  // ---------------- prestige ----------------
  claimable(): number {
    return claimableAngels(this.state.totalEarnings, this.state.angelsClaimed);
  }

  /** Frammenti di Singolarità the next Prestige awards; 0 while there is nothing to prestige for. */
  claimableShards(): number {
    if (this.claimable() <= 0) return 0;
    const s = this.state;
    return claimableShards(s.totalEarnings, getEraFromStory(s.chapters), s.totalShards);
  }

  /** Spend shards on a permanent meta-node. Returns false when locked, owned or too expensive. */
  buyMetaUpgrade(id: string): boolean {
    const node = META_NODE_MAP.get(id);
    const s = this.state;
    if (!node || metaNodeState(node, s.metaUpgrades, s.shards) !== 'affordable') {
      this.sfx('error');
      return false;
    }
    s.shards -= node.cost;
    s.metaUpgrades.push(id);
    if (node.effect.kind === 'autoBuy') s.autoBuyEnabled = true;
    this.sfx('jackpot');
    this.toast(`Meta-Albero: ${node.name} (${node.effectLabel})`, 'angel');
    this.notify();
    this.save();
    return true;
  }

  prestige(): void {
    const s = this.state;
    const gain = this.claimable();
    if (gain <= 0) {
      this.sfx('error');
      return;
    }
    this.evaluateAchievements();
    const shardGain = this.claimableShards();
    const meta = metaBonuses(s.metaUpgrades);
    s.shards += shardGain;
    s.totalShards += shardGain;
    s.angels += gain;
    s.angelsClaimed += gain;
    s.prestiges += 1;
    // The seed cash is not an earning: it must not count towards Angels.
    s.cash = meta.seedCash;
    s.research = Math.floor(s.research * meta.keepResearch) + meta.seedResearch;
    s.sessionEarnings = 0;
    s.businesses = freshBusinesses();
    s.cashUpgrades = [];
    Object.assign(s, freshRun());
    // Unfinished goals sized for the old empire are out of reach now; completed missions stay claimable.
    const { slots } = this.missions;
    slots.forEach((m, i) => {
      if (!missionDone(m) && (m.type === 'buy_business' || m.type === 'earn_cash')) {
        slots[i] = createMission(s, i, slots[1 - i], this.rng);
      }
    });
    this.sfx('prestige');
    this.events.emit({ type: 'prestige', angels: gain });
    this.toast(`+${formatNumber(gain, 0)} Angeli e +${formatNumber(shardGain, 0)} ✦ Frammenti!`, 'angel');
    this.notify();
    this.checkStory(false);
    this.evaluateAchievements();
    this.save();
  }

  // ---------------- settings & persistence ----------------
  setBuyMode(mode: BuyMode): void {
    this.state.buyMode = mode;
    this.sfx('click');
    this.notify();
  }

  toggleSound(): void {
    const s = this.state.settings;
    s.sound = !s.sound;
    setSoundEnabled(s.sound);
    if (s.sound) playSfx('click');
    this.notify();
    this.save();
  }

  toggleCrt(): void {
    this.state.settings.crt = !this.state.settings.crt;
    this.sfx('click');
    this.notify();
    this.save();
  }

  save(): boolean {
    this.state.lastSaved = Date.now();
    return saveToStorage(this.state);
  }

  exportString(): string {
    this.save();
    return exportSave(this.state);
  }

  importString(encoded: string): void {
    const next = importSave(encoded); // throws on invalid
    next.lastSaved = Date.now();
    this.state = next;
    this.offline = null;
    setSoundEnabled(next.settings.sound);
    this.save();
    this.notify();
    this.checkStory(true);
  }

  hardReset(): void {
    const settings = { ...this.state.settings };
    clearStorage();
    this.state = createInitialState();
    this.state.settings = settings;
    this.offline = null;
    this.save();
    this.notify();
    this.checkStory(true);
  }
}

export const store = new GameStore();

/** Re-render the calling component whenever the store notifies. */
export function useGame(): GameStore {
  useSyncExternalStore(store.subscribe, store.getVersion, store.getVersion);
  return store;
}
