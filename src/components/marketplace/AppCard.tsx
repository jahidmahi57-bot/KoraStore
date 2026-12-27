import React from 'react';
import { Heart, Star, ArrowUpRight } from 'lucide-react';
import type { AppListing } from '../../types/marketplace';
import { AppIcon } from '../ui/Primitives';
import { useApp } from '../AppContext';
import { recordInstallClick } from '../../lib/dataService';
import { getPrimaryDownloadUrl, getDownloadButtonLabel } from '../../lib/validation';

export function AppCard({ app, compact = false }: { app: AppListing; compact?: boolean }) {
  const { navigate, isFavorite, toggleFavoriteApp } = useApp();
  const fav = isFavorite(app.id);
  const safeDownloadUrl = getPrimaryDownloadUrl(app);
  const downloadLabel = getDownloadButtonLabel(app);

  const handleInstall = (e: React.MouseEvent) => {
    e.stopPropagation();
    recordInstallClick(app.id);
    if (safeDownloadUrl) {
      const link = document.createElement('a');
      link.href = safeDownloadUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.click();
    }
  };

  return (
    <article
      onClick={() => navigate('app-details', { appId: app.id })}
      className="kora-card-interactive group cursor-pointer rounded-2xl border border-slate-200 dark:border-[#293750] bg-white dark:bg-[#151F35] hover:border-[#2864F0]/60 dark:hover:border-[#36C5F0]/55 p-4 flex flex-col h-full"
    >
      <div className="flex items-start gap-3.5">
        <div className="transition-transform duration-200 group-hover:scale-105 shrink-0">
          <AppIcon src={app.iconUrl} name={app.name} size={compact ? 'sm' : 'md'} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFF] truncate group-hover:text-[#2864F0] dark:group-hover:text-[#36C5F0] transition-colors">
              {app.name}
            </h3>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleFavoriteApp(app);
              }}
              aria-label={fav ? `Remove ${app.name} from favorites` : `Save ${app.name} to favorites`}
              className="w-8 h-8 -mt-1 -mr-1.5 rounded-lg flex items-center justify-center text-slate-400 hover:text-[#F05A71] hover:bg-slate-100 dark:hover:bg-[#192640] transition-all active:scale-75 shrink-0"
            >
              <Heart className={`w-4 h-4 transition-transform ${fav ? 'fill-[#F05A71] text-[#F05A71] scale-110' : ''}`} />
            </button>
          </div>
          <p className="text-xs text-slate-600 dark:text-[#AAB8CC] truncate mt-0.5">{app.developerName}</p>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-[#AAB8CC] mt-1.5 tabular-nums">
            <span className="truncate">{app.categoryName}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 shrink-0">
              <Star className="w-3 h-3 fill-[#FFB547] text-[#FFB547]" />
              {app.reviewCount > 0 ? app.averageRating.toFixed(1) : 'New'}
            </span>
          </div>
        </div>
      </div>

      {!compact && (
        <p className="text-xs text-slate-600 dark:text-[#AAB8CC] line-clamp-2 mt-3 leading-relaxed flex-1">
          {app.shortSummary || app.description}
        </p>
      )}

      {!compact && (
        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-[#293750]/80 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500 dark:text-[#AAB8CC] truncate font-mono">v{app.version}</span>
          {safeDownloadUrl && (
            <button
              type="button"
              onClick={handleInstall}
              className="kora-btn-vip inline-flex items-center gap-1 px-3 py-1.5 rounded-lg nova-gradient-primary text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              {downloadLabel}
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}
    </article>
  );
}
