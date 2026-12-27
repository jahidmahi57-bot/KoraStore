import { ErrorBoundary } from './components/ErrorBoundary';
import { AppProvider, useApp } from './components/AppContext';
import { MarketplaceShell } from './components/marketplace/LayoutShell';
import {
  SplashScreen,
  OnboardingScreen,
  RegisterScreen,
  LoginScreen,
} from './components/marketplace/EntryAndAuthScreens';
import {
  HomeScreen,
  SearchScreen,
  CategoriesScreen,
  PopularAppsScreen,
  TrendingAppsScreen,
  RecentAppsScreen,
} from './components/marketplace/BrowseScreens';
import {
  AppDetailsScreen,
  ScreenshotsGalleryScreen,
  RatingsScreen,
  ReviewsScreen,
} from './components/marketplace/AppDetailScreens';
import {
  FavoritesScreen,
  ProfileScreen,
  NotificationsScreen,
  HelpSupportScreen,
  SettingsScreen,
} from './components/marketplace/AccountScreens';
import {
  DownloadsScreen,
  LegalPoliciesScreen,
} from './components/marketplace/DownloadsAndLegalScreens';
import {
  SubmitAppScreen,
  MyAppsScreen,
} from './components/marketplace/DeveloperPortalScreens';
import { AdminDashboard } from './components/admin/AdminDashboard';

function KoraStoreRouter() {
  const { mode, screen } = useApp();

  if (mode === 'admin') {
    return (
      <div className="kora-screen-enter">
        <AdminDashboard />
      </div>
    );
  }

  if (screen === 'splash') {
    return <SplashScreen />;
  }

  if (screen === 'onboarding') {
    return (
      <div className="kora-screen-enter">
        <OnboardingScreen />
      </div>
    );
  }

  let content;
  switch (screen) {
    case 'register':
      content = <RegisterScreen />;
      break;
    case 'login':
      content = <LoginScreen />;
      break;
    case 'home':
      content = <HomeScreen />;
      break;
    case 'search':
      content = <SearchScreen />;
      break;
    case 'categories':
      content = <CategoriesScreen />;
      break;
    case 'popular':
      content = <PopularAppsScreen />;
      break;
    case 'trending':
      content = <TrendingAppsScreen />;
      break;
    case 'recent':
      content = <RecentAppsScreen />;
      break;
    case 'app-details':
      content = <AppDetailsScreen />;
      break;
    case 'screenshots':
      content = <ScreenshotsGalleryScreen />;
      break;
    case 'ratings':
      content = <RatingsScreen />;
      break;
    case 'reviews':
      content = <ReviewsScreen />;
      break;
    case 'favorites':
      content = <FavoritesScreen />;
      break;
    case 'downloads':
      content = <DownloadsScreen />;
      break;
    case 'submit-app':
      content = <SubmitAppScreen />;
      break;
    case 'my-apps':
      content = <MyAppsScreen />;
      break;
    case 'profile':
      content = <ProfileScreen />;
      break;
    case 'notifications':
      content = <NotificationsScreen />;
      break;
    case 'help':
      content = <HelpSupportScreen />;
      break;
    case 'privacy':
      content = <LegalPoliciesScreen />;
      break;
    case 'settings':
      content = <SettingsScreen />;
      break;
    default:
      content = <HomeScreen />;
  }

  return (
    <MarketplaceShell>
      <div key={screen} className="kora-screen-enter">
        {content}
      </div>
    </MarketplaceShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <KoraStoreRouter />
      </AppProvider>
    </ErrorBoundary>
  );
}
