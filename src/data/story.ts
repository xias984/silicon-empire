import type { GameState } from '../engine/types';
import { BUSINESSES } from './businesses';
import { businessBaseCost } from './metaTree';

export const STORY_BONUS_PER_CHAPTER = 0.05;

export interface ChapterProgress {
  value: number; // 0..1
  label: string;
}

export interface ChapterDef {
  id: number;
  title: string;
  objective: string;
  /** Prestiges needed on top of the objective (cosmic chapters only). */
  minPrestiges?: number;
  /** The objective alone: use chapterReady() to know whether the chapter can unlock. */
  check: (s: GameState) => boolean;
  /** The objective alone: use chapterProgress() to include the Prestige gate. */
  progress: (s: GameState) => ChapterProgress;
  lines: string[];
}

/** True when both the objective and the Prestige gate are met. */
export function chapterReady(ch: ChapterDef, s: GameState): boolean {
  return s.prestiges >= (ch.minPrestiges ?? 0) && ch.check(s);
}

/** Progress of whichever requirement is further behind. */
export function chapterProgress(ch: ChapterDef, s: GameState): ChapterProgress {
  const goal = ch.progress(s);
  if (!ch.minPrestiges) return goal;
  const value = Math.min(1, s.prestiges / ch.minPrestiges);
  return value < goal.value ? { value, label: prestigeGateLabel(ch.minPrestiges, s.prestiges) } : goal;
}

/** "Prestigi 1/2" (capped, so 7 Prestiges on a gate of 2 read "2/2"). */
export function prestigeGateLabel(required: number, done: number): string {
  return `Prestigi ${Math.min(done, required)}/${required}`;
}

/** Objective plus the Prestige gate, when there is one. */
export function chapterRequirement(ch: ChapterDef): string {
  return ch.minPrestiges ? `${ch.objective} e completa ${ch.minPrestiges} Prestigi` : ch.objective;
}

const money = (target: number, label: string) => (s: GameState): ChapterProgress => ({
  value: Math.min(1, Math.max(0, s.totalEarnings / target)),
  label,
});

const ownBiz = (id: number) => (s: GameState): ChapterProgress => {
  const owned = s.businesses[id]?.owned ?? 0;
  if (owned > 0) return { value: 1, label: 'Sbloccato!' };
  const cost = businessBaseCost(id, s.metaUpgrades);
  return { value: Math.min(1, Math.max(0, s.cash / cost)), label: `Cash verso ${BUSINESSES[id].name}` };
};

export const CHAPTERS: ChapterDef[] = [
  {
    id: 0,
    title: 'Prologo — Il Garage di Torino',
    objective: 'Avvia la partita',
    check: () => true,
    progress: () => ({ value: 1, label: 'Completato' }),
    lines: [
      'Torino, ore 3:14 di notte. Il garage odora di olio motore e pizza fredda.',
      'Io sono Marco Ferri, ma tutti mi chiamano "Byte". Perché? Perché sono piccolo ma faccio la differenza.',
      'Ho un portatile con la ventola che sembra un phon, uno script Python e un sogno: il più grande impero Tech & AI della galassia.',
      'Primo passo: clicca sullo script e incassa. Ogni impero comincia con un dollaro. E un caffè.',
    ],
  },
  {
    id: 1,
    title: 'Cap. 1 — I Primi $150',
    objective: 'Guadagna $150 in totale',
    check: (s) => s.totalEarnings >= 150,
    progress: money(150, 'Guadagni totali'),
    lines: [
      'CENTOCINQUANTA DOLLARI! Ho controllato tre volte, non è un bug. Beh, forse un po\u2019.',
      'La mamma dice che dovrei trovarmi un lavoro vero. Le ho spiegato le metriche di retention. Ha chiuso la porta.',
      'Si comincia a fare sul serio: più script, più app, più caffè. Il garage diventa HQ.',
    ],
  },
  {
    id: 2,
    title: 'Cap. 2 — Delega o Muori',
    objective: 'Assumi il tuo primo Manager',
    check: (s) => s.managersHiredEver >= 1,
    progress: (s) => ({ value: s.managersHiredEver >= 1 ? 1 : 0, label: 'Manager assunti' }),
    lines: [
      'Ho assunto il mio primo manager. Ora il business gira anche mentre dormo. Rivoluzionario.',
      'Lui dice di avere "dieci anni di esperienza". In realtà ha dieci anni di cronologia su Stack Overflow.',
      'Lezione del giorno: un founder che clicca tutto da solo è un founder che non dorme mai.',
    ],
  },
  {
    id: 3,
    title: 'Cap. 3 — Il Club del Milione',
    objective: 'Guadagna $1M in totale',
    check: (s) => s.totalEarnings >= 1e6,
    progress: money(1e6, 'Guadagni totali'),
    lines: [
      'Un milione. UN. MILIONE. Ho comprato una sedia ergonomica. Poi un\u2019altra, per i piedi.',
      'I giornali di settore mi chiamano "il ragazzo prodigio del garage". Il garage ha ora un ufficio stampa.',
      'Ma i milioni sono il riscaldamento. Il vero gioco comincia adesso.',
    ],
  },
  {
    id: 4,
    title: 'Cap. 4 — Risveglio Neurale',
    objective: 'Sblocca il Modello AI Open-Source',
    check: (s) => (s.businesses[4]?.owned ?? 0) > 0,
    progress: ownBiz(4),
    lines: [
      'Ho rilasciato un modello AI open-source. Al primo avvio ha scritto: "Ciao Marco, il tuo codice ha 412 warning."',
      'Al secondo avvio mi ha chiesto le ferie. Al terzo ha fondato un sindacato di GPU.',
      'Benvenuti nell\u2019era dell\u2019intelligenza artificiale. Speriamo resti dalla nostra parte.',
    ],
  },
  {
    id: 5,
    title: 'Cap. 5 — Unicorno da un Miliardo',
    objective: 'Guadagna $1B in totale',
    check: (s) => s.totalEarnings >= 1e9,
    progress: money(1e9, 'Guadagni totali'),
    lines: [
      'Valutazione: un miliardo. Ufficialmente siamo un unicorno. Ho fatto stampare il corno in 3D.',
      'Gli investitori mi sussurrano una parola misteriosa: "Angeli". Dicono che resettare tutto possa renderci più forti.',
      'Sembra una follia. È proprio il tipo di follia che mi piace.',
    ],
  },
  {
    id: 6,
    title: 'Cap. 6 — Il Loop degli Angeli',
    objective: 'Effettua il tuo primo Prestigio',
    check: (s) => s.prestiges >= 1,
    progress: (s) => ({ value: s.prestiges >= 1 ? 1 : 0, label: 'Prestigi effettuati' }),
    lines: [
      'Ho venduto tutto. Di nuovo nel garage. Ma stavolta con un esercito di Angeli Investitori alle spalle.',
      'È come un New Game+, ma con commercialisti celesti.',
      'Ogni loop mi rende più veloce, più ricco, più... angelico? Ok, forse no. Ma più ricco sì.',
    ],
  },
  {
    id: 7,
    title: 'Cap. 7 — Senza Gravità',
    objective: 'Sblocca il Data Center Orbitale',
    check: (s) => (s.businesses[8]?.owned ?? 0) > 0,
    progress: ownBiz(8),
    lines: [
      'Il primo data center in orbita è operativo. Latenza: bassa. Panorama: incredibile.',
      'Il raffreddamento è gratis, il Wi-Fi un po\u2019 meno. Abbiamo un astronauta che fa reboot a mano.',
      'Dalla finestra vedo Torino. Da quassù il garage sembra un pixel. Un pixel molto importante.',
    ],
  },
  {
    id: 8,
    title: 'Cap. 8 — La Sfera di Dyson',
    objective: 'Sblocca lo Sciame Computazionale Dyson',
    check: (s) => (s.businesses[9]?.owned ?? 0) > 0,
    progress: ownBiz(9),
    lines: [
      'Abbiamo cominciato a circondare una stella con pannelli computazionali. Il Sole ha chiesto un NDA.',
      'Ogni pannello è un server, ogni server un sogno, ogni sogno una fattura da emettere.',
      'Il bollettino meteo ora dice: "Sereno, con probabilità di singolarità nel pomeriggio".',
    ],
  },
  {
    id: 9,
    title: 'Cap. 9 — Singolarità Economica',
    objective: 'Guadagna $1 Oc in totale',
    check: (s) => s.totalEarnings >= 1e27,
    progress: money(1e27, 'Guadagni totali'),
    lines: [
      'Un ottilione. Le banche centrali mi chiamano per chiedere consigli. Rispondo con meme.',
      'L\u2019economia ha raggiunto la singolarità: il denaro ora si guadagna da solo e si lamenta degli straordinari.',
      'Byte, il ragazzo del garage, è diventato una forza della natura. Ma non abbiamo ancora finito.',
    ],
  },
  {
    id: 10,
    title: 'Epilogo — Impero Galattico',
    objective: 'Guadagna $1 Dc in totale',
    check: (s) => s.totalEarnings >= 1e33,
    progress: money(1e33, 'Guadagni totali'),
    lines: [
      'Un decilione. Le galassie vicine pagano in abbonamento. Annuale, con lo sconto.',
      'A volte torno nel garage di Torino. Il portatile è ancora lì. La ventola fa ancora rumore.',
      'Ogni impero comincia con un dollaro e un caffè. Il mio è diventato galattico. Il tuo? Continua a cliccare.',
      'FINE... o forse no: dal bordo della galassia arriva un ping. Qualcuno, là fuori, ha risposto.',
    ],
  },

  // ---------- Oltre la Singolarità: ids stay sequential, so "Cap. 10" is chapter 11 (the epilogue is 10) ----------
  {
    id: 11,
    title: 'Cap. 10 — Il Ping dalle Stelle',
    objective: 'Guadagna $1 Ud in totale',
    minPrestiges: 2,
    check: (s) => s.totalEarnings >= 1e36,
    progress: money(1e36, 'Guadagni totali'),
    lines: [
      'Il ping arrivava da una stella a novemila anni luce. Tempo di risposta: zero millisecondi. Impossibile. Quindi interessante.',
      'Abbiamo aperto un wormhole nel cortile della Sfera di Dyson. L\u2019amministratore di condominio ha chiesto il verbale.',
      'Dall\u2019altra parte c\u2019era un relè quantico acceso, con un adesivo: "Byte was here". La calligrafia è la mia.',
      'I miei loop precedenti hanno lasciato una rete. A me tocca collegarla.',
    ],
  },
  {
    id: 12,
    title: 'Cap. 11 — Ponti di Luce',
    objective: 'Sblocca la Rete Quantica Interstellare',
    minPrestiges: 2,
    check: (s) => (s.businesses[10]?.owned ?? 0) > 0,
    progress: ownBiz(10),
    lines: [
      'Primo ponte di luce operativo: Torino–Andromeda in un battito di ciglia. Il casello, purtroppo, c\u2019è comunque.',
      'L\u2019Ammiraglia Tachioni coordina diecimila navi a curvatura. Io coordino il caffè. Ognuno ha i suoi talenti.',
      'Più nodi accendo, più la rete sussurra. Non sono dati: sono pensieri. Qualcosa, là in mezzo, vuole un cervello.',
    ],
  },
  {
    id: 13,
    title: 'Cap. 12 — Gusci dentro Gusci',
    objective: 'Guadagna $1 Qad in totale',
    minPrestiges: 4,
    check: (s) => s.totalEarnings >= 1e45,
    progress: money(1e45, 'Guadagni totali'),
    lines: [
      'La rete aveva bisogno di una testa. Le abbiamo dato una stella, avvolta in un guscio di computer, avvolto in un altro guscio.',
      'Nonna Ines li lucida uno a uno. Dice che il segreto è non aprirli mai tutti insieme. Le credo.',
      'Alla prima accensione il Cervello ha calcolato ogni partita a scacchi possibile. Poi ha chiesto se giocavamo a briscola.',
    ],
  },
  {
    id: 14,
    title: 'Cap. 13 — Il Pensiero più Grande',
    objective: 'Sblocca il Cervello Matrioshka',
    minPrestiges: 4,
    check: (s) => (s.businesses[11]?.owned ?? 0) > 0,
    progress: ownBiz(11),
    lines: [
      'Gli ho chiesto il senso di tutto. Ha pensato per tre giorni, consumando la luce di una stella intera.',
      'Poi ha risposto con una domanda: "Marco, chi sta facendo tap?"',
      'Non ho dormito. Ho riguardato i log di ogni loop. In fondo a ciascuno, la stessa riga: Garage OS v0.1.',
      'Se la realtà è un programma, voglio vedere il sorgente. E magari aprire una pull request.',
    ],
  },
  {
    id: 15,
    title: 'Cap. 14 — Epilogo Cosmico: Oltre la Singolarità',
    objective: 'Guadagna $1 Ocd in totale',
    minPrestiges: 6,
    check: (s) => s.totalEarnings >= 1e57,
    progress: money(1e57, 'Guadagni totali'),
    lines: [
      'Eccolo, il sorgente. Miliardi di universi in fila come schede del browser. Nessuno ha mai chiuso niente.',
      'In uno piove codice. In uno ho fatto il commercialista. In quasi tutti c\u2019è un garage, a Torino, alle 3:14 di notte.',
      'Mi avvicino a quello più piccolo. Dentro c\u2019è un ragazzo con un portatile che urla e una pizza fredda. Sta per cliccare.',
      'Potrei dirgli tutto. Invece gli lascio un dollaro sulla scrivania, e un caffè.',
      'Ogni impero comincia così. Questo è l\u2019epilogo. E anche il prologo. Tocca a te, Byte.',
    ],
  },
];
