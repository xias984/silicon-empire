import { ICON_EMPIRE, ICON_MANAGER, ICON_PRESTIGE, ICON_STORY, ICON_UPGRADE } from '../sprites/icons';
import type { Grid } from '../sprites/palette';
import { PixelIcon } from './PixelIcon';

export type TabId = 'empire' | 'managers' | 'upgrades' | 'prestige' | 'story';

const TABS: { id: TabId; label: string; icon: Grid }[] = [
  { id: 'empire', label: 'Impero', icon: ICON_EMPIRE },
  { id: 'managers', label: 'Manager', icon: ICON_MANAGER },
  { id: 'upgrades', label: 'Upgrade', icon: ICON_UPGRADE },
  { id: 'prestige', label: 'Prestigio', icon: ICON_PRESTIGE },
  { id: 'story', label: 'Storia', icon: ICON_STORY },
];

interface Props {
  tab: TabId;
  onChange: (t: TabId) => void;
  badges: Partial<Record<TabId, number | string>>;
}

export function BottomNav({ tab, onChange, badges }: Props) {
  return (
    <nav className="bottom-nav" aria-label="Navigazione principale">
      {TABS.map((t) => {
        const badge = badges[t.id];
        const show = typeof badge === 'string' ? badge.length > 0 : (badge ?? 0) > 0;
        return (
          <button
            key={t.id}
            className={`nav-btn ${tab === t.id ? 'active' : ''}`}
            onClick={() => onChange(t.id)}
            aria-current={tab === t.id ? 'page' : undefined}
          >
            <span className="nav-icon">
              <PixelIcon grid={t.icon} size={24} />
              {show && <span className="badge">{typeof badge === 'number' && badge > 99 ? '99+' : badge}</span>}
            </span>
            <span className="nav-label">{t.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
