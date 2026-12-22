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

/** Total angels the all-time earnings are worth: floor(150 * sqrt(total / 1e9)). */
export function angelsFromEarnings(total: number): number {
  if (!(total > 0) || !Number.isFinite(total)) return total === Infinity ? Number.MAX_SAFE_INTEGER : 0;
  const a = Math.floor(150 * Math.sqrt(total / 1e9));
  return Number.isFinite(a) ? a : 0;
}

/** Lifetime earnings needed to be worth `angels` total angels (inverse of angelsFromEarnings). */
export function earningsForAngels(angels: number): number {
  if (angels <= 0) return 0;
  return Math.pow(angels / 150, 2) * 1e9;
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
