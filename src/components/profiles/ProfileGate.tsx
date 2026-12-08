import { Plus, Tv, UserRound, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';

import type { Profile } from '../../types';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Feedback';

interface ProfileGateProps {
  profiles: Profile[];
  onCreate: (name: string) => Promise<unknown>;
  onSelect: (profileId: string) => Promise<unknown>;
}

export function ProfileGate({ profiles, onCreate, onSelect }: ProfileGateProps) {
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [selectingId, setSelectingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const hasProfiles = profiles.length > 0;

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreating(true);
    setError(null);

    try {
      await onCreate(name);
      setName('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No pudimos crear el perfil.');
    } finally {
      setCreating(false);
    }
  }

  async function handleSelect(profileId: string) {
    setSelectingId(profileId);
    setError(null);

    try {
      await onSelect(profileId);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No pudimos entrar a ese perfil.');
    } finally {
      setSelectingId(null);
    }
  }

  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-surface-950 px-4 py-10">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_at_top,rgba(139,92,246,0.18),transparent_65%)]"
      />

      <div className="relative w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-indigo-600 shadow-glow">
            <Tv className="h-7 w-7 text-white" aria-hidden />
          </span>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-white">
            {hasProfiles ? 'Elegí tu perfil' : 'Creá tu perfil'}
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            {hasProfiles
              ? 'Todo se guarda en este dispositivo. Podés cambiar de perfil cuando quieras.'
              : 'Sólo necesitás un nombre. Sin cuentas, sin contraseñas, sin internet.'}
          </p>
        </div>

        {hasProfiles ? (
          <ul className="mb-4 space-y-2" aria-label="Perfiles disponibles">
            {profiles.map((profile) => (
              <li key={profile.id}>
                <button
                  type="button"
                  aria-label={`Entrar como ${profile.name}`}
                  disabled={selectingId !== null}
                  onClick={() => {
                    void handleSelect(profile.id);
                  }}
                  className="focus-ring flex w-full items-center gap-3 rounded-2xl border border-white/10 bg-surface-850 px-4 py-3 text-left transition hover:border-brand-500/40 hover:bg-white/[0.05] disabled:opacity-60"
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-500/20 text-sm font-bold text-brand-200">
                    {profile.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-zinc-100">
                      {profile.name}
                    </span>
                    <span className="block text-[11px] text-zinc-500">Perfil local</span>
                  </span>
                  {selectingId === profile.id ? (
                    <Spinner />
                  ) : (
                    <UserRound className="h-4 w-4 text-zinc-500" aria-hidden />
                  )}
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        <form
          onSubmit={(event) => {
            void handleCreate(event);
          }}
          className="surface-panel space-y-3 p-4"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-zinc-200">
            <Users className="h-4 w-4 text-brand-300" aria-hidden />
            {hasProfiles ? 'Crear otro perfil' : 'Nombre del perfil'}
          </div>
          <label className="block text-xs font-medium text-zinc-400" htmlFor="profile-name">
            Nombre del perfil
          </label>
          <input
            id="profile-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={40}
            autoComplete="off"
            placeholder="Ej. Nikolas"
            className="focus-ring w-full rounded-xl border border-white/10 bg-surface-900/80 px-3 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600"
          />
          {error !== null ? (
            <p role="alert" className="text-xs font-medium text-rose-300">
              {error}
            </p>
          ) : null}
          <Button type="submit" disabled={creating} className="w-full">
            {creating ? <Spinner /> : <Plus className="h-4 w-4" aria-hidden />}
            Crear perfil
          </Button>
        </form>
      </div>
    </div>
  );
}
