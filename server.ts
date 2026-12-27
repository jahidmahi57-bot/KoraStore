import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
const firebaseConfig = fs.existsSync(configPath)
  ? JSON.parse(fs.readFileSync(configPath, 'utf-8'))
  : { projectId: process.env.FIREBASE_PROJECT_ID || '' };

const DEFAULT_ADMIN_EMAILS = ['jahidmahi57@gmail.com', 'mdjahedvai941@gmail.com'];
const EXTRA_ADMIN_EMAILS = (process.env.OWNER_ADMIN_EMAILS || process.env.OWNER_ADMIN_EMAIL || '')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);
const OWNER_ADMIN_EMAILS = Array.from(new Set([...DEFAULT_ADMIN_EMAILS, ...EXTRA_ADMIN_EMAILS]));

function isAllowedAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return OWNER_ADMIN_EMAILS.includes(email.trim().toLowerCase());
}

const OTP_SIGNING_SECRET = process.env.ADMIN_OTP_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_SIGNING_SECRET = process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const ENV_ADMIN_PASSKEY = (process.env.ADMIN_SECURITY_PASSKEY || '').trim();
const RESEND_API_KEY = (process.env.RESEND_API_KEY || '').trim();
const OTP_FROM_EMAIL = (process.env.OTP_FROM_EMAIL || '').trim();
const REQUIRE_ADMIN_OTP = process.env.REQUIRE_ADMIN_OTP === 'true';

// Initialize firebase-admin ONLY for IAM-free verifyIdToken()
const adminApp = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig.projectId ? { projectId: firebaseConfig.projectId } : undefined);
const adminAuth = getAuth(adminApp);

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '64kb' }));

// Security headers suitable for iframe previews
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Rate limiting store (in-memory sliding window)
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= maxRequests) {
    return { allowed: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  }
  entry.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

// Admin security state
let currentSessionEpoch = 1;
let claimedPasskeyHash: string | null = null; // scrypt salt:hash set once via first-run setup if env unset

interface OtpChallenge {
  uid: string;
  email: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
}

const otpChallenges = new Map<string, OtpChallenge>();

function hashOtp(uid: string, code: string): string {
  return crypto.createHmac('sha256', OTP_SIGNING_SECRET).update(`${uid}:${code}`).digest('hex');
}

function hashPasskey(passkey: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passkey, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasskeyHash(passkey: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(passkey, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function signAdminSession(uid: string, email: string): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + 2 * 60 * 60 * 1000; // 2-hour admin session TTL
  const payload = Buffer.from(
    JSON.stringify({ uid, email, epoch: currentSessionEpoch, exp: expiresAt })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SIGNING_SECRET).update(payload).digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt };
}

function verifyAdminSessionToken(token: string, expectedUid: string): { valid: boolean; expiresAt: number | null } {
  if (!token || !token.includes('.')) return { valid: false, expiresAt: null };
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return { valid: false, expiresAt: null };
  const expectedSig = crypto.createHmac('sha256', SESSION_SIGNING_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return { valid: false, expiresAt: null };
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      uid: string;
      email: string;
      epoch: number;
      exp: number;
    };
    if (parsed.uid !== expectedUid) return { valid: false, expiresAt: null };
    if (!isAllowedAdminEmail(parsed.email)) return { valid: false, expiresAt: null };
    if (parsed.epoch !== currentSessionEpoch) return { valid: false, expiresAt: null };
    if (Date.now() > parsed.exp) return { valid: false, expiresAt: null };
    return { valid: true, expiresAt: parsed.exp };
  } catch {
    return { valid: false, expiresAt: null };
  }
}

interface AuthenticatedRequest extends Request {
  user?: {
    uid: string;
    email: string;
    emailVerified: boolean;
  };
}

async function requireFirebaseUser(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Firebase ID token.' });
    return;
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken) {
    res.status(401).json({ error: 'Empty Firebase ID token.' });
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    req.user = {
      uid: decoded.uid,
      email: (decoded.email || '').toLowerCase(),
      emailVerified: decoded.email_verified === true,
    };
    next();
  } catch (err) {
    const code = (err as { code?: string })?.code || 'unknown';
    const message = (err as Error)?.message || 'Token verification failed';
    console.error(`[Auth] verifyIdToken failed (${code}): ${message}`);
    const isExpired = code === 'auth/id-token-expired';
    res.status(401).json({
      error: isExpired
        ? 'Your sign-in session expired. Please refresh or sign in again.'
        : 'Could not verify your sign-in token. Please sign out and sign in again.',
      code,
    });
  }
}

function requireOwnerAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.user || !req.user.emailVerified || !isAllowedAdminEmail(req.user.email)) {
    res.status(403).json({ error: 'Restricted strictly to authorized Owner Admin accounts.' });
    return;
  }
  next();
}

// Validation schema for independent Android app listings (FREE submissions, any HTTPS download link)
const appListingSchema = z.object({
  name: z.string().trim().min(2).max(80),
  packageName: z
    .string()
    .trim()
    .min(5)
    .max(120)
    .regex(/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/, 'Invalid Android package name format (e.g., com.yourname.app).'),
  developerName: z.string().trim().min(2).max(80),
  categoryId: z.string().trim().min(1).max(64),
  categoryName: z.string().trim().min(2).max(48),
  shortSummary: z.string().trim().max(180),
  description: z.string().trim().min(10).max(4000),
  version: z.string().trim().min(1).max(32),
  versionCode: z.number().int().min(1).max(2147483647).optional(),
  minAndroidVersion: z.string().trim().max(32).optional(),
  architecture: z.string().trim().max(64).optional(),
  whatsNew: z.string().trim().max(1500).optional(),
  iconUrl: z
    .string()
    .trim()
    .max(600)
    .refine(
      (v) => v === '' || v.startsWith('https://') || v.startsWith('/src/assets/images/'),
      'Icon URL must use HTTPS or a bundled marketplace asset.'
    ),
  screenshots: z
    .array(
      z
        .string()
        .trim()
        .max(600)
        .refine(
          (v) => v.startsWith('https://') || v.startsWith('/src/assets/images/'),
          'Screenshot URLs must use HTTPS or bundled assets.'
        )
    )
    .max(8),
  privacyPolicyUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === '' || v.startsWith('https://'), 'Privacy policy URL must start with https://'),
  googlePlayUrl: z
    .string()
    .trim()
    .max(600)
    .optional()
    .default(''),
  downloadUrl: z
    .string()
    .trim()
    .max(600)
    .refine((v) => v.startsWith('https://'), 'Provide a valid HTTPS download link (APK upload, GitHub Release, Drive, or website).'),
  downloadSize: z.string().trim().max(32).optional(),
  sha256: z.string().trim().max(128).optional(),
  sourceType: z.enum(['direct', 'apk', 'web']).optional(),
  contactEmail: z.string().trim().max(160).optional(),
  contentRating: z.string().trim().max(48).optional(),
  targetAudience: z.string().trim().max(64).optional(),
  permissionsDeclared: z.array(z.string().trim().max(64)).max(20).optional(),
  dataSafetyDeclared: z.array(z.string().trim().max(80)).max(20).optional(),
  copyrightAccepted: z.boolean().optional(),
  testingConfirmed: z.boolean().optional(),
  scanStatus: z.enum(['unavailable', 'pending', 'passed', 'flagged']).optional(),
  scanNote: z.string().trim().max(300).optional(),
  rejectionNote: z.string().trim().max(500).optional(),
  status: z.enum([
    'draft',
    'pending',
    'under_review',
    'changes_requested',
    'approved',
    'published',
    'rejected',
    'suspended',
    'removed',
    'unpublished',
  ]),
  isPopular: z.boolean().optional(),
  isTrending: z.boolean().optional(),
});

// --- API Routes ---

function isEmailDeliveryReady(): boolean {
  return Boolean(RESEND_API_KEY && OTP_FROM_EMAIL && !RESEND_API_KEY.startsWith('MY_'));
}

function isSecondaryLockRequired(): boolean {
  const passkeyConfigured = Boolean(ENV_ADMIN_PASSKEY || claimedPasskeyHash);
  return Boolean(passkeyConfigured || (REQUIRE_ADMIN_OTP && isEmailDeliveryReady()));
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'KoraStore API',
    emailDeliveryConfigured: isEmailDeliveryReady(),
    resendKeyPresent: Boolean(RESEND_API_KEY && !RESEND_API_KEY.startsWith('MY_')),
    otpFromEmailConfigured: Boolean(OTP_FROM_EMAIL),
  });
});

app.get('/api/system/status', (_req, res) => {
  const virusTotalConfigured = Boolean((process.env.VIRUSTOTAL_API_KEY || '').trim());
  res.json({
    ok: true,
    emailDeliveryConfigured: isEmailDeliveryReady(),
    virusTotalConfigured,
    malwareScannerLabel: virusTotalConfigured ? 'Configured (VirusTotal API)' : 'Security scan unavailable (no scanner API configured)',
    aabConversionAvailable: false,
    apkBinaryParserAvailable: false,
    nativeAndroidInstaller: false,
    fcmPushConfigured: Boolean((process.env.FCM_SERVER_KEY || '').trim()),
  });
});

app.get('/api/admin/session/status', requireFirebaseUser, (req: AuthenticatedRequest, res: Response) => {
  const isOwner = Boolean(req.user && req.user.emailVerified && isAllowedAdminEmail(req.user.email));
  const adminToken = String(req.headers['x-admin-session'] || '');
  const passkeyConfigured = Boolean(ENV_ADMIN_PASSKEY || claimedPasskeyHash);
  const emailDeliveryReady = isEmailDeliveryReady();
  const secondaryLockRequired = isSecondaryLockRequired();
  const sessionCheck = isOwner && req.user ? verifyAdminSessionToken(adminToken, req.user.uid) : { valid: false, expiresAt: null };
  res.json({
    isOwnerAdmin: isOwner,
    ownerEmailHint: isOwner && req.user ? req.user.email : undefined,
    otpVerified: sessionCheck.valid,
    secondaryLockRequired,
    expiresAt: sessionCheck.expiresAt,
    sessionEpoch: currentSessionEpoch,
    emailDeliveryConfigured: emailDeliveryReady,
    otpFromEmailConfigured: Boolean(OTP_FROM_EMAIL),
    passkeyConfigured,
    passkeySource: ENV_ADMIN_PASSKEY ? 'env' : claimedPasskeyHash ? 'claimed' : 'unset',
  });
});

app.post('/api/admin/otp/request', requireFirebaseUser, requireOwnerAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const uid = req.user!.uid;
  const email = req.user!.email;
  const rateKey = `otp_req:${uid}:${req.ip}`;
  const limit = checkRateLimit(rateKey, 5, 15 * 60 * 1000);
  if (!limit.allowed) {
    res.status(429).json({
      error: `Too many code requests. Please wait ${limit.retryAfterSec}s before trying again.`,
    });
    return;
  }

  if (!isEmailDeliveryReady()) {
    res.status(503).json({
      emailSent: false,
      deliveryStatus: 'unconfigured',
      error: !RESEND_API_KEY || RESEND_API_KEY.startsWith('MY_')
        ? 'Email OTP delivery requires a valid RESEND_API_KEY in server secrets.'
        : 'Set OTP_FROM_EMAIL to a verified Resend sender address (e.g., onboarding@resend.dev or your verified domain) in server secrets.',
    });
    return;
  }

  const code = String(crypto.randomInt(100000, 999999));
  const expiresAt = Date.now() + 5 * 60 * 1000; // 5-minute TTL
  otpChallenges.set(uid, {
    uid,
    email,
    codeHash: hashOtp(uid, code),
    expiresAt,
    attempts: 0,
  });

  try {
    const emailRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: OTP_FROM_EMAIL,
        to: [email],
        subject: 'KoraStore Admin Verification Code',
        text: `Your one-time KoraStore Owner Admin verification code is ${code}. It expires in 5 minutes. If you did not request this, revoke sessions immediately.`,
      }),
    });

    if (!emailRes.ok) {
      otpChallenges.delete(uid);
      let providerMessage = '';
      try {
        const errBody = (await emailRes.json()) as { message?: string; name?: string };
        providerMessage = (errBody.message || errBody.name || '').slice(0, 180);
      } catch {
        // Ignore parse failure
      }
      console.error(`[OTP] Resend rejected send (${emailRes.status}): ${providerMessage}`);
      res.status(502).json({
        emailSent: false,
        deliveryStatus: 'provider_error',
        error: providerMessage
          ? `Email provider rejected OTP (${emailRes.status}): ${providerMessage}`
          : `The email provider declined to deliver the verification code (${emailRes.status}). Verify RESEND_API_KEY and OTP_FROM_EMAIL.`,
      });
      return;
    }

    res.json({
      emailSent: true,
      deliveryStatus: 'sent',
      expiresAt,
      message: `A 6-digit verification code has been sent to ${email}. It expires in 5 minutes.`,
    });
  } catch {
    otpChallenges.delete(uid);
    res.status(502).json({
      emailSent: false,
      deliveryStatus: 'network_error',
      error: 'Unable to reach email delivery service.',
    });
  }
});

app.post('/api/admin/otp/verify', requireFirebaseUser, requireOwnerAdmin, (req: AuthenticatedRequest, res: Response) => {
  const uid = req.user!.uid;
  const parsed = z.object({ code: z.string().regex(/^\d{6}$/, 'Enter a 6-digit numeric code.') }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid code format.' });
    return;
  }

  const rateKey = `otp_ver:${uid}:${req.ip}`;
  const limit = checkRateLimit(rateKey, 10, 15 * 60 * 1000);
  if (!limit.allowed) {
    res.status(429).json({ error: `Rate limit reached. Retry in ${limit.retryAfterSec}s.` });
    return;
  }

  const challenge = otpChallenges.get(uid);
  if (!challenge) {
    res.status(400).json({ error: 'No active verification code found. Request a new code first.' });
    return;
  }

  if (Date.now() > challenge.expiresAt) {
    otpChallenges.delete(uid);
    res.status(400).json({ error: 'This verification code has expired. Request a new code.' });
    return;
  }

  challenge.attempts += 1;
  if (challenge.attempts > 5) {
    otpChallenges.delete(uid);
    res.status(429).json({ error: 'Too many invalid attempts. Request a new code.' });
    return;
  }

  const submittedHash = Buffer.from(hashOtp(uid, parsed.data.code), 'hex');
  const expectedHash = Buffer.from(challenge.codeHash, 'hex');
  if (submittedHash.length !== expectedHash.length || !crypto.timingSafeEqual(submittedHash, expectedHash)) {
    res.status(401).json({ error: 'Incorrect verification code.', attemptsRemaining: Math.max(0, 5 - challenge.attempts) });
    return;
  }

  otpChallenges.delete(uid);
  const session = signAdminSession(uid, req.user!.email);
  res.json({
    verified: true,
    adminSessionToken: session.token,
    expiresAt: session.expiresAt,
    sessionEpoch: currentSessionEpoch,
  });
});

app.post('/api/admin/passkey/setup', requireFirebaseUser, requireOwnerAdmin, (req: AuthenticatedRequest, res: Response) => {
  if (ENV_ADMIN_PASSKEY || claimedPasskeyHash) {
    res.status(409).json({ error: 'Owner Admin passkey is already configured.' });
    return;
  }
  const parsed = z.object({ passkey: z.string().min(8, 'Passkey must be at least 8 characters.').max(128) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid passkey.' });
    return;
  }
  claimedPasskeyHash = hashPasskey(parsed.data.passkey);
  const session = signAdminSession(req.user!.uid, req.user!.email);
  res.json({
    configured: true,
    adminSessionToken: session.token,
    expiresAt: session.expiresAt,
    sessionEpoch: currentSessionEpoch,
  });
});

app.post('/api/admin/passkey/verify', requireFirebaseUser, requireOwnerAdmin, (req: AuthenticatedRequest, res: Response) => {
  const uid = req.user!.uid;
  const limit = checkRateLimit(`pk_ver:${uid}:${req.ip}`, 8, 15 * 60 * 1000);
  if (!limit.allowed) {
    res.status(429).json({ error: `Too many passkey attempts. Retry in ${limit.retryAfterSec}s.` });
    return;
  }
  const parsed = z.object({ passkey: z.string().min(1).max(128) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Passkey is required.' });
    return;
  }

  let valid = false;
  if (ENV_ADMIN_PASSKEY) {
    const a = Buffer.from(parsed.data.passkey);
    const b = Buffer.from(ENV_ADMIN_PASSKEY);
    valid = a.length === b.length && crypto.timingSafeEqual(a, b);
  } else if (claimedPasskeyHash) {
    valid = verifyPasskeyHash(parsed.data.passkey, claimedPasskeyHash);
  } else {
    res.status(400).json({ error: 'No Owner Admin passkey has been configured yet.' });
    return;
  }

  if (!valid) {
    res.status(401).json({ error: 'Invalid Owner Admin passkey.' });
    return;
  }

  const session = signAdminSession(uid, req.user!.email);
  res.json({
    verified: true,
    adminSessionToken: session.token,
    expiresAt: session.expiresAt,
    sessionEpoch: currentSessionEpoch,
  });
});

app.post('/api/admin/session/revoke-all', requireFirebaseUser, requireOwnerAdmin, (req: AuthenticatedRequest, res: Response) => {
  currentSessionEpoch += 1;
  otpChallenges.clear();
  res.json({
    revoked: true,
    sessionEpoch: currentSessionEpoch,
    message: 'All Owner Admin sessions have been invalidated.',
  });
});

app.post('/api/validate/submission', requireFirebaseUser, (req: AuthenticatedRequest, res: Response) => {
  if (!req.user?.emailVerified) {
    res.status(403).json({ valid: false, error: 'Please verify your email address before submitting an app.' });
    return;
  }
  const rateLimit = checkRateLimit(`sub:${req.user.uid}`, 20, 60 * 60 * 1000);
  if (!rateLimit.allowed) {
    res.status(429).json({ valid: false, error: `Submission limit reached. Try again in ${rateLimit.retryAfterSec}s.` });
    return;
  }
  const parsed = appListingSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      valid: false,
      error: parsed.error.issues[0]?.message || 'Validation failed.',
      issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
    return;
  }
  if (!['draft', 'pending'].includes(parsed.data.status)) {
    res.status(403).json({ valid: false, error: 'Developer submissions must start as draft or pending review.' });
    return;
  }
  res.json({ valid: true, sanitized: parsed.data });
});

app.post('/api/validate/app-listing', requireFirebaseUser, requireOwnerAdmin, (req: AuthenticatedRequest, res: Response) => {
  const secondaryLockRequired = isSecondaryLockRequired();
  if (secondaryLockRequired) {
    const adminToken = String(req.headers['x-admin-session'] || '');
    const sessionCheck = verifyAdminSessionToken(adminToken, req.user!.uid);
    if (!sessionCheck.valid) {
      res.status(403).json({ error: 'Secondary admin verification session required or expired.' });
      return;
    }
  }
  const parsed = appListingSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      valid: false,
      error: parsed.error.issues[0]?.message || 'Validation failed.',
      issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
    return;
  }

  res.json({ valid: true, sanitized: parsed.data });
});

// Mount Vite in dev, static dist/ in production
async function startServer() {
  const PORT = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KoraStore server listening on http://localhost:${PORT}`);
  });
}

startServer();
