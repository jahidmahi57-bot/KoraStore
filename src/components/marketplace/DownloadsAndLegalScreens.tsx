import React, { useState } from 'react';
import {
  Download,
  ExternalLink,
  Trash2,
  Shield,
  FileText,
  Scale,
  AlertTriangle,
  Lock,
  Users,
  Database,
  Mail,
  CheckCircle2,
  XCircle,
  Clock,
} from 'lucide-react';
import { useApp } from '../AppContext';
import { AppIcon, EmptyState } from '../ui/Primitives';
import { deleteDownloadRecord } from '../../lib/dataService';
import { formatTimestamp, sanitizeExternalHref } from '../../lib/validation';

// Real Download History Screen (Firestore-backed per user)
export function DownloadsScreen() {
  const { user, downloads, apps, navigate, notify } = useApp();
  const [removingId, setRemovingId] = useState<string | null>(null);

  if (!user) {
    return (
      <EmptyState
        icon={<Download className="w-6 h-6" />}
        title="Sign in to view Download History"
        description="Track every APK version you downloaded, check SHA-256 hashes, retry failed downloads, and jump back to app details."
        actionLabel="Sign In"
        onAction={() => navigate('login')}
      />
    );
  }

  const handleRemove = async (id: string) => {
    setRemovingId(id);
    try {
      await deleteDownloadRecord(id);
      notify('Removed entry from download history.', 'info');
    } catch (err) {
      notify((err as Error).message || 'Could not remove record.', 'error');
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-[#F8FAFF]">
          Download History
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AAB8CC] mt-1 tabular-nums">
          {downloads.length} recorded {downloads.length === 1 ? 'download' : 'downloads'} synced to your account.
        </p>
      </div>

      {downloads.length === 0 ? (
        <EmptyState
          icon={<Download className="w-6 h-6" />}
          title="No downloads yet"
          description="Apps you download from KoraStore will appear here with their version, date, and integrity hash."
          actionLabel="Explore Apps"
          onAction={() => navigate('home')}
        />
      ) : (
        <div className="space-y-3">
          {downloads.map((item) => {
            const safeUrl = sanitizeExternalHref(item.downloadUrl);
            const liveApp = apps.find((a) => a.id === item.appId);
            return (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200 dark:border-[#293750] bg-white dark:bg-[#151F35] p-4 flex flex-col sm:flex-row sm:items-center gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <AppIcon src={item.appIconUrl} name={item.appName} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFF] truncate">
                        {item.appName}
                      </p>
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium">
                        {item.status === 'completed' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#20C997]" />
                        ) : item.status === 'failed' || item.status === 'cancelled' ? (
                          <XCircle className="w-3.5 h-3.5 text-[#F05A71]" />
                        ) : (
                          <Clock className="w-3.5 h-3.5 text-[#FFB547]" />
                        )}
                        <span className="capitalize text-slate-500 dark:text-[#AAB8CC]">{item.status}</span>
                      </span>
                    </div>
                    <p className="text-xs font-mono text-slate-500 dark:text-[#AAB8CC] truncate">
                      {item.packageName} · v{item.version} (code {item.versionCode})
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-[#AAB8CC] mt-0.5">
                      {formatTimestamp(item.createdAt)}
                      {item.sha256 ? ` · SHA-256: ${item.sha256.slice(0, 12)}…` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {liveApp && (
                    <button
                      type="button"
                      onClick={() => navigate('app-details', { appId: item.appId })}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#293750] text-xs font-medium"
                    >
                      Details
                    </button>
                  )}
                  {safeUrl && (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-[#2864F0]/15 text-[#36C5F0] text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Retry
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={removingId === item.id}
                    onClick={() => handleRemove(item.id)}
                    aria-label="Remove download record"
                    className="p-2 rounded-lg text-slate-400 hover:text-[#F05A71] hover:bg-[#F05A71]/10"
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
  );
}

const LEGAL_SECTIONS = [
  {
    id: 'privacy',
    label: 'Privacy Policy',
    icon: <Shield className="w-4 h-4" />,
    title: 'Privacy Policy',
    body: [
      'KoraStore collects only the minimum data needed to operate accounts, app submissions, favorites, reviews, download history, and moderation reports.',
      'Your email, profile preferences, saved apps, and download history are isolated per account via strict Firebase Security Rules. We never sell user data and run zero advertising trackers.',
      'Developers must supply an accurate privacy policy link when their app collects personal information.',
    ],
  },
  {
    id: 'terms',
    label: 'Terms of Service',
    icon: <FileText className="w-4 h-4" />,
    title: 'Terms of Service',
    body: [
      'KoraStore is a free, independent Android app marketplace. By creating an account or downloading listings, you agree to use the service lawfully and respect intellectual property rights.',
      'Applications are supplied by independent developers and reviewed manually before publication. Always verify app permissions on your Android device before installation.',
    ],
  },
  {
    id: 'developer-agreement',
    label: 'Developer Agreement',
    icon: <Scale className="w-4 h-4" />,
    title: 'Developer Agreement',
    body: [
      'Publishing on KoraStore is 100% free with zero registration fees or revenue sharing.',
      'Developers confirm they own or hold explicit distribution rights for every submitted APK, icon, screenshot, and trademark, and agree to respond to security or copyright reports promptly.',
    ],
  },
  {
    id: 'publishing-policy',
    label: 'Publishing Policy',
    icon: <FileText className="w-4 h-4" />,
    title: 'App Publishing Policy',
    body: [
      'Every submission requires truthful metadata, a valid reverse-domain package ID, accurate versionName and versionCode, genuine phone screenshots, content rating, and safety declarations.',
      'Submissions are never auto-published. The Owner Admin reviews every new listing and every update before making it publicly downloadable.',
    ],
  },
  {
    id: 'copyright',
    label: 'Copyright & Takedown',
    icon: <AlertTriangle className="w-4 h-4" />,
    title: 'Copyright Policy & Takedown Process',
    body: [
      'If you believe a listing infringes your copyright or trademark, submit a report from the app details page or Help & Support selecting "Copyright violation" with proof of ownership.',
      'Verified Owner Admins review valid notices, suspend infringing listings pending resolution, and notify the uploader with reviewer notes.',
    ],
  },
  {
    id: 'content-policy',
    label: 'Content Policy',
    icon: <Users className="w-4 h-4" />,
    title: 'Content & Safety Policy',
    body: [
      'Prohibited submissions include malware, spyware, credential phishing, unauthorized clones, illegal content, deceptive billing, and apps hiding permissions from users.',
      'Accounts repeatedly violating content standards may be suspended by the Owner Admin.',
    ],
  },
  {
    id: 'security-policy',
    label: 'Security Policy',
    icon: <Lock className="w-4 h-4" />,
    title: 'Security Policy',
    body: [
      'All downloads require HTTPS. Browser-uploaded APKs generate a real SHA-256 checksum for integrity verification.',
      'Automated malware scanning requires an external scanner service (such as VirusTotal API). When no external scanner is configured, KoraStore truthfully displays "Security scan unavailable" and never claims an APK is malware-free.',
    ],
  },
  {
    id: 'user-guidelines',
    label: 'User Guidelines',
    icon: <Users className="w-4 h-4" />,
    title: 'Community & Review Guidelines',
    body: [
      'Reviews must come from verified accounts and reflect genuine experience with the app. Spam, impersonation, harassment, and fake ratings are removed during moderation.',
      'Use the Report button on any listing or review to alert the moderation team.',
    ],
  },
  {
    id: 'data-deletion',
    label: 'Data Deletion',
    icon: <Database className="w-4 h-4" />,
    title: 'Data Deletion Policy',
    body: [
      'Users may delete their own account data at any time from Settings → Delete Account. Deleting your account removes your profile document and favorites immediately.',
      'For full removal of published apps or historical reports, submit a request via Help & Support.',
    ],
  },
  {
    id: 'contact',
    label: 'Contact & Support',
    icon: <Mail className="w-4 h-4" />,
    title: 'Contact & Support',
    body: [
      'Need help with a submission, broken download, account issue, or takedown notice? Open Help & Support inside your account menu to send a tracked ticket directly to the KoraStore Owner Admin.',
    ],
  },
] as const;

export function LegalPoliciesScreen() {
  const { storeSettings, navigate } = useApp();
  const [activeId, setActiveId] = useState<string>('privacy');
  const active = LEGAL_SECTIONS.find((s) => s.id === activeId) || LEGAL_SECTIONS[0];

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-[#F8FAFF]">
          Legal &amp; Policy Center
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AAB8CC] mt-1">
          Transparent policies governing {storeSettings.storeName || 'KoraStore'} users, developers, downloads, and security.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-5 items-start">
        <div className="md:col-span-1 flex md:flex-col gap-1.5 overflow-x-auto pb-2 md:pb-0">
          {LEGAL_SECTIONS.map((sec) => {
            const isSelected = sec.id === activeId;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveId(sec.id)}
                className={`px-3 py-2.5 rounded-xl text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap text-left transition-colors ${
                  isSelected
                    ? 'nova-gradient-primary text-white'
                    : 'bg-white dark:bg-[#151F35] border border-slate-200 dark:border-[#293750] text-slate-700 dark:text-[#AAB8CC] hover:text-white'
                }`}
              >
                {sec.icon}
                <span>{sec.label}</span>
              </button>
            );
          })}
        </div>

        <div className="md:col-span-3 rounded-3xl border border-slate-200 dark:border-[#293750] bg-white dark:bg-[#151F35] p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2.5 text-[#36C5F0]">
            {active.icon}
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-[#F8FAFF]">
              {active.title}
            </h2>
          </div>
          <div className="space-y-3 text-sm text-slate-600 dark:text-[#AAB8CC] leading-relaxed">
            {active.body.map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </div>

          {(active.id === 'contact' || active.id === 'copyright') && (
            <div className="pt-4 border-t border-slate-100 dark:border-[#293750] flex flex-wrap gap-3 items-center">
              {storeSettings.contactEmail && (
                <span className="text-xs font-mono text-[#36C5F0]">{storeSettings.contactEmail}</span>
              )}
              <button
                type="button"
                onClick={() => navigate('help')}
                className="px-4 py-2 rounded-xl nova-gradient-primary text-white text-xs font-semibold"
              >
                Open Support Ticket
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
