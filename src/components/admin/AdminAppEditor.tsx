import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Plus, X, Loader2, Upload, Trash2, AlertCircle } from 'lucide-react';
import { saveAppListing, deleteAppListingAdmin } from '../../lib/dataService';
import { serverValidateAppListing } from '../../lib/adminApi';
import { uploadMarketplaceFile } from '../../lib/firebase';
import { validateAppForm } from '../../lib/validation';
import {
  type AppListing,
  type AppSourceType,
  type AppStatus,
  type Category,
} from '../../types/marketplace';
import { AppIcon } from '../ui/Primitives';

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function AdminAppEditor({
  existingApp,
  categories,
  onSaved,
  onCancel,
  notify,
}: {
  existingApp: AppListing | null;
  categories: Category[];
  onSaved: () => Promise<void>;
  onCancel: () => void;
  notify: (text: string, type?: 'success' | 'error' | 'info') => void;
}) {
  const [name, setName] = useState(existingApp?.name || '');
  const [packageName, setPackageName] = useState(existingApp?.packageName || '');
  const [developerName, setDeveloperName] = useState(existingApp?.developerName || '');
  const [categoryId, setCategoryId] = useState(existingApp?.categoryId || categories[0]?.id || '');
  const [shortSummary, setShortSummary] = useState(existingApp?.shortSummary || '');
  const [description, setDescription] = useState(existingApp?.description || '');
  const [version, setVersion] = useState(existingApp?.version || '1.0.0');
  const [iconUrl, setIconUrl] = useState(existingApp?.iconUrl || '');
  const [screenshots, setScreenshots] = useState<string[]>(existingApp?.screenshots || []);
  const [newScreenshot, setNewScreenshot] = useState('');
  const [privacyPolicyUrl, setPrivacyPolicyUrl] = useState(existingApp?.privacyPolicyUrl || '');
  const [downloadUrl, setDownloadUrl] = useState(existingApp?.downloadUrl || '');
  const [downloadSize, setDownloadSize] = useState(existingApp?.downloadSize || '');
  const [sourceType, setSourceType] = useState<AppSourceType>(existingApp?.sourceType || 'apk');
  const [isPopular, setIsPopular] = useState(existingApp?.isPopular ?? false);
  const [isTrending, setIsTrending] = useState(existingApp?.isTrending ?? false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const [apkProgress, setApkProgress] = useState<number | null>(null);
  const [iconUploading, setIconUploading] = useState(false);
  const [shotUploading, setShotUploading] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  const apkInputRef = useRef<HTMLInputElement>(null);
  const iconInputRef = useRef<HTMLInputElement>(null);
  const shotInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!categoryId && categories.length > 0) {
      setCategoryId(categories[0].id);
    }
  }, [categories, categoryId]);

  const handleApkUpload = async (file: File) => {
    setUploadNotice(null);
    setApkProgress(0);
    try {
      const url = await uploadMarketplaceFile(file, 'apks', (pct) => setApkProgress(pct));
      setDownloadUrl(url);
      setDownloadSize(formatBytes(file.size));
      setSourceType('apk');
      notify('APK uploaded to Firebase Storage.', 'success');
    } catch (err) {
      setUploadNotice((err as Error).message || 'Storage upload unavailable. Paste an HTTPS link below.');
    } finally {
      setApkProgress(null);
      if (apkInputRef.current) apkInputRef.current.value = '';
    }
  };

  const handleIconUpload = async (file: File) => {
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
    setUploadNotice(null);
    setShotUploading(true);
    try {
      const url = await uploadMarketplaceFile(file, 'screenshots');
      setScreenshots((prev) => [...prev, url]);
      notify('Screenshot uploaded.', 'success');
    } catch (err) {
      setUploadNotice((err as Error).message || 'Screenshot upload unavailable. Paste an HTTPS URL instead.');
    } finally {
      setShotUploading(false);
      if (shotInputRef.current) shotInputRef.current.value = '';
    }
  };

  const handleAddScreenshot = () => {
    const trimmed = newScreenshot.trim();
    if (!trimmed) return;
    if (!trimmed.startsWith('https://') && !trimmed.startsWith('/src/assets/images/')) {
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

  const handleSave = async (targetStatus: AppStatus) => {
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
      versionCode: existingApp?.versionCode ?? 1,
      minAndroidVersion: existingApp?.minAndroidVersion ?? 'Android 8.0+',
      architecture: existingApp?.architecture ?? 'universal',
      whatsNew: existingApp?.whatsNew ?? '',
      iconUrl,
      screenshots,
      privacyPolicyUrl,
      googlePlayUrl: '',
      downloadUrl,
      downloadSize,
      sha256: existingApp?.sha256 ?? '',
      sourceType,
      contactEmail: existingApp?.contactEmail ?? '',
      contentRating: existingApp?.contentRating ?? 'Everyone',
      targetAudience: existingApp?.targetAudience ?? 'General Audience',
      permissionsDeclared: existingApp?.permissionsDeclared ?? [],
      dataSafetyDeclared: existingApp?.dataSafetyDeclared ?? [],
      copyrightAccepted: existingApp?.copyrightAccepted ?? true,
      testingConfirmed: existingApp?.testingConfirmed ?? true,
      scanStatus: existingApp?.scanStatus ?? 'unavailable',
      scanNote: existingApp?.scanNote ?? 'Security scan unavailable (no external scanner configured)',
      rejectionNote: existingApp?.rejectionNote ?? '',
      status: targetStatus,
      isPopular,
      isTrending,
    };

    const errors = validateAppForm(payload);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      notify('Please correct the highlighted validation errors.', 'error');
      return;
    }

    setSaving(true);
    try {
      await serverValidateAppListing(payload);
      await saveAppListing({ ...payload, id: existingApp?.id });
      notify(
        existingApp
          ? `Updated "${name.trim()}" (${targetStatus}).`
          : `Created "${name.trim()}" as ${targetStatus}.`,
        'success'
      );
      await onSaved();
    } catch (err) {
      notify((err as Error).message || 'Could not save listing.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!existingApp) return;
    setSaving(true);
    try {
      await deleteAppListingAdmin(existingApp.id, existingApp.name);
      notify(`Deleted "${existingApp.name}".`, 'info');
      await onSaved();
    } catch (err) {
      notify((err as Error).message || 'Could not delete app.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Apps
        </button>
        {existingApp && (
          <button
            type="button"
            disabled={saving}
            onClick={handleDelete}
            className="px-3.5 py-2 rounded-xl bg-red-500/10 hover:bg-red-600 text-red-600 dark:text-red-400 hover:text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete Listing
          </button>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1629] p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              {existingApp ? `Edit ${existingApp.name}` : 'Add Android Application'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Upload an APK directly or paste any public HTTPS download link (GitHub Releases, Google Drive, or your website).
            </p>
          </div>
          {existingApp?.submitterEmail && (
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
              Submitter: {existingApp.submitterEmail}
            </span>
          )}
        </div>

        {uploadNotice && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{uploadNotice}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="ed-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Application Name *
            </label>
            <input
              id="ed-name"
              type="text"
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Nova Reader"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-sm text-slate-900 dark:text-white"
            />
            {fieldErrors.name && <p className="text-xs text-red-500 mt-1">{fieldErrors.name}</p>}
          </div>

          <div>
            <label htmlFor="ed-pkg" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Package Name *
            </label>
            <input
              id="ed-pkg"
              type="text"
              maxLength={120}
              value={packageName}
              onChange={(e) => setPackageName(e.target.value)}
              placeholder="com.example.novareader"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-sm font-mono text-slate-900 dark:text-white"
            />
            {fieldErrors.packageName && <p className="text-xs text-red-500 mt-1">{fieldErrors.packageName}</p>}
          </div>

          <div>
            <label htmlFor="ed-dev" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Developer Name *
            </label>
            <input
              id="ed-dev"
              type="text"
              maxLength={80}
              value={developerName}
              onChange={(e) => setDeveloperName(e.target.value)}
              placeholder="Developer or Studio"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-sm text-slate-900 dark:text-white"
            />
            {fieldErrors.developerName && <p className="text-xs text-red-500 mt-1">{fieldErrors.developerName}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ed-cat" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Category *
              </label>
              <select
                id="ed-cat"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-sm text-slate-900 dark:text-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {fieldErrors.categoryId && <p className="text-xs text-red-500 mt-1">{fieldErrors.categoryId}</p>}
            </div>

            <div>
              <label htmlFor="ed-ver" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Version *
              </label>
              <input
                id="ed-ver"
                type="text"
                maxLength={32}
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                placeholder="1.0.0"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-sm font-mono text-slate-900 dark:text-white"
              />
              {fieldErrors.version && <p className="text-xs text-red-500 mt-1">{fieldErrors.version}</p>}
            </div>
          </div>
        </div>

        {/* Download URL + Direct APK Upload */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1220] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white">Download Source *</h3>
              <p className="text-xs text-slate-500">Upload an APK file or paste any public HTTPS download link.</p>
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
                disabled={apkProgress !== null}
                onClick={() => apkInputRef.current?.click()}
                className="px-3 py-1.5 rounded-lg border border-blue-500/40 bg-blue-500/10 hover:bg-blue-600 text-blue-600 dark:text-blue-400 hover:text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
              >
                {apkProgress !== null ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    {apkProgress}%
                  </>
                ) : (
                  <>
                    <Upload className="w-3.5 h-3.5" />
                    Upload APK
                  </>
                )}
              </button>
            </div>
          </div>

          {apkProgress !== null && (
            <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div className="h-full bg-blue-600 transition-all" style={{ width: `${apkProgress}%` }} />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={sourceType}
              onChange={(e) => setSourceType(e.target.value as AppSourceType)}
              aria-label="Distribution source type"
              className="h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F1629] text-sm text-slate-900 dark:text-white"
            >
              <option value="apk">Direct APK Download</option>
              <option value="direct">HTTPS Link / Drive / GitHub</option>
              <option value="web">Web App / PWA</option>
            </select>
            <input
              id="ed-dl"
              type="url"
              maxLength={600}
              value={downloadUrl}
              onChange={(e) => setDownloadUrl(e.target.value)}
              placeholder="https://... direct APK or release URL"
              className="sm:col-span-2 h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F1629] text-sm font-mono text-slate-900 dark:text-white"
            />
          </div>
          {fieldErrors.downloadUrl && <p className="text-xs text-red-500">{fieldErrors.downloadUrl}</p>}

          <div className="max-w-xs">
            <input
              type="text"
              maxLength={32}
              value={downloadSize}
              onChange={(e) => setDownloadSize(e.target.value)}
              placeholder="Size (e.g., 14.2 MB)"
              className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F1629] text-xs text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div>
          <label htmlFor="ed-privacy" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Privacy Policy URL (optional, HTTPS)
          </label>
          <input
            id="ed-privacy"
            type="url"
            maxLength={500}
            value={privacyPolicyUrl}
            onChange={(e) => setPrivacyPolicyUrl(e.target.value)}
            placeholder="https://example.com/privacy"
            className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-sm text-slate-900 dark:text-white"
          />
          {fieldErrors.privacyPolicyUrl && <p className="text-xs text-red-500 mt-1">{fieldErrors.privacyPolicyUrl}</p>}
        </div>

        <div>
          <label htmlFor="ed-summary" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Short Summary (max 180 chars)
          </label>
          <input
            id="ed-summary"
            type="text"
            maxLength={180}
            value={shortSummary}
            onChange={(e) => setShortSummary(e.target.value)}
            placeholder="Concise one-line tagline shown on marketplace cards."
            className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-sm text-slate-900 dark:text-white"
          />
        </div>

        <div>
          <label htmlFor="ed-desc" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Full Description *
          </label>
          <textarea
            id="ed-desc"
            rows={5}
            maxLength={4000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Detailed description of features, permissions, and supported Android capabilities..."
            className="w-full p-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-sm text-slate-900 dark:text-white"
          />
          {fieldErrors.description && <p className="text-xs text-red-500 mt-1">{fieldErrors.description}</p>}
        </div>

        {/* Icon Selection + Upload */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Application Icon</span>
            <div>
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
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
              >
                {iconUploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                Upload Image
              </button>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <AppIcon src={iconUrl} name={name || 'App'} size="lg" />
            <input
              type="url"
              maxLength={600}
              value={iconUrl}
              onChange={(e) => setIconUrl(e.target.value)}
              placeholder="https://... optional app icon URL (or upload above)"
              className="flex-1 min-w-[200px] h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-sm text-slate-900 dark:text-white"
            />
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Leave blank to display the app&apos;s initials badge until a real icon is uploaded or linked.
          </p>
        </div>

        {/* Screenshots + Upload */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Screenshots ({screenshots.length}/8)
            </span>
            <div>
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
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 disabled:opacity-50"
              >
                {shotUploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                Upload Image
              </button>
            </div>
          </div>
          <div className="flex gap-2">
            <input
              type="url"
              value={newScreenshot}
              onChange={(e) => setNewScreenshot(e.target.value)}
              placeholder="https://... screenshot URL"
              className="flex-1 h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-sm text-slate-900 dark:text-white"
            />
            <button
              type="button"
              onClick={handleAddScreenshot}
              className="px-4 h-10 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium inline-flex items-center gap-1"
            >
              <Plus className="w-4 h-4" />
              Add
            </button>
          </div>
          {screenshots.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {screenshots.map((shot, idx) => (
                <div key={idx} className="relative group w-32 aspect-video rounded-lg overflow-hidden border border-slate-300 dark:border-slate-700">
                  <img src={shot} alt={`Preview ${idx + 1}`} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setScreenshots((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="Remove screenshot"
                    className="absolute top-1 right-1 w-6 h-6 rounded-full bg-slate-950/80 text-white flex items-center justify-center"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Discovery Flags */}
        <div className="flex flex-wrap gap-6 pt-2">
          <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={isPopular}
              onChange={(e) => setIsPopular(e.target.checked)}
              className="w-4 h-4 rounded accent-blue-600"
            />
            Feature in Popular Apps
          </label>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={isTrending}
              onChange={(e) => setIsTrending(e.target.checked)}
              className="w-4 h-4 rounded accent-violet-600"
            />
            Feature in Trending Apps
          </label>
        </div>

        {/* Action Buttons */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave('draft')}
            className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            Save Draft
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave('pending')}
            className="px-4 py-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-sm font-medium"
          >
            Save Pending
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave('published')}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Publish Listing
          </button>
        </div>
      </div>
    </div>
  );
}
