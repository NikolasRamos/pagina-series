import { Check, RotateCcw, Star, Trash2 } from 'lucide-react';
import { useEffect, useRef } from 'react';

import { isMediaComplete } from '../../lib/progress';
import type { MediaItem } from '../../types';

interface MediaContextMenuProps {
  item: MediaItem;
  position: { x: number; y: number };
  onClose: () => void;
  onToggleWatched: (item: MediaItem) => void;
  onToggleFavorite: (item: MediaItem) => void;
  onDelete: (item: MediaItem) => void;
}

const MENU_WIDTH = 220;
const MENU_HEIGHT = 190;

export function MediaContextMenu({
  item,
  position,
  onClose,
  onToggleWatched,
  onToggleFavorite,
  onDelete,
}: MediaContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const complete = isMediaComplete(item);
  const left =
    typeof window === 'undefined'
      ? position.x
      : Math.max(8, Math.min(position.x, window.innerWidth - MENU_WIDTH - 8));
  const top =
    typeof window === 'undefined'
      ? position.y
      : Math.max(8, Math.min(position.y, window.innerHeight - MENU_HEIGHT - 8));

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (menuRef.current !== null && event.target instanceof Node) {
        if (!menuRef.current.contains(event.target)) {
          onClose();
        }
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', onClose);
    window.addEventListener('scroll', onClose, true);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', onClose);
      window.removeEventListener('scroll', onClose, true);
    };
  }, [onClose]);

  function run(action: () => void) {
    onClose();
    action();
  }

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label={`Acciones para ${item.title}`}
      style={{ left, top }}
      className="fixed z-[60] w-[220px] overflow-hidden rounded-xl border border-line/10 bg-surface-850/95 p-1.5 shadow-2xl backdrop-blur-xl animate-fade-in"
    >
      <button
        type="button"
        role="menuitem"
        onClick={() => run(() => onToggleWatched(item))}
        className="focus-ring flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-zinc-200 transition hover:bg-overlay/[0.07] hover:text-zinc-100"
      >
        {complete ? (
          <RotateCcw className="h-4 w-4 text-zinc-500" aria-hidden />
        ) : (
          <Check className="h-4 w-4 text-emerald-300" aria-hidden />
        )}
        {complete ? 'Marcar como no vista' : 'Marcar como vista'}
      </button>

      <button
        type="button"
        role="menuitem"
        onClick={() => run(() => onToggleFavorite(item))}
        className="focus-ring flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-zinc-200 transition hover:bg-overlay/[0.07] hover:text-zinc-100"
      >
        <Star
          className={
            item.isFavorite
              ? 'h-4 w-4 fill-amber-300 text-amber-300'
              : 'h-4 w-4 text-zinc-500'
          }
          aria-hidden
        />
        {item.isFavorite ? 'Quitar de favoritos' : 'Agregar a favoritos'}
      </button>

      <div className="my-1 border-t border-line/[0.07]" role="presentation" />

      <button
        type="button"
        role="menuitem"
        onClick={() => run(() => onDelete(item))}
        className="focus-ring flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-rose-200 transition hover:bg-rose-500/15 hover:text-rose-100"
      >
        <Trash2 className="h-4 w-4" aria-hidden />
        Eliminar de mi lista
      </button>
    </div>
  );
}
