import { useEffect, useState } from 'react';
import type { ToastTone } from '../engine/events';
import { GameStore } from '../engine/store';

interface Toast {
  id: number;
  text: string;
  tone: ToastTone;
}

let seq = 0;
const MAX_TOASTS = 3;
const TOAST_MS = 2800;

export function ToastBanner({ game }: { game: GameStore }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [flash, setFlash] = useState<string | null>(null);

  useEffect(() => {
    const timers = new Set<number>();
    const off = game.events.on((e) => {
      if (e.type === 'toast') {
        const id = ++seq;
        setToasts((t) => [...t.slice(-(MAX_TOASTS - 1)), { id, text: e.text, tone: e.tone }]);
        const timer = window.setTimeout(() => {
          setToasts((t) => t.filter((x) => x.id !== id));
          timers.delete(timer);
        }, Math.max(TOAST_MS, e.text.length * 45)); // longer texts need more reading time
        timers.add(timer);
      } else if ((e.type === 'milestone' && e.biz === null) || e.type === 'prestige') {
        setFlash(e.type === 'prestige' ? 'prestige' : 'milestone');
        const timer = window.setTimeout(() => {
          setFlash(null);
          timers.delete(timer);
        }, 900);
        timers.add(timer);
      }
    });
    return () => {
      off();
      timers.forEach((t) => clearTimeout(t));
    };
  }, [game]);

  return (
    <>
      {flash && <div className={`screen-flash ${flash}`} aria-hidden />}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast tone-${t.tone}`} onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))}>
            {t.text}
          </div>
        ))}
      </div>
    </>
  );
}
