import { useRef } from 'react';
import { describeOutcome, extendBoosts } from '../data/dioramaEvents';
import type { DilemmaEvent, EventOutcome } from '../data/dioramaEvents';
import { metaBonuses } from '../data/metaTree';
import { stageForEarnings } from '../data/protagonist';
import { formatMoney } from '../engine/format';
import { eventCash } from '../engine/stats';
import type { GameStore } from '../engine/store';
import { MarcoPortrait } from '../sprites/Portraits';
import { Modal } from './Modal';

/** Ignore input right after opening: the tap that opened the modal could land on a button. */
const ARM_MS = 400;

interface Props {
  game: GameStore;
  event: DilemmaEvent;
  onChoose: (choice: 'safe' | 'risk') => void;
}

export function DilemmaModal({ game, event, onChoose }: Props) {
  const openedAt = useRef(performance.now());
  const chosen = useRef(false);
  const stage = stageForEarnings(game.state.totalEarnings);
  const cash = (seconds: number) => formatMoney(eventCash(game.stats, seconds));
  const { eventDuration } = metaBonuses(game.state.metaUpgrades);
  const describe = (o: EventOutcome) => describeOutcome(extendBoosts(o, eventDuration), cash);
  const pct = Math.round(event.risk.chance * 100);

  const choose = (choice: 'safe' | 'risk') => {
    if (chosen.current || performance.now() - openedAt.current < ARM_MS) return;
    chosen.current = true;
    onChoose(choice);
  };

  return (
    <Modal title={event.name} tone="story" className="dilemma">
      <div className="dilemma-body">
        <MarcoPortrait stage={stage.id} size={72} />
        <p>{event.situation}</p>
      </div>
      <div
        className="dilemma-choices"
        onKeyDown={(e) => {
          if (e.repeat) e.preventDefault(); // a held Enter must not pick an answer
        }}
      >
        <button type="button" className="arcade-btn green" autoFocus onClick={() => choose('safe')}>
          <span>{event.safe.label}</span>
          <span className="dilemma-odds">Sicuro: {describe(event.safe.outcome)}</span>
        </button>
        <button type="button" className="arcade-btn magenta" onClick={() => choose('risk')}>
          <span>{event.risk.label}</span>
          <span className="dilemma-odds">
            {pct}%: {describe(event.risk.success)}
          </span>
          <span className="dilemma-odds">
            {100 - pct}%: {describe(event.risk.failure)}
          </span>
        </button>
      </div>
    </Modal>
  );
}
