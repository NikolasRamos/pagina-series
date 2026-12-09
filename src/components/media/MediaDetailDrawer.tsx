import {
  Check,
  ChevronDown,
  Clapperboard,
  Film,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';

import { cn } from '../../lib/cn';
import {
  getMediaProgress,
  getMediaStatus,
  getSeasonProgress,
  isMediaComplete,
  isSeasonComplete,
} from '../../lib/progress';
import type { Folder, MediaItem, Season } from '../../types';
import { SourceBadge, StatusBadge, TypeBadge } from '../ui/Badges';
import { Button } from '../ui/Button';
import { ProgressBar } from '../ui/ProgressBar';

interface MediaDetailDrawerProps {
  open: boolean;
  item: MediaItem | null;
  folders: Folder[];
  onClose: () => void;
  onToggleEpisode: (seasonNumber: number, episodeNumber: number) => Promise<unknown>;
  onSetSeasonWatched: (seasonNumber: number, watched: boolean) => Promise<unknown>;
  onSetAllWatched: (watched: boolean) => Promise<unknown>;
  onMove: (folderId: string | null) => Promise<unknown>;
  onRemove: () => Promise<void>;
}

function SeasonSection({
  season,
  item,
  expanded,
  busy,
  onToggleExpanded,
  onToggleEpisode,
  onSetSeasonWatched,
}: {
  season: Season;
  item: MediaItem;
  expanded: boolean;
  busy: boolean;
  onToggleExpanded: () => void;
  onToggleEpisode: (episodeNumber: number) => void;
  onSetSeasonWatched: (watched: boolean) => void;
}) {
  const progress = getSeasonProgress(item.progress, season);
  const complete = isSeasonComplete(item.progress, season);
  const watchedSet = new Set(
    item.progress.find((entry) => entry.seasonNumber === season.number)?.watchedEpisodes ?? [],
  );

  return (
    <div className="overflow-hidden rounded-2xl border border-line/[0.07] bg-surface-900/60">
      <button
        type="button"
        onClick={onToggleExpanded}
        aria-label={season.name}
        aria-expanded={expanded}
        className="focus-ring flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-overlay/[0.03]"
      >
        <span
          className={cn(
            'grid h-8 w-8 shrink-0 place-items-center rounded-lg text-xs font-bold',
            complete ? 'bg-emerald-500/15 text-emerald-300' : 'bg-overlay/[0.05] text-zinc-400',
          )}
        >
          {season.number}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-sm font-semibold text-zinc-100">{season.name}</span>
            {season.isSpecial ? (
              <span className="rounded-full border border-amber-400/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
                Especial
              </span>
            ) : null}
          </span>
          <span className="mt-0.5 flex items-center gap-2">
            <span className="text-[11px] tabular-nums text-zinc-500">
              {progress.watched}/{progress.total} caps · {progress.percentage}%
            </span>
            <ProgressBar
              watched={progress.watched}
              total={progress.total}
              className="max-w-[140px]"
            />
          </span>
        </span>
        <ChevronDown
          className={cn(
            'h-4 w-4 shrink-0 text-zinc-500 transition-transform',
            expanded && 'rotate-180',
          )}
          aria-hidden
        />
      </button>

      {expanded ? (
        <div className="space-y-3 border-t border-line/[0.06] px-4 py-3 animate-fade-in">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-zinc-500">
              Marcá los capítulos que ya viste de esta temporada.
            </p>
            <Button
              size="sm"
              variant={complete ? 'secondary' : 'ghost'}
              disabled={busy}
              onClick={() => onSetSeasonWatched(!complete)}
            >
              {complete ? 'Desmarcar temporada' : 'Marcar temporada vista'}
            </Button>
          </div>

          <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8">
            {Array.from({ length: season.episodeCount }, (_, index) => index + 1).map((episode) => {
              const watched = watchedSet.has(episode);

              return (
                <button
                  key={episode}
                  type="button"
                  aria-pressed={watched}
                  aria-label={`Capítulo ${episode} de ${season.name}`}
                  disabled={busy}
                  onClick={() => onToggleEpisode(episode)}
                  className={cn(
                    'focus-ring grid h-9 place-items-center rounded-lg border text-xs font-semibold tabular-nums transition',
                    watched
                      ? 'border-emerald-400/40 bg-emerald-500/20 text-emerald-100'
                      : 'border-line/10 bg-overlay/[0.03] text-zinc-400 hover:border-line/25 hover:text-zinc-100',
                  )}
                >
                  {watched ? <Check className="h-4 w-4 animate-pop" aria-hidden /> : episode}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function MediaDetailDrawer({
  open,
  item,
  folders,
  onClose,
  onToggleEpisode,
  onSetSeasonWatched,
  onSetAllWatched,
  onMove,
  onRemove,
}: MediaDetailDrawerProps) {
  const [expandedSeasons, setExpandedSeasons] = useState<ReadonlySet<number>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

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
    setConfirmingDelete(false);
    setActionError(null);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (item === null) {
      setExpandedSeasons(new Set());
      return;
    }

    const firstSeason = item.seasons[0]?.number;
    setExpandedSeasons(firstSeason === undefined ? new Set() : new Set([firstSeason]));
    setConfirmingDelete(false);
    setActionError(null);
  }, [item?.id]);

  if (!open || item === null) {
    return null;
  }

  const progress = getMediaProgress(item);
  const status = getMediaStatus(item);
  const complete = isMediaComplete(item);
  const isMovie = item.type === 'movie';

  async function run(key: string, action: () => Promise<unknown>): Promise<void> {
    setBusy(key);
    setActionError(null);

    try {
      await action();
    } catch {
      setActionError('No pudimos guardar el cambio. Intentá de nuevo.');
    } finally {
      setBusy(null);
    }
  }

  function toggleSeason(seasonNumber: number) {
    setExpandedSeasons((current) => {
      const next = new Set(current);

      if (next.has(seasonNumber)) {
        next.delete(seasonNumber);
      } else {
        next.add(seasonNumber);
      }

      return next;
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        aria-hidden
        onClick={onClose}
        className="absolute inset-0 bg-black/75 backdrop-blur-sm animate-fade-in"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={item.title}
        className="relative flex h-full w-full flex-col overflow-hidden border-l border-line/10 bg-surface-850 shadow-2xl animate-slide-in sm:max-w-xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar detalle"
          className="focus-ring absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full border border-line/10 bg-surface-900/80 text-zinc-400 transition hover:text-zinc-100"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>

        <div className="scrollbar-thin flex-1 overflow-y-auto">
          <div className="relative overflow-hidden border-b border-line/[0.07] p-5">
            {item.posterUrl !== null ? (
              <img
                src={item.posterUrl}
                alt=""
                aria-hidden
                className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-20 blur-xl"
              />
            ) : null}
            <div className="absolute inset-0 bg-gradient-to-b from-surface-850/60 via-surface-850/85 to-surface-850" />

            <div className="relative flex gap-4">
              {item.posterUrl !== null ? (
                <img
                  src={item.posterUrl}
                  alt={`Póster de ${item.title}`}
                  className="h-[132px] w-[88px] shrink-0 rounded-xl border border-line/10 object-cover shadow-card"
                />
              ) : (
                <span className="grid h-[132px] w-[88px] shrink-0 place-items-center rounded-xl border border-line/10 bg-surface-800">
                  <Clapperboard className="h-7 w-7 text-zinc-600" aria-hidden />
                </span>
              )}

              <div className="min-w-0 flex-1 pr-8">
                <div className="flex flex-wrap items-center gap-1.5">
                  <TypeBadge type={item.type} />
                  <SourceBadge source={item.source} />
                  <StatusBadge status={status} />
                </div>
                <h2 className="mt-2 text-xl font-semibold leading-tight tracking-tight text-zinc-100">
                  {item.title}
                </h2>
                <p className="mt-1 text-xs text-zinc-400">
                  {item.year ?? 'Sin año'} ·{' '}
                  {isMovie
                    ? 'Película'
                    : `${item.seasons.length} ${
                        item.seasons.length === 1 ? 'temporada' : 'temporadas'
                      } · ${progress.total} caps`}
                </p>
                <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-zinc-400">
                  {item.synopsis.length > 0 ? item.synopsis : 'Sin sinopsis disponible.'}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-5 p-5">
            <section className="rounded-2xl border border-line/[0.07] bg-surface-900/60 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-100">Progreso total</h3>
                  <p className="mt-0.5 text-xs tabular-nums text-zinc-400">
                    {isMovie
                      ? `${complete ? 'Vista' : 'No vista'} · ${progress.percentage}%`
                      : `${progress.watched} / ${progress.total} caps · ${progress.percentage}%`}
                  </p>
                </div>
                <Film className="h-5 w-5 text-zinc-600" aria-hidden />
              </div>
              <ProgressBar watched={progress.watched} total={progress.total} size="md" className="mt-3" />
              <Button
                size="sm"
                variant={complete ? 'secondary' : 'primary'}
                className="mt-3 w-full"
                disabled={busy !== null}
                onClick={() => {
                  void run('all', () => onSetAllWatched(!complete));
                }}
              >
                {busy === 'all' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
                {isMovie
                  ? complete
                    ? 'Desmarcar como vista'
                    : 'Marcar como vista'
                  : complete
                    ? 'Desmarcar serie completa'
                    : 'Marcar serie completa'}
              </Button>
            </section>

            <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="move-folder" className="mb-1.5 block text-xs font-medium text-zinc-500">
                  Mover a carpeta
                </label>
                <select
                  id="move-folder"
                  aria-label="Mover a carpeta"
                  value={item.folderId ?? ''}
                  disabled={busy !== null}
                  onChange={(event) => {
                    void run('move', () => onMove(event.target.value === '' ? null : event.target.value));
                  }}
                  className="focus-ring w-full rounded-xl border border-line/10 bg-surface-900/80 px-3 py-2 text-sm text-zinc-200 hover:border-line/20"
                >
                  <option value="">Sin carpeta</option>
                  {folders.map((folder) => (
                    <option key={folder.id} value={folder.id}>
                      {folder.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-end">
                <Button
                  variant="danger"
                  size="sm"
                  className="w-full"
                  disabled={busy !== null}
                  onClick={() => setConfirmingDelete(true)}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                  Eliminar de mi lista
                </Button>
              </div>
            </section>

            {confirmingDelete ? (
              <section className="flex flex-col gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3 animate-fade-in sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-rose-200">
                  ¿Eliminar “{item.title}” y todo su progreso?
                </p>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="sm" onClick={() => setConfirmingDelete(false)}>
                    Cancelar
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={busy !== null}
                    onClick={() => {
                      void run('delete', async () => {
                        await onRemove();
                        onClose();
                      });
                    }}
                  >
                    {busy === 'delete' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                    ) : null}
                    Sí, eliminar
                  </Button>
                </div>
              </section>
            ) : null}

            {actionError !== null ? (
              <p
                role="alert"
                className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
              >
                {actionError}
              </p>
            ) : null}

            {!isMovie ? (
              <section className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-zinc-100">Temporadas</h3>
                  <span className="text-[11px] text-zinc-500">
                    {item.seasons.length} en total
                  </span>
                </div>

                {item.seasons.length === 0 ? (
                  <p className="rounded-xl border border-line/10 bg-surface-900/60 px-3 py-4 text-center text-xs text-zinc-500">
                    Este título no tiene temporadas cargadas.
                  </p>
                ) : (
                  item.seasons.map((season) => (
                    <SeasonSection
                      key={season.number}
                      season={season}
                      item={item}
                      expanded={expandedSeasons.has(season.number)}
                      busy={busy !== null}
                      onToggleExpanded={() => toggleSeason(season.number)}
                      onToggleEpisode={(episode) => {
                        void run(`ep-${season.number}-${episode}`, () =>
                          onToggleEpisode(season.number, episode),
                        );
                      }}
                      onSetSeasonWatched={(watched) => {
                        void run(`season-${season.number}`, () =>
                          onSetSeasonWatched(season.number, watched),
                        );
                      }}
                    />
                  ))
                )}
              </section>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
