import { BUSINESSES } from './businesses';

export type UpgradeEffect =
  | { kind: 'biz'; ids: number[]; mult: number }
  | { kind: 'global'; mult: number }
  | { kind: 'angelEff'; add: number };

export interface UpgradeDef {
  id: string;
  name: string;
  desc: string;
  cost: number;
  effect: UpgradeEffect;
}

const TIER_NAMES = ['Turbo', 'Overclock', 'Iper', 'Quantum', 'Cosmico'];
const TIER_STEP = 1e5;

const bizCashUpgrades: UpgradeDef[] = BUSINESSES.flatMap((b) =>
  TIER_NAMES.map((tier, k) => ({
    id: `c_${b.key}_${k}`,
    name: `${tier} ${b.short}`,
    desc: `${b.name}: profitti x3`,
    cost: b.baseCost * 2.5e4 * Math.pow(TIER_STEP, k),
    effect: { kind: 'biz', ids: [b.id], mult: 3 } as UpgradeEffect,
  }))
);

const globalCashUpgrades: UpgradeDef[] = [
  { id: 'c_g_0', name: 'Caffè Infinito', desc: 'Tutti i profitti x3', cost: 5e8, effect: { kind: 'global', mult: 3 } },
  { id: 'c_g_1', name: 'Hackathon Perenne', desc: 'Tutti i profitti x3', cost: 5e12, effect: { kind: 'global', mult: 3 } },
  { id: 'c_ae_0', name: 'Pitch Deck Celestiale', desc: 'Efficacia Angeli +1%', cost: 1e14, effect: { kind: 'angelEff', add: 0.01 } },
  { id: 'c_g_2', name: 'Algoritmo Virale', desc: 'Tutti i profitti x3', cost: 5e17, effect: { kind: 'global', mult: 3 } },
  { id: 'c_g_3', name: 'Smart Money', desc: 'Tutti i profitti x3', cost: 5e22, effect: { kind: 'global', mult: 3 } },
  { id: 'c_ae_1', name: 'Network di Business Angel', desc: 'Efficacia Angeli +2%', cost: 1e24, effect: { kind: 'angelEff', add: 0.02 } },
  { id: 'c_g_4', name: 'Monopolio Cognitivo', desc: 'Tutti i profitti x3', cost: 5e27, effect: { kind: 'global', mult: 3 } },
  { id: 'c_g_5', name: 'Singolarità Fiscale', desc: 'Tutti i profitti x5', cost: 5e33, effect: { kind: 'global', mult: 5 } },
];

export const CASH_UPGRADES: UpgradeDef[] = [...bizCashUpgrades, ...globalCashUpgrades].sort(
  (a, b) => a.cost - b.cost
);

export const ANGEL_UPGRADES: UpgradeDef[] = [
  { id: 'a_seed', name: 'Benedizione Seed', desc: 'Tutti i profitti x3', cost: 20, effect: { kind: 'global', mult: 3 } },
  { id: 'a_garage', name: 'Garage Benedetto', desc: 'Script, App e SaaS: profitti x5', cost: 75, effect: { kind: 'biz', ids: [0, 1, 2], mult: 5 } },
  { id: 'a_eff1', name: 'Aureola Overclock', desc: 'Efficacia Angeli +1%', cost: 250, effect: { kind: 'angelEff', add: 0.01 } },
  { id: 'a_choir', name: 'Coro di Venture Capital', desc: 'Tutti i profitti x3', cost: 1_000, effect: { kind: 'global', mult: 3 } },
  { id: 'a_cloud', name: 'Nuvole Celesti', desc: 'Cloud, AI e Droni: profitti x5', cost: 4_000, effect: { kind: 'biz', ids: [3, 4, 5], mult: 5 } },
  { id: 'a_eff2', name: 'Ali in Fibra Ottica', desc: 'Efficacia Angeli +2%', cost: 20_000, effect: { kind: 'angelEff', add: 0.02 } },
  { id: 'a_orbit', name: 'Paradiso Orbitale', desc: 'Gigafactory, Neuro, Orbitale, Dyson: x5', cost: 100_000, effect: { kind: 'biz', ids: [6, 7, 8, 9], mult: 5 } },
  { id: 'a_all5', name: 'Ascensione Unicorno', desc: 'Tutti i profitti x5', cost: 500_000, effect: { kind: 'global', mult: 5 } },
  { id: 'a_eff3', name: 'Concilio dei Serafini', desc: 'Efficacia Angeli +3%', cost: 5_000_000, effect: { kind: 'angelEff', add: 0.03 } },
  { id: 'a_all9', name: 'Trascendenza Digitale', desc: 'Tutti i profitti x9', cost: 1e8, effect: { kind: 'global', mult: 9 } },
  { id: 'a_all15', name: 'Big Bang Fiscale', desc: 'Tutti i profitti x15', cost: 1e10, effect: { kind: 'global', mult: 15 } },
];

export const CASH_UPGRADE_MAP = new Map(CASH_UPGRADES.map((u) => [u.id, u]));
export const ANGEL_UPGRADE_MAP = new Map(ANGEL_UPGRADES.map((u) => [u.id, u]));
