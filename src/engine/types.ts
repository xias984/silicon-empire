export type BuyMode = 1 | 10 | 100 | 'max';

export interface BusinessState {
  owned: number;
  /** 0..1 progress of the current cycle. */
  progress: number;
  /** True while a manual cycle is in progress. */
  running: boolean;
  manager: boolean;
}

export interface Settings {
  sound: boolean;
  crt: boolean;
}

export type BoostKind = 'profit' | 'speed' | 'tap';

/** Temporary multiplier granted by a diorama event. */
export interface ActiveBoost {
  id: string;
  label: string;
  kind: BoostKind;
  multiplier: number;
  /** Epoch ms. */
  endsAt: number;
}

export type MissionType =
  | 'buy_business'
  | 'diorama_taps'
  | 'buy_upgrade'
  | 'hire_manager'
  | 'claim_event'
  | 'earn_cash';

export type MissionReward = 'cash' | 'speed' | 'profit';

export interface Mission {
  id: string;
  type: MissionType;
  /** Only for buy_business. */
  bizId?: number;
  target: number;
  /** Units owned for buy_business; amount done since the mission started for every other type. */
  progress: number;
  reward: MissionReward;
}

export interface MissionsState {
  /** Always two missions of different types. */
  slots: Mission[];
  completedCount: number;
}

export interface GameState {
  version: number;
  cash: number;
  /** Earnings since the last prestige. */
  sessionEarnings: number;
  /** All-time earnings across every prestige. */
  totalEarnings: number;
  /** Active (unspent) angels. */
  angels: number;
  /** Total angels ever claimed (includes spent ones). */
  angelsClaimed: number;
  /** Prestiges done so far; the cosmic chapters (Eras VII-IX) require a minimum. */
  prestiges: number;
  businesses: BusinessState[];
  cashUpgrades: string[];
  angelUpgrades: string[];
  /** Unlocked chapter indices. */
  chapters: number[];
  /** Chapters whose dialogue has been shown. */
  chaptersSeen: number[];
  /** Number of chapters unlocked when the Storia tab was last opened. */
  storyTabSeen: number;
  managersHiredEver: number;
  buyMode: BuyMode;
  settings: Settings;
  lastSaved: number;
  startedAt: number;
  playTime: number;
  /** Missing in saves made before diorama events; sanitizeState defaults it to []. */
  activeBoosts: ActiveBoost[];
  /** Missing in saves made before Missioni Lampo; sanitizeState fills it with two fresh missions. */
  missions?: MissionsState;
  /** Punti Ricerca (RP) available now. Reset by a Prestige, minus what the Meta-Albero preserves. */
  research: number;
  /** RP ever produced, across every prestige. */
  totalResearch: number;
  /** Unspent Frammenti di Singolarità (✦). Never reset by a Prestige. */
  shards: number;
  /** Shards ever earned (includes spent ones). */
  totalShards: number;
  /** Permanent Meta-Albero node ids. Never reset by a Prestige. */
  metaUpgrades: string[];
  /** Auto-buyer switch; only has an effect once the Auto-Buyer meta-node is unlocked. */
  autoBuyEnabled: boolean;
  /** Sala dei Traguardi: unlocked ids. Never reset by a Prestige. */
  unlockedAchievements: string[];
  /** Diorama taps ever made. Never reset by a Prestige. */
  totalTaps: number;
  /** Random events ever completed. Never reset by a Prestige (missions: see MissionsState.completedCount). */
  totalEventsCompleted: number;
  /** Diorama taps in this run. */
  runTaps: number;
  /** Managers hired in this run. */
  runManagersHired: number;
  /** Start of this run, epoch ms. */
  runStartAt: number;
  /** RP produced in this run; RP kept or seeded by the Meta-Albero do not count. */
  runRpEarned: number;
  /**
   * True for a run already under way in a save made before achievements: its taps, hires and start time are unknown,
   * so it cannot win the run challenges. Cleared by the next Prestige.
   */
  runUntracked: boolean;
}

export interface BusinessStats {
  /** Cash per completed cycle. */
  profit: number;
  /** Seconds per cycle. */
  cycle: number;
  /** Cash per second when managed. */
  perSec: number;
  profitMult: number;
  speedMult: number;
  /** RP per completed cycle. */
  research: number;
}

export interface DerivedStats {
  biz: BusinessStats[];
  globalMult: number;
  angelEff: number;
  angelMult: number;
  storyMult: number;
  /** Permanent multiplier on Cash and RP from the unlocked achievements (already in globalMult and researchMult). */
  achievementBonus: number;
  totalPerSec: number;
  researchMult: number;
  /** RP per second from managed businesses. */
  researchPerSec: number;
}

export interface OfflineReport {
  seconds: number;
  earned: number;
  /** RP produced while away. */
  research: number;
}
