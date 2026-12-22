import { useState } from 'react';
import { missionDone, missionProgressLabel, missionRewardLabel, missionTitle } from '../data/missions';
import type { GameStore } from '../engine/store';

const COLLAPSE_KEY = 'silicon-empire-missions-collapsed';

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === '1';
  } catch {
    return false;
  }
}

export function MissionsBar({ game }: { game: GameStore }) {
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const { slots, completedCount } = game.missions;

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0');
    } catch {
      /* storage unavailable: ignore */
    }
  };

  return (
    <section className="missions pixel-box" aria-label="Missioni Lampo">
      <button type="button" className="missions-head" aria-expanded={!collapsed} onClick={toggle}>
        <span className="missions-title">🎯 MISSIONI LAMPO</span>
        {collapsed && slots.some(missionDone) && (
          <span className="missions-ready" role="img" aria-label="Ricompensa da riscattare" />
        )}
        <span className="missions-count" title="Missioni completate">
          ✔ {completedCount}
        </span>
        <span className="missions-arrow" aria-hidden="true">
          {collapsed ? '▼' : '▲'}
        </span>
      </button>
      {!collapsed && (
        <div className="missions-grid">
          {slots.map((m) => {
            const done = missionDone(m);
            const pct = Math.min(100, (m.progress / m.target) * 100);
            const title = missionTitle(m);
            return (
              <div key={m.id} className={`mission ${done ? 'done' : ''}`}>
                <div className="mission-main">
                  <span className="mission-title">{title}</span>
                  <div
                    className="mission-bar"
                    role="progressbar"
                    aria-label={title}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.floor(pct)}
                  >
                    <div className="mission-fill" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="mission-count">{missionProgressLabel(m)}</span>
                </div>
                <div className="mission-side">
                  <span className={`mission-reward ${m.reward}`}>{missionRewardLabel(m.reward, game.stats)}</span>
                  {done && (
                    <button type="button" className="arcade-btn green mission-claim" onClick={() => game.claimMission(m.id)}>
                      RISCATTA
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
