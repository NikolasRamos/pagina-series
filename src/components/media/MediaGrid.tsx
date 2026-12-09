import { Clapperboard, Search, SlidersHorizontal } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';

import { cn } from '../../lib/cn';
import type { MediaItem } from '../../types';
import { Button } from '../ui/Button';
import { MediaCard } from './MediaCard';

interface MediaGridProps {
  items: MediaItem[];
  totalMediaCount: number;
  reorderEnabled: boolean;
  onOpen: (item: MediaItem) => void;
  onContextMenu: (item: MediaItem, position: { x: number; y: number }) => void;
  onToggleFavorite: (item: MediaItem) => void;
  onReorder: (mediaId: string, beforeMediaId: string | null) => void;
  onOpenSearch: () => void;
  onClearFilters: () => void;
}

const LONG_PRESS_MS = 350;
const MOVE_CANCEL_PX = 10;

function moveCard(
  order: string[],
  draggedId: string,
  targetId: string,
  insertAfter: boolean,
): string[] {
  const withoutDragged = order.filter((id) => id !== draggedId);
  const targetIndex = withoutDragged.indexOf(targetId);

  if (targetIndex === -1) {
    return order;
  }

  const next = [...withoutDragged];
  next.splice(targetIndex + (insertAfter ? 1 : 0), 0, draggedId);
  return next;
}

export function MediaGrid({
  items,
  totalMediaCount,
  reorderEnabled,
  onOpen,
  onContextMenu,
  onToggleFavorite,
  onReorder,
  onOpenSearch,
  onClearFilters,
}: MediaGridProps) {
  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const [order, setOrder] = useState<string[]>(() => items.map((item) => item.id));
  const orderRef = useRef(order);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const draggingRef = useRef<string | null>(null);
  const pointerStart = useRef<{ id: string; x: number; y: number } | null>(null);
  const pressTimer = useRef<number | null>(null);
  const captureTarget = useRef<{ element: HTMLElement; pointerId: number } | null>(null);
  const suppressClick = useRef(false);

  useEffect(() => {
    if (draggingId !== null) {
      return;
    }

    const ids = items.map((item) => item.id);
    orderRef.current = ids;
    setOrder(ids);
  }, [items, draggingId]);

  const orderedItems = order
    .map((id) => itemById.get(id))
    .filter((item): item is MediaItem => item !== undefined);
  const leftover = items.filter((item) => !order.includes(item.id));
  const visibleItems = [...orderedItems, ...leftover];

  function clearPressTimer() {
    if (pressTimer.current !== null) {
      window.clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  }

  function resetPress() {
    clearPressTimer();
    pointerStart.current = null;
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!reorderEnabled || event.button !== 0) {
      return;
    }

    const element = event.target instanceof Element ? event.target : null;
    const card = element?.closest<HTMLElement>('[data-media-id]');
    const id = card?.dataset['mediaId'];

    if (id === undefined) {
      return;
    }

    resetPress();
    pointerStart.current = { id, x: event.clientX, y: event.clientY };

    const captureElement = event.currentTarget;
    const pointerId = event.pointerId;
    captureTarget.current = { element: captureElement, pointerId };

    pressTimer.current = window.setTimeout(() => {
      draggingRef.current = id;
      setDraggingId(id);

      if (typeof captureElement.setPointerCapture === 'function') {
        try {
          captureElement.setPointerCapture(pointerId);
        } catch {
          // Algunos entornos no permiten capturar el puntero; seguimos igual.
        }
      }
    }, LONG_PRESS_MS);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const start = pointerStart.current;

    if (start === null) {
      return;
    }

    if (draggingRef.current === null) {
      const distance = Math.hypot(event.clientX - start.x, event.clientY - start.y);

      if (distance > MOVE_CANCEL_PX) {
        resetPress();
      }

      return;
    }

    event.preventDefault();

    const element = document.elementFromPoint(event.clientX, event.clientY);
    const card = element?.closest<HTMLElement>('[data-media-id]');
    const targetId = card?.dataset['mediaId'];

    if (targetId === undefined || targetId === draggingRef.current) {
      return;
    }

    const rect = card?.getBoundingClientRect();

    if (rect === undefined) {
      return;
    }

    const insertAfter = event.clientX > rect.left + rect.width / 2;

    setOrder((current) => {
      const next = moveCard(current, draggingRef.current ?? '', targetId, insertAfter);
      orderRef.current = next;
      return next;
    });
  }

  function finishPress() {
    clearPressTimer();
    pointerStart.current = null;

    const captured = captureTarget.current;
    captureTarget.current = null;

    if (captured !== null && typeof captured.element.releasePointerCapture === 'function') {
      try {
        captured.element.releasePointerCapture(captured.pointerId);
      } catch {
        // La captura pudo haberse liberado sola.
      }
    }

    const draggedId = draggingRef.current;

    if (draggedId === null) {
      return;
    }

    draggingRef.current = null;
    setDraggingId(null);
    suppressClick.current = true;

    const currentOrder = orderRef.current;
    const index = currentOrder.indexOf(draggedId);
    const beforeMediaId = index === -1 ? null : (currentOrder[index + 1] ?? null);
    onReorder(draggedId, beforeMediaId);
  }

  function handleClick(item: MediaItem) {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }

    onOpen(item);
  }

  if (items.length === 0) {
    const isEmptyLibrary = totalMediaCount === 0;

    return (
      <div className="surface-panel flex min-h-[320px] flex-col items-center justify-center gap-4 px-6 py-16 text-center animate-fade-in">
        <span className="grid h-16 w-16 place-items-center rounded-2xl border border-line/10 bg-overlay/[0.03]">
          {isEmptyLibrary ? (
            <Clapperboard className="h-7 w-7 text-brand-300" aria-hidden />
          ) : (
            <SlidersHorizontal className="h-7 w-7 text-zinc-500" aria-hidden />
          )}
        </span>
        <div className="max-w-sm space-y-1.5">
          <h2 className="text-lg font-semibold text-zinc-100">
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
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishPress}
      onPointerCancel={finishPress}
      className={cn(
        'grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5',
        draggingId !== null && 'select-none',
      )}
    >
      {visibleItems.map((item) => (
        <MediaCard
          key={item.id}
          item={item}
          dragging={draggingId === item.id}
          onOpen={handleClick}
          onContextMenu={onContextMenu}
          onToggleFavorite={onToggleFavorite}
        />
      ))}
    </div>
  );
}
