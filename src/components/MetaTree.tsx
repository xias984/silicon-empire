import { CSSProperties } from 'react';
import { META_COLUMNS, META_NODE_MAP, META_NODES, MetaNode, metaNodeState } from '../data/metaTree';
import { formatNumber } from '../engine/format';
import { GameStore } from '../engine/store';
import { ICON_LOCK } from '../sprites/icons';
import { PixelIcon } from './PixelIcon';

/** Meta-Albero della Singolarità: one vertical chain of permanent nodes per category. */
export function MetaTree({ game }: { game: GameStore }) {
  const s = game.state;
  return (
    <>
      <div className="mt-hero pixel-box">
        <span className="mt-star" aria-hidden>
          ✦
        </span>
        <div className="prestige-big">
          <span className="label">Frammenti di Singolarità</span>
          <span className="value cyan">{formatNumber(s.shards, 0)} ✦</span>
          <span className="label small">
            {formatNumber(s.totalShards, 0)} ottenuti in totale · {s.metaUpgrades.length}/{META_NODES.length} nodi
          </span>
        </div>
      </div>
      <p className="hint">
        Ogni Prestigio assegna Frammenti. I nodi sbloccati qui sono <strong className="green">permanenti</strong>: nessun
        reset li cancella.
      </p>
      <div className="mt-grid">
        {META_COLUMNS.map((c) => (
          <div key={c.id} className="mt-col" style={{ '--c': c.color } as CSSProperties}>
            <h3 className="mt-col-title">{c.name}</h3>
            {META_NODES.filter((n) => n.column === c.id).map((n) => (
              <MetaCard key={n.id} game={game} node={n} />
            ))}
          </div>
        ))}
      </div>
    </>
  );
}

function MetaCard({ game, node }: { game: GameStore; node: MetaNode }) {
  const { metaUpgrades, shards } = game.state;
  const state = metaNodeState(node, metaUpgrades, shards);
  const parent = node.requires ? META_NODE_MAP.get(node.requires) : undefined;
  return (
    <article className={`mt-card pixel-box ${state} ${parent ? 'linked' : ''}`}>
      <div className="mt-card-head">
        <span className="mt-glyph" aria-hidden>
          {state === 'locked' ? <PixelIcon grid={ICON_LOCK} size={18} /> : node.glyph}
        </span>
        <div className="row-main">
          <h4 className="row-title">{node.name}</h4>
          <strong className="mt-effect">{node.effectLabel}</strong>
        </div>
      </div>
      <p className="row-desc">{node.lore}</p>
      {state === 'unlocked' ? (
        <div className="mt-status">✔ PERMANENTE</div>
      ) : state === 'locked' ? (
        <div className="mt-status locked">
          Richiede {parent?.name} · {node.cost} ✦
        </div>
      ) : (
        <button
          className={`arcade-btn mt-buy ${state === 'affordable' ? 'cyan' : 'disabled'}`}
          disabled={state !== 'affordable'}
          onClick={() => game.buyMetaUpgrade(node.id)}
          aria-label={`Sblocca ${node.name} per ${node.cost} Frammenti`}
        >
          <span className="buy-qty">{state === 'affordable' ? 'SBLOCCA' : 'MANCANO'}</span>
          <span className="buy-cost">{state === 'affordable' ? node.cost : formatNumber(node.cost - shards, 0)} ✦</span>
        </button>
      )}
    </article>
  );
}
