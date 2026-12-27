import React, { useMemo, useState } from 'react';
import {
  Search,
  ArrowRight,
  Flame,
  TrendingUp,
  Clock,
  LayoutGrid,
  ShieldCheck,
  PackageOpen,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import { useApp } from '../AppContext';
import { AppCard } from './AppCard';
import { CategoryIcon, EmptyState, LoadingGrid } from '../ui/Primitives';
import { MARKETPLACE_ASSETS } from '../../types/marketplace';

// 5. Home Screen
export function HomeScreen() {
  const { apps, categories, loadingData, dataError, navigate, user, isOwnerAdmin, setMode, setEditingSubmissionId, refreshMarketplaceData } = useApp();
  const [heroSearch, setHeroSearch] = useState('');

  const popularApps = useMemo(() => {
    const flagged = apps.filter((a) => a.isPopular);
    return (flagged.length > 0 ? flagged : apps).slice(0, 6);
  }, [apps]);

  const trendingApps = useMemo(() => {
    const flagged = apps.filter((a) => a.isTrending);
    return (flagged.length > 0 ? flagged : [...apps].sort((a, b) => b.clickCount - a.clickCount)).slice(0, 6);
  }, [apps]);

  const recentApps = useMemo(() => {
    return [...apps]
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
      .slice(0, 6);
  }, [apps]);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate('search', { query: heroSearch });
  };

  return (
    <div className="space-y-10">
      {/* Hero Banner */}
      <section className="relative rounded-3xl overflow-hidden border border-[#293750] bg-gradient-to-br from-[#060A18] via-[#0B1228] to-[#120D2D]">
        <div
          className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full blur-3xl opacity-35"
          style={{
            background: 'radial-gradient(circle, rgba(40,100,240,0.65) 0%, rgba(121,87,245,0.45) 55%, transparent 75%)',
          }}
        />
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-center gap-6 p-6 sm:p-10 lg:p-12">
          <div className="lg:col-span-7">
            <p className="text-xs font-medium text-[#36C5F0] mb-3">
              Independent Android Marketplace · 100% Free to Publish
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-white tracking-tight leading-[1.1] text-balance">
              Free for everyone to publish &amp; discover.
            </h1>
            <p className="text-sm sm:text-base text-[#AAB8CC] mt-4 leading-relaxed max-w-xl">
              Explore community-built Android apps or publish your own release completely free — no developer fee required. Download straight from verified HTTPS links or APK releases.
            </p>

            <form onSubmit={handleHeroSearch} className="mt-6 flex flex-col sm:flex-row gap-2.5 max-w-xl">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#AAB8CC] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={heroSearch}
                  onChange={(e) => setHeroSearch(e.target.value)}
                  placeholder="Search apps, developers, or categories"
                  className="w-full h-11 pl-10 pr-4 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-[#AAB8CC] text-sm focus:outline-none focus:ring-2 focus:ring-[#36C5F0] backdrop-blur-sm"
                />
              </div>
              <button
                type="submit"
                className="h-11 px-5 rounded-xl nova-gradient-primary kora-btn-vip text-white text-sm font-semibold whitespace-nowrap shrink-0"
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingSubmissionId(null);
                  navigate(user ? 'submit-app' : 'login');
                }}
                className="h-11 px-4 rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 text-white text-sm font-medium inline-flex items-center justify-center gap-1.5 backdrop-blur-sm transition-colors whitespace-nowrap shrink-0"
              >
                <Upload className="w-4 h-4" />
                Publish App Free
              </button>
            </form>

            {isOwnerAdmin && (
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => setMode('admin')}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A78BFA] hover:text-white transition-colors"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Open Owner Admin Console
                </button>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 flex items-center justify-center">
            <div className="w-full max-w-md rounded-2xl overflow-hidden bg-black border border-[#293750]/80 shadow-2xl shadow-[#2864F0]/25">
              <img
                src={MARKETPLACE_ASSETS.heroBanner}
                alt="KoraStore — Free Android App Marketplace"
                draggable={false}
                className="w-full aspect-video object-contain select-none"
              />
            </div>
          </div>
        </div>
      </section>

      {dataError && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 flex items-center justify-between gap-4 text-sm text-red-700 dark:text-red-300">
          <span>{dataError}</span>
          <button
            type="button"
            onClick={refreshMarketplaceData}
            className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 font-medium whitespace-nowrap"
          >
            Retry
          </button>
        </div>
      )}

      {/* Categories strip */}
      {categories.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">Browse Categories</h2>
            <button
              type="button"
              onClick={() => navigate('categories')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              View all
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 kora-stagger-grid">
            {categories.slice(0, 6).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => navigate('categories', { categoryId: cat.id })}
                className="group kora-card-interactive rounded-2xl border border-slate-200 dark:border-[#293750] bg-white dark:bg-[#151F35] hover:border-[#36C5F0]/50 p-4 text-left"
              >
                <div className="w-9 h-9 rounded-xl bg-[#2864F0]/15 text-[#2864F0] dark:text-[#36C5F0] flex items-center justify-center mb-3 group-hover:bg-gradient-to-br group-hover:from-[#2864F0] group-hover:to-[#7957F5] group-hover:text-white transition-all duration-200">
                  <CategoryIcon iconKey={cat.iconKey} className="w-4 h-4" />
                </div>
                <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{cat.name}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  {apps.filter((a) => a.categoryId === cat.id).length} apps
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {loadingData ? (
        <LoadingGrid count={6} />
      ) : apps.length === 0 ? (
        <EmptyState
          icon={<PackageOpen className="w-6 h-6" />}
          title="No apps published yet"
          description={
            isOwnerAdmin
              ? 'Your marketplace is completely clean. Open the Admin Console to add your first app or approve developer submissions.'
              : 'Be the first to publish an Android app on KoraStore — completely free with zero developer fees.'
          }
          actionLabel={isOwnerAdmin ? 'Open Admin Console' : 'Publish App Free'}
          onAction={
            isOwnerAdmin
              ? () => setMode('admin')
              : () => {
                  setEditingSubmissionId(null);
                  navigate(user ? 'submit-app' : 'login');
                }
          }
        />
      ) : (
        <>
          {/* Popular Apps */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Flame className="w-5 h-5 text-blue-500" />
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">Popular Apps</h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('popular')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                See all
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 kora-stagger-grid">
              {popularApps.map((app) => (
                <AppCard key={app.id} app={app} />
              ))}
            </div>
          </section>

          {/* Trending Apps */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-violet-500" />
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">Trending Now</h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('trending')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                See all
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 kora-stagger-grid">
              {trendingApps.map((app) => (
                <AppCard key={app.id} app={app} />
              ))}
            </div>
          </section>

          {/* Recently Added */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-blue-400" />
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">Recently Added</h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('recent')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                See all
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 kora-stagger-grid">
              {recentApps.map((app) => (
                <AppCard key={app.id} app={app} compact />
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

// 6. Search Screen
export function SearchScreen() {
  const { apps, categories, searchQuery, setSearchQuery, loadingData } = useApp();
  const [catFilter, setCatFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'relevance' | 'rating' | 'recent' | 'clicks'>('relevance');
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('novastore_recent_searches');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const saveRecentSearch = (term: string) => {
    const clean = term.trim();
    if (clean.length < 2) return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((t) => t.toLowerCase() !== clean.toLowerCase())].slice(0, 8);
      localStorage.setItem('novastore_recent_searches', JSON.stringify(next));
      return next;
    });
  };

  const clearRecentSearches = () => {
    setRecentSearches([]);
    localStorage.removeItem('novastore_recent_searches');
  };

  const results = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = apps.filter((a) => {
      if (catFilter !== 'all' && a.categoryId !== catFilter) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.developerName.toLowerCase().includes(q) ||
        a.categoryName.toLowerCase().includes(q) ||
        a.packageName.toLowerCase().includes(q) ||
        a.shortSummary.toLowerCase().includes(q)
      );
    });
    if (sortBy === 'rating') list = [...list].sort((a, b) => b.averageRating - a.averageRating);
    if (sortBy === 'recent') list = [...list].sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    if (sortBy === 'clicks') list = [...list].sort((a, b) => b.clickCount - a.clickCount);
    return list;
  }, [apps, searchQuery, catFilter, sortBy]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-[#F8FAFF]">Search Marketplace</h1>
        <p className="text-sm text-slate-600 dark:text-[#AAB8CC] mt-1">
          Find Android applications by name, developer, package ID, or category.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveRecentSearch(searchQuery);
        }}
        className="flex flex-col md:flex-row gap-3"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onBlur={() => saveRecentSearch(searchQuery)}
            placeholder="Search by app name, developer, or package ID..."
            className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-300 dark:border-[#293750] bg-white dark:bg-[#0B1220] text-sm text-slate-900 dark:text-[#F8FAFF] focus:outline-none focus:ring-2 focus:ring-[#2864F0]"
          />
        </div>
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-slate-400 shrink-0" />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort results"
            className="h-11 px-3 rounded-xl border border-slate-300 dark:border-[#293750] bg-white dark:bg-[#0B1220] text-sm text-slate-900 dark:text-[#F8FAFF] focus:outline-none focus:ring-2 focus:ring-[#2864F0]"
          >
            <option value="relevance">Default order</option>
            <option value="rating">Highest rated</option>
            <option value="recent">Recently added</option>
            <option value="clicks">Most downloaded</option>
          </select>
        </div>
      </form>

      {recentSearches.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-slate-500 dark:text-[#AAB8CC]">Recent:</span>
          {recentSearches.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => setSearchQuery(term)}
              className="px-2.5 py-1 rounded-lg bg-slate-200/70 dark:bg-[#151F35] border border-transparent dark:border-[#293750] text-xs text-slate-700 dark:text-[#AAB8CC] hover:text-white"
            >
              {term}
            </button>
          ))}
          <button
            type="button"
            onClick={clearRecentSearches}
            className="text-[11px] text-[#F05A71] hover:underline ml-1"
          >
            Clear history
          </button>
        </div>
      )}

      {/* Interactive Category Filter Buttons */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setCatFilter('all')}
          className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
            catFilter === 'all'
              ? 'bg-blue-600 text-white'
              : 'bg-slate-200/70 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700'
          }`}
        >
          All Categories
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCatFilter(c.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              catFilter === c.id
                ? 'bg-blue-600 text-white'
                : 'bg-slate-200/70 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
        {results.length} {results.length === 1 ? 'listing' : 'listings'} found
      </p>

      {loadingData ? (
        <LoadingGrid />
      ) : results.length === 0 ? (
        <EmptyState
          icon={<Search className="w-6 h-6" />}
          title="No matching apps"
          description="Try clearing filters or searching with a broader keyword."
          actionLabel="Clear Filters"
          onAction={() => {
            setSearchQuery('');
            setCatFilter('all');
          }}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 kora-stagger-grid">
          {results.map((app) => (
            <AppCard key={app.id} app={app} />
          ))}
        </div>
      )}
    </div>
  );
}

// 7. Categories Screen
export function CategoriesScreen() {
  const { apps, categories, selectedCategoryId, navigate, loadingData } = useApp();
  const activeCat = categories.find((c) => c.id === selectedCategoryId) || null;
  const filteredApps = activeCat ? apps.filter((a) => a.categoryId === activeCat.id) : apps;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            {activeCat ? activeCat.name : 'All Categories'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {activeCat ? activeCat.description : 'Explore published Android apps grouped by function.'}
          </p>
        </div>
        {activeCat && (
          <button
            type="button"
            onClick={() => navigate('categories', { categoryId: '' })}
            className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
          >
            Show all categories
          </button>
        )}
      </div>

      {categories.length === 0 ? (
        <EmptyState
          icon={<LayoutGrid className="w-6 h-6" />}
          title="No categories configured"
          description="Categories added to the marketplace will appear here automatically."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 kora-stagger-grid">
          {categories.map((cat) => {
            const count = apps.filter((a) => a.categoryId === cat.id).length;
            const selected = activeCat?.id === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => navigate('categories', { categoryId: selected ? '' : cat.id })}
                className={`kora-card-interactive rounded-2xl border p-5 text-left ${
                  selected
                    ? 'border-[#36C5F0] bg-[#2864F0]/10 shadow-[0_0_0_1px_rgba(54,197,240,0.3)]'
                    : 'border-slate-200 dark:border-[#293750] bg-white dark:bg-[#151F35] hover:border-[#36C5F0]/50'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                    <CategoryIcon iconKey={cat.iconKey} className="w-5 h-5" />
                  </div>
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">{count} apps</span>
                </div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white mt-3.5">{cat.name}</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">{cat.description}</p>
              </button>
            );
          })}
        </div>
      )}

      <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80">
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-4">
          {activeCat ? `Apps in ${activeCat.name}` : 'All Published Apps'}
        </h2>
        {loadingData ? (
          <LoadingGrid />
        ) : filteredApps.length === 0 ? (
          <EmptyState
            icon={<PackageOpen className="w-6 h-6" />}
            title="No apps in this category"
            description="Select another category or check back when new listings are published."
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 kora-stagger-grid">
            {filteredApps.map((app) => (
              <AppCard key={app.id} app={app} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// 8. Popular Apps Screen
export function PopularAppsScreen() {
  const { apps, loadingData } = useApp();
  const list = useMemo(() => {
    const flagged = apps.filter((a) => a.isPopular);
    return (flagged.length > 0 ? flagged : apps).sort((a, b) => b.averageRating - a.averageRating);
  }, [apps]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">Popular Apps</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Top-rated and featured applications selected by KoraStore.
        </p>
      </div>
      {loadingData ? (
        <LoadingGrid />
      ) : list.length === 0 ? (
        <EmptyState icon={<Flame className="w-6 h-6" />} title="No popular apps yet" description="Published popular apps will appear here." />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 kora-stagger-grid">
          {list.map((app) => (
            <AppCard key={app.id} app={app} />
          ))}
        </div>
      )}
    </div>
  );
}

// 9. Trending Apps Screen
export function TrendingAppsScreen() {
  const { apps, loadingData } = useApp();
  const list = useMemo(() => {
    const flagged = apps.filter((a) => a.isTrending);
    return (flagged.length > 0 ? flagged : apps).sort((a, b) => b.clickCount - a.clickCount);
  }, [apps]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">Trending Apps</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Rising Android applications receiving strong community attention.
        </p>
      </div>
      {loadingData ? (
        <LoadingGrid />
      ) : list.length === 0 ? (
        <EmptyState icon={<TrendingUp className="w-6 h-6" />} title="No trending apps yet" description="Published trending apps will appear here." />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 kora-stagger-grid">
          {list.map((app) => (
            <AppCard key={app.id} app={app} />
          ))}
        </div>
      )}
    </div>
  );
}

// 10. Recently Added Screen
export function RecentAppsScreen() {
  const { apps, loadingData } = useApp();
  const list = useMemo(
    () => [...apps].sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)),
    [apps]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">Recently Added</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          The latest verified Android listings published to KoraStore.
        </p>
      </div>
      {loadingData ? (
        <LoadingGrid />
      ) : list.length === 0 ? (
        <EmptyState icon={<Clock className="w-6 h-6" />} title="No recent listings" description="Newly published apps will appear here first." />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 kora-stagger-grid">
          {list.map((app) => (
            <AppCard key={app.id} app={app} />
          ))}
        </div>
      )}
    </div>
  );
}
