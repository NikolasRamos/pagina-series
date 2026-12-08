import { RefreshCw, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { useLibrary } from '../../context/LibraryContext';
import { DEFAULT_LIBRARY_FILTERS, filterMedia, sortMediaByActivity } from '../../lib/filter';
import type { MediaSearchService } from '../../services/search';
import type { LibraryFilters, LibraryView, MediaItem, Profile } from '../../types';
import { AppHeader } from '../layout/AppHeader';
import { FolderSidebar } from '../layout/FolderSidebar';
import { FilterBar } from '../media/FilterBar';
import { MediaDetailDrawer } from '../media/MediaDetailDrawer';
import { MediaGrid } from '../media/MediaGrid';
import { SearchDialog } from '../search/SearchDialog';
import { Button } from '../ui/Button';

interface DashboardProps {
  profile: Profile;
  searchService: MediaSearchService;
  onOpenProfiles: () => void;
}

function viewTitle(view: LibraryView, folders: { id: string; name: string }[]): string {
  switch (view.kind) {
    case 'all':
      return 'Mi biblioteca';
    case 'unfiled':
      return 'Sin carpeta';
    case 'folder':
      return folders.find((folder) => folder.id === view.folderId)?.name ?? 'Carpeta';
  }
}

function LibrarySkeleton() {
  return (
    <div aria-label="Cargando biblioteca" className="space-y-6">
      <div className="h-8 w-48 animate-pulse rounded-lg bg-white/[0.06]" />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {Array.from({ length: 10 }, (_, index) => (
          <div key={index} className="space-y-2">
            <div className="aspect-[2/3] animate-pulse rounded-2xl bg-white/[0.05]" />
            <div className="h-3 w-4/5 animate-pulse rounded bg-white/[0.05]" />
            <div className="h-2.5 w-2/5 animate-pulse rounded bg-white/[0.04]" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function Dashboard({ profile, searchService, onOpenProfiles }: DashboardProps) {
  const {
    folders,
    media,
    loading,
    loadError,
    reload,
    createFolder,
    renameFolder,
    deleteFolder,
    addMedia,
    moveMedia,
    removeMedia,
    toggleEpisode,
    setSeasonWatched,
    setAllWatched,
  } = useLibrary();

  const [view, setView] = useState<LibraryView>({ kind: 'all' });
  const [filters, setFilters] = useState<LibraryFilters>(DEFAULT_LIBRARY_FILTERS);
  const [searchOpen, setSearchOpen] = useState(false);
  const [selectedMediaId, setSelectedMediaId] = useState<string | null>(null);

  useEffect(() => {
    if (view.kind === 'folder' && !folders.some((folder) => folder.id === view.folderId)) {
      setView({ kind: 'all' });
    }
  }, [folders, view]);

  const visibleMedia = useMemo(
    () => sortMediaByActivity(filterMedia(media, view, filters)),
    [media, view, filters],
  );

  const selectedMedia = useMemo<MediaItem | null>(
    () => media.find((item) => item.id === selectedMediaId) ?? null,
    [media, selectedMediaId],
  );

  const title = viewTitle(view, folders);

  function handleOpenSearch() {
    setSearchOpen(true);
  }

  return (
    <div className="min-h-screen bg-surface-900">
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_at_top,rgba(139,92,246,0.12),transparent_65%)]"
      />

      <AppHeader
        profile={profile}
        onOpenProfiles={onOpenProfiles}
        onOpenSearch={handleOpenSearch}
      />

      <div className="relative mx-auto flex w-full max-w-[1500px] flex-col gap-6 px-4 pb-16 pt-6 lg:flex-row lg:gap-8 lg:px-8">
        <FolderSidebar
          folders={folders}
          media={media}
          view={view}
          onSelectView={setView}
          onCreateFolder={createFolder}
          onRenameFolder={renameFolder}
          onDeleteFolder={deleteFolder}
        />

        <main className="min-w-0 flex-1">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-brand-300">
                <Sparkles className="h-3.5 w-3.5" aria-hidden />
                Tu tracker
              </p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                {title}
              </h1>
            </div>
            <p className="text-xs text-zinc-500">
              {media.length} {media.length === 1 ? 'título guardado' : 'títulos guardados'}
            </p>
          </div>

          {loading ? (
            <LibrarySkeleton />
          ) : loadError !== null ? (
            <div className="surface-panel flex min-h-[280px] flex-col items-center justify-center gap-4 px-6 py-12 text-center">
              <p role="alert" className="text-sm text-rose-200">
                {loadError}
              </p>
              <Button variant="secondary" onClick={() => void reload()}>
                <RefreshCw className="h-4 w-4" aria-hidden />
                Reintentar
              </Button>
            </div>
          ) : (
            <>
              <FilterBar
                filters={filters}
                onChange={setFilters}
                resultCount={visibleMedia.length}
                totalCount={media.length}
              />
              <MediaGrid
                items={visibleMedia}
                totalMediaCount={media.length}
                onOpen={(item) => setSelectedMediaId(item.id)}
                onOpenSearch={handleOpenSearch}
                onClearFilters={() => setFilters(DEFAULT_LIBRARY_FILTERS)}
              />
            </>
          )}
        </main>
      </div>

      <SearchDialog
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        searchService={searchService}
        folders={folders}
        onAdd={addMedia}
      />

      <MediaDetailDrawer
        open={selectedMedia !== null}
        item={selectedMedia}
        folders={folders}
        onClose={() => setSelectedMediaId(null)}
        onToggleEpisode={(seasonNumber, episodeNumber) => {
          if (selectedMedia === null) {
            return Promise.resolve();
          }

          return toggleEpisode(selectedMedia.id, seasonNumber, episodeNumber);
        }}
        onSetSeasonWatched={(seasonNumber, watched) => {
          if (selectedMedia === null) {
            return Promise.resolve();
          }

          return setSeasonWatched(selectedMedia.id, seasonNumber, watched);
        }}
        onSetAllWatched={(watched) => {
          if (selectedMedia === null) {
            return Promise.resolve();
          }

          return setAllWatched(selectedMedia.id, watched);
        }}
        onMove={(folderId) => {
          if (selectedMedia === null) {
            return Promise.resolve();
          }

          return moveMedia(selectedMedia.id, folderId);
        }}
        onRemove={async () => {
          if (selectedMedia === null) {
            return;
          }

          await removeMedia(selectedMedia.id);
        }}
      />
    </div>
  );
}
