import { formatClock, formatInt, formatMoney, formatNumber } from '../engine/format';
import type { GameState } from '../engine/types';
import { BUSINESS_COUNT } from './businesses';
import { ERAS, getEra, getEraFromStory } from './eras';
import { META_NODES } from './metaTree';
import { chapterProgress, chapterReady, CHAPTERS } from './story';
import { isTechUnlocked, TECH_NODES } from './techTree';

/**
 * Sala dei Traguardi: permanent goals, each worth a permanent bonus to Cash and RP.
 * Unlocked ids live in `state.unlockedAchievements`, which a Prestige never touches.
 */

export type AchievementCategory = 'impero' | 'cosmici' | 'sfide' | 'mitici';
export type AchievementRarity = 'bronzo' | 'argento' | 'oro' | 'singolarita' | 'mitico';

export const ACHIEVEMENT_CATEGORIES: { id: AchievementCategory; name: string }[] = [
  { id: 'impero', name: 'Impero' },
  { id: 'cosmici', name: 'Cosmici' },
  { id: 'sfide', name: 'Sfide' },
  { id: 'mitici', name: 'Mitici' },
];

export const ACHIEVEMENT_RARITIES: Record<AchievementRarity, { name: string; bonus: number }> = {
  bronzo: { name: 'Bronzo', bonus: 0.02 },
  argento: { name: 'Argento', bonus: 0.04 },
  oro: { name: 'Oro', bonus: 0.07 },
  singolarita: { name: 'Singolarità', bonus: 0.12 },
  mitico: { name: 'Mitico', bonus: 0.2 },
};

export interface AchievementProgress {
  /** 0..target */
  current: number;
  target: number;
  label: string;
  /** Only for challenges that a single run can spoil. */
  challengeStatus?: 'active' | 'failed';
}

export interface AchievementDef {
  id: string;
  category: AchievementCategory;
  rarity: AchievementRarity;
  icon: string;
  title: string;
  desc: string;
  check(s: GameState, now?: number): boolean;
  getProgress(s: GameState, now?: number): AchievementProgress;
}

type Goal = Pick<AchievementDef, 'check' | 'getProgress'>;

const progress = (current: number, target: number, label: string): AchievementProgress => ({
  current: Math.min(target, Math.max(0, current)),
  target,
  label,
});

/** Reach `target` with a number read from the state. */
function reach(
  read: (s: GameState) => number,
  target: number,
  unit: string,
  format: (v: number) => string = formatInt
): Goal {
  return {
    check: (s) => read(s) >= target,
    getProgress: (s) => {
      const v = Math.min(read(s), target);
      return progress(v, target, `${format(v)} / ${format(target)}${unit}`);
    },
  };
}

const managersAtWork = (s: GameState) => s.businesses.filter((b) => b.manager).length;

const prestiges = (target: number) => reach((s) => s.prestiges, target, target === 1 ? ' Prestigio' : ' Prestigi');

const era = (id: number): Goal => ({
  check: (s) => getEraFromStory(s.chapters) >= id,
  getProgress: (s) => {
    const at = Math.min(id, getEraFromStory(s.chapters));
    return progress(at, id, `Era ${getEra(at).roman} / ${getEra(id).roman}`);
  },
});

/** Every one of the 13 businesses at `level`, cosmic ones included. */
const allAtLevel = (level: number) =>
  reach((s) => Math.min(...s.businesses.map((b) => b.owned)), level, ' (business più basso)');

const FAILED = 'Fallita in questa run — riprova al prossimo Prestigio';

/** Earn `target` in one run while `count` (taps, hires) stays at zero. */
function untouched(target: number, count: (s: GameState) => number, unit: string): Goal {
  const alive = (s: GameState) => count(s) === 0 && !s.runUntracked;
  return {
    check: (s) => alive(s) && s.sessionEarnings >= target,
    getProgress: (s) => {
      const cash = `${formatMoney(Math.min(target, s.sessionEarnings))} / ${formatMoney(target)}`;
      return {
        ...progress(s.sessionEarnings, target, alive(s) ? `Attiva: 0 ${unit} · ${cash}` : FAILED),
        challengeStatus: alive(s) ? 'active' : 'failed',
      };
    },
  };
}

/**
 * Reach an era within `seconds` from the start of a run, after at least one Prestige.
 * Eras are never lost with a Prestige, so what counts is meeting the objective that opens the era again, using only
 * what was earned and bought in this run.
 */
function speedrun(eraId: number, seconds: number): Goal {
  const opener = CHAPTERS[ERAS[eraId - 1].unlockChapter];
  const thisRun = (s: GameState): GameState => ({ ...s, totalEarnings: s.sessionEarnings });
  const secondsLeft = (s: GameState, now: number) => (s.runUntracked ? 0 : seconds - Math.max(0, now - s.runStartAt) / 1000);
  return {
    check: (s, now = Date.now()) =>
      s.prestiges >= 1 && secondsLeft(s, now) > 0 && getEraFromStory(s.chapters) >= eraId && chapterReady(opener, thisRun(s)),
    getProgress: (s, now = Date.now()) => {
      const { value } = chapterProgress(opener, thisRun(s));
      if (s.prestiges < 1) return progress(value, 1, 'Richiede almeno 1 Prestigio');
      const left = secondsLeft(s, now);
      return {
        ...progress(value, 1, left > 0 ? `Attiva: ${formatClock(left)} rimasti` : FAILED),
        challengeStatus: left > 0 ? 'active' : 'failed',
      };
    },
  };
}

const COLLECTOR_ID = 'absolute_collector';

export const ACHIEVEMENTS: AchievementDef[] = [
  // ---------- Impero ----------
  { id: 'first_prestige', category: 'impero', rarity: 'bronzo', icon: '👼', title: 'Primo Prestigio',
    desc: 'Esegui il tuo primo Prestigio.', ...prestiges(1) },
  { id: 'all_managers', category: 'impero', rarity: 'argento', icon: '👔', title: 'Squadra al Completo',
    desc: 'Assumi tutti i 13 manager in una singola run.',
    ...reach(managersAtWork, BUSINESS_COUNT, ' manager') },
  { id: 'missions_100', category: 'impero', rarity: 'oro', icon: '⚡', title: 'Veterano Lampo',
    desc: 'Completa 100 Missioni Lampo.', ...reach((s) => s.missions?.completedCount ?? 0, 100, ' missioni') },
  { id: 'events_100', category: 'impero', rarity: 'oro', icon: '🎲', title: 'Maestro degli Imprevisti',
    desc: 'Completa 100 Eventi casuali.', ...reach((s) => s.totalEventsCompleted, 100, ' eventi') },
  { id: 'taps_5000', category: 'impero', rarity: 'argento', icon: '👆', title: 'Polpastrelli Caldi',
    desc: 'Esegui 5.000 tap sul diorama.', ...reach((s) => s.totalTaps, 5_000, ' tap') },
  { id: 'taps_25000', category: 'impero', rarity: 'oro', icon: '🦾', title: 'Dito d\u2019Acciaio',
    desc: 'Esegui 25.000 tap sul diorama.', ...reach((s) => s.totalTaps, 25_000, ' tap') },

  // ---------- Cosmici ----------
  { id: 'era_7', category: 'cosmici', rarity: 'argento', icon: '📡', title: 'Rete Interstellare',
    desc: 'Sblocca l\u2019Era VII (Rete Interstellare).', ...era(7) },
  { id: 'era_8', category: 'cosmici', rarity: 'oro', icon: '🧠', title: 'Cervello Matrioshka',
    desc: 'Sblocca l\u2019Era VIII (Cervello Matrioshka).', ...era(8) },
  { id: 'era_9', category: 'cosmici', rarity: 'singolarita', icon: '🌌', title: 'Simulazione Universale',
    desc: 'Sblocca l\u2019Era IX (Simulazione Universale).', ...era(9) },
  { id: 'prestige_10', category: 'cosmici', rarity: 'oro', icon: '⏳', title: 'Viaggiatore Temporale',
    desc: 'Completa 10 Prestigi.', ...prestiges(10) },
  { id: 'prestige_25', category: 'cosmici', rarity: 'singolarita', icon: '🌀', title: 'Signore della Singolarità',
    desc: 'Completa 25 Prestigi.', ...prestiges(25) },
  // Saves converted from the old Angel curve can hold more active Angels than claimed ones.
  { id: 'angels_1b', category: 'cosmici', rarity: 'singolarita', icon: '😇', title: 'Legione Angelica',
    desc: 'Accumula 1 Miliardo di Angeli totali.',
    ...reach((s) => Math.max(s.angels, s.angelsClaimed), 1e9, ' Angeli', (v) => formatNumber(v, 0)) },

  // ---------- Sfide ----------
  { id: 'purist_1t', category: 'sfide', rarity: 'oro', icon: '🙌', title: 'Purista (Senza Mani)',
    desc: 'Incassa $1 T in una run senza fare nemmeno un tap sul diorama.', ...untouched(1e12, (s) => s.runTaps, 'tap') },
  { id: 'old_school_100m', category: 'sfide', rarity: 'oro', icon: '📼', title: 'Old School (Senza Manager)',
    desc: 'Incassa $100 M in una run senza assumere alcun manager.', ...untouched(1e8, (s) => Math.max(s.runManagersHired, managersAtWork(s)), 'manager') },
  { id: 'speedrun_era6', category: 'sfide', rarity: 'singolarita', icon: '⏱️', title: 'Speedrun della Singolarità',
    desc: 'Dopo un Prestigio, torna all\u2019Era VI (sblocca lo Sciame Dyson nella run) in meno di 15 minuti.', ...speedrun(6, 900) },
  { id: 'speedrun_era7', category: 'sfide', rarity: 'singolarita', icon: '🚀', title: 'Speedrun Cosmica',
    desc: 'Dopo un Prestigio, torna all\u2019Era VII (incassa $1 Ud nella run) in meno di 10 minuti.', ...speedrun(7, 600) },
  { id: 'balanced_50', category: 'sfide', rarity: 'oro', icon: '⚖️', title: 'Equilibrio Perfetto I',
    desc: 'Porta tutti i 13 business almeno al livello 50, contemporaneamente.', ...allAtLevel(50) },
  { id: 'balanced_100', category: 'sfide', rarity: 'singolarita', icon: '☯️', title: 'Equilibrio Perfetto II',
    desc: 'Porta tutti i 13 business almeno al livello 100, contemporaneamente.', ...allAtLevel(100) },
  { id: 'mad_scientist', category: 'sfide', rarity: 'singolarita', icon: '🧪', title: 'Scienziato Pazzo',
    desc: 'Accumula 1 B di RP in una singola run.', ...reach((s) => s.runRpEarned, 1e9, ' RP', (v) => formatNumber(v, 0)) },

  // ---------- Mitici ----------
  { id: 'multiverse_1vg', category: 'mitici', rarity: 'mitico', icon: '🪐', title: 'Architetto del Multiverso',
    desc: 'Raggiungi $1 Vg di incasso cumulativo.', ...reach((s) => s.totalEarnings, 1e63, '', formatMoney) },
  { id: 'eternity_50', category: 'mitici', rarity: 'mitico', icon: '♾️', title: 'Eternità',
    desc: 'Completa 50 Prestigi.', ...prestiges(50) },
  { id: 'supreme_simulator', category: 'mitici', rarity: 'mitico', icon: '🖥️', title: 'Simulatore Supremo',
    desc: 'Porta il Motore di Simulazione Universale al livello 100.',
    ...reach((s) => s.businesses[BUSINESS_COUNT - 1].owned, 100, ' livelli') },
  { id: 'beyond_infinity', category: 'mitici', rarity: 'mitico', icon: '💫', title: 'Oltre l\u2019Infinito',
    desc: 'Porta tutti i 13 business almeno al livello 250, contemporaneamente.', ...allAtLevel(250) },
  { id: 'omniscient', category: 'mitici', rarity: 'mitico', icon: '👁️', title: 'Onnisciente',
    desc: `Sblocca tutti i ${TECH_NODES.length} nodi dell\u2019Albero Tech in una singola run.`,
    ...reach((s) => TECH_NODES.filter((n) => isTechUnlocked(n.id, s.cashUpgrades)).length, TECH_NODES.length, ' nodi') },
  { id: 'perfect_singularity', category: 'mitici', rarity: 'mitico', icon: '💠', title: 'Singolarità Perfetta',
    desc: `Sblocca tutti i ${META_NODES.length} nodi del Meta-Albero permanente.`,
    ...reach((s) => META_NODES.filter((n) => s.metaUpgrades.includes(n.id)).length, META_NODES.length, ' nodi') },
  // Last on purpose: one pass over the list sees everything unlocked before it.
  { id: COLLECTOR_ID, category: 'mitici', rarity: 'mitico', icon: '👑', title: 'Collezionista Assoluto',
    desc: 'Sblocca tutti gli altri 25 traguardi.',
    ...reach((s) => s.unlockedAchievements.filter((id) => id !== COLLECTOR_ID).length, 25, ' traguardi') },
];

export const ACHIEVEMENT_MAP = new Map(ACHIEVEMENTS.map((a) => [a.id, a]));

/** Permanent bonus in whole percentage points: 26 = +26% Cash and RP. */
export function getAchievementBonusPct(unlockedIds: readonly string[]): number {
  let sum = 0;
  for (const id of new Set(unlockedIds)) {
    const a = ACHIEVEMENT_MAP.get(id);
    if (a) sum += ACHIEVEMENT_RARITIES[a.rarity].bonus;
  }
  return Math.round(sum * 100);
}

/** Multiplier on Cash and RP: exactly the percentage shown in the UI. */
export function getAchievementMultiplier(unlockedIds: readonly string[]): number {
  return 1 + getAchievementBonusPct(unlockedIds) / 100;
}
