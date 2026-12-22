import { BUSINESSES } from '../data/businesses';
import { MANAGERS } from '../data/managers';
import { formatMoney } from '../engine/format';
import { GameStore } from '../engine/store';
import { ManagerPortrait } from '../sprites/Portraits';

export function ManagersTab({ game }: { game: GameStore }) {
  const s = game.state;
  const sorted = [...MANAGERS].sort((a, b) => {
    const ha = s.businesses[a.businessId].manager ? 1 : 0;
    const hb = s.businesses[b.businessId].manager ? 1 : 0;
    return ha - hb || a.cost - b.cost;
  });

  const bulkCount = game.hireableManagers().length;

  return (
    <section className="tab-page">
      <h2 className="section-title">MANAGER</h2>
      <p className="hint">Assumi un Manager per far girare un business in automatico. Per sempre. (O almeno fino al prossimo Prestigio.)</p>
      {bulkCount > 0 && (
        <button
          type="button"
          className="arcade-btn amber bulk-btn"
          onClick={() => game.hireAllAffordableManagers()}
          aria-label={`Assumi tutti: ${bulkCount} manager`}
        >
          ⚡ ASSUMI TUTTI ({bulkCount})
        </button>
      )}
      <div className="list-grid">
        {sorted.map((m) => {
          const hired = s.businesses[m.businessId].manager;
          const affordable = !hired && s.cash >= m.cost;
          return (
            <article key={m.id} className={`row-card pixel-box ${hired ? 'done' : ''}`}>
              <ManagerPortrait id={m.id} size={64} />
              <div className="row-main">
                <h3 className="row-title">{m.name}</h3>
                <span className="row-sub">{m.title} · {BUSINESSES[m.businessId].name}</span>
                <p className="row-desc">{m.bio}</p>
              </div>
              <div className="row-action">
                {hired ? (
                  <span className="tag big">ASSUNTO</span>
                ) : (
                  <button
                    className={`arcade-btn ${affordable ? 'green' : 'disabled'}`}
                    disabled={!affordable}
                    onClick={() => game.hireManager(m.id)}
                  >
                    <span className="buy-qty">ASSUMI</span>
                    <span className="buy-cost">{formatMoney(m.cost)}</span>
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
