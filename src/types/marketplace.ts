import type { Timestamp } from 'firebase/firestore';

export type AppStatus =
  | 'draft'
  | 'pending'
  | 'under_review'
  | 'changes_requested'
  | 'approved'
  | 'published'
  | 'rejected'
  | 'suspended'
  | 'removed'
  | 'unpublished';

export type ScanStatus = 'unavailable' | 'pending' | 'passed' | 'flagged';
export type DownloadStatus = 'started' | 'completed' | 'failed' | 'cancelled';
export type ThemePreference = 'dark' | 'light' | 'system';
export type ReviewStatus = 'visible' | 'hidden';
export type NotificationType = 'release' | 'update' | 'security' | 'review' | 'system';
export type ReportTargetType = 'app' | 'review' | 'support';
export type ReportStatus = 'open' | 'reviewing' | 'resolved' | 'dismissed';
export type AppSourceType = 'direct' | 'apk' | 'web';

export type UserScreen =
  | 'splash'
  | 'onboarding'
  | 'register'
  | 'login'
  | 'home'
  | 'search'
  | 'categories'
  | 'popular'
  | 'trending'
  | 'recent'
  | 'app-details'
  | 'screenshots'
  | 'ratings'
  | 'reviews'
  | 'favorites'
  | 'downloads'
  | 'submit-app'
  | 'my-apps'
  | 'profile'
  | 'notifications'
  | 'help'
  | 'privacy'
  | 'settings';

export type AdminSection =
  | 'overview'
  | 'apps'
  | 'app-editor'
  | 'categories'
  | 'analytics'
  | 'users'
  | 'reviews'
  | 'notifications'
  | 'reports'
  | 'logs'
  | 'security'
  | 'store-settings';

export interface AdminAccount {
  id?: string;
  uid: string;
  email: string;
  displayName: string;
  role: 'owner';
  otpEnabled: boolean;
  sessionEpoch: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserProfile {
  id?: string;
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  themePreference: ThemePreference;
  notificationsEnabled: boolean;
  language: string;
  accountStatus: 'active' | 'suspended';
  role: 'user';
  sessionEpoch: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DeveloperProfile {
  id?: string;
  uid: string;
  displayName: string;
  contactEmail: string;
  website: string;
  privacyPolicyUrl: string;
  agreementAccepted: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  iconKey: string;
  displayOrder: number;
  appCount: number;
  enabled?: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AppListing {
  id: string;
  name: string;
  packageName: string;
  developerName: string;
  categoryId: string;
  categoryName: string;
  shortSummary: string;
  description: string;
  version: string;
  versionCode?: number;
  minAndroidVersion?: string;
  architecture?: string;
  whatsNew?: string;
  iconUrl: string;
  screenshots: string[];
  privacyPolicyUrl: string;
  googlePlayUrl: string;
  downloadUrl?: string;
  downloadSize?: string;
  sha256?: string;
  sourceType?: AppSourceType;
  contactEmail?: string;
  contentRating?: string;
  targetAudience?: string;
  permissionsDeclared?: string[];
  dataSafetyDeclared?: string[];
  copyrightAccepted?: boolean;
  testingConfirmed?: boolean;
  scanStatus?: ScanStatus;
  scanNote?: string;
  submitterEmail?: string;
  rejectionNote?: string;
  status: AppStatus;
  isPopular: boolean;
  isTrending: boolean;
  averageRating: number;
  reviewCount: number;
  clickCount: number;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AppVersion {
  id: string;
  appId: string;
  packageName: string;
  version: string;
  versionCode: number;
  releaseNotes: string;
  downloadUrl: string;
  downloadSize: string;
  sha256: string;
  minAndroidVersion: string;
  status: AppStatus;
  createdBy: string;
  createdAt?: Timestamp;
}

export interface DownloadRecord {
  id: string;
  userId: string;
  appId: string;
  appName: string;
  appIconUrl: string;
  packageName: string;
  version: string;
  versionCode: number;
  downloadUrl: string;
  sha256: string;
  status: DownloadStatus;
  createdAt?: Timestamp;
}

export interface StoreSettings {
  storeName: string;
  storeDescription: string;
  contactEmail: string;
  supportUrl: string;
  privacyPolicyUrl: string;
  termsUrl: string;
  maxUploadSizeMb: number;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  updatedAt?: Timestamp;
}

export interface SecurityScanRecord {
  id: string;
  appId: string;
  versionCode: number;
  sha256: string;
  fileFormat: string;
  status: ScanStatus;
  scannerName: string;
  summary: string;
  createdAt?: Timestamp;
}

export interface Review {
  id: string;
  appId: string;
  userId: string;
  authorName: string;
  rating: number;
  title: string;
  body: string;
  status: ReviewStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Favorite {
  id: string;
  userId: string;
  appId: string;
  appName: string;
  appIconUrl: string;
  developerName: string;
  categoryName: string;
  createdAt?: Timestamp;
}

export interface NotificationItem {
  id: string;
  recipientId: string;
  title: string;
  message: string;
  type: NotificationType;
  relatedAppId: string;
  read: boolean;
  createdAt?: Timestamp;
}

export interface Report {
  id: string;
  reporterId: string;
  reporterName: string;
  targetType: ReportTargetType;
  targetId: string;
  targetLabel: string;
  reason: string;
  details: string;
  status: ReportStatus;
  adminNote: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ActivityLog {
  id: string;
  actorId: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt?: Timestamp;
}

export const OWNER_ADMIN_EMAILS = [
  'jahidmahi57@gmail.com',
  'mdjahedvai941@gmail.com',
] as const;

export function isAuthorizedAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return (OWNER_ADMIN_EMAILS as readonly string[]).includes(email.trim().toLowerCase());
}

export const OWNER_ADMIN_EMAIL = OWNER_ADMIN_EMAILS[0];

export const PERMISSION_OPTIONS = [
  'Internet Access',
  'Location',
  'Camera',
  'Microphone',
  'Contacts',
  'Storage / Media',
  'Notifications',
  'Bluetooth',
  'SMS / Call Log',
  'Background Service',
] as const;

export const DATA_SAFETY_OPTIONS = [
  'No user data collected',
  'Account / email collected',
  'App diagnostics / crash logs',
  'Device identifiers collected',
  'Location data collected',
  'Media / files stored',
  'Data encrypted in transit (HTTPS)',
  'Third-party analytics / tracking SDK',
] as const;

export const CONTENT_RATINGS = [
  'Everyone',
  'Everyone 10+',
  'Teen',
  'Mature 17+',
] as const;

export const STANDARD_CATEGORIES = [
  { id: 'cat_tools', name: 'Tools', slug: 'tools', description: 'Everyday utilities and system helpers.', iconKey: 'wrench', displayOrder: 1 },
  { id: 'cat_education', name: 'Education', slug: 'education', description: 'Learning, courses, and study resources.', iconKey: 'book', displayOrder: 2 },
  { id: 'cat_entertainment', name: 'Entertainment', slug: 'entertainment', description: 'Shows, streaming, and leisure apps.', iconKey: 'smartphone', displayOrder: 3 },
  { id: 'cat_communication', name: 'Communication', slug: 'communication', description: 'Messaging, email, and calling tools.', iconKey: 'layers', displayOrder: 4 },
  { id: 'cat_productivity', name: 'Productivity', slug: 'productivity', description: 'Notes, tasks, calendars, and focus tools.', iconKey: 'briefcase', displayOrder: 5 },
  { id: 'cat_photography', name: 'Photography', slug: 'photography', description: 'Cameras, editors, and galleries.', iconKey: 'camera', displayOrder: 6 },
  { id: 'cat_video', name: 'Video', slug: 'video', description: 'Video players, editors, and recording.', iconKey: 'smartphone', displayOrder: 7 },
  { id: 'cat_music', name: 'Music', slug: 'music', description: 'Audio players, synths, and podcasts.', iconKey: 'music', displayOrder: 8 },
  { id: 'cat_lifestyle', name: 'Lifestyle', slug: 'lifestyle', description: 'Daily living, travel, and planning.', iconKey: 'compass', displayOrder: 9 },
  { id: 'cat_games', name: 'Games', slug: 'games', description: 'Action, puzzle, indie, and casual games.', iconKey: 'gamepad', displayOrder: 10 },
  { id: 'cat_business', name: 'Business', slug: 'business', description: 'Workspaces, documents, and team tools.', iconKey: 'briefcase', displayOrder: 11 },
  { id: 'cat_health', name: 'Health & Fitness', slug: 'health-fitness', description: 'Workouts, habits, and wellness tracking.', iconKey: 'activity', displayOrder: 12 },
  { id: 'cat_utilities', name: 'Utilities', slug: 'utilities', description: 'Security, backup, and device diagnostics.', iconKey: 'shield', displayOrder: 13 },
  { id: 'cat_other', name: 'Other', slug: 'other', description: 'Independent apps in other categories.', iconKey: 'layers', displayOrder: 14 },
] as const;

export const APP_STATUS_LABELS: Record<AppStatus, string> = {
  draft: 'Draft',
  pending: 'Submitted',
  under_review: 'Under Review',
  changes_requested: 'Changes Requested',
  approved: 'Approved',
  published: 'Published',
  rejected: 'Rejected',
  suspended: 'Suspended',
  removed: 'Removed',
  unpublished: 'Unpublished',
};

export const BLUEPRINT_LIMITS = {
  APP_NAME_MIN: 2,
  APP_NAME_MAX: 80,
  PACKAGE_REGEX: /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/,
  PLAY_URL_REGEX: /^https:\/\/play\.google\.com\/store\/apps\/details\?id=[a-zA-Z0-9._\-]+.*$/,
  SLUG_REGEX: /^[a-z0-9\-]+$/,
  DOC_ID_REGEX: /^[a-zA-Z0-9_\-]+$/,
  DESCRIPTION_MIN: 10,
  DESCRIPTION_MAX: 4000,
  SUMMARY_MAX: 180,
  SCREENSHOTS_MAX: 8,
  REVIEW_BODY_MIN: 5,
  REVIEW_BODY_MAX: 1500,
  REVIEW_TITLE_MAX: 100,
  REPORT_DETAILS_MIN: 5,
  REPORT_DETAILS_MAX: 1500,
} as const;

export const MARKETPLACE_ASSETS = {
  heroBanner: '/assets/aistudio/file_00000000f97892119875e01d57f4414c_7d0cd38c.png',
  onboardingShowcase: '/assets/aistudio/file_00000000f97892119875e01d57f4414c_7d0cd38c.png',
} as const;
