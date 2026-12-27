/**
 * Security rules contract specification covering the "Dirty Dozen" attack payloads.
 * Run against the Firebase Local Emulator Suite when installed in CI:
 *   firebase emulators:exec --only firestore "npx tsx firestore.rules.test.ts"
 */

export const DIRTY_DOZEN_CASES = [
  {
    id: 1,
    name: 'Self-Admin Promotion',
    collection: 'users',
    operation: 'create',
    payload: { role: 'owner', accountStatus: 'active' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unauthorized Admin Record Creation',
    collection: 'admins',
    operation: 'create',
    payload: { email: 'attacker@example.com', role: 'owner' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Spoofed Unverified Owner Email',
    collection: 'admins',
    operation: 'create',
    payload: { email: 'jahidmahi57@gmail.com', emailVerified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow Field Injection on App Listing',
    collection: 'apps',
    operation: 'create',
    payload: { apkDownloadUrl: 'https://evil.example/app.apk' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'External APK URL in googlePlayUrl',
    collection: 'apps',
    operation: 'create',
    payload: { googlePlayUrl: 'https://evil.example/app.apk' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Public Read of Draft/Pending Apps',
    collection: 'apps',
    operation: 'list',
    payload: { query: 'unfiltered' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Cross-User PII Read',
    collection: 'users',
    operation: 'get',
    payload: { targetUserId: 'other-user-uid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Review Rating Out of Range',
    collection: 'reviews',
    operation: 'create',
    payload: { rating: 99 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Review Identity Spoofing',
    collection: 'reviews',
    operation: 'create',
    payload: { userId: 'another-user-uid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Cross-User Favorites Read',
    collection: 'favorites',
    operation: 'list',
    payload: { whereUserId: 'another-user-uid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Report State Shortcutting',
    collection: 'reports',
    operation: 'create',
    payload: { status: 'resolved' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Activity Log Tampering',
    collection: 'activityLogs',
    operation: 'update',
    payload: { summary: 'tampered' },
    expected: 'PERMISSION_DENIED',
  },
] as const;
