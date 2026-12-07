import { useMemo, useState } from 'react';
import { GitBranch, Plus, Search, Star } from 'lucide-react';
import type { CommunityShare, ElementItem, GlobalDiscoveryNotification } from '../types/game';
import { ElementDetailsModal } from './ElementDetailsModal';

interface CommunityViewProps {
  universeId: string;
  universeName: string;
  allElements: ElementItem[];
  communityShares: CommunityShare[];
  recentGlobalDiscoveries: GlobalDiscoveryNotification[];
  onlineCrafters: number;
  totalGlobalRecipes: number;
  wsConnected: boolean;
  starredIds: Set<string>;
  ownedElementNames: Set<string>;
  onToggleStar: (id: string) => void;
  onImportToWorkbench: (el: ElementItem) => void;
  onOpenPublishModal: () => void;
}

type FeedFilter = 'latest' | 'firsts' | 'top';

export function CommunityView({
  universeId,
  universeName,
  allElements,
  communityShares,
  recentGlobalDiscoveries,
  onlineCrafters,
  totalGlobalRecipes,
  wsConnected,
  starredIds,
  ownedElementNames,
  onToggleStar,
  onImportToWorkbench,
  onOpenPublishModal,
}: CommunityViewProps) {
  const [filter, setFilter] = useState<FeedFilter>('latest');
  const [search, setSearch] = useState('');
  const [detailsElement, setDetailsElement] = useState<ElementItem | null>(null);

  const elementsByName = useMemo(() => {
    const map = new Map<string, ElementItem>();
    for (const el of allElements) {
      map.set(el.name.toLowerCase(), el);
    }
    return map;
  }, [allElements]);

  const filteredShares = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = communityShares.filter((item) => {
      if (filter === 'firsts' && !item.isFirstDiscovery) return false;
      if (
        q &&
        !item.elementName.toLowerCase().includes(q) &&
        !item.title.toLowerCase().includes(q) &&
        !item.crafterName.toLowerCase().includes(q) &&
        !item.note.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    if (filter === 'top') {
      list = [...list].sort((a, b) => b.stars - a.stars);
    } else {
      list = [...list].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    }
    return list;
  }, [communityShares, filter, search]);

  const formatRelativeTime = (iso: string) => {
    const diffMs = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  };

  const toElementFromGlobal = (item: GlobalDiscoveryNotification): ElementItem => {
    const owned = elementsByName.get(item.elementName.toLowerCase());
    if (owned) return owned;
    return {
      id: `global-el-${item.id}`,
      name: item.elementName,
      emoji: item.emoji,
      category: item.category,
      lore: `First discovered globally (#${item.discoveryNumber}) by ${item.crafterName} combining ${item.parents[0]} and ${item.parents[1]}.`,
      depth: 1,
      parents: item.parents,
      isFirstDiscovery: true,
      discoveredAt: item.discoveredAt,
      discoveredBy: item.crafterName,
    };
  };

  const toElementFromShare = (share: CommunityShare): ElementItem => {
    const owned = elementsByName.get(share.elementName.toLowerCase());
    return {
      id: owned?.id ?? `comm-${share.id}`,
      name: share.elementName,
      emoji: share.emoji,
      category: share.category,
      lore: share.note || owned?.lore || `Shared by ${share.crafterName} in Community Discoveries.`,
      depth: owned?.depth ?? 1,
      parents: share.parents ?? owned?.parents,
      isFirstDiscovery: share.isFirstDiscovery || owned?.isFirstDiscovery,
      discoveredAt: share.createdAt,
      discoveredBy: share.crafterName,
      imageUrl: share.imageUrl || owned?.imageUrl,
      videoUrl: share.videoUrl || owned?.videoUrl,
    };
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-6">
          <div className="space-y-1.5">
            <h1 className="font-display text-3xl font-bold text-slate-900 text-balance">
              Community Discoveries
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500 font-mono tabular-nums">
              <span className="font-sans font-semibold text-slate-700">{universeName}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5 text-slate-700">
                <span
                  className={`w-2 h-2 rounded-full ${
                    wsConnected ? 'bg-emerald-500' : 'bg-slate-300'
                  }`}
                />
                {onlineCrafters} {onlineCrafters === 1 ? 'crafter' : 'crafters'} online
              </span>
              <span aria-hidden="true">·</span>
              <span>{communityShares.length} shared creations</span>
              <span aria-hidden="true">·</span>
              <span>{totalGlobalRecipes} recipes</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenPublishModal}
            className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap self-start cursor-pointer"
          >
            Share a Discovery
          </button>
        </div>

        {/* Live Global First Discoveries Stream (if any) */}
        {recentGlobalDiscoveries.length > 0 && (
          <section className="space-y-3">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Recent Global Firsts
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {recentGlobalDiscoveries.slice(0, 6).map((item) => {
                const elItem = toElementFromGlobal(item);
                return (
                  <article
                    key={item.id}
                    className="bg-white border border-emerald-200 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-emerald-300 transition-colors"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-2xl leading-none shrink-0">{item.emoji}</span>
                          <h3 className="font-display text-lg font-semibold text-slate-900 truncate">
                            {item.elementName}
                          </h3>
                        </div>
                        <span className="font-mono text-xs text-emerald-700 font-semibold tabular-nums shrink-0 pt-1">
                          #{item.discoveryNumber}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                        <span>{item.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>by {item.crafterName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatRelativeTime(item.discoveredAt)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-emerald-700">First Discovery</span>
                      </div>

                      <p className="text-xs text-slate-500 font-mono">
                        Recipe: {item.parents[0]} + {item.parents[1]}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onImportToWorkbench(elItem)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Spawn to Board</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDetailsElement(elItem)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <GitBranch className="w-3.5 h-3.5" />
                          <span>Show Details</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
            {(['latest', 'firsts', 'top'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  filter === tab
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab === 'latest' ? 'Latest' : tab === 'firsts' ? 'First Discoveries' : 'Most Starred'}
              </button>
            ))}
          </div>

          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search shares or crafters..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        {/* Community Grid */}
        {filteredShares.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-500">
            No community discoveries match this filter yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredShares.map((share) => {
              const isStarred = starredIds.has(share.id);
              const alreadyOwned = ownedElementNames.has(share.elementName.toLowerCase());
              const elItem = toElementFromShare(share);

              return (
                <article
                  key={share.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-2xl leading-none shrink-0">{share.emoji}</span>
                        <div className="min-w-0">
                          <h3 className="font-display text-lg font-semibold text-slate-900 truncate">
                            {share.title}
                          </h3>
                          {share.title !== share.elementName && (
                            <p className="text-xs text-slate-500 truncate">
                              Element: {share.elementName}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      <span>{share.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>by {share.crafterName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatRelativeTime(share.createdAt)}
                      </span>
                      {share.isFirstDiscovery && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-emerald-700">First Discovery</span>
                        </>
                      )}
                    </div>

                    {share.note && (
                      <p className="text-sm text-slate-600 leading-relaxed">{share.note}</p>
                    )}

                    {share.parents && (
                      <p className="text-xs text-slate-500 font-mono">
                        Recipe: {share.parents[0]} + {share.parents[1]}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => onImportToWorkbench(elItem)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{alreadyOwned ? 'Spawn to Board' : 'Import to Board'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDetailsElement(elItem)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <GitBranch className="w-3.5 h-3.5" />
                        <span>Show Details</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleStar(share.id)}
                      aria-pressed={isStarred}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors font-mono tabular-nums whitespace-nowrap shrink-0 cursor-pointer ${
                        isStarred
                          ? 'bg-blue-50 border-blue-200 text-blue-700'
                          : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300'
                      }`}
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${isStarred ? 'fill-blue-600 text-blue-600' : ''}`}
                      />
                      <span>{share.stars}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <ElementDetailsModal
        open={Boolean(detailsElement)}
        universeId={universeId}
        element={detailsElement}
        allElements={allElements}
        onClose={() => setDetailsElement(null)}
        onSendToWorkbench={onImportToWorkbench}
      />
    </div>
  );
}
