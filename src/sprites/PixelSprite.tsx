import { memo, useMemo } from 'react';
import { Grid, PALETTE } from './palette';

interface Props {
  grid: Grid;
  size?: number | string;
  palette?: Record<string, string>;
  className?: string;
  title?: string;
  /** Optional solid background color drawn behind the pixels. */
  bg?: string;
}

interface Run {
  x: number;
  y: number;
  w: number;
  fill: string;
}

/** Renders a char-grid as crisp SVG pixel art, merging horizontal runs into single rects. */
export const PixelSprite = memo(function PixelSprite({ grid, size = 48, palette, className, title, bg }: Props) {
  const { runs, width, height } = useMemo(() => {
    const pal = palette ? { ...PALETTE, ...palette } : PALETTE;
    const width = Math.max(1, ...grid.map((r) => r.length));
    const height = grid.length;
    const runs: Run[] = [];
    grid.forEach((row, y) => {
      let x = 0;
      while (x < row.length) {
        const ch = row[x];
        const fill = pal[ch];
        if (!fill || ch === '.') {
          x++;
          continue;
        }
        let w = 1;
        while (x + w < row.length && row[x + w] === ch) w++;
        runs.push({ x, y, w, fill });
        x += w;
      }
    });
    return { runs, width, height };
  }, [grid, palette]);

  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox={`0 0 ${width} ${height}`}
      shapeRendering="crispEdges"
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      {bg && <rect x={0} y={0} width={width} height={height} fill={bg} />}
      {runs.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.fill} />
      ))}
    </svg>
  );
});
