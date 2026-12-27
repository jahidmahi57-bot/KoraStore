import React, { useState } from 'react';
import {
  Briefcase,
  Shield,
  Music,
  Compass,
  Activity,
  Wrench,
  Layers,
  Star,
  X,
  CheckCircle2,
  AlertCircle,
  Info,
  Gamepad2,
  Camera,
  BookOpen,
  Smartphone,
} from 'lucide-react';

export function BrandMark({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="koraGrad" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2864F0" />
          <stop offset="100%" stopColor="#7957F5" />
        </linearGradient>
      </defs>
      <rect width="36" height="36" rx="10" fill="url(#koraGrad)" />
      <path d="M12.5 10.5V25.5M23.5 10.5L13.5 18L23.5 25.5" stroke="white" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CategoryIcon({ iconKey, className = 'w-5 h-5' }: { iconKey: string; className?: string }) {
  switch (iconKey) {
    case 'briefcase':
      return <Briefcase className={className} />;
    case 'shield':
      return <Shield className={className} />;
    case 'music':
      return <Music className={className} />;
    case 'compass':
      return <Compass className={className} />;
    case 'activity':
      return <Activity className={className} />;
    case 'wrench':
      return <Wrench className={className} />;
    case 'gamepad':
      return <Gamepad2 className={className} />;
    case 'camera':
      return <Camera className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'smartphone':
      return <Smartphone className={className} />;
    default:
      return <Layers className={className} />;
  }
}

export function AppIcon({
  src,
  name,
  size = 'md',
  className = '',
}: {
  src?: string;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const sizeClass =
    size === 'sm'
      ? 'w-10 h-10 rounded-xl text-sm'
      : size === 'lg'
        ? 'w-16 h-16 rounded-2xl text-xl'
        : size === 'xl'
          ? 'w-20 h-20 rounded-2xl text-2xl'
          : 'w-12 h-12 rounded-xl text-base';

  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  if (!src || failed) {
    return (
      <div
        className={`${sizeClass} shrink-0 bg-gradient-to-br from-blue-600 to-violet-700 text-white font-display font-bold flex items-center justify-center select-none ${className}`}
        aria-label={name}
      >
        {initials || 'A'}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`${name} icon`}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${sizeClass} shrink-0 object-cover bg-slate-800 ${className}`}
    />
  );
}

export function StarRating({
  value,
  interactive = false,
  onChange,
  size = 'sm',
}: {
  value: number;
  interactive?: boolean;
  onChange?: (rating: number) => void;
  size?: 'sm' | 'md' | 'lg';
}) {
  const iconSize = size === 'lg' ? 'w-6 h-6' : size === 'md' ? 'w-5 h-5' : 'w-3.5 h-3.5';
  return (
    <div className="inline-flex items-center gap-0.5" role={interactive ? 'radiogroup' : 'img'} aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => {
        const active = star <= Math.round(value);
        if (interactive && onChange) {
          return (
            <button
              key={star}
              type="button"
              onClick={() => onChange(star)}
              className="p-1 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition-transform active:scale-90"
              aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
            >
              <Star
                className={`${iconSize} ${active ? 'fill-amber-400 text-amber-400' : 'text-slate-400 dark:text-slate-600 hover:text-amber-400'}`}
              />
            </button>
          );
        }
        return (
          <Star
            key={star}
            className={`${iconSize} ${active ? 'fill-amber-400 text-amber-400' : 'text-slate-300 dark:text-slate-700'}`}
          />
        );
      })}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#151F35] px-6 py-12 text-center">
      <div className="w-12 h-12 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto mb-4">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1.5">{title}</h3>
      <p className="text-sm text-slate-600 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition-colors whitespace-nowrap"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function LoadingGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151F35] p-4 animate-pulse"
        >
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-slate-200 dark:bg-slate-800 shrink-0" />
            <div className="flex-1 space-y-2 py-0.5">
              <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-3/4" />
              <div className="h-3 bg-slate-200 dark:bg-slate-800 rounded w-1/2" />
              <div className="h-3 bg-slate-200 dark:bg-slate-800 rounded w-5/6 mt-2" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  wide = false,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
      <div
        className={`w-full ${wide ? 'max-w-2xl' : 'max-w-md'} rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151F35] shadow-2xl max-h-[90vh] flex flex-col`}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

export function ToastContainer({ toasts, onDismiss }: { toasts: ToastMessage[]; onDismiss: (id: string) => void }) {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-20 md:bottom-6 right-4 z-[60] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm shadow-lg ${
            t.type === 'success'
              ? 'bg-white dark:bg-[#151F35] border-emerald-500/40 text-slate-900 dark:text-slate-100'
              : t.type === 'error'
                ? 'bg-white dark:bg-[#151F35] border-red-500/40 text-slate-900 dark:text-slate-100'
                : 'bg-white dark:bg-[#151F35] border-blue-500/40 text-slate-900 dark:text-slate-100'
          }`}
        >
          {t.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />}
          {t.type === 'error' && <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />}
          {t.type === 'info' && <Info className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />}
          <p className="flex-1 leading-snug">{t.text}</p>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            aria-label="Dismiss message"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
