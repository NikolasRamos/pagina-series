import { useCallback, useEffect, useState } from 'react';

import { applyTheme, loadTheme, nextTheme, saveTheme, type Theme } from '../lib/theme';

interface UseThemeResult {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  cycleTheme: () => void;
}

export function useTheme(): UseThemeResult {
  const [theme, setThemeState] = useState<Theme>(() => loadTheme());

  useEffect(() => {
    applyTheme(theme);
    saveTheme(theme);
  }, [theme]);

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
  }, []);

  const cycleTheme = useCallback(() => {
    setThemeState((current) => nextTheme(current));
  }, []);

  return { theme, setTheme, cycleTheme };
}
