import { memo, useEffect, useRef, useState } from 'react';
import { BUSINESSES } from '../data/businesses';
import { milestoneLabel } from '../data/milestones';
import { formatClock, formatMoney, formatNumber } from '../engine/format';
import { GameStore, store } from '../engine/store';
import { nextMilestone } from '../engine/stats';
import { BusinessIcon } from '../sprites/Portraits';

export const HYPER_THRESHOLD = 0.15;

/** Progress bar driven by its own requestAnimationFrame loop (reads the store directly, no React re-render). */
const ProgressBar = memo(function ProgressBar({ id, onClick }: { id: number; onClick: () => void }) {
  const fillRef = useRef<HTMLDivElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let raf = 0;
    let lastText = '';
    const loop = () => {
      const b = store.state.businesses[id];
      const st = store.stats.biz[id];
      const hyper = b.manager && st.cycle < HYPER_THRESHOLD && b.owned > 0;
      const bar = barRef.current;
      const fill = fillRef.current;
      if (bar && fill) {
        bar.classList.toggle('hyper', hyper);
        const p = hyper ? 1 : b.running || b.manager ? Math.min(1, Math.max(0, b.progress)) : 0;
        fill.style.transform = `scaleX(${p})`;
        let text: string;
        if (b.owned <= 0) text = '';
        else if (hyper) text = `${formatMoney(st.perSec)}/sec`;
        else if (b.running || b.manager) text = formatClock((1 - b.progress) * st.cycle);
        else text = formatClock(st.cycle);
        if (text !== lastText && timeRef.current) {
          timeRef.current.textContent = text;
          lastText = text;
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [id]);

  return (
    <button ref={barRef} className="progress" onClick={onClick} aria-label="Avvia ciclo">
      <div ref={fillRef} className="progress-fill" />
      <span ref={timeRef} className="progress-time" />
    </button>
  );
});

interface Popup {
  key: number;
  text: string;
  x: number;
}

let popupSeq = 0;

export function BusinessCard({ game, id }: { game: GameStore; id: number }) {
  const def = BUSINESSES[id];
  const b = game.state.businesses[id];
  const st = game.stats.biz[id];
  const info = game.buyInfo(id);
  const owned = b.owned;
  const locked = owned <= 0;
  const [popups, setPopups] = useState<Popup[]>([]);
  const [flash, setFlash] = useState(false);
  const lastPopup = useRef(0);

  useEffect(() => {
    const timers = new Set<number>();
    const off = game.events.on((e) => {
      if (e.type === 'earn' && e.biz === id) {
        const now = performance.now();
        if (now - lastPopup.current < 350) return;
        lastPopup.current = now;
        const key = ++popupSeq;
        setPopups((p) => [...p.slice(-4), { key, text: `+${formatMoney(e.amount)}`, x: 20 + Math.random() * 50 }]);
        const t = window.setTimeout(() => {
          setPopups((p) => p.filter((pp) => pp.key !== key));
          timers.delete(t);
        }, 1000);
        timers.add(t);
      } else if (e.type === 'milestone' && (e.biz === id || e.biz === null)) {
        setFlash(true);
        const t = window.setTimeout(() => {
          setFlash(false);
          timers.delete(t);
        }, 900);
        timers.add(t);
      }
    });
    return () => {
      off();
      timers.forEach((t) => clearTimeout(t));
    };
  }, [game, id]);

  const run = () => game.clickBusiness(id);
  const next = nextMilestone(owned);
  const msProgress = next.milestone
    ? Math.min(1, (owned - next.prev) / Math.max(1, next.milestone.threshold - next.prev))
    : 1;

  return (
    <article
      className={`biz-card pixel-box ${locked ? 'locked' : ''} ${flash ? 'flash' : ''} ${b.manager ? 'managed' : ''}`}
      style={{ ['--biz' as string]: def.color }}
    >
      <div className="biz-left">
        <button className="biz-icon" onClick={run} disabled={locked} aria-label={`Avvia ${def.name}`}>
          <BusinessIcon id={id} size="100%" />
          {popups.map((p) => (
            <span key={p.key} className="popup" style={{ left: `${p.x}%` }}>
              {p.text}
            </span>
          ))}
        </button>
        <span className="owned">{formatNumber(owned, 0)}</span>
      </div>

      <div className="biz-main">
        <div className="biz-head">
          <h3 className="biz-name">{def.name}</h3>
          {b.manager && <span className="tag">AUTO</span>}
        </div>

        {locked ? (
          <p className="biz-desc">{def.desc}</p>
        ) : (
          <>
            <div className="biz-profit">{formatMoney(st.profit)}</div>
            <ProgressBar id={id} onClick={run} />
          </>
        )}

        <div className="biz-actions">
          <button
            className={`arcade-btn buy-btn ${info.affordable ? 'green' : 'disabled'}`}
            onClick={() => game.buyBusiness(id)}
            disabled={!info.affordable}
          >
            <span className="buy-qty">{locked ? 'SBLOCCA' : `x${formatNumber(info.qty, 0)}`}</span>
            <span className="buy-cost">{formatMoney(info.cost)}</span>
          </button>
        </div>

        {!locked && (
          <div className="ms-row" title="Prossimo traguardo">
            <div className="ms-bar">
              <div className="ms-fill" style={{ width: `${msProgress * 100}%` }} />
            </div>
            <span className="ms-label">
              {next.milestone
                ? `${owned}/${next.milestone.threshold} · ${milestoneLabel(next.milestone)}`
                : 'Tutti i traguardi!'}
            </span>
          </div>
        )}
      </div>
    </article>
  );
}
