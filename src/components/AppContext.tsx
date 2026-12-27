import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, googleProvider, testConnection } from '../lib/firebase';
import {
  ensureUserProfile,
  ensureOwnerAdminDoc,
  fetchPublishedApps,
  fetchCategories,
  fetchUserFavorites,
  fetchNotificationsForUser,
  subscribePublishedApps,
  subscribeCategories,
  subscribeMySubmissions,
  subscribeMyDownloads,
  subscribeUserFavorites,
  subscribeNotificationsForUser,
  subscribeStoreSettings,
  fetchDeveloperProfile,
  DEFAULT_STORE_SETTINGS,
  toggleFavorite as toggleFavoriteService,
  updateUserProfileSettings,
  markNotificationRead,
  removeLegacyPlayStoreAppsAdmin,
  initializeCategoriesOnlyAdmin,
} from '../lib/dataService';
import { clearAdminSession } from '../lib/adminApi';
import {
  isAuthorizedAdminEmail,
  type UserScreen,
  type AdminSection,
  type ThemePreference,
  type UserProfile,
  type DeveloperProfile,
  type AppListing,
  type Category,
  type Favorite,
  type DownloadRecord,
  type StoreSettings,
  type NotificationItem,
} from '../types/marketplace';
import { ToastContainer, type ToastMessage } from './ui/Primitives';

interface AppContextValue {
  mode: 'marketplace' | 'admin';
  setMode: (mode: 'marketplace' | 'admin') => void;
  screen: UserScreen;
  navigate: (screen: UserScreen, opts?: { appId?: string; categoryId?: string; query?: string; screenshotIdx?: number }) => void;
  adminSection: AdminSection;
  setAdminSection: (section: AdminSection) => void;
  editingAppId: string | null;
  setEditingAppId: (id: string | null) => void;
  editingSubmissionId: string | null;
  setEditingSubmissionId: (id: string | null) => void;
  selectedAppId: string | null;
  selectedCategoryId: string | null;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  screenshotIndex: number;
  setScreenshotIndex: (idx: number) => void;

  authReady: boolean;
  user: User | null;
  emailVerified: boolean;
  profile: UserProfile | null;
  isOwnerAdmin: boolean;
  refreshProfile: () => Promise<void>;
  signInGoogle: () => Promise<boolean>;
  signInEmail: (email: string, password: string) => Promise<boolean>;
  registerEmail: (name: string, email: string, password: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  reloadAuthUser: () => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<void>;
  logout: () => Promise<void>;

  theme: ThemePreference;
  resolvedDark: boolean;
  setTheme: (pref: ThemePreference) => void;

  apps: AppListing[];
  myApps: AppListing[];
  downloads: DownloadRecord[];
  developerProfile: DeveloperProfile | null;
  setDeveloperProfile: (dev: DeveloperProfile | null) => void;
  storeSettings: StoreSettings;
  categories: Category[];
  favorites: Favorite[];
  notifications: NotificationItem[];
  readBroadcastIds: string[];
  unreadCount: number;
  loadingData: boolean;
  dataError: string | null;
  refreshMarketplaceData: () => Promise<void>;
  toggleFavoriteApp: (app: AppListing) => Promise<void>;
  isFavorite: (appId: string) => boolean;
  markAsRead: (item: NotificationItem) => Promise<void>;

  notify: (text: string, type?: 'success' | 'error' | 'info') => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const READ_BROADCASTS_KEY = 'novastore_read_broadcasts';
const ONBOARDED_KEY = 'novastore_onboarded_v1';
const THEME_KEY = 'novastore_theme';
const LEGACY_CLEANED_KEY = 'novastore_legacy_play_cleaned_v1';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<'marketplace' | 'admin'>('marketplace');
  const [screen, setScreen] = useState<UserScreen>('splash');
  const [adminSection, setAdminSection] = useState<AdminSection>('overview');
  const [editingAppId, setEditingAppId] = useState<string | null>(null);
  const [editingSubmissionId, setEditingSubmissionId] = useState<string | null>(null);
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [screenshotIndex, setScreenshotIndex] = useState(0);

  const [authReady, setAuthReady] = useState(false);
  const [authRevision, setAuthRevision] = useState(0);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const [theme, setThemeState] = useState<ThemePreference>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'dark';
  });

  const [apps, setApps] = useState<AppListing[]>([]);
  const [myApps, setMyApps] = useState<AppListing[]>([]);
  const [downloads, setDownloads] = useState<DownloadRecord[]>([]);
  const [developerProfile, setDeveloperProfile] = useState<DeveloperProfile | null>(null);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [categories, setCategories] = useState<Category[]>([]);
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [readBroadcastIds, setReadBroadcastIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(READ_BROADCASTS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((text: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const resolvedDark = useMemo(() => {
    if (theme === 'system') {
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return theme === 'dark';
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    if (resolvedDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [resolvedDark]);

  // Brief startup splash screen -> Home directly (Onboarding remains reachable via Help/Tour)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setScreen((prev) => (prev === 'splash' ? 'home' : prev));
    }, 650);
    return () => window.clearTimeout(timer);
  }, []);

  // Test Firestore connection once on boot
  useEffect(() => {
    testConnection();
  }, []);

  const refreshMarketplaceData = useCallback(async () => {
    setLoadingData(true);
    setDataError(null);
    try {
      const [loadedApps, loadedCats, loadedNotifs] = await Promise.all([
        fetchPublishedApps(),
        fetchCategories(),
        fetchNotificationsForUser(auth.currentUser?.uid),
      ]);
      let finalApps = loadedApps;
      let finalCats = loadedCats;

      // Clean up the 4 previously seeded external Play Store apps once for verified Owner Admin
      const currentUser = auth.currentUser;
      const isVerifiedOwner = Boolean(
        currentUser &&
        currentUser.emailVerified &&
        isAuthorizedAdminEmail(currentUser.email)
      );
      if (isVerifiedOwner && localStorage.getItem(LEGACY_CLEANED_KEY) !== '1') {
        localStorage.setItem(LEGACY_CLEANED_KEY, '1');
        try {
          const removed = await removeLegacyPlayStoreAppsAdmin();
          if (removed > 0) {
            finalApps = await fetchPublishedApps();
            notify(`Removed ${removed} old Play Store starter app(s). Your store is now completely clean.`, 'info');
          }
          if (loadedCats.length === 0) {
            await initializeCategoriesOnlyAdmin();
            finalCats = await fetchCategories();
          }
        } catch (cleanErr) {
          console.error('Legacy starter cleanup skipped:', cleanErr);
          localStorage.removeItem(LEGACY_CLEANED_KEY);
        }
      }

      setApps(finalApps);
      setCategories(finalCats);
      setNotifications(loadedNotifs);

      if (currentUser) {
        const favs = await fetchUserFavorites(currentUser.uid);
        setFavorites(favs);
      } else {
        setFavorites([]);
      }
    } catch (err) {
      let msg = 'Unable to load marketplace data.';
      try {
        const parsed = JSON.parse((err as Error).message);
        if (parsed?.error) msg = parsed.error;
      } catch {
        msg = (err as Error).message || msg;
      }
      setDataError(msg);
    } finally {
      setLoadingData(false);
    }
  }, []);

  // Real-time listeners so published apps and categories sync live across all visitors
  useEffect(() => {
    const unsubApps = subscribePublishedApps(
      (liveApps) => {
        setApps(liveApps);
        setLoadingData(false);
      },
      (err) => {
        setDataError(err.message || 'Live catalog sync failed.');
      }
    );
    const unsubCats = subscribeCategories((liveCats) => {
      setCategories(liveCats.filter((c) => c.enabled !== false));
    });
    const unsubSettings = subscribeStoreSettings((s) => {
      setStoreSettings(s);
    });
    return () => {
      unsubApps();
      unsubCats();
      unsubSettings();
    };
  }, []);

  // Real-time listeners for notifications, favorites, submissions, downloads, and developer profile
  useEffect(() => {
    const unsubNotifs = subscribeNotificationsForUser(user?.uid, (items) => {
      setNotifications(items);
    });
    if (!user?.uid) {
      setMyApps([]);
      setDownloads([]);
      setFavorites([]);
      setDeveloperProfile(null);
      return () => {
        unsubNotifs();
      };
    }
    const unsubMine = subscribeMySubmissions(user.uid, (mine) => {
      setMyApps(mine);
    });
    const unsubDl = subscribeMyDownloads(user.uid, (items) => {
      setDownloads(items);
    });
    const unsubFavs = subscribeUserFavorites(user.uid, (items) => {
      setFavorites(items);
    });
    fetchDeveloperProfile(user.uid).then(setDeveloperProfile).catch(() => {});
    return () => {
      unsubNotifs();
      unsubMine();
      unsubDl();
      unsubFavs();
    };
  }, [user?.uid]);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) {
      setProfile(null);
      return;
    }
    const prof = await ensureUserProfile();
    setProfile(prof);
    if (prof?.themePreference) {
      setThemeState(prof.themePreference);
      localStorage.setItem(THEME_KEY, prof.themePreference);
    }
    if (auth.currentUser.emailVerified && isAuthorizedAdminEmail(auth.currentUser.email)) {
      await ensureOwnerAdminDoc().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        try {
          await refreshProfile();
        } catch (err) {
          console.error('Profile sync error:', err);
        }
      } else {
        setProfile(null);
        setFavorites([]);
        setMyApps([]);
        clearAdminSession();
      }
      refreshMarketplaceData();
    });
    return unsubscribe;
  }, [refreshProfile, refreshMarketplaceData]);

  const emailVerified = useMemo(() => {
    void authRevision;
    return Boolean(user?.emailVerified);
  }, [user, authRevision]);

  const isOwnerAdmin = Boolean(
    user && emailVerified && isAuthorizedAdminEmail(user.email)
  );

  // Strict privacy guard: non-owner accounts can never stay on the admin view
  useEffect(() => {
    if (authReady && mode === 'admin' && !isOwnerAdmin) {
      setModeState('marketplace');
      setScreen('home');
    }
  }, [authReady, mode, isOwnerAdmin]);

  const navigate = useCallback(
    (
      nextScreen: UserScreen,
      opts?: { appId?: string; categoryId?: string; query?: string; screenshotIdx?: number }
    ) => {
      setModeState('marketplace');
      if (nextScreen === 'home') {
        localStorage.setItem(ONBOARDED_KEY, '1');
      }
      if (opts?.appId !== undefined) setSelectedAppId(opts.appId);
      if (opts?.categoryId !== undefined) setSelectedCategoryId(opts.categoryId);
      if (opts?.query !== undefined) setSearchQuery(opts.query);
      if (opts?.screenshotIdx !== undefined) setScreenshotIndex(opts.screenshotIdx);
      setScreen(nextScreen);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const setMode = useCallback((nextMode: 'marketplace' | 'admin') => {
    setModeState(nextMode);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const setTheme = useCallback(
    (pref: ThemePreference) => {
      setThemeState(pref);
      localStorage.setItem(THEME_KEY, pref);
      if (auth.currentUser) {
        updateUserProfileSettings(auth.currentUser.uid, { themePreference: pref }).catch(() => {});
      }
    },
    []
  );

  const signInGoogle = useCallback(async (): Promise<boolean> => {
    const res = await signInWithPopup(auth, googleProvider);
    if (res.user) {
      const ownerMatch =
        res.user.emailVerified &&
        isAuthorizedAdminEmail(res.user.email);
      await refreshProfile();
      await refreshMarketplaceData();
      if (ownerMatch) {
        setModeState('admin');
        setAdminSection('overview');
        notify(`Welcome, Owner Admin (${res.user.email})`, 'success');
      } else {
        setModeState('marketplace');
        setScreen('home');
        notify(`Signed in as ${res.user.displayName || res.user.email}`, 'success');
      }
      return ownerMatch;
    }
    return false;
  }, [refreshProfile, refreshMarketplaceData, notify]);

  const signInEmail = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      const res = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (res.user) {
        const ownerMatch =
          res.user.emailVerified &&
          isAuthorizedAdminEmail(res.user.email);
        await refreshProfile();
        await refreshMarketplaceData();
        if (ownerMatch) {
          setModeState('admin');
          setAdminSection('overview');
          notify(`Welcome, Owner Admin (${res.user.email})`, 'success');
        } else {
          setModeState('marketplace');
          setScreen('home');
          notify(`Welcome back, ${res.user.displayName || res.user.email}`, 'success');
        }
        return ownerMatch;
      }
      return false;
    },
    [refreshProfile, refreshMarketplaceData, notify]
  );

  const registerEmail = useCallback(
    async (name: string, email: string, password: string) => {
      const res = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (res.user) {
        await updateProfile(res.user, { displayName: name.trim() });
        let verificationSent = false;
        try {
          await sendEmailVerification(res.user);
          verificationSent = true;
        } catch (vErr) {
          console.error('Verification email failed:', vErr);
        }
        await refreshProfile();
        await refreshMarketplaceData();
        notify(
          verificationSent
            ? 'Account created. Check your inbox (and spam folder) to verify your email.'
            : 'Account created. Open your Profile to resend the verification email.',
          verificationSent ? 'success' : 'info'
        );
      }
    },
    [refreshProfile, refreshMarketplaceData, notify]
  );

  const resendVerificationEmail = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) throw new Error('Please sign in first.');
    if (current.emailVerified) {
      notify('Your email is already verified.', 'success');
      return;
    }
    await sendEmailVerification(current);
    notify(`Verification link sent to ${current.email}. Check your inbox and spam folder.`, 'success');
  }, [notify]);

  const reloadAuthUser = useCallback(async (): Promise<boolean> => {
    const current = auth.currentUser;
    if (!current) return false;
    await current.reload();
    await current.getIdToken(true);
    setUser(auth.currentUser);
    setAuthRevision((n) => n + 1);
    await refreshProfile();
    if (auth.currentUser?.emailVerified) {
      notify('Email verified! All features are now unlocked.', 'success');
      return true;
    }
    notify('Email is not verified yet. Open the link in your inbox, then tap refresh again.', 'info');
    return false;
  }, [refreshProfile, notify]);

  const sendPasswordReset = useCallback(
    async (email: string) => {
      const trimmed = email.trim();
      if (!trimmed) throw new Error('Enter your email address first.');
      await sendPasswordResetEmail(auth, trimmed);
      notify(`Password reset email sent to ${trimmed}.`, 'success');
    },
    [notify]
  );

  const logout = useCallback(async () => {
    clearAdminSession();
    await signOut(auth);
    setProfile(null);
    setFavorites([]);
    setModeState('marketplace');
    setScreen('home');
    notify('Signed out successfully.', 'info');
  }, [notify]);

  const isFavorite = useCallback((appId: string) => favorites.some((f) => f.appId === appId), [favorites]);

  const toggleFavoriteApp = useCallback(
    async (app: AppListing) => {
      if (!auth.currentUser) {
        notify('Sign in to save apps to Favorites.', 'info');
        navigate('login');
        return;
      }
      const currently = favorites.some((f) => f.appId === app.id);
      const saved = await toggleFavoriteService(app, currently);
      const updated = await fetchUserFavorites(auth.currentUser.uid);
      setFavorites(updated);
      notify(saved ? `Saved ${app.name} to Favorites` : `Removed ${app.name} from Favorites`, 'success');
    },
    [favorites, navigate, notify]
  );

  const markAsRead = useCallback(async (item: NotificationItem) => {
    if (item.recipientId === 'all') {
      setReadBroadcastIds((prev) => {
        if (prev.includes(item.id)) return prev;
        const next = [...prev, item.id];
        localStorage.setItem(READ_BROADCASTS_KEY, JSON.stringify(next));
        return next;
      });
    } else if (!item.read) {
      await markNotificationRead(item.id);
      setNotifications((prev) => prev.map((n) => (n.id === item.id ? { ...n, read: true } : n)));
    }
  }, []);

  const unreadCount = useMemo(() => {
    return notifications.filter((n) => {
      if (n.recipientId === 'all') return !readBroadcastIds.includes(n.id);
      return !n.read;
    }).length;
  }, [notifications, readBroadcastIds]);

  const value: AppContextValue = {
    mode,
    setMode,
    screen,
    navigate,
    adminSection,
    setAdminSection,
    editingAppId,
    setEditingAppId,
    editingSubmissionId,
    setEditingSubmissionId,
    selectedAppId,
    selectedCategoryId,
    searchQuery,
    setSearchQuery,
    screenshotIndex,
    setScreenshotIndex,
    authReady,
    user,
    emailVerified,
    profile,
    isOwnerAdmin,
    refreshProfile,
    signInGoogle,
    signInEmail,
    registerEmail,
    resendVerificationEmail,
    reloadAuthUser,
    sendPasswordReset,
    logout,
    theme,
    resolvedDark,
    setTheme,
    apps,
    myApps,
    downloads,
    developerProfile,
    setDeveloperProfile,
    storeSettings,
    categories,
    favorites,
    notifications,
    readBroadcastIds,
    unreadCount,
    loadingData,
    dataError,
    refreshMarketplaceData,
    toggleFavoriteApp,
    isFavorite,
    markAsRead,
    notify,
  };

  return (
    <AppContext.Provider value={value}>
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
