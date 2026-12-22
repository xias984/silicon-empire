import { BUSINESSES, businessIdsFrom } from './businesses';

/**
 * Meta-Albero della Singolarità: permanent upgrades paid with Frammenti di Singolarità (✦).
 * Unlocked ids live in `state.metaUpgrades`, which a Prestige never touches.
 */

export type MetaColumnId = 'research' | 'capital' | 'automation' | 'cosmos';

export interface MetaColumn {
  id: MetaColumnId;
  name: string;
  color: string;
}

export const META_COLUMNS: MetaColumn[] = [
  { id: 'research', name: 'Ricerca', color: '#00f0ff' },
  { id: 'capital', name: 'Capitale & Angeli', color: '#ffb000' },
  { id: 'automation', name: 'Automazione', color: '#39ff14' },
  { id: 'cosmos', name: 'Cosmo', color: '#ff2a85' },
];

export type MetaEffect =
  | { kind: 'research'; mult: number }
  /** RP available at the start of every run. */
  | { kind: 'seedResearch'; amount: number }
  /** Fraction (0..1) of the current RP that survives a Prestige. */
  | { kind: 'keepResearch'; fraction: number }
  /** Cash available at the start of every run. */
  | { kind: 'seedCash'; amount: number }
  /** Additive bonus to angel effectiveness: 0.5 = +50%. */
  | { kind: 'angelEff'; add: number }
  | { kind: 'autoBuy' }
  | { kind: 'offline'; mult: number }
  | { kind: 'eventDuration'; mult: number }
  /** Multiplies both the cash and the RP of a diorama tap. */
  | { kind: 'tap'; mult: number }
  | { kind: 'bizProfit'; ids: number[]; mult: number }
  | { kind: 'bizCost'; ids: number[]; mult: number }
  | { kind: 'global'; mult: number };

export interface MetaNode {
  id: string;
  column: MetaColumnId;
  name: string;
  /** Short symbol drawn in the node icon. */
  glyph: string;
  effectLabel: string;
  lore: string;
  /** Price in Frammenti di Singolarità. */
  cost: number;
  /** Meta-node that must be unlocked first. */
  requires: string | null;
  effect: MetaEffect;
}

export const META_NODES: MetaNode[] = [
  // ---------- Ricerca ----------
  { id: 'm_research_1', column: 'research', name: 'Acceleratore Ricerca I', glyph: 'x2', effectLabel: 'Punti Ricerca x2', cost: 2, requires: null,
    lore: 'I neuroni ricordano ogni loop. Anche quelli che Marco preferirebbe dimenticare.', effect: { kind: 'research', mult: 2 } },
  { id: 'm_archive', column: 'research', name: 'Archivio Ricerca', glyph: 'RP', effectLabel: 'Ogni run parte con 10 K RP', cost: 4, requires: 'm_research_1',
    lore: 'Un hard disk sepolto sotto il garage. Etichetta: "NON FORMATTARE (sul serio)".', effect: { kind: 'seedResearch', amount: 10_000 } },
  { id: 'm_research_2', column: 'research', name: 'Acceleratore Ricerca II', glyph: 'x4', effectLabel: 'Punti Ricerca x4', cost: 12, requires: 'm_archive',
    lore: 'Pubblica articoli scientifici prima ancora di avere l\u2019idea.', effect: { kind: 'research', mult: 4 } },
  { id: 'm_memory', column: 'research', name: 'Memoria Eidetica', glyph: '25%', effectLabel: 'Conservi il 25% degli RP al Prestigio', cost: 18, requires: 'm_research_2',
    lore: 'Il reset cancella tutto. Tranne quello che hai imparato.', effect: { kind: 'keepResearch', fraction: 0.25 } },

  // ---------- Capitale & Angeli ----------
  { id: 'm_seed_1', column: 'capital', name: 'Capitale Iniziale I', glyph: '$', effectLabel: 'Ogni run parte con $25 K', cost: 1, requires: null,
    lore: 'Una busta lasciata dal Marco del loop precedente. Con lo scontrino.', effect: { kind: 'seedCash', amount: 25_000 } },
  { id: 'm_seed_2', column: 'capital', name: 'Capitale Iniziale II', glyph: '$$', effectLabel: 'Ogni run parte con $250 M', cost: 6, requires: 'm_seed_1',
    lore: 'Bootstrapping, sì. Ma con un fondo sovrano nel cassetto.', effect: { kind: 'seedCash', amount: 250_000_000 } },
  { id: 'm_angel_1', column: 'capital', name: 'Risonanza Angeli I', glyph: '+50', effectLabel: 'Efficacia Angeli +50%', cost: 8, requires: 'm_seed_2',
    lore: 'Gli Angeli ora cantano in quattro parti. Il ritornello parla di ROI.', effect: { kind: 'angelEff', add: 0.5 } },
  { id: 'm_angel_2', column: 'capital', name: 'Risonanza Angeli II', glyph: '+100', effectLabel: 'Efficacia Angeli +100%', cost: 25, requires: 'm_angel_1',
    lore: 'Il coro è diventato un\u2019orchestra. Il direttore ha un MBA.', effect: { kind: 'angelEff', add: 1 } },

  // ---------- Automazione ----------
  { id: 'm_tap', column: 'automation', name: 'Tap Singolare', glyph: 'TAP', effectLabel: 'Tap sul diorama: Cash e RP x3', cost: 2, requires: null,
    lore: 'Un dito, tre universi paralleli che cliccano insieme.', effect: { kind: 'tap', mult: 3 } },
  { id: 'm_auto', column: 'automation', name: 'Auto-Buyer Intelligente', glyph: 'BOT', effectLabel: 'Sblocca l\u2019acquisto automatico dei business', cost: 5, requires: 'm_tap',
    lore: 'Compra livelli mentre tu guardi. Non chiede mai "sei sicuro?".', effect: { kind: 'autoBuy' } },
  { id: 'm_offline', column: 'automation', name: 'Memoria Offline', glyph: 'ZZZ', effectLabel: 'Guadagni offline x2 (Cash e RP)', cost: 8, requires: 'm_auto',
    lore: 'I server sognano. E fatturano il doppio.', effect: { kind: 'offline', mult: 2 } },
  { id: 'm_events', column: 'automation', name: 'Eventi Quantistici', glyph: '+50', effectLabel: 'Durata dei boost evento +50%', cost: 12, requires: 'm_offline',
    lore: 'L\u2019evento è finito e non è finito, finché non apri il diorama.', effect: { kind: 'eventDuration', mult: 1.5 } },

  // ---------- Cosmo ----------
  { id: 'm_ramp_1', column: 'cosmos', name: 'Rampa Cosmica I', glyph: 'x3', effectLabel: 'Dalla Gigafactory alla Simulazione: profitti x3', cost: 6, requires: null,
    lore: 'Una rampa di lancio nel cortile di casa. L\u2019amministratore non approva.', effect: { kind: 'bizProfit', ids: businessIdsFrom('robots'), mult: 3 } },
  { id: 'm_key', column: 'cosmos', name: 'Chiave Interstellare', glyph: '-50', effectLabel: 'Dall\u2019Orbitale alla Simulazione: costi -50%', cost: 14, requires: 'm_ramp_1',
    lore: 'Apre qualsiasi portale cosmico. E anche il garage.', effect: { kind: 'bizCost', ids: businessIdsFrom('orbital'), mult: 0.5 } },
  { id: 'm_ramp_2', column: 'cosmos', name: 'Rampa Cosmica II', glyph: 'x5', effectLabel: 'Dalla Gigafactory alla Simulazione: profitti x5', cost: 28, requires: 'm_key',
    lore: 'Velocità di fuga raggiunta. Anche dal condominio.', effect: { kind: 'bizProfit', ids: businessIdsFrom('robots'), mult: 5 } },
  { id: 'm_singularity', column: 'cosmos', name: 'Singolarità Permanente', glyph: 'x5', effectLabel: 'Tutti i profitti x5', cost: 50, requires: 'm_ramp_2',
    lore: 'Ogni loop è lo stesso loop. E ogni loop fattura di più.', effect: { kind: 'global', mult: 5 } },
];

export const META_NODE_MAP = new Map(META_NODES.map((n) => [n.id, n]));

/** Everything the unlocked meta-nodes add up to; neutral values when none are unlocked. */
export interface MetaBonuses {
  research: number;
  seedResearch: number;
  keepResearch: number;
  seedCash: number;
  /** Multiplier on angel effectiveness (1 = unchanged). */
  angelEff: number;
  autoBuy: boolean;
  offline: number;
  eventDuration: number;
  tap: number;
  global: number;
  /** Per business id. */
  bizProfit: number[];
  bizCost: number[];
}

export function metaBonuses(owned: readonly string[] | undefined): MetaBonuses {
  const out: MetaBonuses = {
    research: 1,
    seedResearch: 0,
    keepResearch: 0,
    seedCash: 0,
    angelEff: 1,
    autoBuy: false,
    offline: 1,
    eventDuration: 1,
    tap: 1,
    global: 1,
    bizProfit: BUSINESSES.map(() => 1),
    bizCost: BUSINESSES.map(() => 1),
  };
  for (const id of owned ?? []) {
    const e = META_NODE_MAP.get(id)?.effect;
    if (!e) continue;
    switch (e.kind) {
      case 'research':
      case 'offline':
      case 'eventDuration':
      case 'tap':
      case 'global':
        out[e.kind] *= e.mult;
        break;
      case 'seedResearch':
      case 'seedCash':
        // Tiers replace each other: the label states the full starting amount.
        out[e.kind] = Math.max(out[e.kind], e.amount);
        break;
      case 'keepResearch':
        out.keepResearch = Math.max(out.keepResearch, e.fraction);
        break;
      case 'angelEff':
        out.angelEff += e.add;
        break;
      case 'autoBuy':
        out.autoBuy = true;
        break;
      case 'bizProfit':
      case 'bizCost':
        for (const biz of e.ids) out[e.kind][biz] *= e.mult;
        break;
    }
  }
  return out;
}

/** Cost of the first unit of a business, after permanent discounts. */
export function businessBaseCost(id: number, metaUpgrades: readonly string[] | undefined): number {
  return BUSINESSES[id].baseCost * metaBonuses(metaUpgrades).bizCost[id];
}

export type MetaNodeState = 'unlocked' | 'affordable' | 'available' | 'locked';

export function metaNodeState(node: MetaNode, owned: readonly string[], shards: number): MetaNodeState {
  if (owned.includes(node.id)) return 'unlocked';
  if (node.requires && !owned.includes(node.requires)) return 'locked';
  return shards >= node.cost ? 'affordable' : 'available';
}

export function countAffordableMeta(owned: readonly string[], shards: number): number {
  return META_NODES.filter((n) => metaNodeState(n, owned, shards) === 'affordable').length;
}
