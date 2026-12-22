import { useEffect, useState } from 'react';
import { CHAPTERS, STORY_BONUS_PER_CHAPTER } from '../data/story';
import { PROTAGONIST_NAME, stageForEarnings } from '../data/protagonist';
import { formatPercent } from '../engine/format';
import { GameStore } from '../engine/store';
import { MarcoPortrait } from '../sprites/Portraits';

const CHAR_MS = 24;

export function DialogueModal({ game, chapterId, onClose }: { game: GameStore; chapterId: number; onClose: () => void }) {
  const chapter = CHAPTERS[chapterId];
  const stage = stageForEarnings(game.state.totalEarnings);
  const [line, setLine] = useState(0);
  const [chars, setChars] = useState(0);
  const lines = chapter.lines;
  const current = lines[line] ?? '';
  const typing = chars < current.length;
  const finished = line >= lines.length - 1 && !typing;

  useEffect(() => {
    if (!typing) return;
    const t = window.setInterval(() => setChars((c) => Math.min(current.length, c + 1)), CHAR_MS);
    return () => clearInterval(t);
  }, [typing, current.length]);

  const advance = () => {
    if (typing) {
      setChars(current.length);
      return;
    }
    if (line < lines.length - 1) {
      setLine((l) => l + 1);
      setChars(0);
      game.sfx('click');
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (finished) onClose();
        else advance();
      } else if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="modal-backdrop dialogue-backdrop" role="presentation">
      <div className="dialogue pixel-box tone-story" role="dialog" aria-modal="true" onClick={advance}>
        <div className="dialogue-head">
          <span className="chapter-kicker">NUOVO CAPITOLO</span>
          <h2 className="dialogue-title">{chapter.title}</h2>
          <button
            className="skip-btn"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
          >
            SALTA ▸▸
          </button>
        </div>
        <div className="dialogue-body">
          <div className="dialogue-portrait">
            <MarcoPortrait stage={stage.id} size={88} />
            <span className="speaker">{PROTAGONIST_NAME}</span>
          </div>
          <p className="dialogue-text">
            {current.slice(0, chars)}
            {typing && <span className="caret">█</span>}
          </p>
        </div>
        <div className="dialogue-foot">
          <span className="line-count">
            {line + 1}/{lines.length}
          </span>
          {finished ? (
            <div className="dialogue-reward">
              <span className="reward">
                BONUS PERMANENTE: +{formatPercent(STORY_BONUS_PER_CHAPTER)} profitti globali
              </span>
              <button
                className="arcade-btn green"
                onClick={(e) => {
                  e.stopPropagation();
                  onClose();
                }}
              >
                CONTINUA
              </button>
            </div>
          ) : (
            <span className="blink">▼ tocca per continuare</span>
          )}
        </div>
      </div>
    </div>
  );
}
