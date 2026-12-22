import { useState } from 'react';
import { formatMoney, formatNumber, formatPercent } from '../engine/format';
import { nextAngelProgress } from '../engine/math';
import { GameStore } from '../engine/store';
import { AngelIcon } from '../sprites/Portraits';
import { ConfirmModal } from './Modal';

export function PrestigeTab({ game }: { game: GameStore }) {
  const s = game.state;
  const [confirm, setConfirm] = useState(false);
  const claimable = game.claimable();
  const eff = game.stats.angelEff;
  const next = nextAngelProgress(s.totalEarnings);

  return (
    <section className="tab-page">
      <h2 className="section-title">ANGELI INVESTITORI</h2>
      <div className="prestige-hero pixel-box">
        <div className="angel-float">
          <AngelIcon size={96} />
        </div>
        <div className="prestige-big">
          <span className="label">Angeli attivi</span>
          <span className="value amber">{formatNumber(s.angels, 0)}</span>
          <span className="label">Bonus profitti: <strong className="green">+{formatPercent(s.angels * eff)}</strong></span>
          <span className="label small">({formatPercent(eff)} per Angelo)</span>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat pixel-box">
          <span className="label">Guadagni sessione</span>
          <span className="value">{formatMoney(s.sessionEarnings)}</span>
        </div>
        <div className="stat pixel-box">
          <span className="label">Guadagni totali</span>
          <span className="value">{formatMoney(s.totalEarnings)}</span>
        </div>
        <div className="stat pixel-box">
          <span className="label">Angeli reclamabili</span>
          <span className="value magenta">+{formatNumber(claimable, 0)}</span>
        </div>
        <div className="stat pixel-box">
          <span className="label">Prestigi effettuati</span>
          <span className="value">{formatNumber(s.prestiges, 0)}</span>
        </div>
      </div>

      <div className="pixel-box next-angel">
        <span className="label">Prossimo Angelo tra {formatMoney(next.needed)}</span>
        <div className="ms-bar wide">
          <div className="ms-fill magenta" style={{ width: `${next.progress * 100}%` }} />
        </div>
        <span className="label small">Formula: 150 × √(guadagni totali / $1 B) − Angeli già reclamati</span>
      </div>

      <button
        className={`arcade-btn huge ${claimable > 0 ? 'magenta' : 'disabled'}`}
        disabled={claimable <= 0}
        onClick={() => setConfirm(true)}
      >
        INCASSA E RESETTA
        <span className="buy-cost">+{formatNumber(claimable, 0)} Angeli</span>
      </button>
      {claimable <= 0 && <p className="hint center">Guadagna di più per attirare i primi Angeli (~$100M – $1B totali).</p>}

      {confirm && (
        <ConfirmModal
          title="Incassa e Resetta?"
          tone="angel"
          confirmLabel="Resetta!"
          onCancel={() => setConfirm(false)}
          onConfirm={() => {
            setConfirm(false);
            game.prestige();
          }}
        >
          <p>
            Riceverai <strong className="magenta">+{formatNumber(claimable, 0)} Angeli</strong>. Nuovo bonus:{' '}
            <strong className="green">+{formatPercent((s.angels + claimable) * eff)}</strong>.
          </p>
          <div className="reset-cols">
            <div>
              <h4 className="red">SI AZZERA</h4>
              <ul>
                <li>Cash</li>
                <li>Business posseduti</li>
                <li>Manager</li>
                <li>Upgrade Cash</li>
              </ul>
            </div>
            <div>
              <h4 className="green">RESTA</h4>
              <ul>
                <li>Angeli & Upgrade Angeli</li>
                <li>Capitoli e bonus Storia</li>
                <li>Statistiche totali</li>
              </ul>
            </div>
          </div>
        </ConfirmModal>
      )}
    </section>
  );
}
