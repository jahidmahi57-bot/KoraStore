import React, { useState } from 'react';
import { ArrowRight, ShieldCheck, Layers, Upload, AlertCircle, Loader2 } from 'lucide-react';
import { useApp } from '../AppContext';
import { BrandMark } from '../ui/Primitives';
import { MARKETPLACE_ASSETS } from '../../types/marketplace';

function GoogleLogo({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z" />
    </svg>
  );
}

// 1. Splash Screen
export function SplashScreen() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#080B18] text-[#F8FAFF] p-6">
      <BrandMark className="w-16 h-16 mb-5 shadow-xl shadow-[#2864F0]/25" />
      <h1 className="font-display text-3xl font-bold tracking-tight">KoraStore</h1>
      <p className="text-sm text-[#AAB8CC] mt-2">Independent Free Android App Marketplace</p>
      <div className="mt-8 w-8 h-8 rounded-full border-2 border-[#2864F0]/30 border-t-[#36C5F0] animate-spin" />
    </div>
  );
}

// 2. Onboarding Screen
export function OnboardingScreen() {
  const { navigate } = useApp();
  const [step, setStep] = useState(0);

  const slides = [
    {
      title: 'Discover independent Android apps',
      desc: 'Browse real community apps organized by category, trending activity, ratings, and verified reviews.',
      icon: <Layers className="w-6 h-6 text-[#36C5F0]" />,
    },
    {
      title: '100% free publishing for developers',
      desc: 'Submit your Android apps completely free with zero registration fees, zero ads, and full release metadata.',
      icon: <Upload className="w-6 h-6 text-[#A78BFA]" />,
    },
    {
      title: 'Instant Google sign-in & live sync',
      desc: 'Sign in securely with Google to save favorites, track your history, leave reviews, and publish apps in real time.',
      icon: <ShieldCheck className="w-6 h-6 text-[#20C997]" />,
    },
  ];

  const current = slides[step];

  return (
    <div className="min-h-screen bg-[#080B18] text-[#F8FAFF] flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-5xl rounded-3xl border border-[#293750] bg-[#151F35] overflow-hidden grid grid-cols-1 lg:grid-cols-2 items-stretch">
        <div className="relative min-h-[260px] lg:min-h-[520px] bg-[#0D1424]">
          <img
            src={MARKETPLACE_ASSETS.onboardingShowcase}
            alt="KoraStore Android marketplace preview"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#080B18]/90 via-[#080B18]/30 to-transparent" />
          <div className="absolute top-6 left-6 flex items-center gap-2.5 text-white">
            <BrandMark className="w-8 h-8" />
            <span className="font-display font-bold text-lg">KoraStore</span>
          </div>
          <div className="absolute bottom-6 left-6 right-6 text-white">
            <p className="text-xs text-[#36C5F0]">Independent marketplace · Free publishing for everyone</p>
          </div>
        </div>

        <div className="p-8 sm:p-12 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-10">
              <div className="flex items-center gap-2">
                {slides.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setStep(i)}
                    aria-label={`Onboarding step ${i + 1}`}
                    className={`h-1.5 rounded-full transition-all ${
                      i === step ? 'w-8 bg-[#2864F0]' : 'w-2 bg-[#293750]'
                    }`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => navigate('home')}
                className="text-xs font-medium text-[#AAB8CC] hover:text-white"
              >
                Skip
              </button>
            </div>

            <div className="w-12 h-12 rounded-2xl bg-[#192640] border border-[#293750] flex items-center justify-center mb-5">
              {current.icon}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-balance">
              {current.title}
            </h1>
            <p className="text-sm sm:text-base text-[#AAB8CC] mt-4 leading-relaxed">
              {current.desc}
            </p>
          </div>

          <div className="mt-10 space-y-3">
            {step < slides.length - 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="w-full h-12 rounded-xl nova-gradient-primary hover:opacity-95 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-opacity"
              >
                Continue
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('home')}
                className="w-full h-12 rounded-xl nova-gradient-primary hover:opacity-95 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-opacity"
              >
                Explore Marketplace
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <div className="flex items-center justify-center gap-4 pt-2 text-xs text-[#AAB8CC]">
              <button type="button" onClick={() => navigate('login')} className="hover:text-[#36C5F0] font-medium">
                Sign in with Google
              </button>
              <span aria-hidden="true">·</span>
              <button type="button" onClick={() => navigate('register')} className="hover:text-[#36C5F0] font-medium">
                Sign up with Google
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function formatAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'auth/unauthorized-domain') {
    return 'This app domain is not authorized in Firebase Authentication → Settings → Authorized domains.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Your browser blocked the Google sign-in popup. Allow popups for this site and try again.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Google sign-in window was closed before completing.';
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return 'An account already exists with this email using a different sign-in method.';
  }
  if (code === 'auth/user-disabled') {
    return 'This account has been disabled.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts. Please wait a few minutes and try again.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error while reaching Google Sign-In. Check your internet connection and retry.';
  }
  return (err as Error)?.message || 'Google authentication failed. Please try again.';
}

// 3. Google Sign-Up Screen (no download links, Google button only)
export function RegisterScreen() {
  const { signInGoogle, navigate } = useApp();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGoogle = async () => {
    setError('');
    setLoading(true);
    try {
      await signInGoogle();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-10 px-1">
      <div className="rounded-3xl border border-slate-200 dark:border-[#293750] bg-white dark:bg-[#151F35] p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-2">
          <BrandMark className="w-12 h-12 mx-auto" />
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-[#F8FAFF]">
            Create your KoraStore account
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#AAB8CC]">
            Sign up with your Gmail account to save favorites, leave reviews, and publish Android apps for free.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-[#F05A71]/40 bg-[#F05A71]/10 p-3 flex items-start gap-2.5 text-xs text-red-700 dark:text-[#F05A71]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogle}
          disabled={loading}
          className="w-full h-12 rounded-xl nova-gradient-primary hover:opacity-95 text-white text-sm font-semibold transition-opacity flex items-center justify-center gap-3 shadow-lg shadow-[#2864F0]/20 disabled:opacity-60"
        >
          {loading ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <span className="w-7 h-7 rounded-lg bg-white flex items-center justify-center shrink-0">
              <GoogleLogo className="w-4 h-4" />
            </span>
          )}
          {loading ? 'Opening Google...' : 'Sign up with Google'}
        </button>

        <div className="rounded-2xl border border-slate-200 dark:border-[#293750] bg-slate-50 dark:bg-[#0B1220] p-4 flex items-start gap-3 text-xs text-slate-600 dark:text-[#AAB8CC]">
          <ShieldCheck className="w-4 h-4 text-[#20C997] shrink-0 mt-0.5" />
          <p>
            Choose any Gmail account from the Google popup. Your account is verified automatically and synced in real time.
          </p>
        </div>

        <p className="text-center text-xs text-slate-600 dark:text-[#AAB8CC]">
          Already have an account?{' '}
          <button type="button" onClick={() => navigate('login')} className="text-[#2864F0] dark:text-[#36C5F0] font-semibold hover:underline">
            Sign in with Google
          </button>
        </p>
      </div>
    </div>
  );
}

// 4. Google Sign-In Screen (no download links, Google button only)
export function LoginScreen() {
  const { signInGoogle, navigate } = useApp();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGoogle = async () => {
    setError('');
    setLoading(true);
    try {
      await signInGoogle();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-10 px-1">
      <div className="rounded-3xl border border-slate-200 dark:border-[#293750] bg-white dark:bg-[#151F35] p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-2">
          <BrandMark className="w-12 h-12 mx-auto" />
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-[#F8FAFF]">
            Sign in to KoraStore
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#AAB8CC]">
            Use your Google account to access your profile, saved apps, reviews, and free developer tools.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-[#F05A71]/40 bg-[#F05A71]/10 p-3 flex items-start gap-2.5 text-xs text-red-700 dark:text-[#F05A71]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogle}
          disabled={loading}
          className="w-full h-12 rounded-xl nova-gradient-primary hover:opacity-95 text-white text-sm font-semibold transition-opacity flex items-center justify-center gap-3 shadow-lg shadow-[#2864F0]/20 disabled:opacity-60"
        >
          {loading ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <span className="w-7 h-7 rounded-lg bg-white flex items-center justify-center shrink-0">
              <GoogleLogo className="w-4 h-4" />
            </span>
          )}
          {loading ? 'Opening Google...' : 'Sign in with Google'}
        </button>

        <div className="rounded-2xl border border-slate-200 dark:border-[#293750] bg-slate-50 dark:bg-[#0B1220] p-4 flex items-start gap-3 text-xs text-slate-600 dark:text-[#AAB8CC]">
          <ShieldCheck className="w-4 h-4 text-[#20C997] shrink-0 mt-0.5" />
          <p>
            Select your Gmail account from the Google account picker. Private Owner Admin access is verified securely on the backend.
          </p>
        </div>

        <p className="text-center text-xs text-slate-600 dark:text-[#AAB8CC]">
          New to KoraStore?{' '}
          <button type="button" onClick={() => navigate('register')} className="text-[#2864F0] dark:text-[#36C5F0] font-semibold hover:underline">
            Sign up with Google
          </button>
        </p>
      </div>
    </div>
  );
}
