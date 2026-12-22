import { useState } from 'react';
import { formatMoney, formatNumber, formatPercent } from '../engine/format';
import { ANGEL_BASE, ANGEL_EXP, nextAngelProgress, PRESTIGE_THRESHOLD } from '../engine/math';
import { countAffordableMeta, metaBonuses } from '../data/metaTree';
import { GameStore } from '../engine/store';
import { AngelIcon } from '../sprites/Portraits';
import { MetaTree } from './MetaTree';
import { ConfirmModal } from './Modal';

export function PrestigeTab({ game }: { game: GameStore }) {
  const s = game.state;
  const [view, setView] = useState<'angels' | 'meta'>('angels');
  const [confirm, setConfirm] = useState(false);
  const claimable = game.claimable();
  const eff = game.stats.angelEff;
  const next = nextAngelProgress(s.totalEarnings);
  const shards = game.claimableShards();
  const metaAff = countAffordableMeta(s.metaUpgrades, s.shards);
  const meta = metaBonuses(s.metaUpgrades);

  const tabs = (
    <div className="segmented" role="tablist" aria-label="Vista prestigio">
      <button
        role="tab"
        aria-selected={view === 'angels'}
        className={`seg-btn ${view === 'angels' ? 'active' : ''}`}
        onClick={() => setView('angels')}
      >
        Prestigio & Angeli
      </button>
      <button
        role="tab"
        aria-selected={view === 'meta'}
        className={`seg-btn ${view === 'meta' ? 'active' : ''}`}
        onClick={() => setView('meta')}
      >
        Meta-Albero ✦ {metaAff > 0 && <span className="badge inline">{metaAff}</span>}
      </button>
    </div>
  );

  if (view === 'meta') {
    return (
      <section className="tab-page">
        <h2 className="section-title">META-ALBERO DELLA SINGOLARITÀ</h2>
        {tabs}
        <MetaTree game={game} />
      </section>
    );
  }

  return (
    <section className="tab-page">
      <h2 className="section-title">ANGELI INVESTITORI</h2>
      {tabs}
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
          <span className="label">Frammenti dal Prestigio</span>
          <span className="value cyan">+{formatNumber(shards, 0)} ✦</span>
        </div>
        <div className="stat pixel-box">
          <span className="label">Frammenti disponibili</span>
          <span className="value cyan">{formatNumber(s.shards, 0)} ✦</span>
        </div>
        <div className="stat pixel-box">
          <span className="label">Ricerca totale</span>
          <span className="value">{formatNumber(Math.floor(s.totalResearch), 0)} RP</span>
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
        <span className="label small">
          Formula: {ANGEL_BASE} × (guadagni totali / {formatMoney(PRESTIGE_THRESHOLD)})^{ANGEL_EXP} − Angeli già reclamati
        </span>
        <span className="label small">
          Frammenti ✦: crescono con l'ordine di grandezza dei guadagni totali e con l'Era raggiunta (minimo +1 a Prestigio)
        </span>
      </div>

      <button
        className={`arcade-btn huge ${claimable > 0 ? 'magenta' : 'disabled'}`}
        disabled={claimable <= 0}
        onClick={() => setConfirm(true)}
      >
        INCASSA E RESETTA
        <span className="buy-cost">
          +{formatNumber(claimable, 0)} Angeli · +{formatNumber(shards, 0)} ✦
        </span>
      </button>
      {claimable <= 0 && <p className="hint center">{s.totalEarnings < PRESTIGE_THRESHOLD ? `I primi Angeli arrivano a ${formatMoney(PRESTIGE_THRESHOLD)} di guadagni totali.` : 'Guadagna di più per attirare altri Angeli.'}</p>}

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
            Riceverai <strong className="magenta">+{formatNumber(claimable, 0)} Angeli</strong> e{' '}
            <strong className="cyan">+{formatNumber(shards, 0)} ✦ Frammenti</strong>. Nuovo bonus:{' '}
            <strong className="green">+{formatPercent((s.angels + claimable) * eff)}</strong>.
          </p>
          <div className="reset-cols">
            <div>
              <h4 className="red">SI AZZERA</h4>
              <ul>
                <li>Cash</li>
                <li>Business posseduti</li>
                <li>Manager</li>
                <li>Upgrade Cash e Albero Tech</li>
                <li>
                  Punti Ricerca{meta.keepResearch > 0 ? ` (conservi il ${formatPercent(meta.keepResearch)})` : ''}
                </li>
              </ul>
            </div>
            <div>
              <h4 className="green">RESTA</h4>
              <ul>
                <li>Angeli & Upgrade Angeli</li>
                <li>Frammenti ✦ e Meta-Albero</li>
                <li>Capitoli e bonus Storia</li>
                <li>Traguardi e il loro bonus</li>
                <li>Statistiche totali</li>
              </ul>
            </div>
          </div>
        </ConfirmModal>
      )}
    </section>
  );
}
