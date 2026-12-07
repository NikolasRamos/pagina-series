import { AuthScreen } from './components/auth/AuthScreen';
import { Dashboard } from './components/layout/Dashboard';
import { SplashScreen } from './components/ui/Feedback';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LibraryProvider } from './context/LibraryContext';
import {
  authService as defaultAuthService,
  mediaRepository as defaultMediaRepository,
  searchService as defaultSearchService,
} from './services';
import type { AuthService } from './services/auth';
import type { MediaRepository } from './services/media';
import type { MediaSearchService } from './services/search';

interface AppProps {
  authService?: AuthService;
  mediaRepository?: MediaRepository;
  searchService?: MediaSearchService;
}

function AuthenticatedApp({
  mediaRepository,
  searchService,
}: {
  mediaRepository: MediaRepository;
  searchService: MediaSearchService;
}) {
  const { status, session, logout } = useAuth();

  if (status === 'loading') {
    return <SplashScreen />;
  }

  if (session === null) {
    return <AuthScreen />;
  }

  return (
    <LibraryProvider userId={session.user.id} repository={mediaRepository}>
      <Dashboard user={session.user} searchService={searchService} onLogout={logout} />
    </LibraryProvider>
  );
}

export default function App({
  authService = defaultAuthService,
  mediaRepository = defaultMediaRepository,
  searchService = defaultSearchService,
}: AppProps = {}) {
  return (
    <AuthProvider authService={authService}>
      <AuthenticatedApp mediaRepository={mediaRepository} searchService={searchService} />
    </AuthProvider>
  );
}
