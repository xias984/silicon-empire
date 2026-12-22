export interface BusinessDef {
  id: number;
  key: string;
  name: string;
  short: string;
  desc: string;
  /** Cost of the first unit. */
  baseCost: number;
  /** Geometric cost growth per unit owned. */
  coef: number;
  /** Base cycle time in seconds. */
  time: number;
  /** Base revenue per unit per cycle. */
  revenue: number;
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
    coef: 1.07,
    time: 1,
    revenue: 1,
    color: '#39ff14',
  },
  {
    id: 1,
    key: 'app',
    name: 'App Mobile Indie',
    short: 'App',
    desc: 'Una to-do list con dark mode. Rivoluzionaria.',
    baseCost: 70,
    coef: 1.15,
    time: 3,
    revenue: 65,
    color: '#00f0ff',
  },
  {
    id: 2,
    key: 'saas',
    name: 'Micro-SaaS B2B',
    short: 'SaaS',
    desc: 'Abbonamento mensile per un bottone che esporta in CSV.',
    baseCost: 800,
    coef: 1.14,
    time: 6,
    revenue: 600,
    color: '#ffb000',
  },
  {
    id: 3,
    key: 'cloud',
    name: 'Server Farm Cloud',
    short: 'Cloud',
    desc: 'Rack ronzanti, LED blu e uptime del 99,9 periodico.',
    baseCost: 9_500,
    coef: 1.13,
    time: 12,
    revenue: 4_800,
    color: '#3d7bff',
  },
  {
    id: 4,
    key: 'ai',
    name: 'Modello AI Open-Source',
    short: 'Modello AI',
    desc: 'Miliardi di parametri, tutti con un\u2019opinione.',
    baseCost: 110_000,
    coef: 1.12,
    time: 24,
    revenue: 56_000,
    color: '#b06bff',
  },
  {
    id: 5,
    key: 'drones',
    name: 'Flotta Droni Autonomi',
    short: 'Droni',
    desc: 'Consegne in 7 minuti. Anche quando non hai ordinato niente.',
    baseCost: 1_350_000,
    coef: 1.11,
    time: 90,
    revenue: 680_000,
    color: '#ff8a3d',
  },
  {
    id: 6,
    key: 'robots',
    name: 'Gigafactory Robotica',
    short: 'Gigafactory',
    desc: 'Robot che costruiscono robot che costruiscono robot.',
    baseCost: 16_000_000,
    coef: 1.1,
    time: 360,
    revenue: 8_000_000,
    color: '#8b95b0',
  },
  {
    id: 7,
    key: 'neuro',
    name: 'Laboratorio Interfacce Neurali',
    short: 'Neuro Lab',
    desc: 'Pensa a un bonifico. Fatto. Niente commissioni (quasi).',
    baseCost: 320_000_000,
    coef: 1.09,
    time: 1_440,
    revenue: 100_000_000,
    color: '#ff2a85',
  },
  {
    id: 8,
    key: 'orbital',
    name: 'Data Center Orbitale',
    short: 'Orbitale',
    desc: 'Raffreddamento gratuito: è lo spazio, baby.',
    baseCost: 4_500_000_000,
    coef: 1.08,
    time: 5_760,
    revenue: 1_300_000_000,
    color: '#00f0ff',
  },
  {
    id: 9,
    key: 'dyson',
    name: 'Sciame Computazionale Dyson',
    short: 'Dyson',
    desc: 'Una stella intera come alimentatore. Finalmente basta prolunghe.',
    baseCost: 70_000_000_000,
    coef: 1.07,
    time: 34_560,
    revenue: 24_000_000_000,
    color: '#ffb000',
  },
];

export const BUSINESS_COUNT = BUSINESSES.length;
