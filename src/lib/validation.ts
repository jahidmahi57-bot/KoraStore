import { BLUEPRINT_LIMITS, type AppSourceType, type AppStatus } from '../types/marketplace';

export function isValidSafeUrl(url: string): boolean {
  if (!url) return true;
  if (url.startsWith('/src/assets/images/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function sanitizeExternalHref(url?: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function getPrimaryDownloadUrl(app: { downloadUrl?: string }): string | null {
  return sanitizeExternalHref(app.downloadUrl || '');
}

export function getDownloadButtonLabel(app: { sourceType?: AppSourceType; downloadUrl?: string }): string {
  const url = app.downloadUrl || '';
  if (app.sourceType === 'apk' || url.toLowerCase().includes('.apk')) return 'Download APK';
  if (app.sourceType === 'web') return 'Open App';
  return 'Download';
}

export function validatePackageName(pkg: string): string | null {
  const trimmed = pkg.trim();
  if (trimmed.length < 5 || trimmed.length > 120) {
    return 'Package name must be between 5 and 120 characters.';
  }
  if (!BLUEPRINT_LIMITS.PACKAGE_REGEX.test(trimmed)) {
    return 'Use standard reverse-domain format (e.g., com.yourname.appname).';
  }
  return null;
}

export async function computeFileSha256(file: File | Blob): Promise<string> {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function validateApkFile(file: File, maxMb = 100): string | null {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.aab')) {
    return 'Android App Bundles (.aab) require a server bundletool pipeline which is not configured yet. Please upload an installable .apk file instead.';
  }
  if (!lower.endsWith('.apk')) {
    return 'Only valid Android .apk package files can be uploaded directly.';
  }
  const maxBytes = maxMb * 1024 * 1024;
  if (file.size <= 0) {
    return 'The selected file is empty.';
  }
  if (file.size > maxBytes) {
    return `File exceeds the ${maxMb} MB upload limit. Host larger APKs on GitHub Releases and paste the HTTPS link below.`;
  }
  return null;
}

export function validateImageFile(file: File, maxMb = 5): string | null {
  const allowed = ['image/png', 'image/jpeg', 'image/webp'];
  if (!allowed.includes(file.type)) {
    return 'Upload PNG, JPG, or WebP images only.';
  }
  if (file.size > maxMb * 1024 * 1024) {
    return `Image exceeds the ${maxMb} MB limit.`;
  }
  return null;
}

export function validateAppForm(input: {
  name: string;
  packageName: string;
  developerName: string;
  categoryId: string;
  shortSummary: string;
  description: string;
  version: string;
  versionCode?: number;
  iconUrl: string;
  screenshots: string[];
  privacyPolicyUrl: string;
  googlePlayUrl: string;
  downloadUrl?: string;
  downloadSize?: string;
  contactEmail?: string;
  status: AppStatus;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (input.name.trim().length < BLUEPRINT_LIMITS.APP_NAME_MIN || input.name.trim().length > BLUEPRINT_LIMITS.APP_NAME_MAX) {
    errors.name = 'Application name must be 2–80 characters.';
  }
  const pkgErr = validatePackageName(input.packageName);
  if (pkgErr) errors.packageName = pkgErr;
  if (input.developerName.trim().length < 2 || input.developerName.trim().length > 80) {
    errors.developerName = 'Developer name must be 2–80 characters.';
  }
  if (!input.categoryId.trim()) {
    errors.categoryId = 'Select a category.';
  }
  if (input.shortSummary.trim().length > BLUEPRINT_LIMITS.SUMMARY_MAX) {
    errors.shortSummary = 'Short summary cannot exceed 180 characters.';
  }
  if (input.description.trim().length < BLUEPRINT_LIMITS.DESCRIPTION_MIN || input.description.trim().length > BLUEPRINT_LIMITS.DESCRIPTION_MAX) {
    errors.description = 'Description must be 10–4000 characters.';
  }
  if (!input.version.trim() || input.version.trim().length > 32) {
    errors.version = 'Version must be 1–32 characters.';
  }
  if (input.versionCode !== undefined && (!Number.isInteger(input.versionCode) || input.versionCode < 1)) {
    errors.versionCode = 'Version code must be a whole number (1 or higher).';
  }
  if (input.iconUrl.trim() && !isValidSafeUrl(input.iconUrl.trim())) {
    errors.iconUrl = 'Icon URL must use HTTPS or a bundled marketplace image.';
  }
  if (input.screenshots.length > BLUEPRINT_LIMITS.SCREENSHOTS_MAX) {
    errors.screenshots = 'Maximum of 8 screenshots allowed.';
  }
  for (const shot of input.screenshots) {
    if (!isValidSafeUrl(shot.trim())) {
      errors.screenshots = 'All screenshot URLs must use HTTPS.';
      break;
    }
  }
  if (input.privacyPolicyUrl.trim() && !input.privacyPolicyUrl.trim().startsWith('https://')) {
    errors.privacyPolicyUrl = 'Privacy policy URL must start with https://';
  }
  if (input.contactEmail && input.contactEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.contactEmail.trim())) {
    errors.contactEmail = 'Enter a valid developer contact email.';
  }
  const primaryLink = (input.downloadUrl || '').trim();
  if (!primaryLink) {
    errors.downloadUrl = 'Enter a valid HTTPS download link or upload your APK file.';
  } else if (!primaryLink.startsWith('https://')) {
    errors.downloadUrl = 'Download URL must start with https://';
  } else if (primaryLink.toLowerCase().endsWith('.aab')) {
    errors.downloadUrl = 'AAB files are not directly installable without a bundletool server. Provide an installable APK URL instead.';
  }
  return errors;
}

export function slugifyCategory(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 48);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function formatTimestamp(ts?: { toDate?: () => Date; seconds?: number } | null): string {
  if (!ts) return 'Just now';
  const date = typeof ts.toDate === 'function' ? ts.toDate() : ts.seconds ? new Date(ts.seconds * 1000) : null;
  if (!date) return 'Just now';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatRelativeDate(ts?: { toDate?: () => Date; seconds?: number } | null): string {
  if (!ts) return 'Now';
  const date = typeof ts.toDate === 'function' ? ts.toDate() : ts.seconds ? new Date(ts.seconds * 1000) : null;
  if (!date) return 'Now';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
