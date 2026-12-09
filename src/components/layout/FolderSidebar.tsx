import {
  Folder as FolderIcon,
  FolderPlus,
  Inbox,
  LayoutGrid,
  Pencil,
  Settings2,
  Star,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';

import { useMediaQuery } from '../../hooks/useMediaQuery';
import { cn } from '../../lib/cn';
import { countMediaForView } from '../../lib/filter';
import type { Folder, LibraryView, MediaItem } from '../../types';
import { DeleteFolderDialog } from '../folders/DeleteFolderDialog';
import { FolderDialog } from '../folders/FolderDialog';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

interface FolderSidebarProps {
  folders: Folder[];
  media: MediaItem[];
  view: LibraryView;
  onSelectView: (view: LibraryView) => void;
  onCreateFolder: (name: string) => Promise<Folder>;
  onRenameFolder: (folderId: string, name: string) => Promise<Folder>;
  onDeleteFolder: (folderId: string) => Promise<void>;
}

type FolderDialogState =
  | { kind: 'create' }
  | { kind: 'rename'; folder: Folder }
  | { kind: 'delete'; folder: Folder }
  | null;

interface ViewRowProps {
  label: string;
  count: number;
  active: boolean;
  icon: typeof LayoutGrid;
  onClick: () => void;
  children?: ReactNode;
}

function ViewRow({ label, count, active, icon: Icon, onClick, children }: ViewRowProps) {
  return (
    <div
      className={cn(
        'group flex items-center gap-1 rounded-xl pr-1 transition',
        active
          ? 'bg-brand-500/15 text-zinc-100'
          : 'text-zinc-400 hover:bg-overlay/[0.04] hover:text-zinc-200',
      )}
    >
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        aria-current={active ? 'page' : undefined}
        className="focus-ring flex min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-2 text-left"
      >
        <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-brand-300' : 'text-zinc-500')} aria-hidden />
        <span className="truncate text-sm font-medium">{label}</span>
        <span
          aria-hidden
          className={cn(
            'ml-auto rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums',
            active ? 'bg-brand-500/20 text-brand-300' : 'bg-overlay/[0.04] text-zinc-500',
          )}
        >
          {count}
        </span>
      </button>
      {children}
    </div>
  );
}

export function FolderSidebar({
  folders,
  media,
  view,
  onSelectView,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
}: FolderSidebarProps) {
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const [dialog, setDialog] = useState<FolderDialogState>(null);
  const [manageOpen, setManageOpen] = useState(false);
  const allCount = countMediaForView(media, { kind: 'all' });
  const favoritesCount = countMediaForView(media, { kind: 'favorites' });
  const unfiledCount = countMediaForView(media, { kind: 'unfiled' });

  const isActive = (target: LibraryView) => {
    if (target.kind !== view.kind) {
      return false;
    }

    return target.kind !== 'folder' || target.folderId === (view.kind === 'folder' ? view.folderId : '');
  };

  const dialogs = (
    <>
      <FolderDialog
        open={dialog?.kind === 'create' || dialog?.kind === 'rename'}
        mode={dialog?.kind === 'rename' ? 'rename' : 'create'}
        initialName={dialog?.kind === 'rename' ? dialog.folder.name : ''}
        onClose={() => setDialog(null)}
        onSubmit={async (name) => {
          if (dialog?.kind === 'rename') {
            await onRenameFolder(dialog.folder.id, name);
          } else {
            await onCreateFolder(name);
          }
        }}
      />

      <DeleteFolderDialog
        open={dialog?.kind === 'delete'}
        folderName={dialog?.kind === 'delete' ? dialog.folder.name : ''}
        onClose={() => setDialog(null)}
        onConfirm={async () => {
          if (dialog?.kind === 'delete') {
            await onDeleteFolder(dialog.folder.id);
          }
        }}
      />
    </>
  );

  if (!isDesktop) {
    return (
      <>
        <div className="scrollbar-thin -mx-4 w-full overflow-x-auto px-4 pb-1 lg:hidden">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSelectView({ kind: 'all' })}
              aria-label="Todas"
              aria-pressed={view.kind === 'all'}
              className={cn(
                'shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition',
                view.kind === 'all'
                  ? 'border-brand-500/40 bg-brand-500/20 text-brand-200'
                  : 'border-line/10 bg-overlay/[0.03] text-zinc-300',
              )}
            >
              Todas · {allCount}
            </button>
            <button
              type="button"
              onClick={() => onSelectView({ kind: 'favorites' })}
              aria-label="Favoritos"
              aria-pressed={view.kind === 'favorites'}
              className={cn(
                'shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition',
                view.kind === 'favorites'
                  ? 'border-amber-400/40 bg-amber-400/20 text-amber-200'
                  : 'border-line/10 bg-overlay/[0.03] text-zinc-300',
              )}
            >
              ★ Favoritos · {favoritesCount}
            </button>
            <button
              type="button"
              onClick={() => onSelectView({ kind: 'unfiled' })}
              aria-label="Sin carpeta"
              aria-pressed={view.kind === 'unfiled'}
              className={cn(
                'shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition',
                view.kind === 'unfiled'
                  ? 'border-brand-500/40 bg-brand-500/20 text-brand-200'
                  : 'border-line/10 bg-overlay/[0.03] text-zinc-300',
              )}
            >
              Sin carpeta · {unfiledCount}
            </button>
            {folders.map((folder) => (
              <button
                key={folder.id}
                type="button"
                onClick={() => onSelectView({ kind: 'folder', folderId: folder.id })}
                aria-label={folder.name}
                aria-pressed={isActive({ kind: 'folder', folderId: folder.id })}
                className={cn(
                  'shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition',
                  isActive({ kind: 'folder', folderId: folder.id })
                    ? 'border-brand-500/40 bg-brand-500/20 text-brand-200'
                    : 'border-line/10 bg-overlay/[0.03] text-zinc-300',
                )}
              >
                {folder.name} · {countMediaForView(media, { kind: 'folder', folderId: folder.id })}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setDialog({ kind: 'create' })}
              aria-label="Nueva carpeta"
              className="focus-ring grid h-8 w-8 shrink-0 place-items-center rounded-full border border-dashed border-line/20 text-zinc-400"
            >
              <FolderPlus className="h-4 w-4" aria-hidden />
            </button>
            {folders.length > 0 ? (
              <button
                type="button"
                onClick={() => setManageOpen(true)}
                aria-label="Administrar carpetas"
                className="focus-ring grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line/10 text-zinc-400"
              >
                <Settings2 className="h-4 w-4" aria-hidden />
              </button>
            ) : null}
          </div>
        </div>

        <Modal
          open={manageOpen}
          label="Administrar carpetas"
          onClose={() => setManageOpen(false)}
          className="sm:max-w-md"
        >
          <div className="space-y-4 p-6">
            <h2 className="text-lg font-semibold text-zinc-100">Administrar carpetas</h2>
            <Button
              size="sm"
              onClick={() => {
                setManageOpen(false);
                setDialog({ kind: 'create' });
              }}
            >
              <FolderPlus className="h-4 w-4" aria-hidden />
              Nueva carpeta
            </Button>
            <ul className="space-y-2">
              {folders.map((folder) => (
                <li
                  key={folder.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-line/10 bg-surface-900/60 px-3 py-2"
                >
                  <span className="truncate text-sm text-zinc-200">{folder.name}</span>
                  <span className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Renombrar ${folder.name}`}
                      onClick={() => {
                        setManageOpen(false);
                        setDialog({ kind: 'rename', folder });
                      }}
                    >
                      <Pencil className="h-4 w-4" aria-hidden />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Eliminar ${folder.name}`}
                      onClick={() => {
                        setManageOpen(false);
                        setDialog({ kind: 'delete', folder });
                      }}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </Modal>

        {dialogs}
      </>
    );
  }

  return (
    <>
      <aside className="sticky top-24 hidden w-64 shrink-0 self-start lg:block">
        <div className="surface-panel p-3">
          <div className="mb-2 flex items-center justify-between px-2 pt-1">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-zinc-500">
              Carpetas
            </h2>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Nueva carpeta"
              onClick={() => setDialog({ kind: 'create' })}
            >
              <FolderPlus className="h-4 w-4" aria-hidden />
            </Button>
          </div>

          <nav aria-label="Vistas de la biblioteca" className="space-y-1">
            <ViewRow
              label="Todas"
              count={allCount}
              active={view.kind === 'all'}
              icon={LayoutGrid}
              onClick={() => onSelectView({ kind: 'all' })}
            />
            <ViewRow
              label="Favoritos"
              count={favoritesCount}
              active={view.kind === 'favorites'}
              icon={Star}
              onClick={() => onSelectView({ kind: 'favorites' })}
            />
            <ViewRow
              label="Sin carpeta"
              count={unfiledCount}
              active={view.kind === 'unfiled'}
              icon={Inbox}
              onClick={() => onSelectView({ kind: 'unfiled' })}
            />

            {folders.length > 0 ? (
              <div className="my-2 border-t border-line/[0.06]" role="presentation" />
            ) : null}

            {folders.map((folder) => (
              <ViewRow
                key={folder.id}
                label={folder.name}
                count={countMediaForView(media, { kind: 'folder', folderId: folder.id })}
                active={isActive({ kind: 'folder', folderId: folder.id })}
                icon={FolderIcon}
                onClick={() => onSelectView({ kind: 'folder', folderId: folder.id })}
              >
                <span className="flex items-center gap-0.5 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Renombrar ${folder.name}`}
                    onClick={() => setDialog({ kind: 'rename', folder })}
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Eliminar ${folder.name}`}
                    onClick={() => setDialog({ kind: 'delete', folder })}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden />
                  </Button>
                </span>
              </ViewRow>
            ))}
          </nav>

          {folders.length === 0 ? (
            <p className="px-3 pb-2 pt-4 text-xs leading-relaxed text-zinc-600">
              Creá tu primera carpeta para ordenar animes, series o planes pendientes.
            </p>
          ) : null}
        </div>
      </aside>

      {dialogs}
    </>
  );
}
