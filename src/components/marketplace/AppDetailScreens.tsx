import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  Heart,
  Flag,
  ChevronLeft,
  ChevronRight,
  Star,
  Shield,
  MessageSquare,
  Trash2,
  Loader2,
  Maximize2,
  AlertCircle,
  Share2,
  ShieldAlert,
  Hash,
} from 'lucide-react';
import { useApp } from '../AppContext';
import { AppIcon, StarRating, EmptyState, Modal } from '../ui/Primitives';
import {
  fetchReviewsForApp,
  subscribeReviewsForApp,
  fetchAppVersions,
  submitReview,
  deleteReview,
  recordInstallClick,
  recordDownloadEvent,
  submitReport,
} from '../../lib/dataService';
import {
  sanitizeExternalHref,
  getPrimaryDownloadUrl,
  getDownloadButtonLabel,
  formatTimestamp,
} from '../../lib/validation';
import type { Review, AppVersion } from '../../types/marketplace';

function useSelectedApp() {
  const { apps, selectedAppId } = useApp();
  return useMemo(() => apps.find((a) => a.id === selectedAppId) || null, [apps, selectedAppId]);
}

// 11. Application Details Screen
export function AppDetailsScreen() {
  const app = useSelectedApp();
  const { navigate, isFavorite, toggleFavoriteApp, user, profile, notify } = useApp();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [versions, setVersions] = useState<AppVersion[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Malware or unsafe APK');
  const [reportDetails, setReportDetails] = useState('');
  const [reporting, setReporting] = useState(false);

  useEffect(() => {
    if (!app) return;
    setLoadingReviews(true);
    const unsub = subscribeReviewsForApp(app.id, (liveReviews) => {
      setReviews(liveReviews);
      setLoadingReviews(false);
    });
    fetchAppVersions(app.id).then(setVersions).catch(() => {});
    return () => {
      unsub();
    };
  }, [app?.id]);

  if (!app) {
    return (
      <EmptyState
        icon={<AlertCircle className="w-6 h-6" />}
        title="Application not found"
        description="This listing may have been unpublished or removed from the catalog."
        actionLabel="Back to Home"
        onAction={() => navigate('home')}
      />
    );
  }

  const fav = isFavorite(app.id);
  const safeDownloadUrl = getPrimaryDownloadUrl(app);
  const downloadLabel = getDownloadButtonLabel(app);
  const safePrivacyUrl = sanitizeExternalHref(app.privacyPolicyUrl);

  const sourceLabel =
    app.sourceType === 'apk'
      ? 'Direct APK Release'
      : app.sourceType === 'web'
        ? 'Web App / PWA'
        : 'Direct HTTPS Download';

  const handleInstall = async () => {
    recordInstallClick(app.id);
    if (user) {
      recordDownloadEvent(app, 'started').catch(() => {});
    }
    if (safeDownloadUrl) {
      const link = document.createElement('a');
      link.href = safeDownloadUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.click();
      notify(`Starting download for ${app.name} v${app.version}. Review Android permissions before installing.`, 'info');
    }
  };

  const handleShare = async () => {
    const shareText = `${app.name} (v${app.version}) on KoraStore — ${app.shortSummary || 'Free Android app'}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: app.name, text: shareText, url: window.location.href });
      } else {
        await navigator.clipboard.writeText(`${shareText}\n${window.location.href}`);
        notify('App link copied to clipboard.', 'success');
      }
    } catch {
      // User dismissed share sheet
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      notify('Sign in to report a listing.', 'info');
      navigate('login');
      return;
    }
    if (reportDetails.trim().length < 5) {
      notify('Please describe the issue (at least 5 characters).', 'error');
      return;
    }
    setReporting(true);
    try {
      await submitReport({
        targetType: 'app',
        targetId: app.id,
        targetLabel: app.name,
        reason: reportReason,
        details: reportDetails,
        reporterName: profile?.displayName || user.displayName || user.email || 'User',
      });
      setReportOpen(false);
      setReportDetails('');
      notify('Report submitted for review.', 'success');
    } catch (err) {
      notify((err as Error).message || 'Could not submit report.', 'error');
    } finally {
      setReporting(false);
    }
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <button
        type="button"
        onClick={() => navigate('home')}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to marketplace
      </button>

      {/* Primary Header Card */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1629] p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-start gap-6">
          <AppIcon src={app.iconUrl} name={app.name} size="xl" />
          <div className="flex-1 min-w-0">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              {app.name}
            </h1>
            <p className="text-sm font-medium text-blue-600 dark:text-blue-400 mt-1">{app.developerName}</p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400 mt-2.5 tabular-nums">
              <span>{app.categoryName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{app.version}</span>
              {app.downloadSize && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{app.downloadSize}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>Updated {formatTimestamp(app.updatedAt)}</span>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              {safeDownloadUrl && (
                <button
                  type="button"
                  onClick={handleInstall}
                  className="h-11 px-6 rounded-xl nova-gradient-primary hover:opacity-95 text-white text-sm font-semibold inline-flex items-center gap-2 transition-opacity"
                >
                  {downloadLabel}
                  <ExternalLink className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => toggleFavoriteApp(app)}
                className={`h-11 px-4 rounded-xl border text-sm font-medium inline-flex items-center gap-2 transition-colors ${
                  fav
                    ? 'border-[#F05A71]/50 bg-[#F05A71]/10 text-[#F05A71]'
                    : 'border-slate-300 dark:border-[#293750] hover:bg-slate-100 dark:hover:bg-[#192640] text-slate-700 dark:text-[#F8FAFF]'
                }`}
              >
                <Heart className={`w-4 h-4 ${fav ? 'fill-[#F05A71] text-[#F05A71]' : ''}`} />
                {fav ? 'Saved' : 'Save'}
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="h-11 px-3.5 rounded-xl border border-slate-300 dark:border-[#293750] hover:bg-slate-100 dark:hover:bg-[#192640] text-slate-600 dark:text-[#AAB8CC] text-sm inline-flex items-center gap-1.5"
                aria-label="Share this application"
              >
                <Share2 className="w-4 h-4" />
                Share
              </button>
              <button
                type="button"
                onClick={() => setReportOpen(true)}
                className="h-11 px-3.5 rounded-xl border border-slate-300 dark:border-[#293750] hover:bg-slate-100 dark:hover:bg-[#192640] text-slate-600 dark:text-[#AAB8CC] text-sm inline-flex items-center gap-1.5 transition-colors"
                aria-label="Report this application"
              >
                <Flag className="w-4 h-4" />
                Report
              </button>
            </div>
          </div>
        </div>

        {/* Clean Metrics Strip */}
        <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800/80 grid grid-cols-3 gap-4 text-center sm:text-left">
          <button
            type="button"
            onClick={() => navigate('ratings', { appId: app.id })}
            className="text-left group"
          >
            <p className="text-xs text-slate-500 dark:text-slate-400">Rating</p>
            <p className="text-xl font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums inline-flex items-center gap-1.5 group-hover:text-blue-500">
              {app.reviewCount > 0 ? app.averageRating.toFixed(1) : '—'}
              <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
            </p>
          </button>
          <button
            type="button"
            onClick={() => navigate('reviews', { appId: app.id })}
            className="text-left group"
          >
            <p className="text-xs text-slate-500 dark:text-slate-400">Reviews</p>
            <p className="text-xl font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums group-hover:text-blue-500">
              {app.reviewCount}
            </p>
          </button>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Downloads</p>
            <p className="text-xl font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
              {app.clickCount}
            </p>
          </div>
        </div>
      </div>

      {/* Screenshots Strip */}
      {app.screenshots && app.screenshots.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">Screenshots</h2>
            <button
              type="button"
              onClick={() => navigate('screenshots', { appId: app.id, screenshotIdx: 0 })}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Open gallery
            </button>
          </div>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {app.screenshots.map((shot, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => navigate('screenshots', { appId: app.id, screenshotIdx: idx })}
                className="relative shrink-0 w-72 sm:w-80 aspect-video rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 group focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <img
                  src={shot}
                  alt={`${app.name} screenshot ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Description, Release Notes, Safety & Package Metadata */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5">
          <div className="rounded-2xl border border-slate-200 dark:border-[#293750] bg-white dark:bg-[#151F35] p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#F8FAFF]">About this app</h2>
            <p className="text-sm text-slate-700 dark:text-[#AAB8CC] leading-relaxed whitespace-pre-line">
              {app.description}
            </p>
            {app.whatsNew && (
              <div className="pt-4 border-t border-slate-100 dark:border-[#293750]">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[#36C5F0] mb-1.5">
                  What&apos;s New in v{app.version}
                </h3>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-[#AAB8CC] whitespace-pre-line">
                  {app.whatsNew}
                </p>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-[#293750] bg-white dark:bg-[#151F35] p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFF]">
              Permissions &amp; Data Safety (Developer-Declared)
            </h2>
            <div className="rounded-xl border border-[#FFB547]/30 bg-[#FFB547]/10 p-3 text-xs text-[#FFB547] flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {app.scanStatus === 'passed'
                  ? 'Automated security scan passed.'
                  : app.scanStatus === 'flagged'
                    ? 'Security scan flagged this package for manual review.'
                    : 'Security scan unavailable (no external malware scanner configured). Always verify Android permissions before installing.'}
              </span>
            </div>
            {app.permissionsDeclared && app.permissionsDeclared.length > 0 && (
              <div>
                <p className="text-xs text-slate-500 dark:text-[#AAB8CC] mb-1.5">Declared Permissions</p>
                <div className="flex flex-wrap gap-1.5">
                  {app.permissionsDeclared.map((p) => (
                    <span key={p} className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#0B1220] border border-slate-200 dark:border-[#293750] text-[11px] text-slate-700 dark:text-[#AAB8CC]">
                      {p}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {app.dataSafetyDeclared && app.dataSafetyDeclared.length > 0 && (
              <div>
                <p className="text-xs text-slate-500 dark:text-[#AAB8CC] mb-1.5">Data Safety</p>
                <div className="flex flex-wrap gap-1.5">
                  {app.dataSafetyDeclared.map((d) => (
                    <span key={d} className="px-2.5 py-1 rounded-lg bg-[#20C997]/10 border border-[#20C997]/30 text-[11px] text-[#20C997]">
                      {d}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {versions.length > 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-[#293750] bg-white dark:bg-[#151F35] p-6 space-y-3">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFF]">Version History</h2>
              <div className="divide-y divide-slate-100 dark:divide-[#293750]/80 text-xs">
                {versions.map((v) => (
                  <div key={v.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-mono font-semibold text-slate-900 dark:text-[#F8FAFF]">
                        v{v.version} (code {v.versionCode})
                      </p>
                      <p className="text-slate-500 dark:text-[#AAB8CC] mt-0.5">{v.releaseNotes}</p>
                    </div>
                    <span className="text-slate-500 dark:text-[#AAB8CC] shrink-0">{formatTimestamp(v.createdAt)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-[#293750] bg-white dark:bg-[#151F35] p-6 space-y-4 h-fit">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFF]">Verified Listing Details</h2>
          <dl className="space-y-3 text-xs">
            <div>
              <dt className="text-slate-500 dark:text-[#AAB8CC]">Package ID</dt>
              <dd className="font-mono text-slate-900 dark:text-[#F8FAFF] mt-0.5 break-all">{app.packageName}</dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-[#AAB8CC]">Distribution</dt>
              <dd className="text-slate-900 dark:text-[#F8FAFF] mt-0.5 inline-flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-[#36C5F0]" />
                {sourceLabel}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-[#AAB8CC]">Version</dt>
              <dd className="text-slate-900 dark:text-[#F8FAFF] mt-0.5 font-mono">
                {app.version} (code {app.versionCode || 1})
              </dd>
            </div>
            {app.minAndroidVersion && (
              <div>
                <dt className="text-slate-500 dark:text-[#AAB8CC]">Minimum Android</dt>
                <dd className="text-slate-900 dark:text-[#F8FAFF] mt-0.5">{app.minAndroidVersion}</dd>
              </div>
            )}
            {app.architecture && (
              <div>
                <dt className="text-slate-500 dark:text-[#AAB8CC]">Architecture</dt>
                <dd className="text-slate-900 dark:text-[#F8FAFF] mt-0.5 font-mono">{app.architecture}</dd>
              </div>
            )}
            {app.contentRating && (
              <div>
                <dt className="text-slate-500 dark:text-[#AAB8CC]">Content Rating</dt>
                <dd className="text-slate-900 dark:text-[#F8FAFF] mt-0.5">{app.contentRating}</dd>
              </div>
            )}
            {app.downloadSize && (
              <div>
                <dt className="text-slate-500 dark:text-[#AAB8CC]">File Size</dt>
                <dd className="text-slate-900 dark:text-[#F8FAFF] mt-0.5">{app.downloadSize}</dd>
              </div>
            )}
            {app.sha256 && (
              <div>
                <dt className="text-slate-500 dark:text-[#AAB8CC] inline-flex items-center gap-1">
                  <Hash className="w-3 h-3" />
                  SHA-256 Checksum
                </dt>
                <dd className="font-mono text-[10px] text-slate-700 dark:text-[#AAB8CC] mt-0.5 break-all">
                  {app.sha256}
                </dd>
              </div>
            )}
            {app.contactEmail && (
              <div>
                <dt className="text-slate-500 dark:text-[#AAB8CC]">Developer Contact</dt>
                <dd className="font-mono text-slate-900 dark:text-[#F8FAFF] mt-0.5 break-all">{app.contactEmail}</dd>
              </div>
            )}
            {safePrivacyUrl && (
              <div>
                <dt className="text-slate-500 dark:text-[#AAB8CC]">Developer Privacy Policy</dt>
                <dd className="mt-0.5">
                  <a
                    href={safePrivacyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#36C5F0] hover:underline inline-flex items-center gap-1"
                  >
                    Read policy
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </dd>
              </div>
            )}
          </dl>
        </div>
      </section>

      {/* Ratings & Reviews Preview */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1629] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">Ratings &amp; Reviews</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Community feedback submitted by verified KoraStore members.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('ratings', { appId: app.id })}
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              View Breakdown
            </button>
            <button
              type="button"
              onClick={() => navigate('reviews', { appId: app.id })}
              className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium"
            >
              Write / View Reviews
            </button>
          </div>
        </div>

        {loadingReviews ? (
          <div className="py-6 flex justify-center">
            <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
          </div>
        ) : reviews.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
            No reviews yet. Be the first verified member to share feedback for {app.name}.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {reviews.slice(0, 3).map((r) => (
              <div key={r.id} className="py-4 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">{r.authorName}</span>
                    <StarRating value={r.rating} />
                  </div>
                  <span className="text-xs text-slate-500 dark:text-slate-400">{formatTimestamp(r.createdAt)}</span>
                </div>
                {r.title && <p className="text-sm font-medium text-slate-800 dark:text-slate-200 mt-1.5">{r.title}</p>}
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">{r.body}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <Modal open={reportOpen} title={`Report ${app.name}`} onClose={() => setReportOpen(false)}>
        <form onSubmit={handleReportSubmit} className="space-y-4">
          <div>
            <label htmlFor="rep-reason" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Reason
            </label>
            <select
              id="rep-reason"
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B16] text-sm text-slate-900 dark:text-white"
            >
              <option>Malware or unsafe APK</option>
              <option>Fake or impersonating app</option>
              <option>Copyright violation</option>
              <option>Misleading listing information</option>
              <option>Broken download link</option>
              <option>Privacy or safety concern</option>
              <option>Harmful content</option>
              <option>Other complaint</option>
            </select>
          </div>
          <div>
            <label htmlFor="rep-details" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Details
            </label>
            <textarea
              id="rep-details"
              required
              rows={4}
              maxLength={1500}
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Explain what should be reviewed by our team..."
              className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B16] text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setReportOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm text-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={reporting}
              className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium inline-flex items-center gap-2 disabled:opacity-60"
            >
              {reporting && <Loader2 className="w-4 h-4 animate-spin" />}
              Submit Report
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// 12. Screenshots Gallery Screen
export function ScreenshotsGalleryScreen() {
  const app = useSelectedApp();
  const { navigate, screenshotIndex, setScreenshotIndex } = useApp();

  if (!app || !app.screenshots || app.screenshots.length === 0) {
    return (
      <EmptyState
        icon={<Maximize2 className="w-6 h-6" />}
        title="No screenshots available"
        description="This listing has no gallery images attached yet."
        actionLabel="Back to App Details"
        onAction={() => navigate(app ? 'app-details' : 'home', app ? { appId: app.id } : undefined)}
      />
    );
  }

  const safeIdx = Math.min(Math.max(0, screenshotIndex), app.screenshots.length - 1);
  const current = app.screenshots[safeIdx];

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigate('app-details', { appId: app.id })}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to {app.name}
        </button>
        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          {safeIdx + 1} / {app.screenshots.length}
        </span>
      </div>

      <div className="relative rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#0B1120] aspect-video flex items-center justify-center">
        <img
          src={current}
          alt={`${app.name} screenshot ${safeIdx + 1}`}
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain"
        />
        {app.screenshots.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => setScreenshotIndex((safeIdx - 1 + app.screenshots.length) % app.screenshots.length)}
              aria-label="Previous screenshot"
              className="absolute left-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-slate-950/70 hover:bg-slate-900 text-white flex items-center justify-center backdrop-blur-sm"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setScreenshotIndex((safeIdx + 1) % app.screenshots.length)}
              aria-label="Next screenshot"
              className="absolute right-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-slate-950/70 hover:bg-slate-900 text-white flex items-center justify-center backdrop-blur-sm"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}
      </div>

      <div className="flex gap-3 overflow-x-auto pb-2">
        {app.screenshots.map((shot, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setScreenshotIndex(i)}
            className={`shrink-0 w-32 aspect-video rounded-xl overflow-hidden border-2 transition-colors ${
              i === safeIdx ? 'border-blue-500' : 'border-transparent opacity-60 hover:opacity-100'
            }`}
          >
            <img src={shot} alt={`Thumbnail ${i + 1}`} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
          </button>
        ))}
      </div>
    </div>
  );
}

// 13. Ratings Screen
export function RatingsScreen() {
  const app = useSelectedApp();
  const { navigate } = useApp();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!app) return;
    setLoading(true);
    fetchReviewsForApp(app.id)
      .then(setReviews)
      .finally(() => setLoading(false));
  }, [app]);

  if (!app) {
    return (
      <EmptyState
        icon={<Star className="w-6 h-6" />}
        title="Select an application"
        description="Choose an app from the catalog to inspect its rating distribution."
        actionLabel="Browse Apps"
        onAction={() => navigate('home')}
      />
    );
  }

  const total = reviews.length;
  const counts = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: reviews.filter((r) => Math.round(r.rating) === star).length,
  }));
  const avg = total > 0 ? reviews.reduce((s, r) => s + r.rating, 0) / total : 0;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <button
        type="button"
        onClick={() => navigate('app-details', { appId: app.id })}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to {app.name}
      </button>

      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1629] p-6 sm:p-8">
        <div className="flex items-center gap-4 mb-8">
          <AppIcon src={app.iconUrl} name={app.name} size="md" />
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Ratings Breakdown</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">{app.name}</p>
          </div>
        </div>

        {loading ? (
          <div className="py-10 flex justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 items-center">
            <div className="text-center sm:text-left">
              <p className="text-5xl font-bold font-display text-slate-900 dark:text-white tabular-nums">
                {total > 0 ? avg.toFixed(1) : '0.0'}
              </p>
              <div className="mt-2">
                <StarRating value={avg} size="md" />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 tabular-nums">
                Based on {total} verified {total === 1 ? 'review' : 'reviews'}
              </p>
            </div>

            <div className="sm:col-span-2 space-y-2.5">
              {counts.map((row) => {
                const pct = total > 0 ? (row.count / total) * 100 : 0;
                return (
                  <div key={row.star} className="flex items-center gap-3 text-xs tabular-nums">
                    <span className="w-6 font-medium text-slate-700 dark:text-slate-300">{row.star}★</span>
                    <div className="flex-1 h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-blue-500 to-violet-500 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-8 text-right text-slate-500 dark:text-slate-400">{row.count}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800/80 flex justify-end">
          <button
            type="button"
            onClick={() => navigate('reviews', { appId: app.id })}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium"
          >
            Go to Reviews
          </button>
        </div>
      </div>
    </div>
  );
}

// 14. Reviews Screen
export function ReviewsScreen() {
  const app = useSelectedApp();
  const { navigate, user, emailVerified, profile, resendVerificationEmail, reloadAuthUser, notify, refreshMarketplaceData } = useApp();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);

  const load = useCallback(async () => {
    if (!app) return;
    setLoading(true);
    try {
      const list = await fetchReviewsForApp(app.id);
      setReviews(list.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)));
      if (user) {
        const mine = list.find((r) => r.userId === user.uid);
        if (mine) {
          setRating(mine.rating);
          setTitle(mine.title);
          setBody(mine.body);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [app, user]);

  useEffect(() => {
    load();
  }, [load]);

  if (!app) {
    return (
      <EmptyState
        icon={<MessageSquare className="w-6 h-6" />}
        title="Select an application"
        description="Open an app listing to read or submit verified reviews."
        actionLabel="Browse Apps"
        onAction={() => navigate('home')}
      />
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('login');
      return;
    }
    if (!emailVerified) {
      notify('Please verify your email address before submitting a review.', 'error');
      return;
    }
    if (body.trim().length < 5) {
      notify('Review text must be at least 5 characters.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await submitReview({
        appId: app.id,
        rating,
        title,
        body,
        authorName: profile?.displayName || user.displayName || user.email?.split('@')[0] || 'Member',
      });
      await load();
      await refreshMarketplaceData();
      notify('Review saved and rating updated.', 'success');
    } catch (err) {
      notify((err as Error).message || 'Could not submit review.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteOwn = async (reviewId: string) => {
    try {
      await deleteReview(reviewId, app.id, false);
      setTitle('');
      setBody('');
      await load();
      await refreshMarketplaceData();
      notify('Your review has been removed.', 'info');
    } catch (err) {
      notify((err as Error).message || 'Failed to delete review.', 'error');
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <button
        type="button"
        onClick={() => navigate('app-details', { appId: app.id })}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to {app.name}
      </button>

      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1629] p-6">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Reviews for {app.name}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Every review is tied to a verified Firebase account. One review per user per app (re-submitting updates your review).
        </p>

        {user && !emailVerified ? (
          <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800/80 space-y-3">
            <p className="text-sm text-amber-700 dark:text-amber-300">
              Verify <span className="font-mono">{user.email}</span> before submitting a review.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={verifyBusy}
                onClick={async () => {
                  setVerifyBusy(true);
                  try {
                    await resendVerificationEmail();
                  } catch (err) {
                    notify((err as Error).message || 'Could not send email.', 'error');
                  } finally {
                    setVerifyBusy(false);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold disabled:opacity-60"
              >
                Resend Verification Email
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
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium disabled:opacity-60"
              >
                I&apos;ve Verified — Refresh
              </button>
            </div>
          </div>
        ) : user ? (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4 border-t border-slate-100 dark:border-slate-800/80 pt-6">
            <div>
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Your Rating</span>
              <StarRating value={rating} interactive onChange={setRating} size="lg" />
            </div>
            <div>
              <label htmlFor="rev-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Headline (optional)
              </label>
              <input
                id="rev-title"
                type="text"
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Summarize your experience"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B16] text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="rev-body" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Review
              </label>
              <textarea
                id="rev-body"
                required
                rows={4}
                minLength={5}
                maxLength={1500}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Share what works well and what could be improved..."
                className="w-full p-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B16] text-sm text-slate-900 dark:text-white"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Publish Review
            </button>
          </form>
        ) : (
          <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-4">
            <p className="text-sm text-slate-600 dark:text-slate-400">Sign in to rate and review this application.</p>
            <button
              type="button"
              onClick={() => navigate('login')}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium whitespace-nowrap"
            >
              Sign In
            </button>
          </div>
        )}
      </div>

      <div className="space-y-3">
        {loading ? (
          <div className="py-10 flex justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
          </div>
        ) : reviews.length === 0 ? (
          <EmptyState
            icon={<MessageSquare className="w-6 h-6" />}
            title="No reviews yet"
            description="Reviews submitted for this application will appear here."
          />
        ) : (
          reviews.map((r) => (
            <article
              key={r.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1629] p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">{r.authorName}</span>
                    <StarRating value={r.rating} />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{formatTimestamp(r.createdAt)}</p>
                </div>
                {user?.uid === r.userId && (
                  <button
                    type="button"
                    onClick={() => handleDeleteOwn(r.id)}
                    aria-label="Delete your review"
                    className="p-2 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              {r.title && <h3 className="text-sm font-semibold text-slate-900 dark:text-white mt-3">{r.title}</h3>}
              <p className="text-sm text-slate-700 dark:text-slate-300 mt-1.5 leading-relaxed">{r.body}</p>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
