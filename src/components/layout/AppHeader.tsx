import { Plus, Tv, Users } from 'lucide-react';

import type { Profile } from '../../types';
import { Button } from '../ui/Button';
import { ThemeToggle } from '../ui/ThemeToggle';

interface AppHeaderProps {
  profile: Profile;
  onOpenProfiles: () => void;
  onOpenSearch: () => void;
}

export function AppHeader({ profile, onOpenProfiles, onOpenSearch }: AppHeaderProps) {
  const initial = profile.name.slice(0, 1).toUpperCase();

  return (
    <header className="sticky top-0 z-30 border-b border-line/[0.06] bg-surface-900/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1500px] items-center justify-between gap-3 px-4 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-indigo-600 shadow-glow">
            <Tv className="h-5 w-5 text-white" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="truncate text-base font-semibold tracking-tight text-zinc-100">SerieLog</p>
            <p className="hidden text-[11px] text-zinc-500 sm:block">
              Series, animes y películas en un solo lugar
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <Button onClick={onOpenSearch} className="px-3 sm:px-4" aria-label="Agregar título">
            <Plus className="h-4 w-4" aria-hidden />
            <span className="hidden sm:inline">Agregar título</span>
          </Button>

          <ThemeToggle className="shrink-0" />

          <button
            type="button"
            onClick={onOpenProfiles}
            aria-label={`Perfiles, activo: ${profile.name}`}
            className="focus-ring flex min-w-0 items-center gap-2 rounded-xl border border-line/10 bg-overlay/[0.03] py-1.5 pl-1.5 pr-3 transition hover:border-line/20 hover:bg-overlay/[0.06]"
          >
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-brand-500/20 text-xs font-bold text-brand-200">
              {initial}
            </span>
            <span className="hidden min-w-0 sm:block">
              <span className="block max-w-[140px] truncate text-xs font-semibold text-zinc-200">
                {profile.name}
              </span>
              <span className="block text-[10px] text-zinc-500">Perfil local</span>
            </span>
            <Users className="h-4 w-4 shrink-0 text-zinc-500" aria-hidden />
          </button>
        </div>
      </div>
    </header>
  );
}
