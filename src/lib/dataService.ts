import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  serverTimestamp,
  increment,
  writeBatch,
  onSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from './firebase';
import {
  isAuthorizedAdminEmail,
  STANDARD_CATEGORIES,
  type AdminAccount,
  type UserProfile,
  type DeveloperProfile,
  type Category,
  type AppListing,
  type AppVersion,
  type DownloadRecord,
  type DownloadStatus,
  type StoreSettings,
  type SecurityScanRecord,
  type ScanStatus,
  type Review,
  type Favorite,
  type NotificationItem,
  type Report,
  type ActivityLog,
  type AppStatus,
  type AppSourceType,
  type ThemePreference,
  type ReportStatus,
  type ReportTargetType,
  type NotificationType,
} from '../types/marketplace';

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export async function ensureUserProfile(): Promise<UserProfile | null> {
  const user = auth.currentUser;
  if (!user || !user.email) return null;
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as UserProfile) };
    }
    const profile: Omit<UserProfile, 'createdAt' | 'updatedAt'> & {
      createdAt: ReturnType<typeof serverTimestamp>;
      updatedAt: ReturnType<typeof serverTimestamp>;
    } = {
      uid: user.uid,
      displayName: (user.displayName || user.email.split('@')[0] || 'KoraStore User').slice(0, 80),
      email: user.email,
      photoURL: user.photoURL && user.photoURL.startsWith('https://') ? user.photoURL.slice(0, 600) : '',
      themePreference: 'dark',
      notificationsEnabled: true,
      language: 'en',
      accountStatus: 'active',
      role: 'user',
      sessionEpoch: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, profile);
    const fresh = await getDoc(ref);
    return { id: fresh.id, ...(fresh.data() as UserProfile) };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function ensureOwnerAdminDoc(): Promise<AdminAccount | null> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || !isAuthorizedAdminEmail(user.email)) return null;
  const path = `admins/${user.uid}`;
  try {
    const ref = doc(db, 'admins', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as AdminAccount) };
    }
    const data = {
      uid: user.uid,
      email: user.email!.toLowerCase(),
      displayName: (user.displayName || 'Owner Admin').slice(0, 80),
      role: 'owner' as const,
      otpEnabled: true,
      sessionEpoch: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, data);
    const fresh = await getDoc(ref);
    return { id: fresh.id, ...(fresh.data() as AdminAccount) };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateUserProfileSettings(
  uid: string,
  updates: Partial<{
    displayName: string;
    photoURL: string;
    themePreference: ThemePreference;
    notificationsEnabled: boolean;
    language: string;
  }>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function incrementUserSessionEpoch(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      sessionEpoch: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function incrementAdminSessionEpoch(uid: string): Promise<void> {
  const path = `admins/${uid}`;
  try {
    await updateDoc(doc(db, 'admins', uid), {
      sessionEpoch: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchPublishedApps(): Promise<AppListing[]> {
  try {
    const q = query(collection(db, 'apps'), where('status', '==', 'published'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppListing, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'apps');
  }
}

export async function fetchAllAppsAdmin(): Promise<AppListing[]> {
  try {
    const q = query(collection(db, 'apps'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppListing, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'apps');
  }
}

export async function fetchCategories(): Promise<Category[]> {
  try {
    const q = query(collection(db, 'categories'), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }))
      .sort((a, b) => a.displayOrder - b.displayOrder);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'categories');
  }
}

export function subscribePublishedApps(
  onData: (apps: AppListing[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'apps'), where('status', '==', 'published'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppListing, 'id'>) })));
    },
    (err) => {
      onError?.(err);
    }
  );
}

export function subscribeCategories(
  onData: (cats: Category[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'categories'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const sorted = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }))
        .sort((a, b) => a.displayOrder - b.displayOrder);
      onData(sorted);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export function subscribeMySubmissions(
  uid: string,
  onData: (apps: AppListing[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'apps'), where('createdBy', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<AppListing, 'id'>) }))
        .sort((a, b) => (b.updatedAt?.seconds || 0) - (a.updatedAt?.seconds || 0));
      onData(items);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export function subscribeAllAppsAdmin(
  onData: (apps: AppListing[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'apps'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<AppListing, 'id'>) }))
        .sort((a, b) => {
          if (a.status === 'pending' && b.status !== 'pending') return -1;
          if (b.status === 'pending' && a.status !== 'pending') return 1;
          return (b.updatedAt?.seconds || 0) - (a.updatedAt?.seconds || 0);
        });
      onData(items);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export function subscribeAllReportsAdmin(
  onData: (reports: Report[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'reports'), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Report, 'id'>) }))
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      onData(items);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export async function logAdminActivity(action: string, targetType: string, targetId: string, summary: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.email) return;
  const id = makeDocId('log');
  try {
    await setDoc(doc(db, 'activityLogs', id), {
      actorId: user.uid,
      actorEmail: user.email,
      action: action.slice(0, 80),
      targetType: targetType.slice(0, 40),
      targetId: targetId.slice(0, 128),
      summary: summary.slice(0, 300),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `activityLogs/${id}`);
  }
}

export async function saveAppListing(
  input: {
    id?: string;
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
    rejectionNote?: string;
    status: AppStatus;
    isPopular: boolean;
    isTrending: boolean;
  }
): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Admin authentication required.');
  const id = input.id || makeDocId('app');
  const path = `apps/${id}`;
  const cleanDownloadUrl = (input.downloadUrl || '').trim();
  const cleanSourceType: AppSourceType =
    input.sourceType || (cleanDownloadUrl.toLowerCase().endsWith('.apk') ? 'apk' : 'direct');

  const metaFields = {
    versionCode: Math.max(1, Math.floor(input.versionCode || 1)),
    minAndroidVersion: (input.minAndroidVersion || 'Android 8.0+').trim().slice(0, 32),
    architecture: (input.architecture || 'universal').trim().slice(0, 64),
    whatsNew: (input.whatsNew || '').trim().slice(0, 1500),
    sha256: (input.sha256 || '').trim().slice(0, 128),
    contactEmail: (input.contactEmail || user.email || '').trim().slice(0, 160),
    contentRating: (input.contentRating || 'Everyone').trim().slice(0, 48),
    targetAudience: (input.targetAudience || 'General Audience').trim().slice(0, 64),
    permissionsDeclared: (input.permissionsDeclared || []).slice(0, 20),
    dataSafetyDeclared: (input.dataSafetyDeclared || []).slice(0, 20),
    copyrightAccepted: input.copyrightAccepted ?? true,
    testingConfirmed: input.testingConfirmed ?? true,
    scanStatus: (input.scanStatus || 'unavailable') as ScanStatus,
    scanNote: (input.scanNote || 'Security scan unavailable (no external scanner configured)').trim().slice(0, 300),
  };

  try {
    if (input.id) {
      await updateDoc(doc(db, 'apps', id), {
        name: input.name.trim(),
        packageName: input.packageName.trim(),
        developerName: input.developerName.trim(),
        categoryId: input.categoryId,
        categoryName: input.categoryName,
        shortSummary: input.shortSummary.trim(),
        description: input.description.trim(),
        version: input.version.trim(),
        iconUrl: input.iconUrl.trim(),
        screenshots: input.screenshots.map((s) => s.trim()).filter(Boolean),
        privacyPolicyUrl: input.privacyPolicyUrl.trim(),
        googlePlayUrl: '',
        downloadUrl: cleanDownloadUrl,
        downloadSize: (input.downloadSize || '').trim().slice(0, 32),
        sourceType: cleanSourceType,
        ...metaFields,
        rejectionNote: input.status === 'published' ? '' : (input.rejectionNote || '').trim().slice(0, 500),
        status: input.status,
        isPopular: input.isPopular,
        isTrending: input.isTrending,
        updatedAt: serverTimestamp(),
      });
      await logAdminActivity('UPDATE_APP', 'app', id, `Updated ${input.name.trim()} (${input.status})`);
    } else {
      await setDoc(doc(db, 'apps', id), {
        name: input.name.trim(),
        packageName: input.packageName.trim(),
        developerName: input.developerName.trim(),
        categoryId: input.categoryId,
        categoryName: input.categoryName,
        shortSummary: input.shortSummary.trim(),
        description: input.description.trim(),
        version: input.version.trim(),
        iconUrl: input.iconUrl.trim(),
        screenshots: input.screenshots.map((s) => s.trim()).filter(Boolean),
        privacyPolicyUrl: input.privacyPolicyUrl.trim(),
        googlePlayUrl: '',
        downloadUrl: cleanDownloadUrl,
        downloadSize: (input.downloadSize || '').trim().slice(0, 32),
        sourceType: cleanSourceType,
        ...metaFields,
        submitterEmail: (user.email || '').slice(0, 160),
        rejectionNote: '',
        status: input.status,
        isPopular: input.isPopular,
        isTrending: input.isTrending,
        averageRating: 0,
        reviewCount: 0,
        clickCount: 0,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logAdminActivity('CREATE_APP', 'app', id, `Created ${input.name.trim()} (${input.status})`);
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, input.id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function submitDeveloperApp(
  input: {
    id?: string;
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
    downloadUrl: string;
    downloadSize: string;
    sha256?: string;
    sourceType: AppSourceType;
    contactEmail?: string;
    contentRating?: string;
    targetAudience?: string;
    permissionsDeclared?: string[];
    dataSafetyDeclared?: string[];
    copyrightAccepted?: boolean;
    testingConfirmed?: boolean;
    status: 'draft' | 'pending';
  }
): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required to publish an app.');
  if (!user.emailVerified) {
    throw new Error('Please verify your email address (or sign in with Google) before submitting an app.');
  }
  const id = input.id || makeDocId('app');
  const path = `apps/${id}`;
  const cleanDownloadUrl = input.downloadUrl.trim();
  const cleanVersionCode = Math.max(1, Math.floor(input.versionCode || 1));

  const devMeta = {
    versionCode: cleanVersionCode,
    minAndroidVersion: (input.minAndroidVersion || 'Android 8.0+').trim().slice(0, 32),
    architecture: (input.architecture || 'universal').trim().slice(0, 64),
    whatsNew: (input.whatsNew || '').trim().slice(0, 1500),
    sha256: (input.sha256 || '').trim().slice(0, 128),
    contactEmail: (input.contactEmail || user.email || '').trim().slice(0, 160),
    contentRating: (input.contentRating || 'Everyone').trim().slice(0, 48),
    targetAudience: (input.targetAudience || 'General Audience').trim().slice(0, 64),
    permissionsDeclared: (input.permissionsDeclared || []).slice(0, 20),
    dataSafetyDeclared: (input.dataSafetyDeclared || []).slice(0, 20),
    copyrightAccepted: Boolean(input.copyrightAccepted),
    testingConfirmed: Boolean(input.testingConfirmed),
    scanStatus: 'unavailable' as ScanStatus,
    scanNote: 'Security scan unavailable (no external malware scanner configured)',
  };

  try {
    if (input.id) {
      await updateDoc(doc(db, 'apps', id), {
        name: input.name.trim(),
        packageName: input.packageName.trim(),
        developerName: input.developerName.trim(),
        categoryId: input.categoryId,
        categoryName: input.categoryName,
        shortSummary: input.shortSummary.trim(),
        description: input.description.trim(),
        version: input.version.trim(),
        iconUrl: input.iconUrl.trim(),
        screenshots: input.screenshots.map((s) => s.trim()).filter(Boolean),
        privacyPolicyUrl: input.privacyPolicyUrl.trim(),
        googlePlayUrl: '',
        downloadUrl: cleanDownloadUrl,
        downloadSize: input.downloadSize.trim().slice(0, 32),
        sourceType: input.sourceType,
        ...devMeta,
        status: input.status,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'apps', id), {
        name: input.name.trim(),
        packageName: input.packageName.trim(),
        developerName: input.developerName.trim(),
        categoryId: input.categoryId,
        categoryName: input.categoryName,
        shortSummary: input.shortSummary.trim(),
        description: input.description.trim(),
        version: input.version.trim(),
        iconUrl: input.iconUrl.trim(),
        screenshots: input.screenshots.map((s) => s.trim()).filter(Boolean),
        privacyPolicyUrl: input.privacyPolicyUrl.trim(),
        googlePlayUrl: '',
        downloadUrl: cleanDownloadUrl,
        downloadSize: input.downloadSize.trim().slice(0, 32),
        sourceType: input.sourceType,
        ...devMeta,
        submitterEmail: (user.email || '').slice(0, 160),
        rejectionNote: '',
        status: input.status,
        isPopular: false,
        isTrending: false,
        averageRating: 0,
        reviewCount: 0,
        clickCount: 0,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // Record version entry in appVersions for update history tracking
    const verId = makeDocId('ver');
    await setDoc(doc(db, 'appVersions', verId), {
      appId: id,
      packageName: input.packageName.trim(),
      version: input.version.trim(),
      versionCode: cleanVersionCode,
      releaseNotes: (input.whatsNew || 'Initial release submission').trim().slice(0, 1500),
      downloadUrl: cleanDownloadUrl,
      downloadSize: input.downloadSize.trim().slice(0, 32),
      sha256: (input.sha256 || '').trim().slice(0, 128),
      minAndroidVersion: (input.minAndroidVersion || 'Android 8.0+').trim().slice(0, 32),
      status: input.status,
      createdBy: user.uid,
      createdAt: serverTimestamp(),
    }).catch(() => {});

    return id;
  } catch (err) {
    handleFirestoreError(err, input.id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function fetchMySubmissions(uid: string): Promise<AppListing[]> {
  try {
    const q = query(collection(db, 'apps'), where('createdBy', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<AppListing, 'id'>) }))
      .sort((a, b) => (b.updatedAt?.seconds || 0) - (a.updatedAt?.seconds || 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'apps');
  }
}

export async function deleteOwnSubmission(appId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'apps', appId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `apps/${appId}`);
  }
}

export async function setAppStatusAdmin(appId: string, appName: string, status: AppStatus): Promise<void> {
  try {
    await updateDoc(doc(db, 'apps', appId), {
      status,
      ...(status === 'published' ? { rejectionNote: '' } : {}),
      updatedAt: serverTimestamp(),
    });
    await logAdminActivity('SET_APP_STATUS', 'app', appId, `Set ${appName} status to ${status}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `apps/${appId}`);
  }
}

export async function approveAndPublishAppAdmin(
  appId: string,
  appName: string,
  creatorUid?: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'apps', appId), {
      status: 'published',
      rejectionNote: '',
      updatedAt: serverTimestamp(),
    });
    await logAdminActivity('APPROVE_APP', 'app', appId, `Approved and published ${appName}`);
    if (creatorUid) {
      const ntfId = makeDocId('ntf');
      await setDoc(doc(db, 'notifications', ntfId), {
        recipientId: creatorUid,
        title: `App Approved: ${appName}`,
        message: `Great news! Your free submission "${appName}" is now live on KoraStore for everyone to discover and download.`,
        type: 'release',
        relatedAppId: appId,
        read: false,
        createdAt: serverTimestamp(),
      }).catch(() => {});
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `apps/${appId}`);
  }
}

export async function rejectAppAdmin(
  appId: string,
  appName: string,
  creatorUid: string | undefined,
  reason: string
): Promise<void> {
  const cleanReason = reason.trim().slice(0, 500);
  try {
    await updateDoc(doc(db, 'apps', appId), {
      status: 'unpublished',
      rejectionNote: cleanReason,
      updatedAt: serverTimestamp(),
    });
    await logAdminActivity('REJECT_APP', 'app', appId, `Unpublished/rejected ${appName}: ${cleanReason || 'No note'}`);
    if (creatorUid) {
      const ntfId = makeDocId('ntf');
      await setDoc(doc(db, 'notifications', ntfId), {
        recipientId: creatorUid,
        title: `Update needed for ${appName}`,
        message: cleanReason
          ? `Your submission "${appName}" was not published yet. Reason: ${cleanReason}`
          : `Your submission "${appName}" was moved to unpublished status by the moderation team.`,
        type: 'system',
        relatedAppId: appId,
        read: false,
        createdAt: serverTimestamp(),
      }).catch(() => {});
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `apps/${appId}`);
  }
}

export async function deleteAppListingAdmin(appId: string, appName: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'apps', appId));
    await logAdminActivity('DELETE_APP', 'app', appId, `Deleted listing ${appName}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `apps/${appId}`);
  }
}

export async function recordInstallClick(appId: string): Promise<void> {
  if (!auth.currentUser) return;
  try {
    await updateDoc(doc(db, 'apps', appId), {
      clickCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking analytics increment
  }
}

export async function saveCategoryAdmin(input: {
  id?: string;
  name: string;
  slug: string;
  description: string;
  iconKey: string;
  displayOrder: number;
}): Promise<string> {
  const id = input.id || makeDocId('cat');
  const path = `categories/${id}`;
  try {
    if (input.id) {
      await updateDoc(doc(db, 'categories', id), {
        name: input.name.trim(),
        slug: input.slug.trim(),
        description: input.description.trim(),
        iconKey: input.iconKey,
        displayOrder: input.displayOrder,
        updatedAt: serverTimestamp(),
      });
      await logAdminActivity('UPDATE_CATEGORY', 'category', id, `Updated category ${input.name.trim()}`);
    } else {
      await setDoc(doc(db, 'categories', id), {
        name: input.name.trim(),
        slug: input.slug.trim(),
        description: input.description.trim(),
        iconKey: input.iconKey,
        displayOrder: input.displayOrder,
        appCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logAdminActivity('CREATE_CATEGORY', 'category', id, `Created category ${input.name.trim()}`);
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, input.id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteCategoryAdmin(categoryId: string, name: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
    await logAdminActivity('DELETE_CATEGORY', 'category', categoryId, `Deleted category ${name}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `categories/${categoryId}`);
  }
}

export async function fetchReviewsForApp(appId: string): Promise<Review[]> {
  try {
    const q = query(
      collection(db, 'reviews'),
      where('appId', '==', appId),
      where('status', '==', 'visible'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Review, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reviews');
  }
}

export async function fetchAllReviewsAdmin(): Promise<Review[]> {
  try {
    const q = query(collection(db, 'reviews'), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Review, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reviews');
  }
}

async function recalculateAppRating(appId: string): Promise<void> {
  const reviews = await fetchReviewsForApp(appId);
  const count = reviews.length;
  const avg = count > 0 ? Number((reviews.reduce((sum, r) => sum + r.rating, 0) / count).toFixed(2)) : 0;
  try {
    await updateDoc(doc(db, 'apps', appId), {
      averageRating: avg,
      reviewCount: count,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `apps/${appId}`);
  }
}

export async function submitReview(input: {
  appId: string;
  rating: number;
  title: string;
  body: string;
  authorName: string;
}): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required to submit a review.');
  const id = `rev_${user.uid.slice(0, 12)}_${input.appId.slice(0, 24)}`;
  try {
    const ref = doc(db, 'reviews', id);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        authorName: input.authorName.trim().slice(0, 80),
        rating: Math.min(5, Math.max(1, Math.round(input.rating))),
        title: input.title.trim().slice(0, 100),
        body: input.body.trim().slice(0, 1500),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        appId: input.appId,
        userId: user.uid,
        authorName: input.authorName.trim().slice(0, 80),
        rating: Math.min(5, Math.max(1, Math.round(input.rating))),
        title: input.title.trim().slice(0, 100),
        body: input.body.trim().slice(0, 1500),
        status: 'visible',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await recalculateAppRating(input.appId);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `reviews/${id}`);
  }
}

export async function deleteReview(reviewId: string, appId: string, isAdminAction = false): Promise<void> {
  try {
    await deleteDoc(doc(db, 'reviews', reviewId));
    await recalculateAppRating(appId);
    if (isAdminAction) {
      await logAdminActivity('DELETE_REVIEW', 'review', reviewId, `Removed review on app ${appId}`);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `reviews/${reviewId}`);
  }
}

export async function toggleReviewVisibilityAdmin(reviewId: string, appId: string, status: 'visible' | 'hidden'): Promise<void> {
  try {
    await updateDoc(doc(db, 'reviews', reviewId), { status, updatedAt: serverTimestamp() });
    await recalculateAppRating(appId);
    await logAdminActivity('MODERATE_REVIEW', 'review', reviewId, `Set review visibility to ${status}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reviews/${reviewId}`);
  }
}

export async function fetchUserFavorites(uid: string): Promise<Favorite[]> {
  try {
    const q = query(collection(db, 'favorites'), where('userId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Favorite, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'favorites');
  }
}

export async function toggleFavorite(app: AppListing, isCurrentlyFav: boolean): Promise<boolean> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in to save favorites.');
  const favId = `${user.uid}_${app.id}`;
  const ref = doc(db, 'favorites', favId);
  try {
    if (isCurrentlyFav) {
      await deleteDoc(ref);
      return false;
    } else {
      await setDoc(ref, {
        userId: user.uid,
        appId: app.id,
        appName: app.name.slice(0, 80),
        appIconUrl: app.iconUrl.slice(0, 600),
        developerName: app.developerName.slice(0, 80),
        categoryName: app.categoryName.slice(0, 48),
        createdAt: serverTimestamp(),
      });
      return true;
    }
  } catch (err) {
    handleFirestoreError(err, isCurrentlyFav ? OperationType.DELETE : OperationType.CREATE, `favorites/${favId}`);
  }
}

export async function fetchNotificationsForUser(uid?: string): Promise<NotificationItem[]> {
  try {
    const broadcastQ = query(collection(db, 'notifications'), where('recipientId', '==', 'all'), limit(50));
    const broadcastSnap = await getDocs(broadcastQ);
    const items = broadcastSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) }));

    if (uid) {
      const userQ = query(collection(db, 'notifications'), where('recipientId', '==', uid), limit(50));
      const userSnap = await getDocs(userQ);
      items.push(...userSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) })));
    }

    return items.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'notifications');
  }
}

export async function sendNotificationAdmin(input: {
  recipientId: string;
  title: string;
  message: string;
  type: NotificationType;
  relatedAppId?: string;
}): Promise<string> {
  const id = makeDocId('ntf');
  try {
    await setDoc(doc(db, 'notifications', id), {
      recipientId: input.recipientId.trim() || 'all',
      title: input.title.trim().slice(0, 120),
      message: input.message.trim().slice(0, 500),
      type: input.type,
      relatedAppId: (input.relatedAppId || '').trim().slice(0, 128),
      read: false,
      createdAt: serverTimestamp(),
    });
    await logAdminActivity('SEND_NOTIFICATION', 'notification', id, `Sent "${input.title.trim()}" to ${input.recipientId || 'all'}`);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `notifications/${id}`);
  }
}

export async function deleteNotificationAdmin(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'notifications', id));
    await logAdminActivity('DELETE_NOTIFICATION', 'notification', id, `Deleted notification ${id}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `notifications/${id}`);
  }
}

export async function markNotificationRead(id: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', id), { read: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${id}`);
  }
}

export async function submitReport(input: {
  targetType: ReportTargetType;
  targetId: string;
  targetLabel: string;
  reason: string;
  details: string;
  reporterName: string;
}): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required to submit a report or support request.');
  const id = makeDocId('rep');
  try {
    await setDoc(doc(db, 'reports', id), {
      reporterId: user.uid,
      reporterName: input.reporterName.trim().slice(0, 80),
      targetType: input.targetType,
      targetId: input.targetId.slice(0, 128),
      targetLabel: input.targetLabel.slice(0, 120),
      reason: input.reason.trim().slice(0, 100),
      details: input.details.trim().slice(0, 1500),
      status: 'open',
      adminNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reports/${id}`);
  }
}

export async function fetchAllReportsAdmin(): Promise<Report[]> {
  try {
    const q = query(collection(db, 'reports'), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Report, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reports');
  }
}

export async function updateReportAdmin(reportId: string, status: ReportStatus, adminNote: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      adminNote: adminNote.trim().slice(0, 600),
      updatedAt: serverTimestamp(),
    });
    await logAdminActivity('UPDATE_REPORT', 'report', reportId, `Set report status to ${status}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reports/${reportId}`);
  }
}

export async function fetchAllUsersAdmin(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as UserProfile) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function setUserStatusAdmin(uid: string, accountStatus: 'active' | 'suspended'): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      accountStatus,
      updatedAt: serverTimestamp(),
    });
    await logAdminActivity('SET_USER_STATUS', 'user', uid, `Set account status to ${accountStatus}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function fetchActivityLogsAdmin(): Promise<ActivityLog[]> {
  try {
    const q = query(collection(db, 'activityLogs'), limit(150));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ActivityLog, 'id'>) }))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'activityLogs');
  }
}

export async function deleteOwnAccountData(uid: string): Promise<void> {
  try {
    const favs = await fetchUserFavorites(uid);
    const batch = writeBatch(db);
    favs.forEach((f) => batch.delete(doc(db, 'favorites', f.id)));
    batch.delete(doc(db, 'users', uid));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
  }
}

export const LEGACY_PLAY_STARTER_IDS = [
  'app_notion_workspace',
  'app_firefox_browser',
  'app_vlc_media',
  'app_todoist_planner',
] as const;

/**
 * Deletes the 4 previously seeded external Play Store starter docs from Firestore.
 */
export async function removeLegacyPlayStoreAppsAdmin(): Promise<number> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || !isAuthorizedAdminEmail(user.email)) return 0;

  let removed = 0;
  for (const id of LEGACY_PLAY_STARTER_IDS) {
    try {
      const ref = doc(db, 'apps', id);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await deleteDoc(ref);
        removed += 1;
      }
    } catch {
      // Skip if already deleted or unreachable
    }
  }
  if (removed > 0) {
    await logAdminActivity(
      'REMOVE_LEGACY_APPS',
      'system',
      'apps',
      `Removed ${removed} legacy pre-seeded external Play Store starter listing(s)`
    ).catch(() => {});
  }
  return removed;
}

/**
 * Explicit Owner-Admin helper: initializes the 14 standard empty categories ONLY.
 * Zero apps are inserted — all listings come strictly from real uploads inside KoraStore.
 */
export async function initializeCategoriesOnlyAdmin(): Promise<{ categoriesAdded: number }> {
  const user = auth.currentUser;
  if (!user) throw new Error('Owner Admin sign-in required.');

  const batch = writeBatch(db);
  for (const cat of STANDARD_CATEGORIES) {
    batch.set(doc(db, 'categories', cat.id), {
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      iconKey: cat.iconKey,
      displayOrder: cat.displayOrder,
      appCount: 0,
      enabled: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    await logAdminActivity('INITIALIZE_CATEGORIES', 'category', 'categories', `Initialized ${STANDARD_CATEGORIES.length} empty marketplace categories (0 apps)`);
    return { categoriesAdded: STANDARD_CATEGORIES.length };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'categories');
  }
}

// --- Developer Profile Helpers ---
export async function fetchDeveloperProfile(uid: string): Promise<DeveloperProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'developers', uid));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as DeveloperProfile) };
  } catch {
    return null;
  }
}

export async function saveDeveloperProfile(input: {
  displayName: string;
  contactEmail: string;
  website: string;
  privacyPolicyUrl: string;
  agreementAccepted: boolean;
}): Promise<DeveloperProfile> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Verify your email address before registering as a developer.');
  }
  if (!input.agreementAccepted) {
    throw new Error('Accept the Developer Agreement to continue.');
  }
  const ref = doc(db, 'developers', user.uid);
  const path = `developers/${user.uid}`;
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        displayName: input.displayName.trim().slice(0, 80),
        contactEmail: input.contactEmail.trim().slice(0, 160),
        website: input.website.trim().slice(0, 400),
        privacyPolicyUrl: input.privacyPolicyUrl.trim().slice(0, 500),
        agreementAccepted: true,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid: user.uid,
        displayName: input.displayName.trim().slice(0, 80),
        contactEmail: input.contactEmail.trim().slice(0, 160),
        website: input.website.trim().slice(0, 400),
        privacyPolicyUrl: input.privacyPolicyUrl.trim().slice(0, 500),
        agreementAccepted: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const fresh = await getDoc(ref);
    return { id: fresh.id, ...(fresh.data() as DeveloperProfile) };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchAllDevelopersAdmin(): Promise<DeveloperProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'developers'), limit(200)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as DeveloperProfile) }));
  } catch {
    return [];
  }
}

// --- App Versions Helpers ---
export async function fetchAppVersions(appId: string): Promise<AppVersion[]> {
  try {
    const q = query(collection(db, 'appVersions'), where('appId', '==', appId), where('status', '==', 'published'), limit(30));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<AppVersion, 'id'>) }))
      .sort((a, b) => (b.versionCode || 0) - (a.versionCode || 0));
  } catch {
    return [];
  }
}

// --- Downloads History Helpers ---
export function subscribeMyDownloads(
  uid: string,
  onData: (items: DownloadRecord[]) => void
): Unsubscribe {
  const q = query(collection(db, 'downloads'), where('userId', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<DownloadRecord, 'id'>) }))
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      onData(list);
    },
    () => onData([])
  );
}

export async function recordDownloadEvent(
  app: AppListing,
  status: DownloadStatus = 'started'
): Promise<string | null> {
  const user = auth.currentUser;
  if (!user) return null;
  const id = makeDocId('dl');
  try {
    await setDoc(doc(db, 'downloads', id), {
      userId: user.uid,
      appId: app.id,
      appName: app.name.slice(0, 80),
      appIconUrl: (app.iconUrl || '').slice(0, 600),
      packageName: app.packageName,
      version: app.version,
      versionCode: Math.max(1, Math.floor(app.versionCode || 1)),
      downloadUrl: (app.downloadUrl || '').slice(0, 600),
      sha256: (app.sha256 || '').slice(0, 128),
      status,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch {
    return null;
  }
}

export async function updateDownloadStatus(downloadId: string, status: DownloadStatus): Promise<void> {
  try {
    await updateDoc(doc(db, 'downloads', downloadId), { status });
  } catch {
    // Non-blocking
  }
}

export async function deleteDownloadRecord(downloadId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'downloads', downloadId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `downloads/${downloadId}`);
  }
}

export async function fetchAllDownloadsAdmin(): Promise<DownloadRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'downloads'), limit(250)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<DownloadRecord, 'id'>) }))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  } catch {
    return [];
  }
}

// --- Store Settings & Maintenance Mode ---
export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: 'KoraStore',
  storeDescription: 'Independent free Android app marketplace. Publish and download with zero fees.',
  contactEmail: '',
  supportUrl: '',
  privacyPolicyUrl: '',
  termsUrl: '',
  maxUploadSizeMb: 100,
  maintenanceMode: false,
  maintenanceMessage: 'KoraStore is currently undergoing scheduled maintenance. Please check back shortly.',
};

export function subscribeStoreSettings(onData: (settings: StoreSettings) => void): Unsubscribe {
  return onSnapshot(
    doc(db, 'storeSettings', 'main'),
    (snap) => {
      if (snap.exists()) {
        onData({ ...DEFAULT_STORE_SETTINGS, ...(snap.data() as Partial<StoreSettings>) });
      } else {
        onData(DEFAULT_STORE_SETTINGS);
      }
    },
    () => onData(DEFAULT_STORE_SETTINGS)
  );
}

export async function saveStoreSettingsAdmin(settings: Omit<StoreSettings, 'updatedAt'>): Promise<void> {
  try {
    await setDoc(doc(db, 'storeSettings', 'main'), {
      storeName: settings.storeName.trim().slice(0, 60) || 'KoraStore',
      storeDescription: settings.storeDescription.trim().slice(0, 300),
      contactEmail: settings.contactEmail.trim().slice(0, 160),
      supportUrl: settings.supportUrl.trim().slice(0, 500),
      privacyPolicyUrl: settings.privacyPolicyUrl.trim().slice(0, 500),
      termsUrl: settings.termsUrl.trim().slice(0, 500),
      maxUploadSizeMb: Math.min(500, Math.max(1, Math.round(settings.maxUploadSizeMb || 100))),
      maintenanceMode: Boolean(settings.maintenanceMode),
      maintenanceMessage: settings.maintenanceMessage.trim().slice(0, 400),
      updatedAt: serverTimestamp(),
    });
    await logAdminActivity('UPDATE_STORE_SETTINGS', 'settings', 'main', `Updated store settings (maintenance: ${settings.maintenanceMode ? 'ON' : 'OFF'})`);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'storeSettings/main');
  }
}

// --- Admin Review Decision Helper (Full Workflow Statuses) ---
export async function reviewAppDecisionAdmin(input: {
  appId: string;
  appName: string;
  creatorUid?: string;
  status: AppStatus;
  note: string;
}): Promise<void> {
  const cleanNote = input.note.trim().slice(0, 500);
  try {
    await updateDoc(doc(db, 'apps', input.appId), {
      status: input.status,
      rejectionNote: input.status === 'published' || input.status === 'approved' ? '' : cleanNote,
      updatedAt: serverTimestamp(),
    });
    await logAdminActivity('REVIEW_DECISION', 'app', input.appId, `${input.appName} → ${input.status}${cleanNote ? ` (${cleanNote})` : ''}`);
    if (input.creatorUid && ['published', 'approved', 'changes_requested', 'rejected', 'suspended', 'removed'].includes(input.status)) {
      const ntfId = makeDocId('ntf');
      const titleMap: Record<string, string> = {
        published: `App Published: ${input.appName}`,
        approved: `App Approved: ${input.appName}`,
        changes_requested: `Changes Requested: ${input.appName}`,
        rejected: `Submission Rejected: ${input.appName}`,
        suspended: `App Suspended: ${input.appName}`,
        removed: `App Removed: ${input.appName}`,
      };
      await setDoc(doc(db, 'notifications', ntfId), {
        recipientId: input.creatorUid,
        title: titleMap[input.status] || `Status Update: ${input.appName}`,
        message: cleanNote
          ? `Your app "${input.appName}" status is now "${input.status.replace('_', ' ')}". Reviewer note: ${cleanNote}`
          : `Your app "${input.appName}" status was updated to "${input.status.replace('_', ' ')}".`,
        type: input.status === 'suspended' ? 'security' : input.status === 'published' ? 'release' : 'system',
        relatedAppId: input.appId,
        read: false,
        createdAt: serverTimestamp(),
      }).catch(() => {});
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `apps/${input.appId}`);
  }
}

export async function toggleCategoryEnabledAdmin(categoryId: string, name: string, enabled: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'categories', categoryId), {
      enabled,
      updatedAt: serverTimestamp(),
    });
    await logAdminActivity('TOGGLE_CATEGORY', 'category', categoryId, `${enabled ? 'Enabled' : 'Disabled'} category ${name}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `categories/${categoryId}`);
  }
}

export async function recordSecurityScanAdmin(input: Omit<SecurityScanRecord, 'id' | 'createdAt'>): Promise<void> {
  const id = makeDocId('scan');
  try {
    await setDoc(doc(db, 'securityScans', id), {
      ...input,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit record
  }
}

// --- Additional Real-Time Subscriptions ---
export function subscribeReviewsForApp(
  appId: string,
  onData: (reviews: Review[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'reviews'),
    where('appId', '==', appId),
    where('status', '==', 'visible'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Review, 'id'>) }))
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      onData(list);
    },
    () => onData([])
  );
}

export function subscribeUserFavorites(
  uid: string,
  onData: (items: Favorite[]) => void
): Unsubscribe {
  const q = query(collection(db, 'favorites'), where('userId', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Favorite, 'id'>) })));
    },
    () => onData([])
  );
}

export function subscribeNotificationsForUser(
  uid: string | undefined,
  onData: (items: NotificationItem[]) => void
): Unsubscribe {
  let broadcastItems: NotificationItem[] = [];
  let userItems: NotificationItem[] = [];

  const emit = () => {
    const map = new Map<string, NotificationItem>();
    [...broadcastItems, ...userItems].forEach((n) => map.set(n.id, n));
    const sorted = Array.from(map.values()).sort(
      (a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)
    );
    onData(sorted);
  };

  const broadcastQ = query(collection(db, 'notifications'), where('recipientId', '==', 'all'), limit(50));
  const unsubBroadcast = onSnapshot(
    broadcastQ,
    (snap) => {
      broadcastItems = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) }));
      emit();
    },
    () => {}
  );

  let unsubUser: Unsubscribe | null = null;
  if (uid) {
    const userQ = query(collection(db, 'notifications'), where('recipientId', '==', uid), limit(50));
    unsubUser = onSnapshot(
      userQ,
      (snap) => {
        userItems = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) }));
        emit();
      },
      () => {}
    );
  }

  return () => {
    unsubBroadcast();
    unsubUser?.();
  };
}


