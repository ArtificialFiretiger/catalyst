import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  Copy,
  GitBranch,
  ImageOff,
  ImagePlus,
  Layers,
  Pencil,
  Plus,
  Search,
  Share2,
  Trash2,
  Video,
} from 'lucide-react';
import type { ElementCategory, ElementItem, SavedDiscovery } from '../types/game';
import { buildImagePrompt, copyTextToClipboard } from '../utils/prompt';
import { isSafeHttpUrl, validateImageUrl, validateVideoUrl } from '../utils/url';
import { ElementDetailsModal } from './ElementDetailsModal';
import { EmbeddedVideoPlayer } from './EmbeddedVideoPlayer';

interface EncyclopediaViewProps {
  universeId: string;
  universeName: string;
  elements: ElementItem[];
  savedDiscoveries: SavedDiscovery[];
  focusTarget?: { elementName: string; nonce: number } | null;
  onSendToWorkbench: (el: ElementItem) => void;
  onAddToBoard: (el: ElementItem) => void;
  onOpenSaveModal: (el: ElementItem) => void;
  onOpenShareModal: (el: ElementItem) => void;
  onDeleteSaved: (id: string) => void;
  onUpdateElementImage: (el: ElementItem, imageUrl: string) => Promise<void>;
  onUpdateSavedImage: (item: SavedDiscovery, imageUrl: string) => Promise<void>;
  onUpdateElementVideo: (el: ElementItem, videoUrl: string) => Promise<void>;
  onUpdateSavedVideo: (item: SavedDiscovery, videoUrl: string) => Promise<void>;
}

const CATEGORIES: ('All' | ElementCategory)[] = [
  'All',
  'Primordial',
  'Nature',
  'Energy',
  'Matter',
  'Life',
  'Cosmos',
  'Civilization',
  'Tech',
  'Myth',
  'Concept',
];

interface CardImageSlotProps {
  imageUrl?: string;
  alt: string;
  emoji: string;
  hasFailed: boolean;
  onImageError: () => void;
  onStartEdit: () => void;
}

function CardImageSlot({
  imageUrl,
  alt,
  emoji,
  hasFailed,
  onImageError,
  onStartEdit,
}: CardImageSlotProps) {
  if (!isSafeHttpUrl(imageUrl)) {
    return null;
  }

  return (
    <div className="relative aspect-[16/9] w-full overflow-hidden rounded-lg bg-slate-100">
      {!hasFailed ? (
        <img
          src={imageUrl}
          alt={alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={onImageError}
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full bg-gradient-to-br from-slate-100 to-slate-200 flex flex-col items-center justify-center gap-1.5 px-4 text-center">
          <div className="flex items-center gap-1.5 text-slate-500">
            <span className="text-lg leading-none">{emoji}</span>
            <ImageOff className="w-4 h-4" />
          </div>
          <p className="text-xs font-medium text-slate-600">Image unavailable at this URL</p>
          <button
            type="button"
            onClick={onStartEdit}
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
          >
            Update image URL
          </button>
        </div>
      )}
    </div>
  );
}

interface InlineMediaEditorProps {
  mode: 'image' | 'video';
  inputId: string;
  value: string;
  hasExisting: boolean;
  saving: boolean;
  error: string | null;
  onChange: (value: string) => void;
  onSave: (e: React.FormEvent) => void;
  onRemove: () => void;
  onCancel: () => void;
}

function InlineMediaEditor({
  mode,
  inputId,
  value,
  hasExisting,
  saving,
  error,
  onChange,
  onSave,
  onRemove,
  onCancel,
}: InlineMediaEditorProps) {
  const isVideo = mode === 'video';
  return (
    <form onSubmit={onSave} className="pt-3 border-t border-slate-100 space-y-2.5">
      <div className="space-y-1">
        <label htmlFor={inputId} className="block text-xs font-semibold text-slate-700">
          {isVideo ? 'Embed video from URL' : 'Embed image from URL'}
        </label>
        <input
          id={inputId}
          type="url"
          autoFocus
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={
            isVideo
              ? 'https://youtube.com/watch?v=... or https://example.com/clip.mp4'
              : 'https://example.com/artwork.png'
          }
          maxLength={2048}
          disabled={saving}
          className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:opacity-60"
        />
      </div>

      {error && <p className="text-xs text-red-600 font-medium">{error}</p>}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="submit"
            disabled={saving}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={onCancel}
            className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Cancel
          </button>
        </div>

        {hasExisting && (
          <button
            type="button"
            disabled={saving}
            onClick={onRemove}
            className="px-2.5 py-1.5 text-xs font-medium text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Remove
          </button>
        )}
      </div>
    </form>
  );
}

export function EncyclopediaView({
  universeId,
  universeName,
  elements,
  savedDiscoveries,
  focusTarget,
  onSendToWorkbench,
  onAddToBoard,
  onOpenSaveModal,
  onOpenShareModal,
  onDeleteSaved,
  onUpdateElementImage,
  onUpdateSavedImage,
  onUpdateElementVideo,
  onUpdateSavedVideo,
}: EncyclopediaViewProps) {
  const [viewMode, setViewMode] = useState<'discovered' | 'saved'>('discovered');
  const [categoryFilter, setCategoryFilter] = useState<'All' | ElementCategory>('All');
  const [search, setSearch] = useState('');
  const [detailsElement, setDetailsElement] = useState<ElementItem | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [addedKey, setAddedKey] = useState<string | null>(null);
  const [highlightedName, setHighlightedName] = useState<string | null>(null);

  const [editingTarget, setEditingTarget] = useState<{
    key: string;
    mode: 'image' | 'video';
  } | null>(null);
  const [draftUrl, setDraftUrl] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!focusTarget?.elementName) return;
    const norm = focusTarget.elementName.trim().toLowerCase();
    setViewMode('discovered');
    setCategoryFilter('All');
    setSearch('');
    setHighlightedName(norm);

    const scrollTimer = window.setTimeout(() => {
      const targetEl = document.querySelector<HTMLElement>(
        `[data-encyclopedia-element="${CSS.escape(norm)}"]`,
      );
      targetEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);

    const clearTimer = window.setTimeout(() => {
      setHighlightedName((cur) => (cur === norm ? null : cur));
    }, 2200);

    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [focusTarget]);

  const handleCopyPrompt = (
    key: string,
    params: {
      name: string;
      category: ElementCategory;
      lore?: string;
      parents?: [string, string];
    },
  ) => {
    const prompt = buildImagePrompt(params);
    void copyTextToClipboard(prompt).then(() => {
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((cur) => (cur === key ? null : cur));
      }, 1600);
    });
  };

  const handleAddToBoardOnly = (key: string, el: ElementItem) => {
    onAddToBoard(el);
    setAddedKey(key);
    window.setTimeout(() => {
      setAddedKey((cur) => (cur === key ? null : cur));
    }, 1400);
  };

  const openMediaEditor = (cardKey: string, mode: 'image' | 'video', currentUrl?: string) => {
    if (editingTarget?.key === cardKey && editingTarget.mode === mode) {
      setEditingTarget(null);
      setEditError(null);
      return;
    }
    setEditingTarget({ key: cardKey, mode });
    setDraftUrl(currentUrl ?? '');
    setEditError(null);
  };

  const clearFailedFlag = (cardKey: string, mode: 'image' | 'video') => {
    if (mode !== 'image') return;
    setFailedImages((prev) => {
      if (!(cardKey in prev)) return prev;
      const next = { ...prev };
      delete next[cardKey];
      return next;
    });
  };

  const saveMediaUrl = async (
    cardKey: string,
    mode: 'image' | 'video',
    nextUrl: string,
    persist: (normalizedUrl: string) => Promise<void>,
  ) => {
    const check = mode === 'image' ? validateImageUrl(nextUrl) : validateVideoUrl(nextUrl);
    if (!check.ok) {
      setEditError(check.error);
      return;
    }

    setSavingEdit(true);
    setEditError(null);
    try {
      await persist(check.url ?? '');
      clearFailedFlag(cardKey, mode);
      setEditingTarget(null);
      setDraftUrl('');
    } catch (err) {
      setEditError(
        err instanceof Error
          ? err.message
          : `Could not update ${mode === 'video' ? 'video' : 'image'} URL.`,
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const filteredDiscovered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return elements.filter((el) => {
      if (categoryFilter !== 'All' && el.category !== categoryFilter) return false;
      if (q && !el.name.toLowerCase().includes(q) && !el.lore.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [elements, categoryFilter, search]);

  const filteredSaved = useMemo(() => {
    const q = search.trim().toLowerCase();
    return savedDiscoveries.filter((item) => {
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (
        q &&
        !item.elementName.toLowerCase().includes(q) &&
        !item.customTitle.toLowerCase().includes(q) &&
        !item.note.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [savedDiscoveries, categoryFilter, search]);

  const firstCount = useMemo(
    () => elements.filter((e) => e.isFirstDiscovery).length,
    [elements],
  );

  const recentDiscoveries = useMemo(() => {
    return elements
      .map((el, index) => ({
        el,
        index,
        time: new Date(el.discoveredAt).getTime() || 0,
      }))
      .sort((a, b) => {
        if (b.time !== a.time) return b.time - a.time;
        return b.index - a.index;
      })
      .slice(0, 5)
      .map((entry) => entry.el);
  }, [elements]);

  const renderDiscoveredCard = (el: ElementItem, keyPrefix: 'new' | 'disc') => {
    const cardKey = `${keyPrefix}-${el.id}`;
    const hasImage = isSafeHttpUrl(el.imageUrl);
    const hasVideo = isSafeHttpUrl(el.videoUrl);
    const isEditingThis = editingTarget?.key === cardKey;
    const editMode = editingTarget?.mode;
    const isHighlighted =
      keyPrefix === 'disc' && highlightedName === el.name.trim().toLowerCase();

    return (
      <article
        key={cardKey}
        data-encyclopedia-element={
          keyPrefix === 'disc' ? el.name.trim().toLowerCase() : undefined
        }
        className={`bg-white border rounded-xl p-5 flex flex-col justify-between gap-4 transition-all ${
          isHighlighted
            ? 'border-blue-500 ring-2 ring-blue-500/25'
            : 'border-slate-200 hover:border-slate-300'
        }`}
      >
        <div className="space-y-3">
          {(hasImage || hasVideo) && (
            <div className="space-y-2">
              <CardImageSlot
                imageUrl={el.imageUrl}
                alt={el.name}
                emoji={el.emoji}
                hasFailed={Boolean(el.imageUrl && failedImages[cardKey] === el.imageUrl)}
                onImageError={() =>
                  el.imageUrl &&
                  setFailedImages((prev) => ({ ...prev, [cardKey]: el.imageUrl! }))
                }
                onStartEdit={() => openMediaEditor(cardKey, 'image', el.imageUrl)}
              />
              <EmbeddedVideoPlayer
                videoUrl={el.videoUrl}
                title={el.name}
                emoji={el.emoji}
                onStartEdit={() => openMediaEditor(cardKey, 'video', el.videoUrl)}
              />
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-2xl leading-none shrink-0">{el.emoji}</span>
                <h3 className="font-display text-lg font-semibold text-slate-900 truncate">
                  {el.name}
                </h3>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
              <span>{el.category}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Tier {el.depth}</span>
              {el.isFirstDiscovery && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-emerald-700">First Discovery</span>
                </>
              )}
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">{el.lore}</p>

            {el.parents && (
              <p className="text-xs text-slate-500 font-mono">
                {el.parents[0]} + {el.parents[1]}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-3">
          {isEditingThis && editMode && (
            <InlineMediaEditor
              mode={editMode}
              inputId={`media-url-${editMode}-${cardKey}`}
              value={draftUrl}
              hasExisting={editMode === 'image' ? hasImage : hasVideo}
              saving={savingEdit}
              error={editError}
              onChange={setDraftUrl}
              onSave={(e) => {
                e.preventDefault();
                void saveMediaUrl(cardKey, editMode, draftUrl, (url) =>
                  editMode === 'image'
                    ? onUpdateElementImage(el, url)
                    : onUpdateElementVideo(el, url),
                );
              }}
              onRemove={() => {
                void saveMediaUrl(cardKey, editMode, '', (url) =>
                  editMode === 'image'
                    ? onUpdateElementImage(el, url)
                    : onUpdateElementVideo(el, url),
                );
              }}
              onCancel={() => {
                setEditingTarget(null);
                setEditError(null);
              }}
            />
          )}

          <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onSendToWorkbench(el)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                title="Add to board and open Workbench"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Use on Board</span>
              </button>
              <button
                type="button"
                onClick={() => handleAddToBoardOnly(cardKey, el)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  addedKey === cardKey
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'
                }`}
                title="Add to board without leaving Encyclopedia"
              >
                {addedKey === cardKey ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Added</span>
                  </>
                ) : (
                  <>
                    <Layers className="w-3.5 h-3.5" />
                    <span>Add to Board</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setDetailsElement(el)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <GitBranch className="w-3.5 h-3.5" />
                <span>More details</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => openMediaEditor(cardKey, 'image', el.imageUrl)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  isEditingThis && editMode === 'image'
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:text-blue-600 hover:bg-blue-50'
                }`}
                title={hasImage ? 'Edit embedded image URL' : 'Embed image from URL'}
              >
                {hasImage ? (
                  <>
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit image</span>
                  </>
                ) : (
                  <>
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>Add image</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => openMediaEditor(cardKey, 'video', el.videoUrl)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  isEditingThis && editMode === 'video'
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:text-blue-600 hover:bg-blue-50'
                }`}
                title={hasVideo ? 'Edit embedded video URL' : 'Embed video from URL'}
              >
                {hasVideo ? (
                  <>
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit video</span>
                  </>
                ) : (
                  <>
                    <Video className="w-3.5 h-3.5" />
                    <span>Add video</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() =>
                  handleCopyPrompt(cardKey, {
                    name: el.name,
                    category: el.category,
                    lore: el.lore,
                    parents: el.parents,
                  })
                }
                className="p-2 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                title={
                  copiedKey === cardKey
                    ? 'Copied image prompt!'
                    : 'Copy image generator prompt'
                }
                aria-label={`Copy image prompt for ${el.name}`}
              >
                {copiedKey === cardKey ? (
                  <Check className="w-4 h-4 text-emerald-600" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => onOpenSaveModal(el)}
                className="p-2 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                title="Save custom note to vault"
                aria-label={`Save ${el.name}`}
              >
                <Bookmark className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onOpenShareModal(el)}
                className="p-2 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                title="Share to community"
                aria-label={`Share ${el.name}`}
              >
                <Share2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">
        {/* Header & Segmented Switch */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-6">
          <div className="space-y-1">
            <h1 className="font-display text-3xl font-bold text-slate-900 text-balance">
              Discovery Encyclopedia
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500 font-mono tabular-nums">
              <span className="font-sans font-semibold text-slate-700">{universeName}</span>
              <span aria-hidden="true">·</span>
              <span>{elements.length} discovered</span>
              <span aria-hidden="true">·</span>
              <span>{firstCount} firsts</span>
              <span aria-hidden="true">·</span>
              <span>{savedDiscoveries.length} saved creations</span>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setViewMode('discovered')}
              className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'discovered'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Discovered ({elements.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('saved')}
              className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'saved'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Saved Vault ({savedDiscoveries.length})
            </button>
          </div>
        </div>

        {/* New Section (5 Most Recent Discoveries) */}
        {viewMode === 'discovered' && recentDiscoveries.length > 0 && (
          <section className="space-y-3 pb-2 border-b border-slate-200">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="font-display text-lg font-semibold text-slate-900">New</h2>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {recentDiscoveries.length} most recent discoveries
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {recentDiscoveries.map((el) => renderDiscoveredCard(el, 'new'))}
            </div>
          </section>
        )}

        {/* Search & Category Filter Row */}
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by name, title, or lore..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Content Grid */}
        {viewMode === 'discovered' ? (
          <section className="space-y-3">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="font-display text-lg font-semibold text-slate-900">
                All Discovered
              </h2>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {filteredDiscovered.length} shown
              </span>
            </div>
            {filteredDiscovered.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-500">
                No discovered elements match your current filter.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredDiscovered.map((el) => renderDiscoveredCard(el, 'disc'))}
              </div>
            )}
          </section>
        ) : filteredSaved.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-2">
            <h3 className="font-display text-lg font-semibold text-slate-900">
              Your Saved Vault is empty
            </h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              Bookmark any discovery from the Workbench or Encyclopedia with a custom title and
              note to preserve your favorite crafting breakthroughs.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredSaved.map((item) => {
              const cardKey = `saved-${item.id}`;
              const hasImage = isSafeHttpUrl(item.imageUrl);
              const hasVideo = isSafeHttpUrl(item.videoUrl);
              const isEditingThis = editingTarget?.key === cardKey;
              const editMode = editingTarget?.mode;

              return (
                <article
                  key={item.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
                >
                  <div className="space-y-3">
                    {(hasImage || hasVideo) && (
                      <div className="space-y-2">
                        <CardImageSlot
                          imageUrl={item.imageUrl}
                          alt={item.customTitle || item.elementName}
                          emoji={item.emoji}
                          hasFailed={Boolean(
                            item.imageUrl && failedImages[cardKey] === item.imageUrl,
                          )}
                          onImageError={() =>
                            item.imageUrl &&
                            setFailedImages((prev) => ({ ...prev, [cardKey]: item.imageUrl! }))
                          }
                          onStartEdit={() => openMediaEditor(cardKey, 'image', item.imageUrl)}
                        />
                        <EmbeddedVideoPlayer
                          videoUrl={item.videoUrl}
                          title={item.customTitle || item.elementName}
                          emoji={item.emoji}
                          onStartEdit={() => openMediaEditor(cardKey, 'video', item.videoUrl)}
                        />
                      </div>
                    )}

                    <div className="space-y-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-2xl leading-none shrink-0">{item.emoji}</span>
                        <div className="min-w-0">
                          <h3 className="font-display text-lg font-semibold text-slate-900 truncate">
                            {item.customTitle}
                          </h3>
                          {item.customTitle !== item.elementName && (
                            <p className="text-xs text-slate-500 truncate">
                              Element: {item.elementName}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                        <span>{item.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>By {item.crafterName}</span>
                        {item.isFirstDiscovery && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-emerald-700">First Discovery</span>
                          </>
                        )}
                      </div>

                      {item.note && (
                        <p className="text-sm text-slate-600 leading-relaxed">{item.note}</p>
                      )}

                      {item.parents && (
                        <p className="text-xs text-slate-500 font-mono">
                          {item.parents[0]} + {item.parents[1]}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-3">
                    {isEditingThis && editMode && (
                      <InlineMediaEditor
                        mode={editMode}
                        inputId={`media-url-${editMode}-${cardKey}`}
                        value={draftUrl}
                        hasExisting={editMode === 'image' ? hasImage : hasVideo}
                        saving={savingEdit}
                        error={editError}
                        onChange={setDraftUrl}
                        onSave={(e) => {
                          e.preventDefault();
                          void saveMediaUrl(cardKey, editMode, draftUrl, (url) =>
                            editMode === 'image'
                              ? onUpdateSavedImage(item, url)
                              : onUpdateSavedVideo(item, url),
                          );
                        }}
                        onRemove={() => {
                          void saveMediaUrl(cardKey, editMode, '', (url) =>
                            editMode === 'image'
                              ? onUpdateSavedImage(item, url)
                              : onUpdateSavedVideo(item, url),
                            );
                        }}
                        onCancel={() => {
                          setEditingTarget(null);
                          setEditError(null);
                        }}
                      />
                    )}

                    <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onSendToWorkbench({
                              id: `saved-import-${item.id}`,
                              name: item.elementName,
                              emoji: item.emoji,
                              category: item.category,
                              lore: item.note || 'Restored from your Saved Vault.',
                              depth: 1,
                              parents: item.parents,
                              isFirstDiscovery: item.isFirstDiscovery,
                              discoveredAt: item.createdAt,
                              discoveredBy: item.crafterName,
                              imageUrl: item.imageUrl,
                              videoUrl: item.videoUrl,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                          title="Add to board and open Workbench"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Use on Board</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleAddToBoardOnly(cardKey, {
                              id: `saved-import-${item.id}`,
                              name: item.elementName,
                              emoji: item.emoji,
                              category: item.category,
                              lore: item.note || 'Restored from your Saved Vault.',
                              depth: 1,
                              parents: item.parents,
                              isFirstDiscovery: item.isFirstDiscovery,
                              discoveredAt: item.createdAt,
                              discoveredBy: item.crafterName,
                              imageUrl: item.imageUrl,
                              videoUrl: item.videoUrl,
                            })
                          }
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                            addedKey === cardKey
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'
                          }`}
                          title="Add to board without leaving Encyclopedia"
                        >
                          {addedKey === cardKey ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Added</span>
                            </>
                          ) : (
                            <>
                              <Layers className="w-3.5 h-3.5" />
                              <span>Add to Board</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDetailsElement({
                              id: `saved-details-${item.id}`,
                              name: item.elementName,
                              emoji: item.emoji,
                              category: item.category,
                              lore: item.note || 'Restored from your Saved Vault.',
                              depth: 1,
                              parents: item.parents,
                              isFirstDiscovery: item.isFirstDiscovery,
                              discoveredAt: item.createdAt,
                              discoveredBy: item.crafterName,
                              imageUrl: item.imageUrl,
                              videoUrl: item.videoUrl,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <GitBranch className="w-3.5 h-3.5" />
                          <span>More details</span>
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openMediaEditor(cardKey, 'image', item.imageUrl)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                            isEditingThis && editMode === 'image'
                              ? 'bg-blue-50 text-blue-700'
                              : 'text-slate-600 hover:text-blue-600 hover:bg-blue-50'
                          }`}
                          title={hasImage ? 'Edit embedded image URL' : 'Embed image from URL'}
                        >
                          {hasImage ? (
                            <>
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit image</span>
                            </>
                          ) : (
                            <>
                              <ImagePlus className="w-3.5 h-3.5" />
                              <span>Add image</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => openMediaEditor(cardKey, 'video', item.videoUrl)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                            isEditingThis && editMode === 'video'
                              ? 'bg-blue-50 text-blue-700'
                              : 'text-slate-600 hover:text-blue-600 hover:bg-blue-50'
                          }`}
                          title={hasVideo ? 'Edit embedded video URL' : 'Embed video from URL'}
                        >
                          {hasVideo ? (
                            <>
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit video</span>
                            </>
                          ) : (
                            <>
                              <Video className="w-3.5 h-3.5" />
                              <span>Add video</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyPrompt(cardKey, {
                              name: item.customTitle || item.elementName,
                              category: item.category,
                              lore: item.note,
                              parents: item.parents,
                            })
                          }
                          className="p-2 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                          title={
                            copiedKey === cardKey
                              ? 'Copied image prompt!'
                              : 'Copy image generator prompt'
                          }
                          aria-label={`Copy image prompt for ${item.customTitle}`}
                        >
                          {copiedKey === cardKey ? (
                            <Check className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onOpenShareModal({
                              id: `saved-share-${item.id}`,
                              name: item.elementName,
                              emoji: item.emoji,
                              category: item.category,
                              lore: item.note,
                              depth: 1,
                              parents: item.parents,
                              isFirstDiscovery: item.isFirstDiscovery,
                              discoveredAt: item.createdAt,
                              discoveredBy: item.crafterName,
                              imageUrl: item.imageUrl,
                              videoUrl: item.videoUrl,
                            })
                          }
                          className="p-2 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                          title="Share to community"
                          aria-label={`Share ${item.customTitle}`}
                        >
                          <Share2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSaved(item.id)}
                          className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                          title="Remove from vault"
                          aria-label={`Remove ${item.customTitle}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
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
        allElements={elements}
        onClose={() => setDetailsElement(null)}
        onSendToWorkbench={onSendToWorkbench}
      />
    </div>
  );
}
