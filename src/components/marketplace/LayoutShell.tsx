import React from 'react';
import {
  Home,
  Search,
  LayoutGrid,
  Upload,
  User as UserIcon,
  ShieldCheck,
  Bell,
  Sun,
  Moon,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../AppContext';
import { BrandMark } from '../ui/Primitives';
import type { UserScreen } from '../../types/marketplace';

export function MarketplaceShell({ children }: { children: React.ReactNode }) {
  const {
    screen,
    navigate,
    user,
    profile,
    isOwnerAdmin,
    setMode,
    unreadCount,
    resolvedDark,
    setTheme,
    storeSettings,
  } = useApp();

  const navItems: { id: UserScreen; label: string }[] = [
    { id: 'home', label: 'Home' },
    { id: 'search', label: 'Search' },
    { id: 'categories', label: 'Categories' },
    { id: 'downloads', label: 'Downloads' },
    { id: 'favorites', label: 'Saved' },
  ];

  // Exact mobile-first 5-tab navigation requested by user: Home, Search, Categories, Publish, Account
  const mobileTabs: { id: UserScreen; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: 'Home', icon: <Home className="w-5 h-5" /> },
    { id: 'search', label: 'Search', icon: <Search className="w-5 h-5" /> },
    { id: 'categories', label: 'Categories', icon: <LayoutGrid className="w-5 h-5" /> },
    { id: 'submit-app', label: 'Publish', icon: <Upload className="w-5 h-5" /> },
    { id: user ? 'profile' : 'login', label: 'Account', icon: <UserIcon className="w-5 h-5" /> },
  ];

  const activeTabGroup = (id: UserScreen) => {
    if (screen === id) return true;
    if (id === 'home' && ['popular', 'trending', 'recent', 'app-details', 'screenshots', 'ratings', 'reviews'].includes(screen)) return true;
    if (id === 'submit-app' && ['my-apps'].includes(screen)) return true;
    if (id === 'profile' && ['settings', 'notifications', 'help', 'privacy', 'downloads', 'favorites'].includes(screen)) return true;
    return false;
  };

  // Enforce Owner-controlled Maintenance Mode for non-admin visitors
  if (storeSettings.maintenanceMode && !isOwnerAdmin && screen !== 'login') {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[#080B18] kora-ambient-bg text-[#F8FAFF] p-5">
        <div className="w-full max-w-md rounded-3xl border border-[#293750] bg-[#151F35] p-7 text-center space-y-4 kora-screen-enter">
          <BrandMark className="w-16 h-16 mx-auto" />
          <div className="w-10 h-10 rounded-xl bg-[#FFB547]/15 text-[#FFB547] flex items-center justify-center mx-auto">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <h1 className="font-display text-2xl font-bold">{storeSettings.storeName || 'KoraStore'} Maintenance</h1>
          <p className="text-sm text-[#AAB8CC] leading-relaxed">
            {storeSettings.maintenanceMessage || 'Scheduled maintenance is in progress. Please check back shortly.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('login')}
            className="mt-2 px-5 py-2.5 rounded-xl border border-[#293750] text-xs font-medium text-[#AAB8CC] hover:text-white"
          >
            Account Sign In
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FC] dark:bg-[#080B18] kora-ambient-bg text-slate-900 dark:text-[#F8FAFF]">
      {/* Clean Top Bar */}
      <header className="sticky top-0 z-30 h-16 border-b border-slate-200 dark:border-[#293750]/80 bg-white/95 dark:bg-[#0D1424]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2864F0] rounded-lg"
          >
            <BrandMark className="w-8 h-8" />
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-[#F8FAFF]">
              {storeSettings.storeName || 'KoraStore'}
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {navItems.map((item) => {
              const active = screen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                    active
                      ? 'text-[#2864F0] dark:text-[#36C5F0] border-[#2864F0] dark:border-[#36C5F0]'
                      : 'text-slate-600 dark:text-[#AAB8CC] border-transparent hover:text-slate-900 dark:hover:text-[#F8FAFF]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('notifications')}
              aria-label="Notifications"
              className="relative w-9 h-9 rounded-xl border border-slate-200 dark:border-[#293750] flex items-center justify-center text-slate-600 dark:text-[#AAB8CC] hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#F05A71] text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => navigate(user ? 'submit-app' : 'login')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-[#293750] hover:bg-slate-100 dark:hover:bg-[#192640] text-slate-700 dark:text-[#F8FAFF] text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              Publish Free
            </button>
            <button
              type="button"
              onClick={() => navigate(user ? 'profile' : 'login')}
              className="px-4 py-2 rounded-xl nova-gradient-primary kora-btn-vip text-white text-sm font-semibold whitespace-nowrap shrink-0"
            >
              {user ? (profile?.displayName?.split(' ')[0] || 'Account') : 'Sign In'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-24 md:pb-12">
        {children}
      </main>

      {/* Desktop Footer */}
      <footer className="hidden md:block border-t border-slate-200 dark:border-[#293750]/80 bg-white dark:bg-[#0D1424]">
        <div className="max-w-7xl mx-auto px-6 py-7 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600 dark:text-[#AAB8CC]">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-slate-900 dark:text-[#F8FAFF]">{storeSettings.storeName || 'KoraStore'}</span>
            <span aria-hidden="true">·</span>
            <span>{storeSettings.storeDescription || 'Independent free Android app marketplace. Publish and discover with zero fees.'}</span>
          </div>
          <div className="flex items-center gap-5">
            <button type="button" onClick={() => navigate('help')} className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap">
              Help &amp; Support
            </button>
            <button type="button" onClick={() => navigate('privacy')} className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap">
              Legal &amp; Policies
            </button>
            <button type="button" onClick={() => navigate('settings')} className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap">
              Settings
            </button>
            <button
              type="button"
              onClick={() => setTheme(resolvedDark ? 'light' : 'dark')}
              className="hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1 whitespace-nowrap"
              aria-label="Toggle color theme"
            >
              {resolvedDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {resolvedDark ? 'Light' : 'Dark'}
            </button>
            {isOwnerAdmin && (
              <button
                type="button"
                onClick={() => setMode('admin')}
                className="text-[#A78BFA] hover:text-white font-medium inline-flex items-center gap-1 whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Owner Admin
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* Mobile-First Bottom Navigation (Home, Search, Categories, Publish, Account) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 border-t border-slate-200 dark:border-[#293750] bg-white/95 dark:bg-[#0D1424]/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-5 h-full max-w-lg mx-auto">
          {mobileTabs.map((tab) => {
            const active = activeTabGroup(tab.id);
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => navigate(tab.id)}
                className={`relative flex flex-col items-center justify-center min-h-[44px] text-[11px] font-medium transition-all duration-150 active:scale-95 ${
                  active ? 'text-[#2864F0] dark:text-[#36C5F0]' : 'text-slate-500 dark:text-[#AAB8CC]'
                }`}
              >
                {active && (
                  <span className="kora-nav-indicator absolute top-0 w-10 h-0.5 rounded-full bg-gradient-to-r from-[#36C5F0] to-[#7957F5]" />
                )}
                <span className={`transition-transform duration-150 ${active ? '-translate-y-0.5' : ''}`}>
                  {tab.icon}
                </span>
                <span className="mt-1 whitespace-nowrap">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
