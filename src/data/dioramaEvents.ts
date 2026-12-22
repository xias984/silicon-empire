import type { BoostKind } from '../engine/types';

export interface BoostSpec {
  kind: BoostKind;
  multiplier: number;
  seconds: number;
}

/** What the player gets: cash (in seconds of production) and/or timed boosts. */
export interface EventOutcome {
  cashSeconds?: number;
  boosts?: BoostSpec[];
  /** Short comment shown in the toast. */
  line: string;
}

interface EventBase {
  id: string;
  name: string;
  /** Glow color of the diorama object. */
  color: string;
}

export interface InstantEvent extends EventBase {
  type: 'instant';
  outcome: EventOutcome;
}

export interface DilemmaEvent extends EventBase {
  type: 'dilemma';
  situation: string;
  safe: { label: string; outcome: EventOutcome };
  risk: { label: string; /** 0..1 */ chance: number; success: EventOutcome; failure: EventOutcome };
}

export type DioramaEvent = InstantEvent | DilemmaEvent;

export const DIORAMA_EVENTS: DioramaEvent[] = [
  {
    id: 'data_rain',
    type: 'instant',
    name: 'Pioggia di Dati',
    color: '#00f0ff',
    outcome: { cashSeconds: 20, line: 'Dati dal cielo, e nessuno ha chiesto il consenso ai cookie.' },
  },
  {
    id: 'viral_post',
    type: 'instant',
    name: 'Post Virale',
    color: '#ff2a85',
    outcome: { boosts: [{ kind: 'profit', multiplier: 3, seconds: 30 }], line: 'Un milione di like. Mia madre: due.' },
  },
  {
    id: 'overclock',
    type: 'instant',
    name: 'Overclock dei Server',
    color: '#ffb000',
    outcome: { boosts: [{ kind: 'speed', multiplier: 2, seconds: 30 }], line: 'Le ventole decollano, i server pure.' },
  },
  {
    id: 'key_frenzy',
    type: 'instant',
    name: 'Frenesia da Tastiera',
    color: '#39ff14',
    outcome: { boosts: [{ kind: 'tap', multiplier: 5, seconds: 20 }], line: 'Dita calde, tastiera fumante: tocca il diorama!' },
  },
  {
    id: 'vc_pitch',
    type: 'dilemma',
    name: 'Pitch di un VC',
    color: '#ffd24a',
    situation: 'Un VC in gilet mi offre un assegno subito. Oppure gli presento la visione completa: 74 slide.',
    safe: {
      label: "Prendi l'assegno",
      outcome: { cashSeconds: 15, line: 'Assegno incassato prima che cambiasse idea.' },
    },
    risk: {
      label: 'Presenta le 74 slide',
      chance: 0.6,
      success: { boosts: [{ kind: 'profit', multiplier: 5, seconds: 45 }], line: 'Ha pianto alla slide 52. Investe tutto!' },
      failure: { cashSeconds: 5, line: 'Si è addormentato alla slide 9. Mi ha lasciato la mancia.' },
    },
  },
  {
    id: 'critical_bug',
    type: 'dilemma',
    name: 'Bug Critico in Produzione',
    color: '#ff4d4d',
    situation: 'È venerdì, sono le 18:00 e la produzione è in fiamme. Rollback prudente o riscrivo tutto al volo?',
    safe: {
      label: 'Fai il rollback',
      outcome: { boosts: [{ kind: 'speed', multiplier: 1.5, seconds: 25 }], line: 'Rollback pulito. Quasi mi annoio.' },
    },
    risk: {
      label: 'Riscrivi in produzione',
      chance: 0.65,
      success: { boosts: [{ kind: 'speed', multiplier: 3, seconds: 45 }], line: 'Era un punto e virgola. Ora vola!' },
      failure: { line: 'Ho risolto il bug. Ora ce ne sono sette, ma li chiamo funzionalità.' },
    },
  },
  {
    id: 'partnership',
    type: 'dilemma',
    name: 'Offerta di Partnership',
    color: '#b26bff',
    situation: 'Una multinazionale vuole il mio logo sulle sue tazze. Compenso fisso o percentuale sulle vendite?',
    safe: {
      label: 'Compenso fisso',
      outcome: { cashSeconds: 18, line: 'Pagamento puntuale. Un evento storico.' },
    },
    risk: {
      label: 'Percentuale sulle vendite',
      chance: 0.6,
      success: { boosts: [{ kind: 'profit', multiplier: 4, seconds: 40 }], line: 'Le tazze vanno a ruba. Letteralmente.' },
      failure: { cashSeconds: 4, line: 'Hanno venduto sei tazze. Quattro a me.' },
    },
  },
  {
    id: 'silicon_meteor',
    type: 'dilemma',
    name: 'Meteorite di Silicio',
    color: '#ff7a1a',
    situation: 'È caduto un meteorite di silicio purissimo nel parcheggio. Ne gratto un pezzetto o lo collego ai server?',
    safe: {
      label: 'Gratta un pezzetto',
      outcome: { boosts: [{ kind: 'tap', multiplier: 3, seconds: 30 }], line: 'Polpastrelli al silicio: ogni tocco vale di più.' },
    },
    risk: {
      label: 'Collegalo ai server',
      chance: 0.65,
      success: {
        boosts: [
          { kind: 'profit', multiplier: 4, seconds: 30 },
          { kind: 'speed', multiplier: 2, seconds: 30 },
        ],
        line: 'Tecnologia aliena, e senza abbonamento!',
      },
      failure: { cashSeconds: 6, line: 'Era ghiaia luccicante. Venduta a un collezionista.' },
    },
  },
];

export const DIORAMA_EVENT_MAP = new Map(DIORAMA_EVENTS.map((e) => [e.id, e]));

export const BOOST_META: Record<BoostKind, { icon: string; name: string }> = {
  profit: { icon: '⚡', name: 'profitto' },
  speed: { icon: '⏩', name: 'velocità' },
  tap: { icon: '👆', name: 'tap' },
};

/** "×3 profitto per 30s", "+$120", or "niente". */
export function describeOutcome(o: EventOutcome, formatCash: (seconds: number) => string): string {
  const parts: string[] = [];
  if (o.cashSeconds) parts.push(`+${formatCash(o.cashSeconds)}`);
  for (const b of o.boosts ?? []) parts.push(`×${b.multiplier} ${BOOST_META[b.kind].name} per ${b.seconds}s`);
  return parts.length ? parts.join(' e ') : 'niente';
}

/** Same outcome with longer boosts (Eventi Quantistici). */
export function extendBoosts(o: EventOutcome, durationMult: number): EventOutcome {
  if (durationMult === 1 || !o.boosts) return o;
  return { ...o, boosts: o.boosts.map((b) => ({ ...b, seconds: Math.round(b.seconds * durationMult * 10) / 10 })) };
}
