import { BUSINESSES } from './businesses';
import { canAffordUpgrade, CASH_UPGRADE_MAP, UpgradeDef } from './upgrades';
import type { Grid } from '../sprites/palette';
import { ICON_BRAIN, ICON_CHIP, ICON_CLOUD, ICON_ROBOT, ICON_ROCKET } from '../sprites/icons';

/**
 * Tech Tree: a visual layer over the existing Cash Upgrades.
 * Every non-root node IS a cash upgrade (node.id === upgrade id), so ownership lives in
 * `state.cashUpgrades` exactly as before: no new save fields, old saves just light up.
 * Deep nodes and the `r_*` breakthroughs also cost Punti Ricerca (UpgradeDef.researchCost).
 * Layout: 12 nodes per branch. Rows 1..6 hold the original nine, rows 7..8 the cosmic ones (Eras VII-IX).
 */

export type BranchId = 'software' | 'ai' | 'robotics' | 'space';

export interface TechBranch {
  id: BranchId;
  name: string;
  short: string;
  color: string;
  /** Matching .arcade-btn color class. */
  btn: 'cyan' | 'green' | 'amber' | 'magenta';
  icon: Grid;
  /** Story Era (1..9, see data/eras.ts) this branch belongs to. Purely cosmetic: never gates purchases. */
  era: number;
}

export const TECH_BRANCHES: TechBranch[] = [
  { id: 'software', name: 'Software & Cloud', short: 'Software', color: '#00f0ff', btn: 'cyan', icon: ICON_CLOUD, era: 2 },
  { id: 'ai', name: 'Intelligenza Artificiale', short: 'AI', color: '#39ff14', btn: 'green', icon: ICON_BRAIN, era: 3 },
  { id: 'robotics', name: 'Robotica & Hardware', short: 'Robotica', color: '#ffb000', btn: 'amber', icon: ICON_ROBOT, era: 4 },
  { id: 'space', name: 'Spazio & Singolarità', short: 'Spazio', color: '#ff2a85', btn: 'magenta', icon: ICON_ROCKET, era: 5 },
];

/** Story Era of a tech node (root = Era I, otherwise its own era or its branch's). */
export function techNodeEra(node: TechNode): number {
  if (node.era) return node.era;
  return node.branch ? TECH_BRANCH_MAP.get(node.branch)!.era : 1;
}

export const TECH_BRANCH_MAP = new Map(TECH_BRANCHES.map((b) => [b.id, b]));

export const TECH_ROOT_ID = 'root';
export const TECH_ROOT_COLOR = '#e8ecff';
export const TECH_ROOT_ICON = ICON_CHIP;

export interface TechNode {
  /** Root: 'root'. Every other node: the id of the cash upgrade it unlocks. */
  id: string;
  branch: BranchId | null;
  parent: string | null;
  /** Grid position in the tree canvas (col may be fractional to center over forks). */
  col: number;
  row: number;
  /** Short label drawn inside the node. */
  label: string;
  lore: string;
  /** Story Era, when it is not the one of the branch (cosmic nodes). */
  era?: number;
}

export const TECH_NODES: TechNode[] = [
  {
    id: TECH_ROOT_ID,
    branch: null,
    parent: null,
    col: 3.5,
    row: 0,
    label: 'Garage OS v0.1',
    lore: 'Un portatile con la ventola che urla, il Wi-Fi "preso in prestito" dal vicino e un sogno. Qui Marco "Byte" Ferri ha scritto la sua prima riga di codice. Tutto parte da qui.',
  },

  // ---------- Software & Cloud ----------
  { id: 'c_script_0', branch: 'software', parent: TECH_ROOT_ID, col: 0.5, row: 1, label: 'Turbo Script',
    lore: 'Marco riscrive i suoi script in un weekend di caffè e lo-fi. Ora girano più veloci e fatturano il triplo.' },
  { id: 'c_app_0', branch: 'software', parent: 'c_script_0', col: 0.5, row: 2, label: 'Turbo App',
    lore: 'Dark mode, notifiche push e angoli arrotondati di due pixel in più. Gli utenti gridano al miracolo.' },
  { id: 'c_saas_0', branch: 'software', parent: 'c_app_0', col: 0, row: 3, label: 'Turbo SaaS',
    lore: 'Accanto a "Esporta CSV" compare "Esporta PDF". Il piano Enterprise ora costa il triplo. Nessuno fiata.' },
  { id: 'c_cloud_0', branch: 'software', parent: 'c_saas_0', col: 0, row: 4, label: 'Turbo Cloud',
    lore: 'Marco scopre l\u2019autoscaling. Il suo commercialista scopre i ricavi ricorrenti. Entrambi piangono di gioia.' },
  { id: 'c_cloud_1', branch: 'software', parent: 'c_cloud_0', col: 0, row: 5, label: 'Overclock Cloud',
    lore: 'I rack escono dal garage e traslocano in un capannone in Brianza. Il vicino, finalmente, rivede il suo Wi-Fi.' },
  { id: 'r_soft_0', branch: 'software', parent: 'c_app_0', col: 1, row: 3, label: 'Laboratorio R&S',
    lore: 'Una lavagna, tre stagisti e una regola: qui si sbaglia di proposito. Nasce la Ricerca di Silicon Empire.' },
  { id: 'c_g_0', branch: 'software', parent: 'r_soft_0', col: 1, row: 4, label: 'Caffè Infinito',
    lore: 'Una macchina espresso collegata direttamente all\u2019acquedotto. Il team non dorme più. Per ora nessuno si lamenta.' },
  { id: 'r_soft_1', branch: 'software', parent: 'c_g_0', col: 1, row: 5, label: 'Compilatore Quantistico',
    lore: 'Compila e non compila allo stesso tempo, finché qualcuno non guarda i log.' },
  { id: 'r_soft_2', branch: 'software', parent: 'c_cloud_1', col: 0.5, row: 6, label: 'Cloud Planetario',
    lore: 'Un data center per ogni fuso orario. Il lunedì mattina ora capita solo una volta al mese.' },
  { id: 'r_soft_3', branch: 'software', parent: 'r_soft_2', col: 0, row: 7, era: 7, label: 'Protocollo Entanglement',
    lore: 'Il pacchetto arriva prima di partire. Il supporto tecnico risponde a ticket non ancora aperti.' },
  { id: 'r_soft_4', branch: 'software', parent: 'r_soft_2', col: 1, row: 7, era: 8, label: 'Kernel Cosmico',
    lore: 'Un sistema operativo grande quanto un sistema solare. L\u2019aggiornamento parte sempre durante le eclissi.' },
  { id: 'r_soft_5', branch: 'software', parent: 'r_soft_4', col: 0.5, row: 8, era: 9, label: 'Sorgente del Cosmo',
    lore: 'Marco apre il codice dell\u2019universo. Riga 1: "TODO: sistemare più tardi".' },

  // ---------- Intelligenza Artificiale ----------
  { id: 'c_ai_0', branch: 'ai', parent: TECH_ROOT_ID, col: 2.5, row: 1, label: 'Turbo Modello AI',
    lore: 'Marco addestra il primo modello su tutti i suoi vecchi commit. Ora l\u2019AI scrive codice... e commenti passivo-aggressivi.' },
  { id: 'r_ai_0', branch: 'ai', parent: 'c_ai_0', col: 2.5, row: 2, label: 'Reti Neurali Profonde',
    lore: 'Cento strati di neuroni artificiali. Al novantanovesimo hanno chiesto una finestra.' },
  { id: 'c_ai_1', branch: 'ai', parent: 'r_ai_0', col: 2, row: 3, label: 'Overclock Modello AI',
    lore: 'Il modello supera la maturità, il test di Turing e perfino la riunione di condominio.' },
  { id: 'c_ai_2', branch: 'ai', parent: 'c_ai_1', col: 2, row: 4, label: 'Iper Modello AI',
    lore: 'L\u2019AI chiede un aumento. Marco glielo concede, pagato in GPU.' },
  { id: 'r_ai_1', branch: 'ai', parent: 'c_ai_2', col: 2, row: 5, label: 'AGI in Beta',
    lore: 'Sa fare tutto, tranne spiegare come. Marco la mette in produzione di venerdì.' },
  { id: 'c_g_1', branch: 'ai', parent: 'r_ai_0', col: 3, row: 3, label: 'Hackathon Perenne',
    lore: 'Un hackathon che non finisce mai. Pizza fredda, idee calde, profitti bollenti.' },
  { id: 'c_neuro_0', branch: 'ai', parent: 'c_g_1', col: 3, row: 4, label: 'Turbo Neuro Lab',
    lore: 'Primo casco neurale funzionante: legge i pensieri, ma per ora solo quelli sul caffè.' },
  { id: 'c_g_2', branch: 'ai', parent: 'c_neuro_0', col: 3, row: 5, label: 'Algoritmo Virale',
    lore: 'Un algoritmo che rende virale qualsiasi cosa. Anche le slide del budget trimestrale.' },
  { id: 'r_ai_2', branch: 'ai', parent: 'r_ai_1', col: 2.5, row: 6, label: 'Ricerca Autonoma',
    lore: 'L\u2019AI scrive i paper, li revisiona e poi si offende per i commenti.' },
  { id: 'r_ai_3', branch: 'ai', parent: 'r_ai_2', col: 2, row: 7, era: 7, label: 'Mente Distribuita',
    lore: 'Un neurone per ogni stella. Quando ha un\u2019idea, si vede a occhio nudo.' },
  { id: 'c_matrioshka_0', branch: 'ai', parent: 'r_ai_2', col: 3, row: 7, era: 8, label: 'Turbo Matrioshka',
    lore: 'Un guscio in più, e il Cervello inizia a finire le frasi di Marco. Anche quelle non ancora pensate.' },
  { id: 'r_ai_4', branch: 'ai', parent: 'c_matrioshka_0', col: 2.5, row: 8, era: 9, label: 'Oracolo Universale',
    lore: 'Conosce ogni risposta. Alla domanda "cosa mangiamo stasera?" va ancora in timeout.' },

  // ---------- Robotica & Hardware ----------
  { id: 'c_drones_0', branch: 'robotics', parent: TECH_ROOT_ID, col: 4.5, row: 1, label: 'Turbo Droni',
    lore: 'I droni consegnano la pizza prima che ti venga fame. Marco la chiama "logistica predittiva".' },
  { id: 'c_robots_0', branch: 'robotics', parent: 'c_drones_0', col: 4.5, row: 2, label: 'Turbo Gigafactory',
    lore: 'Il primo robot uscito dalla catena si chiama Byte Jr. Ha già chiesto le ferie ad agosto.' },
  { id: 'c_drones_1', branch: 'robotics', parent: 'c_robots_0', col: 4, row: 3, label: 'Overclock Droni',
    lore: 'Uno stormo di diecimila droni autonomi. A ogni consegna, coreografia luminosa in omaggio.' },
  { id: 'c_drones_2', branch: 'robotics', parent: 'c_drones_1', col: 4, row: 4, label: 'Iper Droni',
    lore: 'I droni ora si ricaricano da soli, si riparano da soli e si lamentano da soli.' },
  { id: 'r_robo_1', branch: 'robotics', parent: 'c_drones_2', col: 4, row: 5, label: 'Fabbriche a Luci Spente',
    lore: 'Nessun umano, nessuna luce, nessuna pausa sigaretta. Solo un ronzio molto produttivo.' },
  { id: 'r_robo_0', branch: 'robotics', parent: 'c_robots_0', col: 5, row: 3, label: 'Prototipi Rapidi',
    lore: 'Dall\u2019idea al prototipo in undici minuti. Dal prototipo all\u2019estintore in dodici.' },
  { id: 'c_robots_1', branch: 'robotics', parent: 'r_robo_0', col: 5, row: 4, label: 'Overclock Gigafactory',
    lore: 'Robot che costruiscono robot. Marco supervisiona dal divano, per pure ragioni di efficienza.' },
  { id: 'c_robots_2', branch: 'robotics', parent: 'c_robots_1', col: 5, row: 5, label: 'Iper Gigafactory',
    lore: 'La Gigafactory si allarga di notte, un capannone alla volta. Il catasto non è stato ancora avvisato.' },
  { id: 'r_robo_2', branch: 'robotics', parent: 'r_robo_1', col: 4.5, row: 6, label: 'Nanobot Replicanti',
    lore: 'Uno diventa due, due diventano quattro. Al miliardesimo Marco ha smesso di contare.' },
  { id: 'r_robo_3', branch: 'robotics', parent: 'r_robo_2', col: 4, row: 7, era: 7, label: 'Sonde Von Neumann',
    lore: 'Atterrano, si copiano, ripartono. Lasciano sempre il pianeta più pulito di come l\u2019hanno trovato.' },
  { id: 'r_robo_4', branch: 'robotics', parent: 'r_robo_2', col: 5, row: 7, era: 8, label: 'Fabbri di Gusci',
    lore: 'Smontano un pianeta e ne fanno un guscio pensante. Prima, però, chiedono il permesso a Nonna Ines.' },
  { id: 'r_robo_5', branch: 'robotics', parent: 'r_robo_4', col: 4.5, row: 8, era: 9, label: 'Demiurghi Autonomi',
    lore: 'Byte Jr. ora costruisce universi. Le ferie di agosto le ha messe nelle leggi della fisica.' },

  // ---------- Spazio & Singolarità ----------
  { id: 'c_orbital_0', branch: 'space', parent: TECH_ROOT_ID, col: 6.5, row: 1, label: 'Turbo Orbitale',
    lore: 'Il primo rack in orbita. Raffreddamento gratis, latenza... diciamo cosmica.' },
  { id: 'c_dyson_0', branch: 'space', parent: 'c_orbital_0', col: 6.5, row: 2, label: 'Turbo Dyson',
    lore: 'Primo pannello dello sciame Dyson attorno al Sole. La bolletta, per ora, non è ancora arrivata.' },
  { id: 'c_g_3', branch: 'space', parent: 'c_dyson_0', col: 6, row: 3, label: 'Smart Money',
    lore: 'I fondi sovrani chiamano Marco. Lui risponde con un vocale di otto minuti.' },
  { id: 'c_g_4', branch: 'space', parent: 'c_g_3', col: 6, row: 4, label: 'Monopolio Cognitivo',
    lore: 'Metà dei pensieri del pianeta passa dai server di Marco. L\u2019altra metà è ancora sul caffè.' },
  { id: 'c_g_5', branch: 'space', parent: 'c_g_4', col: 6, row: 5, label: 'Singolarità Fiscale',
    lore: 'L\u2019impero diventa più intelligente del suo commercialista. Fine del gioco? No: l\u2019inizio.' },
  { id: 'r_space_0', branch: 'space', parent: 'c_dyson_0', col: 7, row: 3, label: 'Telescopio Profondo',
    lore: 'Guarda indietro di tredici miliardi di anni. In fondo c\u2019è un garage. Coincidenza?' },
  { id: 'c_ae_1', branch: 'space', parent: 'r_space_0', col: 7, row: 4, label: 'Network Business Angel',
    lore: 'Ogni Angelo Investitore porta un amico. Il paradiso dei VC ha la fila fuori.' },
  { id: 'r_space_1', branch: 'space', parent: 'c_ae_1', col: 7, row: 5, label: 'Motore a Curvatura',
    lore: 'Piega lo spazio, non le scadenze. Quelle restano dritte e vicine.' },
  { id: 'r_space_2', branch: 'space', parent: 'c_g_5', col: 6.5, row: 6, label: 'Coscienza Stellare',
    lore: 'La stella si è svegliata. La sua prima domanda: "Chi ha acceso tutti questi pannelli?"' },
  { id: 'c_interstellar_0', branch: 'space', parent: 'r_space_2', col: 6, row: 7, era: 7, label: 'Turbo Interstellare',
    lore: 'Altri mille relè, altri mille ponti di luce. Andromeda ora è in zona 2.' },
  { id: 'c_ae_2', branch: 'space', parent: 'r_space_2', col: 7, row: 7, era: 8, label: 'Angeli del Multiverso',
    lore: 'Ogni universo ha i suoi Angeli Investitori. Marco li ha messi tutti nella stessa chat.' },
  { id: 'c_simulation_0', branch: 'space', parent: 'c_ae_2', col: 6.5, row: 8, era: 9, label: 'Turbo Simulazione',
    lore: 'Il tempo simulato scorre al triplo. Dentro nessuno se n\u2019è accorto, tranne un gatto.' },
];

export const TECH_NODE_MAP = new Map(TECH_NODES.map((n) => [n.id, n]));
export const TECH_COLS = 8;
export const TECH_ROWS = Math.max(...TECH_NODES.map((n) => n.row)) + 1;

export type TechNodeState = 'unlocked' | 'affordable' | 'available' | 'locked';

export function techUpgrade(node: TechNode): UpgradeDef | undefined {
  return CASH_UPGRADE_MAP.get(node.id);
}

export function techColor(node: TechNode): string {
  return node.branch ? TECH_BRANCH_MAP.get(node.branch)!.color : TECH_ROOT_COLOR;
}

export function isTechUnlocked(id: string, owned: readonly string[]): boolean {
  return id === TECH_ROOT_ID || owned.includes(id);
}

/**
 * Unlocked: upgrade owned (bought here or in "Lista"; old saves included).
 * Available: parent unlocked; affordable if cash and RP cover the cost. Locked otherwise.
 */
export function techNodeState(node: TechNode, owned: readonly string[], cash: number, research: number): TechNodeState {
  if (isTechUnlocked(node.id, owned)) return 'unlocked';
  if (node.parent && !isTechUnlocked(node.parent, owned)) return 'locked';
  const u = techUpgrade(node);
  return u && canAffordUpgrade(u, cash, research) ? 'affordable' : 'available';
}

export function countAffordableTech(owned: readonly string[], cash: number, research: number): number {
  return TECH_NODES.filter((n) => techNodeState(n, owned, cash, research) === 'affordable').length;
}

/** Exact gameplay effect, derived from the real upgrade definition. */
export function techEffectLabel(node: TechNode): string {
  const u = techUpgrade(node);
  if (!u) return 'Sblocca l\u2019albero tecnologico';
  const e = u.effect;
  if (e.kind === 'global') return `Tutti i business x${e.mult} · Tap x${e.mult}`;
  if (e.kind === 'research') return `Punti Ricerca x${e.mult}`;
  if (e.kind === 'angelEff') return `Efficacia Angeli +${Math.round(e.add * 100)}%`;
  const names = e.ids.map((id) => BUSINESSES[id]?.short ?? '?').join(', ');
  return `Profitti ${names} x${e.mult}`;
}
