export type MilestoneKind = 'speed' | 'profit';

export interface MilestoneDef {
  threshold: number;
  kind: MilestoneKind;
  mult: number;
}

export const MILESTONE_THRESHOLDS = [25, 50, 100, 200, 300, 400, 500] as const;

/** Per-business milestones: alternating speed x2 and profit x2/x3. */
export const BUSINESS_MILESTONES: MilestoneDef[] = [
  { threshold: 25, kind: 'speed', mult: 2 },
  { threshold: 50, kind: 'profit', mult: 2 },
  { threshold: 100, kind: 'speed', mult: 2 },
  { threshold: 200, kind: 'profit', mult: 3 },
  { threshold: 300, kind: 'speed', mult: 2 },
  { threshold: 400, kind: 'profit', mult: 3 },
  { threshold: 500, kind: 'speed', mult: 2 },
];

/** "Tutti i Business" milestones: reached when all ten businesses of Eras I-VI own >= threshold (see CORE_BUSINESS_COUNT). */
export const ALL_MILESTONES: MilestoneDef[] = [
  { threshold: 25, kind: 'speed', mult: 2 },
  { threshold: 50, kind: 'profit', mult: 3 },
  { threshold: 100, kind: 'speed', mult: 2 },
  { threshold: 200, kind: 'profit', mult: 3 },
  { threshold: 300, kind: 'speed', mult: 2 },
  { threshold: 400, kind: 'profit', mult: 3 },
  { threshold: 500, kind: 'profit', mult: 5 },
];

export function milestoneLabel(m: MilestoneDef): string {
  return m.kind === 'speed' ? `Velocità x${m.mult}` : `Profitto x${m.mult}`;
}
