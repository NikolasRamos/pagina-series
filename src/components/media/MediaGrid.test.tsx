import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { makeMediaItem } from '../../test/factories';
import { MediaGrid } from './MediaGrid';

const items = [
  makeMediaItem({ id: 'alpha', title: 'Alpha', position: 0 }),
  makeMediaItem({ id: 'beta', title: 'Beta', position: 1 }),
  makeMediaItem({ id: 'gamma', title: 'Gamma', position: 2 }),
];

function renderGrid(onReorder = vi.fn()) {
  render(
    <MediaGrid
      items={items}
      totalMediaCount={items.length}
      reorderEnabled
      onOpen={vi.fn()}
      onContextMenu={vi.fn()}
      onToggleFavorite={vi.fn()}
      onReorder={onReorder}
      onOpenSearch={vi.fn()}
      onClearFilters={vi.fn()}
    />,
  );

  return { onReorder };
}

function cardFor(title: string): HTMLElement {
  const card = screen.getByRole('button', { name: `Abrir ${title}` }).closest<HTMLElement>(
    '[data-media-id]',
  );

  if (card === null) {
    throw new Error(`No se encontró la tarjeta ${title}.`);
  }

  return card;
}

/** jsdom no implementa PointerEvent; usamos MouseEvent con el mismo nombre. */
function pointer(
  target: Element,
  type: 'pointerdown' | 'pointermove' | 'pointerup',
  init: MouseEventInit,
) {
  fireEvent(target, new MouseEvent(type, { bubbles: true, ...init }));
}

describe('MediaGrid · reordenar con pulsación larga', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    Reflect.deleteProperty(document, 'elementFromPoint');
  });

  it('permite arrastrar una tarjeta y confirma la nueva posición al soltar', () => {
    const { onReorder } = renderGrid();
    const grid = screen.getByLabelText('Títulos de la biblioteca');
    const alpha = cardFor('Alpha');
    const beta = cardFor('Beta');

    pointer(alpha, 'pointerdown', { button: 0, clientX: 10, clientY: 10 });

    act(() => {
      vi.advanceTimersByTime(400);
    });

    expect(alpha.className).toContain('opacity-75');

    Object.defineProperty(document, 'elementFromPoint', {
      configurable: true,
      value: () => beta,
    });
    vi.spyOn(beta, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      right: 160,
      top: 0,
      bottom: 200,
      width: 60,
      height: 200,
      x: 100,
      y: 0,
      toJSON: () => ({}),
    });

    pointer(grid, 'pointermove', { clientX: 150, clientY: 10 });
    pointer(grid, 'pointerup', { clientX: 150, clientY: 10 });

    expect(onReorder).toHaveBeenCalledWith('alpha', 'gamma');
  });

  it('no reordena si la pulsación es corta', () => {
    const { onReorder } = renderGrid();
    const grid = screen.getByLabelText('Títulos de la biblioteca');
    const alpha = cardFor('Alpha');

    pointer(alpha, 'pointerdown', { button: 0, clientX: 10, clientY: 10 });
    pointer(grid, 'pointerup', { clientX: 10, clientY: 10 });

    act(() => {
      vi.advanceTimersByTime(400);
    });

    expect(onReorder).not.toHaveBeenCalled();
  });

  it('no inicia el arrastre cuando el orden es automático', () => {
    const onReorder = vi.fn();

    render(
      <MediaGrid
        items={items}
        totalMediaCount={items.length}
        reorderEnabled={false}
        onOpen={vi.fn()}
        onContextMenu={vi.fn()}
        onToggleFavorite={vi.fn()}
        onReorder={onReorder}
        onOpenSearch={vi.fn()}
        onClearFilters={vi.fn()}
      />,
    );

    const grid = screen.getByLabelText('Títulos de la biblioteca');
    const alpha = cardFor('Alpha');

    pointer(alpha, 'pointerdown', { button: 0, clientX: 10, clientY: 10 });

    act(() => {
      vi.advanceTimersByTime(400);
    });

    pointer(grid, 'pointerup', { clientX: 10, clientY: 10 });

    expect(onReorder).not.toHaveBeenCalled();
  });
});
