import { auth } from './firebase';

// In-memory only admin session token (never stored in localStorage/sessionStorage)
let adminSessionTokenMemory = '';
let adminSessionExpiresAtMemory: number | null = null;

export function getAdminSessionToken(): string {
  if (adminSessionExpiresAtMemory && Date.now() > adminSessionExpiresAtMemory) {
    adminSessionTokenMemory = '';
    adminSessionExpiresAtMemory = null;
    return '';
  }
  return adminSessionTokenMemory;
}

export function setAdminSession(token: string, expiresAt: number | null) {
  adminSessionTokenMemory = token;
  adminSessionExpiresAtMemory = expiresAt;
}

export function clearAdminSession() {
  adminSessionTokenMemory = '';
  adminSessionExpiresAtMemory = null;
}

async function buildAuthHeaders(forceRefresh = false): Promise<HeadersInit> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in first.');
  const idToken = await user.getIdToken(forceRefresh);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${idToken}`,
  };
  const sessionToken = getAdminSessionToken();
  if (sessionToken) {
    headers['x-admin-session'] = sessionToken;
  }
  return headers;
}

async function requestApi<T>(
  url: string,
  options: { method?: string; body?: unknown } = {}
): Promise<{ ok: boolean; status: number; data: T & { error?: string; deliveryStatus?: string } }> {
  const doFetch = async (forceRefresh: boolean) => {
    const headers = await buildAuthHeaders(forceRefresh);
    const res = await fetch(url, {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
    const text = await res.text();
    let parsed: Record<string, unknown> = {};
    if (text) {
      try {
        parsed = JSON.parse(text) as Record<string, unknown>;
      } catch {
        parsed = { error: `Unexpected server response (${res.status}).` };
      }
    }
    return { ok: res.ok, status: res.status, data: parsed as T & { error?: string; deliveryStatus?: string } };
  };

  let result = await doFetch(false);
  // Automatically refresh the Firebase ID token once if it was stale/expired
  if (result.status === 401 && auth.currentUser) {
    await auth.currentUser.reload().catch(() => {});
    result = await doFetch(true);
  }
  return result;
}

export interface AdminSessionStatus {
  isOwnerAdmin: boolean;
  ownerEmailHint?: string;
  otpVerified: boolean;
  secondaryLockRequired: boolean;
  expiresAt: number | null;
  sessionEpoch: number;
  emailDeliveryConfigured: boolean;
  otpFromEmailConfigured?: boolean;
  passkeyConfigured: boolean;
  passkeySource: 'env' | 'claimed' | 'unset';
}

export async function fetchAdminSessionStatus(): Promise<AdminSessionStatus> {
  const res = await requestApi<AdminSessionStatus>('/api/admin/session/status');
  if (!res.ok) throw new Error(res.data.error || 'Failed to verify admin status.');
  return res.data;
}

export async function requestAdminOtp(): Promise<{
  emailSent: boolean;
  deliveryStatus: string;
  expiresAt?: number;
  message?: string;
  error?: string;
}> {
  const res = await requestApi<{
    emailSent: boolean;
    deliveryStatus: string;
    expiresAt?: number;
    message?: string;
  }>('/api/admin/otp/request', { method: 'POST' });
  if (!res.ok) {
    return {
      emailSent: false,
      deliveryStatus: res.data.deliveryStatus || 'error',
      error: res.data.error || 'Failed to send verification code.',
    };
  }
  return res.data;
}

export async function verifyAdminOtp(code: string): Promise<{ verified: boolean; expiresAt: number; sessionEpoch: number }> {
  const res = await requestApi<{ verified: boolean; adminSessionToken: string; expiresAt: number; sessionEpoch: number }>(
    '/api/admin/otp/verify',
    { method: 'POST', body: { code } }
  );
  if (!res.ok) throw new Error(res.data.error || 'Invalid verification code.');
  setAdminSession(res.data.adminSessionToken, res.data.expiresAt);
  return res.data;
}

export async function setupAdminPasskey(passkey: string): Promise<{ configured: boolean; expiresAt: number; sessionEpoch: number }> {
  const res = await requestApi<{ configured: boolean; adminSessionToken: string; expiresAt: number; sessionEpoch: number }>(
    '/api/admin/passkey/setup',
    { method: 'POST', body: { passkey } }
  );
  if (!res.ok) throw new Error(res.data.error || 'Could not configure passkey.');
  setAdminSession(res.data.adminSessionToken, res.data.expiresAt);
  return res.data;
}

export async function verifyAdminPasskey(passkey: string): Promise<{ verified: boolean; expiresAt: number; sessionEpoch: number }> {
  const res = await requestApi<{ verified: boolean; adminSessionToken: string; expiresAt: number; sessionEpoch: number }>(
    '/api/admin/passkey/verify',
    { method: 'POST', body: { passkey } }
  );
  if (!res.ok) throw new Error(res.data.error || 'Invalid passkey.');
  setAdminSession(res.data.adminSessionToken, res.data.expiresAt);
  return res.data;
}

export async function revokeAllAdminSessions(): Promise<{ sessionEpoch: number; message: string }> {
  const res = await requestApi<{ sessionEpoch: number; message: string }>(
    '/api/admin/session/revoke-all',
    { method: 'POST' }
  );
  if (!res.ok) throw new Error(res.data.error || 'Could not revoke sessions.');
  clearAdminSession();
  return res.data;
}

export async function serverValidateAppListing(payload: Record<string, unknown>): Promise<void> {
  const res = await requestApi<{ valid: boolean }>('/api/validate/app-listing', {
    method: 'POST',
    body: payload,
  });
  if (!res.ok) throw new Error(res.data.error || 'Server validation rejected this app listing.');
}

export async function serverValidateSubmission(payload: Record<string, unknown>): Promise<void> {
  const res = await requestApi<{ valid: boolean }>('/api/validate/submission', {
    method: 'POST',
    body: payload,
  });
  if (!res.ok) throw new Error(res.data.error || 'Server validation rejected this submission.');
}
