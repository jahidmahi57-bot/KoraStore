import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  LayoutDashboard,
  Package,
  PlusCircle,
  Tags,
  BarChart3,
  Users,
  MessageSquare,
  Bell,
  Flag,
  ScrollText,
  ShieldCheck,
  Settings,
  ArrowLeft,
  Loader2,
  Trash2,
  Pencil,
  Eye,
  EyeOff,
  LogOut,
  Search,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Menu,
  X,
  Check,
  Ban,
  ExternalLink,
  Clock,
  MoreHorizontal,
  ShieldAlert,
  RotateCcw,
  Save,
  Power,
  Download,
  Code2,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { useApp } from '../AppContext';
import { AdminAuthGate } from './AdminAuthGate';
import { AdminAppEditor } from './AdminAppEditor';
import { AppIcon, BrandMark, EmptyState, StarRating, Modal } from '../ui/Primitives';
import {
  subscribeAllAppsAdmin,
  subscribeAllReportsAdmin,
  subscribeStoreSettings,
  saveStoreSettingsAdmin,
  fetchCategories,
  fetchAllUsersAdmin,
  fetchAllDevelopersAdmin,
  fetchAllDownloadsAdmin,
  fetchAllReviewsAdmin,
  fetchActivityLogsAdmin,
  fetchNotificationsForUser,
  reviewAppDecisionAdmin,
  deleteAppListingAdmin,
  saveCategoryAdmin,
  toggleCategoryEnabledAdmin,
  deleteCategoryAdmin,
  setUserStatusAdmin,
  toggleReviewVisibilityAdmin,
  deleteReview,
  sendNotificationAdmin,
  deleteNotificationAdmin,
  updateReportAdmin,
  incrementAdminSessionEpoch,
  LEGACY_PLAY_STARTER_IDS,
  removeLegacyPlayStoreAppsAdmin,
  initializeCategoriesOnlyAdmin,
  DEFAULT_STORE_SETTINGS,
  recordSecurityScanAdmin,
} from '../../lib/dataService';
import { revokeAllAdminSessions, fetchAdminSessionStatus, type AdminSessionStatus } from '../../lib/adminApi';
import { slugifyCategory, formatTimestamp, getPrimaryDownloadUrl } from '../../lib/validation';
import {
  APP_STATUS_LABELS,
  type AdminSection,
  type AppListing,
  type AppStatus,
  type Category,
  type UserProfile,
  type DeveloperProfile,
  type DownloadRecord,
  type StoreSettings,
  type Review,
  type Report,
  type ReportStatus,
  type ActivityLog,
  type NotificationItem,
  type NotificationType,
} from '../../types/marketplace';

interface SystemServiceStatus {
  ok?: boolean;
  emailDeliveryConfigured?: boolean;
  resendKeyPresent?: boolean;
  otpFromEmailConfigured?: boolean;
  virusTotalConfigured?: boolean;
  aabConversionAvailable?: boolean;
  apkBinaryParserAvailable?: boolean;
  nativeAndroidInstaller?: boolean;
  fcmPushConfigured?: boolean;
}

const STATUS_BADGE_CLASS: Record<AppStatus, string> = {
  published: 'bg-[#20C997]/15 text-[#20C997] border-[#20C997]/30',
  approved: 'bg-[#20C997]/15 text-[#20C997] border-[#20C997]/30',
  pending: 'bg-[#FFB547]/15 text-[#FFB547] border-[#FFB547]/30',
  under_review: 'bg-[#36C5F0]/15 text-[#36C5F0] border-[#36C5F0]/30',
  changes_requested: 'bg-[#FFB547]/15 text-[#FFB547] border-[#FFB547]/30',
  draft: 'bg-slate-500/15 text-[#AAB8CC] border-[#293750]',
  rejected: 'bg-[#F05A71]/15 text-[#F05A71] border-[#F05A71]/30',
  suspended: 'bg-[#F05A71]/15 text-[#F05A71] border-[#F05A71]/30',
  removed: 'bg-[#F05A71]/15 text-[#F05A71] border-[#F05A71]/30',
  unpublished: 'bg-slate-500/15 text-[#AAB8CC] border-[#293750]',
};

export function AdminDashboard() {
  return (
    <AdminAuthGate>
      <AdminConsoleInner />
    </AdminAuthGate>
  );
}

function AdminConsoleInner() {
  const {
    adminSection,
    setAdminSection,
    editingAppId,
    setEditingAppId,
    setMode,
    refreshMarketplaceData,
    user,
    notify,
    logout,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [apps, setApps] = useState<AppListing[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [developers, setDevelopers] = useState<DeveloperProfile[]>([]);
  const [downloads, setDownloads] = useState<DownloadRecord[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [securityStatus, setSecurityStatus] = useState<AdminSessionStatus | null>(null);
  const [systemStatus, setSystemStatus] = useState<SystemServiceStatus | null>(null);
  const [initializing, setInitializing] = useState(false);

  // Store Settings state
  const [storeForm, setStoreForm] = useState<Omit<StoreSettings, 'updatedAt'>>(DEFAULT_STORE_SETTINGS);
  const [savingSettings, setSavingSettings] = useState(false);

  // Filters & forms
  const [appSearch, setAppSearch] = useState('');
  const [appStatusFilter, setAppStatusFilter] = useState<'all' | AppStatus>('all');
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catIconKey, setCatIconKey] = useState('layers');
  const [catOrder, setCatOrder] = useState(1);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);

  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');
  const [notifType, setNotifType] = useState<NotificationType>('release');
  const [notifRecipient, setNotifRecipient] = useState('all');
  const [notifAppId, setNotifAppId] = useState('');

  const [reportDrafts, setReportDrafts] = useState<Record<string, { status: ReportStatus; note: string }>>({});

  // App Review Workspace modal state
  const [reviewTarget, setReviewTarget] = useState<AppListing | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [moderating, setModerating] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [c, u, devs, dls, rev, lg, ntf, sec, sys] = await Promise.all([
        fetchCategories(),
        fetchAllUsersAdmin(),
        fetchAllDevelopersAdmin(),
        fetchAllDownloadsAdmin(),
        fetchAllReviewsAdmin(),
        fetchActivityLogsAdmin(),
        fetchNotificationsForUser(user?.uid),
        fetchAdminSessionStatus().catch(() => null),
        fetch('/api/system/status').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      setCategories(c);
      setUsers(u);
      setDevelopers(devs);
      setDownloads(dls);
      setReviews(rev);
      setLogs(lg);
      setNotifications(ntf);
      if (sec) setSecurityStatus(sec);
      if (sys) setSystemStatus(sys);
    } catch (err) {
      notify((err as Error).message || 'Failed to load admin data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [user?.uid, notify]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const unsubApps = subscribeAllAppsAdmin(
      (liveApps) => {
        setApps(liveApps);
        setLoading(false);
      },
      (err) => {
        notify(err.message || 'Live apps feed error.', 'error');
      }
    );
    const unsubReports = subscribeAllReportsAdmin((liveReports) => {
      setReports(liveReports);
      setReportDrafts((prev) => {
        const next = { ...prev };
        liveReports.forEach((r) => {
          if (!next[r.id]) {
            next[r.id] = { status: r.status, note: r.adminNote || '' };
          }
        });
        return next;
      });
    });
    const unsubSettings = subscribeStoreSettings((s) => {
      setStoreForm({
        storeName: s.storeName,
        storeDescription: s.storeDescription,
        contactEmail: s.contactEmail,
        supportUrl: s.supportUrl,
        privacyPolicyUrl: s.privacyPolicyUrl,
        termsUrl: s.termsUrl,
        maxUploadSizeMb: s.maxUploadSizeMb,
        maintenanceMode: s.maintenanceMode,
        maintenanceMessage: s.maintenanceMessage,
      });
    });
    return () => {
      unsubApps();
      unsubReports();
      unsubSettings();
    };
  }, [notify]);

  const pendingCount = apps.filter((a) => a.status === 'pending' || a.status === 'under_review').length;
  const publishedCount = apps.filter((a) => a.status === 'published').length;
  const draftCount = apps.filter((a) => a.status === 'draft').length;
  const openReportsCount = reports.filter((r) => r.status === 'open' || r.status === 'reviewing').length;

  const navItems: { id: AdminSection; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'overview', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'apps', label: 'Applications', icon: <Package className="w-4 h-4" />, badge: pendingCount || undefined },
    { id: 'app-editor', label: 'Add / Edit App', icon: <PlusCircle className="w-4 h-4" /> },
    { id: 'categories', label: 'Categories', icon: <Tags className="w-4 h-4" /> },
    { id: 'analytics', label: 'Analytics', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'users', label: 'Users & Devs', icon: <Users className="w-4 h-4" /> },
    { id: 'reviews', label: 'Reviews', icon: <MessageSquare className="w-4 h-4" /> },
    { id: 'notifications', label: 'Notifications', icon: <Bell className="w-4 h-4" /> },
    { id: 'reports', label: 'Reports & Support', icon: <Flag className="w-4 h-4" />, badge: openReportsCount || undefined },
    { id: 'logs', label: 'Activity Logs', icon: <ScrollText className="w-4 h-4" /> },
    { id: 'security', label: 'Security & System', icon: <ShieldCheck className="w-4 h-4" /> },
    { id: 'store-settings', label: 'Store Settings', icon: <Settings className="w-4 h-4" /> },
  ];

  const categoryChartData = useMemo(
    () =>
      categories.map((c) => ({
        name: c.name.length > 10 ? `${c.name.slice(0, 10)}…` : c.name,
        apps: apps.filter((a) => a.categoryId === c.id).length,
      })),
    [categories, apps]
  );

  const statusChartData = useMemo(() => {
    const keys: AppStatus[] = ['published', 'pending', 'under_review', 'changes_requested', 'draft', 'rejected', 'suspended'];
    return keys
      .map((k) => ({
        name: APP_STATUS_LABELS[k],
        count: apps.filter((a) => a.status === k).length,
      }))
      .filter((item) => item.count > 0);
  }, [apps]);

  const dailyDownloadsChartData = useMemo(() => {
    const counts = new Map<string, number>();
    downloads.forEach((d) => {
      if (!d.createdAt?.seconds) return;
      const key = new Date(d.createdAt.seconds * 1000).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return Array.from(counts.entries())
      .slice(0, 14)
      .reverse()
      .map(([day, count]) => ({ day, count }));
  }, [downloads]);

  const filteredApps = useMemo(() => {
    const q = appSearch.trim().toLowerCase();
    return apps.filter((a) => {
      if (appStatusFilter !== 'all' && a.status !== appStatusFilter) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.packageName.toLowerCase().includes(q) ||
        a.developerName.toLowerCase().includes(q) ||
        (a.submitterEmail || '').toLowerCase().includes(q)
      );
    });
  }, [apps, appSearch, appStatusFilter]);

  const editingApp = editingAppId ? apps.find((a) => a.id === editingAppId) || null : null;
  const legacyStarterCount = apps.filter((a) =>
    (LEGACY_PLAY_STARTER_IDS as readonly string[]).includes(a.id)
  ).length;

  const openReviewWorkspace = (app: AppListing) => {
    setReviewTarget(app);
    setReviewNote(app.rejectionNote || '');
  };

  const handleReviewDecision = async (status: AppStatus) => {
    if (!reviewTarget) return;
    setModerating(true);
    try {
      await reviewAppDecisionAdmin({
        appId: reviewTarget.id,
        appName: reviewTarget.name,
        creatorUid: reviewTarget.createdBy,
        status,
        note: reviewNote,
      });
      await recordSecurityScanAdmin({
        appId: reviewTarget.id,
        versionCode: reviewTarget.versionCode || 1,
        sha256: reviewTarget.sha256 || '',
        fileFormat: reviewTarget.sourceType || 'direct',
        status: reviewTarget.scanStatus || 'unavailable',
        scannerName: 'none-configured',
        summary: `Manual admin review decision: ${status}${reviewNote ? ` — ${reviewNote.slice(0, 180)}` : ''}`,
      });
      notify(`"${reviewTarget.name}" moved to ${APP_STATUS_LABELS[status]}.`, 'success');
      setReviewTarget(null);
      setReviewNote('');
      await Promise.all([loadAll(), refreshMarketplaceData()]);
    } catch (err) {
      notify((err as Error).message || 'Failed to update review decision.', 'error');
    } finally {
      setModerating(false);
    }
  };

  const handleInitStarter = async () => {
    setInitializing(true);
    try {
      const res = await initializeCategoriesOnlyAdmin();
      await Promise.all([loadAll(), refreshMarketplaceData()]);
      notify(`Initialized ${res.categoriesAdded} empty standard categories (0 apps added).`, 'success');
    } catch (err) {
      notify((err as Error).message || 'Failed to initialize categories.', 'error');
    } finally {
      setInitializing(false);
    }
  };

  const handleRemoveLegacyApps = async () => {
    setInitializing(true);
    try {
      const removed = await removeLegacyPlayStoreAppsAdmin();
      await Promise.all([loadAll(), refreshMarketplaceData()]);
      notify(`Deleted ${removed} old starter app(s) from the database.`, 'info');
    } catch (err) {
      notify((err as Error).message || 'Failed to remove old starter apps.', 'error');
    } finally {
      setInitializing(false);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const slug = slugifyCategory(catName);
    if (catName.trim().length < 2 || slug.length < 2) {
      notify('Enter a valid category name.', 'error');
      return;
    }
    try {
      await saveCategoryAdmin({
        id: editingCatId || undefined,
        name: catName,
        slug,
        description: catDesc,
        iconKey: catIconKey,
        displayOrder: Number(catOrder) || 0,
      });
      setCatName('');
      setCatDesc('');
      setCatIconKey('layers');
      setCatOrder(categories.length + 1);
      setEditingCatId(null);
      await Promise.all([loadAll(), refreshMarketplaceData()]);
      notify(editingCatId ? 'Category updated.' : 'Category created.', 'success');
    } catch (err) {
      notify((err as Error).message || 'Failed to save category.', 'error');
    }
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (notifTitle.trim().length < 2 || notifMessage.trim().length < 2) {
      notify('Title and message are required.', 'error');
      return;
    }
    try {
      await sendNotificationAdmin({
        recipientId: notifRecipient,
        title: notifTitle,
        message: notifMessage,
        type: notifType,
        relatedAppId: notifAppId,
      });
      setNotifTitle('');
      setNotifMessage('');
      setNotifAppId('');
      await Promise.all([loadAll(), refreshMarketplaceData()]);
      notify('Notification delivered to Firestore.', 'success');
    } catch (err) {
      notify((err as Error).message || 'Could not send notification.', 'error');
    }
  };

  const handleSaveStoreSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (storeForm.storeName.trim().length < 2) {
      notify('Store name must be at least 2 characters.', 'error');
      return;
    }
    for (const urlField of [storeForm.supportUrl, storeForm.privacyPolicyUrl, storeForm.termsUrl]) {
      if (urlField.trim() && !urlField.trim().startsWith('https://')) {
        notify('All store URLs must start with https://', 'error');
        return;
      }
    }
    setSavingSettings(true);
    try {
      await saveStoreSettingsAdmin(storeForm);
      notify('Store settings saved to database.', 'success');
    } catch (err) {
      notify((err as Error).message || 'Failed to save store settings.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleRevokeAll = async () => {
    try {
      await revokeAllAdminSessions();
      if (user) {
        await incrementAdminSessionEpoch(user.uid).catch(() => {});
      }
      await logout();
    } catch (err) {
      notify((err as Error).message || 'Could not revoke sessions.', 'error');
    }
  };

  const mobileTabs: { id: AdminSection | 'more'; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'overview', label: 'Dashboard', icon: <LayoutDashboard className="w-5 h-5" /> },
    { id: 'apps', label: 'Apps', icon: <Package className="w-5 h-5" />, badge: pendingCount || undefined },
    { id: 'users', label: 'Users', icon: <Users className="w-5 h-5" /> },
    { id: 'reports', label: 'Reports', icon: <Flag className="w-5 h-5" />, badge: openReportsCount || undefined },
    { id: 'more', label: 'More', icon: <MoreHorizontal className="w-5 h-5" /> },
  ];

  return (
    <div className="min-h-screen flex bg-[#080B18] text-[#F8FAFF] overflow-x-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-[#293750] bg-[#0D1424] p-4 sticky top-0 h-screen">
        <div className="px-2 pb-4 mb-3 border-b border-[#293750] flex items-center gap-2.5">
          <BrandMark className="w-9 h-9" />
          <div className="min-w-0">
            <p className="font-display text-base font-bold text-[#F8FAFF] truncate">KoraStore Admin</p>
            <p className="text-xs text-[#AAB8CC] truncate">{user?.email}</p>
          </div>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto">
          {navItems.map((item) => {
            const active = adminSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'app-editor' && adminSection !== 'app-editor') {
                    setEditingAppId(null);
                  }
                  setAdminSection(item.id);
                }}
                className={`w-full px-3 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2.5 transition-colors text-left ${
                  active
                    ? 'nova-gradient-primary text-white shadow-sm'
                    : 'text-[#AAB8CC] hover:bg-[#192640] hover:text-[#F8FAFF]'
                }`}
              >
                {item.icon}
                <span className="truncate flex-1">{item.label}</span>
                {item.badge !== undefined && (
                  <span className={`text-xs font-semibold tabular-nums ${active ? 'text-white' : 'text-[#FFB547]'}`}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="pt-3 mt-3 border-t border-[#293750] space-y-1">
          <button
            type="button"
            onClick={() => setMode('marketplace')}
            className="w-full px-3 py-2 rounded-xl text-xs font-medium text-[#AAB8CC] hover:bg-[#192640] hover:text-[#F8FAFF] flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Storefront
          </button>
          <button
            type="button"
            onClick={logout}
            className="w-full px-3 py-2 rounded-xl text-xs font-medium text-[#F05A71] hover:bg-[#F05A71]/10 flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile More Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-72 max-w-[85vw] bg-[#0D1424] border-l border-[#293750] p-4 flex flex-col h-full">
            <div className="flex items-center justify-between pb-4 mb-3 border-b border-[#293750]">
              <span className="font-display font-bold text-[#F8FAFF]">Admin Sections</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="p-1.5 rounded-lg text-[#AAB8CC] hover:bg-[#192640]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'app-editor') setEditingAppId(null);
                    setAdminSection(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full px-3 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2.5 text-left ${
                    adminSection === item.id
                      ? 'nova-gradient-primary text-white'
                      : 'text-[#AAB8CC] hover:bg-[#192640]'
                  }`}
                >
                  {item.icon}
                  <span className="flex-1">{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="text-xs font-semibold tabular-nums text-[#FFB547]">{item.badge}</span>
                  )}
                </button>
              ))}
            </nav>
            <div className="pt-3 mt-3 border-t border-[#293750] space-y-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setMode('marketplace');
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-[#293750] text-xs font-medium text-[#F8FAFF] flex items-center justify-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Storefront
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  logout();
                }}
                className="w-full px-3 py-2.5 rounded-xl bg-[#F05A71]/15 text-[#F05A71] text-xs font-semibold flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col pb-20 lg:pb-0">
        <header className="sticky top-0 z-20 h-16 px-4 sm:px-6 border-b border-[#293750] bg-[#0D1424]/95 backdrop-blur-md flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl text-[#AAB8CC] hover:bg-[#192640]"
              aria-label="Open admin menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="truncate">
              <p className="text-[11px] uppercase tracking-wider text-[#36C5F0] font-semibold">Owner Admin</p>
              <h1 className="font-display text-base font-bold text-[#F8FAFF] truncate">
                {navItems.find((n) => n.id === adminSection)?.label}
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {storeForm.maintenanceMode && (
              <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFB547]/15 border border-[#FFB547]/30 text-[#FFB547] text-[11px] font-semibold">
                <Power className="w-3 h-3" />
                Maintenance
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                setEditingAppId(null);
                setAdminSection('app-editor');
              }}
              className="px-3.5 py-2 rounded-xl nova-gradient-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <PlusCircle className="w-4 h-4" />
              New App
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full">
          {loading ? (
            <div className="py-20 flex justify-center">
              <Loader2 className="w-7 h-7 animate-spin text-[#36C5F0]" />
            </div>
          ) : (
            <div key={adminSection} className="kora-screen-enter">
              {/* OVERVIEW / DASHBOARD */}
              {adminSection === 'overview' && (
                <div className="space-y-6">
                  {legacyStarterCount > 0 && (
                    <div className="rounded-2xl border border-[#F05A71]/40 bg-[#F05A71]/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <h2 className="font-display text-sm font-semibold text-[#F8FAFF]">
                          {legacyStarterCount} old starter app(s) detected
                        </h2>
                        <p className="text-xs text-[#AAB8CC] mt-0.5">
                          Remove pre-seeded external apps so KoraStore only shows real apps submitted directly here.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={initializing}
                        onClick={handleRemoveLegacyApps}
                        className="px-4 py-2 rounded-xl bg-[#F05A71] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        {initializing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                        Delete Old Starter Apps
                      </button>
                    </div>
                  )}

                  {categories.length === 0 && (
                    <div className="rounded-2xl border border-[#2864F0]/40 bg-[#151F35] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <h2 className="font-display text-base font-semibold text-[#F8FAFF]">
                          No categories initialized yet
                        </h2>
                        <p className="text-xs text-[#AAB8CC] mt-1">
                          Create all 14 standard empty categories (0 apps added) so developers can start publishing for free.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={initializing}
                        onClick={handleInitStarter}
                        className="px-4 py-2.5 rounded-xl nova-gradient-primary text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                      >
                        {initializing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                        Create 14 Empty Categories
                      </button>
                    </div>
                  )}

                  {pendingCount > 0 && (
                    <div className="rounded-2xl border border-[#FFB547]/40 bg-[#FFB547]/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-start gap-3">
                        <Clock className="w-5 h-5 text-[#FFB547] shrink-0 mt-0.5" />
                        <div>
                          <h2 className="font-display text-sm font-semibold text-[#F8FAFF]">
                            {pendingCount} submission{pendingCount === 1 ? '' : 's'} waiting in review queue
                          </h2>
                          <p className="text-xs text-[#AAB8CC] mt-0.5">
                            Inspect SHA-256 hashes, permissions, data safety declarations, and screenshots before publishing.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setAppStatusFilter('pending');
                          setAdminSection('apps');
                        }}
                        className="px-4 py-2 rounded-xl bg-[#FFB547] text-[#080B18] text-xs font-bold whitespace-nowrap shrink-0"
                      >
                        Open Queue ({pendingCount})
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                    {[
                      { label: 'Total Apps', val: apps.length, accent: 'text-[#F8FAFF]' },
                      { label: 'Published', val: publishedCount, accent: 'text-[#20C997]' },
                      { label: 'Review Queue', val: pendingCount, accent: 'text-[#FFB547]' },
                      { label: 'Users', val: users.length, accent: 'text-[#36C5F0]' },
                      { label: 'Developers', val: developers.length, accent: 'text-[#A78BFA]' },
                      { label: 'Downloads', val: downloads.length, accent: 'text-[#20C997]' },
                    ].map((kpi) => (
                      <div key={kpi.label} className="rounded-2xl border border-[#293750] bg-[#151F35] p-4">
                        <p className="text-[11px] text-[#AAB8CC]">{kpi.label}</p>
                        <p className={`text-2xl font-bold font-display mt-1 tabular-nums ${kpi.accent}`}>{kpi.val}</p>
                      </div>
                    ))}
                  </div>

                  {/* Real Category Distribution Chart */}
                  <div className="rounded-2xl border border-[#293750] bg-[#151F35] p-5 sm:p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="font-display text-base font-semibold text-[#F8FAFF]">Listings by Category</h2>
                      <span className="text-[11px] text-[#AAB8CC]">Live Firestore data</span>
                    </div>
                    {categoryChartData.length === 0 ? (
                      <p className="text-sm text-[#AAB8CC] py-8 text-center">
                        Initialize categories to visualize catalog distribution.
                      </p>
                    ) : (
                      <div className="h-60 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={categoryChartData}>
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(41,55,80,0.6)" />
                            <XAxis dataKey="name" tick={{ fill: '#AAB8CC', fontSize: 11 }} axisLine={false} tickLine={false} />
                            <YAxis allowDecimals={false} tick={{ fill: '#AAB8CC', fontSize: 11 }} axisLine={false} tickLine={false} />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: '#192640',
                                border: '1px solid #293750',
                                borderRadius: '12px',
                                color: '#F8FAFF',
                                fontSize: '12px',
                              }}
                            />
                            <Bar dataKey="apps" fill="#2864F0" radius={[6, 6, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ANALYTICS */}
              {adminSection === 'analytics' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    {[
                      { label: 'Total Downloads Logged', val: downloads.length, sub: 'Real download events' },
                      { label: 'Total App Page Opens', val: apps.reduce((acc, a) => acc + (a.clickCount || 0), 0), sub: 'Across all listings' },
                      { label: 'Registered Developers', val: developers.length, sub: 'Free developer accounts' },
                      { label: 'Visible / Total Reviews', val: `${reviews.filter((r) => r.status === 'visible').length} / ${reviews.length}`, sub: 'Community feedback' },
                    ].map((card) => (
                      <div key={card.label} className="rounded-2xl border border-[#293750] bg-[#151F35] p-5">
                        <p className="text-xs text-[#AAB8CC]">{card.label}</p>
                        <p className="text-2xl font-bold font-display text-[#F8FAFF] mt-1 tabular-nums">{card.val}</p>
                        <p className="text-[11px] text-[#36C5F0] mt-1">{card.sub}</p>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="rounded-2xl border border-[#293750] bg-[#151F35] p-5">
                      <h2 className="font-display text-sm font-semibold text-[#F8FAFF] mb-4 flex items-center gap-2">
                        <Download className="w-4 h-4 text-[#20C997]" />
                        Recent Daily Downloads
                      </h2>
                      {dailyDownloadsChartData.length === 0 ? (
                        <p className="text-xs text-[#AAB8CC] py-10 text-center">No download events recorded yet.</p>
                      ) : (
                        <div className="h-56 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={dailyDownloadsChartData}>
                              <CartesianGrid strokeDasharray="3 3" stroke="rgba(41,55,80,0.6)" />
                              <XAxis dataKey="day" tick={{ fill: '#AAB8CC', fontSize: 11 }} axisLine={false} tickLine={false} />
                              <YAxis allowDecimals={false} tick={{ fill: '#AAB8CC', fontSize: 11 }} axisLine={false} tickLine={false} />
                              <Tooltip
                                contentStyle={{
                                  backgroundColor: '#192640',
                                  border: '1px solid #293750',
                                  borderRadius: '12px',
                                  color: '#F8FAFF',
                                  fontSize: '12px',
                                }}
                              />
                              <Bar dataKey="count" fill="#20C997" radius={[6, 6, 0, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      )}
                    </div>

                    <div className="rounded-2xl border border-[#293750] bg-[#151F35] p-5">
                      <h2 className="font-display text-sm font-semibold text-[#F8FAFF] mb-4 flex items-center gap-2">
                        <Package className="w-4 h-4 text-[#A78BFA]" />
                        Apps by Review Status
                      </h2>
                      {statusChartData.length === 0 ? (
                        <p className="text-xs text-[#AAB8CC] py-10 text-center">No apps submitted yet.</p>
                      ) : (
                        <div className="h-56 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={statusChartData}>
                              <CartesianGrid strokeDasharray="3 3" stroke="rgba(41,55,80,0.6)" />
                              <XAxis dataKey="name" tick={{ fill: '#AAB8CC', fontSize: 11 }} axisLine={false} tickLine={false} />
                              <YAxis allowDecimals={false} tick={{ fill: '#AAB8CC', fontSize: 11 }} axisLine={false} tickLine={false} />
                              <Tooltip
                                contentStyle={{
                                  backgroundColor: '#192640',
                                  border: '1px solid #293750',
                                  borderRadius: '12px',
                                  color: '#F8FAFF',
                                  fontSize: '12px',
                                }}
                              />
                              <Bar dataKey="count" fill="#7957F5" radius={[6, 6, 0, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* APPLICATIONS TABLE */}
              {adminSection === 'apps' && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-[#AAB8CC] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={appSearch}
                        onChange={(e) => setAppSearch(e.target.value)}
                        placeholder="Search listings, package names, or developer email..."
                        className="w-full h-10 pl-10 pr-4 rounded-xl border border-[#293750] bg-[#0B1220] text-sm text-[#F8FAFF] placeholder:text-[#AAB8CC]/60"
                      />
                    </div>
                    <select
                      value={appStatusFilter}
                      onChange={(e) => setAppStatusFilter(e.target.value as typeof appStatusFilter)}
                      className="h-10 px-3 rounded-xl border border-[#293750] bg-[#0B1220] text-sm text-[#F8FAFF]"
                    >
                      <option value="all">All statuses</option>
                      {(Object.keys(APP_STATUS_LABELS) as AppStatus[]).map((st) => (
                        <option key={st} value={st}>
                          {APP_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </div>

                  {filteredApps.length === 0 ? (
                    <EmptyState
                      icon={<Package className="w-6 h-6" />}
                      title="No applications found"
                      description="No apps match your current filter. Developers can publish for free anytime."
                      actionLabel="Add Application"
                      onAction={() => {
                        setEditingAppId(null);
                        setAdminSection('app-editor');
                      }}
                    />
                  ) : (
                    <div className="space-y-3">
                      {filteredApps.map((app) => {
                        const primaryLink = getPrimaryDownloadUrl(app);
                        return (
                          <div
                            key={app.id}
                            className="rounded-2xl border border-[#293750] bg-[#151F35] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                          >
                            <div className="flex items-start gap-3 min-w-0">
                              <AppIcon src={app.iconUrl} name={app.name} size="md" />
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="font-semibold text-sm text-[#F8FAFF] truncate">{app.name}</p>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${STATUS_BADGE_CLASS[app.status]}`}
                                  >
                                    {APP_STATUS_LABELS[app.status]}
                                  </span>
                                </div>
                                <p className="text-xs text-[#AAB8CC] font-mono truncate">
                                  {app.packageName} · v{app.version} ({app.versionCode || 1})
                                </p>
                                <p className="text-[11px] text-[#AAB8CC]/80 truncate">
                                  {app.categoryName} · {app.developerName}
                                  {app.submitterEmail ? ` · ${app.submitterEmail}` : ''} · {app.clickCount} opens
                                </p>
                                {primaryLink && (
                                  <a
                                    href={primaryLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[11px] text-[#36C5F0] hover:underline"
                                  >
                                    <ExternalLink className="w-3 h-3" />
                                    Verify Download Link
                                  </a>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => openReviewWorkspace(app)}
                                className="px-3 py-1.5 rounded-xl nova-gradient-primary text-white text-xs font-semibold inline-flex items-center gap-1.5"
                              >
                                <ShieldCheck className="w-3.5 h-3.5" />
                                Review
                              </button>
                              <button
                                type="button"
                                title="Edit listing"
                                onClick={() => {
                                  setEditingAppId(app.id);
                                  setAdminSection('app-editor');
                                }}
                                className="p-2 rounded-xl border border-[#293750] text-[#AAB8CC] hover:text-[#F8FAFF] hover:bg-[#192640]"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                title="Delete listing"
                                onClick={async () => {
                                  await deleteAppListingAdmin(app.id, app.name);
                                  await loadAll();
                                  notify(`Deleted ${app.name}.`, 'info');
                                }}
                                className="p-2 rounded-xl border border-[#293750] text-[#F05A71] hover:bg-[#F05A71]/15"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* APP EDITOR */}
              {adminSection === 'app-editor' && (
                <AdminAppEditor
                  existingApp={editingApp}
                  categories={categories}
                  notify={notify}
                  onCancel={() => {
                    setEditingAppId(null);
                    setAdminSection('apps');
                  }}
                  onSaved={async () => {
                    setEditingAppId(null);
                    await Promise.all([loadAll(), refreshMarketplaceData()]);
                    setAdminSection('apps');
                  }}
                />
              )}

              {/* CATEGORIES */}
              {adminSection === 'categories' && (
                <div className="space-y-6">
                  {categories.length === 0 && (
                    <div className="rounded-2xl border border-[#2864F0]/40 bg-[#151F35] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <h2 className="font-display text-sm font-semibold text-[#F8FAFF]">Quick Setup</h2>
                        <p className="text-xs text-[#AAB8CC] mt-0.5">
                          Initialize all 14 standard empty categories (0 apps added).
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={initializing}
                        onClick={handleInitStarter}
                        className="px-4 py-2 rounded-xl nova-gradient-primary text-white text-xs font-semibold inline-flex items-center gap-2 shrink-0"
                      >
                        {initializing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                        Initialize 14 Empty Categories
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <form
                      onSubmit={handleSaveCategory}
                      className="rounded-2xl border border-[#293750] bg-[#151F35] p-5 space-y-4 h-fit"
                    >
                      <h2 className="font-display text-base font-semibold text-[#F8FAFF]">
                        {editingCatId ? 'Edit Category' : 'Add Category'}
                      </h2>
                      <input
                        type="text"
                        required
                        maxLength={48}
                        value={catName}
                        onChange={(e) => setCatName(e.target.value)}
                        placeholder="Category name"
                        className="w-full h-10 px-3 rounded-xl border border-[#293750] bg-[#0B1220] text-sm text-[#F8FAFF]"
                      />
                      <textarea
                        rows={3}
                        maxLength={240}
                        value={catDesc}
                        onChange={(e) => setCatDesc(e.target.value)}
                        placeholder="Short description"
                        className="w-full p-3 rounded-xl border border-[#293750] bg-[#0B1220] text-sm text-[#F8FAFF]"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={catIconKey}
                          onChange={(e) => setCatIconKey(e.target.value)}
                          className="h-10 px-2 rounded-xl border border-[#293750] bg-[#0B1220] text-xs text-[#F8FAFF]"
                        >
                          <option value="layers">Layers</option>
                          <option value="briefcase">Productivity</option>
                          <option value="shield">Privacy / Utilities</option>
                          <option value="music">Music</option>
                          <option value="compass">Lifestyle</option>
                          <option value="activity">Health</option>
                          <option value="wrench">Tools</option>
                          <option value="gamepad">Games</option>
                          <option value="camera">Photography</option>
                          <option value="book">Education</option>
                          <option value="smartphone">Entertainment / Video</option>
                        </select>
                        <input
                          type="number"
                          min={0}
                          max={999}
                          value={catOrder}
                          onChange={(e) => setCatOrder(Number(e.target.value))}
                          placeholder="Order"
                          className="h-10 px-3 rounded-xl border border-[#293750] bg-[#0B1220] text-sm text-[#F8FAFF]"
                        />
                      </div>
                      <div className="flex gap-2">
                        <button type="submit" className="flex-1 h-10 rounded-xl nova-gradient-primary text-white text-sm font-semibold">
                          {editingCatId ? 'Update' : 'Create'}
                        </button>
                        {editingCatId && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCatId(null);
                              setCatName('');
                              setCatDesc('');
                            }}
                            className="px-3 h-10 rounded-xl border border-[#293750] text-xs text-[#AAB8CC]"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </form>

                    <div className="lg:col-span-2 rounded-2xl border border-[#293750] bg-[#151F35] divide-y divide-[#293750]">
                      {categories.length === 0 ? (
                        <p className="p-8 text-sm text-[#AAB8CC] text-center">No categories yet.</p>
                      ) : (
                        categories.map((c) => {
                          const isEnabled = c.enabled !== false;
                          return (
                            <div key={c.id} className="p-4 flex items-center justify-between gap-4">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <p className="text-sm font-semibold text-[#F8FAFF] truncate">{c.name}</p>
                                  <span
                                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                                      isEnabled
                                        ? 'bg-[#20C997]/15 text-[#20C997] border-[#20C997]/30'
                                        : 'bg-[#F05A71]/15 text-[#F05A71] border-[#F05A71]/30'
                                    }`}
                                  >
                                    {isEnabled ? 'Enabled' : 'Disabled'}
                                  </span>
                                </div>
                                <p className="text-xs text-[#AAB8CC] truncate mt-0.5">
                                  {c.slug} · Order {c.displayOrder} · {apps.filter((a) => a.categoryId === c.id).length} apps
                                </p>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  title={isEnabled ? 'Disable category' : 'Enable category'}
                                  onClick={async () => {
                                    await toggleCategoryEnabledAdmin(c.id, c.name, !isEnabled);
                                    await Promise.all([loadAll(), refreshMarketplaceData()]);
                                    notify(`${c.name} ${!isEnabled ? 'enabled' : 'disabled'}.`, 'info');
                                  }}
                                  className={`p-2 rounded-lg transition-colors ${
                                    isEnabled
                                      ? 'text-[#20C997] hover:bg-[#20C997]/10'
                                      : 'text-[#AAB8CC] hover:bg-[#192640]'
                                  }`}
                                >
                                  <Power className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCatId(c.id);
                                    setCatName(c.name);
                                    setCatDesc(c.description);
                                    setCatIconKey(c.iconKey);
                                    setCatOrder(c.displayOrder);
                                  }}
                                  className="p-2 rounded-lg text-[#AAB8CC] hover:text-[#36C5F0] hover:bg-[#36C5F0]/10"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await deleteCategoryAdmin(c.id, c.name);
                                    await Promise.all([loadAll(), refreshMarketplaceData()]);
                                    notify(`Deleted ${c.name}.`, 'info');
                                  }}
                                  className="p-2 rounded-lg text-[#AAB8CC] hover:text-[#F05A71] hover:bg-[#F05A71]/10"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* USERS & DEVELOPERS */}
              {adminSection === 'users' && (
                <div className="space-y-6">
                  <div className="rounded-2xl border border-[#293750] bg-[#151F35] overflow-hidden">
                    <div className="px-5 py-4 border-b border-[#293750] flex items-center justify-between">
                      <h2 className="font-display text-sm font-semibold text-[#F8FAFF] flex items-center gap-2">
                        <Users className="w-4 h-4 text-[#36C5F0]" />
                        Registered Users ({users.length})
                      </h2>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left">
                        <thead className="border-b border-[#293750] text-xs text-[#AAB8CC]">
                          <tr>
                            <th className="px-4 py-3 font-medium">User</th>
                            <th className="px-4 py-3 font-medium">Joined</th>
                            <th className="px-4 py-3 font-medium">Status</th>
                            <th className="px-4 py-3 font-medium text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#293750]">
                          {users.length === 0 ? (
                            <tr>
                              <td colSpan={4} className="px-4 py-8 text-center text-[#AAB8CC]">
                                No registered user profiles yet.
                              </td>
                            </tr>
                          ) : (
                            users.map((u) => (
                              <tr key={u.uid}>
                                <td className="px-4 py-3">
                                  <p className="font-medium text-[#F8FAFF]">{u.displayName}</p>
                                  <p className="text-xs text-[#AAB8CC]">{u.email}</p>
                                </td>
                                <td className="px-4 py-3 text-xs text-[#AAB8CC]">{formatTimestamp(u.createdAt)}</td>
                                <td className="px-4 py-3 text-xs capitalize">
                                  <span className={u.accountStatus === 'active' ? 'text-[#20C997]' : 'text-[#F05A71]'}>
                                    {u.accountStatus}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await setUserStatusAdmin(u.uid, u.accountStatus === 'active' ? 'suspended' : 'active');
                                      await loadAll();
                                      notify('User account status updated.', 'success');
                                    }}
                                    className="px-3 py-1.5 rounded-lg border border-[#293750] text-xs text-[#F8FAFF] hover:bg-[#192640]"
                                  >
                                    {u.accountStatus === 'active' ? 'Suspend' : 'Restore'}
                                  </button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#293750] bg-[#151F35] overflow-hidden">
                    <div className="px-5 py-4 border-b border-[#293750]">
                      <h2 className="font-display text-sm font-semibold text-[#F8FAFF] flex items-center gap-2">
                        <Code2 className="w-4 h-4 text-[#A78BFA]" />
                        Registered Developers ({developers.length})
                      </h2>
                    </div>
                    {developers.length === 0 ? (
                      <p className="p-6 text-xs text-[#AAB8CC] text-center">No developer profiles registered yet.</p>
                    ) : (
                      <div className="divide-y divide-[#293750]">
                        {developers.map((dev) => (
                          <div key={dev.uid} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold text-[#F8FAFF]">{dev.displayName}</p>
                              <p className="text-xs text-[#AAB8CC]">{dev.contactEmail}</p>
                              {dev.website && (
                                <a href={dev.website} target="_blank" rel="noopener noreferrer" className="text-[11px] text-[#36C5F0] hover:underline">
                                  {dev.website}
                                </a>
                              )}
                            </div>
                            <span className="text-[11px] text-[#20C997] font-semibold">
                              {apps.filter((a) => a.createdBy === dev.uid).length} app(s)
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* REVIEWS MODERATION */}
              {adminSection === 'reviews' && (
                <div className="space-y-3">
                  {reviews.length === 0 ? (
                    <EmptyState
                      icon={<MessageSquare className="w-6 h-6" />}
                      title="No reviews submitted"
                      description="User reviews will appear here for moderation."
                    />
                  ) : (
                    reviews.map((r) => (
                      <div
                        key={r.id}
                        className="rounded-2xl border border-[#293750] bg-[#151F35] p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#AAB8CC]">
                            <span className="font-semibold text-[#F8FAFF]">{r.authorName}</span>
                            <StarRating value={r.rating} />
                            <span>·</span>
                            <span className="font-mono">{r.appId}</span>
                            <span>·</span>
                            <span className={r.status === 'visible' ? 'text-[#20C997]' : 'text-[#FFB547]'}>{r.status}</span>
                          </div>
                          {r.title && <p className="text-sm font-medium text-[#F8FAFF] mt-2">{r.title}</p>}
                          <p className="text-sm text-[#AAB8CC] mt-1">{r.body}</p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={async () => {
                              await toggleReviewVisibilityAdmin(r.id, r.appId, r.status === 'visible' ? 'hidden' : 'visible');
                              await Promise.all([loadAll(), refreshMarketplaceData()]);
                              notify('Review visibility updated.', 'success');
                            }}
                            className="p-2 rounded-lg text-[#AAB8CC] hover:text-[#36C5F0] hover:bg-[#36C5F0]/10"
                            title={r.status === 'visible' ? 'Hide review' : 'Show review'}
                          >
                            {r.status === 'visible' ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteReview(r.id, r.appId, true);
                              await Promise.all([loadAll(), refreshMarketplaceData()]);
                              notify('Review deleted.', 'info');
                            }}
                            className="p-2 rounded-lg text-[#AAB8CC] hover:text-[#F05A71] hover:bg-[#F05A71]/10"
                            title="Delete review"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* NOTIFICATIONS */}
              {adminSection === 'notifications' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <form
                    onSubmit={handleSendNotification}
                    className="rounded-2xl border border-[#293750] bg-[#151F35] p-5 space-y-4 h-fit"
                  >
                    <h2 className="font-display text-base font-semibold text-[#F8FAFF]">Send Notification</h2>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={notifTitle}
                      onChange={(e) => setNotifTitle(e.target.value)}
                      placeholder="Headline"
                      className="w-full h-10 px-3 rounded-xl border border-[#293750] bg-[#0B1220] text-sm text-[#F8FAFF]"
                    />
                    <textarea
                      required
                      rows={4}
                      maxLength={500}
                      value={notifMessage}
                      onChange={(e) => setNotifMessage(e.target.value)}
                      placeholder="Notification message"
                      className="w-full p-3 rounded-xl border border-[#293750] bg-[#0B1220] text-sm text-[#F8FAFF]"
                    />
                    <select
                      value={notifType}
                      onChange={(e) => setNotifType(e.target.value as NotificationType)}
                      className="w-full h-10 px-3 rounded-xl border border-[#293750] bg-[#0B1220] text-sm text-[#F8FAFF]"
                    >
                      <option value="release">New Release</option>
                      <option value="update">App Update</option>
                      <option value="security">Security Alert</option>
                      <option value="system">System Notice</option>
                    </select>
                    <input
                      type="text"
                      value={notifRecipient}
                      onChange={(e) => setNotifRecipient(e.target.value)}
                      placeholder="all or specific user UID"
                      className="w-full h-10 px-3 rounded-xl border border-[#293750] bg-[#0B1220] text-sm font-mono text-[#F8FAFF]"
                    />
                    <select
                      value={notifAppId}
                      onChange={(e) => setNotifAppId(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-[#293750] bg-[#0B1220] text-sm text-[#F8FAFF]"
                    >
                      <option value="">No linked app</option>
                      {apps.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                    <button type="submit" className="w-full h-10 rounded-xl nova-gradient-primary text-white text-sm font-semibold">
                      Broadcast
                    </button>
                  </form>

                  <div className="lg:col-span-2 rounded-2xl border border-[#293750] bg-[#151F35] divide-y divide-[#293750]">
                    {notifications.length === 0 ? (
                      <p className="p-8 text-sm text-[#AAB8CC] text-center">No notifications sent yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <div key={n.id} className="p-4 flex items-start justify-between gap-4">
                          <div>
                            <p className="text-xs text-[#36C5F0] capitalize">
                              {n.type} · To: <span className="font-mono">{n.recipientId}</span>
                            </p>
                            <p className="text-sm font-semibold text-[#F8FAFF] mt-0.5">{n.title}</p>
                            <p className="text-xs text-[#AAB8CC] mt-1">{n.message}</p>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteNotificationAdmin(n.id);
                              await Promise.all([loadAll(), refreshMarketplaceData()]);
                              notify('Notification deleted.', 'info');
                            }}
                            className="p-2 rounded-lg text-[#AAB8CC] hover:text-[#F05A71] hover:bg-[#F05A71]/10"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* REPORTS & SUPPORT */}
              {adminSection === 'reports' && (
                <div className="space-y-4">
                  {reports.length === 0 ? (
                    <EmptyState
                      icon={<Flag className="w-6 h-6" />}
                      title="No reports or support tickets"
                      description="User complaints, malware reports, copyright claims, and support messages will appear here."
                    />
                  ) : (
                    reports.map((rep) => {
                      const draft = reportDrafts[rep.id] || { status: rep.status, note: rep.adminNote };
                      return (
                        <div key={rep.id} className="rounded-2xl border border-[#293750] bg-[#151F35] p-5 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs text-[#AAB8CC]">
                              <span className="capitalize font-semibold text-[#36C5F0]">{rep.targetType}</span> · {rep.targetLabel} · From {rep.reporterName} · {formatTimestamp(rep.createdAt)}
                            </p>
                            <select
                              value={draft.status}
                              onChange={(e) =>
                                setReportDrafts((p) => ({ ...p, [rep.id]: { ...draft, status: e.target.value as ReportStatus } }))
                              }
                              className="h-8 px-2 rounded-lg border border-[#293750] bg-[#0B1220] text-xs text-[#F8FAFF]"
                            >
                              <option value="open">Open</option>
                              <option value="reviewing">Reviewing</option>
                              <option value="resolved">Resolved</option>
                              <option value="dismissed">Dismissed</option>
                            </select>
                          </div>
                          <p className="text-sm font-semibold text-[#F8FAFF]">{rep.reason}</p>
                          <p className="text-sm text-[#AAB8CC]">{rep.details}</p>
                          <div className="flex flex-col sm:flex-row gap-2 pt-2">
                            <input
                              type="text"
                              maxLength={600}
                              value={draft.note}
                              onChange={(e) =>
                                setReportDrafts((p) => ({ ...p, [rep.id]: { ...draft, note: e.target.value } }))
                              }
                              placeholder="Internal admin note..."
                              className="flex-1 h-9 px-3 rounded-lg border border-[#293750] bg-[#0B1220] text-xs text-[#F8FAFF]"
                            />
                            <button
                              type="button"
                              onClick={async () => {
                                await updateReportAdmin(rep.id, draft.status, draft.note);
                                await loadAll();
                                notify('Report updated.', 'success');
                              }}
                              className="px-4 h-9 rounded-lg nova-gradient-primary text-white text-xs font-semibold"
                            >
                              Save Update
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* ACTIVITY LOGS */}
              {adminSection === 'logs' && (
                <div className="rounded-2xl border border-[#293750] bg-[#151F35] overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="border-b border-[#293750] text-xs text-[#AAB8CC]">
                      <tr>
                        <th className="px-4 py-3 font-medium">Action</th>
                        <th className="px-4 py-3 font-medium">Summary</th>
                        <th className="px-4 py-3 font-medium">Actor</th>
                        <th className="px-4 py-3 font-medium">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#293750]">
                      {logs.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-4 py-8 text-center text-[#AAB8CC]">
                            No admin activity recorded yet.
                          </td>
                        </tr>
                      ) : (
                        logs.map((l) => (
                          <tr key={l.id}>
                            <td className="px-4 py-3 font-mono text-xs text-[#36C5F0]">{l.action}</td>
                            <td className="px-4 py-3 text-xs text-[#F8FAFF]">{l.summary}</td>
                            <td className="px-4 py-3 text-xs text-[#AAB8CC]">{l.actorEmail}</td>
                            <td className="px-4 py-3 text-xs text-[#AAB8CC]">{formatTimestamp(l.createdAt)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* STORE SETTINGS */}
              {adminSection === 'store-settings' && (
                <form onSubmit={handleSaveStoreSettings} className="max-w-3xl space-y-5">
                  <div className="rounded-2xl border border-[#293750] bg-[#151F35] p-5 sm:p-6 space-y-4">
                    <h2 className="font-display text-lg font-semibold text-[#F8FAFF]">Store Configuration</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs text-[#AAB8CC] mb-1.5">Store Name</label>
                        <input
                          type="text"
                          required
                          maxLength={60}
                          value={storeForm.storeName}
                          onChange={(e) => setStoreForm((p) => ({ ...p, storeName: e.target.value }))}
                          className="w-full h-11 px-3.5 rounded-xl border border-[#293750] bg-[#0B1220] text-sm text-[#F8FAFF]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#AAB8CC] mb-1.5">Contact Email</label>
                        <input
                          type="email"
                          maxLength={160}
                          value={storeForm.contactEmail}
                          onChange={(e) => setStoreForm((p) => ({ ...p, contactEmail: e.target.value }))}
                          placeholder="support@example.com"
                          className="w-full h-11 px-3.5 rounded-xl border border-[#293750] bg-[#0B1220] text-sm text-[#F8FAFF]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-[#AAB8CC] mb-1.5">Store Description</label>
                      <textarea
                        rows={2}
                        maxLength={300}
                        value={storeForm.storeDescription}
                        onChange={(e) => setStoreForm((p) => ({ ...p, storeDescription: e.target.value }))}
                        className="w-full p-3 rounded-xl border border-[#293750] bg-[#0B1220] text-sm text-[#F8FAFF]"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs text-[#AAB8CC] mb-1.5">Support URL (HTTPS)</label>
                        <input
                          type="url"
                          maxLength={500}
                          value={storeForm.supportUrl}
                          onChange={(e) => setStoreForm((p) => ({ ...p, supportUrl: e.target.value }))}
                          placeholder="https://..."
                          className="w-full h-11 px-3.5 rounded-xl border border-[#293750] bg-[#0B1220] text-sm text-[#F8FAFF]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#AAB8CC] mb-1.5">Max Upload Size (MB)</label>
                        <input
                          type="number"
                          min={1}
                          max={500}
                          value={storeForm.maxUploadSizeMb}
                          onChange={(e) => setStoreForm((p) => ({ ...p, maxUploadSizeMb: Number(e.target.value) || 100 }))}
                          className="w-full h-11 px-3.5 rounded-xl border border-[#293750] bg-[#0B1220] text-sm text-[#F8FAFF]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#AAB8CC] mb-1.5">External Privacy Policy URL (HTTPS)</label>
                        <input
                          type="url"
                          maxLength={500}
                          value={storeForm.privacyPolicyUrl}
                          onChange={(e) => setStoreForm((p) => ({ ...p, privacyPolicyUrl: e.target.value }))}
                          placeholder="https://..."
                          className="w-full h-11 px-3.5 rounded-xl border border-[#293750] bg-[#0B1220] text-sm text-[#F8FAFF]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#AAB8CC] mb-1.5">External Terms URL (HTTPS)</label>
                        <input
                          type="url"
                          maxLength={500}
                          value={storeForm.termsUrl}
                          onChange={(e) => setStoreForm((p) => ({ ...p, termsUrl: e.target.value }))}
                          placeholder="https://..."
                          className="w-full h-11 px-3.5 rounded-xl border border-[#293750] bg-[#0B1220] text-sm text-[#F8FAFF]"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#FFB547]/40 bg-[#151F35] p-5 sm:p-6 space-y-4">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <h3 className="font-display text-sm font-semibold text-[#F8FAFF]">Maintenance Mode</h3>
                        <p className="text-xs text-[#AAB8CC] mt-0.5">
                          Temporarily hides the public storefront while Owner Admins retain full access.
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-pressed={storeForm.maintenanceMode}
                        onClick={() => setStoreForm((p) => ({ ...p, maintenanceMode: !p.maintenanceMode }))}
                        className={`w-12 h-7 rounded-full p-0.5 transition-colors shrink-0 ${
                          storeForm.maintenanceMode ? 'bg-[#FFB547]' : 'bg-[#293750]'
                        }`}
                      >
                        <span
                          className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${
                            storeForm.maintenanceMode ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                    <div>
                      <label className="block text-xs text-[#AAB8CC] mb-1.5">Maintenance Notice</label>
                      <textarea
                        rows={2}
                        maxLength={400}
                        value={storeForm.maintenanceMessage}
                        onChange={(e) => setStoreForm((p) => ({ ...p, maintenanceMessage: e.target.value }))}
                        className="w-full p-3 rounded-xl border border-[#293750] bg-[#0B1220] text-sm text-[#F8FAFF]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="px-6 py-3 rounded-xl nova-gradient-primary text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60"
                  >
                    {savingSettings ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    Save Store Settings
                  </button>
                </form>
              )}

              {/* SECURITY & EXTERNAL SERVICES */}
              {adminSection === 'security' && (
                <div className="max-w-3xl space-y-5">
                  <div className="rounded-2xl border border-[#293750] bg-[#151F35] p-6 space-y-4">
                    <h2 className="font-display text-lg font-semibold text-[#F8FAFF]">Owner Admin Security Posture</h2>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="p-3.5 rounded-xl bg-[#0B1220] border border-[#293750]">
                        <dt className="text-[#AAB8CC]">Email OTP Provider</dt>
                        <dd className="mt-1 font-semibold inline-flex items-center gap-1.5">
                          <CheckCircle2 className={`w-4 h-4 ${securityStatus?.emailDeliveryConfigured ? 'text-[#20C997]' : 'text-[#FFB547]'}`} />
                          {securityStatus?.emailDeliveryConfigured
                            ? 'Configured (Resend + Sender)'
                            : securityStatus?.otpFromEmailConfigured === false
                              ? 'OTP_FROM_EMAIL missing'
                              : 'RESEND_API_KEY not set'}
                        </dd>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[#0B1220] border border-[#293750]">
                        <dt className="text-[#AAB8CC]">Secondary Passkey</dt>
                        <dd className="mt-1 font-semibold">
                          {securityStatus?.passkeySource === 'env'
                            ? 'Configured via Secret'
                            : securityStatus?.passkeySource === 'claimed'
                              ? 'Configured (scrypt hash)'
                              : 'Optional (Disabled)'}
                        </dd>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[#0B1220] border border-[#293750]">
                        <dt className="text-[#AAB8CC]">Active Session Epoch</dt>
                        <dd className="mt-1 font-mono font-semibold">{securityStatus?.sessionEpoch ?? 1}</dd>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[#0B1220] border border-[#293750]">
                        <dt className="text-[#AAB8CC]">Session Expires</dt>
                        <dd className="mt-1 font-mono">
                          {securityStatus?.expiresAt ? new Date(securityStatus.expiresAt).toLocaleTimeString() : 'Active'}
                        </dd>
                      </div>
                    </dl>

                    <div className="pt-4 border-t border-[#293750] flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-[#F05A71]">Logout from all devices</p>
                        <p className="text-xs text-[#AAB8CC] mt-0.5">
                          Invalidates all server-issued admin tokens and increments the session epoch.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleRevokeAll}
                        className="px-4 py-2.5 rounded-xl bg-[#F05A71] text-white text-xs font-semibold inline-flex items-center gap-2"
                      >
                        <LogOut className="w-4 h-4" />
                        Revoke All Sessions
                      </button>
                    </div>
                  </div>

                  {/* Honest External Services Status */}
                  <div className="rounded-2xl border border-[#293750] bg-[#151F35] p-6 space-y-4">
                    <h3 className="font-display text-base font-semibold text-[#F8FAFF]">External Services &amp; Capabilities</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      {[
                        { label: 'Firebase Auth + Firestore + Rules', ok: true, note: 'Live real-time sync active' },
                        { label: 'Web Crypto SHA-256 Checksum', ok: true, note: 'Real hash computed in browser on upload' },
                        {
                          label: 'Automated Malware Scanner',
                          ok: Boolean(systemStatus?.virusTotalConfigured),
                          note: systemStatus?.virusTotalConfigured ? 'VirusTotal configured' : 'Security scan unavailable (no API key)',
                        },
                        {
                          label: 'Email Delivery (Resend)',
                          ok: Boolean(systemStatus?.emailDeliveryConfigured),
                          note: systemStatus?.emailDeliveryConfigured ? 'Configured' : 'Not configured',
                        },
                        {
                          label: 'APK Binary Manifest Parser',
                          ok: Boolean(systemStatus?.apkBinaryParserAvailable),
                          note: 'Requires dedicated backend worker',
                        },
                        {
                          label: 'AAB → APK Conversion (bundletool)',
                          ok: Boolean(systemStatus?.aabConversionAvailable),
                          note: 'Requires Java/Linux worker (rejected cleanly)',
                        },
                        {
                          label: 'Native Android Package Installer',
                          ok: Boolean(systemStatus?.nativeAndroidInstaller),
                          note: 'Requires separate Android/Flutter APK build',
                        },
                        {
                          label: 'FCM Push Notifications',
                          ok: Boolean(systemStatus?.fcmPushConfigured),
                          note: 'In-app Firestore notifications active',
                        },
                      ].map((svc) => (
                        <div key={svc.label} className="p-3 rounded-xl bg-[#0B1220] border border-[#293750] flex items-start gap-2.5">
                          {svc.ok ? (
                            <CheckCircle2 className="w-4 h-4 text-[#20C997] shrink-0 mt-0.5" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 text-[#FFB547] shrink-0 mt-0.5" />
                          )}
                          <div>
                            <p className="font-semibold text-[#F8FAFF]">{svc.label}</p>
                            <p className="text-[#AAB8CC] mt-0.5">{svc.note}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Mobile-First 5-Tab Admin Bottom Navigation */}
      <nav
        aria-label="Admin mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-[#0D1424]/95 backdrop-blur-md border-t border-[#293750] grid grid-cols-5"
      >
        {mobileTabs.map((tab) => {
          const active = tab.id === 'more' ? mobileMenuOpen : adminSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (tab.id === 'more') {
                  setMobileMenuOpen(true);
                } else {
                  setAdminSection(tab.id);
                }
              }}
              className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-all duration-150 active:scale-95 ${
                active ? 'text-[#36C5F0]' : 'text-[#AAB8CC]'
              }`}
            >
              {active && (
                <span className="kora-nav-indicator absolute top-0 w-10 h-0.5 rounded-full bg-gradient-to-r from-[#36C5F0] to-[#7957F5]" />
              )}
              <span className={`transition-transform duration-150 ${active ? '-translate-y-0.5' : ''}`}>
                {tab.icon}
              </span>
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span className="absolute top-1.5 right-3 min-w-[16px] h-4 px-1 rounded-full bg-[#FFB547] text-[#080B18] text-[9px] font-bold flex items-center justify-center">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* APP REVIEW WORKSPACE MODAL */}
      <Modal
        open={Boolean(reviewTarget)}
        title={reviewTarget ? `Review: ${reviewTarget.name}` : 'Review App'}
        onClose={() => setReviewTarget(null)}
      >
        {reviewTarget && (
          <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1 text-xs">
            <div className="flex items-start gap-3 pb-3 border-b border-[#293750]">
              <AppIcon src={reviewTarget.iconUrl} name={reviewTarget.name} size="md" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-sm text-[#F8FAFF]">{reviewTarget.name}</p>
                <p className="font-mono text-[#AAB8CC]">{reviewTarget.packageName}</p>
                <p className="text-[#AAB8CC] mt-0.5">
                  v{reviewTarget.version} (code {reviewTarget.versionCode || 1}) · {reviewTarget.downloadSize || 'Unknown size'} · {reviewTarget.categoryName}
                </p>
              </div>
              <span className={`px-2 py-0.5 rounded-full font-semibold border shrink-0 ${STATUS_BADGE_CLASS[reviewTarget.status]}`}>
                {APP_STATUS_LABELS[reviewTarget.status]}
              </span>
            </div>

            {/* Honest Security Scan Status */}
            <div className="rounded-xl border border-[#FFB547]/35 bg-[#FFB547]/10 p-3 flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-[#FFB547] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#FFB547]">Security scan unavailable</p>
                <p className="text-[#AAB8CC] mt-0.5">
                  {reviewTarget.scanNote || 'No automated malware scanner API is configured. Manually verify the download URL and SHA-256 before publishing.'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-2.5 rounded-xl bg-[#0B1220] border border-[#293750]">
                <p className="text-[#AAB8CC]">Min Android</p>
                <p className="font-semibold text-[#F8FAFF] mt-0.5">{reviewTarget.minAndroidVersion || 'Android 8.0+'}</p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0B1220] border border-[#293750]">
                <p className="text-[#AAB8CC]">Architecture</p>
                <p className="font-semibold text-[#F8FAFF] mt-0.5">{reviewTarget.architecture || 'universal'}</p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0B1220] border border-[#293750]">
                <p className="text-[#AAB8CC]">Content Rating</p>
                <p className="font-semibold text-[#F8FAFF] mt-0.5">{reviewTarget.contentRating || 'Everyone'}</p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0B1220] border border-[#293750]">
                <p className="text-[#AAB8CC]">Target Audience</p>
                <p className="font-semibold text-[#F8FAFF] mt-0.5">{reviewTarget.targetAudience || 'General Audience'}</p>
              </div>
            </div>

            {reviewTarget.sha256 && (
              <div className="p-2.5 rounded-xl bg-[#0B1220] border border-[#293750]">
                <p className="text-[#AAB8CC]">SHA-256 Checksum</p>
                <p className="font-mono text-[11px] text-[#36C5F0] break-all mt-0.5">{reviewTarget.sha256}</p>
              </div>
            )}

            <div className="space-y-1">
              <p className="text-[#AAB8CC] font-semibold">Contact &amp; Links</p>
              <p className="text-[#F8FAFF]">Developer: {reviewTarget.developerName} · {reviewTarget.contactEmail || reviewTarget.submitterEmail || 'N/A'}</p>
              {getPrimaryDownloadUrl(reviewTarget) && (
                <a
                  href={getPrimaryDownloadUrl(reviewTarget) || undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#36C5F0] hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Inspect Download URL
                </a>
              )}
              {reviewTarget.privacyPolicyUrl && (
                <div>
                  <a
                    href={reviewTarget.privacyPolicyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#A78BFA] hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Privacy Policy
                  </a>
                </div>
              )}
            </div>

            <div>
              <p className="text-[#AAB8CC] font-semibold mb-1">Declared Permissions</p>
              <p className="text-[#F8FAFF]">
                {reviewTarget.permissionsDeclared?.length
                  ? reviewTarget.permissionsDeclared.join(', ')
                  : 'None declared'}
              </p>
            </div>

            <div>
              <p className="text-[#AAB8CC] font-semibold mb-1">Data Safety Declarations</p>
              <p className="text-[#F8FAFF]">
                {reviewTarget.dataSafetyDeclared?.length
                  ? reviewTarget.dataSafetyDeclared.join(', ')
                  : 'None declared'}
              </p>
            </div>

            <div className="flex flex-wrap gap-3 text-[11px]">
              <span className={reviewTarget.copyrightAccepted ? 'text-[#20C997]' : 'text-[#FFB547]'}>
                {reviewTarget.copyrightAccepted ? '✓ Copyright Confirmed' : '• Copyright Unconfirmed'}
              </span>
              <span className={reviewTarget.testingConfirmed ? 'text-[#20C997]' : 'text-[#FFB547]'}>
                {reviewTarget.testingConfirmed ? '✓ Device Tested Confirmed' : '• Testing Unconfirmed'}
              </span>
            </div>

            {reviewTarget.screenshots?.length > 0 && (
              <div>
                <p className="text-[#AAB8CC] font-semibold mb-1.5">Screenshots ({reviewTarget.screenshots.length})</p>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {reviewTarget.screenshots.map((shot, i) => (
                    <img
                      key={i}
                      src={shot}
                      alt={`Shot ${i + 1}`}
                      referrerPolicy="no-referrer"
                      className="h-24 w-auto rounded-lg border border-[#293750] object-cover shrink-0"
                    />
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-[#AAB8CC] font-semibold mb-1">Reviewer Note (sent to developer)</label>
              <textarea
                rows={3}
                maxLength={500}
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="Explain requested changes, rejection reason, or verification notes..."
                className="w-full p-3 rounded-xl border border-[#293750] bg-[#0B1220] text-sm text-[#F8FAFF]"
              />
            </div>

            <div className="pt-2 border-t border-[#293750] flex flex-wrap gap-2">
              <button
                type="button"
                disabled={moderating}
                onClick={() => handleReviewDecision('published')}
                className="px-3.5 py-2 rounded-xl nova-gradient-success text-white font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5" />
                Approve &amp; Publish
              </button>
              <button
                type="button"
                disabled={moderating}
                onClick={() => handleReviewDecision('under_review')}
                className="px-3 py-2 rounded-xl border border-[#36C5F0]/40 bg-[#36C5F0]/10 text-[#36C5F0] font-semibold disabled:opacity-50"
              >
                Under Review
              </button>
              <button
                type="button"
                disabled={moderating}
                onClick={() => handleReviewDecision('changes_requested')}
                className="px-3 py-2 rounded-xl border border-[#FFB547]/40 bg-[#FFB547]/10 text-[#FFB547] font-semibold disabled:opacity-50"
              >
                Request Changes
              </button>
              <button
                type="button"
                disabled={moderating}
                onClick={() => handleReviewDecision('rejected')}
                className="px-3 py-2 rounded-xl border border-[#F05A71]/40 bg-[#F05A71]/10 text-[#F05A71] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
              >
                <Ban className="w-3.5 h-3.5" />
                Reject
              </button>
              <button
                type="button"
                disabled={moderating}
                onClick={() => handleReviewDecision('suspended')}
                className="px-3 py-2 rounded-xl bg-[#F05A71]/20 text-[#F05A71] font-semibold disabled:opacity-50"
              >
                Suspend
              </button>
              <button
                type="button"
                disabled={moderating}
                onClick={() => handleReviewDecision('approved')}
                className="px-3 py-2 rounded-xl border border-[#20C997]/40 text-[#20C997] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restore
              </button>
              <button
                type="button"
                disabled={moderating}
                onClick={() => handleReviewDecision('removed')}
                className="px-3 py-2 rounded-xl bg-[#F05A71] text-white font-semibold disabled:opacity-50"
              >
                Remove
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
