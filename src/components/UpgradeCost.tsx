import type { UpgradeDef } from '../data/upgrades';
import { formatMoney, formatNumber } from '../engine/format';

/** "$1.00 T", "$1.00 T + 250 RP" or "250 RP". */
export function UpgradeCost({ u }: { u: UpgradeDef }) {
  return (
    <span className="upg-cost">
      {(u.cost > 0 || !u.researchCost) && <span>{formatMoney(u.cost)}</span>}
      {!!u.researchCost && <span className="upg-cost-rp">{formatNumber(u.researchCost, 0)} RP</span>}
    </span>
  );
}
