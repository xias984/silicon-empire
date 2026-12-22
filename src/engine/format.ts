const SUFFIXES = [
  '', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No',
  'Dc', 'Ud', 'Dd', 'Td', 'Qad', 'Qid', 'Sxd', 'Spd', 'Ocd', 'Nod',
  'Vg', 'Uvg', 'Dvg', 'Tvg', 'Qavg', 'Qivg', 'Sxvg', 'Spvg', 'Ocvg', 'Novg',
  'Tg', 'Utg', 'Dtg', 'Ttg', 'Qatg', 'Qitg', 'Sxtg', 'Sptg', 'Octg', 'Notg',
];

/** Big-number formatting: 1234 -> "1.23 K", 1e15 -> "1.00 Qa". Guards NaN / Infinity. */
export function formatNumber(value: number, smallDecimals = 2): string {
  if (Number.isNaN(value)) return '0';
  if (!Number.isFinite(value)) return value > 0 ? '∞' : '-∞';
  const sign = value < 0 ? '-' : '';
  const n = Math.abs(value);
  if (n < 1000) {
    if (smallDecimals === 0 || Number.isInteger(n)) return sign + Math.floor(n).toString();
    return sign + n.toFixed(smallDecimals);
  }
  let tier = Math.floor(Math.log10(n) / 3);
  let mant = n / Math.pow(10, tier * 3);
  // Rounding guard: 999.996 K should read 1.00 M
  if (mant >= 999.995) {
    tier += 1;
    mant = n / Math.pow(10, tier * 3);
  }
  if (tier < SUFFIXES.length) return `${sign}${mant.toFixed(2)} ${SUFFIXES[tier]}`;
  return sign + n.toExponential(2).replace('+', '');
}

export function formatMoney(value: number): string {
  return '$' + formatNumber(value, 2);
}

export function formatInt(value: number): string {
  if (!Number.isFinite(value)) return formatNumber(value);
  if (Math.abs(value) < 1e6) return Math.floor(value).toLocaleString('it-IT');
  return formatNumber(value);
}

export function formatPercent(fraction: number): string {
  if (!Number.isFinite(fraction)) return '∞%';
  const pct = fraction * 100;
  if (Math.abs(pct) >= 1e6) return formatNumber(pct) + '%';
  return (Number.isInteger(pct) ? pct.toString() : pct.toFixed(pct < 10 ? 1 : 0)).replace(/\.0$/, '') + '%';
}

/** Human readable duration in Italian short units. */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '—';
  if (seconds < 1) return `${seconds.toFixed(2)}s`;
  if (seconds < 60) return `${seconds < 10 ? seconds.toFixed(1) : Math.ceil(seconds)}s`;
  const s = Math.ceil(seconds);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (d > 0) return `${d}g ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${sec.toString().padStart(2, '0')}s`;
}

/** Clock style mm:ss / hh:mm:ss for progress bars. */
export function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--';
  const s = Math.ceil(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (x: number) => x.toString().padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}
