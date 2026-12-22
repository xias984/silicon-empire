import type { CSSProperties } from 'react';
import { compose } from './palette';
import { PixelSprite } from './PixelSprite';
import { MANAGER_PORTRAITS, PROTAGONIST_PORTRAITS, STARFIELD } from './characters';
import { ANGEL_SPRITE, BUSINESS_SPRITES } from './businessSprites';

const MARCO_GRIDS = PROTAGONIST_PORTRAITS.map((p) => (p.stars ? compose(STARFIELD, p.grid) : p.grid));

export function BusinessIcon({ id, size = 48 }: { id: number; size?: number | string }) {
  return <PixelSprite grid={BUSINESS_SPRITES[id] ?? BUSINESS_SPRITES[0]} size={size} />;
}

export function ManagerPortrait({ id, size = 64 }: { id: number; size?: number | string }) {
  const p = MANAGER_PORTRAITS[id] ?? MANAGER_PORTRAITS[0];
  return <PixelSprite grid={p.grid} palette={p.palette} bg={p.bg} size={size} className="portrait" />;
}

export function MarcoPortrait({
  stage,
  size = 96,
  silhouette = false,
}: {
  stage: number;
  size?: number | string;
  silhouette?: boolean;
}) {
  const idx = Math.max(0, Math.min(PROTAGONIST_PORTRAITS.length - 1, stage));
  const p = PROTAGONIST_PORTRAITS[idx];
  return (
    <span
      className={`marco ${silhouette ? 'silhouette' : ''}`}
      style={p.aura && !silhouette ? ({ '--aura': p.aura } as CSSProperties) : undefined}
      data-aura={p.aura && !silhouette ? 'on' : 'off'}
    >
      <PixelSprite grid={MARCO_GRIDS[idx]} palette={p.palette} bg={p.bg} size={size} className="portrait" />
    </span>
  );
}

export function AngelIcon({ size = 32 }: { size?: number | string }) {
  return <PixelSprite grid={ANGEL_SPRITE} size={size} />;
}
