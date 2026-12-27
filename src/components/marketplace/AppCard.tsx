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
      className="group cursor-pointer rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0F1629] hover:border-blue-500/50 dark:hover:border-blue-500/50 transition-colors p-4 flex flex-col h-full"
    >
      <div className="flex items-start gap-3.5">
        <AppIcon src={app.iconUrl} name={app.name} size={compact ? 'sm' : 'md'} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
              {app.name}
            </h3>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleFavoriteApp(app);
              }}
              aria-label={fav ? `Remove ${app.name} from favorites` : `Save ${app.name} to favorites`}
              className="w-8 h-8 -mt-1 -mr-1.5 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors shrink-0"
            >
              <Heart className={`w-4 h-4 ${fav ? 'fill-rose-500 text-rose-500' : ''}`} />
            </button>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 truncate mt-0.5">{app.developerName}</p>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
            <span className="truncate">{app.categoryName}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 shrink-0">
              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
              {app.reviewCount > 0 ? app.averageRating.toFixed(1) : 'New'}
            </span>
          </div>
        </div>
      </div>

      {!compact && (
        <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mt-3 leading-relaxed flex-1">
          {app.shortSummary || app.description}
        </p>
      )}

      {!compact && (
        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500 dark:text-slate-400 truncate font-mono">{app.version}</span>
          {safeDownloadUrl && (
            <button
              type="button"
              onClick={handleInstall}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600/10 hover:bg-blue-600 text-blue-600 dark:text-blue-400 hover:text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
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
