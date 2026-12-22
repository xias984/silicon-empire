import { PixelSprite } from '../sprites/PixelSprite';
import type { Grid } from '../sprites/palette';

export function PixelIcon({ grid, size = 20 }: { grid: Grid; size?: number }) {
  return <PixelSprite grid={grid} size={size} className="pixel-icon" />;
}
