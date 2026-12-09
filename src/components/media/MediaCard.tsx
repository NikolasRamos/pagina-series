import { Clapperboard, Play, Star } from 'lucide-react';
import type { MouseEvent } from 'react';

import { cn } from '../../lib/cn';
import { getMediaProgress, getMediaStatus } from '../../lib/progress';
import type { MediaItem } from '../../types';
import { SourceBadge, StatusBadge, TypeBadge } from '../ui/Badges';
import { ProgressBar } from '../ui/ProgressBar';

interface MediaCardProps {
  item: MediaItem;
  dragging?: boolean;
  onOpen: (item: MediaItem) => void;
  onContextMenu: (item: MediaItem, position: { x: number; y: number }) => void;
  onToggleFavorite: (item: MediaItem) => void;
}

export function MediaCard({
  item,
  dragging = false,
  onOpen,
  onContextMenu,
  onToggleFavorite,
}: MediaCardProps) {
  const progress = getMediaProgress(item);
  const status = getMediaStatus(item);
  const isMovie = item.type === 'movie';

  function handleContextMenu(event: MouseEvent<HTMLElement>) {
    event.preventDefault();
    onContextMenu(item, { x: event.clientX, y: event.clientY });
  }

  return (
    <article
      data-media-id={item.id}
      onContextMenu={handleContextMenu}
      className={cn(
        'group relative w-full animate-fade-up transition',
        dragging && 'pointer-events-none z-10 scale-[1.02] opacity-75',
      )}
    >
      <button
        type="button"
        onClick={() => onOpen(item)}
        aria-label={`Abrir ${item.title}`}
        className="block w-full text-left"
      >
        <div className="poster-scope relative aspect-[2/3] overflow-hidden rounded-2xl border border-line/10 bg-surface-800 shadow-card transition duration-300 group-hover:-translate-y-1 group-hover:border-brand-500/40 group-hover:shadow-glow">
          {item.posterUrl !== null ? (
            <img
              src={item.posterUrl}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="grid h-full w-full place-items-center bg-gradient-to-br from-surface-700 via-surface-800 to-surface-900">
              <Clapperboard className="h-10 w-10 text-zinc-600" aria-hidden />
            </div>
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent opacity-90" />

          <div className="absolute right-2.5 top-2.5 flex flex-wrap justify-end gap-1">
            <TypeBadge type={item.type} />
            <SourceBadge source={item.source} />
          </div>

          <div className="absolute inset-0 grid place-items-center opacity-0 transition duration-300 group-hover:opacity-100">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-white/15 backdrop-blur-md ring-1 ring-white/30">
              <Play className="h-5 w-5 fill-white text-white" aria-hidden />
            </span>
          </div>

          <div className="absolute inset-x-0 bottom-0 space-y-2 p-3">
            <div className="flex items-center justify-between gap-2">
              <StatusBadge status={status} />
              <span className="text-[11px] font-semibold tabular-nums text-zinc-200">
                {isMovie ? (progress.watched > 0 ? 'Vista' : 'No vista') : `${progress.watched}/${progress.total}`}
              </span>
            </div>
            <ProgressBar watched={progress.watched} total={progress.total} />
          </div>
        </div>

        <div className="mt-2.5 px-0.5">
          <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-zinc-100 transition group-hover:text-brand-300">
            {item.title}
          </h3>
          <p className="mt-1 text-xs text-zinc-500">
            {item.year ?? 'Sin año'} · {progress.percentage}%
          </p>
        </div>
      </button>

      <button
        type="button"
        aria-label={
          item.isFavorite
            ? `Quitar ${item.title} de favoritos`
            : `Agregar ${item.title} a favoritos`
        }
        aria-pressed={item.isFavorite}
        title={item.isFavorite ? 'Quitar de favoritos' : 'Agregar a favoritos'}
        onClick={(event) => {
          event.stopPropagation();
          onToggleFavorite(item);
        }}
        className={cn(
          'poster-scope focus-ring absolute left-2 top-2 z-10 grid h-9 w-9 place-items-center rounded-full border shadow-lg backdrop-blur-md transition duration-200',
          item.isFavorite
            ? 'border-amber-300/50 bg-amber-400/20 text-amber-200 opacity-100 hover:bg-amber-400/30'
            : 'border-white/15 bg-black/50 text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-black/70',
        )}
      >
        <Star
          className={cn('h-4 w-4', item.isFavorite && 'fill-amber-300 text-amber-300')}
          aria-hidden
        />
      </button>
    </article>
  );
}
