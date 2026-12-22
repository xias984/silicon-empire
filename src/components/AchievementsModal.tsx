import { useEffect, useRef, useState } from 'react';
import {
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENT_RARITIES,
  AchievementCategory,
  AchievementDef,
  ACHIEVEMENTS,
  getAchievementBonusPct,
} from '../data/achievements';
import { GameStore } from '../engine/store';

type Filter = 'tutti' | AchievementCategory;

const FILTERS: { id: Filter; name: string }[] = [{ id: 'tutti', name: 'Tutti' }, ...ACHIEVEMENT_CATEGORIES];
const inFilter = (filter: Filter) => ACHIEVEMENTS.filter((a) => filter === 'tutti' || a.category === filter);

interface Props {
  game: GameStore;
  onClose: () => void;
}

export function AchievementsModal({ game, onClose }: Props) {
  const [filter, setFilter] = useState<Filter>('tutti');
  const rootRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const unlocked = game.state.unlockedAchievements;

  // Focus moves in on open and back to the opener on close.
  useEffect(() => {
    const opener = document.activeElement;
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, []);

  // ESC closes and Tab stays inside, unless a dialog on top (story) owns the keyboard.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const root = rootRef.current;
      if (!root || document.querySelector('.modal-backdrop')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'Tab') {
        const stops = root.querySelectorAll<HTMLElement>('button, [tabindex="0"]');
        const first = stops[0];
        const last = stops[stops.length - 1];
        const at = document.activeElement;
        if (!root.contains(at) || at === (e.shiftKey ? first : last)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        }
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const choose = (id: Filter) => {
    setFilter(id);
    game.sfx('click');
    gridRef.current?.scrollTo({ top: 0 });
  };

  return (
    <div ref={rootRef} className="ach-overlay" role="dialog" aria-modal="true" aria-labelledby="ach-title">
      <header className="ach-head">
        <div className="ach-head-row">
          <h2 id="ach-title" className="ach-title">🏆 SALA DEI TRAGUARDI</h2>
          <button ref={closeRef} type="button" className="icon-btn ach-close" onClick={onClose} aria-label="Chiudi">
            ✕
          </button>
        </div>
        <div className="ach-summary">
          <span className="ach-count">
            {unlocked.length} / {ACHIEVEMENTS.length}
          </span>
          <span className="ach-total">+{getAchievementBonusPct(unlocked)}% Cash & RP permanenti</span>
        </div>
        <div className="ach-filters" role="group" aria-label="Filtra per categoria">
          {FILTERS.map((f) => {
            const list = inFilter(f.id);
            return (
              <button
                key={f.id}
                type="button"
                className={`ach-chip ${filter === f.id ? 'active' : ''}`}
                aria-pressed={filter === f.id}
                onClick={() => choose(f.id)}
              >
                {f.name} ({list.filter((a) => unlocked.includes(a.id)).length}/{list.length})
              </button>
            );
          })}
        </div>
      </header>

      <div ref={gridRef} className="ach-scroll" tabIndex={0} role="region" aria-label="Elenco dei traguardi">
        <div className="ach-grid">
          {inFilter(filter).map((a) => (
            <AchievementCard key={a.id} game={game} def={a} unlocked={unlocked.includes(a.id)} />
          ))}
        </div>
      </div>
    </div>
  );
}

function AchievementCard({ game, def, unlocked }: { game: GameStore; def: AchievementDef; unlocked: boolean }) {
  const rarity = ACHIEVEMENT_RARITIES[def.rarity];
  const { current, target, label, challengeStatus } = def.getProgress(game.state);
  // Run goals fall back to zero with a Prestige: an unlocked card always reads as complete.
  const pct = unlocked ? 100 : Math.floor((current / target) * 100);
  const status = unlocked ? 'unlocked' : challengeStatus ?? 'locked';

  return (
    <article className={`ach-card pixel-box ${def.rarity} ${status}`}>
      <div className="ach-card-head">
        <span className="ach-icon" aria-hidden>
          {def.icon}
        </span>
        <div className="ach-card-main">
          <h3 className="ach-name">{def.title}</h3>
          <div className="ach-badges">
            <span className="ach-rarity">{rarity.name}</span>
            <span className="ach-bonus">+{Math.round(rarity.bonus * 100)}% Cash & RP</span>
          </div>
        </div>
      </div>
      <p className="ach-desc">{def.desc}</p>
      <div className="ach-foot">
        <div className="ach-bar" role="progressbar" aria-label={def.title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
          <div className="ach-fill" style={{ width: `${pct}%` }} />
        </div>
        <div className="ach-foot-row">
          <span className="ach-label">{unlocked ? 'Completato' : label}</span>
          {status === 'unlocked' && <span className="ach-status">✓ SBLOCCATO</span>}
          {status === 'active' && <span className="ach-status">⚡ ATTIVA</span>}
          {status === 'failed' && <span className="ach-status">✕ FALLITA (questa run)</span>}
        </div>
      </div>
    </article>
  );
}
