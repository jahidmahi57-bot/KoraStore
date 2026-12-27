import React, { useState, useEffect } from 'react';
import {
  Heart,
  User as UserIcon,
  Bell,
  HelpCircle,
  Shield,
  Settings as SettingsIcon,
  LogOut,
  ShieldCheck,
  ChevronRight,
  Check,
  Loader2,
  Trash2,
  Sun,
  Moon,
  Monitor,
  Upload,
  Package,
  Mail,
  RefreshCw,
  Download,
} from 'lucide-react';
import { useApp } from '../AppContext';
import { AppCard } from './AppCard';
import { EmptyState, Modal, AppIcon } from '../ui/Primitives';
import {
  updateUserProfileSettings,
  submitReport,
  incrementUserSessionEpoch,
  deleteOwnAccountData,
} from '../../lib/dataService';
import { formatRelativeDate } from '../../lib/validation';
import { deleteUser } from 'firebase/auth';
import { auth } from '../../lib/firebase';
import type { ThemePreference } from '../../types/marketplace';

// 15. Favorites Screen
export function FavoritesScreen() {
  const { user, favorites, apps, navigate } = useApp();

  if (!user) {
    return (
      <EmptyState
        icon={<Heart className="w-6 h-6" />}
        title="Sign in to view saved apps"
        description="Your favorite Android applications sync privately across devices with your Firebase account."
        actionLabel="Sign In"
        onAction={() => navigate('login')}
      />
    );
  }

  const savedApps = favorites
    .map((f) => apps.find((a) => a.id === f.appId))
    .filter((a): a is NonNullable<typeof a> => Boolean(a));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">Favorites</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 tabular-nums">
          {favorites.length} saved {favorites.length === 1 ? 'application' : 'applications'}
        </p>
      </div>

      {savedApps.length === 0 && favorites.length === 0 ? (
        <EmptyState
          icon={<Heart className="w-6 h-6" />}
          title="No favorites yet"
          description="Tap the heart icon on any app listing to bookmark it here for quick access."
          actionLabel="Explore Apps"
          onAction={() => navigate('home')}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {savedApps.map((app) => (
            <AppCard key={app.id} app={app} />
          ))}
          {favorites
            .filter((f) => !apps.some((a) => a.id === f.appId))
            .map((f) => (
              <div
                key={f.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1629] p-4 flex items-center gap-3.5 opacity-75"
              >
                <AppIcon src={f.appIconUrl} name={f.appName} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{f.appName}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">Currently unavailable</p>
                </div>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}

// 16. My Profile Screen
export function ProfileScreen() {
  const {
    user,
    emailVerified,
    profile,
    myApps,
    isOwnerAdmin,
    setMode,
    setEditingSubmissionId,
    navigate,
    logout,
    refreshProfile,
    resendVerificationEmail,
    reloadAuthUser,
    notify,
    unreadCount,
  } = useApp();
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [photoURL, setPhotoURL] = useState(profile?.photoURL || '');
  const [saving, setSaving] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);

  useEffect(() => {
    setDisplayName(profile?.displayName || user?.displayName || '');
    setPhotoURL(profile?.photoURL || '');
  }, [profile, user]);

  if (!user) {
    return (
      <EmptyState
        icon={<UserIcon className="w-6 h-6" />}
        title="You are signed out"
        description="Sign in or register to manage your profile, saved apps, and preferences."
        actionLabel="Sign In"
        onAction={() => navigate('login')}
      />
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (displayName.trim().length < 2) {
      notify('Display name must be at least 2 characters.', 'error');
      return;
    }
    if (photoURL.trim() && !photoURL.trim().startsWith('https://')) {
      notify('Avatar URL must start with https://', 'error');
      return;
    }
    setSaving(true);
    try {
      await updateUserProfileSettings(user.uid, {
        displayName: displayName.trim().slice(0, 80),
        photoURL: photoURL.trim().slice(0, 600),
      });
      await refreshProfile();
      notify('Profile updated successfully.', 'success');
    } catch (err) {
      notify((err as Error).message || 'Failed to update profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1629] p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center gap-4">
            <AppIcon src={profile?.photoURL || user.photoURL || ''} name={profile?.displayName || user.email || 'U'} size="lg" />
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                {profile?.displayName || user.displayName || 'KoraStore Member'}
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                {user.email} · {emailVerified ? 'Verified email' : 'Unverified email'}
              </p>
            </div>
          </div>
          {isOwnerAdmin && (
            <button
              type="button"
              onClick={() => setMode('admin')}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4" />
              Admin Console
            </button>
          )}
        </div>

        {!emailVerified && (
          <div className="mt-5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-amber-800 dark:text-amber-200 inline-flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5" />
                Verify your email to submit apps &amp; post reviews
              </p>
              <p className="text-[11px] text-amber-700/90 dark:text-amber-300/90">
                Open the verification link sent to {user.email}, then tap Refresh.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                disabled={verifyBusy}
                onClick={async () => {
                  setVerifyBusy(true);
                  try {
                    await resendVerificationEmail();
                  } catch (err) {
                    notify((err as Error).message || 'Could not send verification email.', 'error');
                  } finally {
                    setVerifyBusy(false);
                  }
                }}
                className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold disabled:opacity-60"
              >
                Resend Email
              </button>
              <button
                type="button"
                disabled={verifyBusy}
                onClick={async () => {
                  setVerifyBusy(true);
                  try {
                    await reloadAuthUser();
                  } catch (err) {
                    notify((err as Error).message || 'Could not refresh status.', 'error');
                  } finally {
                    setVerifyBusy(false);
                  }
                }}
                className="px-3 py-1.5 rounded-xl border border-amber-500/40 bg-white dark:bg-[#070B16] text-amber-800 dark:text-amber-200 text-xs font-medium inline-flex items-center gap-1 disabled:opacity-60"
              >
                <RefreshCw className={`w-3 h-3 ${verifyBusy ? 'animate-spin' : ''}`} />
                I&apos;ve Verified — Refresh
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleSave} className="mt-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Display Name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B16] text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="prof-photo" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Avatar Image URL (HTTPS)
              </label>
              <input
                id="prof-photo"
                type="url"
                maxLength={600}
                value={photoURL}
                onChange={(e) => setPhotoURL(e.target.value)}
                placeholder="https://..."
                className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B16] text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium inline-flex items-center gap-2 disabled:opacity-60"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Save Profile
          </button>
        </form>
      </div>

      {/* Quick Account Links */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1629] divide-y divide-slate-100 dark:divide-slate-800/80">
        {[
          { label: 'Publish Your App (Free)', desc: 'Submit your Android APK with zero fees', icon: <Upload className="w-4 h-4" />, screen: 'submit-app' as const },
          { label: 'Developer Dashboard', desc: `${myApps.length} submitted ${myApps.length === 1 ? 'app' : 'apps'}`, icon: <Package className="w-4 h-4" />, screen: 'my-apps' as const },
          { label: 'Download History', desc: 'View downloaded APKs & SHA-256 hashes', icon: <Download className="w-4 h-4" />, screen: 'downloads' as const },
          { label: 'Favorites', desc: 'Your saved Android listings', icon: <Heart className="w-4 h-4" />, screen: 'favorites' as const },
          { label: 'Notifications', desc: `${unreadCount} unread updates`, icon: <Bell className="w-4 h-4" />, screen: 'notifications' as const },
          { label: 'Settings', desc: 'Theme, language, and account security', icon: <SettingsIcon className="w-4 h-4" />, screen: 'settings' as const },
          { label: 'Help & Support', desc: 'Contact the marketplace team', icon: <HelpCircle className="w-4 h-4" />, screen: 'help' as const },
          { label: 'Legal & Policies', desc: 'Privacy, terms, developer agreement & takedown', icon: <Shield className="w-4 h-4" />, screen: 'privacy' as const },
        ].map((item) => (
          <button
            key={item.screen}
            type="button"
            onClick={() => {
              if (item.screen === 'submit-app') setEditingSubmissionId(null);
              navigate(item.screen);
            }}
            className="w-full px-5 py-4 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors text-left"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                {item.icon}
              </div>
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">{item.label}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{item.desc}</p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </button>
        ))}
        <button
          type="button"
          onClick={logout}
          className="w-full px-5 py-4 flex items-center gap-3.5 text-left text-red-600 dark:text-red-400 hover:bg-red-500/5 transition-colors"
        >
          <div className="w-9 h-9 rounded-xl bg-red-500/10 flex items-center justify-center">
            <LogOut className="w-4 h-4" />
          </div>
          <span className="text-sm font-medium">Sign out</span>
        </button>
      </div>
    </div>
  );
}

// 17. Notifications Screen
export function NotificationsScreen() {
  const { notifications, readBroadcastIds, markAsRead, navigate } = useApp();

  const isItemRead = (n: (typeof notifications)[number]) =>
    n.recipientId === 'all' ? readBroadcastIds.includes(n.id) : n.read;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">Notifications</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Marketplace announcements, app updates, and security alerts.
        </p>
      </div>

      {notifications.length === 0 ? (
        <EmptyState
          icon={<Bell className="w-6 h-6" />}
          title="No notifications"
          description="Official announcements from KoraStore will appear here."
        />
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1629] divide-y divide-slate-100 dark:divide-slate-800/80">
          {notifications.map((n) => {
            const read = isItemRead(n);
            return (
              <div key={n.id} className={`p-5 flex items-start justify-between gap-4 ${read ? 'opacity-70' : ''}`}>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1">
                    <span className="capitalize font-medium text-blue-600 dark:text-blue-400">{n.type}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatRelativeDate(n.createdAt)}</span>
                    {!read && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-slate-900 dark:text-white">Unread</span>
                      </>
                    )}
                  </div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{n.title}</h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">{n.message}</p>
                  {n.relatedAppId && (
                    <button
                      type="button"
                      onClick={() => navigate('app-details', { appId: n.relatedAppId })}
                      className="mt-2 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      Open app listing
                    </button>
                  )}
                </div>
                {!read && (
                  <button
                    type="button"
                    onClick={() => markAsRead(n)}
                    aria-label="Mark as read"
                    className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-500/10 shrink-0"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// 18. Help and Support Screen
export function HelpSupportScreen() {
  const { user, profile, navigate, notify } = useApp();
  const [reason, setReason] = useState('General inquiry');
  const [details, setDetails] = useState('');
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      notify('Please sign in to submit a support request.', 'info');
      navigate('login');
      return;
    }
    if (details.trim().length < 5) {
      notify('Enter at least 5 characters describing your request.', 'error');
      return;
    }
    setSending(true);
    try {
      await submitReport({
        targetType: 'support',
        targetId: 'support',
        targetLabel: 'KoraStore Support',
        reason,
        details,
        reporterName: profile?.displayName || user.displayName || user.email || 'Member',
      });
      setDetails('');
      notify('Support message sent to the KoraStore team.', 'success');
    } catch (err) {
      notify((err as Error).message || 'Could not send message.', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">Help &amp; Support</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Answers to common questions and direct contact with the KoraStore team.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1629] divide-y divide-slate-100 dark:divide-slate-800/80">
        {[
          {
            q: 'Can anyone publish an app for free?',
            a: 'Yes! Unlike traditional app stores that charge registration fees, KoraStore lets any verified signed-in developer submit Android apps completely free. Listings go live after review.',
          },
          {
            q: 'How do app downloads work?',
            a: 'Each app listing provides a verified HTTPS download link — such as a direct APK upload, GitHub Release, Google Drive link, or web app hosted directly by its developer.',
          },
          {
            q: 'How can I leave a review or report an issue?',
            a: 'Sign in with a verified email (such as Google Sign-In), open any published app listing to leave a review, or click Report to send a concern straight to our moderation team.',
          },
        ].map((faq, i) => (
          <div key={i} className="p-5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{faq.q}</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">{faq.a}</p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1629] p-6">
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-4">Submit a support request</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="sup-topic" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Topic
            </label>
            <select
              id="sup-topic"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B16] text-sm text-slate-900 dark:text-white"
            >
              <option>General inquiry</option>
              <option>Issue publishing my app</option>
              <option>Account or sign-in issue</option>
              <option>Broken download link</option>
            </select>
          </div>
          <div>
            <label htmlFor="sup-msg" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Message
            </label>
            <textarea
              id="sup-msg"
              required
              rows={4}
              maxLength={1500}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Tell us how we can help..."
              className="w-full p-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B16] text-sm text-slate-900 dark:text-white"
            />
          </div>
          <button
            type="submit"
            disabled={sending}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60"
          >
            {sending && <Loader2 className="w-4 h-4 animate-spin" />}
            Send Request
          </button>
        </form>
      </div>
    </div>
  );
}

// 19. Privacy Policy Screen
export function PrivacyPolicyScreen() {
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">Privacy Policy</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Effective December 2026 · KoraStore Independent Marketplace</p>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1629] p-6 sm:p-8 space-y-5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
        <section>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1.5">1. Independent Free Marketplace</h2>
          <p>
            KoraStore is an independent Android application marketplace and is not affiliated with Google LLC. Developers may submit applications for free using direct APK uploads or verified HTTPS download URLs, which are reviewed before appearing in the public catalog.
          </p>
        </section>
        <section>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1.5">2. Account Information &amp; Isolation</h2>
          <p>
            When you sign in via Firebase Authentication, your profile record (display name, email address, theme preference, and saved favorites) is stored in Cloud Firestore and protected by security rules restricting reads strictly to your account and authorized platform administrators.
          </p>
        </section>
        <section>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1.5">3. Reviews &amp; Reports</h2>
          <p>
            Published reviews display your chosen display name, star rating, and commentary publicly on the associated app listing. Reports and support tickets remain private between your account and the KoraStore team.
          </p>
        </section>
        <section>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1.5">4. Your Control &amp; Data Deletion</h2>
          <p>
            You can edit your profile, toggle notifications, revoke active sessions, or permanently delete your profile data and saved favorites at any time from Settings.
          </p>
        </section>
      </div>
    </div>
  );
}

// 20. Settings Screen
export function SettingsScreen() {
  const { user, profile, theme, setTheme, refreshProfile, logout, notify } = useApp();
  const [language, setLanguage] = useState(profile?.language || 'en');
  const [notifEnabled, setNotifEnabled] = useState(profile?.notificationsEnabled ?? true);
  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setLanguage(profile?.language || 'en');
    setNotifEnabled(profile?.notificationsEnabled ?? true);
  }, [profile]);

  const handleSavePrefs = async (updates: { language?: string; notificationsEnabled?: boolean }) => {
    if (!user) return;
    setSaving(true);
    try {
      await updateUserProfileSettings(user.uid, updates);
      await refreshProfile();
      notify('Preferences saved.', 'success');
    } catch (err) {
      notify((err as Error).message || 'Failed to save preferences.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSignOutAll = async () => {
    if (!user) return;
    try {
      await incrementUserSessionEpoch(user.uid);
      await logout();
    } catch (err) {
      notify((err as Error).message || 'Could not update session state.', 'error');
    }
  };

  const handleDeleteAccount = async () => {
    if (!user || !auth.currentUser) return;
    setDeleting(true);
    try {
      await deleteOwnAccountData(user.uid);
      await deleteUser(auth.currentUser).catch(() => {});
      setDeleteOpen(false);
      await logout();
      notify('Your profile data and saved favorites were deleted.', 'info');
    } catch (err) {
      notify((err as Error).message || 'Unable to delete account data right now.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const themeOptions: { id: ThemePreference; label: string; icon: React.ReactNode }[] = [
    { id: 'dark', label: 'Dark Navy', icon: <Moon className="w-4 h-4" /> },
    { id: 'light', label: 'Light', icon: <Sun className="w-4 h-4" /> },
    { id: 'system', label: 'System', icon: <Monitor className="w-4 h-4" /> },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">Settings</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Appearance, notification preferences, and account security.
        </p>
      </div>

      {/* Theme Selector */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1629] p-6">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1">Appearance</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Choose your preferred color mode.</p>
        <div className="grid grid-cols-3 gap-2">
          {themeOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTheme(opt.id)}
              className={`h-11 rounded-xl border text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors ${
                theme === opt.id
                  ? 'border-blue-500 bg-blue-600 text-white'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {opt.icon}
              <span className="truncate">{opt.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Preferences */}
      {user && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1629] divide-y divide-slate-100 dark:divide-slate-800/80">
          <div className="p-6 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Marketplace Notifications</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Receive announcements about new releases and updates.</p>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                const next = !notifEnabled;
                setNotifEnabled(next);
                handleSavePrefs({ notificationsEnabled: next });
              }}
              aria-pressed={notifEnabled}
              className={`w-12 h-7 rounded-full p-0.5 transition-colors shrink-0 ${
                notifEnabled ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${
                  notifEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="p-6 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Display Language</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Synced to your account profile.</p>
            </div>
            <select
              value={language}
              onChange={(e) => {
                const val = e.target.value;
                setLanguage(val);
                handleSavePrefs({ language: val });
              }}
              aria-label="Select display language"
              className="h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B16] text-sm text-slate-900 dark:text-white"
            >
              <option value="en">English</option>
              <option value="es">Español</option>
              <option value="bn">বাংলা</option>
              <option value="ar">العربية</option>
              <option value="fr">Français</option>
            </select>
          </div>

          <div className="p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Sign out from all devices</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Increments your account session epoch and signs out.</p>
            </div>
            <button
              type="button"
              onClick={handleSignOutAll}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium text-slate-900 dark:text-white"
            >
              Revoke &amp; Sign Out
            </button>
          </div>

          <div className="p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-red-600 dark:text-red-400">Delete account data</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Permanently removes your profile and saved favorites.</p>
            </div>
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="px-4 py-2 rounded-xl bg-red-600/10 hover:bg-red-600 text-red-600 dark:text-red-400 hover:text-white text-sm font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              Delete Data
            </button>
          </div>
        </div>
      )}

      <Modal open={deleteOpen} title="Delete Account Data" onClose={() => setDeleteOpen(false)}>
        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-6">
          This permanently deletes your KoraStore profile document and saved favorites. This action cannot be undone.
        </p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setDeleteOpen(false)}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={handleDeleteAccount}
            className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-medium inline-flex items-center gap-2 disabled:opacity-60"
          >
            {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
            Permanently Delete
          </button>
        </div>
      </Modal>
    </div>
  );
}
