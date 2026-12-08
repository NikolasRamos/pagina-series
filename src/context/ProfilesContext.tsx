import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import type { ProfileService } from '../services/profiles';
import type { Profile } from '../types';

export type ProfilesStatus = 'loading' | 'ready';

export interface ProfilesContextValue {
  status: ProfilesStatus;
  profiles: Profile[];
  activeProfile: Profile | null;
  loadError: string | null;
  reload: () => Promise<void>;
  createProfile: (name: string) => Promise<Profile>;
  selectProfile: (profileId: string) => Promise<void>;
  renameProfile: (profileId: string, name: string) => Promise<Profile>;
  deleteProfile: (profileId: string) => Promise<void>;
}

const ProfilesContext = createContext<ProfilesContextValue | null>(null);

interface ProfilesProviderProps {
  service: ProfileService;
  children: ReactNode;
}

export function ProfilesProvider({ service, children }: ProfilesProviderProps) {
  const [status, setStatus] = useState<ProfilesStatus>('loading');
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [activeProfile, setActiveProfile] = useState<Profile | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setStatus('loading');
    setLoadError(null);

    try {
      const [nextProfiles, nextActive] = await Promise.all([
        service.listProfiles(),
        service.getActiveProfile(),
      ]);

      setProfiles(nextProfiles);
      setActiveProfile(nextActive);
    } catch {
      setLoadError('No pudimos cargar los perfiles.');
    } finally {
      setStatus('ready');
    }
  }, [service]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const createProfile = useCallback(
    async (name: string) => {
      const profile = await service.createProfile({ name });
      setProfiles((current) => [...current, profile]);
      setActiveProfile(profile);
      return profile;
    },
    [service],
  );

  const selectProfile = useCallback(
    async (profileId: string) => {
      const profile = await service.setActiveProfile(profileId);
      setActiveProfile(profile);
    },
    [service],
  );

  const renameProfile = useCallback(
    async (profileId: string, name: string) => {
      const profile = await service.renameProfile(profileId, name);
      setProfiles((current) => current.map((item) => (item.id === profile.id ? profile : item)));
      setActiveProfile((current) => (current?.id === profile.id ? profile : current));
      return profile;
    },
    [service],
  );

  const deleteProfile = useCallback(
    async (profileId: string) => {
      await service.deleteProfile(profileId);
      await reload();
    },
    [service, reload],
  );

  const value = useMemo<ProfilesContextValue>(
    () => ({
      status,
      profiles,
      activeProfile,
      loadError,
      reload,
      createProfile,
      selectProfile,
      renameProfile,
      deleteProfile,
    }),
    [
      status,
      profiles,
      activeProfile,
      loadError,
      reload,
      createProfile,
      selectProfile,
      renameProfile,
      deleteProfile,
    ],
  );

  return <ProfilesContext.Provider value={value}>{children}</ProfilesContext.Provider>;
}

export function useProfiles(): ProfilesContextValue {
  const context = useContext(ProfilesContext);

  if (context === null) {
    throw new Error('useProfiles debe usarse dentro de <ProfilesProvider>.');
  }

  return context;
}
