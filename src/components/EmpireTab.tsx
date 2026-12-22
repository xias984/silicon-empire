import { BUSINESSES } from '../data/businesses';
import { ALL_MILESTONES, milestoneLabel } from '../data/milestones';
import { GameStore } from '../engine/store';
import { minOwned, nextMilestone } from '../engine/stats';
import { BusinessCard } from './BusinessCard';
import { EmpireDiorama } from './EmpireDiorama';
import { MissionsBar } from './MissionsBar';

export function EmpireTab({ game, onOpenStory }: { game: GameStore; onOpenStory?: () => void }) {
  const s = game.state;
  // Show every owned business plus the next locked one as a teaser.
  let lastOwned = 0;
  s.businesses.forEach((b, i) => {
    if (b.owned > 0) lastOwned = i;
  });
  const visible = BUSINESSES.filter((_, i) => i <= lastOwned + 1);
  const hidden = BUSINESSES.length - visible.length;
  const lowest = minOwned(s);
  const allNext = nextMilestone(lowest, ALL_MILESTONES);

  return (
    <section className="tab-page">
      <EmpireDiorama game={game} onOpenStory={onOpenStory} />
      <MissionsBar game={game} />
      <div className="all-ms pixel-box">
        <span className="all-ms-title">TUTTI I BUSINESS · ERE I–VI</span>
        {allNext.milestone ? (
          <>
            <div className="ms-bar wide">
              <div
                className="ms-fill"
                style={{
                  width: `${Math.min(1, (lowest - allNext.prev) / Math.max(1, allNext.milestone.threshold - allNext.prev)) * 100}%`,
                }}
              />
            </div>
            <span className="ms-label">
              Min {lowest}/{allNext.milestone.threshold} · {milestoneLabel(allNext.milestone)} globale
            </span>
          </>
        ) : (
          <span className="ms-label">Tutti i traguardi globali raggiunti!</span>
        )}
      </div>

      {game.autoBuyUnlocked && (
        <button
          type="button"
          role="switch"
          aria-checked={s.autoBuyEnabled}
          className={`auto-buy pixel-box ${s.autoBuyEnabled ? 'on' : ''}`}
          onClick={() => game.toggleAutoBuy()}
        >
          <span className="auto-buy-text">
            <span className="all-ms-title">AUTO-BUYER</span>
            <span className="ms-label">Compra i livelli più redditizi, mai oltre metà della cassa</span>
          </span>
          <span className="auto-buy-state">{s.autoBuyEnabled ? 'ON' : 'OFF'}</span>
        </button>
      )}

      <div className="biz-grid">
        {visible.map((b) => (
          <BusinessCard key={b.id} game={game} id={b.id} />
        ))}
      </div>
      {hidden > 0 && (
        <p className="hint center">+{hidden} business segreti da scoprire…</p>
      )}
    </section>
  );
}
