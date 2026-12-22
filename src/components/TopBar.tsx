import { useEffect, useRef } from 'react';
import { ACHIEVEMENTS } from '../data/achievements';
import { stageForEarnings } from '../data/protagonist';
import { formatMoney, formatNumber, formatPercent } from '../engine/format';
import { GameStore } from '../engine/store';
import type { BuyMode } from '../engine/types';
import { ICON_BRAIN, ICON_GEAR } from '../sprites/icons';
import { AngelIcon, MarcoPortrait } from '../sprites/Portraits';
import { PixelIcon } from './PixelIcon';

const MODES: BuyMode[] = [1, 10, 100, 'max'];

interface Props {
  game: GameStore;
  onSettings: () => void;
  onGoPrestige: () => void;
  onAchievements: () => void;
}

export function TopBar({ game, onSettings, onGoPrestige, onAchievements }: Props) {
  const headerRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const sync = () => {
      document.documentElement.style.setProperty('--topbar-h', el.offsetHeight + 'px');
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const s = game.state;
  const stage = stageForEarnings(s.totalEarnings);
  const claimable = game.claimable();
  const active = formatNumber(s.angels, 0);
  const pending = formatNumber(claimable, 0);
  return (
    <header ref={headerRef} className="topbar">
      <div className="topbar-inner">
        <div className="brand">
          <MarcoPortrait stage={stage.id} size={36} />
          <div className="brand-text">
            <span className="logo">SILICON EMPIRE</span>
            <span className="rank">{stage.name}</span>
          </div>
          <div
            className="rp-pill"
            title={`Punti Ricerca: ${formatNumber(s.research)} · +${formatNumber(game.stats.researchPerSec)}/sec`}
          >
            <PixelIcon grid={ICON_BRAIN} size={16} />
            <span className="rp-info">
              <span className="rp-count">{formatNumber(Math.floor(s.research), 0)}</span>
              <span className="rp-rate">+{formatNumber(game.stats.researchPerSec)} RP/s</span>
            </span>
          </div>
          <button className="icon-btn settings-btn" onClick={onSettings} aria-label="Impostazioni">
            <PixelIcon grid={ICON_GEAR} size={22} />
          </button>
        </div>

        <div className="hud">
          <div className="cash-box">
            <span className="cash" aria-live="polite">{formatMoney(s.cash)}</span>
            <span className="persec">{formatMoney(game.stats.totalPerSec)}/sec</span>
          </div>
          <button
            type="button"
            className="angel-box"
            onClick={onGoPrestige}
            aria-label="Vai a Prestigio"
            title={`Angeli Investitori attivi: ${active}${claimable > 0 ? ` · ${pending} pronti con il Prestigio` : ''}`}
          >
            <AngelIcon size={22} />
            <span className="angel-info">
              <span className="angel-row">
                <span className="angel-count">{active}</span>
                <span className="angel-pct">+{formatPercent(s.angels * game.stats.angelEff)}</span>
              </span>
              {claimable > 0 && <span className="angel-pending">(+{pending} pronti)</span>}
            </span>
          </button>
        </div>

        <div className="buy-row">
          <div className="buy-modes" role="radiogroup" aria-label="Quantità di acquisto">
            {MODES.map((m) => (
              <button
                key={m}
                role="radio"
                aria-checked={s.buyMode === m}
                className={`mode-btn ${s.buyMode === m ? 'active' : ''}`}
                onClick={() => game.setBuyMode(m)}
              >
                {m === 'max' ? 'MAX' : `${m}x`}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="ach-btn"
            onClick={onAchievements}
            aria-haspopup="dialog"
            aria-label={`Sala dei Traguardi: ${s.unlockedAchievements.length} su ${ACHIEVEMENTS.length} sbloccati`}
            title="Sala dei Traguardi"
          >
            🏆 {s.unlockedAchievements.length}/{ACHIEVEMENTS.length}
          </button>
        </div>
      </div>
    </header>
  );
}
