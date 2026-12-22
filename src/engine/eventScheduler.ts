import { DIORAMA_EVENTS } from '../data/dioramaEvents';
import type { DioramaEvent } from '../data/dioramaEvents';

export const FIRST_SPAWN: [number, number] = [10, 15];
/** Seconds between one spawn and the next. Always longer than EVENT_LIFETIME, so events never overlap. */
export const NEXT_SPAWN: [number, number] = [50, 80];
/** Seconds an event waits to be tapped. */
export const EVENT_LIFETIME = 25;

export interface PendingEvent {
  def: DioramaEvent;
  /** Seconds left before it disappears. */
  left: number;
  /** Position as a fraction of the diorama size. */
  fx: number;
  fy: number;
}

/** Spawns at most one diorama event at a time. The caller only ticks it while the player can see the game. */
export class EventScheduler {
  pending: PendingEvent | null = null;
  private wait: number;
  private lastId = '';

  constructor(private readonly rng: () => number = Math.random) {
    this.wait = this.between(FIRST_SPAWN);
  }

  private between([lo, hi]: [number, number]): number {
    return lo + this.rng() * (hi - lo);
  }

  tick(dt: number): void {
    if (!(dt > 0)) return;
    if (this.pending) {
      this.pending.left -= dt;
      if (this.pending.left <= 0) this.pending = null;
    }
    this.wait -= dt;
    if (this.wait > 0 || this.pending) return;
    const pool = DIORAMA_EVENTS.filter((e) => e.id !== this.lastId);
    const def = pool[Math.min(pool.length - 1, Math.floor(this.rng() * pool.length))];
    this.lastId = def.id;
    this.pending = { def, left: EVENT_LIFETIME, fx: 0.2 + this.rng() * 0.6, fy: 0.42 + this.rng() * 0.12 };
    this.wait = this.between(NEXT_SPAWN);
  }

  /** Remove and return the waiting event, so it can only be collected once. */
  take(): PendingEvent | null {
    const ev = this.pending;
    this.pending = null;
    return ev;
  }
}

/** Shared across mounts, so leaving and reopening the Empire tab neither resets nor speeds up the timer. */
export const eventScheduler = new EventScheduler();
