export const THEMES = ['dark', 'light', 'cozy'] as const;

export type Theme = (typeof THEMES)[number];

export const DEFAULT_THEME: Theme = 'dark';

export const THEME_STORAGE_KEY = 'serielog.theme';

export const THEME_LABELS: Record<Theme, string> = {
  dark: 'Oscuro',
  light: 'Claro',
  cozy: 'Cozy',
};

export function isTheme(value: unknown): value is Theme {
  return typeof value === 'string' && (THEMES as readonly string[]).includes(value);
}

export function nextTheme(theme: Theme): Theme {
  const index = THEMES.indexOf(theme);

  return THEMES[(index + 1) % THEMES.length] ?? DEFAULT_THEME;
}

function resolveStorage(storage?: Storage): Storage | null {
  if (storage !== undefined) {
    return storage;
  }

  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function loadTheme(storage?: Storage): Theme {
  const target = resolveStorage(storage);

  if (target === null) {
    return DEFAULT_THEME;
  }

  try {
    const stored = target.getItem(THEME_STORAGE_KEY);

    return isTheme(stored) ? stored : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

export function saveTheme(theme: Theme, storage?: Storage): void {
  const target = resolveStorage(storage);

  if (target === null) {
    return;
  }

  try {
    target.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // El almacenamiento puede estar deshabilitado; el tema sigue funcionando en memoria.
  }
}

export function applyTheme(
  theme: Theme,
  root: HTMLElement | null = typeof document === 'undefined' ? null : document.documentElement,
): void {
  if (root === null) {
    return;
  }

  root.dataset.theme = theme;
  root.style.colorScheme = theme === 'dark' ? 'dark' : 'light';
}
