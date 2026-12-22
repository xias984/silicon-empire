import type { GameState } from '../engine/types';
import { BUSINESSES } from './businesses';

export const STORY_BONUS_PER_CHAPTER = 0.05;

export interface ChapterProgress {
  value: number; // 0..1
  label: string;
}

export interface ChapterDef {
  id: number;
  title: string;
  objective: string;
  check: (s: GameState) => boolean;
  progress: (s: GameState) => ChapterProgress;
  lines: string[];
}

const money = (target: number, label: string) => (s: GameState): ChapterProgress => ({
  value: Math.min(1, Math.max(0, s.totalEarnings / target)),
  label,
});

const ownBiz = (id: number) => (s: GameState): ChapterProgress => {
  const owned = s.businesses[id]?.owned ?? 0;
  if (owned > 0) return { value: 1, label: 'Sbloccato!' };
  const cost = BUSINESSES[id].baseCost;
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
    title: 'Cap. 1 — I Primi $1.000',
    objective: 'Guadagna $1.000 in totale',
    check: (s) => s.totalEarnings >= 1_000,
    progress: money(1_000, 'Guadagni totali'),
    lines: [
      'MILLE DOLLARI! Ho controllato tre volte, non è un bug. Beh, forse un po\u2019.',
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
    objective: 'Guadagna $1 Qa in totale',
    check: (s) => s.totalEarnings >= 1e15,
    progress: money(1e15, 'Guadagni totali'),
    lines: [
      'Un quadrilione. Le banche centrali mi chiamano per chiedere consigli. Rispondo con meme.',
      'L\u2019economia ha raggiunto la singolarità: il denaro ora si guadagna da solo e si lamenta degli straordinari.',
      'Byte, il ragazzo del garage, è diventato una forza della natura. Ma non abbiamo ancora finito.',
    ],
  },
  {
    id: 10,
    title: 'Epilogo — Impero Galattico',
    objective: 'Guadagna $1 Qi in totale',
    check: (s) => s.totalEarnings >= 1e18,
    progress: money(1e18, 'Guadagni totali'),
    lines: [
      'Un quintilione. Le galassie vicine pagano in abbonamento. Annuale, con lo sconto.',
      'A volte torno nel garage di Torino. Il portatile è ancora lì. La ventola fa ancora rumore.',
      'Ogni impero comincia con un dollaro e un caffè. Il mio è diventato galattico. Il tuo? Continua a cliccare.',
      'FINE... o forse solo il prossimo loop.',
    ],
  },
];
