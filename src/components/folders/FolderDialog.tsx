import { FolderPlus, Loader2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';

import { MediaRepositoryError } from '../../services/media';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { TextField } from '../ui/TextField';

interface FolderDialogProps {
  open: boolean;
  mode: 'create' | 'rename';
  initialName?: string;
  onClose: () => void;
  onSubmit: (name: string) => Promise<void>;
}

const COPY = {
  create: {
    title: 'Nueva carpeta',
    description: 'Agrupá tus títulos como quieras: por año, por género o por persona.',
    submit: 'Crear carpeta',
  },
  rename: {
    title: 'Renombrar carpeta',
    description: 'El nuevo nombre se aplica a todos los títulos que contiene.',
    submit: 'Guardar',
  },
} as const;

export function FolderDialog({
  open,
  mode,
  initialName = '',
  onClose,
  onSubmit,
}: FolderDialogProps) {
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const copy = COPY[mode];

  useEffect(() => {
    if (open) {
      setName(initialName);
      setError(null);
      setSubmitting(false);
    }
  }, [open, initialName]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = name.trim();

    if (cleanName.length === 0) {
      setError('Poné un nombre para la carpeta.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await onSubmit(cleanName);
      onClose();
    } catch (caught) {
      setError(
        caught instanceof MediaRepositoryError
          ? caught.message
          : 'No pudimos guardar la carpeta. Intentá de nuevo.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal open={open} label={copy.title} onClose={onClose} className="sm:max-w-md">
      <form onSubmit={handleSubmit} className="space-y-5 p-6">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-500/15 text-brand-300">
            <FolderPlus className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h2 className="text-lg font-semibold text-zinc-100">{copy.title}</h2>
            <p className="mt-0.5 text-sm text-zinc-400">{copy.description}</p>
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

        <TextField
          label="Nombre de la carpeta"
          placeholder="Ej. Animes 2026"
          value={name}
          autoFocus
          maxLength={60}
          onChange={(event) => setName(event.target.value)}
        />

        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={submitting}>
            Cancelar
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
            {copy.submit}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
