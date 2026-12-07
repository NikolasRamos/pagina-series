import { Clapperboard, Search, SlidersHorizontal } from 'lucide-react';

import type { MediaItem } from '../../types';
import { Button } from '../ui/Button';
import { MediaCard } from './MediaCard';

interface MediaGridProps {
  items: MediaItem[];
  totalMediaCount: number;
  onOpen: (item: MediaItem) => void;
  onOpenSearch: () => void;
  onClearFilters: () => void;
}

export function MediaGrid({
  items,
  totalMediaCount,
  onOpen,
  onOpenSearch,
  onClearFilters,
}: MediaGridProps) {
  if (items.length === 0) {
    const isEmptyLibrary = totalMediaCount === 0;

    return (
      <div className="surface-panel flex min-h-[320px] flex-col items-center justify-center gap-4 px-6 py-16 text-center animate-fade-in">
        <span className="grid h-16 w-16 place-items-center rounded-2xl border border-white/10 bg-white/[0.03]">
          {isEmptyLibrary ? (
            <Clapperboard className="h-7 w-7 text-brand-300" aria-hidden />
          ) : (
            <SlidersHorizontal className="h-7 w-7 text-zinc-500" aria-hidden />
          )}
        </span>
        <div className="max-w-sm space-y-1.5">
          <h2 className="text-lg font-semibold text-white">
            {isEmptyLibrary ? 'Tu lista está vacía' : 'Nada por acá'}
          </h2>
          <p className="text-sm leading-relaxed text-zinc-400">
            {isEmptyLibrary
              ? 'Buscá una serie o un anime y empezá a tildar capítulos. Podés organizarlos en carpetas.'
              : 'No hay títulos que coincidan con los filtros de esta vista. Probá limpiarlos o mirar otra carpeta.'}
          </p>
        </div>
        {isEmptyLibrary ? (
          <Button onClick={onOpenSearch}>
            <Search className="h-4 w-4" aria-hidden />
            Buscar y agregar
          </Button>
        ) : (
          <Button variant="secondary" onClick={onClearFilters}>
            Limpiar filtros
          </Button>
        )}
      </div>
    );
  }

  return (
    <div
      aria-label="Títulos de la biblioteca"
      className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
    >
      {items.map((item) => (
        <MediaCard key={item.id} item={item} onOpen={onOpen} />
      ))}
    </div>
  );
}
