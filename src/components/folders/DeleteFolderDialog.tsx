import { AlertTriangle, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

interface DeleteFolderDialogProps {
  open: boolean;
  folderName: string;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function DeleteFolderDialog({
  open,
  folderName,
  onClose,
  onConfirm,
}: DeleteFolderDialogProps) {
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setError(null);
      setSubmitting(false);
    }
  }, [open]);

  async function handleConfirm() {
    setSubmitting(true);
    setError(null);

    try {
      await onConfirm();
      onClose();
    } catch {
      setError('No pudimos eliminar la carpeta. Intentá de nuevo.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal open={open} label="Eliminar carpeta" onClose={onClose} className="sm:max-w-md">
      <div className="space-y-5 p-6">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-rose-500/15 text-rose-300">
            <AlertTriangle className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h2 className="text-lg font-semibold text-zinc-100">Eliminar carpeta</h2>
            <p className="mt-1 text-sm text-zinc-400">
              ¿Querés eliminar <span className="font-medium text-zinc-200">“{folderName}”</span>? Los
              títulos que contiene no se borran: quedan en “Sin carpeta”.
            </p>
          </div>
        </div>

        {error !== null ? (
          <p
            role="alert"
            className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200"
          >
            {error}
          </p>
        ) : null}

        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={submitting}>
            Cancelar
          </Button>
          <Button variant="danger" onClick={handleConfirm} disabled={submitting}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
            Eliminar
          </Button>
        </div>
      </div>
    </Modal>
  );
}
