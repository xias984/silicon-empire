// Lightweight 8-bit chiptune SFX via Web Audio (square / triangle oscillators).
export type Sfx = 'click' | 'buy' | 'milestone' | 'story' | 'prestige' | 'error' | 'hire' | 'event' | 'jackpot' | 'fail' | 'achievement';

type Note = [freq: number, dur: number, type?: OscillatorType];

const PATTERNS: Record<Sfx, Note[]> = {
  click: [[880, 0.04, 'square']],
  buy: [[523, 0.05], [784, 0.07]],
  hire: [[392, 0.06], [523, 0.06], [659, 0.09]],
  error: [[180, 0.08, 'square'], [140, 0.1, 'square']],
  event: [[659, 0.05], [880, 0.05], [1319, 0.1]],
  jackpot: [[523, 0.06], [659, 0.06], [784, 0.06], [1047, 0.06], [1319, 0.06], [1568, 0.18]],
  fail: [[392, 0.1], [330, 0.1], [262, 0.1], [165, 0.22, 'triangle']],
  milestone: [[523, 0.07], [659, 0.07], [784, 0.07], [1047, 0.16]],
  story: [[392, 0.1, 'triangle'], [494, 0.1, 'triangle'], [587, 0.1, 'triangle'], [784, 0.22, 'triangle']],
  prestige: [
    [262, 0.09], [330, 0.09], [392, 0.09], [523, 0.09],
    [659, 0.09], [784, 0.09], [1047, 0.28, 'triangle'],
  ],
  achievement: [
    [784, 0.07], [1047, 0.07], [1319, 0.07], [1568, 0.14],
    [1319, 0.07], [1568, 0.07], [2093, 0.32],
  ],
};

let ctx: AudioContext | null = null;
let enabled = true;
let lastClick = 0;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  return ctx;
}

export function setSoundEnabled(on: boolean): void {
  enabled = on;
}

export function playSfx(name: Sfx): void {
  if (!enabled) return;
  const now = performance.now();
  if (name === 'click') {
    if (now - lastClick < 45) return;
    lastClick = now;
  }
  const ac = getCtx();
  if (!ac) return;
  let t = ac.currentTime + 0.005;
  const master = ac.createGain();
  master.gain.value = 0.06;
  master.connect(ac.destination);
  for (const [freq, dur, type] of PATTERNS[name]) {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type ?? 'square';
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(1, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
    t += dur * 0.9;
  }
}

/** 8-bit fanfare for the Sala dei Traguardi. */
export function playAchievement(): void {
  playSfx('achievement');
}
