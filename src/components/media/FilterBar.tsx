import { ArrowDownUp, Search, SlidersHorizontal, X } from 'lucide-react';

import { cn } from '../../lib/cn';
import type { LibraryFilters, SortOption, StatusFilter, TypeFilter } from '../../types';

interface FilterBarProps {
  filters: LibraryFilters;
  resultCount: number;
  totalCount: number;
  onChange: (filters: LibraryFilters) => void;
}

const TYPE_OPTIONS = [
  { value: 'all', label: 'Todos' },
  { value: 'anime', label: 'Animes' },
  { value: 'serie', label: 'Series' },
  { value: 'movie', label: 'Películas' },
] satisfies ReadonlyArray<{ value: TypeFilter; label: string }>;

const STATUS_OPTIONS = [
  { value: 'all', label: 'Todos los estados' },
  { value: 'watching', label: 'Viendo' },
  { value: 'completed', label: 'Completadas' },
  { value: 'pending', label: 'Pendientes' },
] satisfies ReadonlyArray<{ value: StatusFilter; label: string }>;

const SORT_OPTIONS = [
  { value: 'custom', label: 'Orden personalizado' },
  { value: 'title', label: 'Título (A-Z)' },
  { value: 'release', label: 'Año de estreno' },
  { value: 'added', label: 'Agregado a la carpeta' },
  { value: 'activity', label: 'Última actividad' },
] satisfies ReadonlyArray<{ value: SortOption; label: string }>;

export function FilterBar({ filters, resultCount, totalCount, onChange }: FilterBarProps) {
  const hasActiveFilters =
    filters.type !== 'all' ||
    filters.status !== 'all' ||
    filters.query.trim().length > 0 ||
    filters.sort !== 'custom';

  return (
    <div className="surface-panel mb-6 flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
            aria-hidden
          />
          <input
            type="search"
            aria-label="Buscar en mi lista"
            placeholder="Buscar en mi lista…"
            value={filters.query}
            onChange={(event) => onChange({ ...filters, query: event.target.value })}
            className="focus-ring w-full rounded-xl border border-white/10 bg-surface-900/80 py-2 pl-9 pr-9 text-sm text-zinc-100 placeholder:text-zinc-600 hover:border-white/20"
          />
          {filters.query.length > 0 ? (
            <button
              type="button"
              aria-label="Limpiar búsqueda"
              onClick={() => onChange({ ...filters, query: '' })}
              className="absolute right-2 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-zinc-500 hover:bg-white/10 hover:text-zinc-200"
            >
              <X className="h-3.5 w-3.5" aria-hidden />
            </button>
          ) : null}
        </div>

        <div
          role="group"
          aria-label="Filtrar por tipo"
          className="flex shrink-0 items-center gap-1 rounded-xl border border-white/10 bg-surface-900/60 p-1"
        >
          {TYPE_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-label={`Tipo: ${option.label}`}
              aria-pressed={filters.type === option.value}
              onClick={() => onChange({ ...filters, type: option.value })}
              className={cn(
                'rounded-lg px-2.5 py-1.5 text-xs font-semibold transition',
                filters.type === option.value
                  ? 'bg-brand-600 text-white shadow'
                  : 'text-zinc-400 hover:text-zinc-200',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <label className="sr-only" htmlFor="status-filter">
          Estado
        </label>
        <div className="relative">
          <SlidersHorizontal
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500"
            aria-hidden
          />
          <select
            id="status-filter"
            aria-label="Estado"
            value={filters.status}
            onChange={(event) =>
              onChange({ ...filters, status: event.target.value as StatusFilter })
            }
            className="focus-ring appearance-none rounded-xl border border-white/10 bg-surface-900/80 py-2 pl-8 pr-8 text-xs font-semibold text-zinc-200 hover:border-white/20"
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="relative">
          <ArrowDownUp
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500"
            aria-hidden
          />
          <select
            id="sort-filter"
            aria-label="Ordenar por"
            value={filters.sort}
            onChange={(event) =>
              onChange({ ...filters, sort: event.target.value as SortOption })
            }
            className="focus-ring appearance-none rounded-xl border border-white/10 bg-surface-900/80 py-2 pl-8 pr-8 text-xs font-semibold text-zinc-200 hover:border-white/20"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <span className="hidden whitespace-nowrap text-xs tabular-nums text-zinc-500 sm:inline">
          {resultCount} de {totalCount}
        </span>

        {hasActiveFilters ? (
          <button
            type="button"
            onClick={() => onChange({ type: 'all', status: 'all', query: '', sort: 'custom' })}
            className="focus-ring rounded-xl border border-white/10 px-2.5 py-2 text-xs font-semibold text-zinc-400 transition hover:text-zinc-100"
          >
            Limpiar
          </button>
        ) : null}
      </div>
    </div>
  );
}
