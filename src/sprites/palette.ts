/** Shared pixel-art palette. '.' (or any unmapped char) is transparent. */
export const PALETTE: Record<string, string> = {
  k: '#0a0d16', // outline
  w: '#ffffff',
  e: '#e8e8f0',
  g: '#39ff14',
  G: '#1f8a0b',
  a: '#ffb000',
  A: '#a86a00',
  c: '#00f0ff',
  C: '#0a7f8a',
  m: '#ff2a85',
  M: '#8a1247',
  s: '#8b95b0',
  S: '#4a5470',
  d: '#2a3352',
  y: '#fff35c',
  r: '#ff4d4d',
  b: '#3d7bff',
  B: '#1c3a8a',
  p: '#b06bff',
  P: '#5a2a9a',
  o: '#ff8a3d',
  n: '#8a5a3a',
  N: '#5a3a22',
  f: '#f2c29a', // skin
  F: '#c98e66', // skin shadow
  h: '#2b1d14', // dark hair
  H: '#2b1d14', // hair (overridable)
  Q: '#2a3352', // clothing (overridable)
  X: '#00f0ff', // accent (overridable)
  E: '#0a0d16', // eyes (overridable)
  x: 'currentColor',
};

export type Grid = string[];

/** Overlay several layers (later layers win; '.' is transparent). */
export function compose(...layers: Grid[]): Grid {
  const h = Math.max(...layers.map((l) => l.length));
  const w = Math.max(...layers.flatMap((l) => l.map((r) => r.length)));
  const out: string[][] = Array.from({ length: h }, () => Array(w).fill('.'));
  for (const layer of layers)
    layer.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) if (row[x] !== '.' && row[x] !== ' ') out[y][x] = row[x];
    });
  return out.map((r) => r.join(''));
}

/** Build a sparse layer from row-index → row-string pairs. */
export function layer(rows: Record<number, string>, height = 16): Grid {
  return Array.from({ length: height }, (_, i) => rows[i] ?? '');
}
