import { stageForEarnings } from '../data/protagonist';
import { formatDuration, formatMoney, formatNumber } from '../engine/format';
import { GameStore } from '../engine/store';
import type { OfflineReport } from '../engine/types';
import { MarcoPortrait } from '../sprites/Portraits';
import { Modal } from './Modal';

export function OfflineModal({ game, report, onClose }: { game: GameStore; report: OfflineReport; onClose: () => void }) {
  const stage = stageForEarnings(game.state.totalEarnings);
  return (
    <Modal title="Bentornato, Byte!" onClose={onClose} tone="story">
      <div className="offline">
        <MarcoPortrait stage={stage.id} size={96} />
        <div>
          <p>Sei stato via per <strong className="cyan">{formatDuration(report.seconds)}</strong>.</p>
          <p>I tuoi Manager non hanno dormito (né mangiato, né chiesto ferie). Hanno incassato:</p>
          <p className="offline-amount">{formatMoney(report.earned)}</p>
          {report.research >= 1 && (
            <p>
              Più <strong className="cyan">{formatNumber(Math.floor(report.research), 0)} RP</strong> di ricerca notturna.
            </p>
          )}
        </div>
      </div>
      <div className="modal-actions">
        <button className="arcade-btn green" onClick={onClose}>
          INCASSA!
        </button>
      </div>
    </Modal>
  );
}
