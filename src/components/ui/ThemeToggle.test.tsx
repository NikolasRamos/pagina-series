import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import { THEME_STORAGE_KEY } from '../../lib/theme';
import { ThemeToggle } from './ThemeToggle';

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
});

describe('ThemeToggle', () => {
  it('muestra el tema actual y rota al hacer click', async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);

    const button = screen.getByRole('button', { name: 'Cambiar tema. Tema actual: Oscuro' });
    expect(button).toHaveAttribute('title', expect.stringContaining('Tema Oscuro'));

    await user.click(button);

    expect(
      screen.getByRole('button', { name: 'Cambiar tema. Tema actual: Claro' }),
    ).toBeInTheDocument();
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });

  it('recuerda el tema guardado al montarse', async () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'cozy');
    const user = userEvent.setup();
    render(<ThemeToggle />);

    expect(
      screen.getByRole('button', { name: 'Cambiar tema. Tema actual: Cozy' }),
    ).toBeInTheDocument();
    expect(document.documentElement.dataset.theme).toBe('cozy');

    await user.click(screen.getByRole('button', { name: /Cambiar tema/ }));

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });
});
