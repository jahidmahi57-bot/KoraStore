import React, { useState, useEffect, useCallback } from 'react';
import { ShieldCheck, KeyRound, Mail, Loader2, AlertCircle, RefreshCw, LogOut } from 'lucide-react';
import { useApp } from '../AppContext';
import {
  fetchAdminSessionStatus,
  requestAdminOtp,
  verifyAdminOtp,
  setupAdminPasskey,
  verifyAdminPasskey,
  type AdminSessionStatus,
} from '../../lib/adminApi';
import { BrandMark } from '../ui/Primitives';

export function AdminAuthGate({ children }: { children: React.ReactNode }) {
  const { user, isOwnerAdmin, setMode, navigate, logout, notify } = useApp();
  const [status, setStatus] = useState<AdminSessionStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [passkey, setPasskey] = useState('');
  const [confirmPasskey, setConfirmPasskey] = useState('');

  const loadStatus = useCallback(async () => {
    if (!user || !isOwnerAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const s = await fetchAdminSessionStatus();
      setStatus(s);
    } catch (err) {
      setStatus(null);
      setError((err as Error).message || 'Could not verify your Owner Admin session with the server.');
    } finally {
      setLoading(false);
    }
  }, [user, isOwnerAdmin]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    if (!user || !isOwnerAdmin) {
      setMode('marketplace');
      navigate('home');
    }
  }, [user, isOwnerAdmin, setMode, navigate]);

  if (!user || !isOwnerAdmin) {
    return null;
  }

  if (loading) {
    return (
      <div className="min-h-[100dvh] flex flex-col items-center justify-center gap-4 bg-[#080B18] kora-ambient-bg text-[#AAB8CC]">
        <BrandMark className="w-16 h-16 kora-splash-logo" />
        <Loader2 className="w-6 h-6 animate-spin text-[#36C5F0]" />
        <p className="text-xs">Verifying Owner Admin session...</p>
      </div>
    );
  }

  // Never fall through to the passkey/OTP setup forms when status failed to load.
  if (!status) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#080B18] p-4 sm:p-6">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151F35] p-6 sm:p-8 space-y-5">
          <div className="w-11 h-11 rounded-2xl bg-red-500/10 text-red-500 flex items-center justify-center">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Admin Verification Failed
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
              Signed in as <span className="font-mono">{user.email}</span>. We could not confirm your session token with the server.
            </p>
          </div>
          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={loadStatus}
              className="flex-1 h-10 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry Verification
            </button>
            <button
              type="button"
              onClick={() => logout()}
              className="h-10 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium inline-flex items-center justify-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
          <button
            type="button"
            onClick={() => setMode('marketplace')}
            className="w-full text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
          >
            Back to Marketplace
          </button>
        </div>
      </div>
    );
  }

  if (!status.isOwnerAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#080B18] p-4 sm:p-6">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151F35] p-6 sm:p-8 space-y-4">
          <AlertCircle className="w-7 h-7 text-red-500" />
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">Access Restricted</h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            The server denied admin privileges for <span className="font-mono">{user.email}</span>. Only verified Owner Admin accounts can open this console.
          </p>
          <button
            type="button"
            onClick={() => setMode('marketplace')}
            className="w-full h-10 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
          >
            Back to Marketplace
          </button>
        </div>
      </div>
    );
  }

  if (!status.secondaryLockRequired || status.otpVerified) {
    return <>{children}</>;
  }

  const handleRequestOtp = async () => {
    setSubmitting(true);
    setError('');
    setInfo('');
    try {
      const res = await requestAdminOtp();
      if (res.emailSent) {
        setOtpSent(true);
        setInfo(res.message || 'Verification code sent.');
      } else {
        setError(res.error || 'Email delivery is not configured.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await verifyAdminOtp(otpCode.trim());
      notify('Owner Admin session verified.', 'success');
      await loadStatus();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetupPasskey = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (passkey.length < 8) {
      setError('Passkey must be at least 8 characters.');
      return;
    }
    if (passkey !== confirmPasskey) {
      setError('Passkeys do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await setupAdminPasskey(passkey);
      setPasskey('');
      setConfirmPasskey('');
      notify('Owner Admin passkey configured and verified.', 'success');
      await loadStatus();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyPasskey = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await verifyAdminPasskey(passkey);
      setPasskey('');
      notify('Owner Admin session unlocked.', 'success');
      await loadStatus();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#080B18] p-4 sm:p-6">
      <div className="w-full max-w-lg rounded-3xl border border-slate-200 dark:border-[#293750] bg-white dark:bg-[#151F35] p-6 sm:p-8 space-y-6 kora-screen-enter">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <BrandMark className="w-11 h-11" />
              <div className="w-9 h-9 rounded-xl bg-violet-500/10 text-violet-400 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
            </div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Secondary Admin Verification
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Verified Owner: <span className="font-mono">{user.email}</span>
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-medium">
            <button
              type="button"
              onClick={loadStatus}
              className="text-slate-500 hover:text-blue-500"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => setMode('marketplace')}
              className="text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              Back
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {info && (
          <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 p-3 text-xs text-blue-700 dark:text-blue-300">
            {info}
          </div>
        )}

        {/* Option 1: One-Time Email Verification Code */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-blue-500" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">One-Time Email Code (OTP)</h2>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {status.emailDeliveryConfigured ? 'Resend ready' : 'Not configured'}
            </span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {status.emailDeliveryConfigured
              ? 'Send a rate-limited 6-digit code (5-minute expiration) to your Owner Admin email.'
              : 'Configure RESEND_API_KEY and a verified OTP_FROM_EMAIL in server secrets to deliver real email verification codes.'}
          </p>

          {!otpSent ? (
            <button
              type="button"
              disabled={submitting || !status.emailDeliveryConfigured}
              onClick={handleRequestOtp}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold disabled:opacity-50"
            >
              Send Verification Code
            </button>
          ) : (
            <form onSubmit={handleVerifyOtp} className="flex gap-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                placeholder="6-digit code"
                className="flex-1 h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#080B18] text-sm font-mono tracking-widest text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={submitting || otpCode.length !== 6}
                className="px-4 h-10 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold disabled:opacity-50"
              >
                Verify Code
              </button>
            </form>
          )}
        </div>

        {/* Option 2: Server-Side Owner Admin Passkey */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-violet-500" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              {status.passkeyConfigured ? 'Verify Owner Admin Passkey' : 'Set Up Owner Admin Passkey'}
            </h2>
          </div>

          {!status.passkeyConfigured ? (
            <form onSubmit={handleSetupPasskey} className="space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Create a passkey hashed server-side with scrypt (note: set <span className="font-mono">ADMIN_SECURITY_PASSKEY</span> in server secrets to persist across restarts).
              </p>
              <input
                type="password"
                required
                minLength={8}
                value={passkey}
                onChange={(e) => setPasskey(e.target.value)}
                placeholder="New passkey (min 8 chars)"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#080B18] text-sm text-slate-900 dark:text-white"
              />
              <input
                type="password"
                required
                minLength={8}
                value={confirmPasskey}
                onChange={(e) => setConfirmPasskey(e.target.value)}
                placeholder="Confirm passkey"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#080B18] text-sm text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={submitting}
                className="w-full h-10 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                Set Passkey &amp; Unlock Dashboard
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyPasskey} className="space-y-3">
              <input
                type="password"
                required
                value={passkey}
                onChange={(e) => setPasskey(e.target.value)}
                placeholder="Enter Owner Admin passkey"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#080B18] text-sm text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={submitting}
                className="w-full h-10 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                Unlock Admin Dashboard
              </button>
            </form>
          )}
        </div>

        <button
          type="button"
          onClick={() => logout()}
          className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-red-500 inline-flex items-center justify-center gap-1.5"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out &amp; Switch Account
        </button>
      </div>
    </div>
  );
}
