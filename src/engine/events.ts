export type ToastTone = 'info' | 'good' | 'milestone' | 'story' | 'angel' | 'error';

export type GameEvent =
  | { type: 'earn'; biz: number; amount: number; cycles: number }
  | { type: 'milestone'; biz: number | null; text: string }
  | { type: 'toast'; text: string; tone: ToastTone }
  | { type: 'chapter'; id: number }
  | { type: 'prestige'; angels: number };

type Handler = (e: GameEvent) => void;

export class EventBus {
  private handlers = new Set<Handler>();

  on(h: Handler): () => void {
    this.handlers.add(h);
    return () => {
      this.handlers.delete(h);
    };
  }

  emit(e: GameEvent): void {
    this.handlers.forEach((h) => h(e));
  }
}
