import { useState } from 'react';
import { formatDuration, formatMoney } from '../engine/format';
import { GameStore } from '../engine/store';
import { ConfirmModal, Modal } from './Modal';

export function SettingsModal({ game, onClose }: { game: GameStore; onClose: () => void }) {
  const s = game.state;
  const [exported, setExported] = useState('');
  const [importText, setImportText] = useState('');
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const saveNow = () => {
    const ok = game.save();
    setMsg({ text: ok ? 'Partita salvata!' : 'Salvataggio non riuscito (storage pieno o bloccato).', ok });
    if (ok) game.sfx('buy');
  };

  const doExport = async () => {
    const str = game.exportString();
    setExported(str);
    try {
      await navigator.clipboard.writeText(str);
      setMsg({ text: 'Salvataggio copiato negli appunti!', ok: true });
    } catch {
      setMsg({ text: 'Copia manualmente la stringa qui sotto.', ok: true });
    }
  };

  const doImport = () => {
    try {
      game.importString(importText);
      setImportText('');
      setMsg({ text: 'Salvataggio importato con successo!', ok: true });
      game.toast('Salvataggio importato', 'good');
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : 'Import fallito.', ok: false });
      game.sfx('error');
    }
  };

  return (
    <>
      <Modal title="Impostazioni" onClose={onClose}>
        <div className="settings">
          <div className="toggle-row">
            <span>Effetti sonori 8-bit</span>
            <button className={`toggle ${s.settings.sound ? 'on' : ''}`} onClick={() => game.toggleSound()} aria-pressed={s.settings.sound}>
              {s.settings.sound ? 'ON' : 'OFF'}
            </button>
          </div>
          <div className="toggle-row">
            <span>Scanline CRT</span>
            <button className={`toggle ${s.settings.crt ? 'on' : ''}`} onClick={() => game.toggleCrt()} aria-pressed={s.settings.crt}>
              {s.settings.crt ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="settings-actions">
            <button className="arcade-btn green" onClick={saveNow}>SALVA ORA</button>
            <button className="arcade-btn cyan" onClick={doExport}>ESPORTA</button>
          </div>

          {exported && (
            <textarea className="save-text" readOnly value={exported} onFocus={(e) => e.currentTarget.select()} rows={3} />
          )}

          <label className="label" htmlFor="import-save">Importa salvataggio (base64)</label>
          <textarea
            id="import-save"
            className="save-text"
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder="Incolla qui la stringa…"
            rows={3}
          />
          <button className="arcade-btn amber" onClick={doImport} disabled={!importText.trim()}>
            IMPORTA
          </button>

          {msg && <p className={`settings-msg ${msg.ok ? 'green' : 'red'}`}>{msg.text}</p>}

          <div className="settings-stats">
            <span>Tempo di gioco: {formatDuration(s.playTime)}</span>
            <span>Guadagni totali: {formatMoney(s.totalEarnings)}</span>
            <span>Prestigi: {s.prestiges}</span>
          </div>

          <button className="arcade-btn danger" onClick={() => setConfirmReset(true)}>
            HARD RESET
          </button>
        </div>
      </Modal>
      {confirmReset && (
        <ConfirmModal
          title="Hard Reset?"
          tone="danger"
          confirmLabel="Cancella tutto"
          onCancel={() => setConfirmReset(false)}
          onConfirm={() => {
            game.hardReset();
            setConfirmReset(false);
            onClose();
          }}
        >
          <p>Cancellerà <strong className="red">TUTTO</strong>: cash, business, Angeli, capitoli e statistiche. Non si torna indietro.</p>
          <p>Marco tornerà nel garage di Torino, senza nemmeno il caffè.</p>
        </ConfirmModal>
      )}
    </>
  );
}
