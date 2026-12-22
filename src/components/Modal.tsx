import { ReactNode, useEffect } from 'react';

interface ModalProps {
  title?: ReactNode;
  children: ReactNode;
  onClose?: () => void;
  className?: string;
  tone?: 'default' | 'danger' | 'angel' | 'story';
}

export function Modal({ title, children, onClose, className = '', tone = 'default' }: ModalProps) {
  useEffect(() => {
    if (!onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        className={`modal pixel-box tone-${tone} ${className}`}
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        {title && (
          <div className="modal-head">
            <h2 className="modal-title">{title}</h2>
            {onClose && (
              <button className="icon-btn" onClick={onClose} aria-label="Chiudi">
                ✕
              </button>
            )}
          </div>
        )}
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

interface ConfirmProps {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'danger' | 'angel' | 'default';
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  title,
  children,
  confirmLabel,
  cancelLabel = 'Annulla',
  tone = 'default',
  onConfirm,
  onCancel,
}: ConfirmProps) {
  return (
    <Modal title={title} onClose={onCancel} tone={tone}>
      <div className="confirm-text">{children}</div>
      <div className="modal-actions">
        <button className="arcade-btn ghost" onClick={onCancel}>
          {cancelLabel}
        </button>
        <button className={`arcade-btn ${tone === 'danger' ? 'danger' : tone === 'angel' ? 'magenta' : 'green'}`} onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
