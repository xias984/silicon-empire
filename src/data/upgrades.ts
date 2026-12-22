import { BUSINESSES, businessIdsFrom } from './businesses';

export type UpgradeEffect =
  | { kind: 'biz'; ids: number[]; mult: number }
  | { kind: 'global'; mult: number }
  | { kind: 'angelEff'; add: number }
  | { kind: 'research'; mult: number };

export interface UpgradeDef {
  id: string;
  name: string;
  desc: string;
  /** Cash (or Angels, for ANGEL_UPGRADES). 0 for pure-research breakthroughs. */
  cost: number;
  /** Punti Ricerca also required, on top of `cost`. */
  researchCost?: number;
  effect: UpgradeEffect;
}

const TIER_NAMES = ['Turbo', 'Overclock', 'Iper', 'Quantum', 'Cosmico'];
/** First tier, as a multiple of the business unlock cost. */
const TIER_BASE = 2_000;
const TIER_STEP = 1e5;

/** Business upgrades that are also deep Tech Tree nodes need Punti Ricerca too. */
const BIZ_RESEARCH_COST: Record<string, number> = {
  c_cloud_1: 40_000,
  c_ai_1: 100_000,
  c_neuro_0: 600_000,
  c_drones_1: 1e6,
  c_robots_1: 5e6,
  c_ai_2: 5e6,
  c_drones_2: 3e7,
  c_robots_2: 3e8,
  c_dyson_0: 8e8,
  c_interstellar_0: 3e12,
  c_matrioshka_0: 6e13,
  c_simulation_0: 3e15,
};

const bizCashUpgrades: UpgradeDef[] = BUSINESSES.flatMap((b) =>
  TIER_NAMES.map((tier, k): UpgradeDef => {
    const id = `c_${b.key}_${k}`;
    return {
      id,
      name: `${tier} ${b.short}`,
      desc: `${b.name}: profitti x3`,
      cost: b.baseCost * TIER_BASE * Math.pow(TIER_STEP, k),
      researchCost: BIZ_RESEARCH_COST[id],
      effect: { kind: 'biz', ids: [b.id], mult: 3 },
    };
  })
);

const globalCashUpgrades: UpgradeDef[] = [
  { id: 'c_g_0', name: 'Caffè Infinito', desc: 'Tutti i profitti x3', cost: 5e8, effect: { kind: 'global', mult: 3 } },
  { id: 'c_g_1', name: 'Hackathon Perenne', desc: 'Tutti i profitti x3', cost: 5e13, researchCost: 30_000, effect: { kind: 'global', mult: 3 } },
  { id: 'c_ae_0', name: 'Pitch Deck Celestiale', desc: 'Efficacia Angeli +1%', cost: 1e16, effect: { kind: 'angelEff', add: 0.01 } },
  { id: 'c_g_2', name: 'Algoritmo Virale', desc: 'Tutti i profitti x3', cost: 5e20, researchCost: 3e6, effect: { kind: 'global', mult: 3 } },
  { id: 'c_g_3', name: 'Smart Money', desc: 'Tutti i profitti x3', cost: 5e27, researchCost: 1.5e9, effect: { kind: 'global', mult: 3 } },
  { id: 'c_ae_1', name: 'Network di Business Angel', desc: 'Efficacia Angeli +2%', cost: 1e28, researchCost: 2e9, effect: { kind: 'angelEff', add: 0.02 } },
  { id: 'c_g_4', name: 'Monopolio Cognitivo', desc: 'Tutti i profitti x3', cost: 5e30, researchCost: 6e9, effect: { kind: 'global', mult: 3 } },
  { id: 'c_g_5', name: 'Singolarità Fiscale', desc: 'Tutti i profitti x5', cost: 5e33, researchCost: 2.5e10, effect: { kind: 'global', mult: 5 } },
  { id: 'c_ae_2', name: 'Angeli del Multiverso', desc: 'Efficacia Angeli +3%', cost: 1e47, researchCost: 1e14, effect: { kind: 'angelEff', add: 0.03 } },
];

/** Scoperte: breakthroughs that only exist as Tech Tree nodes, paid in RP or Cash + RP. */
const breakthroughs: UpgradeDef[] = [
  { id: 'r_soft_0', name: 'Laboratorio R&S', desc: 'Punti Ricerca x2', cost: 0, researchCost: 300, effect: { kind: 'research', mult: 2 } },
  { id: 'r_soft_1', name: 'Compilatore Quantistico', desc: 'Script, App e SaaS: profitti x5', cost: 2e11, researchCost: 20_000, effect: { kind: 'biz', ids: [0, 1, 2], mult: 5 } },
  { id: 'r_soft_2', name: 'Cloud Planetario', desc: 'Tutti i profitti x3', cost: 1e17, researchCost: 400_000, effect: { kind: 'global', mult: 3 } },
  { id: 'r_ai_0', name: 'Reti Neurali Profonde', desc: 'Punti Ricerca x2', cost: 0, researchCost: 8_000, effect: { kind: 'research', mult: 2 } },
  { id: 'r_ai_1', name: 'AGI in Beta', desc: 'Modello AI e Neuro Lab: profitti x5', cost: 1e23, researchCost: 4e7, effect: { kind: 'biz', ids: [4, 7], mult: 5 } },
  { id: 'r_ai_2', name: 'Ricerca Autonoma', desc: 'Punti Ricerca x3', cost: 0, researchCost: 1e8, effect: { kind: 'research', mult: 3 } },
  { id: 'r_robo_0', name: 'Prototipi Rapidi', desc: 'Punti Ricerca x2', cost: 0, researchCost: 250_000, effect: { kind: 'research', mult: 2 } },
  { id: 'r_robo_1', name: 'Fabbriche a Luci Spente', desc: 'Droni e Gigafactory: profitti x5', cost: 1e24, researchCost: 2e8, effect: { kind: 'biz', ids: [5, 6], mult: 5 } },
  { id: 'r_robo_2', name: 'Nanobot Autoreplicanti', desc: 'Tutti i profitti x3', cost: 1e26, researchCost: 5e8, effect: { kind: 'global', mult: 3 } },
  { id: 'r_space_0', name: 'Telescopio Profondo', desc: 'Punti Ricerca x3', cost: 0, researchCost: 1e9, effect: { kind: 'research', mult: 3 } },
  { id: 'r_space_1', name: 'Motore a Curvatura', desc: 'Orbitale e Dyson: profitti x5', cost: 1e30, researchCost: 5e9, effect: { kind: 'biz', ids: [8, 9], mult: 5 } },
  { id: 'r_space_2', name: 'Coscienza Stellare', desc: 'Tutti i profitti x5', cost: 1e35, researchCost: 8e10, effect: { kind: 'global', mult: 5 } },
  // Oltre la Singolarità: Eras VII, VIII and IX. Always Cash + RP.
  { id: 'r_soft_3', name: 'Protocollo Entanglement', desc: 'Rete Interstellare: profitti x5', cost: 1e38, researchCost: 1e12, effect: { kind: 'biz', ids: [10], mult: 5 } },
  { id: 'r_ai_3', name: 'Mente Distribuita', desc: 'Punti Ricerca x3', cost: 1e37, researchCost: 5e11, effect: { kind: 'research', mult: 3 } },
  { id: 'r_robo_3', name: 'Sonde di Von Neumann', desc: 'Droni, Gigafactory e Interstellare: profitti x5', cost: 1e40, researchCost: 6e12, effect: { kind: 'biz', ids: [5, 6, 10], mult: 5 } },
  { id: 'r_soft_4', name: 'Kernel Cosmico', desc: 'Tutti i profitti x3', cost: 1e46, researchCost: 3e13, effect: { kind: 'global', mult: 3 } },
  { id: 'r_robo_4', name: 'Fabbri di Gusci', desc: 'Cervello Matrioshka: profitti x5', cost: 1e49, researchCost: 2e14, effect: { kind: 'biz', ids: [11], mult: 5 } },
  { id: 'r_ai_4', name: 'Oracolo Universale', desc: 'Punti Ricerca x5', cost: 1e57, researchCost: 1e15, effect: { kind: 'research', mult: 5 } },
  { id: 'r_robo_5', name: 'Demiurghi Autonomi', desc: 'Simulazione Universale: profitti x5', cost: 5e58, researchCost: 5e15, effect: { kind: 'biz', ids: [12], mult: 5 } },
  { id: 'r_soft_5', name: 'Codice Sorgente del Cosmo', desc: 'Tutti i profitti x5', cost: 1e61, researchCost: 1.2e16, effect: { kind: 'global', mult: 5 } },
];

/** Cheapest first: by cash, then by research. */
export function byUpgradeCost(a: UpgradeDef, b: UpgradeDef): number {
  return a.cost - b.cost || (a.researchCost ?? 0) - (b.researchCost ?? 0);
}

export function canAffordUpgrade(u: UpgradeDef, cash: number, research: number): boolean {
  return cash >= u.cost && research >= (u.researchCost ?? 0);
}

export const CASH_UPGRADES: UpgradeDef[] = [...bizCashUpgrades, ...globalCashUpgrades, ...breakthroughs].sort(byUpgradeCost);

export const ANGEL_UPGRADES: UpgradeDef[] = [
  { id: 'a_seed', name: 'Benedizione Seed', desc: 'Tutti i profitti x3', cost: 20, effect: { kind: 'global', mult: 3 } },
  { id: 'a_garage', name: 'Garage Benedetto', desc: 'Script, App e SaaS: profitti x5', cost: 75, effect: { kind: 'biz', ids: [0, 1, 2], mult: 5 } },
  { id: 'a_eff1', name: 'Aureola Overclock', desc: 'Efficacia Angeli +1%', cost: 250, effect: { kind: 'angelEff', add: 0.01 } },
  { id: 'a_choir', name: 'Coro di Venture Capital', desc: 'Tutti i profitti x3', cost: 1_000, effect: { kind: 'global', mult: 3 } },
  { id: 'a_cloud', name: 'Nuvole Celesti', desc: 'Cloud, AI e Droni: profitti x5', cost: 4_000, effect: { kind: 'biz', ids: [3, 4, 5], mult: 5 } },
  { id: 'a_eff2', name: 'Ali in Fibra Ottica', desc: 'Efficacia Angeli +2%', cost: 20_000, effect: { kind: 'angelEff', add: 0.02 } },
  { id: 'a_orbit', name: 'Paradiso Orbitale', desc: 'Dalla Gigafactory in su: profitti x5', cost: 100_000, effect: { kind: 'biz', ids: businessIdsFrom('robots'), mult: 5 } },
  { id: 'a_all5', name: 'Ascensione Unicorno', desc: 'Tutti i profitti x5', cost: 500_000, effect: { kind: 'global', mult: 5 } },
  { id: 'a_eff3', name: 'Concilio dei Serafini', desc: 'Efficacia Angeli +3%', cost: 5_000_000, effect: { kind: 'angelEff', add: 0.03 } },
  { id: 'a_all9', name: 'Trascendenza Digitale', desc: 'Tutti i profitti x9', cost: 1e8, effect: { kind: 'global', mult: 9 } },
  { id: 'a_all15', name: 'Big Bang Fiscale', desc: 'Tutti i profitti x15', cost: 1e10, effect: { kind: 'global', mult: 15 } },
];

export const CASH_UPGRADE_MAP = new Map(CASH_UPGRADES.map((u) => [u.id, u]));
export const ANGEL_UPGRADE_MAP = new Map(ANGEL_UPGRADES.map((u) => [u.id, u]));
