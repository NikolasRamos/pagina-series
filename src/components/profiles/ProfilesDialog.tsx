import {
  AlertTriangle,
  Check,
  Download,
  Pencil,
  Plus,
  Trash2,
  Upload,
  UserRound,
  Users,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';

import { downloadTextFile } from '../../lib/download';
import type { BackupService, BackupSummary } from '../../services/backup';
import type { Profile } from '../../types';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { TextField } from '../ui/TextField';

interface ProfilesDialogProps {
  open: boolean;
  onClose: () => void;
  profiles: Profile[];
  activeProfileId: string | null;
  backup: BackupService;
  onCreate: (name: string) => Promise<Profile>;
  onSelect: (profileId: string) => Promise<unknown>;
  onRename: (profileId: string, name: string) => Promise<Profile>;
  onDelete: (profileId: string) => Promise<void>;
  /** Hook de test: reemplaza la descarga real del archivo. */
  onDownload?: (filename: string, contents: string) => void;
  /** Se llama con el resumen después de importar un backup válido. */
  onImported?: (summary: BackupSummary) => void | Promise<void>;
}

type Feedback = { kind: 'success' | 'error'; message: string } | null;

function backupFilename(date: Date): string {
  return `serielog-backup-${date.toISOString().slice(0, 10)}.json`;
}

function errorMessage(caught: unknown, fallback: string): string {
  return caught instanceof Error && caught.message.length > 0 ? caught.message : fallback;
}

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      const result = reader.result;

      if (typeof result === 'string') {
        resolve(result);
        return;
      }

      reject(new Error('El archivo no contiene texto.'));
    };
    reader.onerror = () => {
      reject(reader.error ?? new Error('No pudimos leer el archivo.'));
    };
    reader.readAsText(file);
  });
}

export function ProfilesDialog({
  open,
  onClose,
  profiles,
  activeProfileId,
  backup,
  onCreate,
  onSelect,
  onRename,
  onDelete,
  onDownload,
  onImported,
}: ProfilesDialogProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [selectingId, setSelectingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [pendingImport, setPendingImport] = useState<{ fileName: string; contents: string } | null>(
    null,
  );
  const [importing, setImporting] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  useEffect(() => {
    if (!open) {
      setNewName('');
      setCreating(false);
      setCreateError(null);
      setRenamingId(null);
      setRenameValue('');
      setRenameError(null);
      setSavingId(null);
      setSelectingId(null);
      setDeletingId(null);
      setDeleteError(null);
      setDeleting(false);
      setExporting(false);
      setPendingImport(null);
      setImporting(false);
      setFeedback(null);
    }
  }, [open]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreating(true);
    setCreateError(null);
    setFeedback(null);

    try {
      await onCreate(newName);
      setNewName('');
      onClose();
    } catch (caught) {
      setCreateError(errorMessage(caught, 'No pudimos crear el perfil.'));
    } finally {
      setCreating(false);
    }
  }

  async function handleSelect(profile: Profile) {
    setSelectingId(profile.id);
    setFeedback(null);

    try {
      await onSelect(profile.id);
      onClose();
    } catch (caught) {
      setFeedback({ kind: 'error', message: errorMessage(caught, 'No pudimos entrar a ese perfil.') });
    } finally {
      setSelectingId(null);
    }
  }

  function startRename(profile: Profile) {
    setRenamingId(profile.id);
    setRenameValue(profile.name);
    setRenameError(null);
    setDeletingId(null);
    setDeleteError(null);
    setFeedback(null);
  }

  async function handleRename(event: FormEvent<HTMLFormElement>, profile: Profile) {
    event.preventDefault();
    setSavingId(profile.id);
    setRenameError(null);

    try {
      await onRename(profile.id, renameValue);
      setRenamingId(null);
      setRenameValue('');
    } catch (caught) {
      setRenameError(errorMessage(caught, 'No pudimos renombrar el perfil.'));
    } finally {
      setSavingId(null);
    }
  }

  function startDelete(profile: Profile) {
    setDeletingId(profile.id);
    setDeleteError(null);
    setRenamingId(null);
    setRenameError(null);
    setFeedback(null);
  }

  async function handleDelete(profile: Profile) {
    setDeleting(true);
    setDeleteError(null);

    try {
      await onDelete(profile.id);
      setDeletingId(null);
      setFeedback({
        kind: 'success',
        message: `El perfil “${profile.name}” y sus datos se eliminaron.`,
      });
    } catch (caught) {
      setDeleteError(errorMessage(caught, 'No pudimos eliminar el perfil.'));
    } finally {
      setDeleting(false);
    }
  }

  async function handleExport() {
    setExporting(true);
    setFeedback(null);

    try {
      const contents = await backup.exportBackup();
      const filename = backupFilename(new Date());

      if (onDownload === undefined) {
        downloadTextFile(filename, contents);
      } else {
        onDownload(filename, contents);
      }

      setFeedback({ kind: 'success', message: 'Backup exportado. Guardalo en un lugar seguro.' });
    } catch (caught) {
      setFeedback({ kind: 'error', message: errorMessage(caught, 'No pudimos exportar el backup.') });
    } finally {
      setExporting(false);
    }
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';

    if (file === undefined) {
      return;
    }

    setFeedback(null);

    try {
      const contents = await readFileAsText(file);
      setPendingImport({ fileName: file.name, contents });
    } catch {
      setFeedback({ kind: 'error', message: 'No pudimos leer el archivo elegido.' });
    }
  }

  async function handleImport() {
    if (pendingImport === null) {
      return;
    }

    setImporting(true);
    setFeedback(null);

    try {
      const summary = await backup.importBackup(pendingImport.contents);
      setPendingImport(null);

      if (onImported === undefined) {
        window.location.reload();
        return;
      }

      await onImported(summary);
      onClose();
    } catch (caught) {
      setFeedback({ kind: 'error', message: errorMessage(caught, 'El backup no es válido.') });
    } finally {
      setImporting(false);
    }
  }

  return (
    <Modal open={open} label="Perfiles y backup" onClose={onClose} className="sm:max-w-xl">
      <div className="max-h-[92vh] space-y-6 overflow-y-auto p-6">
        <div className="flex items-start gap-3 pr-8">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-500/15 text-brand-300">
            <Users className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h2 className="text-lg font-semibold text-zinc-100">Perfiles</h2>
            <p className="mt-0.5 text-sm text-zinc-400">
              Cada perfil guarda su propia biblioteca en este dispositivo. Sin cuentas ni
              contraseñas.
            </p>
          </div>
        </div>

        {feedback !== null ? (
          <p
            role={feedback.kind === 'error' ? 'alert' : 'status'}
            className={
              feedback.kind === 'error'
                ? 'rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200'
                : 'rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-100'
            }
          >
            {feedback.message}
          </p>
        ) : null}

        <ul className="space-y-2" aria-label="Perfiles">
          {profiles.map((profile) => {
            const isActive = profile.id === activeProfileId;
            const isRenaming = renamingId === profile.id;
            const isDeleting = deletingId === profile.id;

            return (
              <li
                key={profile.id}
                className="rounded-2xl border border-line/10 bg-surface-900/60 px-3 py-2.5"
              >
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-500/20 text-sm font-bold text-brand-200">
                    {profile.name.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 truncate text-sm font-semibold text-zinc-100">
                      <span className="truncate">{profile.name}</span>
                      {isActive ? (
                        <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-200">
                          Activo
                        </span>
                      ) : null}
                    </p>
                    <p className="text-[11px] text-zinc-500">Perfil local</p>
                  </div>

                  {isActive ? null : (
                    <Button
                      variant="secondary"
                      size="sm"
                      aria-label={`Entrar como ${profile.name}`}
                      disabled={selectingId !== null}
                      onClick={() => {
                        void handleSelect(profile);
                      }}
                    >
                      {selectingId === profile.id ? <UserRound className="h-4 w-4 animate-pulse" aria-hidden /> : null}
                      Usar
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Renombrar ${profile.name}`}
                    onClick={() => startRename(profile)}
                  >
                    <Pencil className="h-4 w-4" aria-hidden />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Eliminar ${profile.name}`}
                    onClick={() => startDelete(profile)}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </Button>
                </div>

                {isRenaming ? (
                  <form
                    onSubmit={(event) => {
                      void handleRename(event, profile);
                    }}
                    className="mt-3 space-y-2 border-t border-line/[0.06] pt-3"
                  >
                    <TextField
                      label={`Nuevo nombre para ${profile.name}`}
                      value={renameValue}
                      maxLength={40}
                      autoFocus
                      onChange={(event) => setRenameValue(event.target.value)}
                    />
                    {renameError !== null ? (
                      <p role="alert" className="text-xs text-rose-300">
                        {renameError}
                      </p>
                    ) : null}
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setRenamingId(null);
                          setRenameError(null);
                        }}
                        disabled={savingId === profile.id}
                      >
                        Cancelar
                      </Button>
                      <Button type="submit" size="sm" disabled={savingId === profile.id}>
                        <Check className="h-3.5 w-3.5" aria-hidden />
                        Guardar nombre
                      </Button>
                    </div>
                  </form>
                ) : null}

                {isDeleting ? (
                  <div className="mt-3 space-y-2 border-t border-line/[0.06] pt-3">
                    <p className="flex items-start gap-2 text-xs leading-relaxed text-rose-200">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                      Se van a borrar todas las carpetas, títulos y el progreso de “
                      {profile.name}”. Esta acción no se puede deshacer.
                    </p>
                    {deleteError !== null ? (
                      <p role="alert" className="text-xs text-rose-300">
                        {deleteError}
                      </p>
                    ) : null}
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setDeletingId(null);
                          setDeleteError(null);
                        }}
                        disabled={deleting}
                      >
                        Cancelar
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => {
                          void handleDelete(profile);
                        }}
                        disabled={deleting}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden />
                        Eliminar perfil
                      </Button>
                    </div>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>

        <form
          onSubmit={(event) => {
            void handleCreate(event);
          }}
          className="space-y-2 rounded-2xl border border-dashed border-line/15 p-3"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-zinc-200">
            <Plus className="h-4 w-4 text-brand-300" aria-hidden />
            Crear otro perfil
          </div>
          <TextField
            label="Nombre del perfil"
            placeholder="Ej. Ana"
            value={newName}
            maxLength={40}
            autoComplete="off"
            onChange={(event) => setNewName(event.target.value)}
          />
          {createError !== null ? (
            <p role="alert" className="text-xs text-rose-300">
              {createError}
            </p>
          ) : null}
          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={creating}>
              <Plus className="h-3.5 w-3.5" aria-hidden />
              Crear perfil
            </Button>
          </div>
        </form>

        <section aria-label="Backup" className="space-y-3 border-t border-line/[0.08] pt-5">
          <div>
            <h3 className="text-sm font-semibold text-zinc-100">Backup de todos los perfiles</h3>
            <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">
              Exportá un archivo JSON con series, animes, películas, carpetas y progreso. Sirve para
              recuperar todo después de formatear o reinstalar.
            </p>
          </div>

          {pendingImport !== null ? (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3">
              <p className="flex items-start gap-2 text-sm text-amber-100">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>
                  Importar <span className="font-semibold">{pendingImport.fileName}</span> reemplaza
                  todos los perfiles y datos actuales. ¿Continuar?
                </span>
              </p>
              <div className="mt-3 flex justify-end gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setPendingImport(null)}
                  disabled={importing}
                >
                  Cancelar
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    void handleImport();
                  }}
                  disabled={importing}
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden />
                  Sí, importar
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  void handleExport();
                }}
                disabled={exporting}
              >
                <Download className="h-3.5 w-3.5" aria-hidden />
                {exporting ? 'Exportando…' : 'Exportar backup'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" aria-hidden />
                Importar backup
              </Button>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            aria-label="Archivo de backup"
            className="sr-only"
            onChange={(event) => {
              void handleFileChange(event);
            }}
          />
        </section>
      </div>
    </Modal>
  );
}
