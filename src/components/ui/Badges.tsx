import { cn } from '../../lib/cn';
import { SOURCE_LABELS, STATUS_LABELS, TYPE_LABELS } from '../../lib/labels';
import type { MediaSource, MediaStatus, MediaType } from '../../types';

const TYPE_STYLES: Record<MediaType, string> = {
  anime: 'border-fuchsia-400/30 bg-fuchsia-500/15 text-fuchsia-200',
  serie: 'border-sky-400/30 bg-sky-500/15 text-sky-200',
  movie: 'border-amber-400/30 bg-amber-500/15 text-amber-200',
};

const SOURCE_STYLES: Record<MediaSource, string> = {
  tmdb: 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200',
  anilist: 'border-blue-400/30 bg-blue-500/10 text-blue-200',
};

const STATUS_STYLES: Record<MediaStatus, string> = {
  pending: 'border-zinc-500/30 bg-zinc-500/10 text-zinc-300',
  watching: 'border-amber-400/30 bg-amber-500/10 text-amber-200',
  completed: 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200',
};

export function TypeBadge({ type, className }: { type: MediaType; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
        TYPE_STYLES[type],
        className,
      )}
    >
      {TYPE_LABELS[type]}
    </span>
  );
}

export function SourceBadge({ source, className }: { source: MediaSource; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold',
        SOURCE_STYLES[source],
        className,
      )}
    >
      {SOURCE_LABELS[source]}
    </span>
  );
}

export function StatusBadge({ status, className }: { status: MediaStatus; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold',
        STATUS_STYLES[status],
        className,
      )}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}
