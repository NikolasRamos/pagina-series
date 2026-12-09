import { X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';

import { cn } from '../../lib/cn';

interface ModalProps {
  open: boolean;
  label: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}

export function Modal({ open, label, onClose, children, className }: ModalProps) {
  useEffect(() => {
    if (!open) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div
        aria-hidden
        onClick={onClose}
        className="absolute inset-0 bg-black/75 backdrop-blur-sm animate-fade-in"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={cn(
          'relative max-h-[92vh] w-full overflow-hidden rounded-t-3xl border border-line/10 bg-surface-850 shadow-2xl animate-sheet-up sm:max-w-2xl sm:rounded-3xl sm:animate-fade-up',
          className,
        )}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="focus-ring absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full border border-line/10 bg-surface-900/80 text-zinc-400 transition hover:text-zinc-100"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
        {children}
      </div>
    </div>
  );
}
