export interface BusinessDef {
  id: number;
  key: string;
  name: string;
  short: string;
  desc: string;
  /** Cost of the first unit. */
  baseCost: number;
  /** Geometric cost growth per unit owned: from 1.09 (early) to 1.27 (Era IX). */
  coef: number;
  /** Base cycle time in seconds. */
  time: number;
  /**
   * Base revenue per unit per cycle. From the drones up it grows much slower than the cost, because by then
   * Angels, upgrades and milestones multiply it by orders of magnitude.
   */
  revenue: number;
  /** Base Punti Ricerca (RP) per unit per cycle. */
  baseResearch: number;
  /** Accent color used by the card. */
  color: string;
}

export const BUSINESSES: BusinessDef[] = [
  {
    id: 0,
    key: 'script',
    name: 'Script nel Garage',
    short: 'Script',
    desc: 'Bash, caffè e un portatile che fa rumore di elicottero.',
    baseCost: 4,
    coef: 1.09,
    time: 1,
    revenue: 1,
    baseResearch: 0.002,
    color: '#39ff14',
  },
  {
    id: 1,
    key: 'app',
    name: 'App Mobile Indie',
    short: 'App',
    desc: 'Una to-do list con dark mode. Rivoluzionaria.',
    baseCost: 90,
    coef: 1.1,
    time: 3,
    revenue: 40,
    baseResearch: 0.01,
    color: '#00f0ff',
  },
  {
    id: 2,
    key: 'saas',
    name: 'Micro-SaaS B2B',
    short: 'SaaS',
    desc: 'Abbonamento mensile per un bottone che esporta in CSV.',
    baseCost: 3_000,
    coef: 1.115,
    time: 6,
    revenue: 1_200,
    baseResearch: 0.04,
    color: '#ffb000',
  },
  {
    id: 3,
    key: 'cloud',
    name: 'Server Farm Cloud',
    short: 'Cloud',
    desc: 'Rack ronzanti, LED blu e uptime del 99,9 periodico.',
    baseCost: 200_000,
    coef: 1.13,
    time: 12,
    revenue: 80_000,
    baseResearch: 0.3,
    color: '#3d7bff',
  },
  {
    id: 4,
    key: 'ai',
    name: 'Modello AI Open-Source',
    short: 'Modello AI',
    desc: 'Miliardi di parametri, tutti con un\u2019opinione.',
    baseCost: 15_000_000,
    coef: 1.145,
    time: 24,
    revenue: 4_500_000,
    baseResearch: 2,
    color: '#b06bff',
  },
  {
    id: 5,
    key: 'drones',
    name: 'Flotta Droni Autonomi',
    short: 'Droni',
    desc: 'Consegne in 7 minuti. Anche quando non hai ordinato niente.',
    baseCost: 2e10,
    coef: 1.16,
    time: 60,
    revenue: 1.5e9,
    baseResearch: 12,
    color: '#ff8a3d',
  },
  {
    id: 6,
    key: 'robots',
    name: 'Gigafactory Robotica',
    short: 'Gigafactory',
    desc: 'Robot che costruiscono robot che costruiscono robot.',
    baseCost: 3e13,
    coef: 1.18,
    time: 180,
    revenue: 1e11,
    baseResearch: 90,
    color: '#8b95b0',
  },
  {
    id: 7,
    key: 'neuro',
    name: 'Laboratorio Interfacce Neurali',
    short: 'Neuro Lab',
    desc: 'Pensa a un bonifico. Fatto. Niente commissioni (quasi).',
    baseCost: 6e16,
    coef: 1.2,
    time: 600,
    revenue: 7e12,
    baseResearch: 900,
    color: '#ff2a85',
  },
  {
    id: 8,
    key: 'orbital',
    name: 'Data Center Orbitale',
    short: 'Orbitale',
    desc: 'Raffreddamento gratuito: è lo spazio, baby.',
    baseCost: 2e20,
    coef: 1.22,
    time: 1_800,
    revenue: 4.5e14,
    baseResearch: 9_000,
    color: '#00f0ff',
  },
  {
    id: 9,
    key: 'dyson',
    name: 'Sciame Computazionale Dyson',
    short: 'Dyson',
    desc: 'Una stella intera come alimentatore. Finalmente basta prolunghe.',
    baseCost: 1e24,
    coef: 1.24,
    time: 7_200,
    revenue: 5e16,
    baseResearch: 120_000,
    color: '#ffb000',
  },
  // ---------- Oltre la Singolarità (Eras VII-IX) ----------
  {
    id: 10,
    key: 'interstellar',
    name: 'Rete Quantica Interstellare',
    short: 'Interstellare',
    desc: 'Ping zero tra le galassie. Il Wi-Fi in cucina, invece, resta un mistero.',
    baseCost: 1e37,
    coef: 1.25,
    time: 14_400,
    revenue: 5e19,
    baseResearch: 1.5e6,
    color: '#7da2ff',
  },
  {
    id: 11,
    key: 'matrioshka',
    name: 'Cervello Matrioshka',
    short: 'Matrioshka',
    desc: 'Un computer dentro un computer dentro un computer. Al centro, una stella e un post-it.',
    baseCost: 1e46,
    coef: 1.26,
    time: 28_800,
    revenue: 5e25,
    baseResearch: 2.5e7,
    color: '#b06bff',
  },
  {
    id: 12,
    key: 'simulation',
    name: 'Motore di Simulazione Universale',
    short: 'Simulazione',
    desc: 'Crea universi completi di tasse, tramonti e un garage a Torino.',
    baseCost: 2e57,
    coef: 1.27,
    time: 43_200,
    revenue: 1e35,
    baseResearch: 4e8,
    color: '#5dffb0',
  },
];

export const BUSINESS_COUNT = BUSINESSES.length;

/**
 * The global milestones ("Tutti i Business") look at the ten businesses of Eras I-VI only: the cosmic ones start at
 * level 0, and counting them would take away bonuses that existing empires already earned.
 */
export const CORE_BUSINESS_COUNT = 10;

/** Ids of the business `key` and of every tier above it. */
export function businessIdsFrom(key: string): number[] {
  const first = BUSINESSES.findIndex((b) => b.key === key);
  return first < 0 ? [] : BUSINESSES.slice(first).map((b) => b.id);
}
