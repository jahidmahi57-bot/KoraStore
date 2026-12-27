import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Upload,
  Plus,
  X,
  Loader2,
  Trash2,
  Pencil,
  Send,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  Clock,
  FileCode2,
  Package,
  RefreshCw,
  ShieldCheck,
  ArrowUpCircle,
  Hash,
} from 'lucide-react';
import { useApp } from '../AppContext';
import { AppIcon, EmptyState, Modal } from '../ui/Primitives';
import {
  submitDeveloperApp,
  deleteOwnSubmission,
  saveDeveloperProfile,
} from '../../lib/dataService';
import { serverValidateSubmission } from '../../lib/adminApi';
import { uploadMarketplaceFile } from '../../lib/firebase';
import {
  validateAppForm,
  validateApkFile,
  validateImageFile,
  computeFileSha256,
  formatBytes,
  getPrimaryDownloadUrl,
  formatTimestamp,
} from '../../lib/validation';
import {
  APP_STATUS_LABELS,
  CONTENT_RATINGS,
  PERMISSION_OPTIONS,
  DATA_SAFETY_OPTIONS,
  type AppSourceType,
  type AppListing,
  type AppStatus,
} from '../../types/marketplace';

function DeveloperRegistrationCard({
  onRegistered,
}: {
  onRegistered: () => void;
}) {
  const { user, developerProfile, setDeveloperProfile, notify } = useApp();
  const [displayName, setDisplayName] = useState(
    developerProfile?.displayName || user?.displayName || ''
  );
  const [contactEmail, setContactEmail] = useState(
    developerProfile?.contactEmail || user?.email || ''
  );
  const [website, setWebsite] = useState(developerProfile?.website || '');
  const [privacyPolicyUrl, setPrivacyPolicyUrl] = useState(
    developerProfile?.privacyPolicyUrl || ''
  );
  const [agreement, setAgreement] = useState(Boolean(developerProfile?.agreementAccepted));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (displayName.trim().length < 2) {
      setError('Enter your developer or studio display name (min 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      setError('Enter a valid contact email.');
      return;
    }
    if (website.trim() && !website.trim().startsWith('https://')) {
      setError('Website URL must start with https://');
      return;
    }
    if (privacyPolicyUrl.trim() && !privacyPolicyUrl.trim().startsWith('https://')) {
      setError('Privacy policy URL must start with https://');
      return;
    }
    if (!agreement) {
      setError('Please accept the Developer Agreement to publish apps.');
      return;
    }
    setSaving(true);
    try {
      const prof = await saveDeveloperProfile({
        displayName,
        contactEmail,
        website,
        privacyPolicyUrl,
        agreementAccepted: true,
      });
      setDeveloperProfile(prof);
      notify('Developer profile saved. You can now publish apps for free.', 'success');
      onRegistered();
    } catch (err) {
      setError((err as Error).message || 'Could not register developer profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto rounded-3xl border border-slate-200 dark:border-[#293750] bg-white dark:bg-[#151F35] p-6 sm:p-8 space-y-5">
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 rounded-2xl bg-[#2864F0]/15 text-[#36C5F0] flex items-center justify-center shrink-0">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-[#F8FAFF]">
            Free Developer Registration
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AAB8CC] mt-1">
            Zero fees, zero subscriptions. Complete your developer profile once to submit Android applications.
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#F05A71]/40 bg-[#F05A71]/10 p-3 text-xs text-[#F05A71] flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleRegister} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-[#AAB8CC] mb-1.5">
              Developer / Studio Name *
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-[#293750] bg-white dark:bg-[#0B1220] text-sm text-slate-900 dark:text-[#F8FAFF]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-[#AAB8CC] mb-1.5">
              Public Contact Email *
            </label>
            <input
              type="email"
              required
              maxLength={160}
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-[#293750] bg-white dark:bg-[#0B1220] text-sm text-slate-900 dark:text-[#F8FAFF]"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-[#AAB8CC] mb-1.5">
              Website (optional, HTTPS)
            </label>
            <input
              type="url"
              maxLength={400}
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://yourstudio.example"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-[#293750] bg-white dark:bg-[#0B1220] text-sm text-slate-900 dark:text-[#F8FAFF]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-[#AAB8CC] mb-1.5">
              Default Privacy Policy URL (HTTPS)
            </label>
            <input
              type="url"
              maxLength={500}
              value={privacyPolicyUrl}
              onChange={(e) => setPrivacyPolicyUrl(e.target.value)}
              placeholder="https://yourstudio.example/privacy"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-[#293750] bg-white dark:bg-[#0B1220] text-sm text-slate-900 dark:text-[#F8FAFF]"
            />
          </div>
        </div>

        <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-[#AAB8CC] cursor-pointer">
          <input
            type="checkbox"
            checked={agreement}
            onChange={(e) => setAgreement(e.target.checked)}
            className="mt-0.5 rounded border-slate-300 text-[#2864F0]"
          />
          <span>
            I accept the KoraStore Developer Agreement, Publishing Policy, and confirm I will only upload original or properly licensed Android apps free of malware.
          </span>
        </label>

        <button
          type="submit"
          disabled={saving}
          className="w-full h-11 rounded-xl nova-gradient-primary text-white text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}
          Save Developer Profile &amp; Continue
        </button>
      </form>
    </div>
  );
}

export function SubmitAppScreen() {
  const {
    user,
    emailVerified,
    developerProfile,
    storeSettings,
    categories,
    myApps,
    editingSubmissionId,
    setEditingSubmissionId,
    resendVerificationEmail,
    reloadAuthUser,
    navigate,
    notify,
  } = useApp();

  const existing: AppListing | null = editingSubmissionId
    ? myApps.find((a) => a.id === editingSubmissionId) || null
    : null;

  const isUpdateRelease = existing?.status === 'published';
  const canEditExisting =
    !existing ||
    ['draft', 'pending', 'changes_requested', 'rejected', 'published'].includes(existing.status);

  const [name, setName] = useState(existing?.name || '');
  const [packageName, setPackageName] = useState(existing?.packageName || '');
  const [developerName, setDeveloperName] = useState(
    existing?.developerName || developerProfile?.displayName || user?.displayName || ''
  );
  const [categoryId, setCategoryId] = useState(existing?.categoryId || categories[0]?.id || '');
  const [version, setVersion] = useState(existing?.version || '1.0.0');
  const [versionCode, setVersionCode] = useState<number>(
    isUpdateRelease ? (existing?.versionCode || 1) + 1 : existing?.versionCode || 1
  );
  const [minAndroidVersion, setMinAndroidVersion] = useState(existing?.minAndroidVersion || 'Android 8.0+');
  const [architecture, setArchitecture] = useState(existing?.architecture || 'universal');
  const [whatsNew, setWhatsNew] = useState(existing?.whatsNew || '');
  const [sourceType, setSourceType] = useState<AppSourceType>(existing?.sourceType || 'apk');
  const [downloadUrl, setDownloadUrl] = useState(existing?.downloadUrl || '');
  const [downloadSize, setDownloadSize] = useState(existing?.downloadSize || '');
  const [sha256, setSha256] = useState(existing?.sha256 || '');
  const [privacyPolicyUrl, setPrivacyPolicyUrl] = useState(
    existing?.privacyPolicyUrl || developerProfile?.privacyPolicyUrl || ''
  );
  const [contactEmail, setContactEmail] = useState(
    existing?.contactEmail || developerProfile?.contactEmail || user?.email || ''
  );
  const [shortSummary, setShortSummary] = useState(existing?.shortSummary || '');
  const [description, setDescription] = useState(existing?.description || '');
  const [iconUrl, setIconUrl] = useState(existing?.iconUrl || '');
  const [screenshots, setScreenshots] = useState<string[]>(existing?.screenshots || []);
  const [newScreenshot, setNewScreenshot] = useState('');
  const [contentRating, setContentRating] = useState(existing?.contentRating || 'Everyone');
  const [targetAudience, setTargetAudience] = useState(existing?.targetAudience || 'General Audience');
  const [permissionsDeclared, setPermissionsDeclared] = useState<string[]>(
    existing?.permissionsDeclared || ['Internet Access']
  );
  const [dataSafetyDeclared, setDataSafetyDeclared] = useState<string[]>(
    existing?.dataSafetyDeclared || ['No user data collected']
  );
  const [copyrightAccepted, setCopyrightAccepted] = useState(Boolean(existing?.copyrightAccepted));
  const [testingConfirmed, setTestingConfirmed] = useState(Boolean(existing?.testingConfirmed));

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [showDevForm, setShowDevForm] = useState(false);

  const [apkProgress, setApkProgress] = useState<number | null>(null);
  const [hashingApk, setHashingApk] = useState(false);
  const [iconUploading, setIconUploading] = useState(false);
  const [shotUploading, setShotUploading] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  const apkInputRef = useRef<HTMLInputElement>(null);
  const iconInputRef = useRef<HTMLInputElement>(null);
  const shotInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (existing) {
      setName(existing.name);
      setPackageName(existing.packageName);
      setDeveloperName(existing.developerName);
      setCategoryId(existing.categoryId);
      setVersion(existing.version);
      setVersionCode(
        existing.status === 'published' ? (existing.versionCode || 1) + 1 : existing.versionCode || 1
      );
      setMinAndroidVersion(existing.minAndroidVersion || 'Android 8.0+');
      setArchitecture(existing.architecture || 'universal');
      setWhatsNew(existing.whatsNew || '');
      setSourceType(existing.sourceType || 'apk');
      setDownloadUrl(existing.downloadUrl || '');
      setDownloadSize(existing.downloadSize || '');
      setSha256(existing.sha256 || '');
      setPrivacyPolicyUrl(existing.privacyPolicyUrl || '');
      setContactEmail(existing.contactEmail || user?.email || '');
      setShortSummary(existing.shortSummary || '');
      setDescription(existing.description);
      setIconUrl(existing.iconUrl || '');
      setScreenshots(existing.screenshots || []);
      setContentRating(existing.contentRating || 'Everyone');
      setTargetAudience(existing.targetAudience || 'General Audience');
      setPermissionsDeclared(existing.permissionsDeclared || ['Internet Access']);
      setDataSafetyDeclared(existing.dataSafetyDeclared || ['No user data collected']);
      setCopyrightAccepted(Boolean(existing.copyrightAccepted));
      setTestingConfirmed(Boolean(existing.testingConfirmed));
    }
  }, [existing?.id, user?.email]);

  useEffect(() => {
    if (!categoryId && categories.length > 0) {
      setCategoryId(categories[0].id);
    }
  }, [categories, categoryId]);

  if (!user) {
    return (
      <EmptyState
        icon={<Upload className="w-6 h-6" />}
        title="Publish Your App for Free"
        description="Zero developer registration fees and zero publishing costs. Sign in with Google or a verified email to register as a developer and submit Android APKs."
        actionLabel="Sign In"
        onAction={() => navigate('login')}
      />
    );
  }

  if (!emailVerified) {
    return (
      <div className="max-w-lg mx-auto rounded-2xl border border-slate-200 dark:border-[#293750] bg-white dark:bg-[#151F35] px-6 py-10 text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-[#FFB547]/15 text-[#FFB547] flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h2 className="text-base font-semibold text-slate-900 dark:text-[#F8FAFF]">Verify your email first</h2>
        <p className="text-sm text-slate-600 dark:text-[#AAB8CC] leading-relaxed">
          To keep downloads safe for everyone, verify <span className="font-mono">{user.email}</span> (or sign in with Google) before submitting an app.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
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
            className="px-4 py-2.5 rounded-xl bg-[#FFB547] text-slate-950 text-xs font-semibold disabled:opacity-60"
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
            className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-[#293750] text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${verifyBusy ? 'animate-spin' : ''}`} />
            I&apos;ve Verified — Refresh
          </button>
        </div>
      </div>
    );
  }

  if ((!developerProfile || showDevForm) && !existing) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between max-w-2xl mx-auto">
          <button
            type="button"
            onClick={() => navigate('my-apps')}
            className="inline-flex items-center gap-1.5 text-sm text-slate-600 dark:text-[#AAB8CC] hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            Developer Dashboard
          </button>
        </div>
        <DeveloperRegistrationCard onRegistered={() => setShowDevForm(false)} />
      </div>
    );
  }

  if (existing && !canEditExisting) {
    return (
      <EmptyState
        icon={<Package className="w-6 h-6" />}
        title="This listing is locked by moderation"
        description="Suspended or removed apps cannot be edited directly. Contact Support from Help & Support to appeal or request guidance."
        actionLabel="Back to My Apps"
        onAction={() => {
          setEditingSubmissionId(null);
          navigate('my-apps');
        }}
      />
    );
  }

  const toggleMulti = (list: string[], val: string, setter: (next: string[]) => void) => {
    if (list.includes(val)) {
      setter(list.filter((i) => i !== val));
    } else {
      setter([...list, val]);
    }
  };

  const handleApkUpload = async (file: File) => {
    setUploadNotice(null);
    const errMsg = validateApkFile(file, storeSettings.maxUploadSizeMb || 100);
    if (errMsg) {
      setUploadNotice(errMsg);
      notify(errMsg, 'error');
      if (apkInputRef.current) apkInputRef.current.value = '';
      return;
    }

    setHashingApk(true);
    try {
      const hash = await computeFileSha256(file);
      setSha256(hash);
      setDownloadSize(formatBytes(file.size));
    } catch {
      // Continue even if subtle crypto fails on unusual contexts
    } finally {
      setHashingApk(false);
    }

    setApkProgress(0);
    try {
      const url = await uploadMarketplaceFile(file, 'apks', (pct) => setApkProgress(pct));
      setDownloadUrl(url);
      setDownloadSize(formatBytes(file.size));
      setSourceType('apk');
      notify('APK uploaded and SHA-256 checksum generated.', 'success');
    } catch (err) {
      const msg = (err as Error).message || 'Direct Storage upload unavailable.';
      setUploadNotice(`${msg} Your SHA-256 checksum was still computed locally.`);
      notify('Host your APK on GitHub Releases or HTTPS storage and paste the link below.', 'info');
    } finally {
      setApkProgress(null);
      if (apkInputRef.current) apkInputRef.current.value = '';
    }
  };

  const handleIconUpload = async (file: File) => {
    const errMsg = validateImageFile(file, 5);
    if (errMsg) {
      setUploadNotice(errMsg);
      return;
    }
    setUploadNotice(null);
    setIconUploading(true);
    try {
      const url = await uploadMarketplaceFile(file, 'icons');
      setIconUrl(url);
      notify('Icon uploaded.', 'success');
    } catch (err) {
      setUploadNotice((err as Error).message || 'Icon upload unavailable. Paste an HTTPS image URL instead.');
    } finally {
      setIconUploading(false);
      if (iconInputRef.current) iconInputRef.current.value = '';
    }
  };

  const handleShotUpload = async (file: File) => {
    if (screenshots.length >= 8) {
      notify('Maximum of 8 screenshots allowed.', 'error');
      return;
    }
    const errMsg = validateImageFile(file, 5);
    if (errMsg) {
      setUploadNotice(errMsg);
      return;
    }
    setUploadNotice(null);
    setShotUploading(true);
    try {
      const url = await uploadMarketplaceFile(file, 'screenshots');
      setScreenshots((prev) => [...prev, url]);
      notify('Screenshot uploaded.', 'success');
    } catch (err) {
      setUploadNotice((err as Error).message || 'Screenshot upload unavailable. Paste an HTTPS image URL instead.');
    } finally {
      setShotUploading(false);
      if (shotInputRef.current) shotInputRef.current.value = '';
    }
  };

  const handleAddScreenshot = () => {
    const trimmed = newScreenshot.trim();
    if (!trimmed) return;
    if (!trimmed.startsWith('https://')) {
      notify('Screenshot URL must start with https://', 'error');
      return;
    }
    if (screenshots.length >= 8) {
      notify('Maximum of 8 screenshots allowed.', 'error');
      return;
    }
    setScreenshots((prev) => [...prev, trimmed]);
    setNewScreenshot('');
  };

  const handleSubmit = async (targetStatus: 'draft' | 'pending') => {
    const cat = categories.find((c) => c.id === categoryId);
    const payload = {
      name,
      packageName,
      developerName,
      categoryId,
      categoryName: cat?.name || 'Apps',
      shortSummary,
      description,
      version,
      versionCode: Number(versionCode),
      minAndroidVersion,
      architecture,
      whatsNew,
      iconUrl,
      screenshots,
      privacyPolicyUrl,
      googlePlayUrl: '',
      downloadUrl,
      downloadSize,
      sha256,
      sourceType,
      contactEmail,
      contentRating,
      targetAudience,
      permissionsDeclared,
      dataSafetyDeclared,
      copyrightAccepted,
      testingConfirmed,
      status: targetStatus,
    };

    const errors = validateAppForm(payload);
    if (isUpdateRelease && existing && Number(versionCode) <= (existing.versionCode || 1)) {
      errors.versionCode = `New version code must be greater than ${existing.versionCode || 1} for Android updates.`;
    }
    if (targetStatus === 'pending') {
      if (!copyrightAccepted) {
        errors.copyrightAccepted = 'Confirm you own or have rights to distribute this app.';
      }
      if (!testingConfirmed) {
        errors.testingConfirmed = 'Confirm the APK has been tested on an Android device.';
      }
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      notify('Please fix the highlighted fields before submitting.', 'error');
      return;
    }

    setSaving(true);
    try {
      await serverValidateSubmission(payload);
      await submitDeveloperApp({
        ...payload,
        id: existing?.id,
      });
      setEditingSubmissionId(null);
      notify(
        targetStatus === 'pending'
          ? isUpdateRelease
            ? 'New version submitted for Owner Admin review.'
            : 'App submitted for free review! Check My Apps for real-time status.'
          : 'Draft saved to your account.',
        'success'
      );
      navigate('my-apps');
    } catch (err) {
      notify((err as Error).message || 'Could not submit application.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            setEditingSubmissionId(null);
            navigate('my-apps');
          }}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-[#AAB8CC] hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          My Apps
        </button>
        <div className="flex items-center gap-3 text-xs">
          {!existing && (
            <button
              type="button"
              onClick={() => setShowDevForm(true)}
              className="text-[#36C5F0] hover:underline"
            >
              Edit Developer Profile
            </button>
          )}
          <span className="text-[#20C997] font-medium">100% Free Publishing</span>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 dark:border-[#293750] bg-white dark:bg-[#151F35] p-5 sm:p-8 space-y-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-[#F8FAFF]">
            {isUpdateRelease
              ? `Publish Update: ${existing?.name}`
              : existing
                ? 'Edit Submission'
                : 'Publish Your App'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AAB8CC] mt-1 leading-relaxed">
            Every submission goes to the Owner Admin review workspace before becoming publicly downloadable.
          </p>
        </div>

        {existing?.rejectionNote && (
          <div className="rounded-xl border border-[#FFB547]/40 bg-[#FFB547]/10 p-3.5 text-xs text-[#FFB547]">
            <strong className="font-semibold">Reviewer feedback:</strong> {existing.rejectionNote}
          </div>
        )}

        {uploadNotice && (
          <div className="rounded-xl border border-[#36C5F0]/30 bg-[#36C5F0]/10 p-3.5 text-xs text-[#36C5F0] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{uploadNotice}</span>
          </div>
        )}

        {/* Section 1: App Identity */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-[#AAB8CC] mb-1.5">
              App Name *
            </label>
            <input
              type="text"
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Field Notes Pro"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-[#293750] bg-white dark:bg-[#0B1220] text-sm text-slate-900 dark:text-[#F8FAFF]"
            />
            {fieldErrors.name && <p className="text-xs text-[#F05A71] mt-1">{fieldErrors.name}</p>}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-[#AAB8CC] mb-1.5">
              Package ID *
            </label>
            <input
              type="text"
              maxLength={120}
              disabled={isUpdateRelease}
              value={packageName}
              onChange={(e) => setPackageName(e.target.value)}
              placeholder="com.yourname.appname"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-[#293750] bg-white dark:bg-[#0B1220] text-sm font-mono text-slate-900 dark:text-[#F8FAFF] disabled:opacity-60"
            />
            {fieldErrors.packageName && <p className="text-xs text-[#F05A71] mt-1">{fieldErrors.packageName}</p>}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-[#AAB8CC] mb-1.5">
              Developer Name *
            </label>
            <input
              type="text"
              maxLength={80}
              value={developerName}
              onChange={(e) => setDeveloperName(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-[#293750] bg-white dark:bg-[#0B1220] text-sm text-slate-900 dark:text-[#F8FAFF]"
            />
            {fieldErrors.developerName && <p className="text-xs text-[#F05A71] mt-1">{fieldErrors.developerName}</p>}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-[#AAB8CC] mb-1.5">
              Category *
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-[#293750] bg-white dark:bg-[#0B1220] text-sm text-slate-900 dark:text-[#F8FAFF]"
            >
              {categories.length === 0 ? (
                <option value="">No categories yet — Owner Admin must create them</option>
              ) : (
                categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))
              )}
            </select>
            {fieldErrors.categoryId && <p className="text-xs text-[#F05A71] mt-1">{fieldErrors.categoryId}</p>}
          </div>
        </div>

        {/* Section 2: Version & Compatibility */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-[#AAB8CC] mb-1.5">
              Version Name *
            </label>
            <input
              type="text"
              maxLength={32}
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              placeholder="1.0.0"
              className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-[#293750] bg-white dark:bg-[#0B1220] text-sm font-mono text-slate-900 dark:text-[#F8FAFF]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-[#AAB8CC] mb-1.5">
              Version Code *
            </label>
            <input
              type="number"
              min={1}
              value={versionCode}
              onChange={(e) => setVersionCode(Math.max(1, Number(e.target.value) || 1))}
              className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-[#293750] bg-white dark:bg-[#0B1220] text-sm font-mono text-slate-900 dark:text-[#F8FAFF]"
            />
            {fieldErrors.versionCode && <p className="text-[11px] text-[#F05A71] mt-1">{fieldErrors.versionCode}</p>}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-[#AAB8CC] mb-1.5">
              Min Android
            </label>
            <input
              type="text"
              maxLength={32}
              value={minAndroidVersion}
              onChange={(e) => setMinAndroidVersion(e.target.value)}
              placeholder="Android 8.0+"
              className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-[#293750] bg-white dark:bg-[#0B1220] text-sm text-slate-900 dark:text-[#F8FAFF]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-[#AAB8CC] mb-1.5">
              Architecture
            </label>
            <select
              value={architecture}
              onChange={(e) => setArchitecture(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-[#293750] bg-white dark:bg-[#0B1220] text-sm text-slate-900 dark:text-[#F8FAFF]"
            >
              <option value="universal">universal</option>
              <option value="arm64-v8a">arm64-v8a</option>
              <option value="armeabi-v7a">armeabi-v7a</option>
              <option value="x86_64">x86_64</option>
            </select>
          </div>
        </div>

        {/* Section 3: APK File Upload / HTTPS URL + Real SHA-256 */}
        <div className="rounded-2xl border border-slate-200 dark:border-[#293750] bg-slate-50 dark:bg-[#0D1424] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFF] inline-flex items-center gap-2">
                <FileCode2 className="w-4 h-4 text-[#36C5F0]" />
                Android APK Package (max {storeSettings.maxUploadSizeMb || 100} MB)
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-[#AAB8CC] mt-0.5">
                Upload an installable .apk (computes real SHA-256 checksum) or paste an HTTPS release link. .aab bundles are rejected until bundletool is configured.
              </p>
            </div>
            <div>
              <input
                ref={apkInputRef}
                type="file"
                accept=".apk,.aab,application/vnd.android.package-archive"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleApkUpload(file);
                }}
              />
              <button
                type="button"
                disabled={apkProgress !== null || hashingApk}
                onClick={() => apkInputRef.current?.click()}
                className="px-3.5 py-2 rounded-xl bg-[#2864F0] hover:bg-[#2864F0]/90 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                {apkProgress !== null || hashingApk ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                {hashingApk
                  ? 'Computing SHA-256...'
                  : apkProgress !== null
                    ? `Uploading ${apkProgress}%`
                    : 'Upload .APK'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-slate-600 dark:text-[#AAB8CC] mb-1">
                Direct HTTPS Download URL *
              </label>
              <input
                type="url"
                maxLength={600}
                value={downloadUrl}
                onChange={(e) => setDownloadUrl(e.target.value)}
                placeholder="https://github.com/.../releases/download/v1.0/app.apk"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-[#293750] bg-white dark:bg-[#0B1220] text-sm text-slate-900 dark:text-[#F8FAFF]"
              />
              {fieldErrors.downloadUrl && <p className="text-xs text-[#F05A71] mt-1">{fieldErrors.downloadUrl}</p>}
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-[#AAB8CC] mb-1">
                File Size
              </label>
              <input
                type="text"
                maxLength={32}
                value={downloadSize}
                onChange={(e) => setDownloadSize(e.target.value)}
                placeholder="e.g., 18.4 MB"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-[#293750] bg-white dark:bg-[#0B1220] text-sm text-slate-900 dark:text-[#F8FAFF]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-[#AAB8CC] mb-1 inline-flex items-center gap-1">
              <Hash className="w-3 h-3" />
              SHA-256 Checksum (auto-computed on upload, or paste release hash)
            </label>
            <input
              type="text"
              maxLength={128}
              value={sha256}
              onChange={(e) => setSha256(e.target.value)}
              placeholder="64-character hex SHA-256 digest"
              className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-[#293750] bg-white dark:bg-[#0B1220] text-xs font-mono text-slate-900 dark:text-[#F8FAFF]"
            />
          </div>
        </div>

        {/* Section 4: Descriptions & Release Notes */}
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-[#AAB8CC] mb-1.5">
                Privacy Policy URL (HTTPS)
              </label>
              <input
                type="url"
                maxLength={500}
                value={privacyPolicyUrl}
                onChange={(e) => setPrivacyPolicyUrl(e.target.value)}
                placeholder="https://yourwebsite.com/privacy"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-[#293750] bg-white dark:bg-[#0B1220] text-sm text-slate-900 dark:text-[#F8FAFF]"
              />
              {fieldErrors.privacyPolicyUrl && <p className="text-xs text-[#F05A71] mt-1">{fieldErrors.privacyPolicyUrl}</p>}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-[#AAB8CC] mb-1.5">
                Developer Contact Email *
              </label>
              <input
                type="email"
                maxLength={160}
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-[#293750] bg-white dark:bg-[#0B1220] text-sm text-slate-900 dark:text-[#F8FAFF]"
              />
              {fieldErrors.contactEmail && <p className="text-xs text-[#F05A71] mt-1">{fieldErrors.contactEmail}</p>}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-[#AAB8CC] mb-1.5">
              Short Summary (max 180 chars)
            </label>
            <input
              type="text"
              maxLength={180}
              value={shortSummary}
              onChange={(e) => setShortSummary(e.target.value)}
              placeholder="Concise one-line tagline shown on store cards."
              className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-[#293750] bg-white dark:bg-[#0B1220] text-sm text-slate-900 dark:text-[#F8FAFF]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-[#AAB8CC] mb-1.5">
              Full Description *
            </label>
            <textarea
              rows={5}
              maxLength={4000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain features, supported Android capabilities, and offline/online requirements..."
              className="w-full p-3.5 rounded-xl border border-slate-300 dark:border-[#293750] bg-white dark:bg-[#0B1220] text-sm text-slate-900 dark:text-[#F8FAFF]"
            />
            {fieldErrors.description && <p className="text-xs text-[#F05A71] mt-1">{fieldErrors.description}</p>}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-[#AAB8CC] mb-1.5">
              What&apos;s New / Release Notes
            </label>
            <textarea
              rows={2}
              maxLength={1500}
              value={whatsNew}
              onChange={(e) => setWhatsNew(e.target.value)}
              placeholder="Bug fixes, new features, or changes in this release..."
              className="w-full p-3 rounded-xl border border-slate-300 dark:border-[#293750] bg-white dark:bg-[#0B1220] text-sm text-slate-900 dark:text-[#F8FAFF]"
            />
          </div>
        </div>

        {/* Section 5: Icon & Screenshots */}
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-700 dark:text-[#AAB8CC]">App Icon (optional)</span>
              <input
                ref={iconInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleIconUpload(file);
                }}
              />
              <button
                type="button"
                disabled={iconUploading}
                onClick={() => iconInputRef.current?.click()}
                className="text-xs font-medium text-[#36C5F0] hover:underline inline-flex items-center gap-1"
              >
                {iconUploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                Upload Image
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <AppIcon src={iconUrl} name={name || 'App'} size="lg" />
              <input
                type="url"
                maxLength={600}
                value={iconUrl}
                onChange={(e) => setIconUrl(e.target.value)}
                placeholder="https://... optional app icon URL"
                className="flex-1 min-w-[200px] h-11 px-3.5 rounded-xl border border-slate-300 dark:border-[#293750] bg-white dark:bg-[#0B1220] text-sm text-slate-900 dark:text-[#F8FAFF]"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-700 dark:text-[#AAB8CC]">
                Phone Screenshots ({screenshots.length}/8)
              </span>
              <input
                ref={shotInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleShotUpload(file);
                }}
              />
              <button
                type="button"
                disabled={shotUploading || screenshots.length >= 8}
                onClick={() => shotInputRef.current?.click()}
                className="text-xs font-medium text-[#36C5F0] hover:underline inline-flex items-center gap-1 disabled:opacity-50"
              >
                {shotUploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                Upload Screenshot
              </button>
            </div>
            <div className="flex gap-2">
              <input
                type="url"
                value={newScreenshot}
                onChange={(e) => setNewScreenshot(e.target.value)}
                placeholder="https://... genuine screenshot URL"
                className="flex-1 h-10 px-3 rounded-xl border border-slate-300 dark:border-[#293750] bg-white dark:bg-[#0B1220] text-sm text-slate-900 dark:text-[#F8FAFF]"
              />
              <button
                type="button"
                onClick={handleAddScreenshot}
                className="px-4 h-10 rounded-xl border border-slate-300 dark:border-[#293750] text-xs font-medium inline-flex items-center gap-1"
              >
                <Plus className="w-4 h-4" />
                Add
              </button>
            </div>
            {screenshots.length > 0 && (
              <div className="flex flex-wrap gap-2.5 pt-1">
                {screenshots.map((shot, idx) => (
                  <div key={`${shot}-${idx}`} className="relative w-20 h-32 rounded-xl overflow-hidden border border-slate-200 dark:border-[#293750] bg-[#0B1220]">
                    <img src={shot} alt={`Screenshot ${idx + 1}`} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setScreenshots((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-slate-950/80 text-white flex items-center justify-center"
                      aria-label={`Remove screenshot ${idx + 1}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Section 6: Content Rating, Permissions, Data Safety & Declarations */}
        <div className="rounded-2xl border border-slate-200 dark:border-[#293750] bg-slate-50 dark:bg-[#0D1424] p-4 sm:p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFF]">
            Content Rating, Permissions &amp; Safety Declarations
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-[#AAB8CC] mb-1.5">
                Content Rating
              </label>
              <select
                value={contentRating}
                onChange={(e) => setContentRating(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-[#293750] bg-white dark:bg-[#0B1220] text-sm text-slate-900 dark:text-[#F8FAFF]"
              >
                {CONTENT_RATINGS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-[#AAB8CC] mb-1.5">
                Target Audience
              </label>
              <select
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-[#293750] bg-white dark:bg-[#0B1220] text-sm text-slate-900 dark:text-[#F8FAFF]"
              >
                <option value="General Audience">General Audience</option>
                <option value="Ages 13+">Ages 13+</option>
                <option value="Ages 18+">Ages 18+</option>
                <option value="All Ages / Family">All Ages / Family</option>
              </select>
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-700 dark:text-[#AAB8CC] mb-2">Declared Android Permissions</p>
            <div className="flex flex-wrap gap-2">
              {PERMISSION_OPTIONS.map((perm) => {
                const active = permissionsDeclared.includes(perm);
                return (
                  <button
                    key={perm}
                    type="button"
                    onClick={() => toggleMulti(permissionsDeclared, perm, setPermissionsDeclared)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors ${
                      active
                        ? 'border-[#2864F0] bg-[#2864F0]/15 text-[#36C5F0]'
                        : 'border-slate-300 dark:border-[#293750] text-slate-600 dark:text-[#AAB8CC]'
                    }`}
                  >
                    {perm}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-700 dark:text-[#AAB8CC] mb-2">Data Safety Declaration</p>
            <div className="flex flex-wrap gap-2">
              {DATA_SAFETY_OPTIONS.map((item) => {
                const active = dataSafetyDeclared.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleMulti(dataSafetyDeclared, item, setDataSafetyDeclared)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors ${
                      active
                        ? 'border-[#20C997] bg-[#20C997]/15 text-[#20C997]'
                        : 'border-slate-300 dark:border-[#293750] text-slate-600 dark:text-[#AAB8CC]'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-[#293750]">
            <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-[#AAB8CC] cursor-pointer">
              <input
                type="checkbox"
                checked={copyrightAccepted}
                onChange={(e) => setCopyrightAccepted(e.target.checked)}
                className="mt-0.5 rounded text-[#2864F0]"
              />
              <span>I confirm I own the copyright or have explicit permission to distribute this application.</span>
            </label>
            {fieldErrors.copyrightAccepted && <p className="text-[11px] text-[#F05A71]">{fieldErrors.copyrightAccepted}</p>}

            <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-[#AAB8CC] cursor-pointer">
              <input
                type="checkbox"
                checked={testingConfirmed}
                onChange={(e) => setTestingConfirmed(e.target.checked)}
                className="mt-0.5 rounded text-[#2864F0]"
              />
              <span>I confirm I tested this package on an Android device and its listing metadata is truthful.</span>
            </label>
            {fieldErrors.testingConfirmed && <p className="text-[11px] text-[#F05A71]">{fieldErrors.testingConfirmed}</p>}
          </div>
        </div>

        {/* Submit Actions */}
        <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-[#293750]">
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSubmit('draft')}
            className="px-5 py-2.5 rounded-xl border border-slate-300 dark:border-[#293750] text-sm font-medium text-slate-700 dark:text-[#AAB8CC] hover:text-white disabled:opacity-50"
          >
            Save Draft
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSubmit('pending')}
            className="px-6 py-2.5 rounded-xl nova-gradient-primary hover:opacity-95 text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            {isUpdateRelease ? 'Submit Update for Review' : 'Submit for Free Review'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function MyAppsScreen() {
  const { user, myApps, developerProfile, setEditingSubmissionId, navigate, notify } = useApp();
  const [deleteTarget, setDeleteTarget] = useState<AppListing | null>(null);
  const [deleting, setDeleting] = useState(false);

  if (!user) {
    return (
      <EmptyState
        icon={<Package className="w-6 h-6" />}
        title="Sign in to view Developer Dashboard"
        description="Track your free Android app submissions, real download counts, and review feedback in real time."
        actionLabel="Sign In"
        onAction={() => navigate('login')}
      />
    );
  }

  const totalDownloads = myApps.reduce((sum, a) => sum + (a.clickCount || 0), 0);
  const publishedCount = myApps.filter((a) => a.status === 'published').length;
  const reviewCount = myApps.filter((a) => ['pending', 'under_review', 'approved'].includes(a.status)).length;
  const rejectedCount = myApps.filter((a) => ['rejected', 'changes_requested', 'suspended'].includes(a.status)).length;

  const statusTone = (status: AppStatus) => {
    if (status === 'published') return 'text-[#20C997]';
    if (['pending', 'under_review', 'approved'].includes(status)) return 'text-[#FFB547]';
    if (['rejected', 'suspended', 'removed'].includes(status)) return 'text-[#F05A71]';
    if (status === 'changes_requested') return 'text-[#36C5F0]';
    return 'text-[#AAB8CC]';
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteOwnSubmission(deleteTarget.id);
      notify(`Deleted "${deleteTarget.name}".`, 'info');
      setDeleteTarget(null);
    } catch (err) {
      notify((err as Error).message || 'Could not delete submission.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-[#F8FAFF]">
            Developer Dashboard
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AAB8CC] mt-1">
            {developerProfile ? `Registered as ${developerProfile.displayName} · Free forever` : 'Real-time submission status and app updates.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingSubmissionId(null);
            navigate('submit-app');
          }}
          className="px-4 py-2.5 rounded-xl nova-gradient-primary text-white text-sm font-semibold inline-flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Publish New App
        </button>
      </div>

      {/* Real Developer KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Submitted', value: myApps.length },
          { label: 'Published', value: publishedCount },
          { label: 'Under Review', value: reviewCount },
          { label: 'Total Downloads', value: totalDownloads },
        ].map((k) => (
          <div
            key={k.label}
            className="rounded-2xl border border-slate-200 dark:border-[#293750] bg-white dark:bg-[#151F35] p-4"
          >
            <p className="text-[11px] text-slate-500 dark:text-[#AAB8CC]">{k.label}</p>
            <p className="font-display text-2xl font-bold mt-1 tabular-nums text-slate-900 dark:text-[#F8FAFF]">
              {k.value}
            </p>
          </div>
        ))}
      </div>

      {rejectedCount > 0 && (
        <div className="rounded-xl border border-[#FFB547]/40 bg-[#FFB547]/10 p-3 text-xs text-[#FFB547]">
          {rejectedCount} app(s) need attention. Open them below to review feedback and resubmit.
        </div>
      )}

      {myApps.length === 0 ? (
        <EmptyState
          icon={<Upload className="w-6 h-6" />}
          title="No apps published yet"
          description="Submit your first Android APK completely free. Once approved by the Owner Admin, your app goes live immediately."
          actionLabel="Publish Your First App"
          onAction={() => {
            setEditingSubmissionId(null);
            navigate('submit-app');
          }}
        />
      ) : (
        <div className="space-y-3">
          {myApps.map((app) => {
            const dlUrl = getPrimaryDownloadUrl(app);
            const canEdit = ['draft', 'pending', 'changes_requested', 'rejected'].includes(app.status);
            const canUpdate = app.status === 'published';
            const canDelete = ['draft', 'pending', 'changes_requested', 'rejected'].includes(app.status);
            return (
              <div
                key={app.id}
                className="rounded-2xl border border-slate-200 dark:border-[#293750] bg-white dark:bg-[#151F35] p-4 sm:p-5 space-y-3"
              >
                <div className="flex items-start gap-3.5">
                  <AppIcon src={app.iconUrl} name={app.name} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-[#F8FAFF] truncate">
                        {app.name}
                      </h2>
                      <span className={`inline-flex items-center gap-1 text-xs font-semibold ${statusTone(app.status)}`}>
                        {app.status === 'published' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                        {APP_STATUS_LABELS[app.status] || app.status}
                      </span>
                    </div>
                    <p className="text-xs font-mono text-slate-500 dark:text-[#AAB8CC] truncate mt-0.5">
                      {app.packageName} · v{app.version} (code {app.versionCode || 1})
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-[#AAB8CC] mt-1 tabular-nums">
                      Updated {formatTimestamp(app.updatedAt)} · {app.clickCount || 0} downloads
                    </p>
                  </div>
                </div>

                {app.rejectionNote && (
                  <div className="rounded-xl border border-[#FFB547]/30 bg-[#FFB547]/10 p-3 text-xs text-[#FFB547]">
                    <strong>Reviewer note:</strong> {app.rejectionNote}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-[#293750]/80">
                  {app.status === 'published' && (
                    <button
                      type="button"
                      onClick={() => navigate('app-details', { appId: app.id })}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#293750] text-xs font-medium"
                    >
                      View Live
                    </button>
                  )}
                  {dlUrl && (
                    <a
                      href={dlUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#293750] text-xs font-medium inline-flex items-center gap-1"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Download Link
                    </a>
                  )}
                  {canUpdate && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSubmissionId(app.id);
                        navigate('submit-app');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#2864F0]/15 text-[#36C5F0] text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <ArrowUpCircle className="w-3.5 h-3.5" />
                      Publish Update
                    </button>
                  )}
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSubmissionId(app.id);
                        navigate('submit-app');
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#293750] text-xs font-medium inline-flex items-center gap-1"
                    >
                      <Pencil className="w-3 h-3" />
                      Edit
                    </button>
                  )}
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(app)}
                      className="px-3 py-1.5 rounded-lg text-[#F05A71] hover:bg-[#F05A71]/10 text-xs font-medium inline-flex items-center gap-1 ml-auto"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={Boolean(deleteTarget)} title="Delete Submission" onClose={() => setDeleteTarget(null)}>
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-[#AAB8CC]">
            Permanently remove <strong>{deleteTarget?.name}</strong>? This action cannot be undone.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-[#293750] text-xs"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={handleConfirmDelete}
              className="px-4 py-2 rounded-xl bg-[#F05A71] text-white text-xs font-semibold disabled:opacity-60"
            >
              {deleting ? 'Deleting...' : 'Delete Permanently'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
