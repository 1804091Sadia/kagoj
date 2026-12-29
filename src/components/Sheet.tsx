import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Icon } from './Icon.tsx';

export function Sheet({ title, onClose, closeLabel, actions, children }: { title: string; onClose: () => void; closeLabel: string; actions?: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    ref.current?.focus();
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);
  return (
    <div className="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} ref={ref} tabIndex={-1}>
        <div className="sheet-head">
          <button className="icon-btn plain" onClick={onClose} aria-label={closeLabel}>
            <Icon name="chevronLeft" size={22} />
          </button>
          <h2>{title}</h2>
          {actions}
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}
