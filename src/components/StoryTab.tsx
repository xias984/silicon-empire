import { CSSProperties, useEffect } from 'react';
import { ERAS, FINAL_ERA_TAGLINE, getEraFromStory, getNextEraInfo } from '../data/eras';
import { chapterProgress, CHAPTERS, prestigeGateLabel, STORY_BONUS_PER_CHAPTER } from '../data/story';
import { PROTAGONIST_NAME, PROTAGONIST_STAGES, stageForEarnings } from '../data/protagonist';
import { formatMoney, formatPercent } from '../engine/format';
import { GameStore } from '../engine/store';
import { ICON_LOCK } from '../sprites/icons';
import { MarcoPortrait } from '../sprites/Portraits';
import { PixelIcon } from './PixelIcon';

/** Prestige requirement of a cosmic chapter, with the player's progress towards it. */
function PrestigeGate({ required, done }: { required: number; done: number }) {
  const met = done >= required;
  return (
    <span className={`prestige-gate ${met ? 'met' : ''}`}>
      {met ? '✔' : '✦'} RICHIEDE {prestigeGateLabel(required, done).toUpperCase()}
    </span>
  );
}

export function StoryTab({ game, onReplay }: { game: GameStore; onReplay: (id: number) => void }) {
  const s = game.state;
  const stage = stageForEarnings(s.totalEarnings);
  const nextStage = PROTAGONIST_STAGES[stage.id + 1];
  const nextChapter = CHAPTERS.find((c) => !s.chapters.includes(c.id));
  const np = nextChapter && chapterProgress(nextChapter, s);

  // ---------- eras (story-driven) ----------
  const activeEra = getEraFromStory(s.chapters);
  const curEra = ERAS[activeEra - 1];
  const nextEra = getNextEraInfo(s.chapters);
  let eraProgress = 1;
  if (nextEra) {
    const span = Math.max(1, nextEra.era.unlockChapter - curEra.unlockChapter);
    const done = s.chapters.filter((id) => id > curEra.unlockChapter && id <= nextEra.era.unlockChapter).length;
    const partial =
      nextChapter && nextChapter.id > curEra.unlockChapter && nextChapter.id <= nextEra.era.unlockChapter && np ? np.value : 0;
    eraProgress = Math.min(1, Math.max(0, (done + partial) / span));
  }

  useEffect(() => {
    game.markStoryTabSeen();
  }, [game, s.chapters.length]);

  const stageProgress = nextStage
    ? Math.min(
        1,
        Math.max(
          0,
          Math.log10(Math.max(1, s.totalEarnings) / Math.max(1, stage.threshold)) /
            Math.log10(nextStage.threshold / Math.max(1, stage.threshold))
        )
      )
    : 1;

  return (
    <section className="tab-page">
      <h2 className="section-title">STORIA</h2>
      <div className="story-hero pixel-box">
        <MarcoPortrait stage={stage.id} size={120} />
        <div className="story-hero-text">
          <span className="label">{PROTAGONIST_NAME}</span>
          <span className="value cyan">{stage.name}</span>
          <span className="stage-pips">
            {PROTAGONIST_STAGES.map((st) => (
              <span key={st.id} className={`pip ${st.id <= stage.id ? 'on' : ''}`} />
            ))}
          </span>
          <p className="row-desc">{stage.desc}</p>
          {nextStage && (
            <>
              <div className="ms-bar wide">
                <div className="ms-fill cyan" style={{ width: `${stageProgress * 100}%` }} />
              </div>
              <span className="label small">
                Evoluzione: {nextStage.name} a {formatMoney(nextStage.threshold)} totali
              </span>
            </>
          )}
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat pixel-box">
          <span className="label">Bonus Storia</span>
          <span className="value green">+{formatPercent(s.chapters.length * STORY_BONUS_PER_CHAPTER)}</span>
          <span className="label small">+{formatPercent(STORY_BONUS_PER_CHAPTER)} profitti per capitolo</span>
        </div>
        <div className="stat pixel-box">
          <span className="label">Capitoli</span>
          <span className="value">
            {s.chapters.length}/{CHAPTERS.length}
          </span>
        </div>
      </div>

      {nextChapter && np && (
        <div className="pixel-box next-angel">
          <span className="label">Prossimo obiettivo</span>
          <span className="value small amber">{nextChapter.objective}</span>
          <div className="ms-bar wide">
            <div className="ms-fill amber" style={{ width: `${np.value * 100}%` }} />
          </div>
          <span className="label small">
            {np.label} · {formatPercent(np.value)}
          </span>
          {nextChapter.minPrestiges && <PrestigeGate required={nextChapter.minPrestiges} done={s.prestiges} />}
        </div>
      )}

      <div className="pixel-box era-progress" style={{ '--era': curEra.color } as CSSProperties}>
        <span className="label">Era attuale</span>
        <span className="era-progress-head">
          <span className="era-badge active">{curEra.roman}</span>
          <span className="value small era-name">{curEra.name}</span>
        </span>
        {nextEra ? (
          <>
            <div className="ms-bar wide">
              <div className="ms-fill era-fill" style={{ width: `${eraProgress * 100}%` }} />
            </div>
            <span className="label small">
              Prossima Era {nextEra.era.roman} · {nextEra.era.name}: {nextEra.chapter.title} — {nextEra.condition}
            </span>
            {nextEra.minPrestiges > 0 && <PrestigeGate required={nextEra.minPrestiges} done={s.prestiges} />}
          </>
        ) : (
          <span className="label small amber">{FINAL_ERA_TAGLINE}</span>
        )}
      </div>

      <h3 className="section-sub">ARCHIVIO CAPITOLI</h3>
      {ERAS.map((era) => {
        const status = era.id < activeEra ? 'completed' : era.id === activeEra ? 'active' : 'locked';
        const statusLabel = status === 'completed' ? '✔ COMPLETATA' : status === 'active' ? '▶ ERA ATTIVA' : 'BLOCCATA';
        const opens = CHAPTERS.find((c) => c.id === era.unlockChapter);
        return (
          <div key={era.id} className={`era-group ${status}`} style={{ '--era': era.color } as CSSProperties}>
            <div className="era-head pixel-box">
              <span className={`era-badge ${status}`} aria-hidden>
                {status === 'locked' ? <PixelIcon grid={ICON_LOCK} size={14} /> : era.roman}
              </span>
              <span className="era-head-text">
                <span className="era-title">
                  ERA {era.roman} · {era.name}
                  <span className={`era-status ${status}`}>{statusLabel}</span>
                </span>
                <span className="era-sub">{era.subtitle}</span>
                <span className="era-visual">
                  {status === 'locked' ? `Si apre con: ${opens?.title ?? ''} · ` : 'Nel diorama: '}
                  {era.visual}
                </span>
              </span>
            </div>
            <div className="chapter-list">
              {era.chapters.map((id) => {
                const c = CHAPTERS.find((ch) => ch.id === id);
                if (!c) return null;
                const unlocked = s.chapters.includes(c.id);
                return (
                  <button
                    key={c.id}
                    className={`chapter pixel-box ${unlocked ? '' : 'locked'} ${c.minPrestiges ? 'gated' : ''}`}
                    disabled={!unlocked}
                    onClick={() => onReplay(c.id)}
                  >
                    <span className="chapter-icon">
                      {unlocked ? (
                        <MarcoPortrait stage={stage.id} size={40} />
                      ) : (
                        <span className="lock-box">
                          <MarcoPortrait stage={0} size={40} silhouette />
                          <span className="lock-overlay">
                            <PixelIcon grid={ICON_LOCK} size={18} />
                          </span>
                        </span>
                      )}
                    </span>
                    <span className="chapter-text">
                      <span className="chapter-title">{unlocked ? c.title : '??? Capitolo bloccato'}</span>
                      <span className="chapter-sub">
                        {unlocked ? 'Tocca per rileggere · +5% profitti' : c.objective}
                        {!unlocked && c.id === era.unlockChapter ? ` · apre l\u2019Era ${era.roman}` : ''}
                      </span>
                      {!unlocked && c.minPrestiges && <PrestigeGate required={c.minPrestiges} done={s.prestiges} />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </section>
  );
}
