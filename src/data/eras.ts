import { CHAPTERS, ChapterDef, chapterRequirement } from './story';

/**
 * The 9 Eras of SILICON EMPIRE, driven purely by Marco's Story progression.
 * VII-IX ("Oltre la Singolarità") open with chapters that also ask for a number of Prestiges.
 * Derived from `state.chapters` (already persisted): no new save fields.
 */
export interface EraDef {
  /** 1..9 */
  id: number;
  roman: string;
  name: string;
  /** Short uppercase label used in pixel badges. */
  short: string;
  /** Story chapters that belong to this era (in order). */
  chapters: number[];
  /** Chapter whose unlock opens this era. */
  unlockChapter: number;
  /** Italian narrative subtitle. */
  subtitle: string;
  /** What the era unlocks in the Empire diorama. */
  visual: string;
  /** Accent color for badges. */
  color: string;
}

export const ERAS: EraDef[] = [
  {
    id: 1,
    roman: 'I',
    name: 'Garage di Torino',
    short: 'GARAGE DI TORINO',
    chapters: [0],
    unlockChapter: 0,
    subtitle: 'Un portatile rumoroso, uno script Python e un sogno grande quanto la galassia.',
    visual: 'Garage in mattoni, lampada al tungsteno e la Mole Antonelliana oltre la finestra.',
    color: '#ffb000',
  },
  {
    id: 2,
    roman: 'II',
    name: 'Indie & SaaS',
    short: 'INDIE & SAAS',
    chapters: [1, 2],
    unlockChapter: 1,
    subtitle: 'I primi clienti paganti: il garage diventa un quartier generale.',
    visual: 'Loft al neon con vista sulla città, lavagna dei grafici, rack di server e pacchetti dati in volo.',
    color: '#00f0ff',
  },
  {
    id: 3,
    roman: 'III',
    name: 'Cloud & AI',
    short: 'CLOUD & AI',
    chapters: [3, 4],
    unlockChapter: 3,
    subtitle: 'Il club del milione e un\u2019intelligenza artificiale che chiede le ferie.',
    visual: 'Camera bianca con mainframe monolitici e un nucleo neurale che levita al centro.',
    color: '#39ff14',
  },
  {
    id: 4,
    roman: 'IV',
    name: 'Droni & Robotica',
    short: 'DRONI & ROBOTICA',
    chapters: [5, 6],
    unlockChapter: 5,
    subtitle: 'Unicorno da un miliardo: la città si accende di droni e robot.',
    visual: 'Terrazza industriale sullo skyline cyberpunk, droni di pattuglia e robot sul nastro.',
    color: '#ff2a85',
  },
  {
    id: 5,
    roman: 'V',
    name: 'Stazione Orbitale',
    short: 'STAZIONE ORBITALE',
    chapters: [7],
    unlockChapter: 7,
    subtitle: 'Senza gravità: da quassù il garage di Torino è un pixel molto importante.',
    visual: 'Ponte di comando a gravità zero: la Terra, l\u2019anello dati e i satelliti oltre il vetro.',
    color: '#cfd5e6',
  },
  {
    id: 6,
    roman: 'VI',
    name: 'Sfera di Dyson',
    short: 'SFERA DI DYSON',
    chapters: [8, 9, 10],
    unlockChapter: 8,
    subtitle: 'Una stella avvolta da pannelli computazionali: l\u2019impero diventa galattico.',
    visual: 'Osservatorio cosmico: stella, anelli Dyson e raggi di plasma verso i piloni collettori.',
    color: '#ffd24a',
  },
  {
    id: 7,
    roman: 'VII',
    name: 'Rete Interstellare',
    short: 'RETE INTERSTELLARE',
    chapters: [11, 12],
    unlockChapter: 11,
    subtitle: 'Oltre la Singolarità: le stelle diventano nodi, la luce diventa un cavo di rete.',
    visual: 'Vortice wormhole, relè quantici ciano e oro e navi a curvatura sui ponti di luce.',
    color: '#7da2ff',
  },
  {
    id: 8,
    roman: 'VIII',
    name: 'Cervello Matrioshka',
    short: 'CERVELLO MATRIOSHKA',
    chapters: [13, 14],
    unlockChapter: 13,
    subtitle: 'Una stella racchiusa in gusci che pensano, uno dentro l\u2019altro.',
    visual: 'Gusci computazionali concentrici, onde di dati quantici e anelli di luce neurale.',
    color: '#c58bff',
  },
  {
    id: 9,
    roman: 'IX',
    name: 'Simulazione Universale',
    short: 'SIMULAZIONE UNIVERSALE',
    chapters: [15],
    unlockChapter: 15,
    subtitle: 'Marco osserva la realtà dall\u2019esterno. E la realtà, per educazione, saluta.',
    visual: 'Reticolo di universi olografici, galassie in miniatura e pioggia di codice cosmico.',
    color: '#5dffb0',
  },
];

export const ERA_COUNT = ERAS.length;
export const FINAL_ERA_TAGLINE = 'Era finale: ogni universo gira sui tuoi server. Continua a cliccare.';

export function getEra(id: number): EraDef {
  return ERAS[Math.min(ERA_COUNT, Math.max(1, Math.floor(id) || 1)) - 1];
}

/** Era (1..9) a chapter belongs to. Unknown ids fall back to Era I. */
export function getEraForChapter(chapterId: number): EraDef {
  return ERAS.find((e) => e.chapters.includes(chapterId)) ?? ERAS[0];
}

/** Active era (1..9), based strictly on unlocked story chapters. */
export function getEraFromStory(unlockedChapters: readonly number[]): number {
  let era = 1;
  for (const e of ERAS) if (unlockedChapters.includes(e.unlockChapter)) era = Math.max(era, e.id);
  return era;
}

export interface NextEraInfo {
  era: EraDef;
  chapter: ChapterDef;
  /** Everything required to unlock the chapter that opens the era, Prestiges included. */
  condition: string;
  /** Prestiges required by that chapter; 0 when it has no such gate. */
  minPrestiges: number;
}

/** Next era and the chapter + condition that unlocks it, or null at Era IX. */
export function getNextEraInfo(unlockedChapters: readonly number[]): NextEraInfo | null {
  const current = getEraFromStory(unlockedChapters);
  if (current >= ERA_COUNT) return null;
  const era = ERAS[current];
  const chapter = CHAPTERS.find((c) => c.id === era.unlockChapter)!;
  return { era, chapter, condition: chapterRequirement(chapter), minPrestiges: chapter.minPrestiges ?? 0 };
}
