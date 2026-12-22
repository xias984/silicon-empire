/** Safety cap for bulk purchases in MAX mode. */
export const MAX_BULK = 100_000;
const SAFE_MAX = Number.MAX_VALUE;

/** Clamp a value to a finite, non-negative number (NaN → 0, +Inf → MAX_VALUE). */
export function safeNum(n: number): number {
  if (Number.isNaN(n) || n <= 0) return 0;
  if (!Number.isFinite(n)) return SAFE_MAX;
  return n;
}

/**
 * Exact geometric series cost of buying `n` units when `owned` are already owned:
 *   base * r^owned * (r^n - 1) / (r - 1)
 */
export function bulkCost(base: number, r: number, owned: number, n: number): number {
  if (!(n > 0)) return 0;
  if (!(base > 0)) return 0;
  if (r === 1) return base * n;
  const first = base * Math.pow(r, owned);
  const cost = (first * (Math.pow(r, n) - 1)) / (r - 1);
  if (Number.isNaN(cost)) return Infinity;
  return cost;
}

/**
 * Largest n such that bulkCost(n) <= cash, via the closed form
 *   n = floor( log( cash*(r-1)/(base*r^owned) + 1 ) / log(r) )
 * then corrected against floating point drift.
 */
export function maxAffordable(base: number, r: number, owned: number, cash: number): number {
  if (!(cash > 0) || !(base > 0) || !Number.isFinite(base)) return 0;
  const budget = Number.isFinite(cash) ? cash : SAFE_MAX;
  const first = base * Math.pow(r, owned);
  if (!Number.isFinite(first) || first > budget) return 0;
  let n: number;
  if (r === 1) n = Math.floor(budget / base);
  else n = Math.floor(Math.log((budget * (r - 1)) / first + 1) / Math.log(r));
  if (!Number.isFinite(n) || n < 0) n = 0;
  n = Math.min(n, MAX_BULK);
  const cost = (k: number) => bulkCost(base, r, owned, k);
  if (n > 0 && cost(n) > budget) {
    // Floating-point overshoot: binary search the exact boundary.
    let lo = 0;
    let hi = n;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (cost(mid) <= budget) lo = mid;
      else hi = mid - 1;
    }
    n = lo;
  } else {
    while (n < MAX_BULK && cost(n + 1) <= budget) n++;
  }
  return n;
}

// ---------------- Prestige ----------------

export const ANGEL_BASE_EFF = 0.02;

/** All-time earnings needed for the first Prestige. */
export const PRESTIGE_THRESHOLD = 1e10;
/** Angels granted right at the threshold. */
export const ANGEL_BASE = 40;
export const ANGEL_EXP = 0.25;

/**
 * Total angels the all-time earnings are worth: floor(40 * (total / 1e10)^0.25), 0 below 1e10.
 * With every other multiplier stacked on top, exponents around 0.4 snowball: the whole game falls in a few hours.
 */
export function angelsFromEarnings(total: number): number {
  if (total === Infinity) return Number.MAX_SAFE_INTEGER;
  if (!(total >= PRESTIGE_THRESHOLD)) return 0;
  return Math.floor(ANGEL_BASE * Math.pow(total / PRESTIGE_THRESHOLD, ANGEL_EXP));
}

/** Lifetime earnings needed to be worth `angels` total angels (inverse of angelsFromEarnings). */
export function earningsForAngels(angels: number): number {
  if (angels <= 0) return 0;
  return PRESTIGE_THRESHOLD * Math.pow(Math.max(1, angels / ANGEL_BASE), 1 / ANGEL_EXP);
}

/**
 * Saves made before the long-game curve counted claimed angels as 150 * sqrt(total / 1e9).
 * Convert that count to the new curve at the same earnings, so the next Prestige is not out of reach.
 */
export function migrateAngelsClaimed(oldClaimed: number): number {
  return angelsFromEarnings(1e9 * Math.pow(Math.max(0, oldClaimed) / 150, 2));
}

export function claimableAngels(totalEarnings: number, angelsClaimed: number): number {
  return Math.max(0, angelsFromEarnings(totalEarnings) - Math.max(0, angelsClaimed));
}

/** Progress (0..1) towards the next claimable angel. */
export function nextAngelProgress(totalEarnings: number): { progress: number; needed: number } {
  const current = angelsFromEarnings(totalEarnings);
  const lo = earningsForAngels(current);
  const hi = earningsForAngels(current + 1);
  const span = hi - lo;
  const progress = span > 0 ? Math.min(1, Math.max(0, (totalEarnings - lo) / span)) : 0;
  return { progress, needed: Math.max(0, hi - totalEarnings) };
}

// ---------------- Frammenti di Singolarità ----------------

/** All-time shards that `totalEarnings` and the Era reached are worth. 0 below the first prestige threshold. */
export function shardsFromProgress(totalEarnings: number, era: number): number {
  if (!(totalEarnings >= PRESTIGE_THRESHOLD)) return 0;
  const t = Math.log10(Math.min(totalEarnings, SAFE_MAX)) - 9; // 1 at $10B, +1 per order of magnitude
  return Math.floor((t * (t + 1)) / 3 + 1e-9) + Math.max(1, era);
}

/** Shards the next Prestige awards: the part of that value not earned yet, at least 1. */
export function claimableShards(totalEarnings: number, era: number, totalShards: number): number {
  const worth = shardsFromProgress(totalEarnings, era);
  return worth > 0 ? Math.max(1, worth - Math.max(0, totalShards)) : 0;
}
