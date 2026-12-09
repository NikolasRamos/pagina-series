import { Coffee, Moon, Sun } from 'lucide-react';

import { useTheme } from '../../hooks/useTheme';
import { cn } from '../../lib/cn';
import { nextTheme, THEME_LABELS, type Theme } from '../../lib/theme';

const THEME_ICONS: Record<Theme, typeof Moon> = {
  dark: Moon,
  light: Sun,
  cozy: Coffee,
};

interface ThemeToggleProps {
  className?: string;
}

/** Botón que rota entre los temas disponibles: oscuro, claro y cozy. */
export function ThemeToggle({ className }: ThemeToggleProps) {
  const { theme, cycleTheme } = useTheme();
  const Icon = THEME_ICONS[theme];
  const upcoming = THEME_LABELS[nextTheme(theme)];

  return (
    <button
      type="button"
      onClick={cycleTheme}
      aria-label={`Cambiar tema. Tema actual: ${THEME_LABELS[theme]}`}
      title={`Tema ${THEME_LABELS[theme]} · click para cambiar a ${upcoming}`}
      className={cn(
        'focus-ring flex h-9 items-center gap-2 rounded-xl border border-line/10 bg-overlay/[0.03] px-2.5 text-zinc-400 transition hover:border-line/20 hover:bg-overlay/[0.06] hover:text-zinc-100',
        className,
      )}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden />
      <span className="hidden text-xs font-semibold lg:inline">{THEME_LABELS[theme]}</span>
      <span role="status" className="sr-only">
        {`Tema ${THEME_LABELS[theme]}`}
      </span>
    </button>
  );
}
