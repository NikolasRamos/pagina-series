import { afterEach, describe, expect, it } from 'vitest';

import {
  applyTheme,
  DEFAULT_THEME,
  isTheme,
  loadTheme,
  nextTheme,
  saveTheme,
  THEME_STORAGE_KEY,
} from './theme';

function memoryStorage(initial: Record<string, string> = {}): Storage {
  const values = new Map<string, string>(Object.entries(initial));

  return {
    get length() {
      return values.size;
    },
    clear() {
      values.clear();
    },
    getItem(key) {
      return values.get(key) ?? null;
    },
    key(index) {
      return [...values.keys()][index] ?? null;
    },
    removeItem(key) {
      values.delete(key);
    },
    setItem(key, value) {
      values.set(key, value);
    },
  };
}

afterEach(() => {
  document.documentElement.removeAttribute('data-theme');
  document.documentElement.style.removeProperty('color-scheme');
});

describe('theme', () => {
  it('reconoce solo los temas válidos', () => {
    expect(isTheme('dark')).toBe(true);
    expect(isTheme('light')).toBe(true);
    expect(isTheme('cozy')).toBe(true);
    expect(isTheme('neon')).toBe(false);
    expect(isTheme(null)).toBe(false);
    expect(isTheme(undefined)).toBe(false);
  });

  it('rota oscuro → claro → cozy → oscuro', () => {
    expect(nextTheme('dark')).toBe('light');
    expect(nextTheme('light')).toBe('cozy');
    expect(nextTheme('cozy')).toBe('dark');
  });

  it('carga el tema guardado y cae al oscuro ante valores inválidos', () => {
    expect(loadTheme(memoryStorage({ [THEME_STORAGE_KEY]: 'cozy' }))).toBe('cozy');
    expect(loadTheme(memoryStorage({ [THEME_STORAGE_KEY]: 'neon' }))).toBe(DEFAULT_THEME);
    expect(loadTheme(memoryStorage())).toBe(DEFAULT_THEME);
  });

  it('tolera un almacenamiento que falla', () => {
    const broken: Storage = {
      length: 0,
      clear: () => undefined,
      getItem: () => {
        throw new Error('sin storage');
      },
      key: () => null,
      removeItem: () => undefined,
      setItem: () => {
        throw new Error('sin storage');
      },
    };

    expect(loadTheme(broken)).toBe(DEFAULT_THEME);
    expect(() => saveTheme('light', broken)).not.toThrow();
  });

  it('guarda el tema elegido', () => {
    const storage = memoryStorage();

    saveTheme('light', storage);

    expect(storage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });

  it('aplica el tema al documento', () => {
    applyTheme('cozy');
    expect(document.documentElement.dataset.theme).toBe('cozy');
    expect(document.documentElement.style.colorScheme).toBe('light');

    applyTheme('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
  });
});
