import { CSSProperties, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  TECH_BRANCHES,
  TECH_BRANCH_MAP,
  TECH_COLS,
  TECH_NODES,
  TECH_NODE_MAP,
  TECH_ROOT_ICON,
  TECH_ROOT_ID,
  TECH_ROWS,
  TechNode,
  TechNodeState,
  techColor,
  techEffectLabel,
  techNodeEra,
  techNodeState,
  techUpgrade,
} from '../data/techTree';
import { getEra, getEraFromStory } from '../data/eras';
import { byUpgradeCost } from '../data/upgrades';
import { formatMoney, formatNumber } from '../engine/format';
import { GameStore } from '../engine/store';
import { ICON_BRAIN, ICON_LOCK } from '../sprites/icons';
import { AngelIcon, BusinessIcon } from '../sprites/Portraits';
import { PixelIcon } from './PixelIcon';
import { UpgradeCost } from './UpgradeCost';

// Canvas geometry (px). Even numbers keep 4px strokes on whole pixels.
const COL_W = 116;
const ROW_H = 128;
const NODE = 92;
const PAD = 24;
const WIDTH = PAD * 2 + TECH_COLS * COL_W;
const HEIGHT = PAD * 2 + TECH_ROWS * ROW_H - (ROW_H - NODE);

const nodeX = (n: TechNode) => Math.round(PAD + n.col * COL_W + (COL_W - NODE) / 2);
const nodeY = (n: TechNode) => PAD + n.row * ROW_H;
const centerX = (n: TechNode) => nodeX(n) + NODE / 2;

const EDGE_RANK: Record<TechNodeState, number> = { locked: 0, available: 1, affordable: 2, unlocked: 3 };
const STATE_LABEL: Record<TechNodeState, string> = {
  unlocked: 'sbloccato',
  affordable: 'disponibile',
  available: 'fondi insufficienti',
  locked: 'bloccato',
};

function TechIcon({ node, size }: { node: TechNode; size: number }) {
  if (node.id === TECH_ROOT_ID) return <PixelIcon grid={TECH_ROOT_ICON} size={Math.round(size * 0.8)} />;
  const u = techUpgrade(node);
  if (!u) return null;
  const e = u.effect;
  if (e.kind === 'biz' && e.ids.length === 1) return <BusinessIcon id={e.ids[0]} size={size} />;
  if (e.kind === 'angelEff') return <AngelIcon size={size} />;
  if (e.kind === 'research') return <PixelIcon grid={ICON_BRAIN} size={Math.round(size * 0.8)} />;
  return <span className="tt-glyph">{e.kind === 'global' ? `x${e.mult}` : '★'}</span>;
}

/** Default focus: cheapest affordable node, else cheapest available, else the root. */
function frontierNode(owned: readonly string[], cash: number, research: number, branch?: string): TechNode {
  const pool = TECH_NODES.filter((n) => n.id !== TECH_ROOT_ID && (!branch || n.branch === branch));
  const byCost = (a: TechNode, b: TechNode) => byUpgradeCost(techUpgrade(a)!, techUpgrade(b)!);
  for (const want of ['affordable', 'available'] as TechNodeState[]) {
    const hit = pool.filter((n) => techNodeState(n, owned, cash, research) === want).sort(byCost)[0];
    if (hit) return hit;
  }
  if (branch) {
    const locked = pool.find((n) => techNodeState(n, owned, cash, research) === 'locked');
    return locked ?? pool[pool.length - 1];
  }
  return TECH_NODE_MAP.get(TECH_ROOT_ID)!;
}

export function TechTree({ game }: { game: GameStore }) {
  const s = game.state;
  const owned = s.cashUpgrades;
  const { cash, research } = s;
  const viewport = useRef<HTMLDivElement>(null);
  const [selId, setSelId] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  /** Page scroll to restore on close: the page gets shorter while the tree is out of the flow. */
  const pageScroll = useRef(0);

  const storyEra = getEraFromStory(s.chapters ?? []);
  const states = new Map(TECH_NODES.map((n) => [n.id, techNodeState(n, owned, cash, research)]));
  const selected = (selId && TECH_NODE_MAP.get(selId)) || frontierNode(owned, cash, research);
  const selState = states.get(selected.id)!;

  const scrollToNode = (n: TechNode, smooth: boolean) => {
    const vp = viewport.current;
    if (!vp) return;
    vp.scrollTo({
      left: Math.max(0, centerX(n) - vp.clientWidth / 2),
      top: Math.max(0, nodeY(n) + NODE / 2 - vp.clientHeight / 2),
      behavior: smooth ? 'smooth' : 'auto',
    });
  };

  // On open: center the root horizontally, keep the top of the tree in view.
  useEffect(() => {
    const vp = viewport.current;
    if (!vp) return;
    vp.scrollLeft = Math.max(0, centerX(TECH_NODE_MAP.get(TECH_ROOT_ID)!) - vp.clientWidth / 2);
    vp.scrollTop = 0;
  }, []);

  const toggleFullscreen = useCallback(
    (open: boolean) => {
      if (open) pageScroll.current = window.scrollY;
      setFullscreen(open);
      game.sfx('click');
    },
    [game]
  );

  // The viewport changes size with the mode: keep the selected node centered.
  const wasFullscreen = useRef(false);
  useLayoutEffect(() => {
    if (fullscreen === wasFullscreen.current) return;
    wasFullscreen.current = fullscreen;
    scrollToNode(selected, false);
    if (!fullscreen) window.scrollTo({ top: pageScroll.current });
  });

  // Fullscreen: ESC closes and focus stays inside.
  useEffect(() => {
    const root = rootRef.current;
    if (!fullscreen || !root) return;
    toggleRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      // A dialog on top (story) owns the keyboard. Capture phase: we run before it can close itself.
      if (document.querySelector('.modal-backdrop')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        toggleFullscreen(false);
      } else if (e.key === 'Tab') {
        const buttons = root.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        const at = document.activeElement;
        if (!root.contains(at) || at === (e.shiftKey ? first : last)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        }
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [fullscreen, toggleFullscreen]);

  const focusBranch = (branchId: string) => {
    const n = frontierNode(owned, cash, research, branchId);
    setSelId(n.id);
    scrollToNode(n, true);
  };

  const edges = TECH_NODES.filter((n) => n.parent)
    .map((n) => {
      const p = TECH_NODE_MAP.get(n.parent!)!;
      const x1 = centerX(p);
      const y1 = nodeY(p) + NODE;
      const x2 = centerX(n);
      const y2 = nodeY(n);
      const my = Math.round((y1 + y2) / 2 / 2) * 2;
      return { id: n.id, color: techColor(n), state: states.get(n.id)!, d: `M${x1} ${y1}V${my}H${x2}V${y2}` };
    })
    .sort((a, b) => EDGE_RANK[a.state] - EDGE_RANK[b.state]);

  return (
    <div
      ref={rootRef}
      className={`tt-wrap ${fullscreen ? 'fullscreen' : ''}`}
      {...(fullscreen ? { role: 'dialog', 'aria-modal': true, 'aria-label': 'Albero Tech a schermo intero' } : {})}
    >
      <div className="tt-head">
        <div className="tt-toolbar">
          <span className="tt-toolbar-title">
            <PixelIcon grid={TECH_ROOT_ICON} size={16} />
            ALBERO TECH
          </span>
          {fullscreen && (
            <span className="tt-fs-cash">
              <span className="amber">{formatMoney(cash)}</span>
              <span className="green">{formatMoney(game.stats.totalPerSec)}/sec</span>
              <span className="cyan">{formatNumber(Math.floor(research), 0)} RP</span>
            </span>
          )}
          <button
            ref={toggleRef}
            type="button"
            className={`dio-ctl tt-toggle ${fullscreen ? 'close' : 'expand'}`}
            onClick={() => toggleFullscreen(!fullscreen)}
            aria-label={fullscreen ? 'Chiudi lo schermo intero' : "Espandi l'Albero Tech a schermo intero"}
          >
            {fullscreen ? '✕ CHIUDI' : '⛶ ESPANDI'}
          </button>
        </div>
        <div className="tt-branches">
          {TECH_BRANCHES.map((b) => {
            const nodes = TECH_NODES.filter((n) => n.branch === b.id);
            const done = nodes.filter((n) => states.get(n.id) === 'unlocked').length;
            const aff = nodes.some((n) => states.get(n.id) === 'affordable');
            const era = getEra(b.era);
            return (
              <button
                key={b.id}
                className={`tt-branch-chip ${aff ? 'has-aff' : ''}`}
                style={{ '--c': b.color } as CSSProperties}
                onClick={() => focusBranch(b.id)}
                aria-label={`${b.name}: ${done} su ${nodes.length} sbloccati · Era ${era.roman} ${era.name}`}
              >
                <span
                  className={`tt-era-tag ${storyEra >= era.id ? 'reached' : ''}`}
                  title={`Era ${era.roman} · ${era.name}`}
                  aria-hidden
                >
                  {era.roman}
                </span>
                <PixelIcon grid={b.icon} size={16} />
                <span className="tt-branch-name">{b.short}</span>
                <span className="tt-branch-count">
                  {done}/{nodes.length}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="tt-viewport pixel-box" ref={viewport}>
        <div className="tt-canvas" style={{ width: WIDTH, height: HEIGHT }}>
          <svg className="tt-svg" width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} shapeRendering="crispEdges" aria-hidden>
            <defs>
              <filter id="tt-glow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="2.5" result="b" />
                <feMerge>
                  <feMergeNode in="b" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            {edges.map((e) => (
              <path
                key={e.id}
                d={e.d}
                className={`tt-edge ${e.state}`}
                stroke={e.state === 'locked' ? '#3a4466' : e.color}
                filter={e.state === 'unlocked' ? 'url(#tt-glow)' : undefined}
              />
            ))}
          </svg>

          {TECH_NODES.map((n) => {
            const st = states.get(n.id)!;
            const isSel = n.id === selected.id;
            return (
              <button
                key={n.id}
                className={`tt-node ${st} ${isSel ? 'selected' : ''} ${n.id === TECH_ROOT_ID ? 'root' : ''}`}
                style={{ left: nodeX(n), top: nodeY(n), width: NODE, height: NODE, '--c': techColor(n) } as CSSProperties}
                onClick={() => setSelId(n.id)}
                aria-pressed={isSel}
                aria-label={`${n.label}, ${STATE_LABEL[st]}`}
              >
                <span className="tt-node-icon">
                  <TechIcon node={n} size={36} />
                </span>
                <span className="tt-node-label">{n.label}</span>
                {st === 'affordable' && <span className="tt-dot" aria-hidden />}
                {st !== 'unlocked' && !!techUpgrade(n)?.researchCost && <span className="tt-rp-tag" aria-hidden>RP</span>}
                {st === 'unlocked' && n.id !== TECH_ROOT_ID && (
                  <span className="tt-check" aria-hidden>
                    ✔
                  </span>
                )}
                {st === 'locked' && (
                  <span className="tt-lock" aria-hidden>
                    <PixelIcon grid={ICON_LOCK} size={14} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <TechDetail game={game} node={selected} state={selState} />
    </div>
  );
}

function TechDetail({ game, node, state }: { game: GameStore; node: TechNode; state: TechNodeState }) {
  const { cash, research } = game.state;
  const branch = node.branch ? TECH_BRANCH_MAP.get(node.branch)! : null;
  const u = techUpgrade(node);
  const parent = node.parent ? TECH_NODE_MAP.get(node.parent) : undefined;
  const isRoot = node.id === TECH_ROOT_ID;
  const missing = u
    ? [
        cash < u.cost && formatMoney(u.cost - cash),
        research < (u.researchCost ?? 0) && `${formatNumber(Math.ceil(u.researchCost! - research), 0)} RP`,
      ].filter(Boolean)
    : [];
  const era = getEra(techNodeEra(node));
  const eraReached = getEraFromStory(game.state.chapters ?? []) >= era.id;

  return (
    <article className={`tt-detail pixel-box ${state}`} style={{ '--c': techColor(node) } as CSSProperties} aria-live="polite">
      <div className="tt-detail-head">
        <div className="upg-icon tt-detail-icon">
          <TechIcon node={node} size={44} />
        </div>
        <div className="row-main">
          <span className="tt-tag">
            {branch ? <PixelIcon grid={branch.icon} size={12} /> : <PixelIcon grid={TECH_ROOT_ICON} size={12} />}
            {branch ? branch.name : 'Radice · Le origini'}
            <span className={`tt-era-inline ${eraReached ? 'reached' : ''}`} title={era.subtitle}>
              ERA {era.roman} · {era.name}
            </span>
          </span>
          <h3 className="row-title tt-title">{u ? u.name : node.label}</h3>
        </div>
      </div>

      <p className="tt-lore">{node.lore}</p>

      <div className="tt-meta">
        <div className="tt-effect">
          <span className="label small">EFFETTO</span>
          <strong>{techEffectLabel(node)}</strong>
        </div>
        {u && (
          <div className="tt-cost">
            <span className="label small">COSTO</span>
            <strong>
              <UpgradeCost u={u} />
            </strong>
          </div>
        )}
      </div>

      {state === 'locked' && parent && (
        <p className="tt-req">
          <PixelIcon grid={ICON_LOCK} size={12} /> Richiede prima: <strong>{techUpgrade(parent)?.name ?? parent.label}</strong>
        </p>
      )}

      {state === 'unlocked' && (
        <div className="tt-status unlocked">{isRoot ? '✔ ATTIVO DAL GIORNO ZERO' : '✔ SBLOCCATO'}</div>
      )}
      {state === 'locked' && <div className="tt-status locked">BLOCCATO</div>}
      {(state === 'affordable' || state === 'available') && u && (
        <button
          className={`arcade-btn huge tt-buy ${state === 'affordable' ? branch?.btn ?? 'green' : 'disabled'}`}
          disabled={state !== 'affordable'}
          onClick={() => game.buyCashUpgrade(u.id)}
        >
          <span>SBLOCCA</span>
          <span className="buy-cost">
            {state === 'affordable' ? <UpgradeCost u={u} /> : `Mancano ${missing.join(' e ')}`}
          </span>
        </button>
      )}
    </article>
  );
}
