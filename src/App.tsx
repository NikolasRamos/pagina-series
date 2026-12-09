import { RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Dashboard } from './components/layout/Dashboard';
import { ProfileGate } from './components/profiles/ProfileGate';
import { ProfilesDialog } from './components/profiles/ProfilesDialog';
import { Button } from './components/ui/Button';
import { SplashScreen } from './components/ui/Feedback';
import { LibraryProvider } from './context/LibraryContext';
import { ProfilesProvider, useProfiles } from './context/ProfilesContext';
import type { AppServices } from './services';

interface AppProps {
  services: AppServices;
}

function ProfileApp({ services }: AppProps) {
  const {
    status,
    profiles,
    activeProfile,
    loadError,
    reload,
    createProfile,
    selectProfile,
    renameProfile,
    deleteProfile,
  } = useProfiles();
  const [profilesOpen, setProfilesOpen] = useState(false);
  const [dataRevision, setDataRevision] = useState(0);

  useEffect(() => {
    if (activeProfile === null) {
      setProfilesOpen(false);
    }
  }, [activeProfile]);

  if (status === 'loading') {
    return <SplashScreen />;
  }

  if (loadError !== null) {
    return (
      <div className="grid min-h-screen place-items-center bg-surface-950 px-4">
        <div className="surface-panel max-w-md space-y-4 p-6 text-center">
          <h1 className="text-lg font-semibold text-zinc-100">No pudimos abrir tu biblioteca</h1>
          <p role="alert" className="text-sm text-rose-200">
            {loadError}
          </p>
          <Button
            variant="secondary"
            onClick={() => {
              void reload();
            }}
          >
            <RefreshCw className="h-4 w-4" aria-hidden />
            Reintentar
          </Button>
        </div>
      </div>
    );
  }

  if (activeProfile === null) {
    return <ProfileGate profiles={profiles} onCreate={createProfile} onSelect={selectProfile} />;
  }

  return (
    <>
      <LibraryProvider
        key={`${activeProfile.id}:${dataRevision}`}
        userId={activeProfile.id}
        repository={services.media}
      >
        <Dashboard
          profile={activeProfile}
          searchService={services.search}
          onOpenProfiles={() => setProfilesOpen(true)}
        />
      </LibraryProvider>

      <ProfilesDialog
        open={profilesOpen}
        onClose={() => setProfilesOpen(false)}
        profiles={profiles}
        activeProfileId={activeProfile.id}
        backup={services.backup}
        onCreate={createProfile}
        onSelect={async (profileId) => {
          await selectProfile(profileId);
          setDataRevision((current) => current + 1);
        }}
        onRename={renameProfile}
        onDelete={deleteProfile}
        onImported={async () => {
          await reload();
          setDataRevision((current) => current + 1);
        }}
      />
    </>
  );
}

export default function App({ services }: AppProps) {
  return (
    <ProfilesProvider service={services.profiles}>
      <ProfileApp services={services} />
    </ProfilesProvider>
  );
}
