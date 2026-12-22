import { useState } from 'react';
import { BUSINESSES } from '../data/businesses';
import { ANGEL_UPGRADES, canAffordUpgrade, CASH_UPGRADES, UpgradeDef } from '../data/upgrades';
import { formatNumber, formatPercent } from '../engine/format';
import { GameStore } from '../engine/store';
import { AngelIcon, BusinessIcon } from '../sprites/Portraits';
import { countAffordableTech } from '../data/techTree';
import { ICON_BRAIN } from '../sprites/icons';
import { PixelIcon } from './PixelIcon';
import { UpgradeCost } from './UpgradeCost';
import { ConfirmModal } from './Modal';
import { TechTree } from './TechTree';

function UpgradeIcon({ u, angel }: { u: UpgradeDef; angel: boolean }) {
  if (u.effect.kind === 'biz' && u.effect.ids.length === 1) return <BusinessIcon id={u.effect.ids[0]} size={44} />;
  if (angel || u.effect.kind === 'angelEff') return <AngelIcon size={44} />;
  if (u.effect.kind === 'research') return <span className="cyan"><PixelIcon grid={ICON_BRAIN} size={32} /></span>;
  return <span className="upg-glyph">{u.effect.kind === 'global' ? `x${u.effect.mult}` : '★'}</span>;
}

export function UpgradesTab({ game }: { game: GameStore }) {
  const s = game.state;
  const [view, setView] = useState<'tree' | 'cash' | 'angel'>('tree');
  const mode: 'cash' | 'angel' = view === 'angel' ? 'angel' : 'cash';
  const [confirm, setConfirm] = useState<UpgradeDef | null>(null);

  const list = mode === 'cash' ? CASH_UPGRADES : ANGEL_UPGRADES;
  const owned = mode === 'cash' ? s.cashUpgrades : s.angelUpgrades;
  const available = list.filter((u) => !owned.includes(u.id));
  const bought = list.length - available.length;
  const cashAff = CASH_UPGRADES.filter((u) => !s.cashUpgrades.includes(u.id) && canAffordUpgrade(u, s.cash, s.research)).length;
  const angelAff = ANGEL_UPGRADES.filter((u) => !s.angelUpgrades.includes(u.id) && s.angels >= u.cost).length;
  const bulkCount = game.buyableCashUpgrades().length;
  const treeAff = countAffordableTech(s.cashUpgrades, s.cash, s.research);

  const buy = (u: UpgradeDef) => {
    if (mode === 'cash') game.buyCashUpgrade(u.id);
    else if (u.cost > s.angels * 0.1) setConfirm(u);
    else game.buyAngelUpgrade(u.id);
  };

  return (
    <section className="tab-page">
      <h2 className="section-title">UPGRADE</h2>
      <div className="segmented three" role="tablist" aria-label="Vista upgrade">
        <button
          role="tab"
          aria-selected={view === 'tree'}
          className={`seg-btn ${view === 'tree' ? 'active' : ''}`}
          onClick={() => setView('tree')}
        >
          Albero Tech {treeAff > 0 && <span className="badge inline">{treeAff}</span>}
        </button>
        <button
          role="tab"
          aria-selected={view === 'cash'}
          className={`seg-btn ${view === 'cash' ? 'active' : ''}`}
          onClick={() => setView('cash')}
        >
          Lista {cashAff > 0 && <span className="badge inline">{cashAff}</span>}
        </button>
        <button
          role="tab"
          aria-selected={view === 'angel'}
          className={`seg-btn ${view === 'angel' ? 'active' : ''}`}
          onClick={() => setView('angel')}
        >
          Angeli {angelAff > 0 && <span className="badge inline">{angelAff}</span>}
        </button>
      </div>
      <p className="hint">
        {view === 'tree'
          ? 'Dal garage alla Singolarità: tocca un nodo per i dettagli. Le scoperte avanzate richiedono anche Punti Ricerca (RP), generati dai cicli dei business e dai tap. Si azzera con il Prestigio.'
          : view === 'cash'
            ? 'Moltiplicatori x3 per i singoli business e boost globali. Si azzerano con il Prestigio.'
            : `Spendi Angeli per bonus permanenti. Attenzione: ogni Angelo speso riduce il bonus (+${formatPercent(game.stats.angelEff)} per Angelo).`}
      </p>

      {mode === 'cash' && bulkCount > 0 && (
        <button
          type="button"
          className="arcade-btn amber bulk-btn"
          onClick={() => game.buyAllAffordableUpgrades()}
          aria-label={`Compra tutto: ${bulkCount} upgrade`}
        >
          ⚡ COMPRA TUTTO ({bulkCount})
        </button>
      )}

      {view === 'tree' && <TechTree game={game} />}

      {view !== 'tree' && (
      <div className="list-grid">
        {available.map((u) => {
          const affordable = mode === 'cash' ? canAffordUpgrade(u, s.cash, s.research) : s.angels >= u.cost;
          const target =
            u.effect.kind === 'biz' && u.effect.ids.length === 1 ? BUSINESSES[u.effect.ids[0]].name : null;
          return (
            <article key={u.id} className={`row-card pixel-box ${affordable ? 'ready' : ''}`}>
              <div className="upg-icon">
                <UpgradeIcon u={u} angel={mode === 'angel'} />
              </div>
              <div className="row-main">
                <h3 className="row-title">{u.name}</h3>
                <span className="row-sub">{target ?? (mode === 'angel' ? 'Benedizione permanente' : 'Bonus globale')}</span>
                <p className="row-desc">{u.desc}</p>
              </div>
              <div className="row-action">
                <button
                  className={`arcade-btn ${affordable ? (mode === 'angel' ? 'magenta' : 'green') : 'disabled'}`}
                  disabled={!affordable}
                  onClick={() => buy(u)}
                >
                  <span className="buy-qty">COMPRA</span>
                  <span className="buy-cost">
                    {mode === 'cash' ? <UpgradeCost u={u} /> : `${formatNumber(u.cost, 0)} Angeli`}
                  </span>
                </button>
              </div>
            </article>
          );
        })}
        {available.length === 0 && <p className="hint center">Hai comprato tutto. Sei il Re del Silicio.</p>}
      </div>
      )}
      {view !== 'tree' && bought > 0 && <p className="hint center">✔ {bought} upgrade già acquistati</p>}

      {confirm && (
        <ConfirmModal
          title="Spendere Angeli?"
          tone="angel"
          confirmLabel="Benedici"
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            game.buyAngelUpgrade(confirm.id);
            setConfirm(null);
          }}
        >
          <p>
            <strong>{confirm.name}</strong> costa <strong>{formatNumber(confirm.cost, 0)} Angeli</strong>, cioè il{' '}
            <strong>{formatPercent(confirm.cost / Math.max(1, s.angels))}</strong> dei tuoi Angeli attivi.
          </p>
          <p>
            Il bonus Angeli scenderà da +{formatPercent(s.angels * game.stats.angelEff)} a +
            {formatPercent(Math.max(0, s.angels - confirm.cost) * game.stats.angelEff)}. In cambio: {confirm.desc}.
          </p>
        </ConfirmModal>
      )}
    </section>
  );
}
